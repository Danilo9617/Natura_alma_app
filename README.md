# Natura Alma

Mobile-first PWA for managing catalog orders, cycle point thresholds, customer receivables, inventory expiration tracking, and product repurchase alerts, backed by Google Sheets via Vercel Serverless Functions.

## Architecture

```mermaid
flowchart LR
  subgraph Client["Browser / Mobile PWA (Zero Build)"]
    UI["Modular ES Views & Event Delegation"]
    IDB["IndexedDB Offline Store"]
    PDF["Client-Side PDF.js Catalog Parser"]
    SW["Service Worker (Assets only)"]
  end

  subgraph Vercel["Vercel Serverless Functions (Node.js ESM)"]
    AUTH["/api/auth (scrypt + HMAC-SHA256 Cookie)"]
    SYNC["/api/sync (Optimistic Locking + 409 Merge)"]
  end

  subgraph Google["Google Cloud / Drive"]
    JWT["Service Account RS256 JWT"]
    SHEET["Google Sheets API v4 (_APP_JSON + Sync_*)"]
  end

  UI <--> IDB
  PDF --> UI
  UI -->|"Same-origin HttpOnly Cookie"| AUTH
  UI -->|"Expected rev + JSON"| SYNC
  SYNC --> JWT --> SHEET
```

## Key Technical Decisions

- **Zero-dependency Node.js backend:** Google OAuth2 Service Account JWT (`RS256`), `scrypt` key derivation with `timingSafeEqual`, and `HMAC-SHA256` session cookies are implemented directly on `node:crypto` and native `fetch`.
- **Strict CSP without `'unsafe-inline'` scripts:** All UI interactions use delegated `data-action` / `data-input` / `data-change` attributes instead of inline event handlers, eliminating attribute-injection edge cases.
- **Offline-first with optimistic locking:** IndexedDB keeps full offline availability; `/api/sync` tracks monotonic revision numbers (`rev`), returns `409 Conflict` on concurrent edits, and merges records by UUID (`crypto.randomUUID()`) with tombstone deletion tracking.
- **Atomic-safe Sheets persistence:** `_APP_JSON` is never cleared prior to writing new chunks, and `Sync_Catalogo` writes are skipped automatically when the catalog SHA-256 hash is unchanged.
- **Client-side PDF catalog ingestion:** Lazy-loads `pdfjs-dist` in the browser to parse large (20-40 MB) Natura catalog PDFs without hitting Vercel's 4.5 MB function payload ceiling.

## Project Structure

```text
├── api/
│   ├── auth.js                # Login, session status, and logout
│   ├── sync.js                # Authenticated sync with 409 conflict detection
│   └── _lib/
│       ├── security.js        # Cookie signing, scrypt PIN verification, CSRF & schema checks
│       └── sheets.js          # RS256 Service Account JWT + Google Sheets API v4 client
├── src/
│   ├── main.js                # Bootstrap and delegated event dispatcher
│   ├── views.js               # Pure view renderers
│   ├── modals.js              # Pure modal templates (including PDF/CSV importer)
│   ├── metrics.js             # Financial, receivables, stock, and alert calculations
│   ├── state.js               # IndexedDB persistence and conflict merge engine
│   ├── catalog-parser.js      # Natura Colombia PDF text & CSV catalog parser
│   ├── pdf-reader.js          # Lazy PDF.js page text extractor
│   ├── api.js                 # Same-origin API client
│   ├── export.js              # Excel SpreadsheetML & JSON exporters
│   └── utils.js               # Formatting, UUID, normalization, and pricing helpers
├── tests/
│   ├── security.test.js       # Auth, CSRF, JWT, atomic writes, 409 locking, CSP checks
│   ├── domain.test.js         # Metrics, normalization, merge engine, and view rendering
│   └── catalog-parser.test.js # Catalog PDF/CSV extraction and cycle merge tests
├── .github/workflows/ci.yml   # Automated test runner on push/PR
├── index.html
├── styles.css
├── sw.js
└── vercel.json
```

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

## Testing & Deployment

Run the test suite locally (Node.js 22+, zero npm installs required):

```bash
npm test
```

Deploy to Vercel with Framework Preset set to **Other**:

```bash
npx vercel --prod
```
