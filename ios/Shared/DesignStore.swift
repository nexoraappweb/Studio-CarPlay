//  DesignStore.swift — Studio CarPlay
//  Stockage des designs dans le conteneur App Group, partagé entre l'app (écriture)
//  et l'extension de widgets (lecture seule).
//
//  Protection des données : les widgets CarPlay peuvent être affichés alors que l'iPhone est verrouillé.
//  Apple recommande d'éviter les classes de protection A et B pour les données lues par le widget :
//  tous les fichiers sont écrits en « completeUntilFirstUserAuthentication » (classe C).

import Foundation
import UIKit
import WidgetKit

enum DesignStoreError: LocalizedError {
    case unreadable
    case notAPack
    case newerVersion(Int)
    case empty
    case noAppGroup

    var errorDescription: String? {
        switch self {
        case .unreadable: return "Fichier illisible : ce n’est pas un pack Studio CarPlay."
        case .notAPack: return "Ce fichier n’est pas un pack Studio CarPlay."
        case .newerVersion(let v): return "Ce pack utilise la version \(v) du format. Mettez l’app à jour."
        case .empty: return "Le pack ne contient aucun design."
        case .noAppGroup: return "Le groupe d’apps n’est pas configuré : les widgets ne pourront pas lire les designs."
        }
    }
}

struct ImportResult {
    var added: Int
    var updated: Int
    var missingImages: Int
    var studio: String?
    /// Nom du thème importé (pack « thème ») et application automatique aux emplacements.
    var themeName: String? = nil
    var themeApplied = false
    var total: Int { added + updated }
}

final class DesignStore {
    static let shared = DesignStore()

    /// Doit correspondre à l'App Group déclaré dans les deux fichiers d'entitlements (ios/project.yml).
    static let appGroupIdentifier = "group.com.nexora.studiocarplay"

    let rootURL: URL
    let hasAppGroup: Bool
    private let fm = FileManager.default
    private let protection: Data.WritingOptions = [.atomic, .completeFileProtectionUntilFirstUserAuthentication]

    var libraryURL: URL { rootURL.appendingPathComponent("library.json") }
    var imagesURL: URL { rootURL.appendingPathComponent("Images", isDirectory: true) }

