//  DesignIntent.swift — Studio CarPlay (extension de widgets)
//  Configuration du widget « Design au choix » : l'utilisateur choisit un design importé
//  en modifiant le widget (écran d'accueil de l'iPhone). Pour CarPlay, les widgets « Emplacement »
//  ne demandent aucune configuration : le design est attribué dans l'app.

import AppIntents
import WidgetKit

struct DesignEntity: AppEntity {
    static var typeDisplayRepresentation: TypeDisplayRepresentation { "Design" }
    static var defaultQuery: DesignQuery { DesignQuery() }

    let id: String
    let name: String
    let detail: String

    var displayRepresentation: DisplayRepresentation {
        DisplayRepresentation(title: "\(name)", subtitle: "\(detail)")
    }

    init(_ design: StoredDesign) {
        id = design.id
        name = design.name
        detail = design.subtitle
    }
}

struct DesignQuery: EntityQuery {
    func entities(for identifiers: [String]) async throws -> [DesignEntity] {
        let lib = DesignStore.shared.load()
        return identifiers.compactMap { id in lib.design(id: id).map { DesignEntity($0) } }
    }

    func suggestedEntities() async throws -> [DesignEntity] {
        DesignStore.shared.load().designs.map { DesignEntity($0) }
    }

    func defaultResult() async -> DesignEntity? {
        DesignStore.shared.load().designs.first.map { DesignEntity($0) }
    }
}

struct SelectDesignIntent: WidgetConfigurationIntent {
    static var title: LocalizedStringResource { "Choisir un design" }
    static var description: IntentDescription { IntentDescription("Choisissez le design importé à afficher dans ce widget.") }

    @Parameter(title: "Design")
    var design: DesignEntity?
}

struct ChosenDesignProvider: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> DesignEntry {
        .placeholder(slot: nil)
    }

    func snapshot(for configuration: SelectDesignIntent, in context: Context) async -> DesignEntry {
        let design = resolve(configuration) ?? DesignStore.shared.load().designs.first
        return await DesignTimeline.firstEntry(for: design, slot: nil, fetchLive: !context.isPreview)
    }

    func timeline(for configuration: SelectDesignIntent, in context: Context) async -> Timeline<DesignEntry> {
        await DesignTimeline.timeline(for: resolve(configuration), slot: nil)
    }

    private func resolve(_ configuration: SelectDesignIntent) -> StoredDesign? {
        guard let id = configuration.design?.id else { return nil }
        return DesignStore.shared.load().design(id: id)
    }
}
