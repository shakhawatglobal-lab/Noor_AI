package com.qalb.companion.widget

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.SystemClock
import android.widget.RemoteViews
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.DpSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.LocalSize
import androidx.glance.action.Action
import androidx.glance.action.clickable
import androidx.glance.appwidget.AndroidRemoteViews
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.SizeMode
import androidx.glance.appwidget.action.actionStartActivity
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.provideContent
import androidx.glance.background
import androidx.glance.color.ColorProvider
import androidx.glance.layout.Alignment
import androidx.glance.layout.Box
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.layout.width
import androidx.glance.text.FontFamily
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import com.qalb.companion.R

enum class QalbWidgetSizeVariant {
    SMALL,
    MEDIUM,
    LARGE
}

private object QalbGlancePalette {
    val surface = ColorProvider(
        day = Color(0xFFFDFBF7),
        night = Color(0xFF071022)
    )
    val card = ColorProvider(
        day = Color(0xFFF4EFE4),
        night = Color(0xFF0D1E3A)
    )
    val highlightCard = ColorProvider(
        day = Color(0xFFE3F2EF),
        night = Color(0xFF0E3A4A)
    )
    val primaryText = ColorProvider(
        day = Color(0xFF092B67),
        night = Color(0xFFF0F7FF)
    )
    val secondaryText = ColorProvider(
        day = Color(0xFF4E6785),
        night = Color(0xFF98B4D4)
    )
    val tealAccent = ColorProvider(
        day = Color(0xFF0B6878),
        night = Color(0xFF2DD4BF)
    )
    val goldAccent = ColorProvider(
        day = Color(0xFFB7791F),
        night = Color(0xFFF5C451)
    )
}

