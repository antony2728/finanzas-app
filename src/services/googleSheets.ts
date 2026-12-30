import AsyncStorage from "@react-native-async-storage/async-storage";

const SHEETS_API_BASE = "https://sheets.googleapis.com/v4/spreadsheets";
const DRIVE_API_BASE = "https://www.googleapis.com/drive/v3/files";
const HOJA_CONFIG = "_Config";

export const SHEET_STORAGE_KEYS = {
  SPREADSHEET_ID: "@finanzas_gsheet_id",
  SPREADSHEET_URL: "@finanzas_gsheet_url",
  ACCESS_TOKEN: "@finanzas_google_access_token",
  PENDIENTES: "@finanzas_gsheet_pendientes",
};

export type MovimientoSheet = {
  id: string;
  tipo: "ingreso" | "egreso";
  monto: number;
  concepto: string;
  metodo: string;
  fecha: string;
  fechaISO: string;
  totalEnEseMomento: number;
};

export type TarjetaConfigSheet = {
  id: string;
  nombre: string;
  tipo: "debito" | "credito";
  tieneCorte: boolean;
  diaCorte: number | null;
};

export type ConfiguracionNubeSheet = {
  tarjetas: TarjetaConfigSheet[];
  categoriasEgreso: string[];
  categoriasIngreso: string[];
  actualizadoEn: string;
};

function obtenerClaveMes(fechaISO: string): string {
  const f = new Date(fechaISO);
  if (isNaN(f.getTime())) {
    const hoy = new Date();
    return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`;
  }
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}`;
}

function formatearRangoA1(nombreHoja: string, rango: string): string {
  const hojaEscapada = nombreHoja.replace(/'/g, "''");
  return `'${hojaEscapada}'!${rango}`;
}

async function sheetsFetch(
  endpoint: string,
  accessToken: string,
  options: RequestInit = {},
) {
  const res = await fetch(`${SHEETS_API_BASE}${endpoint}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Google Sheets API error (${res.status}): ${errorText}`);
  }

  return res.json();
}

function parsearMonto(raw: unknown): number {
  const limpio = String(raw ?? "")
    .replace(/[^\d.,-]/g, "")
    .trim();
  if (!limpio) return NaN;
  const normalizado =
    limpio.includes(",") && !limpio.includes(".")
      ? limpio.replace(",", ".")
      : limpio.replace(/,/g, "");
  return Number(normalizado);
}

async function buscarLibroExistenteEnDrive(
  tituloLibro: string,
  accessToken: string,
): Promise<{ spreadsheetId: string; spreadsheetUrl?: string } | null> {
  const q = encodeURIComponent(
    `name = '${tituloLibro.replace(/'/g, "\\'")}' and mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false`,
  );

  const res = await fetch(
    `${DRIVE_API_BASE}?q=${q}&fields=files(id,name,webViewLink)&pageSize=1`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  if (!res.ok) {
    return null;
  }

  const data = await res.json();
  const archivo = data.files?.[0];
  if (!archivo?.id) return null;

  return {
    spreadsheetId: archivo.id,
    spreadsheetUrl: archivo.webViewLink,
  };
}

export async function obtenerOCrearLibroFinanzas(
  accessToken: string,
  tituloLibro = "Finanzas App - Registros",
  forzarNuevo = false,
): Promise<{ spreadsheetId: string; spreadsheetUrl?: string }> {
  if (!forzarNuevo) {
    const existenteId = await AsyncStorage.getItem(
      SHEET_STORAGE_KEYS.SPREADSHEET_ID,
    );
    const existenteUrl = await AsyncStorage.getItem(
      SHEET_STORAGE_KEYS.SPREADSHEET_URL,
    );

    if (existenteId) {
      return {
        spreadsheetId: existenteId,
        spreadsheetUrl: existenteUrl || undefined,
      };
    }

    const encontradoEnDrive = await buscarLibroExistenteEnDrive(
      tituloLibro,
      accessToken,
    );
    if (encontradoEnDrive) {
      await AsyncStorage.setItem(
        SHEET_STORAGE_KEYS.SPREADSHEET_ID,
        encontradoEnDrive.spreadsheetId,
      );
      if (encontradoEnDrive.spreadsheetUrl) {
        await AsyncStorage.setItem(
          SHEET_STORAGE_KEYS.SPREADSHEET_URL,
          encontradoEnDrive.spreadsheetUrl,
        );
      }
      return encontradoEnDrive;
    }
  }

  const creado = await sheetsFetch("", accessToken, {
    method: "POST",
    body: JSON.stringify({
      properties: {
        title: tituloLibro,
      },
    }),
  });

  const spreadsheetId: string = creado.spreadsheetId;
  const spreadsheetUrl: string | undefined = creado.spreadsheetUrl;

  await AsyncStorage.setItem(SHEET_STORAGE_KEYS.SPREADSHEET_ID, spreadsheetId);
  if (spreadsheetUrl) {
    await AsyncStorage.setItem(
      SHEET_STORAGE_KEYS.SPREADSHEET_URL,
      spreadsheetUrl,
    );
  }

  return { spreadsheetId, spreadsheetUrl };
}

async function asegurarHojaMes(
  spreadsheetId: string,
  nombreMes: string,
  accessToken: string,
): Promise<void> {
  const metadata = await sheetsFetch(
    `/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties.title`,
    accessToken,
  );

  const titulos: string[] = (metadata.sheets || []).map(
    (s: { properties?: { title?: string } }) => s.properties?.title || "",
  );

  if (titulos.includes(nombreMes)) {
    return;
  }

  await sheetsFetch(
    `/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    accessToken,
    {
      method: "POST",
      body: JSON.stringify({
        requests: [
          {
            addSheet: {
              properties: {
                title: nombreMes,
              },
            },
          },
        ],
      }),
    },
  );

  const rangoEncabezados = formatearRangoA1(nombreMes, "A1:K1");
  await sheetsFetch(
    `/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(rangoEncabezados)}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: "PUT",
      body: JSON.stringify({
        range: rangoEncabezados,
        majorDimension: "ROWS",
        values: [
          [
            "Fecha (Egresos)",
            "Cantidad",
            "Método",
            "Categoría",
            "Total en ese momento",
            "",
            "Fecha (Ingresos)",
            "Cantidad",
            "Método",
            "Categoría",
            "Total en ese momento",
          ],
        ],
      }),
    },
  );
}

