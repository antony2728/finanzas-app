const {
  withAndroidManifest,
  withDangerousMod,
} = require("@expo/config-plugins");
const fs = require("fs");
const path = require("path");

const withFinanzasWidget = (config) => {
  config = withAndroidManifest(config, (mod) => {
    const mainApplication = mod.modResults.manifest.application[0];
    mainApplication.receiver = mainApplication.receiver || [];

    const yaExiste = mainApplication.receiver.some(
      (r) => r.$["android:name"] === ".FinanzasWidgetProvider",
    );

    if (!yaExiste) {
      mainApplication.receiver.push({
        $: {
          "android:name": ".FinanzasWidgetProvider",
          "android:exported": "true",
          "android:label": "Registro Rápido Finanzas",
        },
        "intent-filter": [
          {
            action: [
              {
                $: {
                  "android:name": "android.appwidget.action.APPWIDGET_UPDATE",
                },
              },
            ],
          },
        ],
        "meta-data": [
          {
            $: {
              "android:name": "android.appwidget.provider",
              "android:resource": "@xml/finanzas_widget_info",
            },
          },
        ],
      });
    }

    return mod;
  });

  config = withDangerousMod(config, [
    "android",
    async (mod) => {
      const projectRoot = mod.modRequest.projectRoot;
      const packageName =
        config.android?.package || "com.careefre27.finanzasapp";
      const packagePath = packageName.replace(/\./g, "/");

      const resDir = path.join(
        projectRoot,
        "android",
        "app",
        "src",
        "main",
        "res",
      );
      const layoutDir = path.join(resDir, "layout");
      const drawableDir = path.join(resDir, "drawable");
      const xmlDir = path.join(resDir, "xml");
      const javaDir = path.join(
        projectRoot,
        "android",
        "app",
        "src",
        "main",
        "java",
        packagePath,
      );

      fs.mkdirSync(layoutDir, { recursive: true });
      fs.mkdirSync(drawableDir, { recursive: true });
      fs.mkdirSync(xmlDir, { recursive: true });
      fs.mkdirSync(javaDir, { recursive: true });

      // Copia tu PNG del ícono UI del Beagle (ajusta la ruta si lo guardaste con otro nombre)
      const candidatesIconUi = [
        path.join(projectRoot, "assets", "Icono.png"),
        path.join(projectRoot, "assets", "Icono.png"),
        path.join(projectRoot, "assets", "Icono.png"),
      ];
      const iconSource = candidatesIconUi.find((p) => fs.existsSync(p));
      if (iconSource) {
        fs.copyFileSync(iconSource, path.join(drawableDir, "ic_beagle_ui.png"));
      }

      const bgCardXml = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#FFFFFF" />
    <corners android:radius="20dp" />
    <stroke android:width="1dp" android:color="#E4E4E7" />
</shape>
`;
      fs.writeFileSync(path.join(drawableDir, "bg_widget_card.xml"), bgCardXml);

      const bgIngresoXml = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#DCFCE7" />
    <corners android:radius="12dp" />
</shape>
`;
      fs.writeFileSync(
        path.join(drawableDir, "bg_btn_ingreso.xml"),
        bgIngresoXml,
      );

      const bgEgresoXml = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android"
    android:shape="rectangle">
    <solid android:color="#FEE2E2" />
    <corners android:radius="12dp" />
</shape>
`;
      fs.writeFileSync(
        path.join(drawableDir, "bg_btn_egreso.xml"),
        bgEgresoXml,
      );

      const widgetLayoutXml = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/widget_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:orientation="vertical"
    android:gravity="center_vertical"
    android:padding="14dp"
    android:background="@drawable/bg_widget_card">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="horizontal"
        android:gravity="center_vertical">

        <ImageView
            android:id="@+id/widget_beagle_icon"
            android:layout_width="24dp"
            android:layout_height="24dp"
            android:src="@drawable/ic_beagle_ui"
            android:contentDescription="Beagle"
            android:scaleType="fitCenter" />

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginStart="8dp"
            android:text="Saldo actual"
            android:textColor="#71717A"
            android:textSize="12sp"
            android:textStyle="bold" />
    </LinearLayout>

    <TextView
        android:id="@+id/widget_saldo"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="6dp"
        android:text="$0.00"
        android:textColor="#09090B"
        android:textSize="20sp"
        android:textStyle="bold"
        android:maxLines="1" />

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="horizontal"
        android:layout_marginTop="10dp">

        <TextView
            android:id="@+id/btn_widget_ingreso"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:gravity="center"
            android:text="+ Ingreso"
            android:textColor="#15803D"
            android:textSize="12sp"
            android:textStyle="bold"
            android:paddingVertical="7dp"
            android:background="@drawable/bg_btn_ingreso" />

        <TextView
            android:id="@+id/btn_widget_egreso"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:gravity="center"
            android:layout_marginStart="8dp"
            android:text="- Egreso"
            android:textColor="#B91C1C"
            android:textSize="12sp"
            android:textStyle="bold"
            android:paddingVertical="7dp"
            android:background="@drawable/bg_btn_egreso" />
    </LinearLayout>
</LinearLayout>
`;
      fs.writeFileSync(
        path.join(layoutDir, "finanzas_widget.xml"),
        widgetLayoutXml,
      );

      const widgetInfoXml = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:initialLayout="@layout/finanzas_widget"
    android:minWidth="160dp"
    android:minHeight="76dp"
    android:resizeMode="horizontal|vertical"
    android:updatePeriodMillis="86400000"
    android:widgetCategory="home_screen" />
`;
      fs.writeFileSync(
        path.join(xmlDir, "finanzas_widget_info.xml"),
        widgetInfoXml,
      );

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
      fs.writeFileSync(
        path.join(javaDir, "FinanzasWidgetProvider.kt"),
        widgetProviderKt,
      );

      const widgetModuleKt = `package ${packageName}

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

class FinanzasWidgetModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "FinanzasWidgetModule"

    @ReactMethod
    fun actualizarSaldoWidget(saldoFormateado: String) {
        val prefs = reactContext.getSharedPreferences("finanzas_widget_prefs", Context.MODE_PRIVATE)
        prefs.edit().putString("saldo_total", saldoFormateado).apply()

        val appWidgetManager = AppWidgetManager.getInstance(reactContext)
        val componentName = ComponentName(reactContext, FinanzasWidgetProvider::class.java)
        val widgetIds = appWidgetManager.getAppWidgetIds(componentName)

        if (widgetIds.isNotEmpty()) {
            val intent = Intent(reactContext, FinanzasWidgetProvider::class.java).apply {
                action = AppWidgetManager.ACTION_APPWIDGET_UPDATE
                putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, widgetIds)
            }
            reactContext.sendBroadcast(intent)
        }
    }
}
`;
      fs.writeFileSync(
        path.join(javaDir, "FinanzasWidgetModule.kt"),
        widgetModuleKt,
      );

      const widgetPackageKt = `package ${packageName}

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class FinanzasWidgetPackage : ReactPackage {
    override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> {
        return listOf(FinanzasWidgetModule(reactContext))
    }

    override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> {
        return emptyList()
    }
}
`;
      fs.writeFileSync(
        path.join(javaDir, "FinanzasWidgetPackage.kt"),
        widgetPackageKt,
      );

      const mainApplicationPath = path.join(javaDir, "MainApplication.kt");
      if (fs.existsSync(mainApplicationPath)) {
        let mainAppContent = fs.readFileSync(mainApplicationPath, "utf8");
        if (!mainAppContent.includes("FinanzasWidgetPackage()")) {
          mainAppContent = mainAppContent.replace(
            /PackageList\(this\)\.packages\.apply\s*\{/,
            "PackageList(this).packages.apply {\n              add(FinanzasWidgetPackage())",
          );
          fs.writeFileSync(mainApplicationPath, mainAppContent);
        }
      }

      return mod;
    },
  ]);

  return config;
};

module.exports = withFinanzasWidget;
