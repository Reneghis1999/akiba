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
| Style | *Minimalism & Swiss Style* | Retenu et précisé : « Le registre » (§4). Grille, filets, hiérarchie par la taille et la graisse, aucune carte. |
| Densité | *Data-Dense Dashboard*, 8/10 | Retenue : lignes de 44 px, texte de 14 px, couverture de 232 px, aucune barre en haut sur ordinateur. |
| Palette | `#0F172A` · `#1E3A8A` · `#A16207` | Retenue telle quelle, avec un rôle métier pour chaque couleur (§2). |
| Typographie | *Financial Trust* : IBM Plex Sans | Retenue, dans sa version variable (axe de chasse) et avec IBM Plex Mono pour les références. |
| Mouvement | 3/10, *Subtle* | Retenu, sans GSAP : transitions CSS de 150 ms et Motion pour les surcouches. |
| Structure de page | *Trust & Authority + Conversion* | **Écartée** : c'est un plan de site marketing, AKIBA est un outil interne. |
| Boutons ocre, cartes à 12 px avec ombre et survol flottant | Gabarit générique | **Écartés** : l'ocre désigne les retraits, et une surface qui bouge gêne la saisie. |

## 2. Couleurs

Idée directrice : **les deux couleurs de la marque sont les deux opérations du métier.**
Un dépôt est bleu, un retrait est laiton, un transfert est encre, partout : bouton, onglet, reçu.
L'agent sait ce qu'il est en train de confirmer avant d'avoir lu. Un retrait n'est pas une
erreur, il n'est donc jamais rouge ; le couple bleu/laiton reste distinct pour les
daltoniens (ΔE 29 en protanopie, seuil 8), ce que vert/rouge ne garantit pas.

| Jeton | Valeur | Rôle | Contraste |
|---|---|---|---|
| `ink` | `#0F172A` | Texte, filets forts | 17,9:1 sur blanc |
| `ink-soft` | `#475569` | Texte secondaire | ≥ 6,5:1 sur `rail`, `royal-wash`, `brass-wash` |
| `royal` | `#1E3A8A` | Marque, couverture (navigation), action principale, **dépôt**, focus | 10,4:1 |
| `royal-deep` | `#172E6E` | Survol, recherche sur la couverture, texte sur `royal-wash` | 10,9:1 |
| `royal-wash` | `#E8EEFA` | Colonne et zone de dépôt, sélection | — |
| `sky` | `#C3D0F2` | Texte secondaire sur `royal` et `royal-deep` | 6,7:1 |
| `brass` | `#A16207` | **Retrait** | 4,9:1 |
| `brass-deep` | `#854D0E` | Survol, texte sur `brass-wash` | 6,1:1 |
| `brass-wash` | `#FBF1DC` | Colonne et zone de retrait | — |
| `gold` | `#F2BE4B` | Fente du logo et repères **sur fond `royal` uniquement** | 6,0:1 |
| `paper` | `#FFFFFF` | La page | — |
| `canvas` | `#F8FAFC` | Ligne pressée, pied de fenêtre | — |
| `rail` | `#EFF3F8` | En-tête de tableau, survol de ligne, bureau sous un document | — |
| `muted` | `#E8ECF1` | Pistes, survols, étiquettes | — |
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

## 4. Style : « Le registre »

AKIBA est le registre du guichet. L'interface en reprend l'objet : une **couverture bleue à
onglets**, une **page blanche réglée**, une **colonne bleue pour les dépôts** et une **colonne
laiton pour les retraits**, comme dans un livret d'épargne. Application interne : pas de mise en
scène, pas de texte de vente, l'écran s'ouvre sur le travail.

### L'équation de solde

Tout mouvement s'écrit de la même façon, de la vue d'ensemble au reçu imprimé :

```
solde avant  + dépôt      = solde après        (opération, détail, reçu)
ouverture    + dépôts  − retraits  = solde     (journée)
ouverture    + entrées − sorties   = clôture   (relevé)
```

C'est le contrôle que fait un caissier. Il remplace la rangée de cartes d'indicateurs.
Ses cases portent la teinte des colonnes du tableau : bleu pour ce qui entre, laiton pour ce qui sort.
La journée d'un agent prend un cinquième terme, **Transferts**, seulement si de l'argent est passé chez
le client d'un autre agent. Chaque terme vient de
l'API ; le frontend ne calcule aucun solde. Sur les documents (`sheet`), elle suit le tracé du PDF.

