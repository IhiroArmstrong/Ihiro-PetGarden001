// Focus Tiger™ is a product of Twinsology.
// Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
//
// T151 — macOS desktop widget. Reads only the local four-field App Group snapshot.

import Foundation
import SwiftUI
import WidgetKit

@available(macOS 13.0, *)
struct SamatiaWidgetSnapshot: Codable, Equatable {
    let lastPracticeTitle: String?
    let lastPracticeAt: String?
    let quote: String?
    let dayPhase: String?

    private enum CodingKeys: String, CodingKey, CaseIterable {
        case lastPracticeTitle
        case lastPracticeAt
        case quote
        case dayPhase
    }

    private struct AnyKey: CodingKey {
        let stringValue: String
        let intValue: Int? = nil

        init?(stringValue: String) { self.stringValue = stringValue }
        init?(intValue: Int) { return nil }
    }

    init(lastPracticeTitle: String?, lastPracticeAt: String?, quote: String?, dayPhase: String?) {
        self.lastPracticeTitle = lastPracticeTitle
        self.lastPracticeAt = lastPracticeAt
        self.quote = quote
        self.dayPhase = dayPhase
    }

    init(from decoder: Decoder) throws {
        let raw = try decoder.container(keyedBy: AnyKey.self)
        let allowed = Set(CodingKeys.allCases.map { $0.rawValue })
        for key in raw.allKeys where !allowed.contains(key.stringValue) {
            throw DecodingError.dataCorruptedError(
                forKey: key,
                in: raw,
                debugDescription: "Unexpected snapshot field."
            )
        }
        let container = try decoder.container(keyedBy: CodingKeys.self)
        lastPracticeTitle = try container.decodeIfPresent(String.self, forKey: .lastPracticeTitle)
        lastPracticeAt = try container.decodeIfPresent(String.self, forKey: .lastPracticeAt)
        quote = try container.decodeIfPresent(String.self, forKey: .quote)
        dayPhase = try container.decodeIfPresent(String.self, forKey: .dayPhase)
    }
}

@available(macOS 13.0, *)
private enum SamatiaWidgetStore {
    static let appGroup = "group.com.twinsology.samatia"
    static let fileName = "widget-snapshot.json"
    static let maxBytes = 64 * 1024

    static func load() -> SamatiaWidgetSnapshot? {
        guard let container = FileManager.default.containerURL(
            forSecurityApplicationGroupIdentifier: appGroup
        ) else { return nil }

        let file = container.appendingPathComponent(fileName, isDirectory: false)
        guard let attrs = try? FileManager.default.attributesOfItem(atPath: file.path),
              let type = attrs[.type] as? FileAttributeType,
              type == .typeRegular,
              let size = attrs[.size] as? NSNumber,
              size.intValue > 0,
              size.intValue <= maxBytes,
              let handle = try? FileHandle(forReadingFrom: file) else { return nil }
        defer { try? handle.close() }

        guard let data = try? handle.read(upToCount: maxBytes + 1),
              data.count <= maxBytes else { return nil }
        return try? JSONDecoder().decode(SamatiaWidgetSnapshot.self, from: data)
    }

    static func clean(_ value: String?, limit: Int) -> String? {
        guard let value = value else { return nil }
        let filtered = String(String.UnicodeScalarView(value.unicodeScalars.filter { scalar in
            if CharacterSet.whitespacesAndNewlines.contains(scalar) { return true }
            if CharacterSet.controlCharacters.contains(scalar) { return false }
            switch scalar.value {
            case 0x061C, 0x200E, 0x200F, 0x202A...0x202E, 0x2066...0x2069:
                return false
            default:
                return true
            }
        }))
        let text = filtered.split(whereSeparator: { $0.isWhitespace }).joined(separator: " ")
        guard !text.isEmpty else { return nil }
        guard text.count > limit else { return text }
        return String(text.prefix(limit - 1)) + "…"
    }

