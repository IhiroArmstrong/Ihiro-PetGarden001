// Focus Tiger™ is a product of Twinsology.
// Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
//
// T150 — user-configured macOS Focus Filter.
// Sends only the selected mode. Observes no windows, applications, or input.

import Foundation
import AppIntents
import AppKit

@available(macOS 13.0, *)
enum SamatiaFocusMode: String, AppEnum {
    case work
    case personal
    case dnd
    case off

    static var typeDisplayRepresentation: TypeDisplayRepresentation = "Samatia Focus Mode"
    static var caseDisplayRepresentations: [SamatiaFocusMode: DisplayRepresentation] = [
        .work: "Work",
        .personal: "Personal",
        .dnd: "Do Not Disturb",
        .off: "Off"
    ]

    var label: String {
        switch self {
        case .work: return "Work"
        case .personal: return "Personal"
        case .dnd: return "Do Not Disturb"
        case .off: return "Off"
        }
    }
}

@available(macOS 13.0, *)
private enum SamatiaFocusError: Error, CustomLocalizedStringResourceConvertible {
    case couldNotNotify

    var localizedStringResource: LocalizedStringResource {
        "Could not notify Samatia of the Focus change."
    }
}

@available(macOS 13.0, *)
struct SamatiaFocusFilterIntent: SetFocusFilterIntent {
    static var title: LocalizedStringResource = "Samatia Focus"
    static var description = IntentDescription("Choose how Samatia behaves while this Focus is on.")

    @Parameter(title: "Mode", default: .off)
    var mode: SamatiaFocusMode

    var displayRepresentation: DisplayRepresentation {
        DisplayRepresentation(title: "Samatia Focus", subtitle: "\(mode.label)")
    }

    init() {}

    func perform() async throws -> some IntentResult {
        // macOS restores the parameter's default (.off) when the configured Focus ends.
        let selected = mode

        var components = URLComponents()
        components.scheme = "samatia"
        components.host = "focus"
        components.queryItems = [URLQueryItem(name: "mode", value: selected.rawValue)]
        guard let url = components.url else { throw SamatiaFocusError.couldNotNotify }

        // Best-effort hint, separate from the widget snapshot. Contains only the mode.
        if let container = FileManager.default.containerURL(
            forSecurityApplicationGroupIdentifier: "group.com.twinsology.samatia"
        ) {
            let hint = container.appendingPathComponent("focus-mode.json", isDirectory: false)
            if let data = try? JSONSerialization.data(withJSONObject: ["mode": selected.rawValue]) {
                try? data.write(to: hint, options: .atomic)
            }
        }

        do {
            let configuration = NSWorkspace.OpenConfiguration()
            configuration.activates = false
            configuration.addsToRecentItems = false
            _ = try await NSWorkspace.shared.open(url, configuration: configuration)
        } catch {
            throw SamatiaFocusError.couldNotNotify
        }
        return .result()
    }
}
