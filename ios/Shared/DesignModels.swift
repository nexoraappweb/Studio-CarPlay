//  DesignModels.swift — Studio CarPlay
//  Modèles partagés entre l'app et l'extension de widgets.
//  Ils décodent le pack « .studiocarplay » produit par le studio web
//  (assets/js/engine/pack.js — schéma : schema/studiocarplay-pack.schema.json).
//  Le décodage est tolérant et applique les mêmes bornes que SC.schema.normalizeWidget côté web :
//  un pack produit par une version plus ancienne ou modifié à la main reste lisible.

import Foundation

// MARK: - Constantes du format

enum PackFormat {
    static let identifier = "studiocarplay.pack"
    static let supportedVersion = 1
    static let widgetSchema = "studiocarplay.widget/1"
    static let fileExtension = "studiocarplay"
    static let utTypeIdentifier = "com.nexora.studiocarplay.pack"
}

// MARK: - Énumérations de la spec

enum ContentKind: String, Codable, CaseIterable, Hashable {
    case time, date, countdown, text, calendar, analog, image
    /// Types composés (v3.3) : rendus par calques (spec.layers), voir LayerRenderer.swift.
    case weather, battery, welcome, event, seasonal, logo, composition

    var label: String {
        switch self {
        case .time: return "Heure"
        case .date: return "Date"
        case .countdown: return "Compte à rebours"
        case .text: return "Texte"
        case .calendar: return "Calendrier"
        case .analog: return "Horloge"
        case .image: return "Visuel"
        case .weather: return "Météo"
        case .battery: return "Batterie"
        case .welcome: return "Bienvenue"
        case .event: return "Événement"
        case .seasonal: return "Saisonnier"
        case .logo: return "Logo"
        case .composition: return "Combiné"
        }
    }

    /// Rendu par calques (même liste que S.isLayered côté web).
    var isLayered: Bool {
        switch self {
        case .weather, .battery, .welcome, .event, .seasonal, .logo, .composition: return true
        default: return false
        }
    }
}

enum DateStyle: String, Codable, Hashable { case weekday, long, numeric }
enum DialStyle: String, Codable, Hashable { case ticks, numbers, minimal }
enum FontChoice: String, Codable, Hashable { case `default`, rounded, serif, monospaced }
enum WeightChoice: String, Codable, Hashable { case regular, medium, semibold, bold, heavy, black }
enum HAlign: String, Codable, Hashable { case leading, center, trailing }
enum VAlign: String, Codable, Hashable { case top, center, bottom }
enum Decoration: String, Codable, Hashable { case none, bar, dot, ring, frame }
enum BackgroundType: String, Codable, Hashable { case solid, gradient, image }
enum ImageFit: String, Codable, Hashable { case fill, fit }

// MARK: - Spec du widget (studiocarplay.widget/1)

struct WidgetSpec: Codable, Hashable {
    var schema: String = PackFormat.widgetSchema
    var family: String = "systemSmall"
    var content = WidgetContent()
    var style = WidgetStyle()
    var background = WidgetBackground()
    var foreground = WidgetForeground()
    var options = WidgetOptions()
    /// Calques des types composés (12 au plus), dans l'ordre de dessin (le premier est au fond).
    var layers: [WidgetLayer] = []

    /// Identifiants des images référencées par la spec (même logique que P.assetRefs côté web).
    var assetIDs: [String] {
        var ids: [String] = []
        if background.type == .image, let id = background.imageAssetId { ids.append(id) }
        if content.kind == .image || foreground.underlay, let id = foreground.imageAssetId { ids.append(id) }
        if content.kind.isLayered {
            for l in layers where l.type == .image { if let id = l.assetId, !ids.contains(id) { ids.append(id) } }
        }
        return ids
    }

    /// Calques visibles (les calques masqués dans le studio ne sont pas dessinés).
    var visibleLayers: [WidgetLayer] { content.kind.isLayered ? layers.filter { !$0.hidden } : [] }

    /// La spec affiche-t-elle des données en direct (météo, batterie) ?
    var usesLiveData: Bool { visibleLayers.contains { $0.type == .weather || $0.type == .battery } }

    enum CodingKeys: String, CodingKey { case schema, family, content, style, background, foreground, options, layers }
}

