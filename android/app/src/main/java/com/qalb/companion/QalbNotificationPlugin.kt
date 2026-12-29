package com.qalb.companion

import android.Manifest
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import org.json.JSONArray

@CapacitorPlugin(
    name = "QalbNotification",
    permissions = [
        Permission(
            alias = "notifications",
            strings = [Manifest.permission.POST_NOTIFICATIONS]
        )
    ]
)
class QalbNotificationPlugin : Plugin() {

    companion object {
        private const val PREFS_NAME = "qalb_notifications_prefs"
        private const val KEY_ASKED_POST_NOTIFICATIONS = "asked_post_notifications"
        private const val ALIAS_NOTIFICATIONS = "notifications"
    }

    @Volatile
    private var requestInFlight = false

    private fun hasAskedBefore(): Boolean {
        return try {
            context.applicationContext
                .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .getBoolean(KEY_ASKED_POST_NOTIFICATIONS, false)
        } catch (_: Exception) {
            false
        }
    }

    private fun markAsked() {
        try {
            context.applicationContext
                .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putBoolean(KEY_ASKED_POST_NOTIFICATIONS, true)
                .apply()
        } catch (_: Exception) {
            // Ignore preference write failures
        }
    }

    private fun areSystemNotificationsEnabled(): Boolean {
        return try {
            NotificationManagerCompat.from(context.applicationContext).areNotificationsEnabled()
        } catch (_: Exception) {
            true
        }
    }

    private fun resolvePermissionState(): String {
        val systemEnabled = areSystemNotificationsEnabled()
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            return if (systemEnabled) "granted" else "denied"
        }

        val granted = ContextCompat.checkSelfPermission(
            context.applicationContext,
            Manifest.permission.POST_NOTIFICATIONS
        ) == PackageManager.PERMISSION_GRANTED

        if (granted) {
            return if (systemEnabled) "granted" else "denied"
        }

        if (!hasAskedBefore()) {
            return "default"
        }

        val hostActivity = activity
        val canShowRationale = hostActivity != null && ActivityCompat.shouldShowRequestPermissionRationale(
            hostActivity,
            Manifest.permission.POST_NOTIFICATIONS
        )
        return if (canShowRationale) "default" else "denied"
    }

    private fun buildStatusPayload(inFlight: Boolean = false): JSObject {
        return JSObject().apply {
            put("permission", resolvePermissionState())
            put("areNotificationsEnabled", areSystemNotificationsEnabled())
            put("canOpenSettings", true)
            put("sdkInt", Build.VERSION.SDK_INT)
            if (inFlight) {
                put("inFlight", true)
            }
        }
    }

    @PluginMethod
    fun checkPermission(call: PluginCall) {
        call.resolve(buildStatusPayload())
    }

    @PluginMethod
    fun requestPermission(call: PluginCall) {
        val currentState = resolvePermissionState()
        if (currentState == "granted") {
            call.resolve(buildStatusPayload())
            return
        }

        // Android < 13 has no runtime POST_NOTIFICATIONS dialog; user must toggle in Settings
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            call.resolve(buildStatusPayload())
            return
        }

        // Permanently denied on Android 13+: do not loop system prompt
        if (currentState == "denied") {
            call.resolve(buildStatusPayload())
            return
        }

        if (requestInFlight) {
            call.resolve(buildStatusPayload(inFlight = true))
            return
        }

        if (activity == null) {
            call.resolve(buildStatusPayload())
            return
        }

        requestInFlight = true
        markAsked()
        try {
            requestPermissionForAlias(ALIAS_NOTIFICATIONS, call, "handleNotificationPermissionResult")
        } catch (_: Exception) {
            requestInFlight = false
            call.resolve(buildStatusPayload())
        }
    }

    @PermissionCallback
    private fun handleNotificationPermissionResult(call: PluginCall) {
        requestInFlight = false
        call.resolve(buildStatusPayload())
    }

    @PluginMethod
    fun openNotificationSettings(call: PluginCall) {
        val appContext = context.applicationContext
        val packageName = appContext.packageName

        val primaryIntent = Intent().apply {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                action = Settings.ACTION_APP_NOTIFICATION_SETTINGS
                putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
            } else {
                action = "android.settings.APP_NOTIFICATION_SETTINGS"
                putExtra("app_package", packageName)
                putExtra("app_uid", appContext.applicationInfo.uid)
            }
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }

        val fallbackIntent = Intent(
            Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
            Uri.fromParts("package", packageName, null)
        ).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }

        val opened = try {
            appContext.startActivity(primaryIntent)
            true
        } catch (_: ActivityNotFoundException) {
            try {
                appContext.startActivity(fallbackIntent)
                true
            } catch (_: Exception) {
                false
            }
        } catch (_: Exception) {
            try {
                appContext.startActivity(fallbackIntent)
                true
            } catch (_: Exception) {
                false
            }
        }

        call.resolve(JSObject().apply { put("opened", opened) })
    }

    @PluginMethod
    fun scheduleAyatReminders(call: PluginCall) {
        val alarms = call.getArray("alarms")
        if (alarms == null) {
            call.resolve(JSObject().apply {
                put("ok", false)
                put("scheduledCount", 0)
            })
            return
        }
        val jsonArr = JSONArray()
        for (i in 0 until alarms.length()) {
            val item = alarms.optJSONObject(i)
            if (item != null) {
                jsonArr.put(item)
            }
        }
        val scheduledCount = QalbAyatAlarmReceiver.persistAndSchedule(context.applicationContext, jsonArr)
        call.resolve(JSObject().apply {
            put("ok", true)
            put("scheduledCount", scheduledCount)
        })
    }

    @PluginMethod
    fun cancelAyatReminders(call: PluginCall) {
        QalbAyatAlarmReceiver.clearPersistedAndCancel(context.applicationContext)
        call.resolve(JSObject().apply { put("ok", true) })
    }

    @PluginMethod
    fun showAyatNotificationNow(call: PluginCall) {
        val title = call.getString("title") ?: "Ayat of the Day | QALB"
        val body = call.getString("body") ?: "Tap to read today’s Ayah."
        val deepLink = call.getString("deepLink") ?: "qalb://quran"
        val shown = QalbAyatAlarmReceiver.showNotification(
            context.applicationContext,
            40199,
            title,
            body,
            deepLink
        )
        call.resolve(JSObject().apply {
            put("ok", shown)
            put("shown", shown)
        })
    }

    override fun handleOnDestroy() {
        requestInFlight = false
        super.handleOnDestroy()
    }
}
