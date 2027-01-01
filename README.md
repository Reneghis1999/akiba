# AKIBA

Plateforme interne de gestion de portefeuilles électroniques. Les agents AKIBA enregistrent
des clients, effectuent des dépôts et des retraits en espèces sur leurs wallets, et transfèrent de
l'argent d'un client à un autre. Les administrateurs supervisent l'ensemble de l'activité et gèrent les comptes des agents.

> Application interne : pas de page publique, pas d'inscription. Chaque compte est créé par un
> administrateur.

![Vue d'ensemble](docs/captures/vue-ensemble.png)

## Fonctionnalités

| Domaine | Ce qui est livré |
|---|---|
| Authentification | JWT en cookies `httpOnly`, mot de passe choisi par chacun à sa première connexion, déconnexion automatique après 15 minutes sans activité, tentatives limitées par compte et par connexion internet |
| Vue d'ensemble | position du jour (ouverture + dépôts − retraits = solde), volumes de 14 jours, dernières opérations, derniers clients ; journée comptable Africa/Lomé |
| Clients | création avec ouverture automatique du wallet à 0 FCFA, recherche, filtres, modification limitée (identité et pièce verrouillées) |
| Transactions | dépôt et retrait vérifiés par le serveur avant confirmation, atomiques, idempotents, immuables, référence `AKB-XXXXXXXXXX` |
| Transferts | d'un client AKIBA à un autre, sans frais : les deux soldes changent ensemble ou pas du tout, même référence des deux côtés, reçu pour chacun |
| Express | `Ctrl K` pour chercher un client, puis `D` dépôt, `R` retrait, `T` transfert, tout au clavier |
| Documents | reçu et relevé de compte calculés par le serveur, impression, PDF, CSV |
| Agents (ADMIN) | création, modification, activation, désactivation avec coupure immédiate de l'accès, activité ; aucune suppression |

| Express | Relevé |
|---|---|
| ![Express](docs/captures/express.png) | ![Relevé](docs/captures/releve.png) |

## Architecture

```
Navigateur ──► Next.js (BFF)  ──►  Django REST API  ──►  PostgreSQL
              /api/session          /api/v1/…
              /api/backend/*        View → Serializer → Service → ORM
              cookies httpOnly
```

* Le navigateur ne parle **qu'au frontend**. Les JWT restent dans des cookies `httpOnly`
  posés par le serveur Next.js, qui relaie les appels vers Django. Aucun jeton n'est lisible
  en JavaScript ni stocké dans `localStorage`.
* Côté Django, chaque application (`users`, `clients`, `wallets`, `transactions`,
  `dashboard`) sépare vues, serializers et **services** ; toute règle métier vit dans les
  services, jamais dans les vues ni dans le frontend.

```
backend/
  config/         settings, urls (API, OpenAPI, santé)
  core/           pagination, permissions, erreurs métier, montants, dates Lomé, outils de test
  users/          modèle User (UUID, email, rôle ADMIN/AGENT), auth, gestion des agents
  clients/        modèle Client, sélecteur de périmètre, services création/mise à jour
  wallets/        modèle Wallet (lecture seule par l'API)
  transactions/   modèle Transaction immuable, service perform_operation
  dashboard/      agrégats (7 requêtes SQL quel que soit le volume)
frontend/         Next.js 16, voir frontend/README.md
design-system/    couleurs, typographie et règles d'interface (akiba/MASTER.md)
docs/             AUDIT.md, PRODUCTION.md, VERCEL.md, captures
.claude/skills/   skill UI/UX Pro Max, utilisé par Claude Code
```

## Stack

* **Backend** : Python 3.12, Django 6.0, Django REST Framework 3.18, SimpleJWT,
  drf-spectacular (OpenAPI 3), ReportLab (PDF), psycopg 3, gunicorn, WhiteNoise.
* **Base de données** : PostgreSQL 16.
* **Frontend** : Next.js 16 (App Router), React 19, TypeScript strict, Tailwind CSS 4,
  TanStack Query 5, React Hook Form + Zod, Vitest, Playwright.
* **Infrastructure** : Docker, Docker Compose.

## Démarrage avec Docker

Prérequis : Docker Engine 24+ et Docker Compose v2.24+.

```bash
cp .env.example .env
```

Choisissez `AKIBA_ADMIN_EMAIL` et `AKIBA_ADMIN_PASSWORD` (10 caractères au moins) dans `.env` :
ce compte administrateur est créé au premier démarrage. Puis :

```bash
docker compose up --build
```

Ouvrez **http://localhost:3000** et connectez-vous.

| Service | Adresse | Rôle |
|---|---|---|
| frontend | http://localhost:3000 | application, seule adresse nécessaire |
| backend | http://localhost:8000/api/docs/ | documentation Swagger, API, admin Django |
| db | localhost:5432 | PostgreSQL (volume `akiba_postgres_data`) |

* Les services démarrent dans l'ordre (base, backend, frontend), chacun attendant que le
  précédent soit en bonne santé. Les migrations s'appliquent toutes seules.
* Le code est monté dans les conteneurs : toute modification est prise en compte sans
  redémarrage. Si ce n'est pas le cas sous Windows, mettez `AKIBA_WATCH_POLL_MS=1000` dans `.env`.
* Après l'ajout d'un paquet npm : `docker compose up --build --renew-anon-volumes`.
  La base n'est pas concernée.
* Ports déjà pris : `FRONTEND_PUBLISHED_PORT`, `BACKEND_PUBLISHED_PORT`, `POSTGRES_PUBLISHED_PORT`.
* `docker compose down` arrête tout et garde les données. N'ajoutez jamais `-v` : cette option
  détruit la base.

Production : configuration séparée, voir **[docs/PRODUCTION.md](docs/PRODUCTION.md)**.

## Installation sans Docker

```bash
# Base de données
createuser -P akiba && createdb -O akiba akiba

# Backend
cd backend
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env              # POSTGRES_HOST=localhost
python manage.py migrate
python manage.py runserver        # http://127.0.0.1:8000

# Frontend (autre terminal)
cd frontend
cp .env.example .env.local        # AKIBA_API_URL=http://127.0.0.1:8000
npm install
npm run dev                       # http://localhost:3000
```

## Variables d'environnement

Avec Docker, un seul fichier : `.env` à la racine (modèle : `.env.example`). Sans Docker,
`backend/.env` et `frontend/.env.local`.

| Variable | Défaut | Rôle |
|---|---|---|
| `AKIBA_ADMIN_EMAIL` / `PASSWORD` / `FIRST_NAME` / `LAST_NAME` | vide | premier administrateur, créé s'il n'existe pas |
| `POSTGRES_DB` / `USER` / `PASSWORD` | `akiba` | base de données |
| `DJANGO_SECRET_KEY` | clé de dev | **obligatoire** en production, aléatoire, 32 caractères au moins |
| `DJANGO_DEBUG` | `True` | `False` en production |
| `DJANGO_ALLOWED_HOSTS` | `localhost,127.0.0.1,backend` | hôtes acceptés par Django |
| `DJANGO_CSRF_TRUSTED_ORIGINS` / `CORS_ALLOWED_ORIGINS` | `http://localhost:3000,…` | origines de confiance |
| `DJANGO_SECURE_SSL_REDIRECT` | `True` si `DEBUG=False` | redirection HTTPS par Django |
| `JWT_ACCESS_MINUTES` / `JWT_REFRESH_HOURS` | `15` / `1` | durée des jetons ; le second est renouvelé tant qu'AKIBA sert |
| `JWT_SESSION_HOURS` | `12` | durée totale d'une session, même utilisée sans arrêt |
| `AKIBA_LOGIN_THROTTLE` / `AKIBA_LOGIN_HOURLY_THROTTLE` | `10/min` / `40/hour` | tentatives de connexion par compte |
| `AKIBA_LOGIN_ADDRESS_THROTTLE` | `30/min` | tentatives depuis une même connexion internet |
| `AKIBA_RECIPIENT_PHONE_THROTTLE` | `30/min` | recherches d'un bénéficiaire par numéro complet, par agent |
| `AKIBA_MAX_OPERATION_AMOUNT` | `10000000` | plafond d'une opération (FCFA) |
| `AKIBA_API_URL` (frontend) | `http://backend:8000` sous Docker | adresse de Django, lue par le serveur Next.js seulement |
| `DATABASE_URL` | vide | adresse d'une base hébergée ; remplace alors toutes les variables `POSTGRES_*` |

Aucun secret n'est exposé au navigateur ni placé dans une variable `NEXT_PUBLIC_*`.

## Migrations

```bash
docker compose exec backend python manage.py migrate          # appliquées aussi au démarrage
docker compose exec backend python manage.py makemigrations   # après une modification de modèle
```

**Base créée avant cette version** : l'ancien backend appliquait les migrations de Django avec
le modèle utilisateur par défaut. AKIBA utilise désormais `users.User` ; une telle base
provoque `InconsistentMigrationHistory` au démarrage. Le volume n'est jamais supprimé
automatiquement : sauvegardez-le (`docker compose exec db pg_dump -U akiba akiba > sauvegarde.sql`),
puis décidez de repartir d'une base vide (`docker compose down -v`, **destructif**) ou de
migrer les données à la main.

## Créer un administrateur

Au démarrage, via `AKIBA_ADMIN_EMAIL` et `AKIBA_ADMIN_PASSWORD` (idempotent), ou à tout moment :

```bash
docker compose exec backend python manage.py createsuperuser
```

## Comptes des agents

L'administrateur ouvre *Agents → Nouvel agent*, saisit le nom, l'email et un mot de passe provisoire,
puis remet à la personne les accès affichés. À sa première connexion, l'agent choisit son propre mot de
passe, que personne d'autre ne connaît, et travaille aussitôt : clients, dépôts, retraits, documents.
Il ne voit que ses clients et n'a pas accès aux comptes.

* **Mot de passe oublié** : *Agents → la personne → Nouveau mot de passe*. L'ancien cesse de
  fonctionner, ses sessions sont fermées, et il en choisit un nouveau en revenant.
* **Changer le sien** : *Profil → Changer mon mot de passe*, pour tous, administrateurs compris.
* **Départ** : *Désactiver*. L'accès est coupé aussitôt, l'historique reste à son nom.

## API

Préfixe `/api/v1/`. Documentation interactive : `/api/docs/` (Swagger) et `/api/redoc/` ;
schéma OpenAPI brut : `/api/schema/`. Santé : `/api/health/`.

| Méthode | Route | Accès |
|---|---|---|
| POST | `auth/login/` · `auth/refresh/` · `auth/logout/` | public |
| GET | `auth/me/` | connecté |
| POST | `auth/password/` (son propre mot de passe, ferme ses autres sessions) | connecté |
| GET, POST | `users/` | ADMIN |
| GET, PATCH | `users/{id}/` | ADMIN |
| GET | `users/{id}/activity/` | ADMIN |
| POST | `users/{id}/activate/` · `users/{id}/deactivate/` | ADMIN |
| POST | `users/{id}/password/` (nouveau mot de passe, ferme ses sessions) | ADMIN |
| GET, POST | `clients/` | connecté (périmètre) |
| GET, PATCH | `clients/{id}/` | connecté (périmètre) |
| GET | `clients/{id}/recipients/?search=` (bénéficiaires possibles, sans solde) | connecté (périmètre) |
| GET | `clients/{id}/wallet/` · `wallets/` · `wallets/{id}/` | connecté (périmètre) |
| GET | `clients/{id}/statement/` · `statement/pdf/` · `statement/csv/` | connecté (périmètre) |
| GET | `transactions/` · `transactions/{id}/` · `transactions/{id}/receipt/` (PDF) | connecté (périmètre) |
| POST | `transactions/preview/` (n'écrit rien) | connecté (périmètre) |
| POST | `transactions/deposit/` · `transactions/withdraw/` · `transactions/transfer/` | connecté (périmètre) |
| GET | `dashboard/` | connecté (périmètre) |

Dépôt et retrait : corps `{"client_id": "<uuid>", "amount": "15000.00"}` et en-tête
facultatif `Idempotency-Key: <uuid>`. Un renvoi avec la même clé renvoie la transaction
d'origine (`200`, en-tête `Idempotent-Replayed: true`) ; la même clé avec un autre contenu
est refusée (`409 idempotency_conflict`). Les refus métier portent un `code` stable
(`password_change_required`, `insufficient_funds`, `client_inactive`, `duplicate_client`, `self_deactivation`,
`last_admin`…).

Transfert : même corps avec `"recipient_id": "<uuid>"`. AKIBA écrit deux transactions liées, une
sortie chez l'expéditeur et une entrée chez le bénéficiaire, sous la même référence ; la réponse est
celle de l'expéditeur. Refus propres au transfert : `same_client`, `recipient_inactive`.

## Rôles

| | ADMIN | AGENT |
|---|---|---|
| Clients | tous | ceux qu'il a enregistrés |
| Dépôts, retraits | tous les wallets | wallets de ses clients |
| Transferts | de tout client vers tout client | de ses clients vers tout client ; celui d'un autre agent se trouve par son numéro complet, et son solde n'est jamais montré |
| Historique | complet, filtrable par agent | opérations sur ses clients |
| Tableau de bord | global | son périmètre |
| Agents | gestion complète | aucun accès |

Le périmètre est appliqué par le backend sur chaque requête ; une ressource hors périmètre
répond `404`. Le frontend masque seulement ce que l'API refuserait.

## Tests

```bash
docker compose exec backend python manage.py test
```

```bash
cd frontend && npm install && npm run lint && npm run typecheck && npm test && npm run build
```

**Bout en bout**, dans un vrai navigateur, sur la stack démarrée :

```bash
npx playwright install chromium
```

```bash
AKIBA_ADMIN_EMAIL=admin@akiba.local AKIBA_ADMIN_PASSWORD='…' npm run test:e2e
```

| Suite | Contenu |
|---|---|
| Backend (118 tests, PostgreSQL) | authentification, droits, clients et unicité, wallets, dépôts, retraits, transferts, solde insuffisant, **concurrence**, idempotence, immuabilité en SQL, historique, tableau de bord, reçus, relevés |
| Frontend (39 tests) | montants, dates, périodes, échelle du graphique, erreurs de l'API, navigation par rôle, inactivité, politique de sécurité |
| Bout en bout (17 tests) | journée complète d'un guichet (de la création de l'agent au transfert et au retrait refusé), accès, formulaires, coupure réseau, agent désactivé, mot de passe, inactivité, protections du navigateur, quatre largeurs d'écran |

Les tests de bout en bout créent de vrais clients et de vraies opérations, impossibles à
supprimer : ne les lancez jamais sur une base de production.

## Sécurité

**Comptes et sessions**

* Mots de passe hachés par Django (PBKDF2), 10 caractères au moins, validateurs activés.
* Un mot de passe remis par un administrateur n'ouvre rien d'autre que son remplacement.
* Une session se ferme après 15 minutes sans activité (avertissement une minute avant), après 1 heure
  navigateur fermé, et après 12 heures dans tous les cas.
* Compte désactivé ou mot de passe changé : sessions révoquées, accès coupé à la requête suivante.
* Essais de mot de passe limités par compte (par minute et par heure) et par connexion internet. Chaque
  connexion, refus et changement est journalisé (`akiba.security`), sans email ni mot de passe.

**Navigateur et serveur**

* Cookies `httpOnly`, `SameSite=Lax`, `Secure` en production ; origine vérifiée sur chaque écriture.
* *Content Security Policy* stricte : seuls les scripts d'AKIBA s'exécutent, aucune donnée ne part
  ailleurs, aucune page ne s'affiche dans un autre site.
* Django n'est jamais exposé ; les conteneurs de production tournent sans privilège.

**Argent**

* Montants en `Decimal` ; contraintes SQL : solde ≥ 0, montant > 0,
  `balance_after = balance_before ± amount`.
* Transactions immuables, garanti par le modèle **et** par un trigger PostgreSQL.
* Transfert : un second trigger refuse à la base d'enregistrer un seul des deux côtés.
* Aucun secret dans Git : `.env` est ignoré, seuls les `.env.example` sont versionnés.

## Déploiement sur Vercel

Interface, API et base dans un seul projet Vercel, sans adresse publique pour Django :
voir [`docs/VERCEL.md`](docs/VERCEL.md). Sur son propre serveur : [`docs/PRODUCTION.md`](docs/PRODUCTION.md).

## Concevoir l'interface avec le skill UI/UX Pro Max

Le skill officiel est versionné dans `.claude/skills/`, Claude Code le détecte à l'ouverture du
dépôt. Demandez une tâche d'interface, ou appelez-le directement :

```
/ui-ux-pro-max améliore la fiche client sur téléphone
```

Sa base se consulte aussi en ligne de commande :

```bash
python3 .claude/skills/ui-ux-pro-max/scripts/search.py "data table" --domain ux
```

Les choix propres à AKIBA sont dans [`design-system/akiba/MASTER.md`](design-system/akiba/MASTER.md),
à lire avant toute modification de l'interface.