struct WidgetContent: Codable, Hashable {
    var kind: ContentKind = .time
    var eyebrow: String = ""
    var primary: String = ""
    var secondary: String = ""
    var showDate: Bool = true
    var dateStyle: DateStyle = .weekday
    var hour12: Bool = false
    var countdownTarget: String = ""
    var countdownUnit: String = "jours"
    var dial: DialStyle = .ticks

    enum CodingKeys: String, CodingKey { case kind, eyebrow, primary, secondary, showDate, dateStyle, hour12, countdownTarget, countdownUnit, dial }
}

struct WidgetStyle: Codable, Hashable {
    var font: FontChoice = .rounded
    var weight: WeightChoice = .bold
    var primarySize: Double = 46
    var secondarySize: Double = 14
    var eyebrowSize: Double = 12
    var textColor: String = "#FFFFFF"
    var secondaryColor: String = "#FFFFFF"
    var secondaryOpacity: Double = 0.7
    var accentColor: String = "#FF7A45"
    var hAlign: HAlign = .leading
    var vAlign: VAlign = .bottom
    var decoration: Decoration = .bar
    var uppercaseEyebrow: Bool = true
    /// Positionnement : marge intérieure (8 à 28 pt), décalage fin du contenu (−24 à 24 pt)
    /// et espacement ajouté entre les lignes du bloc de texte (0 à 12 pt). Mêmes bornes que le studio web.
    var inset: Double = 16
    var offsetX: Double = 0
    var offsetY: Double = 0
    var spacing: Double = 0
    /// Effets de texte (types classiques) : interlettrage (−2 à 8 pt), interligne (0,8 à 1,6), opacité du texte principal,
    /// ombre portée, contour. Bordure intérieure qui suit la forme du widget (0 à 8 pt). Mêmes bornes que normalizeWidget.
    var letterSpacing: Double = 0
    var lineHeight: Double = 1.05
    var textOpacity: Double = 1
    var textShadow: Bool = false
    var shadowColor: String = "#000000"
    var shadowBlur: Double = 4
    var outlineWidth: Double = 0
    var outlineColor: String = "#000000"
    var borderWidth: Double = 0
    var borderColor: String = "#FF7A45"

    enum CodingKeys: String, CodingKey {
        case font, weight, primarySize, secondarySize, eyebrowSize, textColor, secondaryColor, secondaryOpacity
        case accentColor, hAlign, vAlign, decoration, uppercaseEyebrow
        case inset, offsetX, offsetY, spacing
        case letterSpacing, lineHeight, textOpacity, textShadow, shadowColor, shadowBlur, outlineWidth, outlineColor, borderWidth, borderColor
    }
}

struct WidgetBackground: Codable, Hashable {
    var type: BackgroundType = .gradient
    var color1: String = "#1D1D24"
    var color2: String = "#3B2016"
    var angle: Double = 135
    var imageAssetId: String? = nil
    var imageDim: Double = 0.25

    enum CodingKeys: String, CodingKey { case type, color1, color2, angle, imageAssetId, imageDim }
}

struct WidgetForeground: Codable, Hashable {
    var imageAssetId: String? = nil
    var fit: ImageFit = .fill
    var opacity: Double = 1
    var caption: String = ""
    /// Visuel plein cadre derrière le contenu (types autres que « Visuel ») : dessiné comme contenu, donc conservé par CarPlay.
    var underlay: Bool = false
    var dim: Double = 0
    /// Cadrage : point de l'image gardé visible (0 = bord gauche ou haut, 1 = bord droit ou bas) et zoom (1 à 3).
    /// Permet de montrer une partie différente d'une même illustration dans chaque widget d'un thème.
    var focusX: Double = 0.5
    var focusY: Double = 0.5
    var zoom: Double = 1

    /// Le visuel est-il affiché pour ce type de contenu ?
    func isShown(for kind: ContentKind) -> Bool { kind == .image || underlay }

    enum CodingKeys: String, CodingKey { case imageAssetId, fit, opacity, caption, underlay, dim, focusX, focusY, zoom }
}