abstract class BaseQalbPrayerGlanceWidget(
    private val defaultVariant: QalbWidgetSizeVariant
) : GlanceAppWidget() {

    companion object {
        private val SMALL_BOX = DpSize(130.dp, 130.dp)
        private val MEDIUM_BOX = DpSize(250.dp, 120.dp)
        private val LARGE_BOX = DpSize(250.dp, 250.dp)
    }

    override val sizeMode: SizeMode = SizeMode.Responsive(
        setOf(SMALL_BOX, MEDIUM_BOX, LARGE_BOX)
    )

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val state = QalbWidgetRepository.resolveWidgetState(context)

        provideContent {
            val currentSize = LocalSize.current
            val resolvedVariant = when {
                currentSize.height >= 220.dp -> QalbWidgetSizeVariant.LARGE
                currentSize.width >= 220.dp -> QalbWidgetSizeVariant.MEDIUM
                else -> defaultVariant
            }

            val openHome = deepLinkAction(context, state.homeDeepLink)
            val openPrayerTimes = deepLinkAction(context, state.prayerTimesDeepLink)

            when (resolvedVariant) {
                QalbWidgetSizeVariant.SMALL -> SmallWidgetLayout(context, state, openPrayerTimes)
                QalbWidgetSizeVariant.MEDIUM -> MediumWidgetLayout(context, state, openHome, openPrayerTimes)
                QalbWidgetSizeVariant.LARGE -> LargeWidgetLayout(context, state, openHome, openPrayerTimes)
            }
        }
    }

    private fun deepLinkAction(context: Context, uriString: String): Action {
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(uriString)).apply {
            setPackage(context.packageName)
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
        }
        return actionStartActivity(intent)
    }

    @Composable
    private fun LiveCountdownChronometer(context: Context, targetEpochMs: Long) {
        val remainingMs = (targetEpochMs - System.currentTimeMillis()).coerceAtLeast(0L)
        val remoteViews = RemoteViews(context.packageName, R.layout.qalb_chronometer_countdown).apply {
            setChronometer(
                R.id.qalb_countdown_chronometer,
                SystemClock.elapsedRealtime() + remainingMs,
                null,
                true
            )
            setChronometerCountDown(R.id.qalb_countdown_chronometer, true)
        }
        AndroidRemoteViews(remoteViews)
    }

    @Composable
    private fun SmallWidgetLayout(
        context: Context,
        state: QalbResolvedWidgetState,
        openPrayerTimes: Action
    ) {
        Column(
            modifier = GlanceModifier
                .fillMaxSize()
                .background(QalbGlancePalette.surface)
                .cornerRadius(22.dp)
                .clickable(openPrayerTimes)
                .padding(14.dp),
            verticalAlignment = Alignment.Vertical.CenterVertically
        ) {
            Row(
                modifier = GlanceModifier.fillMaxWidth(),
                horizontalAlignment = Alignment.Horizontal.Start,
                verticalAlignment = Alignment.Vertical.CenterVertically
            ) {
                Text(
                    text = "QALB",
                    style = TextStyle(
                        color = QalbGlancePalette.primaryText,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Serif
                    )
                )
                Spacer(modifier = GlanceModifier.defaultWeight())
                Text(
                    text = "قلب",
                    style = TextStyle(
                        color = QalbGlancePalette.tealAccent,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold
                    )
                )
            }

            Spacer(modifier = GlanceModifier.defaultWeight())

            Text(
                text = if (state.isTomorrow) "TOMORROW" else "NEXT PRAYER",
                style = TextStyle(
                    color = QalbGlancePalette.tealAccent,
                    fontSize = 9.sp,
                    fontWeight = FontWeight.Bold
                )
            )
            Text(
                text = state.nextPrayerName,
                style = TextStyle(
                    color = QalbGlancePalette.primaryText,
                    fontSize = 20.sp,
                    fontWeight = FontWeight.Bold
                ),
                maxLines = 1
            )
            Text(
                text = state.nextPrayerFormattedTime,
                style = TextStyle(
                    color = QalbGlancePalette.goldAccent,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.Monospace
                )
            )

            Spacer(modifier = GlanceModifier.height(6.dp))

            Box(
                modifier = GlanceModifier
                    .fillMaxWidth()
                    .background(QalbGlancePalette.card)
                    .cornerRadius(10.dp)
                    .padding(horizontal = 8.dp, vertical = 5.dp)
            ) {
                LiveCountdownChronometer(context, state.nextPrayerEpochMs)
            }
        }
    }

    @Composable
    private fun MediumWidgetLayout(
        context: Context,
        state: QalbResolvedWidgetState,
        openHome: Action,
        openPrayerTimes: Action
    ) {
        Column(
            modifier = GlanceModifier
                .fillMaxSize()
                .background(QalbGlancePalette.surface)
                .cornerRadius(22.dp)
                .clickable(openPrayerTimes)
                .padding(12.dp)
        ) {
            Row(
                modifier = GlanceModifier.fillMaxWidth(),
                verticalAlignment = Alignment.Vertical.CenterVertically
            ) {
                Row(
                    modifier = GlanceModifier.clickable(openHome),
                    verticalAlignment = Alignment.Vertical.CenterVertically
                ) {
                    Text(
                        text = "QALB",
                        style = TextStyle(
                            color = QalbGlancePalette.primaryText,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Serif
                        )
                    )
                    Text(
                        text = " · ${state.locationName}",
                        style = TextStyle(
                            color = QalbGlancePalette.secondaryText,
                            fontSize = 11.sp
                        ),
                        maxLines = 1
                    )
                }

                Spacer(modifier = GlanceModifier.defaultWeight())

                Row(
                    modifier = GlanceModifier
                        .background(QalbGlancePalette.highlightCard)
                        .cornerRadius(12.dp)
                        .clickable(openPrayerTimes)
                        .padding(horizontal = 8.dp, vertical = 4.dp),
                    verticalAlignment = Alignment.Vertical.CenterVertically
                ) {
                    Text(
                        text = "${state.nextPrayerName} · ",
                        style = TextStyle(
                            color = QalbGlancePalette.tealAccent,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold
                        )
                    )
                    LiveCountdownChronometer(context, state.nextPrayerEpochMs)
                }
            }

            Spacer(modifier = GlanceModifier.height(10.dp))

            Row(
                modifier = GlanceModifier
                    .fillMaxWidth()
                    .defaultWeight()
                    .clickable(openPrayerTimes),
                horizontalAlignment = Alignment.Horizontal.CenterHorizontally
            ) {
                state.obligatoryPrayers.forEachIndexed { idx, row ->
                    if (idx > 0) {
                        Spacer(modifier = GlanceModifier.width(5.dp))
                    }
                    Column(
                        modifier = GlanceModifier
                            .defaultWeight()
                            .fillMaxSize()
                            .background(if (row.isNext) QalbGlancePalette.highlightCard else QalbGlancePalette.card)
                            .cornerRadius(12.dp)
                            .padding(horizontal = 4.dp, vertical = 6.dp),
                        horizontalAlignment = Alignment.Horizontal.CenterHorizontally,
                        verticalAlignment = Alignment.Vertical.CenterVertically
                    ) {
                        Text(
                            text = row.name.uppercase(),
                            style = TextStyle(
                                color = if (row.isNext) QalbGlancePalette.tealAccent else QalbGlancePalette.secondaryText,
                                fontSize = 9.sp,
                                fontWeight = FontWeight.Bold
                            ),
                            maxLines = 1
                        )
                        Spacer(modifier = GlanceModifier.height(3.dp))
                        Text(
                            text = row.formattedTime.replace(" ", "\n"),
                            style = TextStyle(
                                color = QalbGlancePalette.primaryText,
                                fontSize = 11.sp,
                                fontWeight = if (row.isNext) FontWeight.Bold else FontWeight.Medium,
                                fontFamily = FontFamily.Monospace
                            ),
                            maxLines = 2
                        )
                    }
                }
            }
        }
    }

    @Composable
    private fun LargeWidgetLayout(
        context: Context,
        state: QalbResolvedWidgetState,
        openHome: Action,
        openPrayerTimes: Action
    ) {
        Column(
            modifier = GlanceModifier
                .fillMaxSize()
                .background(QalbGlancePalette.surface)
                .cornerRadius(24.dp)
                .clickable(openPrayerTimes)
                .padding(14.dp)
        ) {
            Row(
                modifier = GlanceModifier.fillMaxWidth(),
                verticalAlignment = Alignment.Vertical.Top
            ) {
                Column(modifier = GlanceModifier.clickable(openHome)) {
                    Row(verticalAlignment = Alignment.Vertical.CenterVertically) {
                        Text(
                            text = "QALB ",
                            style = TextStyle(
                                color = QalbGlancePalette.primaryText,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.Serif
                            )
                        )
                        Text(
                            text = "قلب",
                            style = TextStyle(
                                color = QalbGlancePalette.tealAccent,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Bold
                            )
                        )
                    }
                    Text(
                        text = state.locationName,
                        style = TextStyle(
                            color = QalbGlancePalette.secondaryText,
                            fontSize = 11.sp
                        ),
                        maxLines = 1
                    )
                }

                Spacer(modifier = GlanceModifier.defaultWeight())

                Column(horizontalAlignment = Alignment.Horizontal.End) {
                    Text(
                        text = state.hijriDateFormatted,
                        style = TextStyle(
                            color = QalbGlancePalette.goldAccent,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold
                        ),
                        maxLines = 1
                    )
                    Text(
                        text = state.gregorianDateFormatted,
                        style = TextStyle(
                            color = QalbGlancePalette.secondaryText,
                            fontSize = 10.sp
                        ),
                        maxLines = 1
                    )
                }
            }

            Spacer(modifier = GlanceModifier.height(10.dp))

            Row(
                modifier = GlanceModifier
                    .fillMaxWidth()
                    .background(QalbGlancePalette.highlightCard)
                    .cornerRadius(14.dp)
                    .clickable(openPrayerTimes)
                    .padding(horizontal = 12.dp, vertical = 9.dp),
                verticalAlignment = Alignment.Vertical.CenterVertically
            ) {
                Column {
                    Text(
                        text = if (state.isTomorrow) "NEXT PRAYER (TOMORROW)" else "UPCOMING PRAYER",
                        style = TextStyle(
                            color = QalbGlancePalette.tealAccent,
                            fontSize = 9.sp,
                            fontWeight = FontWeight.Bold
                        )
                    )
                    Row(verticalAlignment = Alignment.Vertical.CenterVertically) {
                        Text(
                            text = "${state.nextPrayerName} · ",
                            style = TextStyle(
                                color = QalbGlancePalette.primaryText,
                                fontSize = 17.sp,
                                fontWeight = FontWeight.Bold
                            )
                        )
                        Text(
                            text = state.nextPrayerFormattedTime,
                            style = TextStyle(
                                color = QalbGlancePalette.goldAccent,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.Bold,
                                fontFamily = FontFamily.Monospace
                            )
                        )
                    }
                }

                Spacer(modifier = GlanceModifier.defaultWeight())

                Column(horizontalAlignment = Alignment.Horizontal.End) {
                    Text(
                        text = "REMAINING",
                        style = TextStyle(
                            color = QalbGlancePalette.secondaryText,
                            fontSize = 8.sp,
                            fontWeight = FontWeight.Bold
                        )
                    )
                    LiveCountdownChronometer(context, state.nextPrayerEpochMs)
                }
            }

            Spacer(modifier = GlanceModifier.height(10.dp))

            Column(
                modifier = GlanceModifier
                    .fillMaxWidth()
                    .defaultWeight()
                    .clickable(openPrayerTimes)
            ) {
                state.allTimetable.forEachIndexed { idx, row ->
                    if (idx > 0) {
                        Spacer(modifier = GlanceModifier.height(4.dp))
                    }
                    Row(
                        modifier = GlanceModifier
                            .fillMaxWidth()
                            .background(if (row.isNext) QalbGlancePalette.highlightCard else QalbGlancePalette.card)
                            .cornerRadius(10.dp)
                            .padding(horizontal = 10.dp, vertical = 5.dp),
                        verticalAlignment = Alignment.Vertical.CenterVertically
                    ) {
                        Text(
                            text = row.name,
                            style = TextStyle(
                                color = QalbGlancePalette.primaryText,
                                fontSize = 12.sp,
                                fontWeight = if (row.isNext) FontWeight.Bold else FontWeight.Medium
                            )
                        )
                        Spacer(modifier = GlanceModifier.defaultWeight())
                        Text(
                            text = row.nameArabic,
                            style = TextStyle(
                                color = QalbGlancePalette.secondaryText,
                                fontSize = 11.sp
                            )
                        )
                        Spacer(modifier = GlanceModifier.width(10.dp))
                        Text(
                            text = row.formattedTime,
                            style = TextStyle(
                                color = if (row.isNext) QalbGlancePalette.tealAccent else QalbGlancePalette.primaryText,
                                fontSize = 12.sp,
                                fontWeight = if (row.isNext) FontWeight.Bold else FontWeight.Medium,
                                fontFamily = FontFamily.Monospace
                            )
                        )
                    }
                }
            }

            Spacer(modifier = GlanceModifier.height(4.dp))
            Row(modifier = GlanceModifier.fillMaxWidth()) {
                Text(
                    text = state.calculationBadge,
                    style = TextStyle(
                        color = QalbGlancePalette.secondaryText,
                        fontSize = 9.sp
                    )
                )
                Spacer(modifier = GlanceModifier.defaultWeight())
                if (state.isOfflineStaleFallback) {
                    Text(
                        text = "Offline Schedule",
                        style = TextStyle(
                            color = QalbGlancePalette.goldAccent,
                            fontSize = 9.sp,
                            fontWeight = FontWeight.Bold
                        )
                    )
                }
            }
        }
    }
}

class QalbPrayerSmallGlanceWidget : BaseQalbPrayerGlanceWidget(QalbWidgetSizeVariant.SMALL)
class QalbPrayerMediumGlanceWidget : BaseQalbPrayerGlanceWidget(QalbWidgetSizeVariant.MEDIUM)
class QalbPrayerLargeGlanceWidget : BaseQalbPrayerGlanceWidget(QalbWidgetSizeVariant.LARGE)
