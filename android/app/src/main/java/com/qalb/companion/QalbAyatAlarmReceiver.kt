package com.qalb.companion

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import org.json.JSONArray
import org.json.JSONObject

class QalbAyatAlarmReceiver : BroadcastReceiver() {

    companion object {
        const val ACTION_SHOW_AYAT = "com.qalb.companion.ACTION_SHOW_AYAT_REMINDER"
        const val CHANNEL_ID = "qalb_ayat_reminder"
        const val CHANNEL_NAME = "Ayat of the Day"
        const val CHANNEL_DESCRIPTION = "Gentle daily Quran verse reminders from QALB"
        const val PREFS_NAME = "qalb_ayat_alarms_prefs"
        const val KEY_SAVED_ALARMS_JSON = "saved_ayat_alarms_json"

        const val EXTRA_ALARM_ID = "extra_alarm_id"
        const val EXTRA_TITLE = "extra_title"
        const val EXTRA_BODY = "extra_body"
        const val EXTRA_DEEP_LINK = "extra_deep_link"
        const val EXTRA_VERSE_ID = "extra_verse_id"
        const val EXTRA_SURAH_NUMBER = "extra_surah_number"
        const val EXTRA_AYAH_NUMBER = "extra_ayah_number"

        private const val MIN_ALARM_ID = 40100
        private const val MAX_ALARM_ID = 40140

        fun ensureChannel(context: Context) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
                ?: return
            val existing = manager.getNotificationChannel(CHANNEL_ID)
            if (existing != null) return
            val channel = NotificationChannel(
                CHANNEL_ID,
                CHANNEL_NAME,
                NotificationManager.IMPORTANCE_DEFAULT
            ).apply {
                description = CHANNEL_DESCRIPTION
                enableVibration(true)
            }
            manager.createNotificationChannel(channel)
        }

