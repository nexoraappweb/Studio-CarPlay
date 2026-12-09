//  LayerRenderer.swift — Studio CarPlay
//  Rendu SwiftUI des types composés (Météo, Batterie, Bienvenue, Événement, Saisonnier, Logo, Combiné).
//  Même logique que R.drawLayers dans assets/js/engine/widget-render.js :
//  - repère de 170 × 170 pt, chaque calque occupe son cadre x, y, w, h, dessiné dans l'ordre (le premier au fond) ;
//  - textes : jetons dynamiques calculés à l'heure de l'entrée de timeline, 3 lignes au plus, réduction automatique
//    jusqu'à 40 %, interlettrage, interligne, ombre, contour ;
//  - météo et batterie : valeurs réelles fournies par l'extension (WeatherKit, UIDevice) ; sans donnée,
//    « --° » et « --% » sont affichés. Aucune valeur n'est inventée.
//  Différences connues avec l'aperçu web : métriques de police (quelques points), interligne inférieur à 1,2
//  (iOS conserve l'interligne naturel de la police), calendrier et horloge dans un cadre non carré
//  (dessinés dans le plus grand carré centré). La validation finale se fait sur l'iPhone et dans le simulateur CarPlay.

import SwiftUI
import WidgetKit
import UIKit

// MARK: - Données en direct

/// Relevé météo réel (WeatherKit). Température stockée en degrés Celsius.
struct WeatherReading: Hashable, Sendable {
    var temperatureC: Double
    var symbolName: String
    var condition: String
    var date: Date
}

/// Données en direct d'une entrée de timeline. Vide par défaut : les calques affichent alors « --° » et « --% ».
struct LiveData: Hashable, Sendable {
    var weather: [String: WeatherReading] = [:]
    /// Niveau de batterie de l'iPhone (0…1), nil si le système ne le fournit pas.
    var battery: Double? = nil

    static func key(lat: Double, lon: Double) -> String { String(format: "%.3f,%.3f", lat, lon) }
    func weather(for layer: WidgetLayer) -> WeatherReading? { weather[Self.key(lat: layer.lat, lon: layer.lon)] }
}

// MARK: - Jetons dynamiques (même table que R.tokens côté web)

enum LayerText {
    /// Rythme de mise à jour nécessaire à une spec à calques.
    enum Refresh { case minute, daily }

    static let minuteTokens = ["{heure}", "{salutation}"]

    static func refresh(for spec: WidgetSpec) -> Refresh {
        let layers = spec.visibleLayers
        if spec.usesLiveData { return .minute }
        if layers.contains(where: { $0.type == .analog }) { return .minute }
        if layers.contains(where: { l in l.type == .text && minuteTokens.contains(where: { l.text.contains($0) }) }) { return .minute }
        return .daily
    }

    static func salutation(hour h: Int) -> String {
        if h >= 5 && h < 12 { return "Bonjour" }
        if h >= 12 && h < 18 { return "Bon après-midi" }
        if h >= 18 && h < 22 { return "Bonsoir" }
        return "Bonne nuit"
    }

    static func resolve(_ text: String, layer: WidgetLayer, spec: WidgetSpec, at now: Date, locale: Locale) -> String {
        let cal = Calendar.current
        let h = cal.component(.hour, from: now), m = cal.component(.minute, from: now)
        let hh = spec.content.hour12 ? String(h % 12 == 0 ? 12 : h % 12) : String(format: "%02d", h)
        let target = layer.target.isEmpty ? spec.content.countdownTarget : layer.target
        let days = DesignText.daysUntil(target, from: now)
        let map: [(String, String)] = [
            ("{heure}", "\(hh):\(String(format: "%02d", m))"),
            ("{date_longue}", DesignText.formatDate(now, style: .long, locale: locale)),
            ("{date}", DesignText.formatDate(now, style: .weekday, locale: locale)),
            ("{jour}", format(now, "EEEE", locale)),
            ("{mois}", format(now, "MMMM", locale)),
            ("{annee}", format(now, "yyyy", locale)),
            ("{salutation}", salutation(hour: h)),
            ("{compte}", days.map { String(max(0, $0)) } ?? "—"),
        ]
        var out = text
        for (token, value) in map { out = out.replacingOccurrences(of: token, with: value) }
        return layer.uppercase ? out.uppercased(with: locale) : out
    }

