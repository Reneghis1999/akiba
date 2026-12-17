# AKIBA — contrat API frontend ↔ Django

## 1. État du backend AKIBA (audit du 17/12/2026)

Le dossier `backend/` du dépôt contient un projet Django 6 configuré (DRF, SimpleJWT,
django-cors-headers, drf-spectacular, PostgreSQL) **mais aucune application métier** :
pas de modèle, pas de serializer, pas de vue. `config/urls.py` n'expose que `/admin/`.

Le frontend est donc raccordé au **contrat cible** du backend de référence FLUJO
(`Reneghis1999/flujo-wallet`, dossier `backend/apps/`), dont AKIBA est le successeur.
Tant que ces routes n'existent pas côté AKIBA, chaque écran affiche l'état
« Endpoint backend manquant » (code `endpoint_unavailable`) : aucune donnée n'est simulée.

## 2. Architecture d'appel

```
Navigateur ──► /api/session            (Next.js route handler : login / logout)
           ──► /api/backend/<chemin>   (Next.js route handler : proxy authentifié)
                    │  ajoute Authorization: Bearer <access> depuis un cookie httpOnly
                    │  rafraîchit le jeton (POST /auth/refresh/) sur 401 puis rejoue
                    ▼
              AKIBA_API_URL/api/v1/<chemin>/
```

* Les jetons JWT ne sont jamais lisibles par le JavaScript (cookies `akiba_access`,
  `akiba_refresh`, `httpOnly`, `SameSite=Lax`, `Secure` en production).
* Le backend n'a donc pas besoin d'autoriser le domaine Vercel en CORS : les appels
  partent du serveur Next.js.
* Racines autorisées par le proxy : `auth/me`, `clients`, `wallets`, `transactions`,
  `dashboard`, `users`. Méthodes : GET, POST, PATCH (pas de DELETE).

## 3. Tableau de correspondance

| Fonctionnalité | Endpoint (contrat cible) | Payload | Réponse | Écran |
|---|---|---|---|---|
| Login | `POST /api/v1/auth/login/` | `{email, password}` | `{access, refresh, user{id,email,first_name,last_name,role}}` | `/login` |
| Refresh | `POST /api/v1/auth/refresh/` | `{refresh}` | `{access, refresh}` (rotation) | BFF |
| Me | `GET /api/v1/auth/me/` | — | `{id, first_name, last_name, email, role, created_at, updated_at}` | shell, `/dashboard/profile` |
| Liste clients | `GET /api/v1/clients/?page=&page_size=&search=` | — | `Paginated<Client>` | `/dashboard/clients` |
| Création client | `POST /api/v1/clients/` | `{first_name, last_name, gender, birth_date, phone_number, email\|null, address, identity_document_type, identity_document_number}` | `Client` (wallet créé à 0) | `/dashboard/clients/new` |
| Détail client | `GET /api/v1/clients/{id}/` | — | `Client` | `/dashboard/clients/[id]` |
| Modification | `PATCH /api/v1/clients/{id}/` | `{first_name?, last_name?, phone_number?, email?, address?, is_active?}` | `Client` | `/dashboard/clients/[id]/edit` |
| Wallet | `GET /api/v1/wallets/{client_id}/` | — | `{id, client, balance, created_at, updated_at}` | fiche client, Express |
| Transactions | `GET /api/v1/transactions/?page=&page_size=&type=&client=` | — | `Paginated<Transaction>` | `/dashboard/transactions` |
| Dépôt / retrait | `POST /api/v1/transactions/create/` | `{client, transaction_type, amount}` | `Transaction` (201) | `/dashboard/transactions/new`, Express |
| Détail transaction | `GET /api/v1/transactions/{id}/` | — | `Transaction` | `/dashboard/transactions/[id]`, reçu |
| Dashboard | `GET /api/v1/dashboard/` | — | `{total_clients, total_wallets, total_balance, today_deposits, today_withdrawals, recent_clients[], recent_transactions[]}` | `/dashboard` |
| Agents | **absent** | — | — | `/dashboard/agents` (état « endpoints manquants ») |

`Client`, `Wallet`, `Transaction` : voir `src/types/api.ts` (copie exacte des serializers).
Montants : chaînes décimales DRF (`"1500.00"`), traitées en centimes `bigint` côté frontend.

## 4. Anomalie constatée dans le backend de référence

Testé de bout en bout contre une copie locale de FLUJO :

* **`POST /transactions/create/` renvoie 500.** `TransactionSerializer` déclare `client`
  dans `read_only_fields` ; la valeur envoyée est ignorée et la vue lève
  `KeyError: 'client'`. Correctif : retirer `client` de `read_only_fields` (le champ devient
  un `PrimaryKeyRelatedField` écrivable). Avec ce correctif appliqué localement, tout le
  parcours dépôt / retrait / reçu / relevé fonctionne.
* `GET /dashboard/` ne filtre pas par rôle : un AGENT reçoit les totaux de toute la plateforme.
* `BLACKLIST_AFTER_ROTATION=True` sans l'app `rest_framework_simplejwt.token_blacklist` :
  la rotation n'invalide pas les anciens refresh tokens.

## 5. Endpoints / champs manquants pour couvrir toutes les fonctionnalités

| Besoin | Proposition | Utilisé par |
|---|---|---|
| Gestion des agents | `GET/POST /api/v1/users/`, `GET/PATCH /api/v1/users/{id}/` (`is_active`), ADMIN | `src/lib/users.ts`, `/dashboard/agents` |
| Nom de l'agent sur les opérations | `performed_by_name` (ou objet imbriqué) dans `TransactionSerializer` | listes, reçus |
| Nom du client sur les opérations | `client_name`, `client_phone` dans `TransactionSerializer` (évite un appel par client) | listes, dashboard |
| Solde avant / après | `balance_before`, `balance_after` enregistrés à la création de la transaction | reçus, relevés |
| Filtre par période | `created_after`, `created_before` sur `/transactions/` | journal, relevés |
| Filtre par agent | `performed_by` sur `/transactions/` (ADMIN) | journal, activité agent |
| Filtre statut client | `is_active` sur `/clients/` | liste clients |
| Soldes d'ouverture / clôture | `GET /api/v1/wallets/{client_id}/statement/?from=&to=` → `{opening_balance, closing_balance, ...}` | relevés |
| Déconnexion serveur | `POST /api/v1/auth/logout/` (blacklist du refresh) | logout |
| Idempotence | en-tête `Idempotency-Key` sur `/transactions/create/` | protection double soumission réseau |

Le relevé actuel charge **toutes** les pages de `/transactions/?client=` (page_size 100)
avant tout calcul et refuse de s'afficher si le nombre chargé diffère de `count`.
Pour un AGENT, l'API ne renvoie que ses propres opérations : le relevé le signale.
