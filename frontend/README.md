# AKIBA — frontend

Back-office des agents et administrateurs AKIBA : clients, portefeuilles électroniques,
dépôts, retraits, journal des opérations, reçus et relevés.

Règles d'interface : [`../design-system/akiba/MASTER.md`](../design-system/akiba/MASTER.md).

Next.js 16 (App Router) · React 19 · TypeScript strict · Tailwind CSS 4 · TanStack Query 5 ·
React Hook Form + Zod · Motion · Lucide.

## Démarrage

```bash
cd frontend
cp .env.example .env.local     # AKIBA_API_URL=http://127.0.0.1:8000
npm install
npm run dev                    # http://localhost:3000
```

| Script | Rôle |
|---|---|
| `npm run dev` | serveur de développement |
| `npm run build` / `npm start` | build et serveur de production |
| `npm run lint` | ESLint (config Next.js core-web-vitals + TypeScript) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | tests unitaires Vitest |
| `npm run test:e2e` | tests Playwright sur une stack démarrée (`AKIBA_URL`, `AKIBA_ADMIN_EMAIL`, `AKIBA_ADMIN_PASSWORD`) |

## Variables d'environnement

| Nom | Portée | Rôle |
|---|---|---|
| `AKIBA_API_URL` | serveur uniquement | URL de base de Django, sans `/api/v1` ni slash final. **Obligatoire en production.** |
| `NEXT_PUBLIC_API_URL` | repli | lu seulement si `AKIBA_API_URL` est absent. Ce n'est pas un secret, mais il n'est jamais nécessaire côté navigateur. |

Aucun secret n'est requis côté frontend. Sans URL configurée en production, l'API
renvoie `503 api_unconfigured` et l'interface l'affiche ; il n'y a aucun repli sur `localhost`.

## Architecture

```
src/
  app/
    page.tsx                 redirection vers /login ou /dashboard (application interne, pas de page publique)
    login/                   connexion
    dashboard/               espace protégé (layout + shell)
      clients/ transactions/ express/ documents/ agents/ profile/
    api/session/route.ts     login / logout (pose et efface les cookies httpOnly, révoque le refresh)
    api/session/refresh/     renouvellement unique et partagé du jeton d'accès
    api/backend/[...path]/   proxy authentifié vers Django (CSRF, délai, Idempotency-Key)
  proxy.ts                   redirection des routes protégées sans session
  components/                ui/, layout/, clients/, transactions/, documents/…
  hooks/queries.ts           requêtes et mutations TanStack Query
  lib/                       client API, montants exacts (centimes bigint), dates, périodes
  types/api.ts               contrat TypeScript calqué sur les serializers
e2e/                         tests de bout en bout
docs/API_CONTRACT.md         correspondance écrans ↔ endpoints Django
```

* **Sessions** : le navigateur ne voit jamais les JWT. Login → cookies `httpOnly`, `SameSite=Lax`
  `akiba_access` (15 min) et `akiba_refresh` (24 h, rotation + liste noire côté Django).
  Un accès expiré renvoie `401 access_expired` ; le client appelle une seule fois
  `POST /api/session/refresh` (partagé entre requêtes et onglets) puis rejoue la requête.
  Les mutations vérifient `Origin` / `Sec-Fetch-Site` (protection CSRF).
* **Rôles** : `ADMIN` voit tout, dont *Agents* ; `AGENT` voit les clients qu'il a enregistrés
  et l'historique complet de leurs wallets. Le backend reste la seule autorité : l'interface
  masque, l'API refuse.
* **Opérations** : montant → vérification calculée par le serveur → confirmation explicite → résultat ;
  chaque saisie porte une clé `Idempotency-Key` (UUID) conservée en cas d'erreur réseau,
  si bien qu'un renvoi ne crée jamais une seconde transaction.
* **AKIBA Express** (`Ctrl/⌘ K`) : recherche client, dépôt (`D`), retrait (`R`).
  Les clients récents ne stockent que des identifiants.
* **AKIBA Documents** : reçu et relevé par période, calculés et exportés (PDF, CSV) par Django ;
  l'interface les affiche et les imprime, sans rien recalculer.

## Backend

Le backend Django (`../backend`) expose `/api/v1/` ; la correspondance écrans ↔ endpoints est
décrite dans [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md) et le schéma OpenAPI complet
est servi par Django sur `/api/docs/`.

## Déploiement Vercel

1. Importer le dépôt `reneghis1999/akiba` dans Vercel, projet **akiba-fintech**.
2. *Root Directory* : `frontend` · *Framework* : Next.js · *Production Branch* : `main`.
3. Variable `AKIBA_API_URL` (Production et Preview) = URL **publique HTTPS** du backend Django.
4. Déployer, puis vérifier le domaine `akiba-fintech.vercel.app` dans *Settings → Domains*.

Un backend qui tourne seulement sur `localhost` n'est pas joignable depuis Vercel : il faut
l'héberger (VPS, Railway, Render, Fly.io…) ou l'exposer temporairement par un tunnel.
Côté Django : ajouter l'hôte public à `ALLOWED_HOSTS`. CORS n'est pas nécessaire, les appels
partent du serveur Next.js.

## Docker

Toute l'application se lance depuis la racine avec `docker compose up --build`, voir le
[README principal](../README.md). Le `Dockerfile` a deux cibles : `dev` (rechargement à chaud)
et `run` (build *standalone*, utilisateur non root).
