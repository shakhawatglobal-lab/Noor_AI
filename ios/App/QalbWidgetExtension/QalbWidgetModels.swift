import Foundation
import WidgetKit

enum QalbSharedConfig {
  static let appGroupId = "group.com.qalb.companion.shared"
  static let storageKey = "qalb_prayer_widget_payload_v1"
  static let fallbackFileName = "prayer-widget.json"
  static let widgetKind = "QalbPrayerTimesWidget"
}

struct WidgetPrayerEntryModel: Codable {
  let key: String
  let name: String
  let nameArabic: String
  let nameBengali: String
  let timeIso: String
  let epochMs: Double
  let formattedTime: String
  let isNext: Bool

  var date: Date {
    if epochMs > 0 {
      return Date(timeIntervalSince1970: epochMs / 1000.0)
    }
    return QalbIsoParser.parse(timeIso) ?? Date()
  }
}

struct WidgetHijriDateModel: Codable {
  let day: Int
  let month: Int
  let year: Int
  let monthName: String
  let monthNameArabic: String
  let monthNameBengali: String
  let formatted: String
  let formattedArabic: String
  let formattedBengali: String
}

struct WidgetNextPrayerModel: Codable {
  let key: String
  let name: String
  let nameArabic: String
  let nameBengali: String
  let timeIso: String
  let epochMs: Double
  let formattedTime: String
  let isTomorrow: Bool
}

struct WidgetPrayerMapModel: Codable {
  let fajr: WidgetPrayerEntryModel
  let sunrise: WidgetPrayerEntryModel
  let dhuhr: WidgetPrayerEntryModel
  let asr: WidgetPrayerEntryModel
  let maghrib: WidgetPrayerEntryModel
  let isha: WidgetPrayerEntryModel

  var obligatoryOrdered: [WidgetPrayerEntryModel] {
    [fajr, dhuhr, asr, maghrib, isha]
  }

  var allOrdered: [WidgetPrayerEntryModel] {
    [fajr, sunrise, dhuhr, asr, maghrib, isha]
  }
}

struct WidgetTimelineDayModel: Codable {
  let gregorianDate: String
  let gregorianDateFormatted: String
  let hijriDate: WidgetHijriDateModel
  let prayers: WidgetPrayerMapModel
}

struct WidgetDeepLinksModel: Codable {
  let home: String
  let prayerTimes: String
  let webHome: String
  let webPrayerTimes: String
}

struct QalbPrayerWidgetPayloadModel: Codable {
  let schemaVersion: Int
  let locationName: String
  let city: String
  let country: String
  let latitude: Double
  let longitude: Double
  let timezone: String
  let gregorianDate: String
  let gregorianDateFormatted: String
  let hijriDate: WidgetHijriDateModel
  let prayers: WidgetPrayerMapModel
  let nextPrayer: WidgetNextPrayerModel
  let currentPrayerStatus: String
  let calculationMethod: String
  let calculationMethodLabel: String
  let calculationMethodShortLabel: String
  let madhab: String
  let hijriAdjustment: Int
  let language: String
  let theme: String
  let lastUpdatedAt: String
  let deepLinks: WidgetDeepLinksModel
  let timelineDays: [WidgetTimelineDayModel]
}

enum QalbIsoParser {
  private static let internetFormatter: ISO8601DateFormatter = {
    let f = ISO8601DateFormatter()
    f.formatOptions = [.withInternetDateTime]
    return f
  }()

  private static let fractionalFormatter: ISO8601DateFormatter = {
    let f = ISO8601DateFormatter()
    f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    return f
  }()

  static func parse(_ raw: String) -> Date? {
    return internetFormatter.date(from: raw) ?? fractionalFormatter.date(from: raw)
  }
}

enum QalbSharedStore {
  static func loadPayload() -> QalbPrayerWidgetPayloadModel? {
    if let defaults = UserDefaults(suiteName: QalbSharedConfig.appGroupId),
       let json = defaults.string(forKey: QalbSharedConfig.storageKey),
       let data = json.data(using: .utf8),
       let decoded = try? JSONDecoder().decode(QalbPrayerWidgetPayloadModel.self, from: data) {
      return decoded
    }

    if let containerUrl = FileManager.default.containerURL(
      forSecurityApplicationGroupIdentifier: QalbSharedConfig.appGroupId
    ) {
      let fileUrl = containerUrl.appendingPathComponent(QalbSharedConfig.fallbackFileName)
      if let data = try? Data(contentsOf: fileUrl),
         let decoded = try? JSONDecoder().decode(QalbPrayerWidgetPayloadModel.self, from: data) {
        return decoded
      }
    }

    return nil
  }
}

struct QalbPrayerWidgetEntry: TimelineEntry {
  let date: Date
  let locationName: String
  let timezoneIdentifier: String
  let gregorianDateFormatted: String
  let hijriDateFormatted: String
  let calculationBadge: String
  let prayers: [WidgetPrayerEntryModel]
  let allTimetable: [WidgetPrayerEntryModel]
  let nextPrayerKey: String
  let nextPrayerName: String
  let nextPrayerNameArabic: String
  let nextPrayerFormattedTime: String
  let nextPrayerDate: Date
  let isTomorrow: Bool
  let isPlaceholderFallback: Bool
  let isStaleOfflineFallback: Bool
  let homeDeepLink: URL
  let prayerTimesDeepLink: URL

  static var previewPlaceholder: QalbPrayerWidgetEntry {
    let base = Date()
    func entry(_ key: String, _ name: String, _ ar: String, _ offsetMin: Double, _ fmt: String, _ isNext: Bool) -> WidgetPrayerEntryModel {
      let d = base.addingTimeInterval(offsetMin * 60)
      return WidgetPrayerEntryModel(
        key: key,
        name: name,
        nameArabic: ar,
        nameBengali: name,
        timeIso: ISO8601DateFormatter().string(from: d),
        epochMs: d.timeIntervalSince1970 * 1000.0,
        formattedTime: fmt,
        isNext: isNext
      )
    }

    let fajr = entry("fajr", "Fajr", "الفجر", -300, "5:14 AM", false)
    let sunrise = entry("sunrise", "Sunrise", "الشروق", -210, "6:32 AM", false)
    let dhuhr = entry("dhuhr", "Dhuhr", "الظهر", -40, "12:02 PM", false)
    let asr = entry("asr", "Asr", "العصر", 85, "3:36 PM", true)
    let maghrib = entry("maghrib", "Maghrib", "المغرب", 180, "5:15 PM", false)
    let isha = entry("isha", "Isha", "العشاء", 260, "6:35 PM", false)

    return QalbPrayerWidgetEntry(
      date: base,
      locationName: "Dhaka, Bangladesh",
      timezoneIdentifier: "Asia/Dhaka",
      gregorianDateFormatted: "Sunday, Dec 13",
      hijriDateFormatted: "3 Rajab 1448 AH",
      calculationBadge: "Karachi · Hanafi",
      prayers: [fajr, dhuhr, asr, maghrib, isha],
      allTimetable: [fajr, sunrise, dhuhr, asr, maghrib, isha],
      nextPrayerKey: "asr",
      nextPrayerName: "Asr",
      nextPrayerNameArabic: "العصر",
      nextPrayerFormattedTime: "3:36 PM",
      nextPrayerDate: asr.date,
      isTomorrow: false,
      isPlaceholderFallback: true,
      isStaleOfflineFallback: false,
      homeDeepLink: URL(string: "qalb://home")!,
      prayerTimesDeepLink: URL(string: "qalb://prayer-times")!
    )
  }
}
