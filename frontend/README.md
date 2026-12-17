# AKIBA — frontend

Back-office des agents et administrateurs AKIBA : clients, portefeuilles électroniques,
dépôts, retraits, journal des opérations, reçus et relevés.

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
| `npm test` | tests unitaires Vitest (montants, relevés, erreurs API, PDF) |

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
    page.tsx                 landing
    login/                   connexion
    dashboard/               espace protégé (layout + shell)
      clients/ wallets… transactions/ express/ receipts/ agents/ profile/
    api/session/route.ts     login / logout (pose et efface les cookies httpOnly)
    api/backend/[...path]/   proxy authentifié vers Django (refresh automatique)
  proxy.ts                   redirection des routes protégées sans session
  components/                ui/, layout/, landing/, clients/, transactions/, documents/…
  hooks/queries.ts           requêtes et mutations TanStack Query
  lib/                       client API, montants exacts (centimes bigint), CSV, PDF
  types/api.ts               contrat TypeScript calqué sur les serializers
docs/API_CONTRACT.md         correspondance écrans ↔ endpoints, manques du backend
```

* **Sessions** : le navigateur ne voit jamais les JWT. Login → cookies `httpOnly`
  `akiba_access` (30 min) et `akiba_refresh` (1 jour). Le proxy rafraîchit l'accès et
  efface la session si le refresh échoue.
* **Rôles** : `ADMIN` voit tout, dont *Agents* ; `AGENT` voit ses opérations. Le backend
  reste la seule autorité : l'interface masque, l'API refuse.
* **Opérations** : parcours détails → vérification → confirmation explicite → résultat ;
  verrou contre la double soumission ; un retrait supérieur au solde est bloqué avant envoi.
* **AKIBA Express** (`Ctrl/⌘ K`) : recherche client, dépôt (`D`), retrait (`R`).
  Les clients récents ne stockent que des identifiants.
* **AKIBA Documents** : reçu imprimable et PDF ; relevé par période en CSV et PDF, calculé
  uniquement sur l'historique complet (toutes les pages chargées).

## Backend

Le backend AKIBA (`../backend`) ne contient pas encore d'application métier. Le frontend suit
le contrat du backend de référence FLUJO ; les écrans affichent « endpoint manquant » tant que
les routes n'existent pas. Détails, anomalie à corriger et endpoints proposés :
[`docs/API_CONTRACT.md`](docs/API_CONTRACT.md).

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

```bash
docker build -t akiba-frontend .
docker run -p 3000:3000 -e AKIBA_API_URL=http://backend:8000 akiba-frontend
```
