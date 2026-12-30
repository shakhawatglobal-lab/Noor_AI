package com.qalb.companion.widget

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.content.pm.PackageInfoCompat
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.ZoneId

object QalbWidgetStorageConfig {
    const val PREFS_NAME = "qalb_prayer_widget_prefs"
    const val STORAGE_KEY = "qalb_prayer_widget_payload_v1"
    const val PROMO_LAST_SHOWN_VERSION_CODE = "widget_promo_last_shown_version_code"
    const val PROMO_DISMISSED_VERSION_CODE = "widget_promo_dismissed_version_code"
    const val PROMO_WIDGET_ADDED = "widget_promo_added"
    const val ACTION_WIDGET_PINNED = "com.qalb.companion.ACTION_WIDGET_PINNED"
    const val EXTRA_WIDGET_VARIANT = "extra_widget_variant"
}

data class QalbWidgetPromoState(
    val isPinSupported: Boolean,
    val hasWidget: Boolean,
    val addedFlag: Boolean,
    val installedVersionCode: Long,
    val installedVersionName: String,
    val lastShownVersionCode: Long,
    val lastDismissedVersionCode: Long,
    val shouldShowPromo: Boolean
)

data class WidgetPrayerRow(
    val key: String,
    val name: String,
    val nameArabic: String,
    val nameBengali: String,
    val timeIso: String,
    val epochMs: Long,
    val formattedTime: String,
    val isNext: Boolean
)

data class WidgetTimelineDay(
    val gregorianDate: String,
    val gregorianDateFormatted: String,
    val hijriFormatted: String,
    val hijriFormattedArabic: String,
    val hijriFormattedBengali: String,
    val prayers: List<WidgetPrayerRow>,
    val allTimetable: List<WidgetPrayerRow>
)

data class QalbResolvedWidgetState(
    val locationName: String,
    val timezone: String,
    val language: String,
    val gregorianDateFormatted: String,
    val hijriDateFormatted: String,
    val calculationBadge: String,
    val obligatoryPrayers: List<WidgetPrayerRow>,
    val allTimetable: List<WidgetPrayerRow>,
    val nextPrayerKey: String,
    val nextPrayerName: String,
    val nextPrayerArabic: String,
    val nextPrayerFormattedTime: String,
    val nextPrayerEpochMs: Long,
    val isTomorrow: Boolean,
    val isOfflineStaleFallback: Boolean,
    val hasSyncedPayload: Boolean,
    val homeDeepLink: String,
    val prayerTimesDeepLink: String
)

object QalbWidgetRepository {

    fun savePayloadJson(context: Context, json: String) {
        context.applicationContext
            .getSharedPreferences(QalbWidgetStorageConfig.PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(QalbWidgetStorageConfig.STORAGE_KEY, json)
            .apply()
    }

    fun loadPayloadJson(context: Context): String? {
        return context.applicationContext
            .getSharedPreferences(QalbWidgetStorageConfig.PREFS_NAME, Context.MODE_PRIVATE)
            .getString(QalbWidgetStorageConfig.STORAGE_KEY, null)
    }

    private fun promoPrefs(context: Context) =
        context.applicationContext
            .getSharedPreferences(QalbWidgetStorageConfig.PREFS_NAME, Context.MODE_PRIVATE)

    fun readInstalledVersion(context: Context): Pair<Long, String> {
        val appContext = context.applicationContext
        return try {
            val pm = appContext.packageManager
            val packageInfo = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                pm.getPackageInfo(appContext.packageName, PackageManager.PackageInfoFlags.of(0))
            } else {
                @Suppress("DEPRECATION")
                pm.getPackageInfo(appContext.packageName, 0)
            }
            val code = PackageInfoCompat.getLongVersionCode(packageInfo)
            val name = packageInfo.versionName ?: "3.0.2"
            Pair(code, name)
        } catch (_: Exception) {
            Pair(1L, "3.0.2")
        }
    }