    private static func format(_ date: Date, _ pattern: String, _ locale: Locale) -> String {
        let f = DateFormatter()
        f.locale = locale
        f.dateFormat = pattern
        return f.string(from: date)
    }
}

// MARK: - Texte avec effets (ombre, contour)

/// Effets de texte : ombre portée et contour (8 copies décalées, comme le trait du canvas côté web).
struct TextFX: Hashable {
    var shadow = false
    var shadowColor = "#000000"
    var shadowBlur: Double = 4
    var shadowX: Double = 0
    var shadowY: Double = 1
    var outlineWidth: Double = 0
    var outlineColor = "#000000"

    static let none = TextFX()

    init() {}

    init(layer l: WidgetLayer) {
        shadow = l.shadow.on
        shadowColor = l.shadow.color
        shadowBlur = l.shadow.blur
        shadowX = l.shadow.x
        shadowY = l.shadow.y
        outlineWidth = l.outline.on ? l.outline.width : 0
        outlineColor = l.outline.color
    }

    init(style st: WidgetStyle) {
        shadow = st.textShadow
        shadowColor = st.shadowColor
        shadowBlur = st.shadowBlur
        outlineWidth = st.outlineWidth
        outlineColor = st.outlineColor
    }
}

struct EffectText: View {
    let text: Text
    let color: Color
    var fx = TextFX.none
    var lineLimit = 1
    var alignment: TextAlignment = .leading
    var minimumScale: CGFloat = 0.5
    var lineSpacing: CGFloat = 0

    private func styled(_ t: Text) -> some View {
        t.lineLimit(lineLimit)
            .multilineTextAlignment(alignment)
            .minimumScaleFactor(minimumScale)
            .lineSpacing(lineSpacing)
    }

    private var stack: some View {
        ZStack {
            if fx.outlineWidth > 0 {
                let w = CGFloat(fx.outlineWidth)
                ForEach(0..<8, id: \.self) { i in
                    let a = Double(i) * .pi / 4
                    styled(text.foregroundStyle(Color(hex: fx.outlineColor)))
                        .offset(x: CGFloat(cos(a)) * w, y: CGFloat(sin(a)) * w)
                }
            }
            styled(text.foregroundStyle(color))
        }
    }

    var body: some View {
        if fx.shadow {
            stack.shadow(color: Color(hex: fx.shadowColor), radius: CGFloat(fx.shadowBlur) / 2,
                         x: CGFloat(fx.shadowX), y: CGFloat(fx.shadowY))
        } else {
            stack
        }
    }
}

// MARK: - Calques

struct LayersView: View {
    let spec: WidgetSpec
    let images: DesignImages
    let date: Date
    let locale: Locale
    var live = LiveData()

    var body: some View {
        ZStack(alignment: .topLeading) {
            ForEach(Array(spec.visibleLayers.enumerated()), id: \.offset) { _, layer in
                LayerView(layer: layer, spec: spec, images: images, date: date, locale: locale, live: live)
                    .frame(width: layer.w, height: layer.h)
                    .opacity(layer.opacity)
                    .position(x: layer.x + layer.w / 2, y: layer.y + layer.h / 2)
            }
        }
        .frame(width: DesignMetrics.side, height: DesignMetrics.side)
        .accessibilityElement(children: .combine)
    }
}

struct LayerView: View {
    let layer: WidgetLayer
    let spec: WidgetSpec
    let images: DesignImages
    let date: Date
    let locale: Locale
    let live: LiveData

