package com.qalb.companion

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import java.io.File
import java.io.FileOutputStream

class QalbAdhanAudioService : Service() {

    companion object {
        const val ACTION_START_ADHAN = "com.qalb.companion.ACTION_START_ADHAN"
        const val ACTION_STOP_ADHAN = "com.qalb.companion.ACTION_STOP_ADHAN"

        const val CHANNEL_ID = "qalb_adhan_playback"
        const val CHANNEL_NAME = "Adhan Playback"
        const val CHANNEL_DESCRIPTION = "Active Adhan audio call to prayer with Stop control"

        const val EXTRA_TITLE = "extra_title"
        const val EXTRA_BODY = "extra_body"
        const val EXTRA_TRACK_FILE = "extra_track_file"
        const val EXTRA_VOLUME = "extra_volume"
        const val EXTRA_DEEP_LINK = "extra_deep_link"
        const val EXTRA_NOTIFICATION_ID = "extra_notification_id"
        const val EXTRA_IS_TEST = "extra_is_test"

        private const val FOREGROUND_NOTIFICATION_ID = 41990
        private const val MAX_PLAYBACK_DURATION_MS = 6L * 60L * 1000L // 6 minutes safety cap
        private const val DEFAULT_TRACK_FILE = "adhan-cc0-classic.mp3"
        private val SAFE_TRACK_REGEX = Regex("^[a-z0-9-]+\\.mp3$")

        @Volatile
        private var playing: Boolean = false

        fun isPlaying(): Boolean = playing

        fun sanitizeTrackFile(raw: String?): String {
            val trimmed = raw?.trim()?.lowercase() ?: ""
            return if (SAFE_TRACK_REGEX.matches(trimmed)) trimmed else DEFAULT_TRACK_FILE
        }

        fun ensureChannel(context: Context) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
                ?: return
            if (manager.getNotificationChannel(CHANNEL_ID) != null) return
            val channel = NotificationChannel(
                CHANNEL_ID,
                CHANNEL_NAME,
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = CHANNEL_DESCRIPTION
                setSound(null, null) // MediaPlayer handles full Adhan audio playback
                enableVibration(true)
                lockscreenVisibility = Notification.VISIBILITY_PUBLIC
            }
            manager.createNotificationChannel(channel)
        }

        fun shouldRespectSilentOrDnd(context: Context): String? {
            val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
            if (audioManager != null) {
                when (audioManager.ringerMode) {
                    AudioManager.RINGER_MODE_SILENT -> return "silent_mode"
                    AudioManager.RINGER_MODE_VIBRATE -> return "vibrate_mode"
                }
            }
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            if (nm != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                if (nm.currentInterruptionFilter == NotificationManager.INTERRUPTION_FILTER_NONE) {
                    return "dnd_total_silence"
                }
            }
            return null
        }

