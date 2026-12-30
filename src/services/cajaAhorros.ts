import AsyncStorage from "@react-native-async-storage/async-storage";

export const CAJA_AHORROS_STORAGE_KEY = "@finanzas_caja_ahorros";

export type MovimientoAhorro = {
  id: string;
  tipo: "aporte" | "retiro";
  monto: number;
  nota: string;
  fechaTexto: string;
  claveDia: string;
};

export type EstadoCajaAhorros = {
  activa: boolean;
  nombre: string;
  saldoAhorro: number;
  metaOpcional: number | null;
  rachaActual: number;
  mejorRacha: number;
  ultimoDiaCumplido: string | null; // YYYY-MM-DD
  historial: MovimientoAhorro[];
};

export const ESTADO_INICIAL_CAJA: EstadoCajaAhorros = {
  activa: false,
  nombre: "Reto de ahorro",
  saldoAhorro: 0,
  metaOpcional: null,
  rachaActual: 0,
  mejorRacha: 0,
  ultimoDiaCumplido: null,
  historial: [],
};

export function obtenerClaveDiaLocal(fecha = new Date()): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

function obtenerClaveDiaAyer(fecha = new Date()): string {
  const ayer = new Date(
    fecha.getFullYear(),
    fecha.getMonth(),
    fecha.getDate() - 1,
  );
  return obtenerClaveDiaLocal(ayer);
}

function formatearFechaHoraCorto(fecha = new Date()): string {
  return fecha.toLocaleString("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Si el usuario dejó pasar más de un día sin aportar, reinicia la racha activa a 0.
 */
export function normalizarRachaPorTiempo(
  estado: EstadoCajaAhorros,
  referencia = new Date(),
): EstadoCajaAhorros {
  if (!estado.activa || !estado.ultimoDiaCumplido) {
    return estado;
  }

  const hoyClave = obtenerClaveDiaLocal(referencia);
  const ayerClave = obtenerClaveDiaAyer(referencia);

  if (
    estado.ultimoDiaCumplido !== hoyClave &&
    estado.ultimoDiaCumplido !== ayerClave &&
    estado.rachaActual !== 0
  ) {
    return {
      ...estado,
      rachaActual: 0,
    };
  }

  return estado;
}

export async function cargarEstadoCajaAhorros(): Promise<EstadoCajaAhorros> {
  try {
    const raw = await AsyncStorage.getItem(CAJA_AHORROS_STORAGE_KEY);
    if (!raw) return ESTADO_INICIAL_CAJA;
    const parsed = JSON.parse(raw) as Partial<EstadoCajaAhorros>;
    const historial = Array.isArray(parsed.historial) ? parsed.historial : [];
    const saldo = Number(parsed.saldoAhorro) || 0;
    const tieneActividad =
      Boolean(parsed.activa) || historial.length > 0 || saldo > 0;

    const combinado: EstadoCajaAhorros = {
      ...ESTADO_INICIAL_CAJA,
      ...parsed,
      activa: tieneActividad,
      saldoAhorro: saldo,
      historial,
    };
    return normalizarRachaPorTiempo(combinado);
  } catch (e) {
    console.error("Error cargando caja de ahorros:", e);
    return ESTADO_INICIAL_CAJA;
  }
}

export async function guardarEstadoCajaAhorros(
  estado: EstadoCajaAhorros,
): Promise<void> {
  await AsyncStorage.setItem(CAJA_AHORROS_STORAGE_KEY, JSON.stringify(estado));
}

export function iniciarNuevaCajaAhorro(
  nombre: string,
  metaTexto: string,
): EstadoCajaAhorros {
  const limpio = nombre.trim() || "Reto de ahorro";
  const metaNum = parseFloat(metaTexto.replace(",", "."));
  const metaValida = !isNaN(metaNum) && metaNum > 0 ? metaNum : null;

  return {
    activa: true,
    nombre: limpio,
    saldoAhorro: 0,
    metaOpcional: metaValida,
    rachaActual: 0,
    mejorRacha: 0,
    ultimoDiaCumplido: null,
    historial: [],
  };
}

export function registrarAporteAhorro(
  estadoActual: EstadoCajaAhorros,
  monto: number,
  nota = "",
  ahora = new Date(),
): EstadoCajaAhorros {
  const base = normalizarRachaPorTiempo(estadoActual, ahora);
  const hoyClave = obtenerClaveDiaLocal(ahora);
  const ayerClave = obtenerClaveDiaAyer(ahora);

  let nuevaRacha = base.rachaActual;
  let nuevoUltimoDia = base.ultimoDiaCumplido;

  // Solo incrementa racha una vez por día cuando registra un aporte
  if (base.ultimoDiaCumplido !== hoyClave) {
    if (base.ultimoDiaCumplido === ayerClave) {
      nuevaRacha = base.rachaActual + 1;
    } else {
      nuevaRacha = 1;
    }
    nuevoUltimoDia = hoyClave;
  }

  const nuevaMejorRacha = Math.max(base.mejorRacha, nuevaRacha);
  const nuevoMovimiento: MovimientoAhorro = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    tipo: "aporte",
    monto,
    nota: nota.trim() || "Aporte diario",
    fechaTexto: formatearFechaHoraCorto(ahora),
    claveDia: hoyClave,
  };

  return {
    ...base,
    activa: true,
    saldoAhorro: base.saldoAhorro + monto,
    rachaActual: nuevaRacha,
    mejorRacha: nuevaMejorRacha,
    ultimoDiaCumplido: nuevoUltimoDia,
    historial: [nuevoMovimiento, ...base.historial],
  };
}

export function registrarRetiroAhorro(
  estadoActual: EstadoCajaAhorros,
  monto: number,
  nota = "",
  ahora = new Date(),
): EstadoCajaAhorros {
  const base = normalizarRachaPorTiempo(estadoActual, ahora);
  const hoyClave = obtenerClaveDiaLocal(ahora);
  const montoEfectivo = Math.min(monto, base.saldoAhorro);

  if (montoEfectivo <= 0) return base;

  const nuevoMovimiento: MovimientoAhorro = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    tipo: "retiro",
    monto: montoEfectivo,
    nota: nota.trim() || "Retiro de caja",
    fechaTexto: formatearFechaHoraCorto(ahora),
    claveDia: hoyClave,
  };

  return {
    ...base,
    saldoAhorro: Math.max(0, base.saldoAhorro - montoEfectivo),
    historial: [nuevoMovimiento, ...base.historial],
  };
}