    var body: some View {
        switch layer.type {
        case .text: textLayer
        case .shape: shapeLayer
        case .image: imageLayer
        case .weather: WeatherLayerView(layer: layer, reading: live.weather(for: layer))
        case .battery: BatteryLayerView(layer: layer, level: live.battery)
        case .calendar, .analog: dialLayer
        }
    }

    // Texte : lignes explicites (3 au plus), réduction automatique jusqu'à 40 %.
    @ViewBuilder private var textLayer: some View {
        let resolved = LayerText.resolve(layer.text, layer: layer, spec: spec, at: date, locale: locale)
        let lines = resolved.split(separator: "\n", omittingEmptySubsequences: false).prefix(3).joined(separator: "\n")
        if lines.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            Color.clear
        } else {
            EffectText(
                text: Text(verbatim: lines)
                    .font(.system(size: layer.size, weight: layer.weight.fontWeight, design: layer.font.design))
                    .tracking(layer.letterSpacing),
                color: Color(hex: layer.color),
                fx: TextFX(layer: layer),
                lineLimit: 3,
                alignment: layer.align.textAlignment,
                minimumScale: 0.4,
                lineSpacing: max(0, CGFloat(layer.size) * CGFloat(layer.lineHeight - 1.19)))
            .frame(width: layer.w, height: layer.h,
                   alignment: Alignment(horizontal: layer.align.horizontal, vertical: layer.vAlign.vertical))
        }
    }

    // Forme : rectangle arrondi, cercle, anneau, trait (couleur d'accent en mode teinté).
    @ViewBuilder private var shapeLayer: some View {
        let fill = Color(hex: layer.fill).opacity(layer.fillOpacity)
        let stroke = Color(hex: layer.stroke)
        let sw = CGFloat(layer.strokeWidth)
        switch layer.shape {
        case .ring:
            Ellipse()
                .strokeBorder(stroke, lineWidth: layer.strokeWidth > 0 ? max(1, sw) : 3)
                .widgetAccentable()
        case .circle:
            Ellipse()
                .fill(fill)
                .overlay { if sw > 0 { Ellipse().stroke(stroke, lineWidth: sw) } }
                .widgetAccentable()
        case .rect, .line:
            let r = CGFloat(layer.shape == .line ? min(layer.w, layer.h) / 2 : min(layer.radius, layer.w / 2, layer.h / 2))
            RoundedRectangle(cornerRadius: r, style: .circular)
                .fill(fill)
                .overlay { if sw > 0 { RoundedRectangle(cornerRadius: r, style: .circular).stroke(stroke, lineWidth: sw) } }
                .widgetAccentable()
        }
    }

    // Image ou logo : ajustée ou remplie dans le cadre, coins arrondis.
    @ViewBuilder private var imageLayer: some View {
        let shape = RoundedRectangle(cornerRadius: CGFloat(min(layer.radius, layer.w / 2, layer.h / 2)), style: .circular)
        if let id = layer.assetId, let img = images.layers[id] {
            let bw = CGFloat(layer.w), bh = CGFloat(layer.h)
            let iw = max(img.size.width, 1), ih = max(img.size.height, 1)
            let k = layer.fit == .fill ? max(bw / iw, bh / ih) : min(bw / iw, bh / ih)
            Image(uiImage: img)
                .resizable()
                .widgetAccentedRenderingMode(.desaturated)
                .frame(width: iw * k, height: ih * k)
                .frame(width: layer.w, height: layer.h)
                .clipShape(shape)
        } else {
            ZStack {
                RoundedRectangle(cornerRadius: CGFloat(min(layer.radius, 12)), style: .circular)
                    .strokeBorder(style: StrokeStyle(lineWidth: 1, dash: [4, 4]))
                Text("Image").font(.system(size: 10, weight: .semibold))
            }
            .foregroundStyle(Color.white.opacity(0.45))
        }
    }

    // Calendrier et horloge : la mise en page des types classiques, dans le plus grand carré du cadre.
    private var dialLayer: some View {
        let s = CGFloat(max(min(layer.w, layer.h), 1)) / DesignMetrics.side
        var fake = spec
        fake.layers = []
        fake.content.kind = layer.type == .calendar ? .calendar : .analog
        fake.content.eyebrow = layer.type == .calendar ? layer.title : ""
        fake.content.dial = layer.dial
        fake.content.showDate = false
        fake.foreground.underlay = false
        fake.options.contentMarginsDisabled = true
        fake.style.font = layer.font
        fake.style.textColor = layer.color
        fake.style.secondaryColor = layer.color
        fake.style.accentColor = layer.accent
        fake.style.hAlign = .center
        fake.style.vAlign = .center
        fake.style.decoration = .none
        fake.style.offsetX = 0
        fake.style.offsetY = 0
        fake.style.borderWidth = 0
        // Tailles calculées dans le repère du calque (comme le web), ramenées au repère de 170 pt avant mise à l'échelle.
        fake.style.eyebrowSize = max(8, min(12, layer.w / 14)) / Double(s)
        fake.style.secondarySize = max(8, min(14, layer.w / 12)) / Double(s)
        return DesignLayout(spec: fake, images: DesignImages(), date: date, locale: locale)
            .frame(width: DesignMetrics.side, height: DesignMetrics.side)
            .scaleEffect(s)
            .frame(width: layer.w, height: layer.h)
    }
}

