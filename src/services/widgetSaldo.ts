import { requireNativeModule } from "expo-modules-core";
import { NativeModules, Platform } from "react-native";

type ModuloWidgetIos = {
  actualizarSaldoWidget?: (saldo: string) => void;
  leerSaldoWidget?: () => string;
};

let iosWidgetModule: ModuloWidgetIos | null = null;
let estadoModuloIos = "no_evaluado";

function obtenerModuloIos(): ModuloWidgetIos | null {
  if (Platform.OS !== "ios") return null;
  if (iosWidgetModule) return iosWidgetModule;
  try {
    iosWidgetModule = requireNativeModule<ModuloWidgetIos>("FinanzasWidgetIos");
    estadoModuloIos = "ok";
    return iosWidgetModule;
  } catch (e) {
    estadoModuloIos = `error: ${e instanceof Error ? e.message : String(e)}`;
    console.warn("Módulo FinanzasWidgetIos no disponible aún:", e);
    return null;
  }
}

export function actualizarSaldoEnWidgets(saldoFormateado: string): void {
  if (Platform.OS === "android") {
    NativeModules.FinanzasWidgetModule?.actualizarSaldoWidget?.(
      saldoFormateado,
    );
    return;
  }

  if (Platform.OS === "ios") {
    obtenerModuloIos()?.actualizarSaldoWidget?.(saldoFormateado);
  }
}

export function obtenerDiagnosticoWidgetIos(): string {
  if (Platform.OS !== "ios") return "solo_ios";
  const mod = obtenerModuloIos();
  if (!mod) return `mod=${estadoModuloIos}`;
  const leido = mod.leerSaldoWidget?.() ?? "<sin_fn>";
  return `mod=${estadoModuloIos} | group=${leido}`;
}
