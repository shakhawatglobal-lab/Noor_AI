package com.qalb.companion.widget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.browser.customtabs.CustomTabsIntent
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.time.OffsetDateTime

@CapacitorPlugin(name = "QalbWidgetBridge")
class QalbWidgetBridgePlugin : Plugin() {

    companion object {
        private const val OAUTH_CALLBACK_PREFIX = "qalb://oauth-callback"

        @Volatile
        private var activeInstance: QalbWidgetBridgePlugin? = null

        @Volatile
        private var pendingDeepLinkUrl: String? = null

        @Volatile
        private var pendingOAuthCallbackUrl: String? = null

        @Volatile
        private var lastKnownHasWidget: Boolean? = null

        private fun isOAuthCallbackUrl(url: String): Boolean {
            return url.startsWith(OAUTH_CALLBACK_PREFIX, ignoreCase = true)
        }

        private fun emitWindowEvent(eventName: String, url: String) {
            val plugin = activeInstance ?: return
            val quotedUrl = JSONObject.quote(url)
            val script = "window.dispatchEvent(new CustomEvent('$eventName', { detail: { url: $quotedUrl } }));"
            val currentActivity = plugin.activity
            if (currentActivity != null) {
                currentActivity.runOnUiThread {
                    plugin.bridge?.eval(script, null)
                }
            } else {
                plugin.bridge?.eval(script, null)
            }
        }

        private fun emitJsonWindowEvent(eventName: String, detailJson: String) {
            val plugin = activeInstance ?: return
            val script = "window.dispatchEvent(new CustomEvent('$eventName', { detail: $detailJson }));"
            val currentActivity = plugin.activity
            if (currentActivity != null) {
                currentActivity.runOnUiThread {
                    plugin.bridge?.eval(script, null)
                }
            } else {
                plugin.bridge?.eval(script, null)
            }
        }

        fun emitWidgetPinnedEvent(variant: String) {
            lastKnownHasWidget = true
            val detail = JSONObject().apply {
                put("confirmed", true)
                put("variant", variant)
            }.toString()
            emitJsonWindowEvent("qalb:widget-pinned", detail)
        }

        fun emitWidgetStatusChanged(hasWidget: Boolean) {
            val detail = JSONObject().apply {
                put("hasWidget", hasWidget)
            }.toString()
            emitJsonWindowEvent("qalb:widget-status-changed", detail)
        }

        fun dispatchDeepLink(url: String) {
            if (isOAuthCallbackUrl(url)) {
                pendingOAuthCallbackUrl = url
                emitWindowEvent("qalb:oauth-callback", url)
                return
            }
            pendingDeepLinkUrl = url
            emitWindowEvent("qalb:deep-link", url)
        }
    }

    override fun load() {
        super.load()
        activeInstance = this
    }

    override fun handleOnResume() {
        super.handleOnResume()
        val appContext = context?.applicationContext ?: return
        val hasWidget = QalbWidgetRepository.hasAnyWidgetInstalled(appContext)
        if (hasWidget && lastKnownHasWidget != true) {
            lastKnownHasWidget = true
            QalbWidgetRepository.markWidgetAdded(appContext, true)
            emitWidgetStatusChanged(true)
        } else if (!hasWidget) {
            lastKnownHasWidget = false
        }
    }

    override fun handleOnDestroy() {
        if (activeInstance === this) {
            activeInstance = null
        }
        super.handleOnDestroy()
    }

    @PluginMethod
    fun syncPrayerData(call: PluginCall) {
        val payloadJson = call.getString("payloadJson")
        if (payloadJson.isNullOrBlank()) {
            call.reject("Missing prayer widget payloadJson")
            return
        }

        val appContext = context.applicationContext
        QalbWidgetRepository.savePayloadJson(appContext, payloadJson)

        CoroutineScope(Dispatchers.Default).launch {
            QalbWidgetRefreshScheduler.triggerImmediateAndReschedule(appContext)
        }

        val ret = JSObject()
        ret.put("ok", true)
        ret.put("platform", "android")
        ret.put("syncedAt", OffsetDateTime.now().toString())
        call.resolve(ret)
    }

    @PluginMethod
    fun reloadTimelines(call: PluginCall) {
        val appContext = context.applicationContext
        CoroutineScope(Dispatchers.Default).launch {
            QalbWidgetRefreshScheduler.triggerImmediateAndReschedule(appContext)
        }
        val ret = JSObject()
        ret.put("ok", true)
        call.resolve(ret)
    }

    @PluginMethod
    fun consumePendingDeepLink(call: PluginCall) {
        val pending = pendingDeepLinkUrl
        pendingDeepLinkUrl = null
        val ret = JSObject()
        ret.put("url", pending)
        call.resolve(ret)
    }

    @PluginMethod
    fun consumePendingOAuthCallback(call: PluginCall) {
        val pending = pendingOAuthCallbackUrl
        pendingOAuthCallbackUrl = null
        val ret = JSObject()
        ret.put("url", pending)
        call.resolve(ret)
    }