export async function sincronizarMovimientoEnSheet(
  movimiento: MovimientoSheet,
  accessToken: string,
): Promise<void> {
  const { spreadsheetId } = await obtenerOCrearLibroFinanzas(accessToken);
  const nombreMes = obtenerClaveMes(movimiento.fechaISO);

  await asegurarHojaMes(spreadsheetId, nombreMes, accessToken);

  const filaDatos = [
    movimiento.fecha,
    movimiento.monto,
    movimiento.metodo,
    movimiento.concepto,
    movimiento.totalEnEseMomento,
  ];

  const rangoDestino = formatearRangoA1(
    nombreMes,
    movimiento.tipo === "egreso" ? "A:E" : "G:K",
  );

  await sheetsFetch(
    `/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(rangoDestino)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: "POST",
      body: JSON.stringify({
        range: rangoDestino,
        majorDimension: "ROWS",
        values: [filaDatos],
      }),
    },
  );
}

export async function importarMovimientosDesdeSheet(
  accessToken: string,
): Promise<MovimientoSheet[]> {
  const { spreadsheetId } = await obtenerOCrearLibroFinanzas(accessToken);

  const metadata = await sheetsFetch(
    `/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties.title`,
    accessToken,
  );

  const hojasMes: string[] = (metadata.sheets || [])
    .map((s: { properties?: { title?: string } }) => s.properties?.title || "")
    .filter((titulo: string) => /^\d{4}-\d{2}$/.test(titulo))
    .sort();

  const recuperados: MovimientoSheet[] = [];

  for (const mesClave of hojasMes) {
    try {
      const rango = formatearRangoA1(mesClave, "A2:K");
      const data = await sheetsFetch(
        `/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(rango)}`,
        accessToken,
      );

      const filas: string[][] = Array.isArray(data.values) ? data.values : [];

      filas.forEach((fila, idx) => {
        const numFila = idx + 2;

        const fechaEgreso = String(fila[0] || "").trim();
        const montoEgreso = parsearMonto(fila[1]);
        if (fechaEgreso && !isNaN(montoEgreso) && montoEgreso > 0) {
          const metodo = String(fila[2] || "Efectivo").trim();
          const concepto = String(fila[3] || "Otro gasto").trim();
          const totalMomento = parsearMonto(fila[4]);

          recuperados.push({
            id: `cloud_egreso_${mesClave}_${numFila}_${fechaEgreso}_${montoEgreso}_${metodo}_${concepto}`,
            tipo: "egreso",
            monto: montoEgreso,
            concepto,
            metodo,
            fecha: fechaEgreso,
            fechaISO: `${mesClave}-15T12:00:00.000Z`,
            totalEnEseMomento: isNaN(totalMomento) ? 0 : totalMomento,
          });
        }

        const fechaIngreso = String(fila[6] || "").trim();
        const montoIngreso = parsearMonto(fila[7]);
        if (fechaIngreso && !isNaN(montoIngreso) && montoIngreso > 0) {
          const metodo = String(fila[8] || "Efectivo").trim();
          const concepto = String(fila[9] || "Otro ingreso").trim();
          const totalMomento = parsearMonto(fila[10]);

          recuperados.push({
            id: `cloud_ingreso_${mesClave}_${numFila}_${fechaIngreso}_${montoIngreso}_${metodo}_${concepto}`,
            tipo: "ingreso",
            monto: montoIngreso,
            concepto,
            metodo,
            fecha: fechaIngreso,
            fechaISO: `${mesClave}-15T12:00:00.000Z`,
            totalEnEseMomento: isNaN(totalMomento) ? 0 : totalMomento,
          });
        }
      });
    } catch (e) {
      console.warn(`No se pudo leer la hoja ${mesClave} en Sheets:`, e);
    }
  }

  return recuperados;
}

async function asegurarHojaConfig(
  spreadsheetId: string,
  accessToken: string,
): Promise<void> {
  const metadata = await sheetsFetch(
    `/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties.title`,
    accessToken,
  );
  const titulos: string[] = (metadata.sheets || []).map(
    (s: { properties?: { title?: string } }) => s.properties?.title || "",
  );
  if (titulos.includes(HOJA_CONFIG)) return;

  await sheetsFetch(
    `/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    accessToken,
    {
      method: "POST",
      body: JSON.stringify({
        requests: [{ addSheet: { properties: { title: HOJA_CONFIG } } }],
      }),
    },
  );
}