        fun startPlayback(
            context: Context,
            title: String,
            body: String,
            trackFile: String,
            volumePercent: Int,
            deepLink: String,
            isTest: Boolean = false
        ): Boolean {
            val appContext = context.applicationContext
            ensureChannel(appContext)
            val intent = Intent(appContext, QalbAdhanAudioService::class.java).apply {
                action = ACTION_START_ADHAN
                putExtra(EXTRA_TITLE, title)
                putExtra(EXTRA_BODY, body)
                putExtra(EXTRA_TRACK_FILE, sanitizeTrackFile(trackFile))
                putExtra(EXTRA_VOLUME, volumePercent.coerceIn(0, 100))
                putExtra(EXTRA_DEEP_LINK, deepLink)
                putExtra(EXTRA_IS_TEST, isTest)
            }
            return try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    appContext.startForegroundService(intent)
                } else {
                    appContext.startService(intent)
                }
                true
            } catch (_: Exception) {
                false
            }
        }

        fun stopPlayback(context: Context) {
            val appContext = context.applicationContext
            val stopIntent = Intent(appContext, QalbAdhanAudioService::class.java).apply {
                action = ACTION_STOP_ADHAN
            }
            try {
                appContext.startService(stopIntent)
            } catch (_: Exception) {
                // Service may not be running
            }
        }
    }

    private val mainHandler = Handler(Looper.getMainLooper())
    private var mediaPlayer: MediaPlayer? = null
    private var wakeLock: PowerManager.WakeLock? = null
    private var audioFocusRequest: AudioFocusRequest? = null
    private var hasAudioFocus = false
    private var targetVolume: Float = 0.85f
    private var tempFallbackFile: File? = null

    private val safetyStopRunnable = Runnable {
        stopAdhanAndFinish()
    }

    private val focusChangeListener = AudioManager.OnAudioFocusChangeListener { focusChange ->
        when (focusChange) {
            AudioManager.AUDIOFOCUS_LOSS,
            AudioManager.AUDIOFOCUS_LOSS_TRANSIENT -> {
                // Stop politely for phone calls or other urgent audio
                stopAdhanAndFinish()
            }
            AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK -> {
                try {
                    val ducked = (targetVolume * 0.25f).coerceIn(0.05f, 1.0f)
                    mediaPlayer?.setVolume(ducked, ducked)
                } catch (_: Exception) {
                    // ignore
                }
            }
            AudioManager.AUDIOFOCUS_GAIN -> {
                try {
                    mediaPlayer?.setVolume(targetVolume, targetVolume)
                } catch (_: Exception) {
                    // ignore
                }
            }
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val action = intent?.action ?: ACTION_START_ADHAN
        if (action == ACTION_STOP_ADHAN) {
            stopAdhanAndFinish()
            return START_NOT_STICKY
        }

        val title = intent?.getStringExtra(EXTRA_TITLE) ?: "Prayer Time · QALB"
        val body = intent?.getStringExtra(EXTRA_BODY) ?: "Playing Adhan"
        val trackFile = sanitizeTrackFile(intent?.getStringExtra(EXTRA_TRACK_FILE))
        val volumePct = (intent?.getIntExtra(EXTRA_VOLUME, 85) ?: 85).coerceIn(0, 100)
        val deepLink = intent?.getStringExtra(EXTRA_DEEP_LINK) ?: "qalb://prayer-times"
        val isTest = intent?.getBooleanExtra(EXTRA_IS_TEST, false) ?: false

        targetVolume = (volumePct / 100f).coerceIn(0f, 1f)

        ensureChannel(this)
        val notification = buildPlaybackNotification(title, body, deepLink)
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(
                    FOREGROUND_NOTIFICATION_ID,
                    notification,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
                )
            } else {
                startForeground(FOREGROUND_NOTIFICATION_ID, notification)
            }
        } catch (_: Exception) {
            stopAdhanAndFinish()
            return START_NOT_STICKY
        }

        if (!isTest) {
            val suppressedReason = shouldRespectSilentOrDnd(this)
            if (suppressedReason != null) {
                stopAdhanAndFinish()
                return START_NOT_STICKY
            }
        }

        if (targetVolume <= 0f) {
            stopAdhanAndFinish()
            return START_NOT_STICKY
        }

        startBundledAdhan(trackFile)
        return START_NOT_STICKY
    }

    private fun buildPlaybackNotification(
        title: String,
        body: String,
        deepLink: String
    ): Notification {
        val safeLink = if (deepLink.startsWith("qalb://", ignoreCase = true)) {
            deepLink
        } else {
            "qalb://prayer-times"
        }

        val openIntent = Intent(this, MainActivity::class.java).apply {
            action = Intent.ACTION_VIEW
            data = Uri.parse(safeLink)
            flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or
                Intent.FLAG_ACTIVITY_CLEAR_TOP or
                Intent.FLAG_ACTIVITY_NEW_TASK
        }
        val piFlags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        val openPi = PendingIntent.getActivity(this, FOREGROUND_NOTIFICATION_ID, openIntent, piFlags)

        val stopIntent = Intent(this, QalbAdhanAudioService::class.java).apply {
            action = ACTION_STOP_ADHAN
        }
        val stopPi = PendingIntent.getService(this, FOREGROUND_NOTIFICATION_ID + 1, stopIntent, piFlags)

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(body)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setAutoCancel(false)
            .setContentIntent(openPi)
            .addAction(0, "Stop Adhan", stopPi)
            .setDeleteIntent(stopPi)
            .build()
    }

    private fun acquireWakeLock() {
        releaseWakeLock()
        try {
            val pm = getSystemService(Context.POWER_SERVICE) as? PowerManager ?: return
            wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "QALB:AdhanPlaybackLock").apply {
                setReferenceCounted(false)
                acquire(MAX_PLAYBACK_DURATION_MS)
            }
        } catch (_: Exception) {
            wakeLock = null
        }
    }

    private fun releaseWakeLock() {
        try {
            wakeLock?.let {
                if (it.isHeld) it.release()
            }
        } catch (_: Exception) {
            // ignore
        } finally {
            wakeLock = null
        }
    }

    private fun requestAudioFocus(): Boolean {
        val am = getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return true
        val attrs = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
            .build()
        return try {
            val req = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
                .setAudioAttributes(attrs)
                .setAcceptsDelayedFocusGain(false)
                .setWillPauseWhenDucked(false)
                .setOnAudioFocusChangeListener(focusChangeListener, mainHandler)
                .build()
            audioFocusRequest = req
            val result = am.requestAudioFocus(req)
            hasAudioFocus = result == AudioManager.AUDIOFOCUS_REQUEST_GRANTED
            hasAudioFocus
        } catch (_: Exception) {
            true
        }
    }

    private fun abandonAudioFocus() {
        val am = getSystemService(Context.AUDIO_SERVICE) as? AudioManager
        if (am != null && hasAudioFocus) {
            try {
                audioFocusRequest?.let { am.abandonAudioFocusRequest(it) }
            } catch (_: Exception) {
                // ignore
            }
        }
        hasAudioFocus = false
        audioFocusRequest = null
    }

    private fun setDataSourceFromAsset(player: MediaPlayer, assetFileName: String): Boolean {
        val assetPath = "public/audio/adhan/$assetFileName"
        return try {
            assets.openFd(assetPath).use { afd ->
                player.setDataSource(afd.fileDescriptor, afd.startOffset, afd.length)
            }
            true
        } catch (_: Exception) {
            // Fallback when APK packaging compresses assets: copy briefly to app cacheDir
            try {
                val outFile = File(cacheDir, "qalb_adhan_tmp.mp3")
                assets.open(assetPath).use { input ->
                    FileOutputStream(outFile).use { output ->
                        input.copyTo(output)
                    }
                }
                tempFallbackFile = outFile
                player.setDataSource(outFile.absolutePath)
                true
            } catch (_: Exception) {
                false
            }
        }
    }

    private fun startBundledAdhan(trackFile: String) {
        releasePlayerResources()
        acquireWakeLock()

        if (!requestAudioFocus()) {
            stopAdhanAndFinish()
            return
        }

        val player = MediaPlayer()
        mediaPlayer = player

        try {
            val audioAttrs = AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                .build()
            player.setAudioAttributes(audioAttrs)

            val loaded = setDataSourceFromAsset(player, trackFile) ||
                (trackFile != DEFAULT_TRACK_FILE && setDataSourceFromAsset(player, DEFAULT_TRACK_FILE))
            if (!loaded) {
                stopAdhanAndFinish()
                return
            }

            player.setVolume(targetVolume, targetVolume)
            player.isLooping = false

            player.setOnCompletionListener {
                stopAdhanAndFinish()
            }
            player.setOnErrorListener { _, _, _ ->
                stopAdhanAndFinish()
                true
            }
            player.setOnPreparedListener { mp ->
                playing = true
                try {
                    mp.start()
                    mainHandler.removeCallbacks(safetyStopRunnable)
                    mainHandler.postDelayed(safetyStopRunnable, MAX_PLAYBACK_DURATION_MS)
                } catch (_: Exception) {
                    stopAdhanAndFinish()
                }
            }
            player.prepareAsync()
        } catch (_: Exception) {
            stopAdhanAndFinish()
        }
    }

    private fun releasePlayerResources() {
        playing = false
        mainHandler.removeCallbacks(safetyStopRunnable)
        try {
            mediaPlayer?.let { mp ->
                mp.setOnCompletionListener(null)
                mp.setOnErrorListener(null)
                mp.setOnPreparedListener(null)
                if (mp.isPlaying) {
                    mp.stop()
                }
                mp.reset()
                mp.release()
            }
        } catch (_: Exception) {
            // ignore
        } finally {
            mediaPlayer = null
        }
        try {
            tempFallbackFile?.delete()
        } catch (_: Exception) {
            // ignore
        } finally {
            tempFallbackFile = null
        }
    }

    private fun stopAdhanAndFinish() {
        releasePlayerResources()
        abandonAudioFocus()
        releaseWakeLock()
        try {
            stopForeground(STOP_FOREGROUND_REMOVE)
        } catch (_: Exception) {
            // ignore
        }
        stopSelf()
    }

    override fun onDestroy() {
        releasePlayerResources()
        abandonAudioFocus()
        releaseWakeLock()
        super.onDestroy()
    }
}
