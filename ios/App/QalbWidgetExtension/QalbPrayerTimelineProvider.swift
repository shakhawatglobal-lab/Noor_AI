import Foundation
import WidgetKit

struct QalbPrayerTimelineProvider: TimelineProvider {
  func placeholder(in context: Context) -> QalbPrayerWidgetEntry {
    return .previewPlaceholder
  }

  func getSnapshot(
    in context: Context,
    completion: @escaping (QalbPrayerWidgetEntry) -> Void
  ) {
    if let payload = QalbSharedStore.loadPayload() {
      let entry = resolveEntry(for: payload, at: Date())
      completion(entry)
    } else {
      completion(.previewPlaceholder)
    }
  }

  func getTimeline(
    in context: Context,
    completion: @escaping (Timeline<QalbPrayerWidgetEntry>) -> Void
  ) {
    let now = Date()
    guard let payload = QalbSharedStore.loadPayload() else {
      let refreshAt = Calendar.current.date(byAdding: .minute, value: 30, to: now) ?? now.addingTimeInterval(1800)
      completion(Timeline(entries: [.previewPlaceholder], policy: .after(refreshAt)))
      return
    }

    var transitionDates: [Date] = [now]
    let tz = TimeZone(identifier: payload.timezone) ?? TimeZone.current
    var cal = Calendar(identifier: .gregorian)
    cal.timeZone = tz

    let horizonEnd = now.addingTimeInterval(48 * 3600)
    let days = payload.timelineDays.isEmpty
      ? [
          WidgetTimelineDayModel(
            gregorianDate: payload.gregorianDate,
            gregorianDateFormatted: payload.gregorianDateFormatted,
            hijriDate: payload.hijriDate,
            prayers: payload.prayers
          )
        ]
      : payload.timelineDays

    for day in days {
      for prayer in day.prayers.obligatoryOrdered {
        let prayerDate = prayer.date
        if prayerDate > now && prayerDate <= horizonEnd {
          transitionDates.append(prayerDate)
        }
      }
      if let midnightDate = parseDayStart(day.gregorianDate, in: tz),
         midnightDate > now && midnightDate <= horizonEnd {
        transitionDates.append(midnightDate)
      }
    }

    // Deduplicate sorted boundary instants (1-second separation) so WidgetKit updates cleanly at transitions & midnight
    let sortedUnique = deduplicateSortedDates(transitionDates)
    let entries = sortedUnique.map { resolveEntry(for: payload, at: $0) }

    let nextReloadDate: Date
    if let lastTransition = sortedUnique.last, lastTransition > now {
      nextReloadDate = lastTransition.addingTimeInterval(30)
    } else {
      nextReloadDate = now.addingTimeInterval(6 * 3600)
    }

    completion(Timeline(entries: entries, policy: .after(nextReloadDate)))
  }