struct WidgetOptions: Codable, Hashable {
    /// Demande de conserver l'arrière-plan dans CarPlay : nécessite le widget « fond conservé »
    /// (containerBackgroundRemovable(false)). Apple indique que le widget peut alors être atténué ou indisponible.
    var keepBackgroundInCarPlay: Bool = false
    var contentMarginsDisabled: Bool = false

    enum CodingKeys: String, CodingKey { case keepBackgroundInCarPlay, contentMarginsDisabled }
}

// MARK: - Décodage tolérant (mêmes bornes que normalizeWidget)

private func clamp(_ v: Double, _ lo: Double, _ hi: Double) -> Double { min(max(v, lo), hi) }

private func normalizedHex(_ s: String?, fallback: String) -> String {
    guard var h = s?.trimmingCharacters(in: .whitespaces), h.hasPrefix("#") else { return fallback }
    h = String(h.prefix(7)).uppercased()
    let digits = h.dropFirst()
    guard digits.count == 6 || digits.count == 3, digits.allSatisfy({ $0.isHexDigit }) else { return fallback }
    return h
}

private extension KeyedDecodingContainer {
    func string(_ key: Key, _ fallback: String, max: Int = 60) -> String {
        guard let s = try? decodeIfPresent(String.self, forKey: key) else { return fallback }
        return String(s.prefix(max))
    }
    func double(_ key: Key, _ fallback: Double) -> Double {
        if let d = try? decodeIfPresent(Double.self, forKey: key) { return d }
        if let s = try? decodeIfPresent(String.self, forKey: key), let d = Double(s) { return d }
        return fallback
    }
    func bool(_ key: Key, _ fallback: Bool) -> Bool {
        (try? decodeIfPresent(Bool.self, forKey: key)) ?? fallback
    }
    func optionalString(_ key: Key) -> String? {
        guard let s = try? decodeIfPresent(String.self, forKey: key), !s.isEmpty else { return nil }
        return s
    }
    func enumValue<E: RawRepresentable>(_ key: Key, _ fallback: E) -> E where E.RawValue == String {
        guard let raw = try? decodeIfPresent(String.self, forKey: key), let v = E(rawValue: raw) else { return fallback }
        return v
    }
}

extension WidgetSpec {
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        schema = PackFormat.widgetSchema
        family = "systemSmall"
        content = (try? c.decodeIfPresent(WidgetContent.self, forKey: .content)) ?? WidgetContent()
        style = (try? c.decodeIfPresent(WidgetStyle.self, forKey: .style)) ?? WidgetStyle()
        background = (try? c.decodeIfPresent(WidgetBackground.self, forKey: .background)) ?? WidgetBackground()
        foreground = (try? c.decodeIfPresent(WidgetForeground.self, forKey: .foreground)) ?? WidgetForeground()
        options = (try? c.decodeIfPresent(WidgetOptions.self, forKey: .options)) ?? WidgetOptions()
        // Calques : un calque illisible est ignoré sans invalider le reste du pack.
        let lossy = (try? c.decodeIfPresent([LossyLayer].self, forKey: .layers)) ?? []
        layers = Array(lossy.compactMap(\.layer).prefix(WidgetLayer.maxCount))
    }
}

/// Enveloppe de décodage : nil si l'élément n'est pas un calque valide.
private struct LossyLayer: Decodable {
    let layer: WidgetLayer?
    init(from decoder: Decoder) throws { layer = try? WidgetLayer(from: decoder) }
}

extension WidgetContent {
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        kind = c.enumValue(.kind, ContentKind.time)
        eyebrow = c.string(.eyebrow, "")
        primary = c.string(.primary, "")
        secondary = c.string(.secondary, "")
        showDate = c.bool(.showDate, true)
        dateStyle = c.enumValue(.dateStyle, DateStyle.weekday)
        hour12 = c.bool(.hour12, false)
        countdownTarget = c.string(.countdownTarget, "", max: 32)
        countdownUnit = c.string(.countdownUnit, "jours")
        dial = c.enumValue(.dial, DialStyle.ticks)
    }
}

