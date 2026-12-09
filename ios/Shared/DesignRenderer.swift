//  DesignRenderer.swift — Studio CarPlay
//  Rendu SwiftUI d'une spec « studiocarplay.widget/1 ».
//  Il reproduit la mise en page du moteur web (assets/js/engine/widget-render.js) :
//  espace de référence de 170 × 170 pt (widget systemSmall), marges de 16 pt,
//  ZStack { décor ; VStack { surtitre ; principal ; trait ; secondaire } }, arrière-plan via containerBackground.
//  Le bloc de 170 pt est mis à l'échelle de la taille réelle du widget : l'aperçu du studio et le widget
//  ont donc la même composition. Les métriques de police diffèrent légèrement entre navigateur et iOS
//  (quelques points) : la validation finale se fait dans le simulateur CarPlay.

import SwiftUI
import WidgetKit
import UIKit

enum DesignMetrics {
    static let side: CGFloat = 170
    static let radius: CGFloat = 23
    static let margin: CGFloat = 16
}

// MARK: - Couleurs, polices, alignements

enum DesignColor {
    /// Composantes RVB (0…1) de « #RRGGBB » ou « #RGB ».
    static func components(_ hex: String) -> (r: Double, g: Double, b: Double) {
        var s = hex.trimmingCharacters(in: .whitespacesAndNewlines)
        if s.hasPrefix("#") { s.removeFirst() }
        if s.count == 3 { s = s.map { "\($0)\($0)" }.joined() }
        let v = UInt64(s.prefix(6), radix: 16) ?? 0xFFFFFF
        return (Double((v >> 16) & 0xFF) / 255, Double((v >> 8) & 0xFF) / 255, Double(v & 0xFF) / 255)
    }

    /// Noir ou blanc, selon le meilleur contraste WCAG sur la couleur donnée (même règle que R.onColor côté web).
    static func onColor(_ hex: String) -> Color {
        let c = components(hex)
        func lin(_ x: Double) -> Double { x <= 0.03928 ? x / 12.92 : pow((x + 0.055) / 1.055, 2.4) }
        let l = 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b)
        return (l + 0.05) / 0.05 > 1.05 / (l + 0.05) ? .black : .white
    }
}

extension Color {
    /// Couleur à partir de « #RRGGBB » ou « #RGB ».
    init(hex: String) {
        let c = DesignColor.components(hex)
        self.init(.sRGB, red: c.r, green: c.g, blue: c.b, opacity: 1)
    }
}

extension FontChoice {
    var design: Font.Design {
        switch self {
        case .default: return .default
        case .rounded: return .rounded
        case .serif: return .serif
        case .monospaced: return .monospaced
        }
    }
}

extension WeightChoice {
    /// Graisse des jours du calendrier : plafonnée à « demi-gras » pour rester lisible en petit.
    var dayWeight: Font.Weight {
        switch self {
        case .regular: return .regular
        case .medium: return .medium
        default: return .semibold
        }
    }

    var fontWeight: Font.Weight {
        switch self {
        case .regular: return .regular
        case .medium: return .medium
        case .semibold: return .semibold
        case .bold: return .bold
        case .heavy: return .heavy
        case .black: return .black
        }
    }
}

extension HAlign {
    var horizontal: HorizontalAlignment {
        switch self {
        case .leading: return .leading
        case .center: return .center
        case .trailing: return .trailing
        }
    }
    var textAlignment: TextAlignment {
        switch self {
        case .leading: return .leading
        case .center: return .center
        case .trailing: return .trailing
        }
    }
}

extension VAlign {
    var vertical: VerticalAlignment {
        switch self {
        case .top: return .top
        case .center: return .center
        case .bottom: return .bottom
        }
    }
}

// MARK: - Contenu textuel (même logique que R.lines côté web)

enum DesignText {
    struct Lines: Equatable {
        var eyebrow = ""
        var primary = ""
        var secondary = ""
    }

