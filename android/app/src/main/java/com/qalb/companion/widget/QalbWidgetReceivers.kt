package com.qalb.companion.widget

import android.appwidget.AppWidgetManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

class QalbPrayerSmallWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = QalbPrayerSmallGlanceWidget()

    override fun onEnabled(context: Context) {
        super.onEnabled(context)
        QalbWidgetRepository.markWidgetAdded(context, true)
        QalbWidgetRefreshScheduler.scheduleNextTransition(context)
        QalbWidgetRefreshScheduler.ensurePeriodicWork(context)
    }

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        super.onUpdate(context, appWidgetManager, appWidgetIds)
        QalbWidgetRefreshScheduler.scheduleNextTransition(context)
        QalbWidgetRefreshScheduler.ensurePeriodicWork(context)
    }
}

class QalbPrayerMediumWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = QalbPrayerMediumGlanceWidget()

    override fun onEnabled(context: Context) {
        super.onEnabled(context)
        QalbWidgetRepository.markWidgetAdded(context, true)
        QalbWidgetRefreshScheduler.scheduleNextTransition(context)
        QalbWidgetRefreshScheduler.ensurePeriodicWork(context)
    }

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        super.onUpdate(context, appWidgetManager, appWidgetIds)
        QalbWidgetRefreshScheduler.scheduleNextTransition(context)
        QalbWidgetRefreshScheduler.ensurePeriodicWork(context)
    }
}

class QalbPrayerLargeWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = QalbPrayerLargeGlanceWidget()

    override fun onEnabled(context: Context) {
        super.onEnabled(context)
        QalbWidgetRepository.markWidgetAdded(context, true)
        QalbWidgetRefreshScheduler.scheduleNextTransition(context)
        QalbWidgetRefreshScheduler.ensurePeriodicWork(context)
    }

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        super.onUpdate(context, appWidgetManager, appWidgetIds)
        QalbWidgetRefreshScheduler.scheduleNextTransition(context)
        QalbWidgetRefreshScheduler.ensurePeriodicWork(context)
    }
}

class QalbSystemTimeChangeReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: return
        if (
            action == Intent.ACTION_TIMEZONE_CHANGED ||
            action == Intent.ACTION_TIME_CHANGED ||
            action == Intent.ACTION_DATE_CHANGED ||
            action == Intent.ACTION_BOOT_COMPLETED ||
            action == Intent.ACTION_MY_PACKAGE_REPLACED
        ) {
            val pendingResult = goAsync()
            CoroutineScope(Dispatchers.Default).launch {
                try {
                    QalbWidgetRefreshScheduler.triggerImmediateAndReschedule(context)
                } finally {
                    pendingResult.finish()
                }
            }
        }
    }
}
class QalbWidgetPinResultReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        if (intent?.action != QalbWidgetStorageConfig.ACTION_WIDGET_PINNED) return
        val variant = intent.getStringExtra(QalbWidgetStorageConfig.EXTRA_WIDGET_VARIANT) ?: "medium"
        QalbWidgetRepository.markWidgetAdded(context, true)
        QalbWidgetBridgePlugin.emitWidgetPinnedEvent(variant)
        val pendingResult = goAsync()
        CoroutineScope(Dispatchers.Default).launch {
            try {
                QalbWidgetRefreshScheduler.triggerImmediateAndReschedule(context)
            } finally {
                pendingResult.finish()
            }
        }
    }
}