        fun showNotification(
            context: Context,
            notificationId: Int,
            title: String,
            body: String,
            deepLink: String
        ): Boolean {
            val appContext = context.applicationContext
            ensureChannel(appContext)
            if (!NotificationManagerCompat.from(appContext).areNotificationsEnabled()) {
                return false
            }

            val safeLink = if (deepLink.startsWith("qalb://", ignoreCase = true)) {
                deepLink
            } else {
                "qalb://quran"
            }

            val launchIntent = Intent(appContext, MainActivity::class.java).apply {
                action = Intent.ACTION_VIEW
                data = Uri.parse(safeLink)
                flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_NEW_TASK
            }

            val pendingFlags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            val contentPendingIntent = PendingIntent.getActivity(
                appContext,
                notificationId,
                launchIntent,
                pendingFlags
            )

            val notification = NotificationCompat.Builder(appContext, CHANNEL_ID)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(title)
                .setContentText(body.lineSequence().firstOrNull() ?: body)
                .setStyle(NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                .setCategory(NotificationCompat.CATEGORY_REMINDER)
                .setAutoCancel(true)
                .setContentIntent(contentPendingIntent)
                .build()

            return try {
                NotificationManagerCompat.from(appContext).notify(notificationId, notification)
                true
            } catch (_: SecurityException) {
                false
            } catch (_: Exception) {
                false
            }
        }

        fun cancelAllScheduled(context: Context) {
            val appContext = context.applicationContext
            val alarmManager = appContext.getSystemService(Context.ALARM_SERVICE) as? AlarmManager
                ?: return
            val flags = PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
            for (id in MIN_ALARM_ID..MAX_ALARM_ID) {
                val intent = Intent(appContext, QalbAyatAlarmReceiver::class.java).apply {
                    action = ACTION_SHOW_AYAT
                }
                val pi = PendingIntent.getBroadcast(appContext, id, intent, flags)
                if (pi != null) {
                    alarmManager.cancel(pi)
                    pi.cancel()
                }
            }
        }

        fun scheduleFromJsonArray(context: Context, alarmsJson: JSONArray): Int {
            val appContext = context.applicationContext
            ensureChannel(appContext)
            cancelAllScheduled(appContext)

            val alarmManager = appContext.getSystemService(Context.ALARM_SERVICE) as? AlarmManager
                ?: return 0
            val nowMs = System.currentTimeMillis()
            val piFlags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            var scheduled = 0

            for (i in 0 until alarmsJson.length()) {
                val obj = alarmsJson.optJSONObject(i) ?: continue
                val id = obj.optInt("id", MIN_ALARM_ID + i).coerceIn(MIN_ALARM_ID, MAX_ALARM_ID)
                val triggerAtMs = obj.optLong("triggerAtMs", 0L)
                if (triggerAtMs <= nowMs + 5_000L) continue

                val title = obj.optString("title", "Ayat of the Day | QALB")
                val body = obj.optString("body", "Tap to read today’s Ayah.")
                val deepLink = obj.optString("deepLink", "qalb://quran")
                val verseId = obj.optString("verseId", "")
                val surahNumber = obj.optInt("surahNumber", 1)
                val ayahNumber = obj.optInt("ayahNumber", 1)

                val intent = Intent(appContext, QalbAyatAlarmReceiver::class.java).apply {
                    action = ACTION_SHOW_AYAT
                    putExtra(EXTRA_ALARM_ID, id)
                    putExtra(EXTRA_TITLE, title)
                    putExtra(EXTRA_BODY, body)
                    putExtra(EXTRA_DEEP_LINK, deepLink)
                    putExtra(EXTRA_VERSE_ID, verseId)
                    putExtra(EXTRA_SURAH_NUMBER, surahNumber)
                    putExtra(EXTRA_AYAH_NUMBER, ayahNumber)
                }

                val pendingIntent = PendingIntent.getBroadcast(appContext, id, intent, piFlags)
                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                        alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pendingIntent)
                    } else {
                        alarmManager.set(AlarmManager.RTC_WAKEUP, triggerAtMs, pendingIntent)
                    }
                    scheduled++
                } catch (_: SecurityException) {
                    // Fallback if OS restricts wakeup scheduling
                } catch (_: Exception) {
                    // Skip invalid item cleanly
                }
            }
            return scheduled
        }

        fun persistAndSchedule(context: Context, alarmsJson: JSONArray): Int {
            val appContext = context.applicationContext
            appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putString(KEY_SAVED_ALARMS_JSON, alarmsJson.toString())
                .apply()
            return scheduleFromJsonArray(appContext, alarmsJson)
        }

        fun clearPersistedAndCancel(context: Context) {
            val appContext = context.applicationContext
            appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .remove(KEY_SAVED_ALARMS_JSON)
                .apply()
            cancelAllScheduled(appContext)
        }

        fun reschedulePersisted(context: Context) {
            val appContext = context.applicationContext
            val raw = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .getString(KEY_SAVED_ALARMS_JSON, null) ?: return
            try {
                val arr = JSONArray(raw)
                scheduleFromJsonArray(appContext, arr)
            } catch (_: Exception) {
                // ignore malformed storage
            }
        }
    }

    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action ?: return
        if (action == ACTION_SHOW_AYAT) {
            val id = intent.getIntExtra(EXTRA_ALARM_ID, MIN_ALARM_ID)
            val title = intent.getStringExtra(EXTRA_TITLE) ?: "Ayat of the Day | QALB"
            val body = intent.getStringExtra(EXTRA_BODY) ?: "Tap to read today’s Ayah."
            val deepLink = intent.getStringExtra(EXTRA_DEEP_LINK) ?: "qalb://quran"
            showNotification(context, id, title, body, deepLink)
            return
        }
        if (
            action == Intent.ACTION_BOOT_COMPLETED ||
            action == Intent.ACTION_TIME_CHANGED ||
            action == Intent.ACTION_TIMEZONE_CHANGED
        ) {
            reschedulePersisted(context)
        }
    }
}
