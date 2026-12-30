package com.qalb.companion

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import org.json.JSONArray
import org.json.JSONObject

class QalbPrayerAlarmReceiver : BroadcastReceiver() {

    companion object {
        const val ACTION_PRAYER_ALARM = "com.qalb.companion.ACTION_PRAYER_ALARM"

        const val CHANNEL_CHIME = "qalb_prayer_chime"
        const val CHANNEL_SILENT = "qalb_prayer_silent"
        const val CHANNEL_REMINDER = "qalb_prayer_reminder"

        const val PREFS_NAME = "qalb_prayer_alarms_prefs"
        const val KEY_SAVED_ALARMS_JSON = "saved_prayer_alarms_json"
        const val KEY_FIRED_DEDUPE_JSON = "fired_prayer_dedupe_json"
        const val KEY_NEEDS_RESYNC = "needs_resync_after_time_change"

        const val EXTRA_ALARM_ID = "extra_alarm_id"
        const val EXTRA_KIND = "extra_kind"
        const val EXTRA_DEDUPE_KEY = "extra_dedupe_key"
        const val EXTRA_TITLE = "extra_title"
        const val EXTRA_BODY = "extra_body"
        const val EXTRA_PLAYBACK_MODE = "extra_playback_mode"
        const val EXTRA_TRACK_FILE = "extra_track_file"
        const val EXTRA_VOLUME = "extra_volume"
        const val EXTRA_MUTED = "extra_muted"
        const val EXTRA_DEEP_LINK = "extra_deep_link"

        private const val MIN_ALARM_ID = 41000
        private const val MAX_ALARM_ID = 41999
        private const val MAX_DEDUPE_KEYS = 80

        fun ensureChannels(context: Context) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
                ?: return

            if (manager.getNotificationChannel(CHANNEL_CHIME) == null) {
                val defaultSound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
                val attrs = AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
                manager.createNotificationChannel(
                    NotificationChannel(
                        CHANNEL_CHIME,
                        "Prayer Time Alerts",
                        NotificationManager.IMPORTANCE_HIGH
                    ).apply {
                        description = "Exact prayer time alerts with gentle notification sound"
                        setSound(defaultSound, attrs)
                        enableVibration(true)
                        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                    }
                )
            }

            if (manager.getNotificationChannel(CHANNEL_SILENT) == null) {
                manager.createNotificationChannel(
                    NotificationChannel(
                        CHANNEL_SILENT,
                        "Silent Prayer Alerts",
                        NotificationManager.IMPORTANCE_DEFAULT
                    ).apply {
                        description = "Visual prayer notifications without sound"
                        setSound(null, null)
                        enableVibration(false)
                        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                    }
                )
            }

            if (manager.getNotificationChannel(CHANNEL_REMINDER) == null) {
                val defaultSound = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
                val attrs = AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
                manager.createNotificationChannel(
                    NotificationChannel(
                        CHANNEL_REMINDER,
                        "Pre-Prayer Reminders",
                        NotificationManager.IMPORTANCE_HIGH
                    ).apply {
                        description = "Preparation reminders before obligatory prayer times"
                        setSound(defaultSound, attrs)
                        enableVibration(true)
                        lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                    }
                )
            }
        }

        fun canScheduleExactAlarms(context: Context): Boolean {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
            val am = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return false
            return try {
                am.canScheduleExactAlarms()
            } catch (_: Exception) {
                false
            }
        }

        fun isIgnoringBatteryOptimizations(context: Context): Boolean {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true
            val pm = context.getSystemService(Context.POWER_SERVICE) as? PowerManager ?: return false
            return try {
                pm.isIgnoringBatteryOptimizations(context.packageName)
            } catch (_: Exception) {
                false
            }
        }

        fun getScheduledFutureCount(context: Context): Int {
            val raw = context.applicationContext
                .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .getString(KEY_SAVED_ALARMS_JSON, null) ?: return 0
            val nowMs = System.currentTimeMillis()
            return try {
                val arr = JSONArray(raw)
                var count = 0
                for (i in 0 until arr.length()) {
                    val obj = arr.optJSONObject(i) ?: continue
                    if (obj.optLong("triggerAtMs", 0L) > nowMs) {
                        count++
                    }
                }
                count
            } catch (_: Exception) {
                0
            }
        }