extension WidgetStyle {
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        font = c.enumValue(.font, FontChoice.default)
        weight = c.enumValue(.weight, WeightChoice.bold)
        primarySize = clamp(c.double(.primarySize, 44), 16, 76)
        secondarySize = clamp(c.double(.secondarySize, 14), 10, 24)
        eyebrowSize = clamp(c.double(.eyebrowSize, 12), 9, 18)
        textColor = normalizedHex(c.optionalString(.textColor), fallback: "#FFFFFF")
        secondaryColor = normalizedHex(c.optionalString(.secondaryColor), fallback: "#FFFFFF")
        secondaryOpacity = clamp(c.double(.secondaryOpacity, 0.7), 0.2, 1)
        accentColor = normalizedHex(c.optionalString(.accentColor), fallback: "#FFFFFF")
        hAlign = c.enumValue(.hAlign, HAlign.leading)
        vAlign = c.enumValue(.vAlign, VAlign.center)
        decoration = c.enumValue(.decoration, Decoration.none)
        uppercaseEyebrow = c.bool(.uppercaseEyebrow, true)
        inset = clamp(c.double(.inset, 16), 8, 28)
        offsetX = clamp(c.double(.offsetX, 0), -24, 24)
        offsetY = clamp(c.double(.offsetY, 0), -24, 24)
        spacing = clamp(c.double(.spacing, 0), 0, 12)
        letterSpacing = clamp(c.double(.letterSpacing, 0), -2, 8)
        lineHeight = clamp(c.double(.lineHeight, 1.05), 0.8, 1.6)
        textOpacity = clamp(c.double(.textOpacity, 1), 0.2, 1)
        textShadow = c.bool(.textShadow, false)
        shadowColor = normalizedHex(c.optionalString(.shadowColor), fallback: "#000000")
        shadowBlur = clamp(c.double(.shadowBlur, 4), 0, 16)
        outlineWidth = clamp(c.double(.outlineWidth, 0), 0, 4)
        outlineColor = normalizedHex(c.optionalString(.outlineColor), fallback: "#000000")
        borderWidth = clamp(c.double(.borderWidth, 0), 0, 8)
        borderColor = normalizedHex(c.optionalString(.borderColor), fallback: accentColor)
    }
}

extension WidgetBackground {
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        type = c.enumValue(.type, BackgroundType.solid)
        color1 = normalizedHex(c.optionalString(.color1), fallback: "#1C1C1E")
        color2 = normalizedHex(c.optionalString(.color2), fallback: "#1C1C1E")
        angle = clamp(c.double(.angle, 0), 0, 360)
        imageAssetId = c.optionalString(.imageAssetId)
        imageDim = clamp(c.double(.imageDim, 0), 0, 0.8)
    }
}

extension WidgetForeground {
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        imageAssetId = c.optionalString(.imageAssetId)
        fit = c.enumValue(.fit, ImageFit.fill)
        opacity = clamp(c.double(.opacity, 1), 0.1, 1)
        caption = c.string(.caption, "", max: 40)
        underlay = c.bool(.underlay, false)
        dim = clamp(c.double(.dim, 0), 0, 0.8)
        focusX = clamp(c.double(.focusX, 0.5), 0, 1)
        focusY = clamp(c.double(.focusY, 0.5), 0, 1)
        zoom = clamp(c.double(.zoom, 1), 1, 3)
    }
}

extension WidgetOptions {
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        keepBackgroundInCarPlay = c.bool(.keepBackgroundInCarPlay, false)
        contentMarginsDisabled = c.bool(.contentMarginsDisabled, false)
    }
}

// MARK: - Calques (types composés)

enum LayerType: String, Codable, Hashable { case text, shape, image, weather, battery, calendar, analog }
enum LayerShape: String, Codable, Hashable { case rect, circle, ring, line }
enum BatteryStyle: String, Codable, Hashable { case ring, bar, text }
enum TemperatureUnit: String, Codable, Hashable { case C, F }

struct LayerShadow: Codable, Hashable {
    var on = false
    var color = "#000000"
    var blur: Double = 4
    var x: Double = 0
    var y: Double = 1

    enum CodingKeys: String, CodingKey { case on, color, blur, x, y }
}

struct LayerOutline: Codable, Hashable {
    var on = false
    var color = "#000000"
    var width: Double = 1

    enum CodingKeys: String, CodingKey { case on, color, width }
}

