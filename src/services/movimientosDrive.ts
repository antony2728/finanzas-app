import AsyncStorage from "@react-native-async-storage/async-storage";

const DRIVE_FILES_API = "https://www.googleapis.com/drive/v3/files";
const DRIVE_UPLOAD_API = "https://www.googleapis.com/upload/drive/v3/files";

const NOMBRE_ARCHIVO_MOVIMIENTOS = "finanzas_app_movimientos.json";
const STORAGE_KEY_FILE_ID = "@finanzas_drive_movimientos_file_id";

export type MovimientoDrive = {
  id: string;
  tipo: "ingreso" | "egreso";
  monto: number;
  concepto: string;
  metodo: string;
  fecha: string;
  fechaISO: string;
};

type PayloadMovimientosDrive = {
  movimientos: MovimientoDrive[];
  actualizadoEn: string;
};

function firmaMovimiento(m: MovimientoDrive): string {
  return `${m.tipo}|${Number(m.monto)}|${m.metodo.trim()}|${m.concepto.trim()}|${m.fecha.trim()}`;
}

export function mezclarMovimientos(
  locales: MovimientoDrive[],
  nube: MovimientoDrive[],
): MovimientoDrive[] {
  const mapa = new Map<string, MovimientoDrive>();

  for (const m of nube) {
    if (!m || typeof m.monto !== "number" || Number.isNaN(m.monto)) continue;
    const clave = m.id?.trim()
      ? `id:${m.id.trim()}`
      : `sig:${firmaMovimiento(m)}`;
    mapa.set(clave, m);
  }

  for (const m of locales) {
    if (!m || typeof m.monto !== "number" || Number.isNaN(m.monto)) continue;
    const claveId = m.id?.trim() ? `id:${m.id.trim()}` : "";
    const claveSig = `sig:${firmaMovimiento(m)}`;

    if (claveId && mapa.has(claveId)) {
      mapa.set(claveId, { ...mapa.get(claveId)!, ...m });
    } else if (mapa.has(claveSig)) {
      mapa.set(claveSig, { ...mapa.get(claveSig)!, ...m });
    } else {
      mapa.set(claveId || claveSig, m);
    }
  }

  // Deduplicar por firma si el mismo movimiento tenía distinto id local/nube
  const porFirma = new Map<string, MovimientoDrive>();
  for (const m of mapa.values()) {
    const sig = firmaMovimiento(m);
    if (!porFirma.has(sig)) {
      porFirma.set(sig, m);
    }
  }

  return Array.from(porFirma.values()).sort((a, b) => {
    const ta = new Date(a.fechaISO || a.fecha).getTime();
    const tb = new Date(b.fechaISO || b.fecha).getTime();
    if (Number.isNaN(ta) && Number.isNaN(tb)) return 0;
    if (Number.isNaN(ta)) return 1;
    if (Number.isNaN(tb)) return -1;
    return tb - ta;
  });
}

async function buscarArchivoMovimientosId(
  accessToken: string,
): Promise<string | null> {
  const cacheado = await AsyncStorage.getItem(STORAGE_KEY_FILE_ID);
  if (cacheado) return cacheado;

  const q = encodeURIComponent(
    `name = '${NOMBRE_ARCHIVO_MOVIMIENTOS}' and trashed = false`,
  );
  const res = await fetch(
    `${DRIVE_FILES_API}?q=${q}&fields=files(id,name)&pageSize=1`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  if (!res.ok) return null;
  const data = await res.json();
  const id = data.files?.[0]?.id ?? null;

  if (id) {
    await AsyncStorage.setItem(STORAGE_KEY_FILE_ID, id);
  }
  return id;
}

export async function cargarMovimientosDesdeDrive(
  accessToken: string,
): Promise<MovimientoDrive[] | null> {
  const fileId = await buscarArchivoMovimientosId(accessToken);
  if (!fileId) return null;

  const res = await fetch(`${DRIVE_FILES_API}/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (res.status === 404) {
    await AsyncStorage.removeItem(STORAGE_KEY_FILE_ID);
    return null;
  }

  if (!res.ok) {
    throw new Error(`Drive movimientos read error (${res.status})`);
  }

  const raw = (await res.json()) as PayloadMovimientosDrive | MovimientoDrive[];
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw?.movimientos)) return raw.movimientos;
  return null;
}

export async function guardarMovimientosEnDrive(
  movimientos: MovimientoDrive[],
  accessToken: string,
): Promise<void> {
  const payload: PayloadMovimientosDrive = {
    movimientos,
    actualizadoEn: new Date().toISOString(),
  };
  const cuerpo = JSON.stringify(payload);
  let fileId = await buscarArchivoMovimientosId(accessToken);

  if (fileId) {
    const resPatch = await fetch(
      `${DRIVE_UPLOAD_API}/${fileId}?uploadType=media`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: cuerpo,
      },
    );

    if (resPatch.ok) return;
    if (resPatch.status === 404) {
      await AsyncStorage.removeItem(STORAGE_KEY_FILE_ID);
      fileId = null;
    } else {
      throw new Error(`Drive movimientos update error (${resPatch.status})`);
    }
  }

  const boundary = "beagle_movs_boundary";
  const metadata = JSON.stringify({
    name: NOMBRE_ARCHIVO_MOVIMIENTOS,
    mimeType: "application/json",
  });

  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${metadata}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json\r\n\r\n` +
    `${cuerpo}\r\n` +
    `--${boundary}--`;

  const resCreate = await fetch(
    `${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    },
  );

  if (!resCreate.ok) {
    const errText = await resCreate.text();
    throw new Error(
      `Drive movimientos create error (${resCreate.status}): ${errText}`,
    );
  }

  const created = await resCreate.json();
  if (created?.id) {
    await AsyncStorage.setItem(STORAGE_KEY_FILE_ID, created.id);
  }
}
