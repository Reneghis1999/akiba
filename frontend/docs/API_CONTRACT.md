# AKIBA — écrans ↔ API

Toutes les routes sont préfixées par `/api/v1/` côté Django et appelées par le navigateur via
le proxy Next.js `/api/backend/…`. Le schéma OpenAPI de référence est servi par Django
(`/api/schema/`, Swagger sur `/api/docs/`).

| Écran | Endpoint(s) | Rôle |
|---|---|---|
| Connexion | `POST auth/login/` · `POST auth/refresh/` · `POST auth/logout/` | public / tous |
| Profil, shell | `GET auth/me/` · `POST auth/password/` (les jetons renvoyés restent côté serveur) | tous |
| Vue d'ensemble | `GET dashboard/` | ADMIN : global · AGENT : ses clients |
| Clients (liste) | `GET clients/?search=&is_active=&gender=&created_by=&ordering=&page=` | `created_by` ADMIN seulement |
| Client (création) | `POST clients/` — wallet ouvert à 0 dans la même transaction SQL | tous |
| Client (fiche, édition) | `GET/PATCH clients/{id}/` — identité et pièce non modifiables | tous (périmètre) |
| Wallet d'un client | `GET clients/{id}/wallet/` | tous (périmètre) |
| Transactions | `GET transactions/?search=&type=&client=&performed_by=&created_after=&created_before=` | `performed_by` ADMIN seulement |
| Vérification avant confirmation | `POST transactions/preview/` `{client_id, transaction_type, amount}` — mêmes règles, rien n'est écrit | tous (périmètre) |
| Dépôt / retrait | `POST transactions/deposit/` · `POST transactions/withdraw/` `{client_id, amount}` + en-tête `Idempotency-Key` | tous (périmètre) |
| Détail, reçu à l'écran | `GET transactions/{id}/` | tous (périmètre) |
| Reçu PDF | `GET transactions/{id}/receipt/` | tous (périmètre) |
| Relevé | `GET clients/{id}/statement/?date_from=&date_to=` · `statement/pdf/` · `statement/csv/` | tous (périmètre) |
| Agents | `GET/POST users/` · `GET/PATCH users/{id}/` · `POST users/{id}/activate|deactivate/` · `GET users/{id}/activity/` | ADMIN |

## Erreurs métier

Les refus métier portent un `code` stable dans le corps JSON, utilisé par l'interface :

| Code | HTTP | Sens |
|---|---|---|
| `insufficient_funds` | 400 | retrait supérieur au solde ; rien n'est écrit |
| `client_inactive` | 400 | opération sur un client désactivé |
| `amount_above_limit` | 400 | montant supérieur au plafond d'une opération |
| `idempotency_conflict` | 409 | même clé réutilisée pour une autre opération |
| `duplicate_client` | 409 | téléphone ou numéro de pièce déjà enregistré |
| `self_deactivation` / `last_admin` | 400 | désactivation refusée |
| `user_inactive` | 401 | compte désactivé au moment du refresh |

`GET wallets/` existe aussi dans l'API (lecture seule) ; l'interface montre le wallet dans la fiche client.

Une opération rejouée avec la même clé renvoie la transaction d'origine (200) et l'en-tête
`Idempotent-Replayed: true`.