/// Calque d'un type composé. Repère : le widget de référence de 170 × 170 pt, origine en haut à gauche.
/// Champs à plat (comme le JSON du studio) : seuls ceux du type du calque sont utilisés.
/// Bornes identiques à SC.schema.normalizeLayer (assets/js/data/schema.js).
struct WidgetLayer: Codable, Hashable, Identifiable {
    static let maxCount = 12

    var id = "ly"
    var name = "Calque"
    var type: LayerType = .text
    var x: Double = 20
    var y: Double = 20
    var w: Double = 130
    var h: Double = 40
    var hidden = false
    var locked = false
    var opacity: Double = 1
    // Texte, météo, batterie
    var text = ""
    var font: FontChoice = .default
    var weight: WeightChoice = .bold
    var size: Double = 20
    var color = "#FFFFFF"
    var align: HAlign = .leading
    var vAlign: VAlign = .center
    var letterSpacing: Double = 0
    var lineHeight: Double = 1.1
    var uppercase = false
    /// Date cible du jeton {compte} (« AAAA-MM-JJ ») ; vide : date du compte à rebours de la spec.
    var target = ""
    var shadow = LayerShadow()
    var outline = LayerOutline()
    // Forme
    var shape: LayerShape = .rect
    var fill = "#FFFFFF"
    var fillOpacity: Double = 1
    var stroke = "#FFFFFF"
    var strokeWidth: Double = 0
    var radius: Double = 0
    // Image
    var assetId: String? = nil
    var fit: ImageFit = .fit
    // Météo
    var place = ""
    var lat: Double = 48.8566
    var lon: Double = 2.3522
    var unit: TemperatureUnit = .C
    var showIcon = true
    var showCondition = true
    var showPlace = true
    var accent = "#FFD60A"
    // Batterie
    var style: BatteryStyle = .ring
    var showLabel = true
    // Calendrier, horloge
    var title = ""
    var dial: DialStyle = .ticks

    enum CodingKeys: String, CodingKey {
        case id, name, type, x, y, w, h, hidden, locked, opacity
        case text, font, weight, size, color, align, vAlign, letterSpacing, lineHeight, uppercase, target, shadow, outline
        case shape, fill, fillOpacity, stroke, strokeWidth, radius
        case assetId, fit
        case place, lat, lon, unit, showIcon, showCondition, showPlace, accent
        case style, showLabel
        case title, dial
    }

