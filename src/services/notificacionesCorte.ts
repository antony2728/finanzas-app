import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

export type TarjetaCorte = {
  id: string;
  nombre: string;
  tipo: "debito" | "credito";
  tieneCorte: boolean;
  diaCorte: number | null;
};

const ORIGEN_NOTIFICACION_CORTE = "finanzas_corte_tarjeta";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

async function asegurarPermisosYCanal(): Promise<boolean> {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("cortes-tarjeta", {
      name: "Fechas de corte de tarjetas",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      sound: "default",
    });
  }

  const permisosActuales = await Notifications.getPermissionsAsync();
  let estado = permisosActuales.status;

  if (estado !== "granted") {
    const solicitado = await Notifications.requestPermissionsAsync();
    estado = solicitado.status;
  }

  return estado === "granted";
}

function obtenerFechaRealDelMes(
  anio: number,
  mesIndice0: number,
  diaDeseado: number,
  hora = 9,
  minuto = 0,
): Date {
  const ultimoDiaDelMes = new Date(anio, mesIndice0 + 1, 0).getDate();
  const diaAjustado = Math.min(Math.max(diaDeseado, 1), ultimoDiaDelMes);
  return new Date(anio, mesIndice0, diaAjustado, hora, minuto, 0, 0);
}

function formatearFechaCorta(fecha: Date): string {
  return fecha.toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

async function cancelarNotificacionesDeCortePrevias(): Promise<void> {
  const programadas = await Notifications.getAllScheduledNotificationsAsync();

  for (const item of programadas) {
    const data = item.content.data as
      | { origen?: string; tarjetaId?: string }
      | undefined;
    if (data?.origen === ORIGEN_NOTIFICACION_CORTE) {
      await Notifications.cancelScheduledNotificationAsync(item.identifier);
    }
  }
}

export async function sincronizarNotificacionesDeCorte(
  tarjetas: TarjetaCorte[],
): Promise<void> {
  const tienePermiso = await asegurarPermisosYCanal();
  if (!tienePermiso) return;

  await cancelarNotificacionesDeCortePrevias();

  const ahora = new Date();
  const tarjetasConCorte = tarjetas.filter(
    (t) =>
      t.tipo === "credito" &&
      t.tieneCorte &&
      typeof t.diaCorte === "number" &&
      t.diaCorte >= 1 &&
      t.diaCorte <= 31,
  );

  for (const tarjeta of tarjetasConCorte) {
    const diaCorte = tarjeta.diaCorte as number;

    const mesesCandidatos = [
      { anio: ahora.getFullYear(), mes: ahora.getMonth() },
      {
        anio:
          ahora.getMonth() === 11
            ? ahora.getFullYear() + 1
            : ahora.getFullYear(),
        mes: (ahora.getMonth() + 1) % 12,
      },
    ];

    for (const { anio, mes } of mesesCandidatos) {
      const fechaCorte = obtenerFechaRealDelMes(anio, mes, diaCorte, 9, 0);
      const fechaTresDiasAntes = new Date(
        fechaCorte.getFullYear(),
        fechaCorte.getMonth(),
        fechaCorte.getDate() - 3,
        9,
        0,
        0,
        0,
      );

      const textoFechaVencimiento = formatearFechaCorta(fechaCorte);

      // 1. Notificación 3 días antes
      if (fechaTresDiasAntes > ahora) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: `Corte próximo: ${tarjeta.nombre}`,
            body: `En 3 días es la fecha de corte de tu tarjeta ${tarjeta.nombre} (vence el ${textoFechaVencimiento}).`,
            sound: "default",
            data: {
              origen: ORIGEN_NOTIFICACION_CORTE,
              tarjetaId: tarjeta.id,
              tipoAviso: "3_dias_antes",
              fechaCorteISO: fechaCorte.toISOString(),
            },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: fechaTresDiasAntes,
            ...(Platform.OS === "android"
              ? { channelId: "cortes-tarjeta" }
              : {}),
          },
        });
      }

      if (fechaCorte > ahora) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: `Hoy es fecha de corte: ${tarjeta.nombre}`,
            body: `Hoy vence / es fecha de corte de tu tarjeta ${tarjeta.nombre} (${textoFechaVencimiento}).`,
            sound: "default",
            data: {
              origen: ORIGEN_NOTIFICACION_CORTE,
              tarjetaId: tarjeta.id,
              tipoAviso: "dia_corte",
              fechaCorteISO: fechaCorte.toISOString(),
            },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: fechaCorte,
            ...(Platform.OS === "android"
              ? { channelId: "cortes-tarjeta" }
              : {}),
          },
        });
      }
    }
  }
}

const ID_NOTIF_AHORRO_MEDIODIA = "finanzas_ahorro_mediodia";

export async function sincronizarNotificacionMediodiaAhorro(
  cajaActiva: boolean,
  hora = 13,
  minuto = 0,
): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(
    ID_NOTIF_AHORRO_MEDIODIA,
  ).catch(() => {});

  if (!cajaActiva) return;

  const tienePermiso = await asegurarPermisosYCanal();
  if (!tienePermiso) return;

  await Notifications.scheduleNotificationAsync({
    identifier: ID_NOTIF_AHORRO_MEDIODIA,
    content: {
      title: "Hora de tu reto de ahorro",
      body: "Es mitad del día: registra tu ahorro de hoy para mantener tu racha activa.",
      sound: "default",
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour: hora,
      minute: minuto,
      ...(Platform.OS === "android" ? { channelId: "cortes-tarjeta" } : {}),
    },
  });
}