    static func lines(for spec: WidgetSpec, at now: Date, locale: Locale = Locale(identifier: "fr_FR")) -> Lines {
        let c = spec.content
        let up: (String) -> String = { spec.style.uppercaseEyebrow ? $0.uppercased(with: locale) : $0 }
        switch c.kind {
        case .time:
            let cal = Calendar.current
            let h = cal.component(.hour, from: now), m = cal.component(.minute, from: now)
            let hh = c.hour12 ? String(h % 12 == 0 ? 12 : h % 12) : String(format: "%02d", h)
            return Lines(eyebrow: c.eyebrow.isEmpty ? "" : up(c.eyebrow),
                         primary: "\(hh):\(String(format: "%02d", m))",
                         secondary: c.showDate ? formatDate(now, style: c.dateStyle, locale: locale) : c.secondary)
        case .date:
            let weekday = format(now, "EEEE", locale)
            let month = format(now, "MMMM", locale)
            return Lines(eyebrow: up(c.eyebrow.isEmpty ? weekday : c.eyebrow),
                         primary: format(now, "d", locale),
                         secondary: c.secondary.isEmpty ? month : c.secondary)
        case .countdown:
            let eyebrow = up(c.eyebrow.isEmpty ? "Événement" : c.eyebrow)
            guard let d = daysUntil(c.countdownTarget, from: now) else {
                return Lines(eyebrow: eyebrow, primary: "—", secondary: "Date à définir")
            }
            if d < 0 { return Lines(eyebrow: eyebrow, primary: "0", secondary: "Terminé") }
            if d == 0 { return Lines(eyebrow: eyebrow, primary: "0", secondary: "C’est aujourd’hui") }
            var unit = c.countdownUnit.isEmpty ? "jours" : c.countdownUnit
            if d == 1 && unit.hasSuffix("s") { unit.removeLast() }
            return Lines(eyebrow: eyebrow, primary: String(d), secondary: unit)
        case .text:
            return Lines(eyebrow: c.eyebrow.isEmpty ? "" : up(c.eyebrow), primary: c.primary, secondary: c.secondary)
        case .calendar:
            let monthYear = format(now, "LLLL yyyy", locale)
            let title = c.eyebrow.isEmpty ? monthYear.prefix(1).uppercased(with: locale) + String(monthYear.dropFirst()) : c.eyebrow
            return Lines(eyebrow: up(title))
        case .analog:
            return Lines(eyebrow: c.eyebrow.isEmpty ? "" : up(c.eyebrow),
                         secondary: c.showDate ? formatDate(now, style: c.dateStyle, locale: locale) : "")
        case .image:
            return Lines()
        case .weather, .battery, .welcome, .event, .seasonal, .logo, .composition:
            // Types composés : le texte vient des calques (LayerText.resolve).
            return Lines()
        }
    }

    /// Initiales des jours, semaine commençant le lundi (comme le studio web).
    static let weekdayInitials = ["L", "M", "M", "J", "V", "S", "D"]

    /// Grille du mois : décalage du 1er (lundi = 0), nombre de jours, de semaines, et quantième du jour.
    struct MonthGrid {
        let offset: Int
        let days: Int
        let rows: Int
        let today: Int

        init(date: Date, calendar: Calendar = .current) {
            let comps = calendar.dateComponents([.year, .month, .day], from: date)
            let first = calendar.date(from: DateComponents(year: comps.year, month: comps.month, day: 1)) ?? date
            offset = (calendar.component(.weekday, from: first) + 5) % 7
            days = calendar.range(of: .day, in: .month, for: date)?.count ?? 30
            rows = (offset + days + 6) / 7
            today = comps.day ?? 1
        }
    }

