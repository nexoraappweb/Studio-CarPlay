//  DesignTimeline.swift — Studio CarPlay (extension de widgets)
//  Entrées de timeline : un widget n'est pas animé, le système affiche l'entrée correspondant à l'heure.
//  - heure, horloge : une entrée par minute pendant une heure, puis nouvelle timeline ;
//  - date, calendrier, compte à rebours : une entrée à chaque minuit pendant une semaine ;
//  - texte, visuel : une entrée, rechargée quand l'app modifie la bibliothèque ;
//  - types composés (calques) : une entrée par minute si un calque l'exige (jeton {heure} ou {salutation},
//    horloge, météo, batterie), sinon une entrée à chaque minuit. Météo et batterie sont relues à chaque
//    nouvelle timeline : la timeline dure alors 30 minutes, puis WidgetKit en redemande une (selon son budget).

import WidgetKit
import Foundation

struct DesignEntry: TimelineEntry {
    let date: Date
    let design: StoredDesign?
    let images: DesignImages
    /// Emplacement affiché (widgets « Emplacement ») ; nil pour le widget configurable.
    let slot: Slot?
    /// Météo et batterie réelles, lues à la création de la timeline (vide si le design n'en affiche pas).
    var live = LiveData()

    static func placeholder(slot: Slot?) -> DesignEntry {
        DesignEntry(date: Date(), design: .sample, images: DesignImages(), slot: slot)
    }
}

enum DesignTimeline {
    static func entries(for design: StoredDesign?, slot: Slot?, live: LiveData = LiveData(), now: Date = Date()) -> (entries: [DesignEntry], policy: TimelineReloadPolicy) {
        guard let design else {
            return ([DesignEntry(date: now, design: nil, images: DesignImages(), slot: slot)], .never)
        }
        let images = DesignStore.shared.images(for: design)
        let make: (Date) -> DesignEntry = { DesignEntry(date: $0, design: design, images: images, slot: slot, live: live) }
        let cal = Calendar.current

        func minutes(_ count: Int) -> [Date] {
            let start = cal.dateInterval(of: .minute, for: now)?.start ?? now
            return (0..<count).compactMap { cal.date(byAdding: .minute, value: $0, to: start) }
        }
        func midnights() -> [Date] {
            let today = cal.startOfDay(for: now)
            var dates = [now]
            for day in 1...7 {
                if let d = cal.date(byAdding: .day, value: day, to: today) { dates.append(d) }
            }
            return dates
        }

        switch design.spec.content.kind {
        case .time, .analog:
            return (minutes(60).map(make), .atEnd)
        case .date, .calendar, .countdown:
            return (midnights().map(make), .atEnd)
        case .text, .image:
            return ([make(now)], .never)
        case .weather, .battery, .welcome, .event, .seasonal, .logo, .composition:
            switch LayerText.refresh(for: design.spec) {
            case .minute:
                return (minutes(design.spec.usesLiveData ? 30 : 60).map(make), .atEnd)
            case .daily:
                return (midnights().map(make), .atEnd)
            }
        }
    }

    /// Timeline complète : lit d'abord la météo et la batterie si le design en affiche.
    static func timeline(for design: StoredDesign?, slot: Slot?) async -> Timeline<DesignEntry> {
        let live = await LiveDataFetcher.fetch(for: design?.spec)
        let t = entries(for: design, slot: slot, live: live)
        return Timeline(entries: t.entries, policy: t.policy)
    }

    /// Première entrée (aperçu de la galerie de widgets) ; fetchLive à false : pas de requête réseau.
    static func firstEntry(for design: StoredDesign?, slot: Slot?, fetchLive: Bool = true) async -> DesignEntry {
        var live = LiveData()
        if fetchLive { live = await LiveDataFetcher.fetch(for: design?.spec) }
        return entries(for: design, slot: slot, live: live).entries.first ?? .placeholder(slot: slot)
    }
}

extension StoredDesign {
    /// Design d'exemple pour l'espace réservé (placeholder) de la galerie de widgets.
    static let sample = StoredDesign(
        id: "sample", name: "Studio CarPlay", spec: WidgetSpec(), updatedAt: nil, importedAt: Date(),
        locale: "fr_FR", studio: nil, clientName: nil, orderNumber: nil)
}
