# Livrer une commande au client

Ce document décrit comment une commande devient un dossier que le client installe lui-même, avec un résultat réel dans sa voiture.

## 1. Les trois canaux réels

| Canal | Ce que voit le client | Où ça s'affiche | Dossier du ZIP |
|---|---|---|---|
| **Widgets** (app iOS du studio) | Heure, horloge, date, calendrier, compte à rebours, texte, visuel, éventuellement sur une illustration plein cadre | Page Widgets de **CarPlay** (iOS 26+), écran d'accueil et StandBy de l'iPhone | `widgets/*.studiocarplay` |
| **Fonds iPhone** | Fond d'écran assorti | Écran verrouillé et écran d'accueil de l'**iPhone** uniquement | `fonds-iphone/` |
| **Clé USB** | Fond du menu de l'autoradio | Écran de l'**autoradio** hors CarPlay, si le modèle l'accepte | `cle-usb/` |

Ce qui n'est **jamais** livrable :

- un fond d'écran CarPlay personnalisé ;
- des icônes CarPlay modifiées ;
- la vitesse ou le guidage en direct dans un widget ;
- un CarPlay modifié par clé USB : CarPlay est dessiné par l'iPhone, le port USB du véhicule ne sert qu'à la connexion.

Ce sont des limites d'Apple, expliquées au client dans le guide et dans la page « Capacités Apple ».

### À propos des exemples type « Grinch / carbau »

Ces écrans sont la **page Widgets** de CarPlay, pas un fond d'écran : c'est réalisable avec l'app.

- La page **Studio › Thèmes** les fabrique : une illustration déclinée en widgets assortis, avec un kit de vente. Voir `docs/THEMES.md`.
- Un thème rattaché à une commande est livré par la page Livraisons. L'app iPhone l'applique en une touche.
- Le visuel doit être dessiné **comme contenu** du widget (option « Visuel plein cadre » ou type « Visuel »), sinon CarPlay le retire.
- Calendrier, horloge et compte à rebours sont disponibles.
- Météo et batterie de l'iPhone sont possibles dans une prochaine version, avec un rafraîchissement limité.
- Un compteur de vitesse ou un écran de guidage dans un widget n'afficherait pas de données réelles : à ne pas vendre.
- Un personnage sous licence (Grinch, etc.) ne peut être utilisé qu'avec l'accord de l'ayant droit.

## 2. Déroulé dans le studio

1. **Commande** : créer la commande, puis remplir la fiche client :
   - version d'iOS ;
   - écran tactile ou non ;
   - format d'écran ;
   - système de l'écran hors CarPlay et sa résolution, si un fond USB est demandé.

   La fiche affiche un diagnostic de compatibilité.
2. **Création** :
   - Thèmes pour une collection de widgets assortis autour d'une illustration ;
   - Widget Studio pour les widgets, avec le positionnement précis du contenu : alignements, marges, décalages, espacement (version 3.2). Les mêmes valeurs sont appliquées par l'app iOS ;
   - Fonds & visuels pour les fonds : format iPhone, ou format « Autoradio · clé USB » à la résolution de l'écran. Le bouton « Créer un fond d'autoradio » de la fiche client choisit le bon format.
   - Plan CarPlay pour l'ordre des piles et des apps.
3. **Validation** : Aperçus (contextes, comparaison, mise en situation sur photo authentique du véhicule, mode présentation). Le client valide par écrit.
4. **Livraison** (page Livraisons) :
   1. Choisir les créations et cocher les vérifications. L'étape « Autoradio vérifié » apparaît s'il y a un fond USB.
   2. Générer l'archive ZIP.
   3. Marquer la commande « Livrée ».

## 3. Contenu du ZIP

```
livraison-cmd-1048-client/
├── LISEZ-MOI · guide-installation.html   ← guide personnalisé, imprimable
├── widgets/widgets-cmd-1048.studiocarplay ← à ouvrir avec l'app iOS
├── fonds-iphone/*.png                     ← Photos › Utiliser en fond d'écran
├── cle-usb/                               ← seulement si un fond d'autoradio est commandé
│   ├── LISEZ-MOI-USB.txt
│   ├── fond-…-1024x600.png
│   └── fond-…-1024x600.jpg               ← version de secours si le PNG n'est pas lu
└── apercus/*.png                          ← aperçus filigranés, non installables
```

## 4. Ce que fait le client

### Widgets dans CarPlay

1. Installer l'app du studio : lien TestFlight ou App Store, à renseigner dans Réglages › App iOS de livraison.
2. Ouvrir le fichier `.studiocarplay` (AirDrop, Mail, Fichiers › Partager › Studio CarPlay).
3. Dans l'app, attribuer les designs aux **Emplacements 1 à 3**. Le premier design est attribué automatiquement à l'emplacement 1. Un thème est appliqué d'office aux emplacements 1 à 3 s'ils sont libres. Sinon, toucher « Appliquer le thème ».
4. iPhone › Réglages › Général › CarPlay › [véhicule] › Widgets : ajouter « Studio · Emplacement 1 », puis les suivants, dans l'ordre du plan.
5. Dans la voiture, balayer jusqu'à la page Widgets de CarPlay.

### Fond iPhone

Photos › Partager › Utiliser en fond d'écran.

### Clé USB (autoradio)

1. Prendre une clé formatée en FAT32.
2. Copier le **contenu** de `cle-usb/` à la racine de la clé.
3. Véhicule à l'arrêt, brancher la clé.
4. Dans les réglages de l'autoradio, ouvrir le menu du fond d'écran et importer l'image depuis la clé.

Le nom exact du menu varie selon le modèle. Certains systèmes d'origine n'acceptent aucune image : à vérifier avant la vente.

## 5. Avant d'ouvrir le service aux clients

- Compiler l'app iOS (`ios/README.md`), la tester dans le simulateur CarPlay, puis la distribuer par TestFlight.
- Choisir un nom d'app sans le mot « CarPlay », qui est une marque d'Apple.
- Renseigner le lien de l'app et l'e-mail d'assistance dans les Réglages du studio : ils apparaissent dans chaque guide.