    init() {}

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        guard let raw = try? c.decode(String.self, forKey: .type) else {
            throw DecodingError.dataCorruptedError(forKey: .type, in: c, debugDescription: "Calque sans type")
        }
        type = LayerType(rawValue: raw) ?? .text
        id = c.string(.id, "ly", max: 40)
        name = c.string(.name, "Calque", max: 40)
        w = clamp(c.double(.w, 60), 4, 170)
        h = clamp(c.double(.h, 40), 2, 170)
        x = clamp(c.double(.x, 0), -w + 4, 166)
        y = clamp(c.double(.y, 0), -h + 2, 168)
        hidden = c.bool(.hidden, false)
        locked = c.bool(.locked, false)
        opacity = clamp(c.double(.opacity, 1), 0.05, 1)
        switch type {
        case .text:
            text = c.string(.text, "", max: 80)
            font = c.enumValue(.font, FontChoice.default)
            weight = c.enumValue(.weight, WeightChoice.bold)
            size = clamp(c.double(.size, 20), 8, 96)
            color = normalizedHex(c.optionalString(.color), fallback: "#FFFFFF")
            align = c.enumValue(.align, HAlign.leading)
            vAlign = c.enumValue(.vAlign, VAlign.center)
            letterSpacing = clamp(c.double(.letterSpacing, 0), -2, 10)
            lineHeight = clamp(c.double(.lineHeight, 1.1), 0.8, 1.8)
            uppercase = c.bool(.uppercase, false)
            let t = c.string(.target, "", max: 10)
            target = t.range(of: #"^\d{4}-\d{2}-\d{2}$"#, options: .regularExpression) != nil ? t : ""
            if let s = try? c.decodeIfPresent(LayerShadow.self, forKey: .shadow) {
                shadow = LayerShadow(on: s.on, color: normalizedHex(s.color, fallback: "#000000"),
                                     blur: clamp(s.blur, 0, 16), x: clamp(s.x, -8, 8), y: clamp(s.y, -8, 8))
            }
            if let o = try? c.decodeIfPresent(LayerOutline.self, forKey: .outline) {
                outline = LayerOutline(on: o.on, color: normalizedHex(o.color, fallback: "#000000"), width: clamp(o.width, 0.5, 4))
            }
        case .shape:
            shape = c.enumValue(.shape, LayerShape.rect)
            fill = normalizedHex(c.optionalString(.fill), fallback: "#FFFFFF")
            fillOpacity = clamp(c.double(.fillOpacity, 1), 0, 1)
            stroke = normalizedHex(c.optionalString(.stroke), fallback: "#FFFFFF")
            strokeWidth = clamp(c.double(.strokeWidth, 0), 0, 12)
            radius = clamp(c.double(.radius, 0), 0, 85)
        case .image:
            assetId = c.optionalString(.assetId)
            fit = c.enumValue(.fit, ImageFit.fit)
            radius = clamp(c.double(.radius, 0), 0, 85)
        case .weather:
            place = c.string(.place, "", max: 32)
            lat = clamp(c.double(.lat, 48.8566), -90, 90)
            lon = clamp(c.double(.lon, 2.3522), -180, 180)
            unit = c.enumValue(.unit, TemperatureUnit.C)
            showIcon = c.bool(.showIcon, true)
            showCondition = c.bool(.showCondition, true)
            showPlace = c.bool(.showPlace, true)
            size = clamp(c.double(.size, 40), 12, 90)
            color = normalizedHex(c.optionalString(.color), fallback: "#FFFFFF")
            accent = normalizedHex(c.optionalString(.accent), fallback: "#FFD60A")
            font = c.enumValue(.font, FontChoice.rounded)
            weight = c.enumValue(.weight, WeightChoice.bold)
            align = c.enumValue(.align, HAlign.leading)
        case .battery:
            style = c.enumValue(.style, BatteryStyle.ring)
            showLabel = c.bool(.showLabel, true)
            size = clamp(c.double(.size, 22), 10, 60)
            color = normalizedHex(c.optionalString(.color), fallback: "#FFFFFF")
            accent = normalizedHex(c.optionalString(.accent), fallback: "#30D158")
            font = c.enumValue(.font, FontChoice.rounded)
            weight = c.enumValue(.weight, WeightChoice.bold)
        case .calendar:
            color = normalizedHex(c.optionalString(.color), fallback: "#FFFFFF")
            accent = normalizedHex(c.optionalString(.accent), fallback: "#FF453A")
            title = c.string(.title, "", max: 24)
            font = c.enumValue(.font, FontChoice.default)
        case .analog:
            color = normalizedHex(c.optionalString(.color), fallback: "#FFFFFF")
            accent = normalizedHex(c.optionalString(.accent), fallback: "#FF9F0A")
            dial = c.enumValue(.dial, DialStyle.ticks)
        }
    }
}

extension LayerShadow {
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        on = c.bool(.on, false)
        color = c.string(.color, "#000000", max: 9)
        blur = c.double(.blur, 4)
        x = c.double(.x, 0)
        y = c.double(.y, 1)
    }
}

extension LayerOutline {
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        on = c.bool(.on, false)
        color = c.string(.color, "#000000", max: 9)
        width = c.double(.width, 1)
    }
}

// MARK: - Pack « .studiocarplay »

/// Chaîne tolérante : accepte un nombre ou une chaîne JSON (ex. numéro de commande).
struct LossyString: Codable, Hashable {
    var value: String
    init(_ value: String) { self.value = value }
    init(from decoder: Decoder) throws {
        let c = try decoder.singleValueContainer()
        if let i = try? c.decode(Int.self) { value = String(i) }
        else if let d = try? c.decode(Double.self) { value = String(Int(d)) }
        else { value = try c.decode(String.self) }
    }
    func encode(to encoder: Encoder) throws {
        var c = encoder.singleValueContainer()
        try c.encode(value)
    }
}

struct DesignPack: Decodable {
    struct Order: Decodable { var id: String?; var number: LossyString? }
    struct Client: Decodable { var id: String?; var name: String? }
    struct Design: Decodable { var id: String; var name: String?; var updatedAt: String?; var spec: WidgetSpec }
    struct Asset: Decodable { var mime: String?; var width: Int?; var height: Int?; var data: String }
    /// Présent quand le pack est un thème : collection de designs assortis, dans l'ordre des emplacements.
    struct Theme: Decodable { var id: String?; var name: String?; var tagline: String?; var designIds: [String]? }

