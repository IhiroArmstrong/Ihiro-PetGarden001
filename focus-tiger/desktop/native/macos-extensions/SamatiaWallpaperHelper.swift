// Focus Tiger™ is a product of Twinsology.
// Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
//
// T153 — macOS desktop wallpaper helper.
// Compile:
//   xcrun swiftc -O -parse-as-library -target arm64-apple-macos13.0 \
//     -framework AppKit SamatiaWallpaperHelper.swift -o samatia-wallpaper-helper
//
// Usage: samatia-wallpaper-helper [--screen main|all] [--] <absolute-path|file-url>

import Foundation
import AppKit

private enum WallpaperError: Error {
    case usage(String)
    case unsafePath(String)
    case invalidImage(String)
    case applyFailed(String)

    var code: Int32 {
        switch self {
        case .usage: return 2
        case .unsafePath: return 3
        case .invalidImage: return 4
        case .applyFailed: return 5
        }
    }

    var message: String {
        switch self {
        case .usage(let text), .unsafePath(let text), .invalidImage(let text), .applyFailed(let text):
            return text
        }
    }
}

private enum ScreenSelection: String {
    case main
    case all
}

@main
enum SamatiaWallpaperHelper {
    private static let maxBytes = 16 * 1024 * 1024
    private static let pngSignature: [UInt8] = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]
    private static let usageText = "Usage: samatia-wallpaper-helper [--screen main|all] [--] <absolute-path|file-url>"

    @MainActor
    static func main() {
        do {
            let args = Array(CommandLine.arguments.dropFirst())
            if args == ["--help"] || args == ["-h"] {
                print(usageText)
                exit(0)
            }
            let (input, selection) = try parseArguments(args)
            let url = try validatedImage(input)

            let screens: [NSScreen]
            switch selection {
            case .main:
                // The first screen is the primary display, even for a CLI with no key window.
                screens = Array(NSScreen.screens.prefix(1))
            case .all:
                screens = NSScreen.screens
            }
            guard !screens.isEmpty else {
                throw WallpaperError.applyFailed("No display is available.")
            }

            var failures = 0
            for screen in screens {
                do {
                    try NSWorkspace.shared.setDesktopImageURL(url, for: screen, options: [:])
                } catch {
                    failures += 1
                }
            }
            if failures > 0 {
                throw WallpaperError.applyFailed("Could not set the wallpaper on \(failures) of \(screens.count) display(s).")
            }
            exit(0)
        } catch let error as WallpaperError {
            report(error.message)
            if error.code == 2 { report(usageText) }
            exit(error.code)
        } catch {
            report("Could not read the wallpaper file.")
            exit(3)
        }
    }

    private static func report(_ message: String) {
        FileHandle.standardError.write(Data(("samatia-wallpaper-helper: " + message + "\n").utf8))
    }

    private static func parseArguments(_ args: [String]) throws -> (String, ScreenSelection) {
        var selection = ScreenSelection.main
        var screenSeen = false
        var input: String?
        var index = 0
        var endOptions = false

        while index < args.count {
            let arg = args[index]
            index += 1
            if !endOptions && (arg == "--screen" || arg.hasPrefix("--screen=")) {
                guard !screenSeen else { throw WallpaperError.usage("Duplicate --screen option.") }
                screenSeen = true
                let value: String
                if arg == "--screen" {
                    guard index < args.count else { throw WallpaperError.usage("Missing value for --screen.") }
                    value = args[index]
                    index += 1
                } else {
                    value = String(arg.dropFirst("--screen=".count))
                }
                guard let parsed = ScreenSelection(rawValue: value) else {
                    throw WallpaperError.usage("--screen must be main or all.")
                }
                selection = parsed
            } else if !endOptions && arg == "--" {
                endOptions = true
            } else if !endOptions && arg.hasPrefix("-") {
                throw WallpaperError.usage("Unknown option.")
            } else {
                guard input == nil else { throw WallpaperError.usage("Expected exactly one image.") }
                input = arg
            }
        }
        guard let image = input, !image.isEmpty else {
            throw WallpaperError.usage("Missing image path.")
        }
        return (image, selection)
    }

    private static func hasUnsafeCharacters(_ text: String) -> Bool {
        text.unicodeScalars.contains { scalar in
            CharacterSet.controlCharacters.contains(scalar) || scalar == "\\"
        }
    }

    private static func localPath(from input: String) throws -> String {
        guard !hasUnsafeCharacters(input) else {
            throw WallpaperError.unsafePath("The image path contains unsupported characters.")
        }
        var path: String
        if input.hasPrefix("/") {
            guard !input.hasPrefix("//") else {
                throw WallpaperError.unsafePath("Expected a local absolute path.")
            }
            path = input
        } else {
            guard let components = URLComponents(string: input),
                  components.scheme?.lowercased() == "file",
                  components.user == nil,
                  components.password == nil,
                  components.port == nil,
                  components.query == nil,
                  components.fragment == nil else {
                throw WallpaperError.unsafePath("Expected an absolute local path or a file URL.")
            }
            let host = (components.host ?? "").lowercased()
            guard host.isEmpty || host == "localhost" else {
                throw WallpaperError.unsafePath("Remote file URLs are not supported.")
            }
            guard let decoded = components.percentEncodedPath.removingPercentEncoding,
                  decoded.hasPrefix("/"),
                  !decoded.hasPrefix("//"),
                  !hasUnsafeCharacters(decoded) else {
                throw WallpaperError.unsafePath("Invalid local file URL.")
            }
            path = decoded
        }

        let parts = path.components(separatedBy: "/")
        guard !parts.contains(".."), !parts.contains(".") else {
            throw WallpaperError.unsafePath("Path traversal components are not supported.")
        }
        guard isPNGName((path as NSString).lastPathComponent) else {
            throw WallpaperError.unsafePath("Expected a .png image.")
        }
        return path
    }

    private static func isPNGName(_ name: String) -> Bool {
        name.lowercased().hasSuffix(".png") && name.count > 4
    }

    private static func attributes(_ path: String) throws -> [FileAttributeKey: Any] {
        do {
            return try FileManager.default.attributesOfItem(atPath: path)
        } catch {
            throw WallpaperError.unsafePath("The image file does not exist or cannot be read.")
        }
    }

    private static func checkRegularFile(_ attrs: [FileAttributeKey: Any]) throws {
        guard let type = attrs[.type] as? FileAttributeType, type == .typeRegular else {
            throw WallpaperError.unsafePath("The image must be a regular file, not a symbolic link or directory.")
        }
        guard let size = attrs[.size] as? NSNumber,
              size.int64Value >= Int64(pngSignature.count),
              size.int64Value <= Int64(maxBytes) else {
            throw WallpaperError.invalidImage("The PNG must be between 8 bytes and 16 MiB.")
        }
    }

    private static func canonicalPath(_ path: String) throws -> String {
        guard let resolved = realpath(path, nil) else {
            throw WallpaperError.unsafePath("Could not resolve the image path.")
        }
        defer { free(resolved) }
        guard let result = String(validatingUTF8: resolved) else {
            throw WallpaperError.unsafePath("The resolved image path is not valid UTF-8.")
        }
        return result
    }

    private static func validatedImage(_ input: String) throws -> URL {
        let path = try localPath(from: input)
        let initial = try attributes(path)
        try checkRegularFile(initial)

        let resolved = try canonicalPath(path)
        guard isPNGName((resolved as NSString).lastPathComponent) else {
            throw WallpaperError.unsafePath("The resolved image must be a .png file.")
        }
        let canonical = try attributes(resolved)
        try checkRegularFile(canonical)

        let url = URL(fileURLWithPath: resolved, isDirectory: false)
        guard url.isFileURL else {
            throw WallpaperError.unsafePath("Expected a local file.")
        }
        let values: URLResourceValues
        do {
            values = try url.resourceValues(forKeys: [.volumeIsLocalKey])
        } catch {
            throw WallpaperError.unsafePath("Could not determine whether the image is on a local volume.")
        }
        guard values.volumeIsLocal == true else {
            throw WallpaperError.unsafePath("The image must be on a local volume.")
        }

        // Open without following a final symbolic link and inspect the open descriptor.
        let fd = open(resolved, O_RDONLY | O_NOFOLLOW | O_NONBLOCK | O_CLOEXEC)
        guard fd >= 0 else {
            throw WallpaperError.unsafePath("Could not open the image file.")
        }
        defer { close(fd) }

        var info = stat()
        guard fstat(fd, &info) == 0, (UInt32(info.st_mode) & UInt32(S_IFMT)) == UInt32(S_IFREG) else {
            throw WallpaperError.unsafePath("The image must be a regular file.")
        }
        guard info.st_size >= off_t(pngSignature.count), info.st_size <= off_t(maxBytes) else {
            throw WallpaperError.invalidImage("The PNG must be between 8 bytes and 16 MiB.")
        }

        var header = [UInt8](repeating: 0, count: pngSignature.count)
        var received = 0
        while received < header.count {
            let offset = received
            let count = header.withUnsafeMutableBytes { buffer -> Int in
                read(fd, buffer.baseAddress!.advanced(by: offset), pngSignature.count - offset)
            }
            if count < 0 {
                if errno == EINTR { continue }
                throw WallpaperError.unsafePath("Could not read the image file.")
            }
            if count == 0 { break }
            received += count
        }
        guard received == pngSignature.count, header == pngSignature else {
            throw WallpaperError.invalidImage("The file does not have a valid PNG signature.")
        }

        guard try canonicalPath(path) == resolved else {
            throw WallpaperError.unsafePath("The image path changed during validation.")
        }
        let final = try attributes(resolved)
        try checkRegularFile(final)
        guard let initialInode = initial[.systemFileNumber] as? NSNumber,
              let initialDevice = initial[.systemNumber] as? NSNumber,
              let finalInode = final[.systemFileNumber] as? NSNumber,
              let finalDevice = final[.systemNumber] as? NSNumber,
              initialInode == finalInode,
              initialDevice == finalDevice,
              initialInode.uint64Value == UInt64(info.st_ino) else {
            throw WallpaperError.unsafePath("The image file changed during validation.")
        }
        return url
    }
}
