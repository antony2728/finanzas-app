/** @type {import('@bacons/apple-targets').Config} */
module.exports = {
  type: "widget",
  name: "FinanzasWidget",
  displayName: "Registro Rápido Finanzas",
  bundleIdentifier: ".FinanzasWidget",
  entitlements: {
    "com.apple.security.application-groups": [
      "group.com.careefre27.finanzasapp",
    ],
  },
  frameworks: ["WidgetKit", "SwiftUI"],
};
