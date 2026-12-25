package com.qalb.companion

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.speech.tts.Voice
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.util.Locale

@CapacitorPlugin(name = "QalbTts")
class QalbTtsPlugin : Plugin() {

    private val mainHandler = Handler(Looper.getMainLooper())
    private var tts: TextToSpeech? = null
    private var isInitializing = false
    private var isInitialized = false
    private var initFailed = false
    private val pendingReadyCallbacks = mutableListOf<(Boolean) -> Unit>()

    private var activeUtteranceId: String? = null
    private var audioFocusRequest: AudioFocusRequest? = null
    private var hasAudioFocus = false

    private val audioManager: AudioManager?
        get() = context.applicationContext.getSystemService(Context.AUDIO_SERVICE) as? AudioManager

    private val audioFocusChangeListener = AudioManager.OnAudioFocusChangeListener { focusChange ->
        when (focusChange) {
            AudioManager.AUDIOFOCUS_LOSS,
            AudioManager.AUDIOFOCUS_LOSS_TRANSIENT -> {
                val interruptedId = activeUtteranceId
                stopPlaybackInternal(notifyInterrupted = true, interruptedId = interruptedId)
            }
        }
    }

    private fun runOnMain(block: () -> Unit) {
        if (Looper.myLooper() == Looper.getMainLooper()) {
            block()
        } else {
            mainHandler.post(block)
        }
    }

    private fun ensureTts(callback: (Boolean) -> Unit) {
        runOnMain {
            if (isInitialized && tts != null) {
                callback(true)
                return@runOnMain
            }
            if (initFailed && tts == null && !isInitializing) {
                // Allow retry on subsequent user tap
                initFailed = false
            }

            pendingReadyCallbacks.add(callback)
            if (isInitializing) return@runOnMain

            isInitializing = true
            try {
                val engineRef = TextToSpeech(context.applicationContext) { status ->
                    runOnMain {
                        isInitializing = false
                        if (status == TextToSpeech.SUCCESS && tts != null) {
                            isInitialized = true
                            initFailed = false
                            configureTtsEngine(tts!!)
                            val waiters = ArrayList(pendingReadyCallbacks)
                            pendingReadyCallbacks.clear()
                            waiters.forEach { it(true) }
                        } else {
                            isInitialized = false
                            initFailed = true
                            releaseTtsEngine()
                            val waiters = ArrayList(pendingReadyCallbacks)
                            pendingReadyCallbacks.clear()
                            waiters.forEach { it(false) }
                        }
                    }
                }
                tts = engineRef
            } catch (_: Exception) {
                isInitializing = false
                isInitialized = false
                initFailed = true
                tts = null
                val waiters = ArrayList(pendingReadyCallbacks)
                pendingReadyCallbacks.clear()
                waiters.forEach { it(false) }
            }
        }
    }

