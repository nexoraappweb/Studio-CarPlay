# Installation — Studio CarPlay 3.3

Trois installations distinctes :

- le **studio web**, pour le créateur, utilisable tout de suite ;
- l'**app iOS**, à compiler sur Mac (`docs/GUIDE-XCODE.md`) ;
- le **parcours du client final**, qui reçoit ses créations.

## 1. Studio web (créateur)

### Lancer le studio

Le studio est un site statique : aucune compilation, aucune dépendance, aucun serveur distant.

```bash
cd studio-carplay
python3 -m http.server 8765
# puis ouvrir http://localhost:8765/ dans Chrome, Edge, Safari ou Firefox (versions récentes)
```

- Tout autre serveur de fichiers statiques convient, ainsi qu'un hébergement statique (Netlify, GitHub Pages…). Aucun déploiement n'a été fait.
- L'ouverture directe de `index.html` (adresse `file://`) n'est pas conseillée : certains navigateurs y limitent IndexedDB.

### Données

- Toutes les données (clients, commandes, créations, images, modèles, univers, exports) sont enregistrées **dans ce navigateur, sur cet appareil** (IndexedDB, base `studio-carplay-v3`).
- L'application **n'est connectée à aucun serveur**. Supabase n'est pas branché : `docs/SUPABASE.md` décrit les changements nécessaires, et le SQL de `supabase/` n'a jamais été exécuté.
- **Sauvegardez régulièrement** (Réglages › Sauvegarder) : un fichier JSON contient tout, images comprises. Le tableau de bord vous le rappelle après 7 jours sans sauvegarde.
- Restauration : Réglages › Restaurer. Une sauvegarde de sécurité est téléchargée avant toute opération qui remplace les données.
- Réglages › Protéger du nettoyage demande au navigateur de ne pas effacer la base automatiquement.

### Mise à jour depuis la version 3.2

1. Dans la 3.2, faites Réglages › Sauvegarder (précaution).
2. Remplacez les fichiers du studio par ceux de la 3.3, à la même adresse : même domaine et même port, sinon le navigateur ne retrouve pas la base.
3. Ouvrez le studio. La reprise est automatique et n'efface rien :
   - les **7 nouveaux univers** prédéfinis sont ajoutés : Noël, Hiver, Été, Gaming, Élégant, Coloré, Personnalisé ;
   - les univers existants reçoivent les nouveaux réglages (typographie, effets, bordure, modèles conseillés), sans changement de leurs couleurs ;
   - « Luxury Edition », « Minimalist » et « Sport Racing » deviennent « Luxe », « Minimaliste » et « Sport », **seulement si vous ne les aviez pas renommés** ;
   - un univers supprimé n'est jamais recréé ;
   - les créations existantes sont au statut « Brouillon ». Aucune n'est archivée.
4. Les packs `.studiocarplay` exportés en 3.2 restent lisibles par l'app iOS 3.3.

## 2. App iOS (créateur)

1. Compilez l'app sur un Mac avec Xcode 26 (`docs/GUIDE-XCODE.md`). **Elle n'a pas encore été compilée.**
2. Distribuez-la au client :
   - TestFlight (90 jours par build) ;
   - App Store ;
   - app personnalisée via Apple Business Manager, pour des clients professionnels.
3. Facultatif : activez WeatherKit pour la météo réelle (`docs/GUIDE-XCODE.md`, § 5). Sans WeatherKit, le calque Météo affiche « --° ».

## 3. Parcours du client final

### Widgets CarPlay (iPhone sous iOS 26 ou plus récent)

1. Installez l'app Studio CarPlay (lien TestFlight ou App Store fourni par le créateur).
2. Ouvrez le fichier `.studiocarplay` reçu (AirDrop, Mail ou Fichiers) et choisissez Studio CarPlay.
3. Dans l'app, attribuez les designs aux emplacements 1 à 3. Pour un thème, touchez « Appliquer le thème ».
4. Sur l'iPhone, ouvrez Réglages › Général › CarPlay › [votre véhicule] › Widgets, puis ajoutez « Studio · Emplacement 1 », puis les suivants.
5. Dans la voiture, balayez vers la droite depuis le Dashboard CarPlay pour afficher les widgets.

Ce qu'il faut savoir :

- CarPlay **retire l'arrière-plan** des widgets ;
- toucher un widget n'a aucun effet dans la voiture ;
- la batterie affichée est celle de l'**iPhone** ;
- la météo exige l'activation de WeatherKit et une connexion réseau.

### Fond d'écran iPhone

1. Enregistrez l'image reçue (PNG, JPEG ou WebP) dans Photos.
2. Photos › Partager › Utiliser en fond d'écran.

Ce fond **n'apparaît pas dans CarPlay** : CarPlay n'accepte pas d'image personnalisée.

### Plan CarPlay

Le récapitulatif HTML liste les piles de widgets, l'ordre des apps et les réglages recommandés : apparence, fond d'écran Apple, Concentration Conduite.

Le client applique ces réglages lui-même. Aucune installation n'est automatique.

### Fond d'autoradio (clé USB, hors CarPlay)

Il s'adresse uniquement aux systèmes d'origine ou aux autoradios Android qui acceptent une image. Copiez l'image à la racine de la clé, puis suivez la notice du véhicule.

La compatibilité dépend du constructeur et n'est pas garantie.

## 4. Tests (créateur)

```bash
node tests/coherence.cjs   # cohérence web / Swift / schéma JSON, sans navigateur (quelques secondes)
node tests/smoke.cjs       # parcours fonctionnels dans Chromium (Playwright)
node tests/cahier.cjs      # contrôles ciblés du cahier des charges (Playwright)
node tests/visual.cjs      # audit visuel et captures, 9 largeurs d'écran
```

Playwright et Chromium sont nécessaires pour `smoke.cjs`, `cahier.cjs` et `visual.cjs`. Les scripts servent eux-mêmes les fichiers.