    static func date(_ value: String?) -> Date? {
        guard let value = value else { return nil }
        let fractional = ISO8601DateFormatter()
        fractional.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let date = fractional.date(from: value) { return date }
        let standard = ISO8601DateFormatter()
        standard.formatOptions = [.withInternetDateTime]
        return standard.date(from: value)
    }

    static let phaseHours = [5, 12, 17, 21]

    static func phase(at date: Date) -> String {
        let hour = Calendar.current.component(.hour, from: date)
        switch hour {
        case 5..<12: return "morning"
        case 12..<17: return "afternoon"
        case 17..<21: return "evening"
        default: return "night"
        }
    }

    static func phaseLabel(_ phase: String?, at date: Date) -> String {
        let valid = ["morning", "afternoon", "evening", "night"]
        let resolved: String
        if let phase = phase, valid.contains(phase) {
            resolved = phase
        } else {
            resolved = self.phase(at: date)
        }
        switch resolved {
        case "morning": return "Morning"
        case "afternoon": return "Afternoon"
        case "evening": return "Evening"
        default: return "Night"
        }
    }
}

@available(macOS 13.0, *)
private struct SamatiaQuietEntry: TimelineEntry {
    let date: Date
    let snapshot: SamatiaWidgetSnapshot?
    let phase: String?

    init(date: Date, snapshot: SamatiaWidgetSnapshot?, phase: String? = nil) {
        self.date = date
        self.snapshot = snapshot
        self.phase = phase ?? snapshot?.dayPhase
    }
}

@available(macOS 13.0, *)
private struct SamatiaQuietProvider: TimelineProvider {
    func placeholder(in context: Context) -> SamatiaQuietEntry {
        SamatiaQuietEntry(date: Date(), snapshot: nil)
    }

    func getSnapshot(in context: Context, completion: @escaping (SamatiaQuietEntry) -> Void) {
        let snapshot = context.isPreview ? nil : SamatiaWidgetStore.load()
        completion(SamatiaQuietEntry(date: Date(), snapshot: snapshot))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<SamatiaQuietEntry>) -> Void) {
        let now = Date()
        let snapshot = SamatiaWidgetStore.load()
        var entries = [SamatiaQuietEntry(date: now, snapshot: snapshot)]

        // Advance the displayed part of the day locally, without changing the saved file.
        let calendar = Calendar.current
        var transitions: [Date] = []
        for dayOffset in 0...1 {
            guard let day = calendar.date(byAdding: .day, value: dayOffset, to: now) else { continue }
            for hour in SamatiaWidgetStore.phaseHours {
                if let transition = calendar.date(bySettingHour: hour, minute: 0, second: 0, of: day),
                   transition > now {
                    transitions.append(transition)
                }
            }
        }
        for transition in transitions.sorted().prefix(4) {
            entries.append(SamatiaQuietEntry(
                date: transition,
                snapshot: snapshot,
                phase: SamatiaWidgetStore.phase(at: transition)
            ))
        }

        let hourly = now.addingTimeInterval(60 * 60)
        let next = min(hourly, transitions.min() ?? hourly)
        completion(Timeline(entries: entries, policy: .after(next)))
    }
}

@available(macOS 13.0, *)
private enum SamatiaWidgetPalette {
    static func color(_ rgb: UInt32) -> Color {
        Color(
            .sRGB,
            red: Double((rgb >> 16) & 0xFF) / 255.0,
            green: Double((rgb >> 8) & 0xFF) / 255.0,
            blue: Double(rgb & 0xFF) / 255.0,
            opacity: 1.0
        )
    }

    static let cream = color(0xFAF5EC)
    static let paper = color(0xF5EDE0)
    static let ink = color(0x3A2F26)
    static let muted = color(0x6E5A47)
    static let ochre = color(0xA5822E)

    static var background: LinearGradient {
        LinearGradient(colors: [cream, paper], startPoint: .topLeading, endPoint: .bottomTrailing)
    }
}

