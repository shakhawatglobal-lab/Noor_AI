package com.qalb.companion

import android.content.Intent
import android.os.Bundle
import androidx.activity.OnBackPressedCallback
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import com.getcapacitor.BridgeActivity
import com.qalb.companion.widget.QalbWidgetBridgePlugin

class MainActivity : BridgeActivity() {
    private lateinit var backCallback: OnBackPressedCallback

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        registerPlugin(QalbWidgetBridgePlugin::class.java)
        registerPlugin(QalbAppUpdatePlugin::class.java)
        registerPlugin(QalbTtsPlugin::class.java)
        registerPlugin(QalbNotificationPlugin::class.java)
        handleIncomingDeepLink(intent)
        super.onCreate(savedInstanceState)

        backCallback = object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                val webView = bridge?.webView
                if (webView == null) {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                    isEnabled = true
                    return
                }
                webView.evaluateJavascript(
                    "(function(){try{return !!(window.__qalbHandleBack&&window.__qalbHandleBack());}catch(e){return false;}})()"
                ) { result ->
                    if (result != "true") {
                        runOnUiThread {
                            isEnabled = false
                            onBackPressedDispatcher.onBackPressed()
                            isEnabled = true
                        }
                    }
                }
            }
        }
        onBackPressedDispatcher.addCallback(this, backCallback)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIncomingDeepLink(intent)
    }

    private fun handleIncomingDeepLink(intent: Intent?) {
        val dataString = intent?.dataString ?: return
        if (dataString.startsWith("qalb://", ignoreCase = true)) {
            QalbWidgetBridgePlugin.dispatchDeepLink(dataString)
        }
    }
}
