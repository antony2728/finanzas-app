import ExpoModulesCore
import WidgetKit

public class FinanzasWidgetIosModule: Module {
  public func definition() -> ModuleDefinition {
    Name("FinanzasWidgetIos")

    Function("actualizarSaldoWidget") { (saldoFormateado: String) in
      let defaults = UserDefaults(suiteName: "group.com.careefre27.finanzasapp")
      defaults?.set(saldoFormateado, forKey: "saldo_total")

      if #available(iOS 14.0, *) {
        WidgetCenter.shared.reloadTimelines(ofKind: "FinanzasWidget")
      }
    }

    Function("leerSaldoWidget") { () -> String in
      let defaults = UserDefaults(suiteName: "group.com.careefre27.finanzasapp")
      return defaults?.string(forKey: "saldo_total") ?? "<nil>"
    }

  }
}
