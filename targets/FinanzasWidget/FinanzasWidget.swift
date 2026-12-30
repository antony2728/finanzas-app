import WidgetKit
import SwiftUI

private let appGroupId = "group.com.careefre27.finanzasapp"
private let saldoKey = "saldo_total"

struct SaldoEntry: TimelineEntry {
    let date: Date
    let saldoTexto: String
}

struct SaldoProvider: TimelineProvider {
    private func leerSaldo() -> String {
        let defaults = UserDefaults(suiteName: appGroupId)
        return defaults?.string(forKey: saldoKey) ?? "$0.00"
    }

    func placeholder(in context: Context) -> SaldoEntry {
        SaldoEntry(date: Date(), saldoTexto: leerSaldo())
    }

    func getSnapshot(in context: Context, completion: @escaping (SaldoEntry) -> Void) {
        completion(SaldoEntry(date: Date(), saldoTexto: leerSaldo()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<SaldoEntry>) -> Void) {
        let entry = SaldoEntry(date: Date(), saldoTexto: leerSaldo())
        let timeline = Timeline(entries: [entry], policy: .never)
        completion(timeline)
    }
}

struct FinanzasWidgetEntryView: View {
    @Environment(\.widgetFamily) private var family
    var entry: SaldoProvider.Entry

    private var urlIngreso: URL {
        URL(string: "finanzasapp://widget-panel?tipo=ingreso")!
    }

    private var urlEgreso: URL {
        URL(string: "finanzasapp://widget-panel?tipo=egreso")!
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: 6) {
                Image("Icono")
                    .resizable()
                    .scaledToFit()
                    .frame(width: 22, height: 22)
                    .clipShape(RoundedRectangle(cornerRadius: 6))

                Text("Saldo actual")
                    .font(.caption.weight(.semibold))
                    .foregroundColor(Color(red: 0.44, green: 0.44, blue: 0.48))
            }

            Text(entry.saldoTexto)
                .font(.title2.bold())
                .foregroundColor(Color(red: 0.04, green: 0.04, blue: 0.05))
                .minimumScaleFactor(0.7)
                .lineLimit(1)

            if family == .systemMedium {
                HStack(spacing: 8) {
                    Link(destination: urlIngreso) {
                        Text("+ Ingreso")
                            .font(.caption.bold())
                            .foregroundColor(Color(red: 0.08, green: 0.50, blue: 0.24))
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 8)
                            .background(Color(red: 0.86, green: 0.99, blue: 0.91))
                            .clipShape(RoundedRectangle(cornerRadius: 10))
                    }

                    Link(destination: urlEgreso) {
                        Text("- Egreso")
                            .font(.caption.bold())
                            .foregroundColor(Color(red: 0.73, green: 0.11, blue: 0.11))
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 8)
                            .background(Color(red: 1.00, green: 0.89, blue: 0.89))
                            .clipShape(RoundedRectangle(cornerRadius: 10))
                    }
                }
            } else {
                Text("Toca para registrar")
                    .font(.caption2.weight(.medium))
                    .foregroundColor(Color(red: 0.15, green: 0.39, blue: 0.92))
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .widgetURL(URL(string: "finanzasapp://widget-panel"))
    }
}

struct FinanzasWidget: Widget {
    let kind: String = "FinanzasWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: SaldoProvider()) { entry in
            if #available(iOS 17.0, *) {
                FinanzasWidgetEntryView(entry: entry)
                    .containerBackground(Color.white, for: .widget)
            } else {
                FinanzasWidgetEntryView(entry: entry)
                    .padding()
                    .background(Color.white)
            }
        }
        .configurationDisplayName("Registro Rápido Finanzas")
        .description("Muestra tu saldo en blanco y abre ingresos o egresos.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

@main
struct FinanzasWidgetBundle: WidgetBundle {
    var body: some Widget {
        FinanzasWidget()
    }
}