// MARK: - Météo

/// Pictogramme, température, condition, lieu. Sans relevé réel : pictogramme neutre, « --° », « Météo indisponible ».
struct WeatherLayerView: View {
    let layer: WidgetLayer
    let reading: WeatherReading?

    private var accessibilityText: String {
        guard let r = reading else { return "Météo indisponible" }
        return [temperature, r.condition, layer.place].filter { !$0.isEmpty }.joined(separator: ", ")
    }

    private var temperature: String {
        guard let r = reading else { return "--°" }
        let v = layer.unit == .F ? r.temperatureC * 9 / 5 + 32 : r.temperatureC
        return "\(Int(v.rounded()))°"
    }

    var body: some View {
        let size = CGFloat(layer.size)
        let iconH = layer.showIcon ? size * 0.72 : 0
        let tempH = size * 1.02
        let condSize = max(9, size * 0.3), condH = layer.showCondition ? condSize * 1.3 : 0
        let placeSize = max(8, size * 0.27), showPlace = layer.showPlace && !layer.place.isEmpty
        let placeH = showPlace ? placeSize * 1.3 : 0
        let total = iconH + tempH + condH + placeH
        let k = min(1, CGFloat(layer.h) / max(total, 1))
        let rowAlign = Alignment(horizontal: layer.align.horizontal, vertical: .center)
        let color = Color(hex: layer.color)
        VStack(alignment: layer.align.horizontal, spacing: 0) {
            if layer.showIcon {
                Image(systemName: reading?.symbolName ?? "cloud")
                    .font(.system(size: iconH * k * 0.8, weight: .medium))
                    .foregroundStyle(Color(hex: layer.accent))
                    .frame(width: layer.w, height: iconH * k, alignment: rowAlign)
                    .widgetAccentable()
            }
            Text(verbatim: temperature)
                .font(.system(size: size * k, weight: layer.weight.fontWeight, design: layer.font.design))
                .foregroundStyle(color)
                .lineLimit(1)
                .minimumScaleFactor(0.4)
                .frame(width: layer.w, height: tempH * k, alignment: rowAlign)
            if layer.showCondition {
                Text(verbatim: reading?.condition ?? "Météo indisponible")
                    .font(.system(size: condSize * k, weight: .semibold, design: layer.font.design))
                    .foregroundStyle(color.opacity(0.85))
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                    .frame(width: layer.w, height: condH * k, alignment: rowAlign)
            }
            if showPlace {
                Text(verbatim: layer.place)
                    .font(.system(size: placeSize * k, weight: .medium, design: layer.font.design))
                    .foregroundStyle(color.opacity(0.65))
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                    .frame(width: layer.w, height: placeH * k, alignment: rowAlign)
            }
        }
        .frame(width: layer.w, height: layer.h)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(verbatim: accessibilityText))
    }
}