  private func resolveEntry(
    for payload: QalbPrayerWidgetPayloadModel,
    at instant: Date
  ) -> QalbPrayerWidgetEntry {
    let tz = TimeZone(identifier: payload.timezone) ?? TimeZone.current
    let dateKey = formatIsoDate(instant, in: tz)

    let days = payload.timelineDays.isEmpty
      ? [
          WidgetTimelineDayModel(
            gregorianDate: payload.gregorianDate,
            gregorianDateFormatted: payload.gregorianDateFormatted,
            hijriDate: payload.hijriDate,
            prayers: payload.prayers
          )
        ]
      : payload.timelineDays

    var dayIndex = days.firstIndex(where: { $0.gregorianDate == dateKey })
    var isStale = false
    if dayIndex == nil {
      if let forward = days.firstIndex(where: { $0.gregorianDate >= dateKey }) {
        dayIndex = forward
      } else {
        dayIndex = max(0, days.count - 1)
        isStale = true
      }
    }

    let activeIndex = dayIndex ?? 0
    let activeDay = days[activeIndex]
    let obligatory = activeDay.prayers.obligatoryOrdered

    var nextEntry: WidgetPrayerEntryModel?
    var isTomorrow = false

    if let match = obligatory.first(where: { $0.date > instant }) {
      nextEntry = match
    } else if activeIndex + 1 < days.count {
      nextEntry = days[activeIndex + 1].prayers.fajr
      isTomorrow = true
    } else {
      isStale = true
      let baseFajr = activeDay.prayers.fajr
      let shiftedDate = baseFajr.date.addingTimeInterval(86_400)
      nextEntry = WidgetPrayerEntryModel(
        key: baseFajr.key,
        name: baseFajr.name,
        nameArabic: baseFajr.nameArabic,
        nameBengali: baseFajr.nameBengali,
        timeIso: baseFajr.timeIso,
        epochMs: shiftedDate.timeIntervalSince1970 * 1000.0,
        formattedTime: baseFajr.formattedTime,
        isNext: true
      )
      isTomorrow = true
    }

    let resolvedNext = nextEntry ?? activeDay.prayers.fajr
    let highlightKey = isTomorrow ? "" : resolvedNext.key

    let updatedPrayers = obligatory.map { item in
      WidgetPrayerEntryModel(
        key: item.key,
        name: item.name,
        nameArabic: item.nameArabic,
        nameBengali: item.nameBengali,
        timeIso: item.timeIso,
        epochMs: item.epochMs,
        formattedTime: item.formattedTime,
        isNext: item.key == highlightKey
      )
    }

    let updatedAll = activeDay.prayers.allOrdered.map { item in
      WidgetPrayerEntryModel(
        key: item.key,
        name: item.name,
        nameArabic: item.nameArabic,
        nameBengali: item.nameBengali,
        timeIso: item.timeIso,
        epochMs: item.epochMs,
        formattedTime: item.formattedTime,
        isNext: item.key == highlightKey
      )
    }

    return QalbPrayerWidgetEntry(
      date: instant,
      locationName: payload.locationName,
      timezoneIdentifier: payload.timezone,
      gregorianDateFormatted: activeDay.gregorianDateFormatted,
      hijriDateFormatted: activeDay.hijriDate.formatted,
      calculationBadge: "\(payload.calculationMethodShortLabel) · \(payload.madhab)",
      prayers: updatedPrayers,
      allTimetable: updatedAll,
      nextPrayerKey: resolvedNext.key,
      nextPrayerName: resolvedNext.name,
      nextPrayerNameArabic: resolvedNext.nameArabic,
      nextPrayerFormattedTime: resolvedNext.formattedTime,
      nextPrayerDate: resolvedNext.date,
      isTomorrow: isTomorrow,
      isPlaceholderFallback: false,
      isStaleOfflineFallback: isStale,
      homeDeepLink: URL(string: payload.deepLinks.home) ?? URL(string: "qalb://home")!,
      prayerTimesDeepLink: URL(string: payload.deepLinks.prayerTimes) ?? URL(string: "qalb://prayer-times")!
    )
  }

  private func formatIsoDate(_ date: Date, in timeZone: TimeZone) -> String {
    let formatter = DateFormatter()
    formatter.calendar = Calendar(identifier: .gregorian)
    formatter.locale = Locale(identifier: "en_US_POSIX")
    formatter.timeZone = timeZone
    formatter.dateFormat = "yyyy-MM-dd"
    return formatter.string(from: date)
  }

  private func parseDayStart(_ isoDate: String, in timeZone: TimeZone) -> Date? {
    let formatter = DateFormatter()
    formatter.calendar = Calendar(identifier: .gregorian)
    formatter.locale = Locale(identifier: "en_US_POSIX")
    formatter.timeZone = timeZone
    formatter.dateFormat = "yyyy-MM-dd"
    return formatter.date(from: isoDate)
  }

  private func deduplicateSortedDates(_ raw: [Date]) -> [Date] {
    let sorted = raw.sorted()
    var result: [Date] = []
    for item in sorted {
      if let prev = result.last, abs(item.timeIntervalSince(prev)) < 1.0 {
        continue
      }
      result.append(item)
    }
    return result
  }
}
