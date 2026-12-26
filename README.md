# Natura Alma

Mobile-first PWA for managing catalog orders, cycle point thresholds, customer receivables, inventory expiration tracking, and product repurchase alerts, backed by Google Sheets via Vercel Serverless Functions.

## Stack

- **Frontend:** Vanilla JS, HTML5, CSS3, IndexedDB (offline persistence), Service Worker (PWA)
- **Backend:** Vercel Serverless Functions (Node.js ESM, zero external dependencies)
- **Storage & Sync:** Google Sheets API v4 authenticated via Service Account (`RS256` JWT)
- **Security:** `scrypt` + constant-time access verification, `HMAC-SHA256` signed `HttpOnly` / `Secure` / `SameSite=Strict` cookies, `Origin` / `Sec-Fetch-Site` CSRF validation, strict CSP & HSTS headers

## Architecture

```text
├── api/
│   ├── auth.js            # Session login, status check, and logout
│   ├── sync.js            # Authenticated state sync with Google Sheets
│   └── _lib/
│       ├── security.js    # Cookie signing, scrypt PIN verification, CSRF & schema checks
│       └── sheets.js      # Zero-dependency Google OAuth2 JWT + Sheets API v4 client
├── index.html
├── styles.css
├── app.js                 # SPA views, offline IndexedDB store, and sync client
├── seed-data.js           # Public catalog baseline (no customer records)
├── sw.js                  # Asset caching (bypasses /api/*)
├── manifest.json
└── vercel.json            # Security headers and cache policies
```

The app runs offline-first using IndexedDB and queues mutations locally when offline. On sync, `/api/sync` writes the serialized state into a hidden `_APP_JSON` sheet (chunked under Google Sheets' 50k char/cell limit) and updates readable mirror tabs (`Sync_Pedidos`, `Sync_Pagos`, `Sync_Stock`, `Sync_Ciclos`, `Sync_Catalogo`) without modifying existing formula sheets.

## Environment Variables

Configure these as **Secret** environment variables in Vercel (see `.env.example`):

| Variable | Description |
| --- | --- |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | Google Cloud Service Account `client_email` |
| `GOOGLE_PRIVATE_KEY` | Service Account RSA `private_key` |
| `GOOGLE_SPREADSHEET_ID` | Target Google Spreadsheet ID (shared as Editor with the service account) |
| `APP_ACCESS_PIN` | Access key required to sign in |
| `SESSION_SECRET` | Random 32+ byte secret for signing session cookies |

Generate `SESSION_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Deployment

Deploy directly to Vercel with Framework Preset set to **Other** (no build step required):

```bash
npx vercel --prod
```
