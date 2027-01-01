# AKIBA en production sur son propre serveur

La configuration de production est séparée de celle du développement : `docker-compose.prod.yml`
se superpose à `docker-compose.yml`.

| | Développement | Production |
|---|---|---|
| Backend | `runserver`, `DEBUG=True` | gunicorn (3 workers), `DEBUG=False`, WhiteNoise |
| Frontend | `next dev`, code monté | build Next.js *standalone*, sans code monté |
| Ports publiés | 3000, 8000 et 5432 sur ce poste | 3000 seulement, sur `127.0.0.1` |
| Secrets | valeurs par défaut | obligatoires, la stack refuse de démarrer sans |
| Conteneurs | droits par défaut | utilisateur simple, aucune capacité Linux, `no-new-privileges` |

## 1. Préparer les secrets

Sur le serveur, à côté de `docker-compose.yml` :

```bash
cp .env.example .env && chmod 600 .env
```

Renseignez dans `.env` :

| Variable | Valeur |
|---|---|
| `DJANGO_SECRET_KEY` (refusée si elle fait moins de 32 caractères) | `python3 -c "import secrets; print(secrets.token_urlsafe(64))"` |
| `POSTGRES_PASSWORD` | un mot de passe long, choisi **avant** le premier démarrage |
| `AKIBA_ADMIN_EMAIL`, `AKIBA_ADMIN_PASSWORD` | premier administrateur (10 caractères au moins) |
| `DJANGO_CSRF_TRUSTED_ORIGINS`, `CORS_ALLOWED_ORIGINS` | adresse publique, par exemple `https://akiba.example.com` |

PostgreSQL enregistre son mot de passe dans le volume au premier démarrage. Le changer ensuite
dans `.env` ne suffit pas : il faut aussi l'exécuter dans la base (`ALTER USER akiba PASSWORD '…'`).

Une fois le premier administrateur créé, retirez `AKIBA_ADMIN_PASSWORD` de `.env`.

## 2. Démarrer

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up --build -d --wait
```

L'ordre est garanti par les contrôles de santé : base, puis backend (migrations comprises),
puis frontend. Les deux fichiers `-f` sont nécessaires pour toute commande (`logs`, `ps`, `down`).

## 3. Placer un proxy HTTPS devant

**Indispensable** : les cookies de session sont `Secure`, un navigateur ne les renvoie donc
pas en HTTP simple. Sans HTTPS, la connexion semble réussir puis revient à l'écran de connexion.
Seule exception : `http://localhost`, pratique pour essayer ce mode sur son poste.

Avec Caddy, qui obtient le certificat lui-même :

```
akiba.example.com {
    reverse_proxy 127.0.0.1:3000
}
```

Avec Nginx, transmettez l'hôte d'origine. AKIBA le compare à l'en-tête `Origin` pour refuser les
requêtes venues d'un autre site, et lit l'adresse du navigateur pour limiter les essais de mot de passe :

```nginx
location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-Host $host;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-For $remote_addr;
}
```

`DJANGO_SECURE_SSL_REDIRECT` reste à `False` dans cette configuration : Django n'est joint que
par le frontend, sur le réseau privé Docker. La redirection HTTP vers HTTPS se fait dans le proxy.

## 4. Adresses internes et publiques

* `http://backend:8000` : réseau privé Docker, connue du seul serveur Next.js (`AKIBA_API_URL`).
* `https://akiba.example.com` : la seule adresse vue par les navigateurs.

Aucune URL `localhost` n'est utilisée en production. Sans `AKIBA_API_URL`, le frontend répond
`503 api_unconfigured` au lieu de chercher un serveur local.

## 5. Sauvegardes

Les données vivent dans le volume `akiba_postgres_data`. `docker compose down` le conserve ;
`docker compose down -v` le **détruit définitivement**.

Sauvegarder (à planifier chaque jour, puis à copier hors du serveur) :

```bash
docker exec akiba-db pg_dump -U akiba -Fc akiba > akiba-$(date +%F).dump
```

Vérifier une sauvegarde dans une base à part, sans toucher à la base réelle :

```bash
docker exec akiba-db createdb -U akiba akiba_verification
```

```bash
docker exec -i akiba-db pg_restore -U akiba -d akiba_verification < akiba-2026-01-31.dump
```

## 6. Exploitation courante

Mettre à jour (sauvegarde d'abord, les migrations s'appliquent au démarrage) :

```bash
git pull && docker compose -f docker-compose.yml -f docker-compose.prod.yml up --build -d --wait
```

Mot de passe oublié : *Agents → la personne → Nouveau mot de passe*, dans l'interface. Chacun change
le sien dans *Profil*. Si le seul administrateur a oublié le sien, en ligne de commande :

```bash
docker exec -it akiba-backend python manage.py changepassword admin@example.com
```

* L'administration technique de Django (`/admin/`) et la documentation de l'API ne sont pas
  publiées en production.
* Changer `DJANGO_SECRET_KEY` déconnecte tout le monde.
* Les durées de session (`JWT_ACCESS_MINUTES`, `JWT_REFRESH_HOURS`) sont reprises dans
  `frontend/src/lib/server/session.ts` : modifiez les deux ensemble. Le délai d'inactivité est dans
  `frontend/src/lib/idle.ts`.
* Surveiller les connexions et les essais refusés : `docker logs akiba-backend 2>&1 | grep akiba.security`.

## Et sur Vercel ?

Même architecture, sans serveur à entretenir : voir [`VERCEL.md`](VERCEL.md).
