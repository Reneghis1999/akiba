# AKIBA sur Vercel

Toute l'application tient dans un seul projet Vercel, décrit par [`vercel.json`](../vercel.json) :

```
navigateur ──► service « frontend » (Next.js) ──► service « backend » (Django) ──► PostgreSQL (Neon)
                    seul public                       privé, sans adresse publique
```

* **frontend** reçoit toutes les requêtes publiques. Vercel lui donne l'adresse interne de Django
  dans `AKIBA_API_URL` : cette variable ne se saisit pas à la main.
* **backend** n'a aucune route publique. Ni l'API, ni `/admin/`, ni `/api/docs/` ne sont exposés.
* Les deux sont publiés ensemble : un retour en arrière concerne toujours toute l'application,
  mais jamais les données.

*Vercel Services*, qui permet ce montage, est en version bêta.

## Mise en place

À faire une seule fois, dans le projet **akiba-fintech**, une fois `vercel.json` présent sur `main`.

### 1. Relier la base

La base existe déjà : projet **akiba** sur [Neon](https://console.neon.tech), à Francfort comme
l'application (`fra1` dans `vercel.json`), branche `production`, base `akiba`, PostgreSQL 18.

Dans la console Neon, ouvrez le projet **akiba**, puis *Connect*, et copiez les deux adresses dans
Vercel (*Settings → Environment Variables*) :

| Variable Vercel | *Connection pooling* dans Neon | Sert à |
|---|---|---|
| `DATABASE_URL` | activé, l'adresse contient `-pooler` | l'application |
| `DATABASE_URL_UNPOOLED` | désactivé | les migrations et les sauvegardes |

Cochez **Production seulement** : une préversion écrirait sinon dans la vraie base. Ces adresses
contiennent le mot de passe de la base, ne les partagez pas.

Les intégrations Neon de Vercel feraient cette copie automatiquement, mais elles peuvent créer
pour chaque préversion une copie de la base, donc des données des clients.

### 2. Saisir les secrets

*Settings → Environment Variables* :

| Variable | Environnements | Valeur |
|---|---|---|
| `DJANGO_SECRET_KEY` | Production et Preview | résultat de la commande ci-dessous |
| `AKIBA_ADMIN_EMAIL` | Production | adresse du premier administrateur |
| `AKIBA_ADMIN_PASSWORD` | Production | mot de passe long et unique |

```bash
python3 -c "import secrets; print(secrets.token_urlsafe(64))"
```

*Automatically expose System Environment Variables* doit rester coché. Si une variable
`AKIBA_API_URL` existe déjà, supprimez-la.

### 3. Changer le dossier racine

*Settings → Build and Deployment* :

* **Root Directory** : vide (la racine du dépôt), à la place de `frontend` ;
* **Framework Preset** : *Services*.

Tant que le dossier racine est `frontend`, Vercel ignore `vercel.json` et ne publie que l'interface.

### 4. Déployer

*Deployments → dernier déploiement de production → Redeploy*. La construction prépare la base
et crée l'administrateur. Ensuite :

1. connectez-vous sur `https://akiba-fintech.vercel.app` ;
2. changez votre mot de passe dans *Profil* ;
3. **supprimez `AKIBA_ADMIN_PASSWORD`** des variables du projet.

## Ce qui se passe à chaque déploiement

| Déploiement | Base de données |
|---|---|
| Production (`main`) | migrations appliquées pendant la construction, par la connexion directe |
| Préversion (autre branche) | aucune migration ; sans base reliée, la connexion y échoue, c'est voulu |

Si une migration échoue, la construction s'arrête et l'ancienne version reste en ligne. Une
migration doit donc rester compatible avec la version précédente, qui tourne encore quelques
instants sur la base déjà migrée.

## En cas de problème

| Message | Cause |
|---|---|
| `api_unconfigured` (503) à la connexion | dossier racine encore réglé sur `frontend` |
| `DJANGO_SECRET_KEY must be set` pendant la construction | variable absente de cet environnement |
| `DJANGO_SECRET_KEY must be random` pendant la construction | clé trop courte (32 caractères au moins) |
| `DATABASE_URL est absente` | variable absente de l'environnement Production, voir l'étape 1 |
| `VERCEL_ENV est absente` | variables système non exposées, voir l'étape 2 |

## Sauvegardes et comptes

Le plan gratuit de Neon ne permet de revenir que **6 heures** en arrière. Pour de l'argent réel,
prenez un plan payant et gardez aussi vos propres copies. L'adresse directe
(`DATABASE_URL_UNPOOLED`) se copie dans la console Neon, *Connect*, sans *Connection pooling*.

```bash
docker run --rm postgres:18-alpine pg_dump "$DATABASE_URL_UNPOOLED" -Fc > akiba-$(date +%F).dump
```

Mot de passe oublié : *Agents → la personne → Nouveau mot de passe*, dans l'interface. Chacun change
le sien dans *Profil*. Si le seul administrateur a oublié le sien, depuis un poste qui a le dépôt et Docker :

```bash
DATABASE_URL="$DATABASE_URL_UNPOOLED" docker compose run --rm --no-deps --entrypoint python -e DATABASE_URL backend manage.py changepassword admin@example.com
```

## Essayer en local

`docker compose up --build` reste la méthode normale. Pour lancer les deux services comme le fait
Vercel, sans compte, avec une base déjà migrée :

```bash
DATABASE_URL="postgresql://akiba:akiba@localhost:5432/akiba?sslmode=disable" DJANGO_SECRET_KEY=essai npx vercel dev --local
```