    fun hasAnyWidgetInstalled(context: Context): Boolean {
        val appContext = context.applicationContext
        return runCatching {
            val manager = AppWidgetManager.getInstance(appContext)
            val providers = listOf(
                QalbPrayerSmallWidgetReceiver::class.java,
                QalbPrayerMediumWidgetReceiver::class.java,
                QalbPrayerLargeWidgetReceiver::class.java
            )
            providers.any { cls ->
                manager.getAppWidgetIds(ComponentName(appContext, cls)).isNotEmpty()
            }
        }.getOrDefault(false)
    }

    fun isRequestPinSupported(context: Context): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return false
        return runCatching {
            AppWidgetManager.getInstance(context.applicationContext).isRequestPinAppWidgetSupported
        }.getOrDefault(false)
    }

    fun markWidgetAdded(context: Context, added: Boolean = true) {
        promoPrefs(context)
            .edit()
            .putBoolean(QalbWidgetStorageConfig.PROMO_WIDGET_ADDED, added)
            .apply()
    }

    fun markPromoShown(context: Context, versionCode: Long? = null) {
        val targetCode = versionCode ?: readInstalledVersion(context).first
        val prefs = promoPrefs(context)
        val existing = prefs.getLong(QalbWidgetStorageConfig.PROMO_LAST_SHOWN_VERSION_CODE, 0L)
        if (targetCode > existing) {
            prefs.edit()
                .putLong(QalbWidgetStorageConfig.PROMO_LAST_SHOWN_VERSION_CODE, targetCode)
                .apply()
        }
    }

    fun markPromoDismissed(context: Context, versionCode: Long? = null) {
        val targetCode = versionCode ?: readInstalledVersion(context).first
        val prefs = promoPrefs(context)
        val existingDismissed =
            prefs.getLong(QalbWidgetStorageConfig.PROMO_DISMISSED_VERSION_CODE, 0L)
        val existingShown =
            prefs.getLong(QalbWidgetStorageConfig.PROMO_LAST_SHOWN_VERSION_CODE, 0L)
        prefs.edit()
            .putLong(
                QalbWidgetStorageConfig.PROMO_DISMISSED_VERSION_CODE,
                maxOf(existingDismissed, targetCode)
            )
            .putLong(
                QalbWidgetStorageConfig.PROMO_LAST_SHOWN_VERSION_CODE,
                maxOf(existingShown, targetCode)
            )
            .apply()
    }

    fun getWidgetPromoState(context: Context): QalbWidgetPromoState {
        val prefs = promoPrefs(context)
        val (installedCode, installedName) = readInstalledVersion(context)
        val hasWidget = hasAnyWidgetInstalled(context)
        if (hasWidget && !prefs.getBoolean(QalbWidgetStorageConfig.PROMO_WIDGET_ADDED, false)) {
            markWidgetAdded(context, true)
        }
        val addedFlag = hasWidget ||
            prefs.getBoolean(QalbWidgetStorageConfig.PROMO_WIDGET_ADDED, false)
        val lastShown = prefs.getLong(QalbWidgetStorageConfig.PROMO_LAST_SHOWN_VERSION_CODE, 0L)
        val lastDismissed =
            prefs.getLong(QalbWidgetStorageConfig.PROMO_DISMISSED_VERSION_CODE, 0L)
        val shouldShow = !addedFlag &&
            installedCode > lastShown &&
            installedCode > lastDismissed

        return QalbWidgetPromoState(
            isPinSupported = isRequestPinSupported(context),
            hasWidget = hasWidget,
            addedFlag = addedFlag,
            installedVersionCode = installedCode,
            installedVersionName = installedName,
            lastShownVersionCode = lastShown,
            lastDismissedVersionCode = lastDismissed,
            shouldShowPromo = shouldShow
        )
    }

    fun resolveWidgetState(
        context: Context,
        nowMs: Long = System.currentTimeMillis()
    ): QalbResolvedWidgetState {
        val raw = loadPayloadJson(context) ?: return uninitializedState()
        return try {
            val root = JSONObject(raw)
            resolveFromJson(root, nowMs)
        } catch (_: Exception) {
            uninitializedState()
        }
    }

    private fun resolveLocalizedPrayerName(row: WidgetPrayerRow, language: String): String {
        return when (language) {
            "bn" -> row.nameBengali.ifBlank { row.name }
            "ar" -> row.nameArabic.ifBlank { row.name }
            else -> row.name
        }
    }

    private fun resolveLocalizedHijri(day: WidgetTimelineDay, language: String): String {
        return when (language) {
            "bn" -> day.hijriFormattedBengali.ifBlank { day.hijriFormatted }
            "ar" -> day.hijriFormattedArabic.ifBlank { day.hijriFormatted }
            else -> day.hijriFormatted
        }
    }

    private fun resolveFromJson(root: JSONObject, nowMs: Long): QalbResolvedWidgetState {
        val locationName = root.optString("locationName", "Saved Location")
        val timezone = root.optString("timezone", ZoneId.systemDefault().id)
        val language = root.optString("language", "en").lowercase()
        val methodShort = root.optString("calculationMethodShortLabel", "MWL")
        val madhab = root.optString("madhab", "Shafi")
        val deepLinks = root.optJSONObject("deepLinks")
        val homeLink = deepLinks?.optString("home", "qalb://home") ?: "qalb://home"
        val prayerLink =
            deepLinks?.optString("prayerTimes", "qalb://prayer-times") ?: "qalb://prayer-times"

        val timelineArray = root.optJSONArray("timelineDays")
        val days = parseTimelineDays(root, timelineArray)
        if (days.isEmpty()) {
            return uninitializedState()
        }

        val zone = runCatching { ZoneId.of(timezone) }.getOrDefault(ZoneId.systemDefault())
        val todayKey = Instant.ofEpochMilli(nowMs).atZone(zone).toLocalDate().toString()

        var activeIndex = days.indexOfFirst { it.gregorianDate == todayKey }
        var isStale = false
        if (activeIndex == -1) {
            val forward = days.indexOfFirst { it.gregorianDate >= todayKey }
            if (forward >= 0) {
                activeIndex = forward
            } else {
                activeIndex = (days.size - 1).coerceAtLeast(0)
                isStale = true
            }
        }

        val activeDay = days[activeIndex]
        val validObligatory = activeDay.prayers.filter { it.epochMs > 0L }
        if (validObligatory.isEmpty()) {
            return uninitializedState()
        }

        var nextRow = validObligatory.firstOrNull { it.epochMs > nowMs }
        var isTomorrow = false

        if (nextRow == null) {
            val tomorrowDay = days.getOrNull(activeIndex + 1)
            val tomorrowFirst = tomorrowDay?.prayers?.firstOrNull { it.epochMs > 0L }
            if (tomorrowFirst != null) {
                nextRow = tomorrowFirst
                isTomorrow = true
            } else {
                isStale = true
                val baseFajr = validObligatory.first()
                nextRow = baseFajr.copy(
                    epochMs = baseFajr.epochMs + 86_400_000L,
                    isNext = true
                )
                isTomorrow = true
            }
        }

        val highlightKey = if (isTomorrow) "" else nextRow.key
        val obligatory = activeDay.prayers.map {
            it.copy(
                name = resolveLocalizedPrayerName(it, language),
                isNext = it.key == highlightKey
            )
        }
        val allRows = activeDay.allTimetable.map {
            it.copy(
                name = resolveLocalizedPrayerName(it, language),
                isNext = it.key == highlightKey
            )
        }

        return QalbResolvedWidgetState(
            locationName = locationName,
            timezone = timezone,
            language = language,
            gregorianDateFormatted = activeDay.gregorianDateFormatted,
            hijriDateFormatted = resolveLocalizedHijri(activeDay, language),
            calculationBadge = "$methodShort · $madhab",
            obligatoryPrayers = obligatory,
            allTimetable = allRows,
            nextPrayerKey = nextRow.key,
            nextPrayerName = resolveLocalizedPrayerName(nextRow, language),
            nextPrayerArabic = nextRow.nameArabic,
            nextPrayerFormattedTime = nextRow.formattedTime,
            nextPrayerEpochMs = nextRow.epochMs,
            isTomorrow = isTomorrow,
            isOfflineStaleFallback = isStale,
            hasSyncedPayload = true,
            homeDeepLink = homeLink,
            prayerTimesDeepLink = prayerLink
        )
    }

    private fun parseTimelineDays(root: JSONObject, arr: JSONArray?): List<WidgetTimelineDay> {
        val result = mutableListOf<WidgetTimelineDay>()
        if (arr != null && arr.length() > 0) {
            for (i in 0 until arr.length()) {
                val dayObj = arr.optJSONObject(i) ?: continue
                result.add(parseDayObject(dayObj))
            }
        }
        if (result.isEmpty()) {
            result.add(parseDayObject(root))
        }
        return result
    }

    private fun parseDayObject(dayObj: JSONObject): WidgetTimelineDay {
        val prayersObj = dayObj.optJSONObject("prayers") ?: JSONObject()
        val hijriObj = dayObj.optJSONObject("hijriDate")
        val fajr = parseRow(prayersObj.optJSONObject("fajr"), "fajr", "Fajr", "الفجر", "ফজর")
        val sunrise = parseRow(prayersObj.optJSONObject("sunrise"), "sunrise", "Sunrise", "الشروق", "সূর্যোদয়")
        val dhuhr = parseRow(prayersObj.optJSONObject("dhuhr"), "dhuhr", "Dhuhr", "الظهر", "যোহর")
        val asr = parseRow(prayersObj.optJSONObject("asr"), "asr", "Asr", "العصر", "আসর")
        val maghrib = parseRow(prayersObj.optJSONObject("maghrib"), "maghrib", "Maghrib", "المغرب", "মাগরিব")
        val isha = parseRow(prayersObj.optJSONObject("isha"), "isha", "Isha", "العشاء", "ইশা")

        return WidgetTimelineDay(
            gregorianDate = dayObj.optString("gregorianDate", LocalDate.now().toString()),
            gregorianDateFormatted = dayObj.optString("gregorianDateFormatted", ""),
            hijriFormatted = hijriObj?.optString("formatted", "") ?: "",
            hijriFormattedArabic = hijriObj?.optString("formattedArabic", "") ?: "",
            hijriFormattedBengali = hijriObj?.optString("formattedBengali", "") ?: "",
            prayers = listOf(fajr, dhuhr, asr, maghrib, isha),
            allTimetable = listOf(fajr, sunrise, dhuhr, asr, maghrib, isha)
        )
    }

    private fun parseRow(
        obj: JSONObject?,
        defaultKey: String,
        defaultName: String,
        defaultAr: String,
        defaultBn: String
    ): WidgetPrayerRow {
        if (obj == null) {
            return WidgetPrayerRow(defaultKey, defaultName, defaultAr, defaultBn, "", 0L, "--:--", false)
        }
        val iso = obj.optString("timeIso", "")
        val rawEpoch = obj.optLong("epochMs", 0L)
        val epochMs = if (rawEpoch > 0L) {
            rawEpoch
        } else {
            runCatching { OffsetDateTime.parse(iso).toInstant().toEpochMilli() }.getOrDefault(0L)
        }
        return WidgetPrayerRow(
            key = obj.optString("key", defaultKey),
            name = obj.optString("name", defaultName),
            nameArabic = obj.optString("nameArabic", defaultAr),
            nameBengali = obj.optString("nameBengali", defaultBn),
            timeIso = iso,
            epochMs = epochMs,
            formattedTime = obj.optString("formattedTime", "--:--"),
            isNext = obj.optBoolean("isNext", false)
        )
    }

    /**
     * Honest uninitialized setup state — never displays hardcoded/fake prayer times.
     * Prompts the user to open QALB once so saved location and calculation settings
     * synchronize locally to SharedPreferences for offline widget rendering.
     */
    private fun uninitializedState(): QalbResolvedWidgetState {
        return QalbResolvedWidgetState(
            locationName = "",
            timezone = ZoneId.systemDefault().id,
            language = "en",
            gregorianDateFormatted = "",
            hijriDateFormatted = "",
            calculationBadge = "",
            obligatoryPrayers = emptyList(),
            allTimetable = emptyList(),
            nextPrayerKey = "",
            nextPrayerName = "",
            nextPrayerArabic = "",
            nextPrayerFormattedTime = "--:--",
            nextPrayerEpochMs = 0L,
            isTomorrow = false,
            isOfflineStaleFallback = false,
            hasSyncedPayload = false,
            homeDeepLink = "qalb://home",
            prayerTimesDeepLink = "qalb://prayer-times"
        )
    }
}
