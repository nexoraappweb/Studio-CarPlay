//  Views.swift — Studio CarPlay
//  Écrans de l'app : bibliothèque et emplacements, fiche d'un design, guide d'installation.

import SwiftUI

// MARK: - Accueil

struct RootView: View {
    @EnvironmentObject private var model: LibraryModel
    @State private var importing = false
    @State private var showGuide = false
    @State private var path = NavigationPath()

    var body: some View {
        NavigationStack(path: $path) {
            Group {
                if model.library.designs.isEmpty {
                    EmptyLibraryView(importAction: { importing = true }, guideAction: { showGuide = true })
                } else {
                    LibraryList()
                }
            }
            .navigationTitle("Studio CarPlay")
            .navigationDestination(for: String.self) { id in DesignDetailView(designID: id) }
            .navigationDestination(for: ThemeRoute.self) { route in ThemeDetailView(themeID: route.id) }
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Button { showGuide = true } label: { Label("Installation", systemImage: "questionmark.circle") }
                }
                ToolbarItem(placement: .topBarTrailing) {
                    Button { importing = true } label: { Label("Importer", systemImage: "square.and.arrow.down") }
                }
            }
        }
        .fileImporter(isPresented: $importing, allowedContentTypes: [.studioCarPlayPack, .json]) { result in
            switch result {
            case .success(let url): model.importPack(url)
            case .failure(let error): model.alert = AppAlert(title: "Import impossible", message: error.localizedDescription)
            }
        }
        .sheet(isPresented: $showGuide) {
            NavigationStack { InstallGuideView() }
        }
        .alert(model.alert?.title ?? "", isPresented: Binding(get: { model.alert != nil }, set: { if !$0 { model.alert = nil } }), presenting: model.alert) { _ in
            Button("OK", role: .cancel) {}
        } message: { alert in
            Text(alert.message)
        }
        .onChange(of: model.requestedDesignID) { _, id in
            guard let id, model.library.design(id: id) != nil else { return }
            path = NavigationPath([id])
            model.requestedDesignID = nil
        }
    }
}

struct EmptyLibraryView: View {
    let importAction: () -> Void
    let guideAction: () -> Void

    var body: some View {
        ContentUnavailableView {
            Label("Aucun design", systemImage: "square.dashed")
        } description: {
            Text("Ouvrez le fichier « .studiocarplay » reçu de votre studio (AirDrop, Mail ou Fichiers), ou importez-le ici.")
        } actions: {
            Button("Importer un fichier", action: importAction).buttonStyle(.borderedProminent)
            Button("Comment ça marche ?", action: guideAction)
        }
    }
}

struct LibraryList: View {
    @EnvironmentObject private var model: LibraryModel

    var body: some View {
        List {
            if !model.library.themes.isEmpty {
                Section {
                    ForEach(model.library.themes) { theme in ThemeRow(theme: theme) }
                } header: {
                    Text("Thèmes")
                } footer: {
                    Text("« Appliquer le thème » place ses widgets dans les emplacements 1, 2 et 3, dans l’ordre prévu par le studio.")
                }
            }
            Section {
                ForEach(Slot.allCases) { slot in SlotRow(slot: slot) }
            } header: {
                Text("Emplacements des widgets")
            } footer: {
                Text("Chaque widget « Studio · Emplacement » affiche le design choisi ici. Ajoutez-les sur l’iPhone dans Réglages › Général › CarPlay › votre véhicule › Widgets.")
            }
            Section("Designs (\(model.library.designs.count))") {
                ForEach(model.library.designs) { design in
                    NavigationLink(value: design.id) { DesignRow(design: design) }
                }
                .onDelete { offsets in
                    offsets.map { model.library.designs[$0] }.forEach { model.delete($0) }
                }
            }
        }
    }
}

struct SlotRow: View {
    @EnvironmentObject private var model: LibraryModel
    let slot: Slot

