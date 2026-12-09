//  LibraryModel.swift — Studio CarPlay
//  État de l'app : bibliothèque des designs importés, emplacements, import des packs.

import SwiftUI
import UniformTypeIdentifiers

extension UTType {
    /// Type déclaré dans Info.plist (UTExportedTypeDeclarations) pour les fichiers « .studiocarplay ».
    static let studioCarPlayPack = UTType(exportedAs: PackFormat.utTypeIdentifier, conformingTo: .json)
}

struct AppAlert: Identifiable {
    let id = UUID()
    let title: String
    let message: String
}

@MainActor
final class LibraryModel: ObservableObject {
    @Published private(set) var library = DesignLibrary()
    @Published var alert: AppAlert?
    /// Design à ouvrir (lien « studiocarplay://design/… » depuis un widget de l'iPhone).
    @Published var requestedDesignID: String?

    let store = DesignStore.shared
    private var imageCache: [String: DesignImages] = [:]

    init() {
        reload()
        if !store.hasAppGroup {
            alert = AppAlert(title: "Configuration incomplète", message: DesignStoreError.noAppGroup.localizedDescription)
        }
    }

    func reload() {
        library = store.load()
        imageCache.removeAll()
    }

    func images(for design: StoredDesign) -> DesignImages {
        if let cached = imageCache[design.id] { return cached }
        let loaded = store.images(for: design)
        imageCache[design.id] = loaded
        return loaded
    }

    // MARK: Liens et fichiers ouverts

    func handle(_ url: URL) {
        if url.isFileURL {
            importPack(url)
        } else if url.scheme == "studiocarplay", url.host() == "design" {
            requestedDesignID = url.lastPathComponent
        }
    }

    func importPack(_ url: URL) {
        do {
            let r = try store.importPack(at: url)
            reload()
            var parts: [String] = []
            if r.added > 0 { parts.append(r.added == 1 ? "1 design ajouté" : "\(r.added) designs ajoutés") }
            if r.updated > 0 { parts.append(r.updated == 1 ? "1 design mis à jour" : "\(r.updated) designs mis à jour") }
            var message = parts.joined(separator: ", ") + "."
            if r.missingImages > 0 { message += " \(r.missingImages) image(s) absente(s) du pack : demandez un nouvel export au studio." }
            if let theme = r.themeName {
                message += r.themeApplied
                    ? " Le thème est appliqué aux emplacements 1, 2 et 3."
                    : " Touchez « Appliquer le thème » pour l’afficher dans les emplacements 1, 2 et 3."
                message += " Ajoutez ensuite les widgets « Studio · Emplacement » dans Réglages › Général › CarPlay › votre véhicule › Widgets."
                alert = AppAlert(title: "Thème « \(theme) » importé", message: message)
            } else {
                message += " Attribuez-les aux emplacements, puis ajoutez les widgets dans Réglages › Général › CarPlay."
                alert = AppAlert(title: r.studio.map { "Pack de \($0) importé" } ?? "Pack importé", message: message)
            }
        } catch {
            alert = AppAlert(title: "Import impossible", message: error.localizedDescription)
        }
        // Copie placée dans Documents/Inbox par le système (AirDrop, Mail) : inutile une fois importée.
        if url.path.contains("/Inbox/") { try? FileManager.default.removeItem(at: url) }
    }

    // MARK: Modifications

    func assign(_ designID: String?, to slot: Slot) {
        perform { try store.assign(designID, to: slot) }
    }

    func applyTheme(_ theme: ThemeGroup) {
        perform { try store.applyTheme(theme.id) }
    }

    func deleteTheme(_ theme: ThemeGroup) {
        perform { try store.deleteTheme(theme.id) }
    }

    func delete(_ design: StoredDesign) {
        perform { try store.delete(designID: design.id) }
    }

    func rename(_ design: StoredDesign, to name: String) {
        perform { try store.rename(designID: design.id, to: name) }
    }

    func slotDesignID(_ slot: Slot) -> String? {
        slot.rawValue < library.slots.count ? library.slots[slot.rawValue] : nil
    }

    func slots(showing design: StoredDesign) -> [Slot] {
        Slot.allCases.filter { slotDesignID($0) == design.id }
    }

    private func perform(_ change: () throws -> Void) {
        do { try change(); reload() } catch {
            alert = AppAlert(title: "Enregistrement impossible", message: error.localizedDescription)
        }
    }
}
