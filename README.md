# AKIBA

Plateforme interne de gestion de portefeuilles électroniques. Les agents AKIBA enregistrent
des clients et effectuent des dépôts et des retraits en espèces sur leurs wallets. Les
administrateurs supervisent l'ensemble de l'activité et gèrent les comptes des agents.

> Pas d'inscription publique : chaque compte est créé par un administrateur.

## Fonctionnalités

| Domaine | Ce qui est livré |
|---|---|
| Authentification | JWT (accès 15 min, refresh 24 h avec rotation et liste noire), déconnexion qui révoque le refresh, limitation à 10 tentatives de connexion par minute |
| Agents (ADMIN) | liste filtrable, création, fiche, activation et désactivation (avec révocation des sessions), activité chiffrée ; aucune suppression |
| Clients | création avec ouverture automatique du wallet à 0, recherche multi-mots, filtres, pagination, modification limitée (identité et pièce verrouillées) |
| Wallets | un wallet par client, solde jamais négatif (contrainte SQL), jamais modifiable directement |
| Transactions | dépôt et retrait atomiques (`select_for_update`), montants en `Decimal`, clé d'idempotence, enregistrements immuables, référence unique `AKB-XXXXXXXXXX` |
| Historique | recherche, type, client, agent (ADMIN), période, pagination ; client et agent inclus dans chaque ligne |
| Tableau de bord | totaux, flux du jour, volumes des 14 derniers jours, derniers clients et opérations ; journée comptable Africa/Lomé |
| Documents | reçu imprimable et PDF, relevé de compte par période (CSV et PDF) avec soldes d'ouverture et de clôture |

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
  core/           pagination, permissions, erreurs métier, dates Lomé, outils de test
  users/          modèle User (UUID, email, rôle ADMIN/AGENT), auth, gestion des agents
  clients/        modèle Client, sélecteur de périmètre, services création/mise à jour
  wallets/        modèle Wallet (lecture seule par l'API)
  transactions/   modèle Transaction immuable, service perform_operation
  dashboard/      agrégats (7 requêtes SQL quel que soit le volume)
frontend/         Next.js 16, voir frontend/README.md
```

## Stack

* **Backend** : Python 3.12, Django 6.0, Django REST Framework 3.18, SimpleJWT,
  drf-spectacular (OpenAPI 3), django-cors-headers, psycopg 3, gunicorn, WhiteNoise.
* **Base de données** : PostgreSQL 16.
* **Frontend** : Next.js 16 (App Router), React 19, TypeScript strict, Tailwind CSS 4,
  TanStack Query 5, React Hook Form + Zod, Vitest.
* **Infrastructure** : Docker, Docker Compose.

## Démarrage avec Docker

Prérequis : Docker Engine 24+ et Docker Compose v2.24+.

```bash
cp backend/.env.example backend/.env
```

Renseignez au minimum `AKIBA_ADMIN_EMAIL` et `AKIBA_ADMIN_PASSWORD` dans `backend/.env`
pour que le premier administrateur soit créé au démarrage, puis :

```bash
docker compose up --build
```

| Service | Adresse | Rôle |
|---|---|---|
| frontend | http://localhost:3000 | application (seule adresse à ouvrir dans le navigateur) |
| backend | http://localhost:8000/api/docs/ | documentation Swagger, API, admin Django |
| db | localhost:5432 | PostgreSQL (volume `akiba_postgres_data`) |

En développement, le code de `backend/` et `frontend/` est monté dans les conteneurs :
Django (`runserver`) et Next.js (`next dev`) se rechargent à chaque modification.
Le frontend joint Django par le nom interne `http://backend:8000` ; ce nom n'est jamais
envoyé au navigateur.

Ports déjà occupés : `POSTGRES_PUBLISHED_PORT`, `BACKEND_PUBLISHED_PORT` et
`FRONTEND_PUBLISHED_PORT` changent les ports publiés (ex. `POSTGRES_PUBLISHED_PORT=55432`).

### Configuration de production

```bash
export DJANGO_SECRET_KEY="$(python3 -c 'import secrets; print(secrets.token_urlsafe(50))')"
docker compose -f docker-compose.yml -f docker-compose.prod.yml up --build -d
```

Ce mode lance gunicorn (`DEBUG=False`, fichiers statiques collectés et servis par WhiteNoise),
le build Next.js *standalone*, sans montage de sources, et ne publie que le port du frontend.
Placez un reverse proxy TLS (Caddy, Nginx, Traefik) devant le port 3000, puis passez
`DJANGO_SECURE_SSL_REDIRECT=True`. La même variable `DJANGO_SECRET_KEY` est requise pour
toute commande sur cette configuration (`down`, `logs`…).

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

Backend (`backend/.env`, modèle : `backend/.env.example`) :

| Variable | Défaut | Rôle |
|---|---|---|
| `DJANGO_DEBUG` | `True` | `False` en production |
| `DJANGO_SECRET_KEY` | clé de dev | **obligatoire** dès que `DEBUG=False` |
| `DJANGO_ALLOWED_HOSTS` | `localhost,127.0.0.1` | ajouter `backend` sous Docker et le domaine public |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | `http://localhost:3000,…` | origines de confiance (admin Django) |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:3000,…` | inutile pour le frontend (appels serveur à serveur) |
| `DJANGO_SECURE_SSL_REDIRECT` | `True` (si `DEBUG=False`) | redirection HTTPS ; `False` derrière HTTP simple |
| `POSTGRES_DB` / `USER` / `PASSWORD` / `HOST` / `PORT` | `akiba` / `akiba` / `akiba` / `localhost` / `5432` | connexion PostgreSQL |
| `JWT_ACCESS_MINUTES` / `JWT_REFRESH_HOURS` | `15` / `24` | durée des jetons |
| `AKIBA_LOGIN_THROTTLE` | `10/min` | limite de tentatives de connexion |
| `AKIBA_MAX_OPERATION_AMOUNT` | `10000000` | plafond d'une opération (FCFA) |
| `AKIBA_ADMIN_EMAIL` / `PASSWORD` / `FIRST_NAME` / `LAST_NAME` | vide | premier administrateur, créé au démarrage s'il n'existe pas |

Frontend : `AKIBA_API_URL` (serveur uniquement), voir [`frontend/README.md`](frontend/README.md).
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

Les agents sont ensuite créés depuis l'interface (*Agents → Nouvel agent*) ou par
`POST /api/v1/users/`.

## API

Préfixe `/api/v1/`. Documentation interactive : `/api/docs/` (Swagger) et `/api/redoc/` ;
schéma OpenAPI brut : `/api/schema/`. Santé : `/api/health/`.

| Méthode | Route | Accès |
|---|---|---|
| POST | `auth/login/` · `auth/refresh/` · `auth/logout/` | public |
| GET | `auth/me/` | connecté |
| GET, POST | `users/` | ADMIN |
| GET | `users/{id}/` · `users/{id}/activity/` | ADMIN |
| POST | `users/{id}/activate/` · `users/{id}/deactivate/` | ADMIN |
| GET, POST | `clients/` | connecté (périmètre) |
| GET, PATCH | `clients/{id}/` | connecté (périmètre) |
| GET | `clients/{id}/wallet/` · `wallets/` · `wallets/{id}/` | connecté (périmètre) |
| GET | `transactions/` · `transactions/{id}/` | connecté (périmètre) |
| POST | `transactions/deposit/` · `transactions/withdraw/` | connecté (périmètre) |
| GET | `dashboard/` | connecté (périmètre) |

Dépôt et retrait : corps `{"client_id": "<uuid>", "amount": "15000.00"}` et en-tête
facultatif `Idempotency-Key: <uuid>`. Un renvoi avec la même clé renvoie la transaction
d'origine (`200`, en-tête `Idempotent-Replayed: true`) ; la même clé avec un autre contenu
est refusée (`409 idempotency_conflict`). Les refus métier portent un `code` stable
(`insufficient_funds`, `client_inactive`, `duplicate_client`, `self_deactivation`,
`last_admin`…).

## Rôles

| | ADMIN | AGENT |
|---|---|---|
| Clients | tous | ceux qu'il a enregistrés |
| Dépôts, retraits | tous les wallets | wallets de ses clients |
| Historique | complet, filtrable par agent | opérations sur ses clients |
| Tableau de bord | global | son périmètre |
| Agents | gestion complète | aucun accès |

Le périmètre est appliqué par le backend sur chaque requête ; une ressource hors périmètre
répond `404`. Le frontend masque seulement ce que l'API refuserait.

## Tests

```bash
docker compose exec backend python manage.py test     # ou, hors Docker : cd backend && python manage.py test
cd frontend && npm test && npm run lint && npm run typecheck && npm run build
```

La suite backend (56 tests, PostgreSQL requis) couvre l'authentification, les accès
ADMIN/AGENT, les clients et l'unicité, l'ouverture automatique du wallet, dépôts, retraits,
solde insuffisant, idempotence, **concurrence** (retraits parallèles sur le même wallet :
jamais de solde négatif), immuabilité, historique et tableau de bord (nombre de requêtes
borné).

## Sécurité

* Mots de passe hachés par Django (PBKDF2), longueur minimale 10 et validateurs activés.
* JWT courts, rotation et liste noire des refresh ; compte désactivé = sessions révoquées et
  refresh refusé.
* Cookies `httpOnly`, `SameSite=Lax`, `Secure` en production ; contrôle `Origin` /
  `Sec-Fetch-Site` sur les mutations du BFF.
* Montants en `Decimal` ; contraintes SQL : solde ≥ 0, montant > 0,
  `balance_after = balance_before ± amount`.
* Transactions immuables (modèle et admin en lecture seule).
* `DEBUG=False`, clé secrète obligatoire, HSTS, cookies sécurisés et redirection HTTPS en
  production ; aucun secret dans Git (`.env` ignoré, seuls les `.env.example` sont versionnés).

## Captures d'écran

_À compléter : vue d'ensemble, fiche client, saisie d'une opération, reçu, administration des agents._

## Déploiement du frontend sur Vercel

Voir [`frontend/README.md`](frontend/README.md) : *Root Directory* `frontend`, variable
`AKIBA_API_URL` pointant vers l'URL publique HTTPS du backend.