    var body: some View {
        Picker(selection: Binding(
            get: { model.slotDesignID(slot) ?? "" },
            set: { model.assign($0.isEmpty ? nil : $0, to: slot) }
        )) {
            Text("Aucun").tag("")
            ForEach(model.library.designs) { d in Text(d.name).tag(d.id) }
        } label: {
            VStack(alignment: .leading, spacing: 2) {
                Text(slot.title)
                if slot == .opaque {
                    Text("Fond conservé dans CarPlay, rendu possiblement atténué")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
            }
        }
    }
}

struct DesignRow: View {
    @EnvironmentObject private var model: LibraryModel
    let design: StoredDesign

    var body: some View {
        HStack(spacing: 14) {
            DesignPreview(design: design, images: model.images(for: design), size: 56)
            VStack(alignment: .leading, spacing: 2) {
                Text(design.name).font(.headline).lineLimit(1)
                Text(design.subtitle).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                let slots = model.slots(showing: design)
                if !slots.isEmpty {
                    Text(slots.map(\.title).joined(separator: ", "))
                        .font(.caption2)
                        .foregroundStyle(.tint)
                }
            }
        }
        .padding(.vertical, 4)
    }
}

// MARK: - Thèmes

/// Un thème dans la bibliothèque : une ligne vers sa fiche, puis une ligne avec le bouton d'application
/// (séparées : dans une List, un bouton et un lien sur la même ligne se déclencheraient ensemble).
struct ThemeRow: View {
    let theme: ThemeGroup

    var body: some View {
        NavigationLink(value: ThemeRoute(id: theme.id)) {
            VStack(alignment: .leading, spacing: 10) {
                ThemeStrip(theme: theme, size: 64)
                VStack(alignment: .leading, spacing: 2) {
                    Text(theme.name).font(.headline).lineLimit(1)
                    Text(theme.designs.count == 1 ? "1 widget" : "\(theme.designs.count) widgets")
                        .font(.caption).foregroundStyle(.secondary)
                }
            }
            .padding(.vertical, 6)
        }
        ApplyThemeButton(theme: theme)
    }
}

/// Aperçus des premiers widgets du thème, côte à côte.
struct ThemeStrip: View {
    @EnvironmentObject private var model: LibraryModel
    let theme: ThemeGroup
    var size: CGFloat = 64

    var body: some View {
        HStack(spacing: 8) {
            ForEach(theme.slotDesigns) { d in
                DesignPreview(design: d, images: model.images(for: d), size: size)
            }
        }
    }
}

struct ApplyThemeButton: View {
    @EnvironmentObject private var model: LibraryModel
    let theme: ThemeGroup

    var body: some View {
        if model.library.isApplied(theme) {
            Label("Thème appliqué aux emplacements 1 à \(min(theme.designs.count, 3))", systemImage: "checkmark.circle.fill")
                .font(.subheadline)
                .foregroundStyle(.tint)
        } else {
            Button {
                model.applyTheme(theme)
            } label: {
                Label("Appliquer le thème", systemImage: "square.grid.3x1.below.line.grid.1x2")
            }
            .buttonStyle(.borderedProminent)
        }
    }
}

struct ThemeDetailView: View {
    @EnvironmentObject private var model: LibraryModel
    @Environment(\.dismiss) private var dismiss
    let themeID: String
    @State private var confirmDelete = false

