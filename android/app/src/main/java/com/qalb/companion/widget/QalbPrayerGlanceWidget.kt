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
import androidx.glance.layout.size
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
        day = Color(0xFFDDF3EE),
        night = Color(0xFF0E3B4A)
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

private data class WidgetUiLabels(
    val nextPrayer: String,
    val tomorrow: String,
    val upcomingPrayer: String,
    val remaining: String,
    val offlineSchedule: String,
    val setupTitle: String,
    val setupBody: String,
    val setupCta: String
)

private fun resolveUiLabels(language: String): WidgetUiLabels {
    return when (language) {
        "bn" -> WidgetUiLabels(
            nextPrayer = "পরবর্তী নামাজ",
            tomorrow = "আগামীকাল",
            upcomingPrayer = "আসন্ন নামাজ",
            remaining = "বাকি সময়",
            offlineSchedule = "অফলাইন সময়সূচি",
            setupTitle = "নামাজের সময় সেট করুন",
            setupBody = "আপনার লোকেশন ও হিসাব পদ্ধতি সিঙ্ক করতে একবার QALB খুলুন।",
            setupCta = "QALB খুলুন"
        )
        "ar" -> WidgetUiLabels(
            nextPrayer = "الصلاة القادمة",
            tomorrow = "غداً",
            upcomingPrayer = "الصلاة القادمة",
            remaining = "المتبقي",
            offlineSchedule = "جدول دون إنترنت",
            setupTitle = "إعداد مواقيت الصلاة",
            setupBody = "افتح تطبيق QALB مرة واحدة لمزامنة موقعك ومواقيت الصلاة.",
            setupCta = "افتح QALB"
        )
        else -> WidgetUiLabels(
            nextPrayer = "NEXT PRAYER",
            tomorrow = "TOMORROW",
            upcomingPrayer = "UPCOMING PRAYER",
            remaining = "REMAINING",
            offlineSchedule = "Offline Schedule",
            setupTitle = "Set Up Prayer Times",
            setupBody = "Open QALB once to sync your saved location and local Salah schedule.",
            setupCta = "Open QALB"
        )
    }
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
            val labels = resolveUiLabels(state.language)

            if (!state.hasSyncedPayload || state.obligatoryPrayers.isEmpty()) {
                SetupRequiredLayout(labels, openPrayerTimes)
            } else {
                when (resolvedVariant) {
                    QalbWidgetSizeVariant.SMALL -> SmallWidgetLayout(
                        context,
                        state,
                        labels,
                        openPrayerTimes
                    )
                    QalbWidgetSizeVariant.MEDIUM -> MediumWidgetLayout(
                        context,
                        state,
                        labels,
                        openHome,
                        openPrayerTimes
                    )
                    QalbWidgetSizeVariant.LARGE -> LargeWidgetLayout(
                        context,
                        state,
                        labels,
                        openHome,
                        openPrayerTimes
                    )
                }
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

    private fun prayerDeepLink(base: String, prayerKey: String): String {
        if (prayerKey.isBlank()) return base
        val sep = if (base.contains("?")) "&" else "?"
        return "$base${sep}prayer=$prayerKey"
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
    private fun SetupRequiredLayout(
        labels: WidgetUiLabels,
        openPrayerTimes: Action
    ) {
        Column(
            modifier = GlanceModifier
                .fillMaxSize()
                .background(QalbGlancePalette.surface)
                .cornerRadius(22.dp)
                .clickable(openPrayerTimes)
                .padding(14.dp),
            verticalAlignment = Alignment.Vertical.CenterVertically,
            horizontalAlignment = Alignment.Horizontal.CenterHorizontally
        ) {
            Text(
                text = "QALB · قلب",
                style = TextStyle(
                    color = QalbGlancePalette.tealAccent,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = FontFamily.Serif
                )
            )
            Spacer(modifier = GlanceModifier.height(6.dp))
            Text(
                text = labels.setupTitle,
                style = TextStyle(
                    color = QalbGlancePalette.primaryText,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold
                ),
                maxLines = 1
            )
            Spacer(modifier = GlanceModifier.height(3.dp))
            Text(
                text = labels.setupBody,
                style = TextStyle(
                    color = QalbGlancePalette.secondaryText,
                    fontSize = 10.sp
                ),
                maxLines = 2
            )
            Spacer(modifier = GlanceModifier.height(8.dp))
            Box(
                modifier = GlanceModifier
                    .background(QalbGlancePalette.highlightCard)
                    .cornerRadius(10.dp)
                    .padding(horizontal = 10.dp, vertical = 5.dp)
            ) {
                Text(
                    text = labels.setupCta,
                    style = TextStyle(
                        color = QalbGlancePalette.tealAccent,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold
                    )
                )
            }
        }
    }

    @Composable
    private fun SmallWidgetLayout(
        context: Context,
        state: QalbResolvedWidgetState,
        labels: WidgetUiLabels,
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
                text = if (state.isTomorrow) labels.tomorrow else labels.nextPrayer,
                style = TextStyle(
                    color = QalbGlancePalette.tealAccent,
                    fontSize = 9.sp,
                    fontWeight = FontWeight.Bold
                ),
                maxLines = 1
            )
            Text(
                text = state.nextPrayerName,
                style = TextStyle(
                    color = QalbGlancePalette.primaryText,
                    fontSize = 19.sp,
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
                ),
                maxLines = 1
            )

            Spacer(modifier = GlanceModifier.height(6.dp))

            Box(
                modifier = GlanceModifier
                    .fillMaxWidth()
                    .background(QalbGlancePalette.highlightCard)
                    .cornerRadius(10.dp)
                    .padding(horizontal = 8.dp, vertical = 5.dp),
                contentAlignment = Alignment.Center
            ) {
                LiveCountdownChronometer(context, state.nextPrayerEpochMs)
            }
        }
    }

    @Composable
    private fun MediumWidgetLayout(
        context: Context,
        state: QalbResolvedWidgetState,
        labels: WidgetUiLabels,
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
                Column(
                    modifier = GlanceModifier
                        .defaultWeight()
                        .clickable(openHome)
                ) {
                    Text(
                        text = "QALB · ${state.locationName}",
                        style = TextStyle(
                            color = QalbGlancePalette.primaryText,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Serif
                        ),
                        maxLines = 1
                    )
                    if (state.hijriDateFormatted.isNotBlank() || state.gregorianDateFormatted.isNotBlank()) {
                        Text(
                            text = listOf(state.hijriDateFormatted, state.gregorianDateFormatted)
                                .filter { it.isNotBlank() }
                                .joinToString(" · "),
                            style = TextStyle(
                                color = QalbGlancePalette.secondaryText,
                                fontSize = 9.sp
                            ),
                            maxLines = 1
                        )
                    }
                }

                Spacer(modifier = GlanceModifier.width(6.dp))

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
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold
                        ),
                        maxLines = 1
                    )
                    LiveCountdownChronometer(context, state.nextPrayerEpochMs)
                }
            }

            Spacer(modifier = GlanceModifier.height(8.dp))

            Row(
                modifier = GlanceModifier
                    .fillMaxWidth()
                    .defaultWeight(),
                horizontalAlignment = Alignment.Horizontal.CenterHorizontally
            ) {
                state.obligatoryPrayers.forEachIndexed { idx, row ->
                    if (idx > 0) {
                        Spacer(modifier = GlanceModifier.width(5.dp))
                    }
                    val rowAction = deepLinkAction(
                        context,
                        prayerDeepLink(state.prayerTimesDeepLink, row.key)
                    )
                    Column(
                        modifier = GlanceModifier
                            .defaultWeight()
                            .fillMaxSize()
                            .background(if (row.isNext) QalbGlancePalette.highlightCard else QalbGlancePalette.card)
                            .cornerRadius(12.dp)
                            .clickable(rowAction)
                            .padding(horizontal = 4.dp, vertical = 5.dp),
                        horizontalAlignment = Alignment.Horizontal.CenterHorizontally,
                        verticalAlignment = Alignment.Vertical.CenterVertically
                    ) {
                        if (row.isNext) {
                            Box(
                                modifier = GlanceModifier
                                    .size(5.dp)
                                    .background(QalbGlancePalette.goldAccent)
                                    .cornerRadius(3.dp)
                            ) {}
                            Spacer(modifier = GlanceModifier.height(2.dp))
                        }
                        Text(
                            text = row.name.uppercase(),
                            style = TextStyle(
                                color = if (row.isNext) QalbGlancePalette.tealAccent else QalbGlancePalette.secondaryText,
                                fontSize = 9.sp,
                                fontWeight = FontWeight.Bold
                            ),
                            maxLines = 1
                        )
                        Spacer(modifier = GlanceModifier.height(2.dp))
                        Text(
                            text = row.formattedTime.replace(" ", "\n"),
                            style = TextStyle(
                                color = QalbGlancePalette.primaryText,
                                fontSize = 10.sp,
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
        labels: WidgetUiLabels,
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
                    .clickable(
                        deepLinkAction(
                            context,
                            prayerDeepLink(state.prayerTimesDeepLink, state.nextPrayerKey)
                        )
                    )
                    .padding(horizontal = 12.dp, vertical = 9.dp),
                verticalAlignment = Alignment.Vertical.CenterVertically
            ) {
                Column {
                    Text(
                        text = if (state.isTomorrow) labels.tomorrow else labels.upcomingPrayer,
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
                        text = labels.remaining,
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
            ) {
                state.allTimetable.forEachIndexed { idx, row ->
                    if (idx > 0) {
                        Spacer(modifier = GlanceModifier.height(4.dp))
                    }
                    val rowAction = deepLinkAction(
                        context,
                        prayerDeepLink(state.prayerTimesDeepLink, row.key)
                    )
                    Row(
                        modifier = GlanceModifier
                            .fillMaxWidth()
                            .background(if (row.isNext) QalbGlancePalette.highlightCard else QalbGlancePalette.card)
                            .cornerRadius(10.dp)
                            .clickable(rowAction)
                            .padding(horizontal = 10.dp, vertical = 5.dp),
                        verticalAlignment = Alignment.Vertical.CenterVertically
                    ) {
                        if (row.isNext) {
                            Box(
                                modifier = GlanceModifier
                                    .size(6.dp)
                                    .background(QalbGlancePalette.goldAccent)
                                    .cornerRadius(3.dp)
                            ) {}
                            Spacer(modifier = GlanceModifier.width(6.dp))
                        }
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
                        text = labels.offlineSchedule,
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
