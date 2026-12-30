      const widgetProviderKt = `package ${packageName}

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.RemoteViews

class FinanzasWidgetProvider : AppWidgetProvider() {
    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        val prefs = context.getSharedPreferences("finanzas_widget_prefs", Context.MODE_PRIVATE)
        val saldoTexto = prefs.getString("saldo_total", "$0.00") ?: "$0.00"

        for (appWidgetId in appWidgetIds) {
            val views = RemoteViews(context.packageName, R.layout.finanzas_widget)
            views.setTextViewText(R.id.widget_saldo, saldoTexto)

            val generalIntent = Intent(Intent.ACTION_VIEW, Uri.parse("finanzasapp://widget-panel")).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
            }
            val generalPending = PendingIntent.getActivity(
                context,
                appWidgetId * 10 + 1,
                generalIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.widget_root, generalPending)

            val ingresoIntent = Intent(Intent.ACTION_VIEW, Uri.parse("finanzasapp://widget-panel?tipo=ingreso")).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
            }
            val ingresoPending = PendingIntent.getActivity(
                context,
                appWidgetId * 10 + 2,
                ingresoIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.btn_widget_ingreso, ingresoPending)

            val egresoIntent = Intent(Intent.ACTION_VIEW, Uri.parse("finanzasapp://widget-panel?tipo=egreso")).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
            }
            val egresoPending = PendingIntent.getActivity(
                context,
                appWidgetId * 10 + 3,
                egresoIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.btn_widget_egreso, egresoPending)

            appWidgetManager.updateAppWidget(appWidgetId, views)
        }
    }
}
`;
