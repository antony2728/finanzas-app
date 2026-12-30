import AsyncStorage from "@react-native-async-storage/async-storage";
import type { TarjetaItem } from "../components/TarjetasCategoriasModal";
import { CategoriaItem, normalizarCategorias } from "./categorias";

const DRIVE_FILES_URL = "https://www.googleapis.com/drive/v3/files";
const DRIVE_UPLOAD_URL = "https://www.googleapis.com/upload/drive/v3/files";

const NOMBRE_ARCHIVO_CONFIG_DRIVE = "finanzas_config.json";
const STORAGE_KEY_FILE_ID_CONFIG = "@finanzas_drive_config_file_id";

export type ConfiguracionFinanzasDrive = {
  tarjetas: TarjetaItem[];
  categoriasEgreso: CategoriaItem[];
  categoriasIngreso: CategoriaItem[];
  nombreUsuario?: string;
  actualizadoEn: string;
};

async function buscarArchivoConfigEnDrive(
  accessToken: string,
): Promise<string | null> {
  const cachedId = await AsyncStorage.getItem(STORAGE_KEY_FILE_ID_CONFIG);
  if (cachedId) {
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
    await AsyncStorage.removeItem(STORAGE_KEY_FILE_ID_CONFIG);
  }

  const q = encodeURIComponent(
    `name = '${NOMBRE_ARCHIVO_CONFIG_DRIVE}' and mimeType = 'application/json' and trashed = false`,
  );
  const res = await fetch(
    `${DRIVE_FILES_URL}?q=${q}&fields=files(id,name)&pageSize=1`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  if (!res.ok) {
    throw new Error(`Error buscando config en Drive (${res.status})`);
  }

  const data = await res.json();
  const encontradoId: string | undefined = data.files?.[0]?.id;
  if (encontradoId) {
    await AsyncStorage.setItem(STORAGE_KEY_FILE_ID_CONFIG, encontradoId);
    return encontradoId;
  }

  return null;
}

export async function guardarConfiguracionEnDrive(
  config: ConfiguracionFinanzasDrive,
  accessToken: string,
): Promise<void> {
  const fileIdExistente = await buscarArchivoConfigEnDrive(accessToken);
  const payload = JSON.stringify({
    version: 1,
    actualizadoEn: config.actualizadoEn || new Date().toISOString(),
    configuracion: {
      ...config,
      nombreUsuario: config.nombreUsuario?.trim() || undefined,
    },
  });

  const boundary = "finanzas_drive_config_boundary_888";
  const metadataPart = JSON.stringify({
    name: NOMBRE_ARCHIVO_CONFIG_DRIVE,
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
      `Error guardando config en Drive (${res.status}): ${errText}`,
    );
  }

  const data = await res.json();
  if (data?.id) {
    await AsyncStorage.setItem(STORAGE_KEY_FILE_ID_CONFIG, data.id);
  }
}

export async function cargarConfiguracionDesdeDrive(
  accessToken: string,
): Promise<ConfiguracionFinanzasDrive | null> {
  const fileId = await buscarArchivoConfigEnDrive(accessToken);
  if (!fileId) return null;

  const res = await fetch(
    `${DRIVE_FILES_URL}/${encodeURIComponent(fileId)}?alt=media`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(
      `Error leyendo config en Drive (${res.status}): ${errText}`,
    );
  }

  const rawText = await res.text();
  if (!rawText) return null;

  const parsed = JSON.parse(rawText);
  const cfg = parsed?.configuracion ?? parsed;
  if (!cfg || typeof cfg !== "object") return null;

  return {
    tarjetas: Array.isArray(cfg.tarjetas) ? cfg.tarjetas : [],
    categoriasEgreso: normalizarCategorias(cfg.categoriasEgreso, "egreso"),
    categoriasIngreso: normalizarCategorias(cfg.categoriasIngreso, "ingreso"),
    nombreUsuario:
      typeof cfg.nombreUsuario === "string" && cfg.nombreUsuario.trim()
        ? cfg.nombreUsuario.trim()
        : undefined,
    actualizadoEn:
      typeof cfg.actualizadoEn === "string" ? cfg.actualizadoEn : "",
  };
}
