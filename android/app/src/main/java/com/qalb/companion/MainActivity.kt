package com.qalb.companion

import android.content.Intent
import android.os.Bundle
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import com.getcapacitor.BridgeActivity
import com.qalb.companion.widget.QalbWidgetBridgePlugin

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        registerPlugin(QalbWidgetBridgePlugin::class.java)
        registerPlugin(QalbAppUpdatePlugin::class.java)
        registerPlugin(QalbTtsPlugin::class.java)
        handleIncomingDeepLink(intent)
        super.onCreate(savedInstanceState)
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
