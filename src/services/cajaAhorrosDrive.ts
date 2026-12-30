import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  EstadoCajaAhorros,
  MovimientoAhorro,
  normalizarRachaPorTiempo,
} from "./cajaAhorros";

const DRIVE_FILES_URL = "https://www.googleapis.com/drive/v3/files";
const DRIVE_UPLOAD_URL = "https://www.googleapis.com/upload/drive/v3/files";

const NOMBRE_ARCHIVO_CAJA_DRIVE = "finanzas_caja_ahorros.json";
const STORAGE_KEY_FILE_ID_CAJA = "@finanzas_drive_caja_file_id";

async function buscarArchivoCajaEnDrive(
  accessToken: string,
): Promise<string | null> {
  const cachedId = await AsyncStorage.getItem(STORAGE_KEY_FILE_ID_CAJA);
  if (cachedId) {
    // Verifica que siga existiendo y no esté en la papelera
    const checkRes = await fetch(
      `${DRIVE_FILES_URL}/${encodeURIComponent(cachedId)}?fields=id,trashed`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    );
    if (checkRes.ok) {
      const checkData = await checkRes.json();
      if (checkData?.id && !checkData?.trashed) {
        return checkData.id;
      }
    }
    await AsyncStorage.removeItem(STORAGE_KEY_FILE_ID_CAJA);
  }

  const q = encodeURIComponent(
    `name = '${NOMBRE_ARCHIVO_CAJA_DRIVE}' and mimeType = 'application/json' and trashed = false`,
  );
  const res = await fetch(
    `${DRIVE_FILES_URL}?q=${q}&fields=files(id,name)&pageSize=1`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  if (!res.ok) {
    throw new Error(`Error buscando archivo en Drive (${res.status})`);
  }

  const data = await res.json();
  const encontradoId: string | undefined = data.files?.[0]?.id;
  if (encontradoId) {
    await AsyncStorage.setItem(STORAGE_KEY_FILE_ID_CAJA, encontradoId);
    return encontradoId;
  }

  return null;
}

export async function guardarCajaAhorrosEnDrive(
  estado: EstadoCajaAhorros,
  accessToken: string,
): Promise<void> {
  const fileIdExistente = await buscarArchivoCajaEnDrive(accessToken);
  const payload = JSON.stringify({
    version: 1,
    actualizadoEn: new Date().toISOString(),
    cajaAhorros: estado,
  });

  const boundary = "finanzas_drive_boundary_777";
  const metadataPart = JSON.stringify({
    name: NOMBRE_ARCHIVO_CAJA_DRIVE,
    mimeType: "application/json",
  });

  const cuerpoMultipart =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${metadataPart}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json\r\n\r\n` +
    `${payload}\r\n` +
    `--${boundary}--`;

  const url = fileIdExistente
    ? `${DRIVE_UPLOAD_URL}/${encodeURIComponent(fileIdExistente)}?uploadType=multipart`
    : `${DRIVE_UPLOAD_URL}?uploadType=multipart`;

  const method = fileIdExistente ? "PATCH" : "POST";

  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": `multipart/related; boundary=${boundary}`,
    },
    body: cuerpoMultipart,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(
      `Error guardando caja en Drive (${res.status}): ${errText}`,
    );
  }

  const data = await res.json();
  if (data?.id) {
    await AsyncStorage.setItem(STORAGE_KEY_FILE_ID_CAJA, data.id);
  }
}

export async function cargarCajaAhorrosDesdeDrive(
  accessToken: string,
): Promise<EstadoCajaAhorros | null> {
  const fileId = await buscarArchivoCajaEnDrive(accessToken);
  if (!fileId) return null;

  const res = await fetch(
    `${DRIVE_FILES_URL}/${encodeURIComponent(fileId)}?alt=media`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Error leyendo caja en Drive (${res.status}): ${errText}`);
  }

  const rawText = await res.text();
  if (!rawText) return null;

  const parsed = JSON.parse(rawText);
  const caja = parsed?.cajaAhorros ?? parsed;
  if (!caja || typeof caja !== "object") return null;

  return normalizarRachaPorTiempo({
    activa: Boolean(caja.activa),
    nombre: typeof caja.nombre === "string" ? caja.nombre : "Reto de ahorro",
    saldoAhorro: Number(caja.saldoAhorro) || 0,
    metaOpcional:
      typeof caja.metaOpcional === "number" ? caja.metaOpcional : null,
    rachaActual: Number(caja.rachaActual) || 0,
    mejorRacha: Number(caja.mejorRacha) || 0,
    ultimoDiaCumplido:
      typeof caja.ultimoDiaCumplido === "string"
        ? caja.ultimoDiaCumplido
        : null,
    historial: Array.isArray(caja.historial) ? caja.historial : [],
  });
}

export function mezclarEstadosCajaAhorros(
  local: EstadoCajaAhorros,
  nube: EstadoCajaAhorros,
): EstadoCajaAhorros {
  if (!local.activa && nube.activa) {
    return normalizarRachaPorTiempo(nube);
  }
  if (local.activa && !nube.activa) {
    return normalizarRachaPorTiempo(local);
  }

  // Combina historial sin duplicar por id
  const mapaHistorial = new Map<string, MovimientoAhorro>();
  for (const item of [...local.historial, ...nube.historial]) {
    if (item?.id && !mapaHistorial.has(item.id)) {
      mapaHistorial.set(item.id, item);
    }
  }
  const historialCombinado = Array.from(mapaHistorial.values());

  // Calcula saldo desde historial si hay movimientos; si no, conserva el mayor
  const saldoCalculado = historialCombinado.reduce((acc, mov) => {
    if (mov.tipo === "aporte") return acc + mov.monto;
    if (mov.tipo === "retiro") return Math.max(0, acc - mov.monto);
    return acc;
  }, 0);

  const saldoFinal =
    historialCombinado.length > 0
      ? saldoCalculado
      : Math.max(local.saldoAhorro, nube.saldoAhorro);

  // Elige el último día cumplido más reciente
  const ultimoDiaFinal =
    local.ultimoDiaCumplido && nube.ultimoDiaCumplido
      ? local.ultimoDiaCumplido >= nube.ultimoDiaCumplido
        ? local.ultimoDiaCumplido
        : nube.ultimoDiaCumplido
      : local.ultimoDiaCumplido || nube.ultimoDiaCumplido;

  const rachaBase =
    local.ultimoDiaCumplido && nube.ultimoDiaCumplido
      ? local.ultimoDiaCumplido >= nube.ultimoDiaCumplido
        ? local.rachaActual
        : nube.rachaActual
      : Math.max(local.rachaActual, nube.rachaActual);

  const mejorRachaFinal = Math.max(
    local.mejorRacha,
    nube.mejorRacha,
    rachaBase,
  );

  const activaFinal =
    local.activa ||
    nube.activa ||
    historialCombinado.length > 0 ||
    Math.max(local.saldoAhorro, nube.saldoAhorro) > 0;

  return normalizarRachaPorTiempo({
    activa: activaFinal,
    nombre: local.nombre || nube.nombre,
    saldoAhorro: saldoFinal,
    metaOpcional: local.metaOpcional ?? nube.metaOpcional,
    rachaActual: rachaBase,
    mejorRacha: mejorRachaFinal,
    ultimoDiaCumplido: ultimoDiaFinal,
    historial: historialCombinado,
  });
}