export async function guardarConfiguracionEnSheet(
  config: ConfiguracionNubeSheet,
  accessToken: string,
): Promise<void> {
  const { spreadsheetId } = await obtenerOCrearLibroFinanzas(accessToken);
  await asegurarHojaConfig(spreadsheetId, accessToken);

  const rango = formatearRangoA1(HOJA_CONFIG, "A1");
  await sheetsFetch(
    `/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(rango)}?valueInputOption=RAW`,
    accessToken,
    {
      method: "PUT",
      body: JSON.stringify({
        range: rango,
        majorDimension: "ROWS",
        values: [[JSON.stringify(config)]],
      }),
    },
  );
}

export async function cargarConfiguracionDesdeSheet(
  accessToken: string,
): Promise<ConfiguracionNubeSheet | null> {
  const { spreadsheetId } = await obtenerOCrearLibroFinanzas(accessToken);
  const metadata = await sheetsFetch(
    `/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties.title`,
    accessToken,
  );
  const titulos: string[] = (metadata.sheets || []).map(
    (s: { properties?: { title?: string } }) => s.properties?.title || "",
  );
  if (!titulos.includes(HOJA_CONFIG)) return null;

  const rango = formatearRangoA1(HOJA_CONFIG, "A1");
  const data = await sheetsFetch(
    `/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(rango)}`,
    accessToken,
  );
  const raw = data.values?.[0]?.[0];
  if (!raw) return null;

  try {
    return JSON.parse(raw) as ConfiguracionNubeSheet;
  } catch {
    return null;
  }
}

export async function encolarMovimientoPendiente(
  movimiento: MovimientoSheet,
): Promise<void> {
  const raw = await AsyncStorage.getItem(SHEET_STORAGE_KEYS.PENDIENTES);
  const pendientes: MovimientoSheet[] = raw ? JSON.parse(raw) : [];
  if (pendientes.some((p) => p.id === movimiento.id)) return;
  await AsyncStorage.setItem(
    SHEET_STORAGE_KEYS.PENDIENTES,
    JSON.stringify([...pendientes, movimiento]),
  );
}

export async function intentarSincronizarMovimiento(
  movimiento: MovimientoSheet,
  accessToken: string | null,
): Promise<boolean> {
  if (!accessToken) {
    await encolarMovimientoPendiente(movimiento);
    return false;
  }

  try {
    await sincronizarMovimientoEnSheet(movimiento, accessToken);
    return true;
  } catch (error) {
    console.warn("No se pudo sincronizar al instante, se encola:", error);
    await encolarMovimientoPendiente(movimiento);
    return false;
  }
}

export async function sincronizarPendientesEnSheet(
  accessToken: string,
): Promise<void> {
  const raw = await AsyncStorage.getItem(SHEET_STORAGE_KEYS.PENDIENTES);
  if (!raw) return;

  const pendientes: MovimientoSheet[] = JSON.parse(raw);
  if (pendientes.length === 0) return;

  const restantes: MovimientoSheet[] = [];
  for (const item of pendientes) {
    try {
      await sincronizarMovimientoEnSheet(item, accessToken);
    } catch {
      restantes.push(item);
    }
  }

  await AsyncStorage.setItem(
    SHEET_STORAGE_KEYS.PENDIENTES,
    JSON.stringify(restantes),
  );
}