### Connexion

Le registre fermé. La couverture bleue occupe la gauche (44 %) et le formulaire est déjà à même la page,
sans cadre. Son étoffe est le A du logo répété ton sur ton (`Weave`) ; un seul est allumé, blanc avec la
fente dorée. Le logo est à sa place définitive, celle de la navigation.

Quand la connexion réussit, la couverture se replie en 300 ms jusqu'à la largeur de la navigation : le
registre s'ouvre, l'espace de travail apparaît à droite. C'est le seul grand mouvement d'AKIBA. Il
n'utilise que `transform` et disparaît avec `prefers-reduced-motion`.

Sous 1024 px, la couverture est un bandeau de 112 px en haut, sans A allumé, qui se replie en barre de
56 px. Tout tient sans défiler sur un téléphone de 375 × 667.

Sous le formulaire, une seule aide : première connexion ou mot de passe oublié. Le même écran
(`Entrance`) sert à choisir son mot de passe à la première connexion.

## 5. Composants

* **Section** (`Panel`) : titre posé sur un filet d'encre de 2 px, contenu à même la page.
  Ni cadre, ni carte, ni ombre.
* **Tableau** : en-tête `rail`, lignes de 44 px, filets horizontaux seuls, ligne cliquable avec un
  vrai lien. Les mouvements ont **deux colonnes de montant, Entrée et Sortie**, teintées sur toute
  la hauteur ; l'unité FCFA est écrite dans l'en-tête. Le type est aussi dit aux lecteurs d'écran.
  Quand la place manque, l'agent puis la référence s'effacent, puis le tableau devient une liste de
  deux lignes.
* **Opération** : toute la zone de saisie prend la couleur de l'opération. Le choix Dépôt / Retrait / Transfert
  est un onglet joint à la zone. Vérifier, puis confirmer : les deux boutons gardent cette couleur et
  le second reprend le montant. Il ignore les clics réflexes pendant une demi-seconde.
* **Transfert** : encre sur blanc, parce qu'aucune espèce ne passe au guichet. Le bénéficiaire se choisit
  avant le montant ; le récapitulatif montre les deux noms et les deux numéros. Dans les tableaux, il
  garde la colonne Entrée ou Sortie de chaque client, avec le nom de l'autre.
* **Bouton** : une seule action principale par écran, hors du trio Dépôt / Retrait / Transfert. Hauteur 40 px,
  48 px au guichet, 44 px au moins sur mobile.
* **Champ** : libellé visible, aide sous le champ, erreur reliée par `aria-describedby`,
  résumé d'erreurs focalisable après un envoi refusé. Mot de passe : affichable, collable.
* **Accès à remettre** : après la création d'un compte ou un nouveau mot de passe, l'administrateur
  voit une seule fois l'adresse, l'email et le mot de passe, et peut les copier.
* **Document** : feuille blanche posée sur un bureau `rail`, seule ombre de la page.
* **Statut** : pastille et texte. La couleur seule ne porte jamais l'information.
* **États** : chaque lecture a ses états chargement (squelette), vide (avec une action),
  erreur (cause et bouton Réessayer).

## 6. Navigation

À partir de 1024 px, tout est sur la couverture : logo, recherche client (`Ctrl K`), rubriques, puis
la personne connectée et **Se déconnecter** en clair, car les postes sont partagés. La rubrique
ouverte est un onglet blanc qui rejoint la page. En dessous de 1024 px, la couverture se replie en une
bande haute (recherche) et une barre basse à cinq entrées, avec les mêmes onglets.
Retour vers les écrans parents au-dessus du titre, dès le deuxième niveau.
Raccourcis du guichet : `/` rechercher, `D` dépôt, `R` retrait, `T` transfert, `N` client suivant.

## 7. À ne pas faire

Cadres et cartes empilés · rangée de cartes identiques · vert « parce que fintech » · dégradés violets · ombre décorative ·
emoji en guise d'icône · montant sans unité · solde calculé dans le navigateur · données fictives.

## 8. Contrôle avant livraison

- [ ] Texte ≥ 4,5:1, bordure de contrôle ≥ 3:1
- [ ] Focus visible, parcours complet au clavier
- [ ] `prefers-reduced-motion` respecté
- [ ] 375, 768, 1024 et 1440 px sans défilement horizontal de la page
- [ ] Cibles tactiles ≥ 44 px sur mobile
- [ ] Impression A4 du reçu et du relevé