    /// Angles des aiguilles en degrés, depuis midi, dans le sens horaire.
    static func handAngles(at date: Date, calendar: Calendar = .current) -> (hour: Double, minute: Double) {
        let h = calendar.component(.hour, from: date), m = calendar.component(.minute, from: date)
        return ((Double(h % 12) + Double(m) / 60) / 12 * 360, Double(m) / 60 * 360)
    }

    /// Nombre de jours calendaires entre aujourd'hui et la date cible (« AAAA-MM-JJ »).
    static func daysUntil(_ target: String, from now: Date, calendar: Calendar = .current) -> Int? {
        guard target.count >= 10 else { return nil }
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.timeZone = calendar.timeZone
        f.dateFormat = "yyyy-MM-dd"
        guard let t = f.date(from: String(target.prefix(10))) else { return nil }
        return calendar.dateComponents([.day], from: calendar.startOfDay(for: now), to: calendar.startOfDay(for: t)).day
    }

    static func formatDate(_ date: Date, style: DateStyle, locale: Locale) -> String {
        switch style {
        case .long: return format(date, "d MMMM", locale)
        case .numeric: return format(date, "dd/MM", locale)
        case .weekday: return "\(format(date, "EEE", locale)) \(format(date, "d", locale))"
        }
    }

    private static func format(_ date: Date, _ pattern: String, _ locale: Locale) -> String {
        let f = DateFormatter()
        f.locale = locale
        f.dateFormat = pattern
        return f.string(from: date)
    }
}

// MARK: - Arrière-plan (containerBackground)

struct DesignBackground: View {
    let spec: WidgetSpec
    var image: UIImage? = nil

    static func gradientPoints(angle: Double) -> (start: UnitPoint, end: UnitPoint) {
        let a = angle * .pi / 180
        let dx = sin(a), dy = -cos(a)
        return (UnitPoint(x: 0.5 - dx / 2, y: 0.5 - dy / 2), UnitPoint(x: 0.5 + dx / 2, y: 0.5 + dy / 2))
    }

    var body: some View {
        let bg = spec.background
        switch bg.type {
        case .image:
            if let image {
                GeometryReader { g in
                    Image(uiImage: image)
                        .resizable()
                        .aspectRatio(contentMode: .fill)
                        .frame(width: g.size.width, height: g.size.height)
                        .clipped()
                }
                .overlay { Color.black.opacity(bg.imageDim) }
            } else {
                Color(hex: bg.color1)
            }
        case .gradient:
            LinearGradient(colors: [Color(hex: bg.color1), Color(hex: bg.color2)],
                           startPoint: Self.gradientPoints(angle: bg.angle).start,
                           endPoint: Self.gradientPoints(angle: bg.angle).end)
        case .solid:
            Color(hex: bg.color1)
        }
    }
}

// MARK: - Image cadrée (point de cadrage et zoom)

/// Image mise à l'échelle (remplir ou ajuster), multipliée par le zoom, puis placée selon le point de cadrage :
/// bord gauche à (largeur - largeur dessinée) × focusX. Même formule que drawImage dans widget-render.js.
struct FocusedImage: View {
    let image: UIImage
    let width: CGFloat
    let height: CGFloat
    let fill: Bool
    let foreground: WidgetForeground

    var body: some View {
        let iw = max(image.size.width, 1), ih = max(image.size.height, 1)
        let base = fill ? max(width / iw, height / ih) : min(width / iw, height / ih)
        let k = base * CGFloat(foreground.zoom)
        let dw = iw * k, dh = ih * k
        Image(uiImage: image)
            .resizable()
            .widgetAccentedRenderingMode(.desaturated)
            .frame(width: dw, height: dh)
            .offset(x: (width - dw) * CGFloat(foreground.focusX - 0.5),
                    y: (height - dh) * CGFloat(foreground.focusY - 0.5))
            .frame(width: width, height: height)
            .clipped()
    }
}

// MARK: - Premier plan, mis à l'échelle de la taille réelle

