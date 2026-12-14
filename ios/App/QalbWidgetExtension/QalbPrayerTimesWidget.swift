import SwiftUI
import WidgetKit

// MARK: - QALB Design Tokens

private struct QalbPalette {
  let surface: Color
  let card: Color
  let highlightCard: Color
  let primaryText: Color
  let secondaryText: Color
  let tealAccent: Color
  let blueAccent: Color
  let goldAccent: Color
  let borderSubtle: Color

  static func resolve(for colorScheme: ColorScheme) -> QalbPalette {
    if colorScheme == .dark {
      return QalbPalette(
        surface: Color(red: 0x07 / 255, green: 0x10 / 255, blue: 0x22 / 255),
        card: Color(red: 0x0D / 255, green: 0x1E / 255, blue: 0x3A / 255),
        highlightCard: Color(red: 0x0B / 255, green: 0x68 / 255, blue: 0x78 / 255).opacity(0.32),
        primaryText: Color(red: 0xF0 / 255, green: 0xF7 / 255, blue: 0xFF / 255),
        secondaryText: Color(red: 0x98 / 255, green: 0xB4 / 255, blue: 0xD4 / 255),
        tealAccent: Color(red: 0x2D / 255, green: 0xD4 / 255, blue: 0xBF / 255),
        blueAccent: Color(red: 0x5E / 255, green: 0xA9 / 255, blue: 0xFF / 255),
        goldAccent: Color(red: 0xF5 / 255, green: 0xC4 / 255, blue: 0x51 / 255),
        borderSubtle: Color.white.opacity(0.12)
      )
    }
    return QalbPalette(
      surface: Color(red: 0xFD / 255, green: 0xFB / 255, blue: 0xF7 / 255),
      card: Color(red: 0xF4 / 255, green: 0xEF / 255, blue: 0xE4 / 255),
      highlightCard: Color(red: 0x0D / 255, green: 0x94 / 255, blue: 0x88 / 255).opacity(0.12),
      primaryText: Color(red: 0x09 / 255, green: 0x2B / 255, blue: 0x67 / 255),
      secondaryText: Color(red: 0x4E / 255, green: 0x67 / 255, blue: 0x85 / 255),
      tealAccent: Color(red: 0x0B / 255, green: 0x68 / 255, blue: 0x78 / 255),
      blueAccent: Color(red: 0x09 / 255, green: 0x2B / 255, blue: 0x67 / 255),
      goldAccent: Color(red: 0xB7 / 255, green: 0x79 / 255, blue: 0x1F / 255),
      borderSubtle: Color(red: 0xD9 / 255, green: 0x9B / 255, blue: 0x2B / 255).opacity(0.24)
    )
  }
}

// MARK: - Small Widget View

private struct QalbSmallWidgetView: View {
  let entry: QalbPrayerWidgetEntry
  let palette: QalbPalette

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      HStack(spacing: 5) {
        Image(systemName: "moon.stars.fill")
          .font(.system(size: 11, weight: .semibold))
          .foregroundStyle(palette.goldAccent)
        Text("QALB")
          .font(.system(size: 11, weight: .bold, design: .serif))
          .tracking(0.8)
          .foregroundStyle(palette.primaryText)
        Spacer()
        Text("قلب")
          .font(.system(size: 12, weight: .bold))
          .foregroundStyle(palette.tealAccent)
      }

      Spacer(minLength: 2)

      VStack(alignment: .leading, spacing: 2) {
        Text(entry.isTomorrow ? "TOMORROW" : "NEXT PRAYER")
          .font(.system(size: 9, weight: .bold))
          .tracking(0.9)
          .foregroundStyle(palette.tealAccent)

        Text(entry.nextPrayerName)
          .font(.system(size: 20, weight: .bold, design: .rounded))
          .foregroundStyle(palette.primaryText)
          .lineLimit(1)
          .minimumScaleFactor(0.8)

        Text(entry.nextPrayerFormattedTime)
          .font(.system(size: 15, weight: .semibold, design: .monospaced))
          .foregroundStyle(palette.goldAccent)
      }

      Spacer(minLength: 2)

      HStack(spacing: 4) {
        Image(systemName: "timer")
          .font(.system(size: 10, weight: .semibold))
          .foregroundStyle(palette.tealAccent)
        Text(entry.nextPrayerDate, style: .timer)
          .font(.system(size: 12, weight: .semibold, design: .monospaced))
          .foregroundStyle(palette.primaryText)
          .monospacedDigit()
          .lineLimit(1)
      }
      .padding(.horizontal, 8)
      .padding(.vertical, 5)
      .frame(maxWidth: .infinity, alignment: .leading)
      .background(palette.card)
      .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
      .overlay(
        RoundedRectangle(cornerRadius: 10, style: .continuous)
          .strokeBorder(palette.borderSubtle, lineWidth: 0.75)
      )
    }
    .padding(14)
    .widgetURL(entry.prayerTimesDeepLink)
  }
}

// MARK: - Medium Widget View