    @PluginMethod
    fun openExternalUrl(call: PluginCall) {
        val rawUrl = call.getString("url")?.trim()
        if (rawUrl.isNullOrEmpty()) {
            call.reject("Missing URL")
            return
        }

        val uri = try {
            Uri.parse(rawUrl)
        } catch (e: Exception) {
            call.reject("Invalid URL")
            return
        }

        val scheme = uri.scheme?.lowercase()
        if (scheme != "https") {
            call.reject("Only HTTPS URLs can be opened externally")
            return
        }

        val currentActivity = activity
        if (currentActivity == null) {
            call.reject("No active Android activity available")
            return
        }

        currentActivity.runOnUiThread {
            try {
                val customTabsIntent = CustomTabsIntent.Builder()
                    .setShowTitle(true)
                    .build()
                customTabsIntent.launchUrl(currentActivity, uri)
                val ret = JSObject()
                ret.put("ok", true)
                ret.put("method", "custom_tabs")
                call.resolve(ret)
            } catch (_: Exception) {
                try {
                    val viewIntent = Intent(Intent.ACTION_VIEW, uri).apply {
                        addCategory(Intent.CATEGORY_BROWSABLE)
                    }
                    currentActivity.startActivity(viewIntent)
                    val ret = JSObject()
                    ret.put("ok", true)
                    ret.put("method", "action_view")
                    call.resolve(ret)
                } catch (fallbackErr: Exception) {
                    call.reject("No browser available to complete sign-in: ${fallbackErr.message ?: "unknown error"}")
                }
            }
        }
    }

    @PluginMethod
    fun getWidgetPromoState(call: PluginCall) {
        val state = QalbWidgetRepository.getWidgetPromoState(context.applicationContext)
        val ret = JSObject()
        ret.put("isAndroid", true)
        ret.put("supported", true)
        ret.put("isPinSupported", state.isPinSupported)
        ret.put("hasWidget", state.hasWidget)
        ret.put("addedFlag", state.addedFlag)
        ret.put("installedVersionCode", state.installedVersionCode)
        ret.put("installedVersionName", state.installedVersionName)
        ret.put("lastShownVersionCode", state.lastShownVersionCode)
        ret.put("lastDismissedVersionCode", state.lastDismissedVersionCode)
        ret.put("shouldShowPromo", state.shouldShowPromo)
        call.resolve(ret)
    }

    @PluginMethod
    fun markWidgetPromoShown(call: PluginCall) {
        val appContext = context.applicationContext
        QalbWidgetRepository.markPromoShown(appContext)
        val state = QalbWidgetRepository.getWidgetPromoState(appContext)
        val ret = JSObject()
        ret.put("ok", true)
        ret.put("lastShownVersionCode", state.lastShownVersionCode)
        call.resolve(ret)
    }

    @PluginMethod
    fun dismissWidgetPromo(call: PluginCall) {
        val appContext = context.applicationContext
        QalbWidgetRepository.markPromoDismissed(appContext)
        val state = QalbWidgetRepository.getWidgetPromoState(appContext)
        val ret = JSObject()
        ret.put("ok", true)
        ret.put("lastDismissedVersionCode", state.lastDismissedVersionCode)
        call.resolve(ret)
    }

    @PluginMethod
    fun markWidgetAdded(call: PluginCall) {
        val appContext = context.applicationContext
        QalbWidgetRepository.markWidgetAdded(appContext, true)
        val ret = JSObject()
        ret.put("ok", true)
        ret.put("addedFlag", true)
        call.resolve(ret)
    }

    @PluginMethod
    fun requestPinPrayerWidget(call: PluginCall) {
        val appContext = context.applicationContext
        val rawVariant = call.getString("variant")?.trim()?.lowercase() ?: "medium"
        val variant = when (rawVariant) {
            "small", "large" -> rawVariant
            else -> "medium"
        }

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            val ret = JSObject()
            ret.put("requested", false)
            ret.put("supported", false)
            ret.put("confirmed", false)
            ret.put("variant", variant)
            ret.put("reason", "android_api_below_26")
            call.resolve(ret)
            return
        }

        val appWidgetManager = runCatching {
            AppWidgetManager.getInstance(appContext)
        }.getOrNull()

        if (appWidgetManager == null || !runCatching { appWidgetManager.isRequestPinAppWidgetSupported }.getOrDefault(false)) {
            val ret = JSObject()
            ret.put("requested", false)
            ret.put("supported", false)
            ret.put("confirmed", false)
            ret.put("variant", variant)
            ret.put("reason", "launcher_pin_unsupported")
            call.resolve(ret)
            return
        }

        val receiverClass = when (variant) {
            "small" -> QalbPrayerSmallWidgetReceiver::class.java
            "large" -> QalbPrayerLargeWidgetReceiver::class.java
            else -> QalbPrayerMediumWidgetReceiver::class.java
        }

        val provider = ComponentName(appContext, receiverClass)
        val callbackIntent = Intent(appContext, QalbWidgetPinResultReceiver::class.java).apply {
            action = QalbWidgetStorageConfig.ACTION_WIDGET_PINNED
            putExtra(QalbWidgetStorageConfig.EXTRA_WIDGET_VARIANT, variant)
        }
        val requestCode = when (variant) {
            "small" -> 4201
            "large" -> 4203
            else -> 4202
        }
        val pendingIntent = PendingIntent.getBroadcast(
            appContext,
            requestCode,
            callbackIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val currentActivity = activity
        val executePin = Runnable {
            try {
                // Only reports whether the launcher accepted the pin request;
                // actual placement is confirmed via QalbWidgetPinResultReceiver.
                val requested = appWidgetManager.requestPinAppWidget(provider, null, pendingIntent)
                val ret = JSObject()
                ret.put("requested", requested)
                ret.put("supported", requested)
                ret.put("confirmed", false)
                ret.put("variant", variant)
                ret.put(
                    "reason",
                    if (requested) "launcher_confirmation_requested" else "launcher_rejected_request"
                )
                call.resolve(ret)
            } catch (e: Exception) {
                val ret = JSObject()
                ret.put("requested", false)
                ret.put("supported", false)
                ret.put("confirmed", false)
                ret.put("variant", variant)
                ret.put("reason", e.message ?: "pin_request_failed")
                call.resolve(ret)
            }
        }

        if (currentActivity != null) {
            currentActivity.runOnUiThread(executePin)
        } else {
            executePin.run()
        }
    }
}