        fun needsResyncAfterTimeChange(context: Context): Boolean {
            return context.applicationContext
                .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .getBoolean(KEY_NEEDS_RESYNC, false)
        }

        private fun hasFired(context: Context, dedupeKey: String): Boolean {
            if (dedupeKey.isBlank()) return false
            val raw = context.applicationContext
                .getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .getString(KEY_FIRED_DEDUPE_JSON, null) ?: return false
            return try {
                val arr = JSONArray(raw)
                for (i in 0 until arr.length()) {
                    if (arr.optString(i) == dedupeKey) return true
                }
                false
            } catch (_: Exception) {
                false
            }
        }

        private fun markFired(context: Context, dedupeKey: String) {
            if (dedupeKey.isBlank()) return
            val prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val list = mutableListOf<String>()
            val raw = prefs.getString(KEY_FIRED_DEDUPE_JSON, null)
            if (raw != null) {
                try {
                    val arr = JSONArray(raw)
                    for (i in 0 until arr.length()) {
                        val v = arr.optString(i)
                        if (v.isNotBlank() && v != dedupeKey) {
                            list.add(v)
                        }
                    }
                } catch (_: Exception) {
                    // reset corrupted buffer
                }
            }
            list.add(dedupeKey)
            val trimmed = if (list.size > MAX_DEDUPE_KEYS) list.takeLast(MAX_DEDUPE_KEYS) else list
            val out = JSONArray()
            for (item in trimmed) out.put(item)
            prefs.edit().putString(KEY_FIRED_DEDUPE_JSON, out.toString()).apply()
        }

