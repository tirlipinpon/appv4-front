---
name: appv4 admin
description: Bureau de nuit pour le parent, le professeur et l’admin.
colors:
  night: "#121826"
  rail: "#0e1624"
  card: "#1c283c"
  soft: "#243044"
  text: "#f3f6fb"
  muted: "#c9d6ea"
  primary: "#9eb6f2"
  on-primary: "#0c1424"
  line: "#3a4a63"
  error: "#ffb4ab"
  success: "#9ed6a4"
typography:
  display:
    fontFamily: "Roboto, Helvetica Neue, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 500
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Roboto, Helvetica Neue, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: "0em"
  body:
    fontFamily: "Roboto, Helvetica Neue, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  label:
    fontFamily: "Roboto, Helvetica Neue, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: "0.04em"
rounded:
  card: "12px"
  control: "4px"
  pill: "999px"
spacing:
  "1": "8px"
  "2": "16px"
  "3": "24px"
  "4": "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  button-stroked:
    backgroundColor: "transparent"
    textColor: "{colors.primary}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.text}"
    rounded: "{rounded.card}"
    padding: "16px"
    width: "30rem"
  field:
    backgroundColor: "transparent"
    textColor: "{colors.text}"
    rounded: "{rounded.control}"
    padding: "16px"
---

# Design System: appv4 admin

## Overview

**Creative North Star: "Le bureau de nuit"**

L’admin est une pièce déjà allumée. Le sol est bleu nuit, le travail se pose sur une carte un peu plus claire, et un seul bleu pâle marque l’action en cours. La même pièce sert au parent, au professeur et à l’admin. Avant l’entrée, il n’y a pas de barre latérale. Une fois dedans, la barre reste à gauche et le contenu commence après elle.

La voix est celle d’un outil de bureau, pas d’un jeu. Roboto, peu de tailles, des cartes alignées, des boutons Material. Le bleu pâle ne décore pas : il dit où cliquer et quelle étape est la courante.

L’app enfant (Nunito, violet `#7c5cff`, thème `.theme-learn`) est un autre système. Le contrat clair de `design/tokens.json` (`#1a3d7c` sur `#f5f7fb`) est la base partagée ; l’admin de nuit le remplace dès qu’une page porte l’en-tête d’espace ou le cadre d’arrivée.

**Key Characteristics:**

- Un seul accent, le bleu pâle `#9eb6f2`, sur un fond `#121826`.
- La profondeur vient du ton des surfaces, plus une ombre courte sous la carte.
- La barre latérale n’existe que dans un espace ouvert.
- Les textes d’écran viennent du produit. Ce fichier ne donne pas de libellés.

## Colors

Palette de nuit, bleu ardoise, un accent pâle.

### Primary

- **Bleu pâle** (`#9eb6f2`) : bouton plein, étape courante, focus des champs, lien d’action.
- **Encre sur le bleu** (`#0c1424`) : texte posé sur ce bleu.

### Neutral

- **Sol de nuit** (`#121826`) : fond de la page.
- **Rail** (`#0e1624`) : barre latérale d’un espace ouvert.
- **Carte** (`#1c283c`) : carte, menu, zone de travail.
- **Bleu posé** (`#243044`) : fond doux derrière un état lié à l’accent.
- **Brume** (`#f3f6fb`) : texte principal.
- **Brume basse** (`#c9d6ea`) : texte secondaire, étape déjà passée, label de champ.
- **Ligne** (`#3a4a63`) : contour de carte, contour de champ, séparateur.
- **Erreur douce** (`#ffb4ab`) : message d’erreur.
- **Succès doux** (`#9ed6a4`) : confirmation.

### Named Rules

**The One Accent Rule.** Le bleu pâle est la seule couleur d’action. Le violet de l’app enfant et le bleu marine du contrat clair ne s’invitent pas dans l’admin de nuit.

## Typography

**Display Font:** Roboto (Helvetica Neue, sans-serif)
**Body Font:** Roboto (Helvetica Neue, sans-serif)

**Character:** Une seule famille. Le titre de carte est grand et un peu resserré. Le reste reste à la taille de lecture.

Le fichier chargé ne contient que les graisses 300, 400 et 500. L’emphase s’arrête à 500. Ne pas demander 650 ou 700.

### Hierarchy

- **Display** (500, 2.25rem, line-height 1.15, letter-spacing -0.02em) : titre de la carte d’arrivée.
- **Title** (500, 1.375rem) : nom de l’app dans la barre, étape courante.
- **Body** (400, 1rem) : texte de page, boutons, champs.
- **Label** (500, 0.75rem, letter-spacing 0.04em) : label de champ Material.

## Layout

La page d’arrivée est une colonne centrée. La carte fait au plus 30rem et ne dépasse pas l’écran. Le contenu a 16px de marge latérale et 24px entre la carte et ce qui est dehors.

Dans un espace ouvert, le contenu est décalé de 15.5rem, la largeur de la barre. Sous 720px, la barre passe au-dessus du contenu et le décalage disparaît.

Le rythme partagé est 8, 16, 24, 32px.

## Elevation & Depth

Les surfaces se distinguent par leur ton : sol, rail, carte. Une seule ombre porte la carte au-dessus du sol. Le reste est plat.

### Shadow Vocabulary

- **Carte** (`box-shadow: 0 10px 24px rgb(8 12 20 / 35%)`) : carte d’arrivée au repos.

## Shapes

Coins de carte à 12px. Contrôles Material à 4px. Le pill 999px appartient au contrat partagé, pas aux boutons de l’admin de nuit.

Le contour est une ligne de 1px, `#3a4a63`, pas une ombre.

## Components

### Buttons

- **Shape:** coins Material 4px.
- **Primary:** fond `#9eb6f2`, texte `#0c1424`, hauteur 40px.
- **Hover / Focus:** le fond Material se teinte ; le focus reste visible sur le bleu.
- **Stroked:** fond transparent, texte et contour `#9eb6f2`.

### Cards / Containers

- **Corner Style:** 12px.
- **Background:** `#1c283c`.
- **Shadow Strategy:** l’ombre courte de la section Elevation.
- **Border:** 1px `#3a4a63`.
- **Internal Padding:** 16px.

### Inputs / Fields

- **Style:** contour `#3a4a63`, label `#c9d6ea`, texte `#f3f6fb`, fond transparent.
- **Focus:** contour et label `#9eb6f2`.
- **Error:** texte et contour `#ffb4ab`.

### Navigation

La barre d’espace est un rail `#0e1624`, large de 15.5rem, lien inactif en brume basse, lien actif en bleu pâle. Elle n’apparaît pas sur l’arrivée.

L’arrivée montre un fil des pages déjà ouvertes. L’étape courante est en bleu pâle avec un point. Les étapes passées sont des liens en brume basse. Sous 700px, le fil passe à la ligne et reste entier.

## Do's and Don'ts

### Do:

- **Do** reprendre les variables de nuit dès qu’une page admin est un espace ou une arrivée.
- **Do** garder le bleu pâle pour l’action principale et l’étape courante.
- **Do** utiliser Roboto 300, 400 ou 500.

### Don't:

- **Don't** poser la barre latérale sur une page d’arrivée.
- **Don't** utiliser Nunito, le violet `#7c5cff`, ou le fond clair `#f5f7fb` dans l’admin de nuit.
- **Don't** inventer un libellé, un compteur ou une couleur d’état absents du produit.
