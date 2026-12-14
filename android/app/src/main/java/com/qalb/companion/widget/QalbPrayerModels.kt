package com.qalb.companion.widget

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.time.OffsetDateTime
import java.time.ZoneId

object QalbWidgetStorageConfig {
    const val PREFS_NAME = "qalb_prayer_widget_prefs"
    const val STORAGE_KEY = "qalb_prayer_widget_payload_v1"
}

data class WidgetPrayerRow(
    val key: String,
    val name: String,
    val nameArabic: String,
    val timeIso: String,
    val epochMs: Long,
    val formattedTime: String,
    val isNext: Boolean
)

data class WidgetTimelineDay(
    val gregorianDate: String,
    val gregorianDateFormatted: String,
    val hijriFormatted: String,
    val prayers: List<WidgetPrayerRow>,
    val allTimetable: List<WidgetPrayerRow>
)

data class QalbResolvedWidgetState(
    val locationName: String,
    val timezone: String,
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

    fun resolveWidgetState(
        context: Context,
        nowMs: Long = System.currentTimeMillis()
    ): QalbResolvedWidgetState {
        val raw = loadPayloadJson(context) ?: return placeholderState(nowMs)
        return try {
            val root = JSONObject(raw)
            resolveFromJson(root, nowMs)
        } catch (_: Exception) {
            placeholderState(nowMs)
        }
    }

    private fun resolveFromJson(root: JSONObject, nowMs: Long): QalbResolvedWidgetState {
        val locationName = root.optString("locationName", "Dhaka, Bangladesh")
        val timezone = root.optString("timezone", "UTC")
        val methodShort = root.optString("calculationMethodShortLabel", "MWL")
        val madhab = root.optString("madhab", "Shafi")
        val deepLinks = root.optJSONObject("deepLinks")
        val homeLink = deepLinks?.optString("home", "qalb://home") ?: "qalb://home"
        val prayerLink = deepLinks?.optString("prayerTimes", "qalb://prayer-times") ?: "qalb://prayer-times"

        val timelineArray = root.optJSONArray("timelineDays")
        val days = parseTimelineDays(root, timelineArray)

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
        var nextRow = activeDay.prayers.firstOrNull { it.epochMs > nowMs }
        var isTomorrow = false

        if (nextRow == null) {
            val tomorrowDay = days.getOrNull(activeIndex + 1)
            if (tomorrowDay != null && tomorrowDay.prayers.isNotEmpty()) {
                nextRow = tomorrowDay.prayers.first()
                isTomorrow = true
            } else {
                isStale = true
                val baseFajr = activeDay.prayers.first()
                nextRow = baseFajr.copy(
                    epochMs = baseFajr.epochMs + 86_400_000L,
                    isNext = true
                )
                isTomorrow = true
            }
        }

        val highlightKey = if (isTomorrow) "" else nextRow.key
        val obligatory = activeDay.prayers.map { it.copy(isNext = it.key == highlightKey) }
        val allRows = activeDay.allTimetable.map { it.copy(isNext = it.key == highlightKey) }

        return QalbResolvedWidgetState(
            locationName = locationName,
            timezone = timezone,
            gregorianDateFormatted = activeDay.gregorianDateFormatted,
            hijriDateFormatted = activeDay.hijriFormatted,
            calculationBadge = "$methodShort · $madhab",
            obligatoryPrayers = obligatory,
            allTimetable = allRows,
            nextPrayerKey = nextRow.key,
            nextPrayerName = nextRow.name,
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
        val fajr = parseRow(prayersObj.optJSONObject("fajr"), "fajr", "Fajr", "الفجر")
        val sunrise = parseRow(prayersObj.optJSONObject("sunrise"), "sunrise", "Sunrise", "الشروق")
        val dhuhr = parseRow(prayersObj.optJSONObject("dhuhr"), "dhuhr", "Dhuhr", "الظهر")
        val asr = parseRow(prayersObj.optJSONObject("asr"), "asr", "Asr", "العصر")
        val maghrib = parseRow(prayersObj.optJSONObject("maghrib"), "maghrib", "Maghrib", "المغرب")
        val isha = parseRow(prayersObj.optJSONObject("isha"), "isha", "Isha", "العشاء")

        return WidgetTimelineDay(
            gregorianDate = dayObj.optString("gregorianDate", LocalDate.now().toString()),
            gregorianDateFormatted = dayObj.optString("gregorianDateFormatted", ""),
            hijriFormatted = hijriObj?.optString("formatted", "") ?: "",
            prayers = listOf(fajr, dhuhr, asr, maghrib, isha),
            allTimetable = listOf(fajr, sunrise, dhuhr, asr, maghrib, isha)
        )
    }

    private fun parseRow(
        obj: JSONObject?,
        defaultKey: String,
        defaultName: String,
        defaultAr: String
    ): WidgetPrayerRow {
        if (obj == null) {
            return WidgetPrayerRow(defaultKey, defaultName, defaultAr, "", 0L, "--:--", false)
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
            timeIso = iso,
            epochMs = epochMs,
            formattedTime = obj.optString("formattedTime", "--:--"),
            isNext = obj.optBoolean("isNext", false)
        )
    }

    private fun placeholderState(nowMs: Long): QalbResolvedWidgetState {
        val sampleRows = listOf(
            WidgetPrayerRow("fajr", "Fajr", "الفجر", "", nowMs - 18_000_000L, "5:14 AM", false),
            WidgetPrayerRow("dhuhr", "Dhuhr", "الظهر", "", nowMs - 2_400_000L, "12:02 PM", false),
            WidgetPrayerRow("asr", "Asr", "العصر", "", nowMs + 5_100_000L, "3:36 PM", true),
            WidgetPrayerRow("maghrib", "Maghrib", "المغرب", "", nowMs + 10_800_000L, "5:15 PM", false),
            WidgetPrayerRow("isha", "Isha", "العشاء", "", nowMs + 15_600_000L, "6:35 PM", false)
        )
        val sunrise = WidgetPrayerRow("sunrise", "Sunrise", "الشروق", "", nowMs - 12_600_000L, "6:32 AM", false)
        return QalbResolvedWidgetState(
            locationName = "Open QALB to Sync",
            timezone = ZoneId.systemDefault().id,
            gregorianDateFormatted = "Tap to sync times",
            hijriDateFormatted = "QALB Companion",
            calculationBadge = "Sync required",
            obligatoryPrayers = sampleRows,
            allTimetable = listOf(sampleRows[0], sunrise, sampleRows[1], sampleRows[2], sampleRows[3], sampleRows[4]),
            nextPrayerKey = "asr",
            nextPrayerName = "Asr",
            nextPrayerArabic = "العصر",
            nextPrayerFormattedTime = "3:36 PM",
            nextPrayerEpochMs = nowMs + 5_100_000L,
            isTomorrow = false,
            isOfflineStaleFallback = false,
            hasSyncedPayload = false,
            homeDeepLink = "qalb://home",
            prayerTimesDeepLink = "qalb://prayer-times"
        )
    }
}