        fun cancelAllScheduled(context: Context) {
            val appContext = context.applicationContext
            val alarmManager = appContext.getSystemService(Context.ALARM_SERVICE) as? AlarmManager
                ?: return
            val flags = PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
            for (id in MIN_ALARM_ID..MAX_ALARM_ID) {
                val intent = Intent(appContext, QalbPrayerAlarmReceiver::class.java).apply {
                    action = ACTION_PRAYER_ALARM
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
            ensureChannels(appContext)
            cancelAllScheduled(appContext)

            val alarmManager = appContext.getSystemService(Context.ALARM_SERVICE) as? AlarmManager
                ?: return 0
            val exactAllowed = canScheduleExactAlarms(appContext)
            val nowMs = System.currentTimeMillis()
            val piFlags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            var scheduled = 0

            val showIntent = Intent(appContext, MainActivity::class.java).apply {
                action = Intent.ACTION_VIEW
                data = Uri.parse("qalb://prayer-times")
                flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP or
                    Intent.FLAG_ACTIVITY_NEW_TASK
            }

            for (i in 0 until alarmsJson.length()) {
                val obj = alarmsJson.optJSONObject(i) ?: continue
                val id = obj.optInt("id", MIN_ALARM_ID + i).coerceIn(MIN_ALARM_ID, MAX_ALARM_ID)
                val triggerAtMs = obj.optLong("triggerAtMs", 0L)
                if (triggerAtMs <= nowMs + 3_000L) continue

                val kind = obj.optString("kind", "exact")
                val dedupeKey = obj.optString("dedupeKey", "")
                if (dedupeKey.isNotBlank() && hasFired(appContext, dedupeKey)) continue

                val title = obj.optString("title", "Prayer Time · QALB")
                val body = obj.optString("body", "It is time for Salah.")
                val playbackMode = obj.optString("playbackMode", "full_adhan")
                val trackFile = QalbAdhanAudioService.sanitizeTrackFile(obj.optString("trackFile"))
                val volume = obj.optInt("volume", 85).coerceIn(0, 100)
                val muted = obj.optBoolean("muted", false)
                val deepLink = obj.optString("deepLink", "qalb://prayer-times")

                val intent = Intent(appContext, QalbPrayerAlarmReceiver::class.java).apply {
                    action = ACTION_PRAYER_ALARM
                    putExtra(EXTRA_ALARM_ID, id)
                    putExtra(EXTRA_KIND, kind)
                    putExtra(EXTRA_DEDUPE_KEY, dedupeKey)
                    putExtra(EXTRA_TITLE, title)
                    putExtra(EXTRA_BODY, body)
                    putExtra(EXTRA_PLAYBACK_MODE, playbackMode)
                    putExtra(EXTRA_TRACK_FILE, trackFile)
                    putExtra(EXTRA_VOLUME, volume)
                    putExtra(EXTRA_MUTED, muted)
                    putExtra(EXTRA_DEEP_LINK, deepLink)
                }

                val pendingIntent = PendingIntent.getBroadcast(appContext, id, intent, piFlags)
                val useAlarmClock =
                    exactAllowed && kind == "exact" && playbackMode != "silent" && !muted && volume > 0

                try {
                    if (useAlarmClock) {
                        val showPi = PendingIntent.getActivity(appContext, id, showIntent, piFlags)
                        val info = AlarmManager.AlarmClockInfo(triggerAtMs, showPi)
                        alarmManager.setAlarmClock(info, pendingIntent)
                    } else if (exactAllowed) {
                        alarmManager.setExactAndAllowWhileIdle(
                            AlarmManager.RTC_WAKEUP,
                            triggerAtMs,
                            pendingIntent
                        )
                    } else {
                        alarmManager.setAndAllowWhileIdle(
                            AlarmManager.RTC_WAKEUP,
                            triggerAtMs,
                            pendingIntent
                        )
                    }
                    scheduled++
                } catch (_: SecurityException) {
                    try {
                        alarmManager.setAndAllowWhileIdle(
                            AlarmManager.RTC_WAKEUP,
                            triggerAtMs,
                            pendingIntent
                        )
                        scheduled++
                    } catch (_: Exception) {
                        // Skip invalid alarm cleanly
                    }
                } catch (_: Exception) {
                    // Skip invalid alarm cleanly
                }
            }
            return scheduled
        }

        fun persistAndSchedule(context: Context, alarmsJson: JSONArray): Int {
            val appContext = context.applicationContext
            appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .putString(KEY_SAVED_ALARMS_JSON, alarmsJson.toString())
                .putBoolean(KEY_NEEDS_RESYNC, false)
                .apply()
            return scheduleFromJsonArray(appContext, alarmsJson)
        }

        fun clearPersistedAndCancel(context: Context) {
            val appContext = context.applicationContext
            appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                .edit()
                .remove(KEY_SAVED_ALARMS_JSON)
                .putBoolean(KEY_NEEDS_RESYNC, false)
                .apply()
            cancelAllScheduled(appContext)
        }

        fun reschedulePersisted(context: Context, markNeedsResync: Boolean = false) {
            val appContext = context.applicationContext
            val prefs = appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            if (markNeedsResync) {
                prefs.edit().putBoolean(KEY_NEEDS_RESYNC, true).apply()
            }
            val raw = prefs.getString(KEY_SAVED_ALARMS_JSON, null) ?: return
            try {
                scheduleFromJsonArray(appContext, JSONArray(raw))
            } catch (_: Exception) {
                // Ignore malformed stored JSON
            }
        }

        private fun postStandardNotification(
            context: Context,
            notificationId: Int,
            channelId: String,
            title: String,
            body: String,
            deepLink: String
        ): Boolean {
            val appContext = context.applicationContext
            ensureChannels(appContext)
            if (!NotificationManagerCompat.from(appContext).areNotificationsEnabled()) {
                return false
            }

            val safeLink = if (deepLink.startsWith("qalb://", ignoreCase = true)) {
                deepLink
            } else {
                "qalb://prayer-times"
            }

            val launchIntent = Intent(appContext, MainActivity::class.java).apply {
                action = Intent.ACTION_VIEW
                data = Uri.parse(safeLink)
                flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or
                    Intent.FLAG_ACTIVITY_CLEAR_TOP or
                    Intent.FLAG_ACTIVITY_NEW_TASK
            }
            val piFlags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            val contentPi = PendingIntent.getActivity(appContext, notificationId, launchIntent, piFlags)

            val notification = NotificationCompat.Builder(appContext, channelId)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(
                    if (channelId == CHANNEL_SILENT) NotificationCompat.PRIORITY_DEFAULT
                    else NotificationCompat.PRIORITY_HIGH
                )
                .setCategory(NotificationCompat.CATEGORY_REMINDER)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setAutoCancel(true)
                .setContentIntent(contentPi)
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
    }

    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action ?: return

        if (action == ACTION_PRAYER_ALARM) {
            val alarmId = intent.getIntExtra(EXTRA_ALARM_ID, MIN_ALARM_ID)
            val kind = intent.getStringExtra(EXTRA_KIND) ?: "exact"
            val dedupeKey = intent.getStringExtra(EXTRA_DEDUPE_KEY) ?: ""
            val title = intent.getStringExtra(EXTRA_TITLE) ?: "Prayer Time · QALB"
            val body = intent.getStringExtra(EXTRA_BODY) ?: "It is time for Salah."
            val playbackMode = intent.getStringExtra(EXTRA_PLAYBACK_MODE) ?: "full_adhan"
            val trackFile = QalbAdhanAudioService.sanitizeTrackFile(intent.getStringExtra(EXTRA_TRACK_FILE))
            val volume = intent.getIntExtra(EXTRA_VOLUME, 85).coerceIn(0, 100)
            val muted = intent.getBooleanExtra(EXTRA_MUTED, false)
            val deepLink = intent.getStringExtra(EXTRA_DEEP_LINK) ?: "qalb://prayer-times"

            if (dedupeKey.isNotBlank() && hasFired(context, dedupeKey)) {
                return
            }
            if (dedupeKey.isNotBlank()) {
                markFired(context, dedupeKey)
            }

            if (kind == "pre") {
                postStandardNotification(context, alarmId, CHANNEL_REMINDER, title, body, deepLink)
                return
            }

            val wantsFullAdhan = playbackMode == "full_adhan" && !muted && volume > 0
            if (wantsFullAdhan) {
                val suppressed = QalbAdhanAudioService.shouldRespectSilentOrDnd(context)
                if (suppressed != null) {
                    val quietNote = when (suppressed) {
                        "silent_mode" -> "$body (Adhan muted: Silent mode)"
                        "vibrate_mode" -> "$body (Adhan muted: Vibrate mode)"
                        else -> "$body (Adhan muted: Do Not Disturb)"
                    }
                    postStandardNotification(context, alarmId, CHANNEL_SILENT, title, quietNote, deepLink)
                    return
                }

                val started = QalbAdhanAudioService.startPlayback(
                    context = context,
                    title = title,
                    body = body,
                    trackFile = trackFile,
                    volumePercent = volume,
                    deepLink = deepLink,
                    isTest = false
                )
                if (!started) {
                    // Fallback notification so user never misses the prayer alert
                    postStandardNotification(context, alarmId, CHANNEL_CHIME, title, body, deepLink)
                }
                return
            }

            val channel = if (playbackMode == "chime" && !muted && volume > 0) {
                CHANNEL_CHIME
            } else {
                CHANNEL_SILENT
            }
            postStandardNotification(context, alarmId, channel, title, body, deepLink)
            return
        }

        if (action == Intent.ACTION_BOOT_COMPLETED || action == Intent.ACTION_MY_PACKAGE_REPLACED) {
            reschedulePersisted(context, markNeedsResync = false)
            return
        }

        if (
            action == Intent.ACTION_TIMEZONE_CHANGED ||
            action == Intent.ACTION_TIME_CHANGED ||
            action == Intent.ACTION_DATE_CHANGED
        ) {
            reschedulePersisted(context, markNeedsResync = true)
        }
    }
}
