# Mnémo

**Ton cours en photo. Tes révisions en mode jeu.**

Mnémo est une application web de révision pour les collégiens et les lycéens. L'élève prend son cours en photo (ou dépose un PDF, ou colle le texte), et l'application crée automatiquement :

- une **fiche de révision en deux niveaux** : « L'essentiel à savoir » et « Pour aller plus loin » (définitions, frise des dates, vocabulaire) ;
- un **quiz** de 10 à 12 questions (définitions, phrases à compléter, vrai ou faux), avec un mode « Défi éclair » de 60 secondes et un mode « Mes erreurs » ;
- un **storyboard** visuel de 3 à 6 cases pour la mémoire visuelle, avec un jeu « remets dans l'ordre » et des mots-clés à masquer ;
- une **carte mentale** et des **cartes mots-clés** à retourner ;
- une **progression ludique** : points d'expérience (XP), rangs de Bronze à Élite, série de jours, badges.

Tout fonctionne **dans le navigateur, sans compte, sans abonnement et sans serveur**. Les photos ne sont envoyées nulle part.

---

## Mettre l'application en ligne avec GitHub Pages (gratuit)

Ce tutoriel ne demande aucune connaissance technique. Comptez 10 minutes.

### 1. Créer le dépôt

1. Connectez-vous sur [github.com](https://github.com).
2. En haut à droite, cliquez sur **+** puis **New repository**.
3. Dans **Repository name**, tapez `mnemo`.
4. Cochez **Public** (obligatoire pour GitHub Pages avec un compte gratuit).
5. Ne cochez rien d'autre, puis cliquez sur **Create repository**.

### 2. Envoyer les fichiers

1. **Décompressez d'abord le fichier ZIP** sur votre ordinateur (clic droit → *Extraire tout*). GitHub ne décompresse pas les ZIP.
2. Sur la page du dépôt, cliquez sur le lien **uploading an existing file**.
3. Ouvrez le dossier `mnemo` décompressé, sélectionnez **tous les fichiers** et glissez-les dans la fenêtre GitHub (ou cliquez sur *choose your files*).
4. En bas, cliquez sur **Commit changes**.

> Vérifiez que `index.html` apparaît bien dans la liste des fichiers du dépôt.

### 3. Activer la publication

1. Dans le dépôt, ouvrez l'onglet **Settings**.
2. Dans le menu de gauche, cliquez sur **Pages**.
3. Sous **Branch**, choisissez **main**, laissez **/ (root)**, puis cliquez sur **Save**.
4. Attendez 1 à 2 minutes et rechargez la page : l'adresse s'affiche en haut, sous la forme
   `https://VOTRE-PSEUDO.github.io/mnemo/`

C'est cette adresse que vous partagez aux élèves. Sur téléphone, ils peuvent faire **Ajouter à l'écran d'accueil** pour l'avoir comme une application.

### Mettre à jour plus tard

Refaites l'étape 2 avec les nouveaux fichiers : GitHub remplace ceux qui portent le même nom. Le site se met à jour en 1 à 2 minutes.

---

## Tester sur son ordinateur

Double-cliquer sur `index.html` **ne suffit pas** : le navigateur bloque la lecture des photos (Web Workers et chargement de fichiers) quand la page est ouverte directement depuis le disque. Il faut un petit serveur local, par exemple dans le dossier du projet :

```bash
python -m http.server 8000
```

puis ouvrir `http://localhost:8000`.

---

## Fonctionnement technique

| Étape | Technologie | Détail |
|---|---|---|
| Lecture des photos (OCR) | [Tesseract.js](https://github.com/naptha/tesseract.js) 5.1.1, moteur LSTM en WebAssembly | Exécuté dans un Web Worker. Modèle français `fra` (4.0.0_best_int). L'image est d'abord passée en niveaux de gris et le contraste est étiré (percentiles 2 % – 98 %) pour améliorer la reconnaissance. |
| Lecture des PDF | [pdf.js](https://github.com/mozilla/pdf.js) 3.11.174 | Le texte est extrait directement. Les pages scannées sans texte sont rendues en image puis passées à l'OCR. |
| Génération des fiches | `engine.js` (moteur à base de règles, sans IA) | Découpage en parties (titres numérotés, majuscules) et en phrases ; mots-clés par fréquence, présence dans les titres et groupes de mots (« tiers état », « Louis XVI ») ; détection des définitions par motifs (« X est un… », « X : … », « on appelle… », « X désigne… ») ; détection des dates ; notation de chaque phrase pour sélectionner l'essentiel ; génération du quiz (définitions, textes à trous avec distracteurs de même nature, vrai ou faux). |
| Storyboard | `icons.js` | 30 pictogrammes originaux choisis selon les mots de la phrase (soleil, cellule, couronne, calendrier…). L'élève peut changer le dessin de chaque case. |
| Sauvegarde | `localStorage` | Fiches, scores et badges restent dans le navigateur de l'élève (pas de synchronisation entre appareils). |

### Structure du dépôt

Tous les fichiers sont à la racine (pratique pour un dépôt depuis un téléphone) :

```
index.html                       interface et logique de l'application
engine.js                        moteur de génération des fiches et du quiz
icons.js                         pictogrammes du storyboard
tesseract.min.js, worker.min.js  Tesseract.js (worker modifié, voir ci-dessous)
tesseract-core-*.wasm.js         moteur Tesseract en WebAssembly (avec et sans SIMD)
pdf.min.js, pdf.worker.min.js    pdf.js
fra.traineddata.gz.b64.txt       modèle de langue français (gzip encodé en base64)
LICENCE-*                        licences des bibliothèques tierces
```

### Points à connaître

- **Modèle de langue en base64** : le fichier `fra.traineddata.gz` est encodé en texte pour pouvoir être servi par tous les hébergeurs. L'application le décode puis le transmet directement à Tesseract.
- **Modification de `worker.min.js`** : dans Tesseract.js 5.1.1, quand la langue est fournie sous forme d'objet `{code, data}`, l'initialisation utilise `data` au lieu de `code` comme nom de langue. Une seule expression a été corrigée (`t.data` → `t.code` dans la fonction `initialize`).
- **Polices** : Sora et Inter sont chargées depuis Google Fonts. Sans connexion, le navigateur utilise une police système.

---

## Limites

- **L'écriture à la main est mal reconnue** : il faut un cours imprimé et une photo nette, droite et bien éclairée.
- Sans IA, le moteur **ne reformule pas** : il sélectionne et réorganise les phrases du cours. Il fonctionne bien sur un cours rédigé avec des titres, des définitions et des dates, beaucoup moins bien sur des schémas ou des tableaux. L'élève peut corriger le texte lu avant de créer sa fiche.
- Les données restent sur l'appareil : changer de téléphone ou vider le navigateur efface les fiches.

---

## Licences des composants tiers

| Composant | Licence |
|---|---|
| Tesseract.js et tesseract.js-core | Apache 2.0 — voir les fichiers `LICENCE-*` |
| pdf.js | Apache 2.0 — voir les fichiers `LICENCE-*` |
| Modèle français `fra.traineddata` (projet tessdata, distribué par `@tesseract.js-data/fra`) | Apache 2.0 (tessdata) / MIT (paquet) |

Le code propre à Mnémo (`index.html`, `engine.js`, `icons.js`) et les pictogrammes sont des créations originales.