    var body: some View {
        if let theme = model.library.theme(id: themeID) {
            List {
                Section {
                    TimelineView(.everyMinute) { timeline in
                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: 12) {
                                ForEach(theme.designs) { d in
                                    DesignPreview(design: d, images: model.images(for: d), context: .carPlay, date: timeline.date, size: 120)
                                }
                            }
                            .padding(16)
                        }
                        .background(Color(white: 0.06), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
                        .environment(\.colorScheme, .dark)
                    }
                    ApplyThemeButton(theme: theme)
                } footer: {
                    Text("Aperçu indicatif. Dans CarPlay, les widgets s’affichent en couleur sur la page Widgets ; l’illustration fait partie du widget et reste visible. Le fond de l’écran reste celui choisi dans CarPlay.")
                }
                Section("Widgets du thème") {
                    ForEach(Array(theme.designs.enumerated()), id: \.element.id) { i, d in
                        NavigationLink(value: d.id) {
                            HStack {
                                DesignRow(design: d)
                                Spacer()
                                if i < 3 { Text("Emplacement \(i + 1)").font(.caption).foregroundStyle(.secondary) }
                            }
                        }
                    }
                }
                Section {
                    GuideStep(number: 1, title: "Appliquer le thème", text: "Le bouton ci-dessus place les trois premiers widgets dans les emplacements 1, 2 et 3.")
                    GuideStep(number: 2, title: "Ajouter les widgets à CarPlay", text: "Réglages › Général › CarPlay › votre véhicule › Widgets : ajoutez « Studio · Emplacement 1 », « 2 » et « 3 », dans cet ordre.")
                    if theme.designs.count > 3 {
                        GuideStep(number: 3, title: "Widgets supplémentaires", text: "Ajoutez le widget « Design au choix » et choisissez le design à afficher en modifiant le widget.")
                    }
                } header: {
                    Text("Installation")
                }
                Section {
                    Button("Supprimer ce thème", role: .destructive) { confirmDelete = true }
                }
            }
            .navigationTitle(theme.name)
            .navigationBarTitleDisplayMode(.inline)
            .confirmationDialog("Supprimer « \(theme.name) » et ses widgets ?", isPresented: $confirmDelete, titleVisibility: .visible) {
                Button("Supprimer", role: .destructive) {
                    model.deleteTheme(theme)
                    dismiss()
                }
            }
        } else {
            ContentUnavailableView("Thème introuvable", systemImage: "questionmark.square.dashed")
        }
    }
}

// MARK: - Fiche d'un design

struct DesignDetailView: View {
    @EnvironmentObject private var model: LibraryModel
    @Environment(\.dismiss) private var dismiss
    let designID: String
    @State private var context: PreviewContext = .iPhone
    @State private var lightCarPlay = false
    @State private var renaming = false
    @State private var newName = ""