@available(macOS 13.0, *)
private struct SamatiaWidgetBackground: ViewModifier {
    func body(content: Content) -> some View {
        if #available(macOS 14.0, *) {
            content.containerBackground(for: .widget) {
                SamatiaWidgetPalette.background
            }
        } else {
            ZStack {
                SamatiaWidgetPalette.background
                content.padding(16)
            }
        }
    }
}

@available(macOS 13.0, *)
private struct SamatiaQuietWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: SamatiaQuietEntry

    private var title: String? {
        SamatiaWidgetStore.clean(entry.snapshot?.lastPracticeTitle, limit: 60)
    }
    private var quote: String? {
        SamatiaWidgetStore.clean(entry.snapshot?.quote, limit: 140)
    }
    private var lastDate: Date? {
        SamatiaWidgetStore.date(entry.snapshot?.lastPracticeAt)
    }

    var body: some View {
        Group {
            if family == .systemMedium {
                HStack(alignment: .top, spacing: 16) {
                    VStack(alignment: .leading, spacing: 8) {
                        headerView
                        Spacer(minLength: 0)
                        if hasPractice {
                            practiceView
                        } else if quote == nil {
                            quietLink
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)

                    Rectangle()
                        .fill(SamatiaWidgetPalette.ochre.opacity(0.28))
                        .frame(width: 1)
                        .accessibilityHidden(true)

                    VStack(alignment: .leading) {
                        Spacer(minLength: 0)
                        quoteView(lines: 5)
                        Spacer(minLength: 0)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
            } else {
                VStack(alignment: .leading, spacing: 8) {
                    headerView
                    Spacer(minLength: 0)
                    quoteView(lines: 3)
                    if hasPractice {
                        Spacer(minLength: 0)
                        practiceView
                    }
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .modifier(SamatiaWidgetBackground())
        .widgetURL(URL(string: "samatia://practice?start=sit&minutes=3"))
    }

    private var hasPractice: Bool {
        title != nil || lastDate != nil
    }

    private var headerView: some View {
        HStack(spacing: 6) {
            Circle()
                .fill(SamatiaWidgetPalette.ochre)
                .frame(width: 6, height: 6)
                .accessibilityHidden(true)
            Text(verbatim: SamatiaWidgetStore.phaseLabel(entry.phase, at: entry.date))
                .font(.system(.caption, design: .rounded).weight(.medium))
                .foregroundColor(SamatiaWidgetPalette.muted)
                .lineLimit(1)
        }
    }

    private func quoteView(lines: Int) -> some View {
        Text(verbatim: quote ?? "Take a quiet breath.")
            .font(.system(.body, design: .serif))
            .foregroundColor(SamatiaWidgetPalette.ink)
            .lineLimit(lines)
            .minimumScaleFactor(0.85)
            .fixedSize(horizontal: false, vertical: true)
    }

    private var practiceView: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(verbatim: title ?? "A quiet moment")
                .font(.system(.caption, design: .default).weight(.medium))
                .foregroundColor(SamatiaWidgetPalette.ink)
                .lineLimit(family == .systemMedium ? 2 : 1)
            if let date = lastDate {
                Text(date, format: .dateTime.month(.abbreviated).day().hour().minute())
                    .font(.caption2)
                    .foregroundColor(SamatiaWidgetPalette.muted)
                    .lineLimit(1)
            }
        }
        .accessibilityElement(children: .combine)
        .privacySensitive()
    }

    private var quietLink: some View {
        Text("A moment for yourself")
            .font(.system(.caption, design: .default))
            .foregroundColor(SamatiaWidgetPalette.muted)
            .lineLimit(2)
    }
}

@available(macOS 13.0, *)
struct SamatiaQuietWidget: Widget {
    let kind = "SamatiaQuietWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: SamatiaQuietProvider()) { entry in
            SamatiaQuietWidgetView(entry: entry)
        }
        .configurationDisplayName("Samatia Quiet Moments")
        .description("A quiet reminder of your last practice.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

@available(macOS 13.0, *)
@main
struct SamatiaQuietWidgetBundle: WidgetBundle {
    var body: some Widget {
        SamatiaQuietWidget()
    }
}
