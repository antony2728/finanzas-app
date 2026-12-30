Pod::Spec.new do |s|
  s.name           = 'finanzas-widget-ios'
  s.version        = '1.0.0'
  s.summary        = 'Modulo nativo iOS para sincronizar saldo con WidgetKit'
  s.description    = 'Puente Expo Modules para escribir saldo en App Group y recargar FinanzasWidget.'
  s.license        = 'MIT'
  s.author         = 'finanzas-app'
  s.homepage       = 'https://expo.dev'
  s.platforms      = { :ios => '15.1' }
  s.source         = { :git => '', :tag => s.version.to_s }

  s.dependency 'ExpoModulesCore'

  s.swift_version  = '5.0'
  s.source_files   = '*.swift'
  s.frameworks     = 'WidgetKit'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'CLANG_ENABLE_MODULES' => 'YES'
  }
end
