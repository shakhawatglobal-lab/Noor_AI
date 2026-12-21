# ProGuard / R8 rules for QALB Android (Capacitor 9 + Jetpack Glance widgets)

# Preserve Capacitor plugin annotations, bridge classes, and custom QalbWidgetBridgePlugin
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keepclassmembers class * extends com.getcapacitor.Plugin {
    @com.getcapacitor.annotation.PluginMethod <methods>;
}
-keep class com.qalb.companion.widget.** { *; }

# Keep Jetpack Glance AppWidget receivers and WorkManager workers instantiated reflectively
-keep public class * extends android.appwidget.AppWidgetProvider
-keep public class * extends androidx.glance.appwidget.GlanceAppWidgetReceiver
-keep public class * extends androidx.work.CoroutineWorker {
    public <init>(android.content.Context, androidx.work.WorkerParameters);
}

# Preserve line numbers for crash stack traces
-keepattributes SourceFile,LineNumberTable
-keepattributes *Annotation*
