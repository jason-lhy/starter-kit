# On a server

You need a server with Docker, a domain that points to it, and a Google account.

## 1. Google sign-in

1. Open https://console.cloud.google.com/apis/credentials and create a project.
2. Create an **OAuth client ID** for a **Web application**.
3. Authorised redirect URI: `https://YOUR-DOMAIN/auth/callback`
4. Keep the client ID and the client secret.

## 2. Start

On the server, in a clone of your project:

```
cp deploy/.env.example deploy/.env
```

Fill in the domain and the two values from Google. Then:

```
docker compose -f deploy/docker-compose.yml up -d --build
docker compose -f deploy/docker-compose.yml exec app app invite-admin you@example.com
```

Open `https://YOUR-DOMAIN` and sign in with that Google account within 7 days. Everybody else is invited on the page People.

## 3. Backups

The app writes a backup every day, checks it, and keeps the last 14, in the volume `backups`. They are on the same server, so copy them somewhere else as well, for example every night from another computer:

```
docker compose -f deploy/docker-compose.yml cp app:/backups ./backups
```

A backup contains everything, private spaces too. Keep it like a password.

**Restore**, best tried once before you need it. The backup goes into a new folder, so nothing is overwritten:

```
docker compose -f deploy/docker-compose.yml stop app
docker compose -f deploy/docker-compose.yml run --rm -e APP_DATA_DIR=/data/restored app restore /backups/FILE
```

Then write `APP_DATA_DIR=/data/restored` into `deploy/.env` and start the app again with `up -d`.

## 4. New version

```
git pull
docker compose -f deploy/docker-compose.yml up -d --build
```

The database is changed to the new version at the start. An older version refuses a newer database, so take a backup first: `docker compose -f deploy/docker-compose.yml exec app app backup /backups`

## Settings

| Name | Meaning |
|---|---|
| `APP_BASE_URL` | Address of the app, like `https://app.example.com` |
| `APP_ADDRESS` | Where the server listens, `127.0.0.1:8080` |
| `APP_DATA_DIR` | Folder of the database, `data` |
| `APP_BACKUP_DIR` | Folder of the daily backups. Without it there are none |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Sign-in with Google |
| `APP_LOCAL_SIGN_IN` | `true` lets anybody in without a password. Works only on `127.0.0.1` |