private struct QalbMediumWidgetView: View {
  let entry: QalbPrayerWidgetEntry
  let palette: QalbPalette

  var body: some View {
    VStack(spacing: 10) {
      HStack(alignment: .center, spacing: 8) {
        Link(destination: entry.homeDeepLink) {
          HStack(spacing: 5) {
            Image(systemName: "moon.stars.fill")
              .font(.system(size: 12, weight: .semibold))
              .foregroundStyle(palette.goldAccent)
            Text("QALB")
              .font(.system(size: 12, weight: .bold, design: .serif))
              .tracking(0.8)
              .foregroundStyle(palette.primaryText)
            Text("· \(entry.locationName)")
              .font(.system(size: 11, weight: .medium))
              .foregroundStyle(palette.secondaryText)
              .lineLimit(1)
          }
        }

        Spacer(minLength: 4)

        Link(destination: entry.prayerTimesDeepLink) {
          HStack(spacing: 5) {
            Text(entry.nextPrayerName)
              .font(.system(size: 11, weight: .bold))
              .foregroundStyle(palette.tealAccent)
            Text("in")
              .font(.system(size: 10))
              .foregroundStyle(palette.secondaryText)
            Text(entry.nextPrayerDate, style: .timer)
              .font(.system(size: 11, weight: .bold, design: .monospaced))
              .foregroundStyle(palette.primaryText)
              .monospacedDigit()
          }
          .padding(.horizontal, 8)
          .padding(.vertical, 4)
          .background(palette.highlightCard)
          .clipShape(Capsule())
        }
      }

      Link(destination: entry.prayerTimesDeepLink) {
        HStack(spacing: 6) {
          ForEach(entry.prayers, id: \.key) { item in
            let active = item.key == entry.nextPrayerKey && !entry.isTomorrow
            VStack(spacing: 4) {
              Text(item.name.uppercased())
                .font(.system(size: 9, weight: .bold))
                .foregroundStyle(active ? palette.tealAccent : palette.secondaryText)
                .lineLimit(1)

              Text(item.formattedTime.replacingOccurrences(of: " ", with: "\n"))
                .font(.system(size: 11, weight: active ? .bold : .semibold, design: .monospaced))
                .multilineTextAlignment(.center)
                .foregroundStyle(active ? palette.primaryText : palette.primaryText.opacity(0.88))
                .lineLimit(2)
                .minimumScaleFactor(0.78)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .padding(.vertical, 6)
            .padding(.horizontal, 3)
            .background(active ? palette.highlightCard : palette.card)
            .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
            .overlay(
              RoundedRectangle(cornerRadius: 12, style: .continuous)
                .strokeBorder(
                  active ? palette.goldAccent.opacity(0.75) : palette.borderSubtle,
                  lineWidth: active ? 1.2 : 0.7
                )
            )
          }
        }
      }
    }
    .padding(14)
    .widgetURL(entry.prayerTimesDeepLink)
  }
}

// MARK: - Large Widget View

private struct QalbLargeWidgetView: View {
  let entry: QalbPrayerWidgetEntry
  let palette: QalbPalette