struct DesignCanvas: View {
    let spec: WidgetSpec
    var images = DesignImages()
    var date: Date = Date()
    var locale = Locale(identifier: "fr_FR")
    /// Météo et batterie réelles (extension de widgets) ; vide dans l'app : « --° » et « --% ».
    var live = LiveData()

    var body: some View {
        GeometryReader { geo in
            let side = min(geo.size.width, geo.size.height)
            DesignLayout(spec: spec, images: images, date: date, locale: locale, live: live)
                .frame(width: DesignMetrics.side, height: DesignMetrics.side)
                .scaleEffect(side / DesignMetrics.side)
                .frame(width: geo.size.width, height: geo.size.height)
                .overlay {
                    // Bordure intérieure : suit la forme réelle du widget (iPhone, CarPlay). C'est du contenu : CarPlay la conserve.
                    if spec.style.borderWidth > 0 {
                        ContainerRelativeShape()
                            .strokeBorder(Color(hex: spec.style.borderColor),
                                          lineWidth: CGFloat(spec.style.borderWidth) * side / DesignMetrics.side)
                            .widgetAccentable()
                    }
                }
        }
    }
}

/// Composition dans l'espace de référence 170 × 170 pt.
struct DesignLayout: View {
    let spec: WidgetSpec
    let images: DesignImages
    let date: Date
    let locale: Locale
    var live = LiveData()

    private var st: WidgetStyle { spec.style }
    private var margin: CGFloat { spec.options.contentMarginsDisabled ? 0 : CGFloat(st.inset) }
    /// Décalage fin du contenu (texte, calendrier, horloge), réglé dans Widget Studio.
    private var nudge: CGSize { CGSize(width: st.offsetX, height: st.offsetY) }
    private var area: CGFloat { DesignMetrics.side - 2 * margin }
    private var accent: Color { Color(hex: st.accentColor) }
    private var center: CGFloat { DesignMetrics.side / 2 }

    var body: some View {
        ZStack {
            // Visuel plein cadre derrière le contenu : c'est du contenu, CarPlay le conserve.
            if spec.content.kind != .image, spec.foreground.underlay, let img = images.foreground {
                FocusedImage(image: img, width: DesignMetrics.side, height: DesignMetrics.side,
                             fill: true, foreground: spec.foreground)
                    .opacity(spec.foreground.opacity)
                Color.black.opacity(spec.foreground.dim)
            }
            decoration
            switch spec.content.kind {
            case .image: imageContent
            case .calendar: calendarBlock.offset(nudge)
            case .analog: analogBlock.offset(nudge)
            case .weather, .battery, .welcome, .event, .seasonal, .logo, .composition:
                LayersView(spec: spec, images: images, date: date, locale: locale, live: live)
            default: textBlock.offset(nudge)
            }
        }
        .frame(width: DesignMetrics.side, height: DesignMetrics.side)
    }

    // Calendrier du mois : titre, initiales, grille ; aujourd'hui dans un disque d'accent.
    private var calendarBlock: some View {
        let lines = DesignText.lines(for: spec, at: date, locale: locale)
        let grid = DesignText.MonthGrid(date: date)
        let hs = CGFloat(st.eyebrowSize) + 2, hh = hs * 1.4, wh: CGFloat = 12
        let colW = area / 7
        let rowH = min(colW, (area - hh - wh) / CGFloat(grid.rows))
        let fs = min(rowH * 0.56, 11)
        return VStack(alignment: st.hAlign.horizontal, spacing: 0) {
            Text(lines.eyebrow)
                .font(.system(size: hs, weight: .semibold, design: .default))
                .tracking(0.6)
                .foregroundStyle(accent)
                .lineLimit(1)
                .minimumScaleFactor(0.5)
                .frame(height: hh)
                .widgetAccentable()
            HStack(spacing: 0) {
                ForEach(0..<7, id: \.self) { i in
                    Text(verbatim: DesignText.weekdayInitials[i])
                        .font(.system(size: 8, weight: .semibold, design: .default))
                        .foregroundStyle(Color(hex: st.secondaryColor).opacity(st.secondaryOpacity))
                        .frame(width: colW, height: wh)
                }
            }
            ForEach(0..<grid.rows, id: \.self) { row in
                HStack(spacing: 0) {
                    ForEach(0..<7, id: \.self) { col in
                        dayCell(row * 7 + col - grid.offset + 1, grid: grid, size: fs, width: colW, height: rowH)
                    }
                }
            }
        }
        .frame(width: area, height: area, alignment: Alignment(horizontal: st.hAlign.horizontal, vertical: st.vAlign.vertical))
    }

