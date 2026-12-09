# Studio CarPlay 3.3 — Limites restantes

Liste précise de ce qui n'est pas fait, pas vérifié ou pas possible, au 9 décembre 2026.
Rien dans cette liste n'est présenté ailleurs comme fonctionnel.

## 1. Ce qui n'a pas pu être vérifié ici (environnement)

L'environnement de travail est un conteneur Linux avec Chromium. Il n'a ni Mac, ni Xcode, ni simulateur iOS, ni simulateur CarPlay, ni véhicule.

1. **L'app iOS n'a jamais été compilée.** Le code Swift a seulement été relu et analysé syntaxiquement (tree-sitter, 0 erreur). Les erreurs de type, d'API ou de signature ne peuvent être trouvées qu'avec Xcode (`docs/GUIDE-XCODE.md`).
2. **Aucun widget n'a été affiché sur un iPhone, dans le simulateur CarPlay ou dans un véhicule.** Les statuts « installable dans CarPlay » décrivent ce que prévoit la documentation d'Apple, pas une vérification.
3. **Le rendu SwiftUI n'a pas été comparé visuellement au rendu web.** Les bornes et les types sont identiques (`tests/coherence.cjs`), mais les écarts de quelques points (polices, contour de texte simulé par 8 copies décalées, ombres) restent à vérifier sur appareil.
4. **Les tests web ne couvrent que Chromium.** Safari (macOS et iOS) et Firefox n'ont pas été testés. Safari limite davantage le stockage local : sauvegardes régulières indispensables.
5. **Aucun lecteur d'écran réel** (VoiceOver, NVDA) n'a été utilisé. L'accessibilité est mesurée automatiquement : focus visible, noms accessibles, contraste des textes sur fond uni.

## 2. Limites imposées par Apple (non contournables)

1. **Pas de fond d'écran CarPlay personnalisé**, pas d'icônes ni de thème global CarPlay : aucune API publique. Le client choisit parmi les fonds proposés par Apple.
2. **Widgets CarPlay : iOS 26 ou plus récent**, taille `systemSmall` uniquement, ajoutés par le client dans Réglages › Général › CarPlay › Widgets. Le studio ne peut pas les installer à sa place.
3. **CarPlay retire l'arrière-plan des widgets.** Seul le contenu au premier plan reste visible. Le widget « Fond conservé » s'appuie sur `containerBackgroundRemovable(false)` : son comportement dans CarPlay est **expérimental et non vérifié**.
4. **Rayon des coins imposé par le système** : la bordure suit l'arrondi, le rayon n'est pas réglable.
5. **Mises à jour limitées** : WidgetKit rafraîchit selon une timeline et un budget fixés par le système. Pas de trotteuse ni d'animation continue ; l'heure est à la minute.
6. **Pas d'interaction** dans les widgets du studio.
7. **Disposition dans le véhicule** : le plan CarPlay est un guide. C'est le client qui place les widgets et règle l'ordre des apps.

## 3. Dépendances externes non configurées

1. **Météo (WeatherKit)** : la capacité est **commentée** dans `ios/project.yml`. Il faut l'activer sur le compte Apple Developer et dans le profil de l'app, puis décommenter et compiler. Sans cela, le widget affiche « --° ». La localisation demande l'autorisation du client. Les conditions d'attribution de WeatherKit sont à respecter.
2. **Batterie** : c'est le niveau de l'**iPhone**, pas celui du véhicule. La lecture de `UIDevice.batteryLevel` dans une extension de widget doit être vérifiée sur appareil ; elle n'est faite qu'à chaque mise à jour de la timeline, donc la valeur est approximative. Si la lecture échoue, le widget affiche « --% ».
3. **Compte Apple Developer, identifiants et App Group** : `group.com.nexora.studiocarplay` et les identifiants de bundle sont des valeurs de départ à remplacer par les vôtres, aux trois endroits indiqués dans `docs/GUIDE-XCODE.md`.
4. **Distribution** (TestFlight, App Store) : non préparée au-delà du guide ; revue d'Apple non soumise.
5. **Supabase : non connecté.** Aucun projet, aucune clé, aucun appel réseau. `supabase/schema.sql` et `supabase/3.3-changements.sql` n'ont été exécutés nulle part. Deux écarts de noms sont à trancher avant d'écrire l'adaptateur : `label` ou `text` pour le journal, `desc` ou `description` pour les univers (`docs/SUPABASE.md`).
6. **Vente de thèmes** (catalogue, achats, App Store Server API, Stripe) : schéma préparé, rien de branché.

## 4. Limites du studio web

1. **Données sur un seul appareil** : tout est dans IndexedDB, dans le navigateur. Pas de synchronisation entre appareils ni de travail à plusieurs. Effacer les données du site efface tout : sauvegarder (Réglages › Sauvegarder).
2. **Quota de stockage** variable selon le navigateur. Les exports conservés (jusqu'à 25 Mo chacun) et les images occupent de la place ; les Réglages affichent l'espace utilisé.
3. **Aperçu météo et batterie** : le studio n'a aucune source de données réelle. L'aperçu affiche « --° » et « --% ». L'interrupteur « Valeurs d'exemple » montre des valeurs fictives marquées « EXEMPLE », jamais exportées.
4. **Repères d'écran iPhone** (îlot, heure, widgets de l'écran verrouillé, Dock) : proportions indicatives d'un iPhone récent, à confirmer sur l'appareil du client.
5. **Contraste** : mesuré automatiquement sur les fonds unis seulement. Sur un dégradé ou une image, l'outil de lisibilité du Widget Studio donne une estimation ; l'œil reste juge.
6. **WebP** : il dépend de l'encodeur du navigateur. Chromium l'encode ; un navigateur qui ne le sait pas produit un fichier refusé par la vérification automatique (alerte affichée).
7. **Fond d'autoradio (clé USB)** : hors CarPlay ; la compatibilité dépend du constructeur ou de l'autoradio et n'est pas garantie.
8. **Modèles intégrés** : 19 modèles non modifiables (on les duplique dans « Mes modèles »).

## 5. Tests

1. Pendant la mise au point, une exécution de `tests/smoke.cjs` (alors à 56 étapes) a compté 54 réussites. L'étape en échec n'a pas été relevée et le problème ne s'est pas reproduit : les trois exécutions suivantes ont donné 56/56, puis la version finale à 65 étapes a donné 65/65 (voir `RAPPORT-TESTS.md`). Une instabilité ponctuelle du test (délai d'attente) reste possible.
2. Aucune image de référence n'était jointe à la demande : l'interface n'a pas pu être comparée à des maquettes.
