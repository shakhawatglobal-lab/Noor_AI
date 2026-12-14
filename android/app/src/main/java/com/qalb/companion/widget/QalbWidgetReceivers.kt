package com.qalb.companion.widget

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
        QalbWidgetRefreshScheduler.scheduleNextTransition(context)
        QalbWidgetRefreshScheduler.ensurePeriodicWork(context)
    }
}

class QalbPrayerMediumWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = QalbPrayerMediumGlanceWidget()

    override fun onEnabled(context: Context) {
        super.onEnabled(context)
        QalbWidgetRefreshScheduler.scheduleNextTransition(context)
        QalbWidgetRefreshScheduler.ensurePeriodicWork(context)
    }
}

class QalbPrayerLargeWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = QalbPrayerLargeGlanceWidget()

    override fun onEnabled(context: Context) {
        super.onEnabled(context)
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
            action == Intent.ACTION_BOOT_COMPLETED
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
