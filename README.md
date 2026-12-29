# sabi

寂び

A strength training log. It runs in the browser, works offline, and keeps your data on your
device. Add the server when you want to sync several devices.

## Run it on one device

You need Node 26 and pnpm.

```sh
pnpm install
pnpm dev
```

The service worker, which makes the app work offline, is only in the build:

```sh
pnpm --filter @sabi/pwa build
pnpm --filter @sabi/pwa preview
```

## Host the server

The server is Postgres, PowerSync and Sabi. Sabi also serves the app, so there is one port to
publish.

1. Copy `.env.example` to `.env`, and fill in the three secrets.
2. Run `docker compose up -d --build`.
3. Create an access token for your device. It is valid for a year:

   ```sh
   docker compose exec sabi node packages/server/src/create-access-token.ts
   ```

4. Open `http://localhost:8787`, go to **Data**, and connect with the token.

Browsers allow offline apps only on `localhost` or over HTTPS. To use another device, put a
reverse proxy with a certificate in front of the port.

There are no user accounts yet: everyone with an access token sees the same data. To make all tokens
invalid, change `SABI_ACCESS_SECRET` and restart.

## Move data

**Data** in the app exports and imports everything as JSONL or as zipped CSV. The server reads and
writes the same files:

```sh
curl -H "Authorization: Bearer $TOKEN" \
  "http://localhost:8787/api/export?format=jsonl" -o sabi.jsonl
curl -H "Authorization: Bearer $TOKEN" \
  -F file=@sabi.jsonl http://localhost:8787/api/import
```

## Edit the text of the app

All text is in `packages/pwa/copy.yaml`, grouped by the screen it appears on.

## Test

`pnpm check`, `pnpm test` and `pnpm e2e` need nothing else. To test sync as well, start an empty
server and run `pnpm e2e` with its address in `SABI_E2E_SERVER` and an access token in `SABI_E2E_TOKEN`.
