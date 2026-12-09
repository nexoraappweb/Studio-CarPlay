//  StudioCarPlayApp.swift — Studio CarPlay
//  App iPhone qui reçoit les packs « .studiocarplay » du studio et les rend disponibles
//  aux widgets (écran d'accueil, StandBy et CarPlay sous iOS 26 ou ultérieur).
//  L'app ne modifie pas l'interface de CarPlay : seuls les widgets y apparaissent, ajoutés par l'utilisateur.

import SwiftUI

@main
struct StudioCarPlayApp: App {
    @StateObject private var model = LibraryModel()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(model)
                .onOpenURL { url in model.handle(url) }
        }
    }
}