    var format: String
    var version: Int
    var locale: String?
    var createdAt: String?
    var studio: String?
    var order: Order?
    var client: Client?
    var designs: [Design]
    var assets: [String: Asset]?
    var theme: Theme?
}

// MARK: - Bibliothèque locale (conteneur App Group)

struct StoredDesign: Codable, Identifiable, Hashable {
    var id: String
    var name: String
    var spec: WidgetSpec
    var updatedAt: String?
    var importedAt: Date
    var locale: String
    var studio: String?
    var clientName: String?
    var orderNumber: String?
    /// Thème d'origine (pack « thème ») et position dans ce thème. Optionnels : bibliothèques antérieures compatibles.
    var themeID: String? = nil
    var themeName: String? = nil
    var themeIndex: Int? = nil

    var subtitle: String {
        var parts: [String] = [spec.content.kind.label]
        if let t = themeName, !t.isEmpty { parts.append(t) }
        if let c = clientName, !c.isEmpty { parts.append(c) }
        if let n = orderNumber, !n.isEmpty { parts.append("CMD-\(n)") }
        return parts.joined(separator: " · ")
    }
}

/// Emplacements que les widgets « Emplacement 1 à 3 » et « Fond conservé » affichent.
/// L'attribution se fait dans l'app : elle ne dépend pas de la configuration du widget,
/// que CarPlay ne permet pas forcément de modifier depuis l'écran de la voiture.
enum Slot: Int, CaseIterable, Identifiable {
    case one = 0, two, three, opaque
    var id: Int { rawValue }
    var title: String {
        switch self {
        case .one: return "Emplacement 1"
        case .two: return "Emplacement 2"
        case .three: return "Emplacement 3"
        case .opaque: return "Fond conservé"
        }
    }
    var widgetName: String { "Studio · \(title)" }
}

/// Designs d'un même thème, dans l'ordre des emplacements 1, 2, 3.
struct ThemeGroup: Identifiable, Hashable {
    let id: String
    var name: String
    var designs: [StoredDesign]

    /// Designs attribués par « Appliquer le thème » aux emplacements 1 à 3.
    var slotDesigns: [StoredDesign] { Array(designs.prefix(3)) }
}

/// Route de navigation vers la fiche d'un thème.
struct ThemeRoute: Hashable { let id: String }

struct DesignLibrary: Codable {
    var designs: [StoredDesign] = []
    var slots: [String?] = Array(repeating: nil, count: Slot.allCases.count)

    /// Thèmes importés, déduits des designs (dans l'ordre d'import).
    var themes: [ThemeGroup] {
        var order: [String] = []
        var groups: [String: ThemeGroup] = [:]
        for d in designs {
            guard let tid = d.themeID else { continue }
            if groups[tid] == nil {
                order.append(tid)
                groups[tid] = ThemeGroup(id: tid, name: d.themeName ?? "Thème", designs: [])
            }
            groups[tid]?.designs.append(d)
        }
        return order.compactMap { id in
            guard var g = groups[id] else { return nil }
            g.designs.sort { ($0.themeIndex ?? 0) < ($1.themeIndex ?? 0) }
            return g
        }
    }

    func theme(id: String) -> ThemeGroup? { themes.first { $0.id == id } }

    /// Le thème occupe-t-il actuellement les emplacements 1 à 3 ?
    func isApplied(_ theme: ThemeGroup) -> Bool {
        let numbered: [Slot] = [.one, .two, .three]
        return !theme.designs.isEmpty && zip(numbered, theme.slotDesigns).allSatisfy { slot, d in
            slot.rawValue < slots.count && slots[slot.rawValue] == d.id
        }
    }

    func design(id: String?) -> StoredDesign? {
        guard let id else { return nil }
        return designs.first { $0.id == id }
    }

    func design(in slot: Slot) -> StoredDesign? {
        guard slot.rawValue < slots.count else { return nil }
        return design(id: slots[slot.rawValue])
    }
}
