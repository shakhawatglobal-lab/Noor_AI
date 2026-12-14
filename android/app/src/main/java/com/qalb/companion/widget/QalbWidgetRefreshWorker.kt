package com.qalb.companion.widget

import android.content.Context
import androidx.glance.appwidget.updateAll
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import java.util.concurrent.TimeUnit

class QalbWidgetRefreshWorker(
    appContext: Context,
    workerParams: WorkerParameters
) : CoroutineWorker(appContext, workerParams) {

    override suspend fun doWork(): Result {
        return try {
            QalbWidgetRefreshScheduler.updateAllGlanceWidgets(applicationContext)
            QalbWidgetRefreshScheduler.scheduleNextTransition(applicationContext)
            Result.success()
        } catch (_: Exception) {
            Result.retry()
        }
    }
}

object QalbWidgetRefreshScheduler {
    private const val UNIQUE_TRANSITION_WORK = "qalb_widget_next_transition"
    private const val UNIQUE_PERIODIC_WORK = "qalb_widget_periodic_safety"

    suspend fun triggerImmediateAndReschedule(context: Context) {
        updateAllGlanceWidgets(context)
        scheduleNextTransition(context)
        ensurePeriodicWork(context)
    }

    suspend fun updateAllGlanceWidgets(context: Context) {
        QalbPrayerSmallGlanceWidget().updateAll(context)
        QalbPrayerMediumGlanceWidget().updateAll(context)
        QalbPrayerLargeGlanceWidget().updateAll(context)
    }

    fun scheduleNextTransition(context: Context) {
        val state = QalbWidgetRepository.resolveWidgetState(context)
        val nowMs = System.currentTimeMillis()
        val delayMs = if (state.hasSyncedPayload && state.nextPrayerEpochMs > nowMs) {
            (state.nextPrayerEpochMs - nowMs + 2_000L).coerceAtMost(TimeUnit.HOURS.toMillis(12))
        } else {
            TimeUnit.MINUTES.toMillis(30)
        }

        val request = OneTimeWorkRequestBuilder<QalbWidgetRefreshWorker>()
            .setInitialDelay(delayMs, TimeUnit.MILLISECONDS)
            .build()

        WorkManager.getInstance(context.applicationContext).enqueueUniqueWork(
            UNIQUE_TRANSITION_WORK,
            ExistingWorkPolicy.REPLACE,
            request
        )
    }

    fun ensurePeriodicWork(context: Context) {
        val periodic = PeriodicWorkRequestBuilder<QalbWidgetRefreshWorker>(6, TimeUnit.HOURS)
            .build()

        WorkManager.getInstance(context.applicationContext).enqueueUniquePeriodicWork(
            UNIQUE_PERIODIC_WORK,
            ExistingPeriodicWorkPolicy.KEEP,
            periodic
        )
    }
}
