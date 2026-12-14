package com.qalb.companion.widget

import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.time.OffsetDateTime

@CapacitorPlugin(name = "QalbWidgetBridge")
class QalbWidgetBridgePlugin : Plugin() {

    companion object {
        @Volatile
        private var activeInstance: QalbWidgetBridgePlugin? = null

        @Volatile
        private var pendingDeepLinkUrl: String? = null

        fun dispatchDeepLink(url: String) {
            pendingDeepLinkUrl = url
            val plugin = activeInstance ?: return
            val escaped = url.replace("\\", "\\\\").replace("\"", "\\\"")
            plugin.bridge?.eval(
                "window.dispatchEvent(new CustomEvent('qalb:deep-link', { detail: { url: \"$escaped\" } }));",
                null
            )
        }
    }

    override fun load() {
        super.load()
        activeInstance = this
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
}
