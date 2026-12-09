//  LiveDataFetcher.swift — Studio CarPlay (extension de widgets)
//  Données en direct des calques Météo et Batterie, lues au moment où WidgetKit demande une timeline.
//
//  Météo : WeatherKit (WeatherService). Prérequis, à faire dans le compte développeur Apple :
//    1. activer la capacité WeatherKit ET le service « WeatherKit » (onglet App Services) sur l'identifiant
//       de l'extension (com.nexora.studiocarplay.widgets) ;
//    2. ajouter l'entitlement com.apple.developer.weatherkit (voir ios/project.yml, section commentée) ;
//    3. afficher l'attribution Apple Weather dans l'app (InstallGuideView › Météo).
//  Sans ces prérequis, la requête échoue : le calque affiche « --° » et « Météo indisponible ».
//  Aucune valeur n'est inventée, aucune valeur d'exemple n'est utilisée hors du studio web.
//
//  Batterie : UIDevice.batteryLevel, celui de l'iPhone (jamais celui du véhicule), par pas de 5 %.
//  Le système renvoie −1 quand il ne fournit pas la valeur : le calque affiche alors « --% ».
//  Le niveau est relu à chaque nouvelle timeline (au plus toutes les 30 minutes, selon le budget de
//  rafraîchissement accordé par iOS) : il peut donc être en retard sur le niveau réel. À vérifier sur appareil.

import Foundation
import UIKit
#if canImport(WeatherKit)
import WeatherKit
import CoreLocation
#endif

enum LiveDataFetcher {
    /// Délai maximal d'une requête météo : WidgetKit limite le temps accordé à l'extension.
    static let weatherTimeout: Double = 8

    static func fetch(for spec: WidgetSpec?) async -> LiveData {
        guard let spec, spec.usesLiveData else { return LiveData() }
        var live = LiveData()
        let layers = spec.visibleLayers
        if layers.contains(where: { $0.type == .battery }) {
            live.battery = await batteryLevel()
        }
        var seen = Set<String>()
        for layer in layers where layer.type == .weather {
            let key = LiveData.key(lat: layer.lat, lon: layer.lon)
            guard seen.insert(key).inserted else { continue }
            let lat = layer.lat, lon = layer.lon
            if let reading = await withTimeout(weatherTimeout, { await LiveDataFetcher.weather(lat: lat, lon: lon) }) {
                live.weather[key] = reading
            }
        }
        return live
    }

    @MainActor static func batteryLevel() -> Double? {
        let device = UIDevice.current
        device.isBatteryMonitoringEnabled = true
        let level = device.batteryLevel
        return level < 0 ? nil : Double(level)
    }

    static func weather(lat: Double, lon: Double) async -> WeatherReading? {
        #if canImport(WeatherKit)
        do {
            let current = try await WeatherService.shared.weather(
                for: CLLocation(latitude: lat, longitude: lon), including: .current)
            return WeatherReading(
                temperatureC: current.temperature.converted(to: .celsius).value,
                symbolName: current.symbolName,
                condition: current.condition.description,
                date: current.date)
        } catch {
            return nil
        }
        #else
        return nil
        #endif
    }

    /// Exécute l'opération ; renvoie nil si elle dépasse le délai.
    static func withTimeout<T: Sendable>(_ seconds: Double, _ operation: @escaping @Sendable () async -> T?) async -> T? {
        await withTaskGroup(of: T?.self) { group in
            group.addTask { await operation() }
            group.addTask {
                try? await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000))
                return nil
            }
            let first = await group.next() ?? nil
            group.cancelAll()
            return first
        }
    }
}
