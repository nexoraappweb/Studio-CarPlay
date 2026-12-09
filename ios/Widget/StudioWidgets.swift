//  StudioWidgets.swift — Studio CarPlay (extension de widgets)
//
//  Widgets proposés (tous en taille systemSmall, la seule utilisée par CarPlay) :
//  - « Studio · Emplacement 1, 2, 3 » : affichent le design attribué dans l'app. C'est la voie
//    recommandée pour CarPlay : le client ajoute ces widgets dans
//    Réglages › Général › CarPlay › [véhicule] › Widgets, sans rien configurer sur l'écran de la voiture.
//  - « Studio · Fond conservé » : même principe, avec containerBackgroundRemovable(false).
//    Apple indique qu'un tel widget peut être atténué ou indisponible dans certains contextes : expérimental.
//  - « Design au choix » : configurable (AppIntent), pour l'écran d'accueil de l'iPhone.
//
//  Toutes les configurations désactivent les marges système : DesignCanvas applique les marges
//  de la spec (16 pt ou 0) dans son espace de 170 pt, pour un rendu identique à l'aperçu du studio.
//  Dans CarPlay, le système retire le containerBackground et affiche le contenu en couleur.

import WidgetKit
import SwiftUI

@main
struct StudioWidgetBundle: WidgetBundle {
    var body: some Widget {
        SlotOneWidget()
        SlotTwoWidget()
        SlotThreeWidget()
        OpaqueSlotWidget()
        ChosenDesignWidget()
    }
}

// MARK: - Fournisseur des emplacements

struct SlotProvider: TimelineProvider {
    let slot: Slot

    func placeholder(in context: Context) -> DesignEntry {
        .placeholder(slot: slot)
    }

    func getSnapshot(in context: Context, completion: @escaping (DesignEntry) -> Void) {
        let lib = DesignStore.shared.load()
        // Dans la galerie de widgets, on montre un design réel si l'emplacement est encore vide.
        let design = lib.design(in: slot) ?? (context.isPreview ? lib.designs.first : nil)
        let fetchLive = !context.isPreview
        let slot = self.slot
        Task { completion(await DesignTimeline.firstEntry(for: design, slot: slot, fetchLive: fetchLive)) }
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<DesignEntry>) -> Void) {
        let design = DesignStore.shared.load().design(in: slot)
        let slot = self.slot
        Task { completion(await DesignTimeline.timeline(for: design, slot: slot)) }
    }
}

// MARK: - Widgets

private let slotDescription = "Affiche le design attribué à cet emplacement dans l’app Studio CarPlay. Dans CarPlay, l’arrière-plan est retiré par le système."

struct SlotOneWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "StudioCarPlay.slot1", provider: SlotProvider(slot: .one)) { entry in
            DesignWidgetView(entry: entry)
        }
        .configurationDisplayName(Slot.one.widgetName)
        .description(slotDescription)
        .supportedFamilies([.systemSmall])
        .contentMarginsDisabled()
    }
}

struct SlotTwoWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "StudioCarPlay.slot2", provider: SlotProvider(slot: .two)) { entry in
            DesignWidgetView(entry: entry)
        }
        .configurationDisplayName(Slot.two.widgetName)
        .description(slotDescription)
        .supportedFamilies([.systemSmall])
        .contentMarginsDisabled()
    }
}

struct SlotThreeWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "StudioCarPlay.slot3", provider: SlotProvider(slot: .three)) { entry in
            DesignWidgetView(entry: entry)
        }
        .configurationDisplayName(Slot.three.widgetName)
        .description(slotDescription)
        .supportedFamilies([.systemSmall])
        .contentMarginsDisabled()
    }
}

struct OpaqueSlotWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "StudioCarPlay.opaque", provider: SlotProvider(slot: .opaque)) { entry in
            DesignWidgetView(entry: entry)
        }
        .configurationDisplayName(Slot.opaque.widgetName)
        .description("Conserve l’arrière-plan du design. Expérimental : le système peut atténuer ce widget ou le rendre indisponible à certains emplacements.")
        .supportedFamilies([.systemSmall])
        .contentMarginsDisabled()
        .containerBackgroundRemovable(false)
    }
}

struct ChosenDesignWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "StudioCarPlay.chosen", intent: SelectDesignIntent.self, provider: ChosenDesignProvider()) { entry in
            DesignWidgetView(entry: entry)
        }
        .configurationDisplayName("Studio · Design au choix")
        .description("Choisissez le design en modifiant le widget (maintenir › Modifier le widget).")
        .supportedFamilies([.systemSmall])
        .contentMarginsDisabled()
    }
}

// MARK: - Vue du widget

struct DesignWidgetView: View {
    let entry: DesignEntry

    var body: some View {
        if let design = entry.design {
            DesignCanvas(spec: design.spec, images: entry.images, date: entry.date, locale: Locale(identifier: design.locale), live: entry.live)
                .containerBackground(for: .widget) {
                    DesignBackground(spec: design.spec, image: entry.images.background)
                }
                .widgetURL(URL(string: "studiocarplay://design/\(design.id)"))
        } else {
            EmptySlotView(slot: entry.slot)
                .containerBackground(for: .widget) { Color(hex: "#1C1C1E") }
                .widgetURL(URL(string: "studiocarplay://slots"))
        }
    }
}

/// État réel d'un emplacement sans design : aucune donnée inventée.
struct EmptySlotView: View {
    let slot: Slot?

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Image(systemName: "square.dashed")
                .font(.title3)
                .foregroundStyle(.secondary)
            Spacer(minLength: 0)
            Text(slot?.title ?? "Aucun design")
                .font(.headline)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
            Text(slot == nil ? "Modifiez le widget pour choisir un design." : "Attribuez un design dans l’app Studio CarPlay.")
                .font(.caption)
                .foregroundStyle(.secondary)
                .lineLimit(3)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .padding(16)
    }
}
