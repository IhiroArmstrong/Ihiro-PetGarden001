// Focus Tiger™ is a product of Twinsology.
// Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
//
// T149 — native macOS Shortcuts. Each intent opens one validated Samatia practice link.

import Foundation
import AppIntents
import AppKit

@available(macOS 13.0, *)
enum SamatiaSitDuration: Int, AppEnum {
    case two = 2
    case three = 3
    case five = 5
    case ten = 10

    static var typeDisplayRepresentation: TypeDisplayRepresentation = "Duration"
    static var caseDisplayRepresentations: [SamatiaSitDuration: DisplayRepresentation] = [
        .two: "2 minutes",
        .three: "3 minutes",
        .five: "5 minutes",
        .ten: "10 minutes"
    ]
}

@available(macOS 13.0, *)
private enum SamatiaPracticeLinkError: Error, CustomLocalizedStringResourceConvertible {
    case invalidRitual
    case invalidLink
    case couldNotOpen

    var localizedStringResource: LocalizedStringResource {
        switch self {
        case .invalidRitual:
            return "Use the exact ritual ID: letters, numbers, underscores, or hyphens."
        case .invalidLink:
            return "Could not prepare this practice."
        case .couldNotOpen:
            return "Could not open Samatia. Make sure Samatia is installed."
        }
    }
}

@available(macOS 13.0, *)
private enum SamatiaPracticeLinks {
    static let defaultMinutes = 3
    static let defaultRitualID = "morning-arrival"

    private static let reservedRitualIDs: Set<String> = [
        "constructor", "prototype", "__proto__",
        "__definegetter__", "__definesetter__", "hasownproperty",
        "__lookupgetter__", "__lookupsetter__", "isprototypeof",
        "propertyisenumerable", "tostring", "valueof", "tolocalestring"
    ]

    static func isSafeRitualID(_ id: String) -> Bool {
        let bytes = Array(id.utf8)
        guard !bytes.isEmpty, bytes.count <= 128 else { return false }

        func isAlphanumeric(_ byte: UInt8) -> Bool {
            (byte >= 48 && byte <= 57) ||
            (byte >= 65 && byte <= 90) ||
            (byte >= 97 && byte <= 122)
        }

        guard isAlphanumeric(bytes[0]),
              bytes.allSatisfy({ isAlphanumeric($0) || $0 == 95 || $0 == 45 }) else {
            return false
        }
        return !reservedRitualIDs.contains(id.lowercased())
    }

    static func url(start: String, minutes: Int? = nil, ritualID: String? = nil) throws -> URL {
        guard ["sit", "breathing", "grounding", "ritual"].contains(start) else {
            throw SamatiaPracticeLinkError.invalidLink
        }
        var components = URLComponents()
        components.scheme = "samatia"
        components.host = "practice"
        var query = [URLQueryItem(name: "start", value: start)]

        if start == "sit" {
            let value = minutes ?? defaultMinutes
            guard [2, 3, 5, 10].contains(value) else {
                throw SamatiaPracticeLinkError.invalidLink
            }
            query.append(URLQueryItem(name: "minutes", value: String(value)))
        } else if minutes != nil {
            throw SamatiaPracticeLinkError.invalidLink
        }

        if start == "ritual" {
            let id = ritualID ?? defaultRitualID
            // Reject unsafe input instead of rewriting it into a different ritual's ID.
            guard isSafeRitualID(id) else { throw SamatiaPracticeLinkError.invalidRitual }
            query.append(URLQueryItem(name: "id", value: id))
        } else if ritualID != nil {
            throw SamatiaPracticeLinkError.invalidLink
        }

        components.queryItems = query
        guard let url = components.url else { throw SamatiaPracticeLinkError.invalidLink }
        return url
    }

    @MainActor
    static func open(_ url: URL) throws {
        guard NSWorkspace.shared.open(url) else {
            throw SamatiaPracticeLinkError.couldNotOpen
        }
    }
}

@available(macOS 13.0, *)
struct StartJustSitIntent: AppIntent {
    static var title: LocalizedStringResource = "Just Sit"
    static var description = IntentDescription("Open Samatia for a quiet moment of sitting.")
    static var openAppWhenRun: Bool = false

    @Parameter(title: "Duration", description: "Choose 2, 3, 5, or 10 minutes. Leave empty to sit for 3 minutes.")
    var duration: SamatiaSitDuration?

    static var parameterSummary: some ParameterSummary {
        Summary("Just Sit") {
            \.$duration
        }
    }

    init() {}

    func perform() async throws -> some IntentResult {
        let url = try SamatiaPracticeLinks.url(start: "sit", minutes: duration?.rawValue)
        try await SamatiaPracticeLinks.open(url)
        return .result()
    }
}

@available(macOS 13.0, *)
struct StartBreatheIntent: AppIntent {
    static var title: LocalizedStringResource = "Breathe"
    static var description = IntentDescription("Open Samatia and pause for a few gentle breaths.")

    init() {}

    func perform() async throws -> some IntentResult {
        let url = try SamatiaPracticeLinks.url(start: "breathing")
        try await SamatiaPracticeLinks.open(url)
        return .result()
    }
}

@available(macOS 13.0, *)
struct StartGroundIntent: AppIntent {
    static var title: LocalizedStringResource = "Ground"
    static var description = IntentDescription("Open Samatia and notice what is around you.")

    init() {}

    func perform() async throws -> some IntentResult {
        let url = try SamatiaPracticeLinks.url(start: "grounding")
        try await SamatiaPracticeLinks.open(url)
        return .result()
    }
}

@available(macOS 13.0, *)
struct StartPersonalRitualIntent: AppIntent {
    static var title: LocalizedStringResource = "Personal Ritual"
    static var description = IntentDescription("Open a personal routine saved in Samatia.")

    @Parameter(
        title: "Ritual ID",
        description: "The exact ID of a saved routine, or morning-arrival or evening-unwind. Leave empty to use morning-arrival."
    )
    var ritualID: String?

    static var parameterSummary: some ParameterSummary {
        Summary("Personal Ritual") {
            \.$ritualID
        }
    }

    init() {}

    func perform() async throws -> some IntentResult {
        let url = try SamatiaPracticeLinks.url(start: "ritual", ritualID: ritualID)
        try await SamatiaPracticeLinks.open(url)
        return .result()
    }
}

@available(macOS 13.0, *)
struct SamatiaAppShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: StartJustSitIntent(),
            phrases: ["Just sit with \(.applicationName)", "Start sitting in \(.applicationName)"],
            shortTitle: "Just Sit",
            systemImageName: "leaf"
        )
        AppShortcut(
            intent: StartBreatheIntent(),
            phrases: ["Breathe with \(.applicationName)"],
            shortTitle: "Breathe",
            systemImageName: "wind"
        )
        AppShortcut(
            intent: StartGroundIntent(),
            phrases: ["Ground yourself with \(.applicationName)"],
            shortTitle: "Ground",
            systemImageName: "sun.horizon"
        )
        AppShortcut(
            intent: StartPersonalRitualIntent(),
            phrases: ["Start a personal ritual in \(.applicationName)"],
            shortTitle: "Personal Ritual",
            systemImageName: "moon"
        )
    }
}
