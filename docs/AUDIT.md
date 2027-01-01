# Audit d'AKIBA et suites données

État du dépôt au commit `7abd27b`, avant la refonte. À ce moment, les 56 tests backend et les
17 tests frontend passaient, ainsi que le lint et le contrôle des types.

## Architecture trouvée

Django REST + PostgreSQL, Next.js en intermédiaire (BFF) et Docker Compose. Le socle était sain
et a été conservé : services métier séparés des vues, JWT en cookies `httpOnly`, verrouillage du
wallet pendant une opération, montants en `Decimal`, idempotence, périmètre par agent.

## Problèmes et corrections

| Domaine | Constat | Correction |
|---|---|---|
| Backend | Un filtre `created_by` invalide provoquait une erreur 500 | Paramètres validés, réponse 400 |
| Backend | Chercher « Prénom Nom » ne trouvait rien dans les wallets et les transactions | Recherche mot par mot |
| Backend | Relevés et reçus calculés dans le navigateur | Calculés par le serveur, exports PDF et CSV compris |
| Backend | Rien ne permettait de vérifier une opération avant de l'enregistrer | `POST transactions/preview/`, mêmes règles, aucune écriture |
| Backend | Schéma OpenAPI incomplet (tableau de bord, activité) | Réponses décrites, schéma validé sans avertissement |
| Sécurité | Une requête SQL directe pouvait modifier une transaction | Trigger PostgreSQL : modification et suppression refusées |
| Sécurité | Tout le personnel partageait un seul quota de connexion | Quota par compte (complété depuis, voir plus bas) |
| Sécurité | Mot de passe de base par défaut accepté en production, ports de la base et de l'API ouverts à tous | Secrets obligatoires, un seul port publié, sur `127.0.0.1` |
| Produit | Page vitrine publique à la racine | `/` mène à la connexion ou au tableau de bord |
| Produit | Pas de modification d'un agent, page Wallets en double de Clients | Fiche agent modifiable, wallet dans la fiche client |
| Interface | Cinq cartes identiques, graphique sans échelle, Express vide avant la saisie | Équation de solde, graphique gradué, clients récents proposés |
| Interface | Tableaux coupés sur les écrans moyens | Colonnes selon la largeur du cadre, liste sur téléphone |
| Interface | Police Google nécessaire pendant le build | IBM Plex servie par l'application |

## Revue de sécurité du 1er janvier 2027

Passés en revue : dépendances, historique Git, authentification, droits, échanges entre navigateur,
Next.js et Django, en-têtes, conteneurs, et le site en ligne vu de l'extérieur.

| Constat | Correction |
|---|---|
| Django 6.0.7 touché par 20 avis de sécurité publiés depuis | Django 6.0.11 |
| Qui créait un compte en connaissait le mot de passe pour toujours | Mot de passe provisoire, à remplacer avant tout autre accès |
| Personne ne pouvait changer son propre mot de passe | *Profil → Changer mon mot de passe* |
| Une session restait ouverte sur un poste abandonné, et sans limite si elle servait | 15 min sans activité, 1 h navigateur fermé, 12 h au plus |
| 60 essais par minute, de n'importe où, bloquaient la connexion de tout le personnel | Limite par connexion internet au lieu d'une limite commune |
| 14 400 essais de mot de passe possibles par jour sur un compte | 40 par heure au plus |
| Aucune *Content Security Policy* | Politique stricte avec un jeton par réponse |
| Formulaire envoyé avant la fin du chargement : mot de passe dans l'adresse | Envoi en `POST`, jamais lu, et page rechargée vide |
| Déconnexion sans réseau : la session restait ouverte sans le dire | Message clair |
| Aucune trace des connexions et des refus | Journal `akiba.security`, sans donnée personnelle |
| Clé secrète courte acceptée en production | Refus de démarrer |
| Conteneurs de production avec les droits par défaut, interface de développement visible du réseau local | Aucune capacité Linux, port limité au poste |

Vérifiés sans rien trouver : secrets dans l'historique Git, paquets npm, injection SQL, formules dans les
exports CSV, accès aux données d'un autre agent, adresses de Django en ligne.

Suivi : Pillow (utilisé par les PDF) a un avis sans correctif publié, CVE-2026-137940, qui demande
d'ouvrir une image piégée. AKIBA n'ouvre aucune image reçue.

## Limites connues

* Pas de second facteur à la connexion.
* Après un trop grand nombre d'essais sur un compte, son titulaire attend lui aussi la fin du délai.
* Pas de pièce jointe : seuls le type et le numéro de la pièce d'identité sont enregistrés.
* Une opération erronée se corrige par l'opération inverse, l'historique étant immuable.
