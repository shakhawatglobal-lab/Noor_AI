package com.qalb.companion.widget

import android.content.Intent
import android.net.Uri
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
}