// MARK: - Batterie

/// Niveau de batterie de l'iPhone (jamais celui du véhicule). Sans valeur du système : « --% » et anneau vide.
struct BatteryLayerView: View {
    let layer: WidgetLayer
    let level: Double?

    private var label: String { level.map { "\(Int(($0 * 100).rounded())) %" } ?? "--%" }
    private var font: (CGFloat, Font.Weight) -> Font {
        { size, weight in .system(size: size, weight: weight, design: layer.font.design) }
    }

    var body: some View {
        let color = Color(hex: layer.color), accent = Color(hex: layer.accent)
        Group {
            switch layer.style {
            case .ring:
                let r = CGFloat(min(layer.w, layer.h)) / 2, lw = max(2, r * 0.16)
                let f = min(CGFloat(layer.size), r * 0.75)
                ZStack {
                    Circle().inset(by: lw / 2).stroke(accent.opacity(0.25), lineWidth: lw)
                    if let level {
                        Circle().inset(by: lw / 2)
                            .trim(from: 0, to: CGFloat(level))
                            .stroke(accent, style: StrokeStyle(lineWidth: lw, lineCap: .round))
                            .rotationEffect(.degrees(-90))
                            .widgetAccentable()
                    }
                    VStack(spacing: 0) {
                        Text(verbatim: label).font(font(f, layer.weight.fontWeight))
                            .foregroundStyle(color).lineLimit(1).minimumScaleFactor(0.4)
                        if layer.showLabel {
                            Text("iPhone").font(font(max(7, f * 0.42), .semibold))
                                .foregroundStyle(color.opacity(0.7)).lineLimit(1)
                        }
                    }
                    .frame(width: max(1, (r - lw) * 1.6))
                }
                .frame(width: r * 2, height: r * 2)
            case .bar:
                let bh = CGFloat(min(layer.h * 0.32, 24)), lw = CGFloat(layer.w), lh = CGFloat(layer.h)
                VStack(alignment: .leading, spacing: 0) {
                    Text(verbatim: label)
                        .font(font(max(6, min(CGFloat(layer.size), lh - bh - 4)), layer.weight.fontWeight))
                        .foregroundStyle(color).lineLimit(1).minimumScaleFactor(0.4)
                        .frame(width: lw, height: max(1, lh - bh - (layer.showLabel ? 0 : 2)), alignment: .leading)
                    ZStack(alignment: .leading) {
                        Capsule().inset(by: 0.75).stroke(color.opacity(0.45), lineWidth: 1.5)
                        if let level {
                            Capsule().fill(accent)
                                .frame(width: max(bh - 6, (lw - 6) * CGFloat(level)), height: max(1, bh - 6))
                                .padding(.leading, 3)
                                .widgetAccentable()
                        }
                    }
                    .frame(width: lw, height: bh)
                }
                .frame(width: lw, height: lh, alignment: .top)
            case .text:
                let f = min(CGFloat(layer.size), CGFloat(layer.h) * (layer.showLabel ? 0.62 : 0.9))
                VStack(spacing: 0) {
                    Text(verbatim: label).font(font(f, layer.weight.fontWeight))
                        .foregroundStyle(color).lineLimit(1).minimumScaleFactor(0.4)
                    if layer.showLabel {
                        Text("Batterie iPhone").font(font(max(7, f * 0.38), .semibold))
                            .foregroundStyle(color.opacity(0.7)).lineLimit(1).minimumScaleFactor(0.5)
                    }
                }
                .frame(width: layer.w, height: layer.h)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(verbatim: level == nil ? "Batterie de l’iPhone : niveau indisponible" : "Batterie de l’iPhone : " + label))
    }
}