    init() {
        if let group = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: Self.appGroupIdentifier) {
            rootURL = group.appendingPathComponent("StudioCarPlay", isDirectory: true)
            hasAppGroup = true
        } else {
            // Repli (aperçus Xcode, App Group absent) : les widgets ne verront pas ces données.
            let support = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            rootURL = support.appendingPathComponent("StudioCarPlay", isDirectory: true)
            hasAppGroup = false
        }
        try? fm.createDirectory(at: imagesURL, withIntermediateDirectories: true,
                                attributes: [.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication])
    }

    // MARK: Lecture

    func load() -> DesignLibrary {
        guard let data = try? Data(contentsOf: libraryURL),
              var lib = try? JSONDecoder.studio.decode(DesignLibrary.self, from: data) else { return DesignLibrary() }
        if lib.slots.count < Slot.allCases.count {
            lib.slots += Array(repeating: nil, count: Slot.allCases.count - lib.slots.count)
        }
        return lib
    }

    func image(for assetID: String?) -> UIImage? {
        guard let assetID, let url = imageURL(for: assetID) else { return nil }
        return UIImage(contentsOfFile: url.path)
    }

    /// Images nécessaires au rendu d'un design.
    func images(for design: StoredDesign) -> DesignImages {
        var layers: [String: UIImage] = [:]
        for l in design.spec.visibleLayers where l.type == .image {
            if let id = l.assetId, layers[id] == nil, let img = image(for: id) { layers[id] = img }
        }
        return DesignImages(
            background: design.spec.background.type == .image ? image(for: design.spec.background.imageAssetId) : nil,
            foreground: design.spec.foreground.isShown(for: design.spec.content.kind) ? image(for: design.spec.foreground.imageAssetId) : nil,
            layers: layers
        )
    }

    // MARK: Écriture (app uniquement)

    func save(_ lib: DesignLibrary) throws {
        let data = try JSONEncoder.studio.encode(lib)
        try data.write(to: libraryURL, options: protection)
        WidgetCenter.shared.reloadAllTimelines()
    }

    /// Importe un pack : les designs déjà présents (même identifiant) sont mis à jour.
    @discardableResult
    func importPack(at url: URL) throws -> ImportResult {
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }

        guard let data = try? Data(contentsOf: url) else { throw DesignStoreError.unreadable }
        let pack: DesignPack
        do { pack = try JSONDecoder().decode(DesignPack.self, from: data) } catch { throw DesignStoreError.unreadable }
        guard pack.format == PackFormat.identifier else { throw DesignStoreError.notAPack }
        guard pack.version <= PackFormat.supportedVersion else { throw DesignStoreError.newerVersion(pack.version) }
        guard !pack.designs.isEmpty else { throw DesignStoreError.empty }

        // 1. Images : décodage base64, vérification, écriture protégée.
        var written = Set<String>()
        for (id, asset) in pack.assets ?? [:] {
            guard let safe = Self.safeID(id),
                  let bytes = Data(base64Encoded: asset.data, options: .ignoreUnknownCharacters),
                  UIImage(data: bytes) != nil else { continue }
            let ext = (asset.mime ?? "").contains("png") ? "png" : "jpg"
            removeImage(safe)
            try bytes.write(to: imagesURL.appendingPathComponent("\(safe).\(ext)"), options: protection)
            written.insert(id)
        }

        // 2. Designs.
        var lib = load()
        var result = ImportResult(added: 0, updated: 0, missingImages: 0, studio: pack.studio)
        let theme = pack.theme.flatMap { t -> (id: String, name: String, order: [String])? in
            guard let id = t.id, !id.isEmpty else { return nil }
            let name = (t.name?.isEmpty == false ? t.name! : "Thème")
            return (id, String(name.prefix(60)), t.designIds ?? pack.designs.map(\.id))
        }
        if let theme {
            // Nouvelle version d'un thème : ses anciens designs absents du pack sont retirés.
            let kept = Set(pack.designs.map(\.id))
            let removed = lib.designs.filter { $0.themeID == theme.id && !kept.contains($0.id) }.map(\.id)
            lib.designs.removeAll { removed.contains($0.id) }
            lib.slots = lib.slots.map { slotID in slotID.flatMap { removed.contains($0) ? nil : $0 } }
            result.themeName = theme.name
        }
        for (index, d) in pack.designs.enumerated() {
            var stored = StoredDesign(
                id: d.id, name: (d.name?.isEmpty == false ? d.name! : "Design"), spec: d.spec,
                updatedAt: d.updatedAt, importedAt: Date(), locale: pack.locale ?? "fr_FR",
                studio: pack.studio, clientName: pack.client?.name, orderNumber: pack.order?.number?.value)
            if let theme, theme.order.contains(d.id) {
                stored.themeID = theme.id
                stored.themeName = theme.name
                stored.themeIndex = theme.order.firstIndex(of: d.id) ?? (theme.order.count + index)
            }
            result.missingImages += d.spec.assetIDs.filter { !written.contains($0) && imageURL(for: $0) == nil }.count
            if let i = lib.designs.firstIndex(where: { $0.id == d.id }) {
                lib.designs[i] = stored
                result.updated += 1
            } else {
                lib.designs.append(stored)
                result.added += 1
            }
        }
        // Thème : appliqué d'office si les emplacements 1 à 3 sont libres ou affichent déjà ce thème.
        // Sinon, le premier emplacement libre reçoit le premier design, pour qu'un widget ajouté affiche quelque chose.
        let numbered: [Slot] = [.one, .two, .three]
        if let theme, let group = lib.theme(id: theme.id),
           numbered.allSatisfy({ slot in
               guard let current = lib.slots[slot.rawValue], let shown = lib.design(id: current) else { return true }
               return shown.themeID == theme.id
           }) {
            Self.fill(&lib, with: group)
            result.themeApplied = true
        } else if lib.slots[Slot.one.rawValue] == nil {
            lib.slots[Slot.one.rawValue] = pack.designs.first?.id
        }
        try save(lib)
        cleanOrphanImages(lib)
        return result
    }

    func delete(designID: String) throws {
        var lib = load()
        lib.designs.removeAll { $0.id == designID }
        lib.slots = lib.slots.map { $0 == designID ? nil : $0 }
        try save(lib)
        cleanOrphanImages(lib)
    }

    /// « Appliquer le thème » : ses trois premiers designs vont aux emplacements 1, 2, 3 (dans l'ordre du studio).
    func applyTheme(_ themeID: String) throws {
        var lib = load()
        guard let group = lib.theme(id: themeID) else { return }
        Self.fill(&lib, with: group)
        try save(lib)
    }

    /// Supprime tous les designs d'un thème.
    func deleteTheme(_ themeID: String) throws {
        var lib = load()
        let ids = Set(lib.designs.filter { $0.themeID == themeID }.map(\.id))
        lib.designs.removeAll { ids.contains($0.id) }
        lib.slots = lib.slots.map { slotID in slotID.flatMap { ids.contains($0) ? nil : $0 } }
        try save(lib)
        cleanOrphanImages(lib)
    }

    private static func fill(_ lib: inout DesignLibrary, with group: ThemeGroup) {
        let numbered: [Slot] = [.one, .two, .three]
        for (i, slot) in numbered.enumerated() {
            lib.slots[slot.rawValue] = i < group.designs.count ? group.designs[i].id : nil
        }
    }

    func assign(_ designID: String?, to slot: Slot) throws {
        var lib = load()
        lib.slots[slot.rawValue] = designID
        try save(lib)
    }

    func rename(designID: String, to name: String) throws {
        var lib = load()
        guard let i = lib.designs.firstIndex(where: { $0.id == designID }) else { return }
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }
        lib.designs[i].name = String(trimmed.prefix(60))
        try save(lib)
    }

    // MARK: Outils

    private static func safeID(_ id: String) -> String? {
        let allowed = CharacterSet.alphanumerics.union(CharacterSet(charactersIn: "-_"))
        let kept = id.unicodeScalars.filter { allowed.contains($0) }.prefix(80).map { Character($0) }
        return kept.isEmpty ? nil : String(kept)
    }

    private func imageURL(for assetID: String) -> URL? {
        guard let safe = Self.safeID(assetID) else { return nil }
        for ext in ["png", "jpg"] {
            let u = imagesURL.appendingPathComponent("\(safe).\(ext)")
            if fm.fileExists(atPath: u.path) { return u }
        }
        return nil
    }

    private func removeImage(_ safeID: String) {
        for ext in ["png", "jpg"] { try? fm.removeItem(at: imagesURL.appendingPathComponent("\(safeID).\(ext)")) }
    }

    private func cleanOrphanImages(_ lib: DesignLibrary) {
        let used = Set(lib.designs.flatMap { $0.spec.assetIDs }.compactMap(Self.safeID))
        guard let files = try? fm.contentsOfDirectory(at: imagesURL, includingPropertiesForKeys: nil) else { return }
        for f in files where !used.contains(f.deletingPathExtension().lastPathComponent) {
            try? fm.removeItem(at: f)
        }
    }
}

struct DesignImages {
    var background: UIImage? = nil
    var foreground: UIImage? = nil
    /// Images des calques « Image ou logo », par identifiant d'asset.
    var layers: [String: UIImage] = [:]
}

extension JSONDecoder {
    static var studio: JSONDecoder {
        let d = JSONDecoder()
        d.dateDecodingStrategy = .iso8601
        return d
    }
}

extension JSONEncoder {
    static var studio: JSONEncoder {
        let e = JSONEncoder()
        e.dateEncodingStrategy = .iso8601
        e.outputFormatting = [.sortedKeys]
        return e
    }
}
