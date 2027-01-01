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
| Sécurité | Tout le personnel partageait un seul quota de connexion | Quota par compte, plus un plafond pour le serveur |
| Sécurité | Mot de passe de base par défaut accepté en production, ports de la base et de l'API ouverts à tous | Secrets obligatoires, un seul port publié, sur `127.0.0.1` |
| Produit | Page vitrine publique à la racine | `/` mène à la connexion ou au tableau de bord |
| Produit | Pas de modification d'un agent, page Wallets en double de Clients | Fiche agent modifiable, wallet dans la fiche client |
| Interface | Cinq cartes identiques, graphique sans échelle, Express vide avant la saisie | Équation de solde, graphique gradué, clients récents proposés |
| Interface | Tableaux coupés sur les écrans moyens | Colonnes selon la largeur du cadre, liste sur téléphone |
| Interface | Police Google nécessaire pendant le build | IBM Plex servie par l'application |

## Limites connues

* L'administrateur renouvelle le mot de passe d'un agent depuis sa fiche. Personne ne change encore le
  sien : pour le seul administrateur, `manage.py changepassword` (voir [PRODUCTION.md](PRODUCTION.md)).
* Pas de pièce jointe : seuls le type et le numéro de la pièce d'identité sont enregistrés.
* Une opération erronée se corrige par l'opération inverse, l'historique étant immuable.
