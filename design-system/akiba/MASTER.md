# AKIBA · Design system

Source de vérité visuelle. Généré avec le skill **UI/UX Pro Max** puis adapté à un
back-office de guichet. Une page peut le compléter dans `pages/<page>.md` ; ce fichier
fait foi sinon. Les jetons vivent dans `frontend/src/app/globals.css`.

```bash
python3 .claude/skills/ui-ux-pro-max/scripts/search.py "banking financial operations" \
  --design-system -p "AKIBA" --density 8 --motion 3 --variance 5
```

## 1. Ce que dit le skill, ce que nous en faisons

| Sujet | Recommandation du skill | Décision AKIBA |
|---|---|---|
| Catégorie | *Banking / Traditional Finance* | Retenue. *Fintech / Crypto* proposait un thème OLED sombre et un vert néon : écarté, un guichet travaille en plein jour et imprime. |
| Style | *Minimalism & Swiss Style* | Retenu : grille, filets, hiérarchie par la taille et la graisse, aucune ombre hors surcouche. |
| Densité | *Data-Dense Dashboard*, 8/10 | Retenue : lignes de 48 px, texte de 14 px, barre latérale de 232 px, en-tête de 56 px. |
| Palette | `#0F172A` · `#1E3A8A` · `#A16207` | Retenue telle quelle, avec un rôle métier pour chaque couleur (§2). |
| Typographie | *Financial Trust* : IBM Plex Sans | Retenue, dans sa version variable (axe de chasse) et avec IBM Plex Mono pour les références. |
| Mouvement | 3/10, *Subtle* | Retenu, sans GSAP : transitions CSS de 150 ms et Motion pour les surcouches. |
| Structure de page | *Trust & Authority + Conversion* | **Écartée** : c'est un plan de site marketing, AKIBA est un outil interne. |
| Boutons ocre, cartes à 12 px avec ombre et survol flottant | Gabarit générique | **Écartés** : l'ocre désigne les retraits, et une surface qui bouge gêne la saisie. |

## 2. Couleurs

Idée directrice : **les deux couleurs de la marque sont les deux opérations du métier.**
Un dépôt est bleu, un retrait est laiton, partout : bouton, tableau, graphique, reçu.
L'agent sait ce qu'il est en train de confirmer avant d'avoir lu. Un retrait n'est pas une
erreur, il n'est donc jamais rouge ; le couple bleu/laiton reste distinct pour les
daltoniens (ΔE 29 en protanopie, seuil 8), ce que vert/rouge ne garantit pas.

| Jeton | Valeur | Rôle | Contraste |
|---|---|---|---|
| `ink` | `#0F172A` | Texte, filets forts | 17,9:1 sur blanc |
| `ink-soft` | `#475569` | Texte secondaire | 7,2:1 sur `canvas` |
| `royal` | `#1E3A8A` | Marque, action principale, **dépôt**, focus | 10,4:1 |
| `royal-deep` | `#172E6E` | Survol | 12,9:1 |
| `royal-wash` | `#E8EEFA` | Sélection, fond de l'état dépôt | — |
| `brass` | `#A16207` | **Retrait** | 4,9:1 |
| `brass-deep` | `#854D0E` | Survol, texte sur `brass-wash` | 6,1:1 |
| `brass-wash` | `#FBF1DC` | Fond de l'état retrait | — |
| `gold` | `#F2BE4B` | Fente du logo et repères **sur fond `royal` uniquement** | 6,0:1 |
| `canvas` | `#F8FAFC` | Fond de page | — |
| `paper` | `#FFFFFF` | Surface de travail | — |
| `muted` | `#E8ECF1` | Barre latérale, pistes, survols | — |
| `line` / `line-strong` | `#E2E8F0` / `#CBD5E1` | Filets | décoratif |
| `control` | `#7C8BA1` | Bordure des champs | 3,5:1 (≥ 3:1 requis) |

Couleurs fonctionnelles, jamais utilisées pour une opération : `success` `#047857`,
`danger` `#B91C1C`, `warning` `#854D0E`. Toujours accompagnées d'une icône et d'un texte.

Graphiques : `#2B50B8` (dépôts) et `#B8740E` (retraits), pas plus clairs des mêmes teintes,
validés pour la bande de clarté, le daltonisme et le contraste.

## 3. Typographie

* **IBM Plex Sans** (variable) : toute l'interface. Dessinée pour la donnée, chiffres
  tabulaires, `l`/`1`/`I` distincts.
* **Chasse étroite** (`.figure`, 85 %) : grands montants uniquement. Un solde à neuf chiffres
  tient sur une ligne et donne au produit sa signature.
* **IBM Plex Mono** : références `AKB-…` et identifiants, à recopier sans erreur.

Échelle : 12 · 13 · 14 · 16 · 20 · 28 · 44. Pas d'intertitre en capitales espacées.
Polices hébergées dans le projet : ni le build ni le navigateur n'appellent Google.

## 4. Signature : l'équation de solde

Tout mouvement s'écrit de la même façon, de la vue d'ensemble au reçu imprimé :

```
solde avant  + dépôt      = solde après        (opération, détail, reçu)
ouverture    + dépôts  − retraits  = clôture   (journée, relevé)
```

C'est le contrôle que fait un caissier. Il remplace la rangée de cartes d'indicateurs.
Chaque terme vient de l'API ; le frontend ne calcule aucun solde.

## 5. Composants

* **Surface** : `paper`, filet `line`, rayon 6 px. Jamais de surface dans une surface.
* **Tableau** : en-tête collant, filets horizontaux seuls, montants alignés à droite, ligne
  cliquable avec un vrai lien. Sous 768 px, il devient une liste de deux lignes.
* **Bouton** : une seule action principale par écran. Hauteur 40 px, 48 px au guichet et sur mobile.
  Le bouton de confirmation prend la couleur de l'opération et reprend son montant.
* **Champ** : libellé visible, aide sous le champ, erreur reliée par `aria-describedby`,
  résumé d'erreurs focalisable après un envoi refusé.
* **Statut** : pastille et texte. La couleur seule ne porte jamais l'information.
* **États** : chaque lecture a ses états chargement (squelette), vide (avec une action),
  erreur (cause et bouton Réessayer).

## 6. Navigation

Barre latérale à partir de 1024 px ; en dessous, barre basse à cinq entrées. La recherche client
est dans l'en-tête de toutes les pages (`Ctrl K`). Fil d'Ariane dès le deuxième niveau.
Raccourcis du guichet : `/` rechercher, `D` dépôt, `R` retrait, `N` nouvelle opération.

## 7. À ne pas faire

Rangée de cartes identiques · vert « parce que fintech » · dégradés violets · ombre décorative ·
emoji en guise d'icône · montant sans unité · solde calculé dans le navigateur · données fictives.

## 8. Contrôle avant livraison

- [ ] Texte ≥ 4,5:1, bordure de contrôle ≥ 3:1
- [ ] Focus visible, parcours complet au clavier
- [ ] `prefers-reduced-motion` respecté
- [ ] 375, 768, 1024 et 1440 px sans défilement horizontal de la page
- [ ] Cibles tactiles ≥ 44 px sur mobile
- [ ] Impression A4 du reçu et du relevé