    private fun configureTtsEngine(engine: TextToSpeech) {
        try {
            val attrs = AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build()
            engine.setAudioAttributes(attrs)
        } catch (_: Exception) {
            // Keep engine defaults if AudioAttributes are rejected by a vendor engine
        }

        engine.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(utteranceId: String?) {
                if (utteranceId == null || utteranceId != activeUtteranceId) return
                emitTtsEvent("start", utteranceId, null)
            }

            override fun onDone(utteranceId: String?) {
                if (utteranceId == null || utteranceId != activeUtteranceId) return
                activeUtteranceId = null
                abandonAudioFocus()
                emitTtsEvent("done", utteranceId, null)
            }

            @Deprecated("Deprecated in Java")
            override fun onError(utteranceId: String?) {
                if (utteranceId == null || utteranceId != activeUtteranceId) return
                activeUtteranceId = null
                abandonAudioFocus()
                emitTtsEvent("error", utteranceId, "Speech synthesis failed.")
            }

            override fun onError(utteranceId: String?, errorCode: Int) {
                if (utteranceId == null || utteranceId != activeUtteranceId) return
                activeUtteranceId = null
                abandonAudioFocus()
                emitTtsEvent("error", utteranceId, "Speech synthesis error (code $errorCode).")
            }

            override fun onStop(utteranceId: String?, interrupted: Boolean) {
                if (utteranceId == null || utteranceId != activeUtteranceId) return
                activeUtteranceId = null
                abandonAudioFocus()
                emitTtsEvent(if (interrupted) "interrupted" else "stopped", utteranceId, null)
            }
        })
    }

    private fun emitTtsEvent(type: String, utteranceId: String?, message: String?) {
        val payload = JSObject().apply {
            put("type", type)
            put("utteranceId", utteranceId ?: "")
            if (message != null) {
                put("message", message)
            }
        }
        runOnMain {
            notifyListeners("ttsEvent", payload)
        }
    }

    private fun requestAudioFocus(): Boolean {
        val manager = audioManager ?: return true
        return try {
            val result = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val attrs = AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build()
                val req = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                    .setAudioAttributes(attrs)
                    .setOnAudioFocusChangeListener(audioFocusChangeListener, mainHandler)
                    .build()
                audioFocusRequest = req
                manager.requestAudioFocus(req)
            } else {
                @Suppress("DEPRECATION")
                manager.requestAudioFocus(
                    audioFocusChangeListener,
                    AudioManager.STREAM_MUSIC,
                    AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK
                )
            }
            hasAudioFocus = (result == AudioManager.AUDIOFOCUS_REQUEST_GRANTED)
            hasAudioFocus
        } catch (_: Exception) {
            // Do not block playback if a device rejects focus requests
            true
        }
    }

    private fun abandonAudioFocus() {
        val manager = audioManager ?: return
        if (!hasAudioFocus && audioFocusRequest == null) return
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                audioFocusRequest?.let { manager.abandonAudioFocusRequest(it) }
                audioFocusRequest = null
            } else {
                @Suppress("DEPRECATION")
                manager.abandonAudioFocus(audioFocusChangeListener)
            }
        } catch (_: Exception) {
            // Ignore audio focus abandon failures during teardown
        } finally {
            hasAudioFocus = false
        }
    }

    private fun candidateLocalesFor(lang: String): List<Locale> {
        val normalized = lang.trim().lowercase(Locale.ROOT)
        return when {
            normalized.startsWith("bn") -> listOf(
                Locale.forLanguageTag("bn-BD"),
                Locale.forLanguageTag("bn-IN"),
                Locale.forLanguageTag("bn")
            )
            normalized.startsWith("ar") -> listOf(
                Locale.forLanguageTag("ar-SA"),
                Locale.forLanguageTag("ar-EG"),
                Locale.forLanguageTag("ar")
            )
            normalized.startsWith("en") -> listOf(
                Locale.US,
                Locale.UK,
                Locale.forLanguageTag("en")
            )
            else -> listOf(Locale.forLanguageTag(normalized))
        }
    }

    private data class LanguageMatch(
        val supported: Boolean,
        val status: String,
        val locale: Locale?,
        val voice: Voice?
    )

    private fun findBestLanguageMatch(engine: TextToSpeech, lang: String): LanguageMatch {
        val candidates = candidateLocalesFor(lang)
        val langPrefix = lang.trim().lowercase(Locale.ROOT).substringBefore('-').ifEmpty { "en" }

        var sawMissingData = false
        for (locale in candidates) {
            val availability = try {
                engine.isLanguageAvailable(locale)
            } catch (_: Exception) {
                TextToSpeech.LANG_NOT_SUPPORTED
            }
            if (availability >= TextToSpeech.LANG_AVAILABLE) {
                val matchingVoice = try {
                    engine.voices?.firstOrNull { v ->
                        val vLang = v.locale?.language?.lowercase(Locale.ROOT) ?: ""
                        vLang == langPrefix &&
                            (locale.country.isEmpty() ||
                                v.locale?.country.equals(locale.country, ignoreCase = true)) &&
                            !v.isNetworkConnectionRequired
                    } ?: engine.voices?.firstOrNull { v ->
                        val vLang = v.locale?.language?.lowercase(Locale.ROOT) ?: ""
                        vLang == langPrefix && !v.isNetworkConnectionRequired
                    } ?: engine.voices?.firstOrNull { v ->
                        val vLang = v.locale?.language?.lowercase(Locale.ROOT) ?: ""
                        vLang == langPrefix
                    }
                } catch (_: Exception) {
                    null
                }
                return LanguageMatch(
                    supported = true,
                    status = "available",
                    locale = matchingVoice?.locale ?: locale,
                    voice = matchingVoice
                )
            } else if (availability == TextToSpeech.LANG_MISSING_DATA) {
                sawMissingData = true
            }
        }

        // Secondary check via installed voice list in case vendor engine misreports isLanguageAvailable
        val fallbackVoice = try {
            engine.voices?.firstOrNull { v ->
                val vLang = v.locale?.language?.lowercase(Locale.ROOT) ?: ""
                vLang == langPrefix && !v.isNetworkConnectionRequired
            }
        } catch (_: Exception) {
            null
        }
        if (fallbackVoice != null) {
            return LanguageMatch(
                supported = true,
                status = "available",
                locale = fallbackVoice.locale,
                voice = fallbackVoice
            )
        }

        return LanguageMatch(
            supported = false,
            status = if (sawMissingData) "missing_data" else "not_supported",
            locale = null,
            voice = null
        )
    }

    private fun stopPlaybackInternal(notifyInterrupted: Boolean, interruptedId: String?) {
        activeUtteranceId = null
        try {
            tts?.stop()
        } catch (_: Exception) {
            // Ignore stop failures
        }
        abandonAudioFocus()
        if (notifyInterrupted && !interruptedId.isNullOrEmpty()) {
            emitTtsEvent("interrupted", interruptedId, null)
        }
    }

    private fun releaseTtsEngine() {
        activeUtteranceId = null
        abandonAudioFocus()
        try {
            tts?.stop()
        } catch (_: Exception) {
            // Ignore
        }
        try {
            tts?.shutdown()
        } catch (_: Exception) {
            // Ignore
        }
        tts = null
        isInitialized = false
        isInitializing = false
    }

    override fun handleOnPause() {
        val prevId = activeUtteranceId
        if (prevId != null) {
            stopPlaybackInternal(notifyInterrupted = true, interruptedId = prevId)
        }
        super.handleOnPause()
    }

    override fun handleOnDestroy() {
        releaseTtsEngine()
        pendingReadyCallbacks.clear()
        super.handleOnDestroy()
    }

    @PluginMethod
    fun isAvailable(call: PluginCall) {
        ensureTts { ready ->
            val engineName = try {
                tts?.defaultEngine ?: ""
            } catch (_: Exception) {
                ""
            }
            call.resolve(
                JSObject().apply {
                    put("available", ready)
                    put("engine", engineName)
                }
            )
        }
    }

    @PluginMethod
    fun getVoices(call: PluginCall) {
        ensureTts { ready ->
            val result = JSArray()
            if (ready) {
                try {
                    tts?.voices?.forEach { voice ->
                        val item = JSObject().apply {
                            put("name", voice.name ?: "")
                            put("locale", voice.locale?.toLanguageTag() ?: "")
                            put("lang", voice.locale?.language?.lowercase(Locale.ROOT) ?: "")
                            put("requiresNetwork", voice.isNetworkConnectionRequired)
                        }
                        result.put(item)
                    }
                } catch (_: Exception) {
                    // Return empty list gracefully
                }
            }
            call.resolve(
                JSObject().apply {
                    put("voices", result)
                }
            )
        }
    }

    @PluginMethod
    fun checkLanguage(call: PluginCall) {
        val lang = call.getString("lang")?.trim().orEmpty()
        if (lang.isEmpty()) {
            call.resolve(
                JSObject().apply {
                    put("supported", false)
                    put("status", "not_supported")
                    put("resolvedLocale", JSObject.NULL)
                }
            )
            return
        }

        ensureTts { ready ->
            val engine = tts
            if (!ready || engine == null) {
                call.resolve(
                    JSObject().apply {
                        put("supported", false)
                        put("status", "engine_unavailable")
                        put("resolvedLocale", JSObject.NULL)
                    }
                )
                return@ensureTts
            }

            val match = findBestLanguageMatch(engine, lang)
            call.resolve(
                JSObject().apply {
                    put("supported", match.supported)
                    put("status", match.status)
                    if (match.locale != null) {
                        put("resolvedLocale", match.locale.toLanguageTag())
                    } else {
                        put("resolvedLocale", JSObject.NULL)
                    }
                }
            )
        }
    }

    @PluginMethod
    fun speak(call: PluginCall) {
        val text = call.getString("text")?.trim().orEmpty()
        val lang = call.getString("lang")?.trim().orEmpty().ifEmpty { "en" }
        val utteranceId = call.getString("utteranceId")?.trim().orEmpty()
            .ifEmpty { "qalb-tts-${System.currentTimeMillis()}" }
        val rate = call.getDouble("rate")?.toFloat()?.coerceIn(0.6f, 1.5f) ?: 0.96f

        if (text.isEmpty()) {
            call.resolve(
                JSObject().apply {
                    put("started", false)
                    put("reason", "empty_text")
                }
            )
            return
        }

        ensureTts { ready ->
            val engine = tts
            if (!ready || engine == null) {
                call.resolve(
                    JSObject().apply {
                        put("started", false)
                        put("reason", "engine_unavailable")
                    }
                )
                return@ensureTts
            }

            val match = findBestLanguageMatch(engine, lang)
            if (!match.supported || match.locale == null) {
                call.resolve(
                    JSObject().apply {
                        put("started", false)
                        put("reason", match.status)
                        put("lang", lang)
                    }
                )
                return@ensureTts
            }

            try {
                // Stop any prior utterance cleanly before starting the new one
                engine.stop()
                if (match.voice != null) {
                    engine.voice = match.voice
                } else {
                    engine.language = match.locale
                }
                engine.setSpeechRate(rate)
                engine.setPitch(1.0f)

                requestAudioFocus()
                activeUtteranceId = utteranceId

                val queued = engine.speak(text, TextToSpeech.QUEUE_FLUSH, null, utteranceId)
                if (queued == TextToSpeech.SUCCESS) {
                    call.resolve(
                        JSObject().apply {
                            put("started", true)
                            put("utteranceId", utteranceId)
                            put("resolvedLocale", match.locale.toLanguageTag())
                        }
                    )
                } else {
                    activeUtteranceId = null
                    abandonAudioFocus()
                    call.resolve(
                        JSObject().apply {
                            put("started", false)
                            put("reason", "speak_failed")
                        }
                    )
                }
            } catch (err: Exception) {
                activeUtteranceId = null
                abandonAudioFocus()
                call.resolve(
                    JSObject().apply {
                        put("started", false)
                        put("reason", "speak_exception")
                        put("message", err.message ?: "Unable to start speech playback.")
                    }
                )
            }
        }
    }

    @PluginMethod
    fun stop(call: PluginCall) {
        runOnMain {
            stopPlaybackInternal(notifyInterrupted = false, interruptedId = null)
            call.resolve(JSObject().apply { put("stopped", true) })
        }
    }
}