  var body: some View {
    VStack(alignment: .leading, spacing: 10) {
      // Top QALB Identity & Location + Hijri / Gregorian Header
      HStack(alignment: .top, spacing: 8) {
        Link(destination: entry.homeDeepLink) {
          VStack(alignment: .leading, spacing: 2) {
            HStack(spacing: 5) {
              Image(systemName: "moon.stars.fill")
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(palette.goldAccent)
              Text("QALB")
                .font(.system(size: 13, weight: .bold, design: .serif))
                .tracking(0.8)
                .foregroundStyle(palette.primaryText)
              Text("قلب")
                .font(.system(size: 13, weight: .bold))
                .foregroundStyle(palette.tealAccent)
            }
            Text(entry.locationName)
              .font(.system(size: 11, weight: .medium))
              .foregroundStyle(palette.secondaryText)
              .lineLimit(1)
          }
        }

        Spacer(minLength: 4)

        VStack(alignment: .trailing, spacing: 2) {
          Text(entry.hijriDateFormatted)
            .font(.system(size: 11, weight: .bold))
            .foregroundStyle(palette.goldAccent)
            .lineLimit(1)
          Text(entry.gregorianDateFormatted)
            .font(.system(size: 10, weight: .medium))
            .foregroundStyle(palette.secondaryText)
            .lineLimit(1)
        }
      }

      // Highlighted Next Prayer Banner
      Link(destination: entry.prayerTimesDeepLink) {
        HStack(alignment: .center) {
          VStack(alignment: .leading, spacing: 2) {
            Text(entry.isTomorrow ? "NEXT PRAYER (TOMORROW)" : "UPCOMING PRAYER")
              .font(.system(size: 9, weight: .bold))
              .tracking(0.8)
              .foregroundStyle(palette.tealAccent)
            HStack(alignment: .firstTextBaseline, spacing: 6) {
              Text(entry.nextPrayerName)
                .font(.system(size: 19, weight: .bold, design: .rounded))
                .foregroundStyle(palette.primaryText)
              Text(entry.nextPrayerFormattedTime)
                .font(.system(size: 14, weight: .semibold, design: .monospaced))
                .foregroundStyle(palette.goldAccent)
            }
          }

          Spacer()

          VStack(alignment: .trailing, spacing: 2) {
            Text("REMAINING")
              .font(.system(size: 8, weight: .bold))
              .tracking(0.6)
              .foregroundStyle(palette.secondaryText)
            Text(entry.nextPrayerDate, style: .timer)
              .font(.system(size: 14, weight: .bold, design: .monospaced))
              .foregroundStyle(palette.primaryText)
              .monospacedDigit()
          }
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 9)
        .background(palette.highlightCard)
        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
        .overlay(
          RoundedRectangle(cornerRadius: 14, style: .continuous)
            .strokeBorder(palette.goldAccent.opacity(0.55), lineWidth: 1)
        )
      }

      // Full Daily Timetable (Fajr, Sunrise, Dhuhr, Asr, Maghrib, Isha)
      Link(destination: entry.prayerTimesDeepLink) {
        VStack(spacing: 5) {
          ForEach(entry.allTimetable, id: \.key) { row in
            let isNext = row.key == entry.nextPrayerKey && !entry.isTomorrow
            HStack {
              HStack(spacing: 6) {
                Circle()
                  .fill(isNext ? palette.goldAccent : palette.tealAccent.opacity(row.key == "sunrise" ? 0.35 : 0.7))
                  .frame(width: 6, height: 6)
                Text(row.name)
                  .font(.system(size: 13, weight: isNext ? .bold : .medium))
                  .foregroundStyle(isNext ? palette.primaryText : palette.primaryText.opacity(0.9))
              }
              Spacer()
              Text(row.nameArabic)
                .font(.system(size: 12, weight: .medium))
                .foregroundStyle(palette.secondaryText)
              Spacer().frame(width: 10)
              Text(row.formattedTime)
                .font(.system(size: 13, weight: isNext ? .bold : .semibold, design: .monospaced))
                .foregroundStyle(isNext ? palette.tealAccent : palette.primaryText)
            }
            .padding(.horizontal, 10)
            .padding(.vertical, 5)
            .background(isNext ? palette.highlightCard : palette.card.opacity(0.65))
            .clipShape(RoundedRectangle(cornerRadius: 9, style: .continuous))
          }
        }
      }

      HStack {
        Text(entry.calculationBadge)
          .font(.system(size: 9, weight: .medium))
          .foregroundStyle(palette.secondaryText)
        Spacer()
        if entry.isStaleOfflineFallback {
          Text("Offline Schedule")
            .font(.system(size: 9, weight: .semibold))
            .foregroundStyle(palette.goldAccent)
        }
      }
    }
    .padding(14)
    .widgetURL(entry.prayerTimesDeepLink)
  }
}

// MARK: - Root Entry View & Widget Bundle

struct QalbPrayerTimesWidgetEntryView: View {
  @Environment(\.widgetFamily) private var family
  @Environment(\.colorScheme) private var colorScheme
  let entry: QalbPrayerWidgetEntry

  var body: some View {
    let palette = QalbPalette.resolve(for: colorScheme)

    Group {
      switch family {
      case .systemSmall:
        QalbSmallWidgetView(entry: entry, palette: palette)
      case .systemMedium:
        QalbMediumWidgetView(entry: entry, palette: palette)
      case .systemLarge:
        QalbLargeWidgetView(entry: entry, palette: palette)
      default:
        QalbMediumWidgetView(entry: entry, palette: palette)
      }
    }
    .qalbWidgetContainerBackground(palette.surface)
  }
}

private extension View {
  @ViewBuilder
  func qalbWidgetContainerBackground(_ color: Color) -> some View {
    if #available(iOSApplicationExtension 17.0, *) {
      self.containerBackground(for: .widget) {
        color
      }
    } else {
      self.background(color)
    }
  }
}

struct QalbPrayerTimesWidget: Widget {
  let kind: String = QalbSharedConfig.widgetKind

  var body: some WidgetConfiguration {
    StaticConfiguration(
      kind: kind,
      provider: QalbPrayerTimelineProvider()
    ) { entry in
      QalbPrayerTimesWidgetEntryView(entry: entry)
    }
    .configurationDisplayName("QALB Prayer Times")
    .description("View your next prayer countdown and daily Salah timetable at a glance.")
    .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    .contentMarginsDisabledIfAvailable()
  }
}

private extension WidgetConfiguration {
  func contentMarginsDisabledIfAvailable() -> some WidgetConfiguration {
    if #available(iOSApplicationExtension 17.0, *) {
      return self.contentMarginsDisabled()
    }
    return self
  }
}

@main
struct QalbWidgetExtensionBundle: WidgetBundle {
  var body: some Widget {
    QalbPrayerTimesWidget()
  }
}