    var body: some View {
        if let design = model.library.design(id: designID) {
            List {
                Section {
                    VStack(spacing: 14) {
                        Picker("Contexte", selection: $context) {
                            ForEach(PreviewContext.allCases) { Text($0.rawValue).tag($0) }
                        }
                        .pickerStyle(.segmented)
                        if context == .carPlay {
                            Toggle("Apparence claire", isOn: $lightCarPlay)
                        }
                        TimelineView(.everyMinute) { timeline in
                            DesignPreview(design: design, images: model.images(for: design), context: context, date: timeline.date, size: 200)
                                .padding(28)
                                .frame(maxWidth: .infinity)
                                .background(stage, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
                                .environment(\.colorScheme, context == .carPlay && lightCarPlay ? .light : .dark)
                        }
                        Text(context == .carPlay
                             ? "Aperçu indicatif : dans CarPlay, le système retire l’arrière-plan et affiche le contenu en couleur. Le fond de l’écran est celui choisi dans CarPlay."
                             : "Aperçu indicatif de l’écran d’accueil. Le rendu final est celui du widget.")
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                            .multilineTextAlignment(.center)
                    }
                    .padding(.vertical, 6)
                }

                Section {
                    ForEach(Slot.allCases) { slot in
                        Button {
                            model.assign(model.slotDesignID(slot) == design.id ? nil : design.id, to: slot)
                        } label: {
                            HStack {
                                Text(slot.title).foregroundStyle(.primary)
                                Spacer()
                                if model.slotDesignID(slot) == design.id { Image(systemName: "checkmark").foregroundStyle(.tint) }
                            }
                        }
                    }
                } header: {
                    Text("Afficher dans")
                } footer: {
                    if design.spec.options.keepBackgroundInCarPlay {
                        Text("Ce design demande à conserver son fond dans CarPlay : utilisez l’emplacement « Fond conservé ». Apple indique qu’un tel widget peut être atténué ou indisponible.")
                    }
                }

                Section("Informations") {
                    LabeledContent("Type", value: design.spec.content.kind.label)
                    if let client = design.clientName { LabeledContent("Client", value: client) }
                    if let number = design.orderNumber { LabeledContent("Commande", value: "CMD-\(number)") }
                    if let studio = design.studio { LabeledContent("Studio", value: studio) }
                    LabeledContent("Importé le", value: design.importedAt.formatted(date: .abbreviated, time: .shortened))
                }

                Section {
                    Button("Renommer") { newName = design.name; renaming = true }
                    Button("Supprimer ce design", role: .destructive) {
                        model.delete(design)
                        dismiss()
                    }
                }
            }
            .navigationTitle(design.name)
            .navigationBarTitleDisplayMode(.inline)
            .alert("Renommer", isPresented: $renaming) {
                TextField("Nom", text: $newName)
                Button("Annuler", role: .cancel) {}
                Button("Enregistrer") { model.rename(design, to: newName) }
            }
        } else {
            ContentUnavailableView("Design introuvable", systemImage: "questionmark.square.dashed")
        }
    }

    private var stage: Color {
        context == .carPlay ? Color(white: lightCarPlay ? 0.93 : 0.06) : Color(white: 0.1)
    }
}

// MARK: - Guide d'installation

struct InstallGuideView: View {
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        List {
            Section("Dans l’app") {
                GuideStep(number: 1, title: "Importer le pack", text: "Ouvrez le fichier « .studiocarplay » reçu (AirDrop, Mail, Fichiers) et choisissez Studio CarPlay, ou touchez Importer.")
                GuideStep(number: 2, title: "Attribuer les emplacements", text: "Pour un thème, touchez « Appliquer le thème ». Sinon, choisissez le design affiché par chaque widget « Studio · Emplacement 1, 2, 3 ».")
            }
            Section("Dans CarPlay (iOS 26 ou ultérieur)") {
                GuideStep(number: 3, title: "Ajouter les widgets", text: "Sur l’iPhone : Réglages › Général › CarPlay › votre véhicule › Widgets, puis ajoutez « Studio · Emplacement 1 » (et les suivants). Ordonnez les piles comme indiqué dans votre guide.")
                GuideStep(number: 4, title: "Afficher la page des widgets", text: "Dans la voiture, depuis l’écran CarPlay, balayez jusqu’à la page des widgets. Ils s’y affichent en couleur, sans leur arrière-plan.")
            }
            Section("Sur l’iPhone") {
                GuideStep(number: 5, title: "Écran d’accueil", text: "Maintenez le doigt sur l’écran d’accueil › Modifier › Ajouter un widget › Studio CarPlay. Ici, l’arrière-plan du design est visible.")
            }
            Section {
                Label("Batterie : celle de l’iPhone, lue par le système quand le widget se met à jour (pas celle du véhicule). Si iOS ne la fournit pas, le widget affiche « --% ».", systemImage: "battery.75percent")
                Label("Météo : relevé réel de WeatherKit pour le lieu choisi dans le studio. Sans connexion ou sans service WeatherKit actif, le widget affiche « --° ».", systemImage: "cloud.sun")
                // Attribution exigée par Apple pour les données WeatherKit.
                Link(destination: URL(string: "https://weatherkit.apple.com/legal-attribution.html")!) {
                    Label("Données météo : Apple Weather — sources et mentions légales", systemImage: "info.circle")
                }
            } header: {
                Text("Météo et batterie")
            } footer: {
                Text("Les widgets n’affichent jamais de valeur d’exemple : sans donnée réelle, ils l’indiquent.")
            }
            Section("Ce qu’Apple ne permet pas") {
                Label("Mettre une image personnelle en fond d’écran de CarPlay", systemImage: "xmark.circle")
                Label("Changer les icônes ou les couleurs de CarPlay", systemImage: "xmark.circle")
                Label("Ouvrir l’app en touchant le widget dans CarPlay", systemImage: "xmark.circle")
                Label("Afficher la vitesse ou un guidage en direct dans un widget", systemImage: "xmark.circle")
            }
            .foregroundStyle(.secondary)
        }
        .navigationTitle("Installation")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .confirmationAction) { Button("OK") { dismiss() } }
        }
    }
}

struct GuideStep: View {
    let number: Int
    let title: String
    let text: String

    var body: some View {
        HStack(alignment: .top, spacing: 12) {
            Text(verbatim: String(number))
                .font(.callout.weight(.bold))
                .frame(width: 26, height: 26)
                .background(Circle().fill(Color.accentColor.opacity(0.18)))
            VStack(alignment: .leading, spacing: 4) {
                Text(title).font(.headline)
                Text(text).font(.subheadline).foregroundStyle(.secondary)
            }
        }
        .padding(.vertical, 4)
    }
}
