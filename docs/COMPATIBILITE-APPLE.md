# Rapport de compatibilité Apple — Studio CarPlay 3.3

Rapport établi le 8 décembre 2026. Les règles d'Apple citées sont détaillées, avec leurs sources, dans `docs/CARPLAY-CAPACITES.md`.

> **État des validations.** Aucune compilation Xcode et aucun test dans CarPlay n'ont été réalisés : l'environnement de travail ne dispose ni de Mac, ni de Xcode, ni de simulateur CarPlay.
>
> Ce rapport décrit ce que le code prévoit, conformément à la documentation d'Apple. Il ne constitue pas une validation sur appareil. Tout ce qui est marqué « à valider » doit être vérifié avec `docs/GUIDE-XCODE.md` avant d'être vendu.

## 1. Synthèse

| Livrable du studio | Où il fonctionne | Comment | Niveau |
|---|---|---|---|
| Widget conçu dans Widget Studio (14 types) | iPhone (écran d'accueil et verrouillé), StandBy, **CarPlay** sur iOS 26 et suivants | App iOS Studio CarPlay + extension WidgetKit, taille `systemSmall` uniquement | Installable. **Non compilé et non testé dans CarPlay** |
| Thème (collection de widgets assortis) | Comme les widgets | Pack `.studiocarplay` importé dans l'app, appliqué aux emplacements 1 à 3 | Installable. Non compilé |
| Fond d'écran iPhone | iPhone uniquement | PNG, JPEG ou WebP, installé par le client depuis Photos | Installable sur iPhone. **Jamais dans CarPlay** |
| Arrière-plan de widget | iPhone uniquement | Arrière-plan du widget (`containerBackground`), retiré par CarPlay | iPhone seulement |
| Plan CarPlay (piles, ordre des apps, réglages) | Guide pour le client | Récapitulatif HTML ; le client applique les réglages lui-même dans Réglages › CarPlay | Guide. Aucune installation automatique |
| Exports PNG, JPEG, WebP d'un widget | Image | Aperçu ou support de vente | **Pas un widget** : non installable comme widget |
| Fond d'autoradio (clé USB) | Système multimédia d'origine ou autoradio Android, selon le constructeur | Image au format de l'écran | Hors CarPlay. Compatibilité non garantie |
| Fond d'écran CarPlay personnalisé, icônes, thème global de CarPlay | — | Aucune API publique | **Impossible** |

## 2. Widgets : type par type

Tous les widgets sont de taille `systemSmall`, la seule utilisée par CarPlay.

Dans CarPlay, l'**arrière-plan est retiré** et le widget s'affiche en couleur. Seul le contenu au premier plan reste visible : textes, formes, calques, et visuel plein cadre placé comme contenu. Le widget « Fond conservé » (`containerBackgroundRemovable(false)`) est expérimental : son éligibilité dans CarPlay n'est pas documentée par Apple.

| Type | Contenu | Mise à jour (timeline WidgetKit) | Données | Visible dans CarPlay |
|---|---|---|---|---|
| Heure | Heure locale | Une entrée par minute, 60 entrées | Horloge de l'iPhone | Oui (premier plan) |
| Date | Jour et date | Une entrée par jour, à minuit | Horloge de l'iPhone | Oui |
| Compte à rebours | Jours restants | À minuit | Calcul local | Oui |
| Texte | Message statique | Aucune | Aucune | Oui |
| Calendrier | Grille du mois | À minuit | Calcul local | Oui |
| Horloge | Aiguilles, sans trotteuse | À la minute | Horloge de l'iPhone | Oui |
| Visuel | Image au premier plan | Aucune | Image du pack | Oui |
| Météo (calques) | Température, conditions, lieu | Entrées à la minute (30), puis nouvelle timeline | **WeatherKit**, si la capacité est activée (§ 4) | Oui. Données réelles **à valider** |
| Batterie (calques) | Niveau de l'**iPhone** | Idem | `UIDevice.batteryLevel` (§ 5) | Oui. Lecture dans l'extension **à valider** |
| Bienvenue (calques) | Salutation selon l'heure et message | À la minute | Horloge | Oui |
| Événement (calques) | Compte à rebours vers une date | À la minute | Calcul local | Oui |
| Saisonnier (calques) | Décor, heure, date | À la minute | Horloge | Oui |
| Logo (calques) | Image et légende | Aucune | Image du pack | Oui |
| Composition (calques) | Libre, jusqu'à 12 calques | À la minute | Selon les calques | Oui |

### Calques et effets

- **Calques** : texte, forme (rectangle, cercle, anneau, trait), image, météo, batterie, calendrier, horloge. Ils sont rendus en SwiftUI par `ios/Shared/LayerRenderer.swift`, avec les mêmes bornes que le studio web. Le contrôle `tests/coherence.cjs` le vérifie.
- **Effets de texte** : interlettrage, interligne, opacité, ombre, contour. Le contour est obtenu par 8 copies décalées du texte, faute d'API SwiftUI de contour de texte. Le rendu peut différer de quelques points du rendu web : **à valider** visuellement.
- **Bordure** : `ContainerRelativeShape().strokeBorder`. Elle suit l'arrondi imposé par le système et fait partie du contenu, donc elle reste visible dans CarPlay.
- **Jetons dynamiques** : `{heure}`, `{date}`, `{date_longue}`, `{jour}`, `{mois}`, `{annee}`, `{salutation}` et `{compte}`. Ils sont recalculés à l'heure de chaque entrée de timeline, avec les mêmes règles en web et en Swift.

### Univers graphiques

Un univers change seulement les couleurs, la police (parmi les 4 polices système : SF Pro, SF Pro Rounded, New York, SF Mono), la graisse, les effets, la bordure et le fond d'un widget. Le résultat est une spec `studiocarplay.widget/1` ordinaire : l'app iOS n'a rien de nouveau à lire.

Pour un widget à calques, le décor de la composition est conservé, car il se dessinerait par-dessus les calques.

## 3. Interaction

- Les widgets sont conçus **sans interaction**.
- Dans CarPlay, toucher un widget n'ouvre l'app que si elle a une intégration CarPlay. Sinon, le système atténue le widget pour signaler que le toucher est sans effet.
- Studio CarPlay n'appartient à aucune catégorie d'app CarPlay autorisée par Apple (§ 6). Le toucher sera donc sans effet dans la voiture, ce qui est le comportement attendu.

## 4. Météo (WeatherKit)

- **Source** : `WeatherService.shared.weather(for:including: .current)`, appelé par l'extension de widgets au moment où WidgetKit demande une timeline. La requête est limitée à 8 secondes.
- **Lieu** : fixe, saisi dans le studio (nom et coordonnées). L'app ne demande pas l'autorisation de localisation et n'utilise pas la position de l'iPhone. Une météo « à la position actuelle » demanderait une autorisation de localisation pour le widget ; elle n'est pas développée.
- **Prérequis Apple** :
  - adhésion payante au programme Apple Developer ;
  - capacité **WeatherKit** cochée sur l'identifiant de l'extension (`com.nexora.studiocarplay.widgets`), dans les onglets *Capabilities* et *App Services* ;
  - entitlement `com.apple.developer.weatherkit`. Il est **présent mais commenté** dans `ios/project.yml` : l'activer seulement après les deux étapes précédentes.

  D'après la page WeatherKit d'Apple, l'adhésion inclut un quota d'appels mensuel. Vérifiez le quota en vigueur sur votre compte.
- **Sans ces prérequis**, ou sans réseau, la requête échoue. Le calque affiche alors « --° » et « Météo indisponible ». **Aucune valeur n'est inventée.**
- **Studio web** : il n'a aucune source météo. L'aperçu affiche des tirets ; des valeurs d'exemple n'apparaissent qu'à la demande, avec un badge « EXEMPLE ».
- **Attribution** : Apple exige d'afficher la marque Apple Weather et le lien légal vers les sources des données. L'app les affiche dans le guide d'installation (section « Météo et batterie »), avec un lien vers `https://weatherkit.apple.com/legal-attribution.html`.

  La documentation ne précise pas si l'attribution doit figurer **dans le widget lui-même**. Des développeurs rapportent des validations avec l'attribution dans les réglages de l'app, mais c'est un témoignage, pas une règle. **À valider** lors de la revue App Store. Au besoin, utilisez `WeatherService.shared.attribution` (`combinedMarkLightURL`, `legalPageURL`).

## 5. Batterie

- Le niveau affiché est celui de l'**iPhone**, jamais celui du véhicule : aucune API publique ne donne accès aux données du véhicule.
- L'extension active `UIDevice.current.isBatteryMonitoringEnabled`, puis lit `batteryLevel`. La valeur −1 (indisponible) s'affiche « --% ».
- **Points à vérifier sur appareil réel** :
  1. la lecture dans le processus de l'extension. Des développeurs signalent des valeurs −1, et aucune source officielle ne confirme le comportement dans un widget ;
  2. la précision : depuis iOS 17, la valeur est arrondie au multiple de 5 % le plus proche ;
  3. la fraîcheur : le niveau n'est relu qu'à chaque nouvelle timeline, selon le budget de rafraîchissement accordé par iOS. Il peut donc être en retard. Le studio le précise au client.

## 6. Capacités et entitlements

| Élément | Cible | Nécessaire ? | État dans le projet |
|---|---|---|---|
| App Groups (`group.com.nexora.studiocarplay`) | App et extension | Oui : partage des designs entre l'app et les widgets | Déclaré dans `project.yml` et les deux `.entitlements` |
| WeatherKit (`com.apple.developer.weatherkit`) | Extension | Seulement pour la météo réelle | Commenté, à activer (§ 4) |
| Entitlement CarPlay (`com.apple.developer.carplay-*`) | — | **Non.** Les widgets s'affichent dans CarPlay sans entitlement CarPlay | Absent, volontairement |
| App CarPlay (catégorie) | — | Non. Studio CarPlay ne relève d'aucune catégorie autorisée (audio, communication, navigation, recharge, carburant, stationnement, commande rapide de repas, sécurité publique, tâche de conduite, conversation vocale, vidéo) | Aucune demande à faire |
| Localisation | — | Non : lieu météo fixe | Aucune clé `NSLocation…` |
| Modes d'arrière-plan | — | Non | Aucun |
| Manifeste de confidentialité | App | Pas de suivi, aucune donnée collectée, aucune API à justification (« required reason ») utilisée | `App/PrivacyInfo.xcprivacy`. L'extension n'en a pas, car elle n'utilise pas ces API |
| Protection des fichiers | App et extension | CarPlay s'utilise souvent iPhone verrouillé | `completeUntilFirstUserAuthentication` |

## 7. Versions d'iOS

- **Cible de déploiement** : iOS 18. Les widgets fonctionnent sur l'écran d'accueil de l'iPhone à partir d'iOS 18.
- **CarPlay** : les widgets n'y apparaissent qu'à partir d'**iOS 26**. Le studio signale les clients dont l'iOS est inférieur à 26 et qui ont commandé des widgets CarPlay (alerte du tableau de bord).

## 8. Ce qui reste à valider, dans l'ordre

1. Compiler les deux cibles dans Xcode 26 et corriger les erreurs éventuelles. Le code n'a été soumis qu'à une analyse syntaxique : 11 fichiers, 0 erreur de syntaxe, mais types et API non vérifiés.
2. Importer un pack contenant chacun des 14 types, puis comparer avec l'aperçu web, en apparence claire et sombre.
3. Ajouter les widgets dans le simulateur CarPlay (*I/O › External Displays › CarPlay*). Vérifier le retrait du fond, la lisibilité et la bordure.
4. Activer WeatherKit, puis vérifier une température réelle et l'affichage « --° » sans réseau.
5. Sur un iPhone réel, vérifier la lecture du niveau de batterie dans le widget.
6. Faire valider l'attribution Apple Weather lors de la revue App Store.

Tant que ces étapes ne sont pas faites, **la compatibilité CarPlay n'est pas validée**.

## Sources

- [Apple — Get started with WeatherKit](https://developer.apple.com/weatherkit/get-started/)
- [Apple — WeatherAttribution](https://developer.apple.com/documentation/weatherkit/weatherattribution)
- [Apple Developer Forums — Proper WeatherKit attribution](https://developer.apple.com/forums/thread/727294)
- [Apple Developer Forums — WeatherKit attribution question](https://developer.apple.com/forums/thread/709468)
- [Apple — UIDevice.batteryLevel](https://developer.apple.com/documentation/uikit/uidevice/batterylevel)
- [Apple Developer Forums — Battery level not accurate on iOS 17](https://developer.apple.com/forums/thread/732903)
- Les autres sources (widgets CarPlay, arrière-plan retiré, catégories d'apps CarPlay) sont listées dans `docs/CARPLAY-CAPACITES.md`.