    @ViewBuilder private func dayCell(_ day: Int, grid: DesignText.MonthGrid, size: CGFloat, width: CGFloat, height: CGFloat) -> some View {
        if day < 1 || day > grid.days {
            Color.clear.frame(width: width, height: height)
        } else if day == grid.today {
            Text(verbatim: String(day))
                .font(.system(size: size, weight: .bold, design: st.font.design))
                .foregroundStyle(DesignColor.onColor(st.accentColor))
                .frame(width: width, height: height)
                .background {
                    Circle()
                        .fill(accent)
                        .frame(width: min(width, height) * 0.92, height: min(width, height) * 0.92)
                        .widgetAccentable()
                }
        } else {
            Text(verbatim: String(day))
                .font(.system(size: size, weight: st.weight.dayWeight, design: st.font.design))
                .foregroundStyle(Color(hex: st.textColor))
                .frame(width: width, height: height)
        }
    }

    // Horloge à aiguilles : cadran, surtitre, date, aiguilles (mises à jour chaque minute par la timeline).
    private var analogBlock: some View {
        let lines = DesignText.lines(for: spec, at: date, locale: locale)
        let r = area / 2
        let angles = DesignText.handAngles(at: date)
        let hands = Color(hex: st.textColor)
        return ZStack {
            dial(radius: r, color: Color(hex: st.secondaryColor))
                .opacity(st.secondaryOpacity)
            if !lines.eyebrow.isEmpty {
                Text(lines.eyebrow)
                    .font(.system(size: st.eyebrowSize, weight: .semibold, design: .default))
                    .tracking(0.6)
                    .foregroundStyle(accent)
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                    .frame(width: r * 1.1)
                    .offset(y: -r * 0.42)
                    .widgetAccentable()
            }
            if !lines.secondary.isEmpty {
                Text(lines.secondary)
                    .font(.system(size: st.secondarySize, weight: .medium, design: st.font.design))
                    .foregroundStyle(Color(hex: st.secondaryColor).opacity(st.secondaryOpacity))
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                    .frame(width: r * 1.1)
                    .offset(y: r * 0.42)
            }
            capsule(width: 5, from: r * 0.5, length: r * 0.5 + 2.5, angle: angles.hour, color: hands)
            capsule(width: 3.5, from: r * 0.78, length: r * 0.78 + 1.75, angle: angles.minute, color: hands)
            Circle().fill(accent).frame(width: 8, height: 8).widgetAccentable()
        }
        .frame(width: DesignMetrics.side, height: DesignMetrics.side)
    }

    /// Bâtonnet arrondi partant du centre (même géométrie que la fonction capsule du moteur web).
    private func capsule(width: CGFloat, from: CGFloat, length: CGFloat, angle: Double, color: Color) -> some View {
        Capsule()
            .fill(color)
            .frame(width: width, height: length)
            .offset(y: -from + length / 2)
            .rotationEffect(.degrees(angle))
    }

    private func dot(radius: CGFloat, at distance: CGFloat, angle: Double, color: Color) -> some View {
        let t = angle * .pi / 180
        return Circle()
            .fill(color)
            .frame(width: radius * 2, height: radius * 2)
            .offset(x: CGFloat(sin(t)) * distance, y: -CGFloat(cos(t)) * distance)
    }

    @ViewBuilder private func dial(radius r: CGFloat, color: Color) -> some View {
        ZStack {
            ForEach(0..<12, id: \.self) { i in
                let major = i % 3 == 0
                let a = Double(i) * 30
                switch spec.content.dial {
                case .ticks:
                    capsule(width: major ? 3 : 1.6, from: r - 2, length: major ? 9 : 5, angle: a, color: color)
                case .numbers:
                    if major {
                        let k = r - CGFloat(st.secondarySize) * 0.85
                        Text(verbatim: String(i == 0 ? 12 : i))
                            .font(.system(size: st.secondarySize, weight: .semibold, design: st.font.design))
                            .foregroundStyle(color)
                            .offset(x: CGFloat(sin(a * .pi / 180)) * k, y: -CGFloat(cos(a * .pi / 180)) * k)
                    } else {
                        dot(radius: 1.5, at: r - 4, angle: a, color: color)
                    }
                case .minimal:
                    if major { dot(radius: 2.5, at: r - 4, angle: a, color: color) }
                }
            }
        }
        .frame(width: DesignMetrics.side, height: DesignMetrics.side)
    }

    // Décor : anneau, cadre ou point (couleur d'accent, accentuée en mode teinté).
    @ViewBuilder private var decoration: some View {
        switch st.decoration {
        case .ring:
            Circle()
                .stroke(accent.opacity(0.95), lineWidth: 5)
                .frame(width: DesignMetrics.side - 28, height: DesignMetrics.side - 28)
                .widgetAccentable()
                .position(x: center, y: center)
        case .frame:
            RoundedRectangle(cornerRadius: DesignMetrics.radius - 8, style: .continuous)
                .stroke(accent, lineWidth: 1.5)
                .frame(width: DesignMetrics.side - 16, height: DesignMetrics.side - 16)
                .widgetAccentable()
                .position(x: center, y: center)
        case .dot:
            Circle()
                .fill(accent)
                .frame(width: 8, height: 8)
                .widgetAccentable()
                .position(x: st.hAlign == .trailing ? margin + 4 : margin + area - 4, y: margin + 4)
        case .bar, .none:
            EmptyView()
        }
    }

    // Bloc de texte : surtitre, principal, trait d'accent, secondaire (espacement réglable entre les lignes).
    private var textBlock: some View {
        let lines = DesignText.lines(for: spec, at: date, locale: locale)
        // Ombre et contour : appliqués à toutes les lignes, comme le moteur web.
        let fx = TextFX(style: st)
        // Interligne du texte principal : l'interligne naturel d'iOS vaut environ 1,19 fois la taille.
        let primaryLead = CGFloat(st.primarySize) * CGFloat(st.lineHeight - 1.19)
        return VStack(alignment: st.hAlign.horizontal, spacing: CGFloat(st.spacing)) {
            if !lines.eyebrow.isEmpty {
                EffectText(text: Text(lines.eyebrow)
                            .font(.system(size: st.eyebrowSize, weight: .semibold, design: .default))
                            .tracking(0.6),
                           color: accent, fx: fx)
                    .padding(.vertical, CGFloat(st.eyebrowSize) * 0.03)
                    .widgetAccentable()
            }
            if !lines.primary.isEmpty {
                EffectText(text: Text(lines.primary)
                            .font(.system(size: st.primarySize, weight: st.weight.fontWeight, design: st.font.design))
                            .tracking(st.letterSpacing),
                           color: Color(hex: st.textColor), fx: fx,
                           lineLimit: spec.content.kind == .text ? 2 : 1,
                           alignment: st.hAlign.textAlignment,
                           minimumScale: 0.5,
                           lineSpacing: max(0, primaryLead))
                    .opacity(st.textOpacity)
                    .padding(.vertical, primaryLead / 2)
            }
            if st.decoration == .bar {
                Capsule()
                    .fill(accent)
                    .frame(width: 22, height: 3)
                    .padding(.top, 3)
                    .padding(.bottom, 4)
                    .widgetAccentable()
            }
            if !lines.secondary.isEmpty {
                EffectText(text: Text(lines.secondary)
                            .font(.system(size: st.secondarySize, weight: .medium, design: st.font.design)),
                           color: Color(hex: st.secondaryColor), fx: fx)
                    .opacity(st.secondaryOpacity)
                    .padding(.vertical, CGFloat(st.secondarySize) * 0.055)
            }
        }
        .frame(width: area, height: area,
               alignment: Alignment(horizontal: st.hAlign.horizontal, vertical: st.vAlign.vertical))
    }

    // Visuel au premier plan (visible dans CarPlay, contrairement à l'arrière-plan).
    @ViewBuilder private var imageContent: some View {
        let fg = spec.foreground
        let full = spec.options.contentMarginsDisabled
        let box = full ? DesignMetrics.side : area
        if let img = images.foreground {
            FocusedImage(image: img, width: box, height: box, fill: fg.fit != .fit, foreground: fg)
                .clipShape(RoundedRectangle(cornerRadius: full ? 0 : 8, style: .continuous))
                .opacity(fg.opacity)
        } else {
            ZStack {
                RoundedRectangle(cornerRadius: 8, style: .continuous)
                    .strokeBorder(style: StrokeStyle(lineWidth: 1, dash: [4, 4]))
                Text("Image manquante").font(.system(size: 11, weight: .semibold))
            }
            .foregroundStyle(Color.white.opacity(0.45))
            .frame(width: area, height: area)
        }
        if !fg.caption.isEmpty {
            Text(fg.caption)
                .font(.system(size: st.secondarySize, weight: .semibold, design: st.font.design))
                .foregroundStyle(Color(hex: st.textColor))
                .shadow(color: .black.opacity(0.55), radius: 3)
                .lineLimit(1)
                .minimumScaleFactor(0.5)
                .frame(width: area, alignment: Alignment(horizontal: st.hAlign.horizontal, vertical: .center))
                .position(x: center, y: DesignMetrics.side - margin + 2 - CGFloat(st.secondarySize) * 0.35)
        }
    }
}

// MARK: - Aperçu dans l'app (hors widget)

/// Contexte d'aperçu affiché dans l'app. Il ne remplace pas le rendu réel du widget,
/// qui est fait par le système (iPhone : avec arrière-plan ; CarPlay : arrière-plan retiré).
enum PreviewContext: String, CaseIterable, Identifiable {
    case iPhone = "iPhone"
    case carPlay = "CarPlay"
    var id: String { rawValue }
}

struct DesignPreview: View {
    let design: StoredDesign
    var images = DesignImages()
    var context: PreviewContext = .iPhone
    var date: Date = Date()
    var size: CGFloat = DesignMetrics.side
    var live = LiveData()

    private var showsBackground: Bool { context == .iPhone || design.spec.options.keepBackgroundInCarPlay }
    private var shape: RoundedRectangle {
        RoundedRectangle(cornerRadius: DesignMetrics.radius * size / DesignMetrics.side, style: .continuous)
    }

    var body: some View {
        ZStack {
            if showsBackground {
                DesignBackground(spec: design.spec, image: images.background)
                    .opacity(context == .carPlay ? 0.75 : 1)
            }
            DesignCanvas(spec: design.spec, images: images, date: date, locale: Locale(identifier: design.locale), live: live)
        }
        .frame(width: size, height: size)
        .containerShape(shape)
        .clipShape(shape)
        .overlay {
            if !showsBackground {
                shape.strokeBorder(style: StrokeStyle(lineWidth: 1, dash: [5, 5]))
                    .foregroundStyle(Color.primary.opacity(0.22))
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityLabel("Aperçu \(context.rawValue) de \(design.name)")
    }
}
