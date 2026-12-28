import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});

process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL = "ci-test@example.invalid";
process.env.GOOGLE_PRIVATE_KEY = privateKey.replace(/\n/g, "\\n");
process.env.GOOGLE_SPREADSHEET_ID = "1TestSheetId";
process.env.APP_ACCESS_PIN = "TestPin2027!";
process.env.SESSION_SECRET = crypto.randomBytes(32).toString("hex");

const authRoute = await import("../api/auth.js");
const syncRoute = await import("../api/sync.js");
const sheetsLib = await import("../api/_lib/sheets.js");

const ORIGIN = "https://natura-alma.vercel.app";

describe("API authentication, CSRF, and session security", () => {
  it("reports unauthenticated before login with no-store header", async () => {
    const res = await authRoute.GET(new Request(`${ORIGIN}/api/auth`));
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.configured, true);
    assert.equal(body.driveReady, true);
    assert.equal(body.authenticated, false);
    assert.match(res.headers.get("cache-control") || "", /no-store/);
  });

  it("blocks cross-origin POST requests (CSRF)", async () => {
    const res = await authRoute.POST(new Request(`${ORIGIN}/api/auth`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://evil.example",
        Host: "natura-alma.vercel.app",
      },
      body: JSON.stringify({ pin: process.env.APP_ACCESS_PIN }),
    }));
    assert.equal(res.status, 403);
  });

  it("rejects invalid PIN with 401", async () => {
    const res = await authRoute.POST(new Request(`${ORIGIN}/api/auth`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: ORIGIN, Host: "natura-alma.vercel.app" },
      body: JSON.stringify({ pin: "wrong" }),
    }));
    assert.equal(res.status, 401);
  });

  it("issues HttpOnly, Secure, SameSite=Strict cookie and rejects tampered signatures", async () => {
    const loginRes = await authRoute.POST(new Request(`${ORIGIN}/api/auth`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: ORIGIN,
        Host: "natura-alma.vercel.app",
        "x-forwarded-proto": "https",
      },
      body: JSON.stringify({ pin: process.env.APP_ACCESS_PIN }),
    }));
    assert.equal(loginRes.status, 200);
    const setCookie = loginRes.headers.get("set-cookie") || "";
    assert.match(setCookie, /HttpOnly/);
    assert.match(setCookie, /SameSite=Strict/);
    assert.match(setCookie, /Secure/);

    const cookie = setCookie.split(";")[0];
    const okAuth = await authRoute.GET(new Request(`${ORIGIN}/api/auth`, { headers: { Cookie: cookie } }));
    assert.equal((await okAuth.json()).authenticated, true);

    const tampered = cookie.slice(0, -3) + "XXX";
    const badSync = await syncRoute.GET(new Request(`${ORIGIN}/api/sync`, { headers: { Cookie: tampered } }));
    assert.equal(badSync.status, 401);

    const logoutRes = await authRoute.DELETE(new Request(`${ORIGIN}/api/auth`, {
      method: "DELETE",
      headers: { Origin: ORIGIN, Host: "natura-alma.vercel.app" },
    }));
    assert.equal(logoutRes.status, 200);
    assert.match(logoutRes.headers.get("set-cookie") || "", /Max-Age=0/);
  });
});

describe("Google Sheets JWT, atomic writes, and 409 optimistic locking", () => {
  it("signs valid RS256 Service Account JWTs scoped to spreadsheets", () => {
    const jwt = sheetsLib.buildServiceAccountJwt(
      process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
      process.env.GOOGLE_PRIVATE_KEY
    );
    const [h, p, s] = jwt.split(".");
    const verifier = crypto.createVerify("RSA-SHA256");
    verifier.update(`${h}.${p}`);
    verifier.end();
    assert.equal(verifier.verify(publicKey, Buffer.from(s, "base64url")), true);
    const claims = JSON.parse(Buffer.from(p, "base64url").toString("utf8"));
    assert.equal(claims.scope, "https://www.googleapis.com/auth/spreadsheets");
  });

  it("never pre-clears _APP_JSON, skips unchanged catalog writes, and returns 409 on stale rev", async () => {
    const loginRes = await authRoute.POST(new Request(`${ORIGIN}/api/auth`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: ORIGIN, Host: "natura-alma.vercel.app" },
      body: JSON.stringify({ pin: process.env.APP_ACCESS_PIN }),
    }));
    const cookie = (loginRes.headers.get("set-cookie") || "").split(";")[0];

    let storedRows = [];
    const clearLog = [];
    const origFetch = globalThis.fetch;

    globalThis.fetch = async (url, opts = {}) => {
      const u = String(url);
      if (u.includes("oauth2.googleapis.com/token")) {
        return new Response(JSON.stringify({ access_token: "mock-token" }), { status: 200 });
      }
      if (u.includes("?fields=")) {
        return new Response(JSON.stringify({
          properties: { title: "Test Sheet" },
          sheets: [
            { properties: { title: "_APP_JSON" } },
            { properties: { title: "Sync_Pedidos" } },
            { properties: { title: "Sync_Pagos" } },
            { properties: { title: "Sync_Stock" } },
            { properties: { title: "Sync_Ciclos" } },
            { properties: { title: "Sync_Catalogo" } },
          ],
        }), { status: 200 });
      }
      if (u.includes(":batchClear")) {
        clearLog.push(JSON.parse(opts.body).ranges);
        return new Response(JSON.stringify({}), { status: 200 });
      }
      if (u.includes(":batchUpdate")) {
        const data = JSON.parse(opts.body).data;
        const j = data.find((d) => d.range === "_APP_JSON!A1").values;
        const m = data.find((d) => d.range === "_APP_JSON!B1:B3").values;
        const maxLen = Math.max(j.length, m.length);
        storedRows = Array.from({ length: maxLen }, (_, i) => [j[i]?.[0] || "", m[i]?.[0] || ""]);
        return new Response(JSON.stringify({}), { status: 200 });
      }
      if (u.includes("/values/_APP_JSON")) {
        return new Response(JSON.stringify({ values: storedRows }), { status: 200 });
      }
      throw new Error("Unexpected URL: " + u);
    };

    try {
      const sample = {
        version: 2,
        config: { cicloActivo: "Ciclo 1/2027" },
        pedidos: [{ id: "PED-1", persona: "Cliente A", cantidad: 1 }],
        pagos: [],
        stock: [],
        ciclos: [{ nombre: "Ciclo 1/2027" }],
        catalogo: [{ codigo: "1001", nombre: "Crema Test" }],
      };

      const r1 = await syncRoute.POST(new Request(`${ORIGIN}/api/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie, Origin: ORIGIN, Host: "natura-alma.vercel.app" },
        body: JSON.stringify({ data: sample, expectedRev: 0 }),
      }));
      assert.equal(r1.status, 200);
      const b1 = await r1.json();
      assert.equal(b1.rev, 1);
      assert.equal(b1.catalogSynced, true);
      assert.equal(clearLog[0].some((r) => r.startsWith("_APP_JSON")), false);

      sample.pedidos.push({ id: "PED-2", persona: "Cliente B", cantidad: 2 });
      const r2 = await syncRoute.POST(new Request(`${ORIGIN}/api/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie, Origin: ORIGIN, Host: "natura-alma.vercel.app" },
        body: JSON.stringify({ data: sample, expectedRev: 1 }),
      }));
      assert.equal(r2.status, 200);
      const b2 = await r2.json();
      assert.equal(b2.rev, 2);
      assert.equal(b2.catalogSynced, false);

      const rConflict = await syncRoute.POST(new Request(`${ORIGIN}/api/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie, Origin: ORIGIN, Host: "natura-alma.vercel.app" },
        body: JSON.stringify({ data: sample, expectedRev: 1 }),
      }));
      assert.equal(rConflict.status, 409);
      const bConflict = await rConflict.json();
      assert.equal(bConflict.conflict, true);
      assert.equal(bConflict.rev, 2);

      // Lightweight sync with catalogOmitted: true preserves existing server catalog
      const lightSample = { ...sample, catalogo: undefined };
      const rLight = await syncRoute.POST(new Request(`${ORIGIN}/api/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie, Origin: ORIGIN, Host: "natura-alma.vercel.app" },
        body: JSON.stringify({ data: lightSample, expectedRev: 2, catalogOmitted: true }),
      }));
      assert.equal(rLight.status, 200);
      const bLight = await rLight.json();
      assert.equal(bLight.rev, 3);
      assert.equal(bLight.catalogSynced, false);
      assert.equal(bLight.counts.catalogo, 1);
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});

describe("Frontend CSP & zero inline script handlers", () => {
  it("enforces strict script-src without unsafe-inline in vercel.json", () => {
    const vercelCfg = JSON.parse(fs.readFileSync(path.join(rootDir, "vercel.json"), "utf8"));
    const cspHeader = vercelCfg.headers[0].headers.find((h) => h.key === "Content-Security-Policy").value;
    const scriptDirective = cspHeader.split(";").find((d) => d.trim().startsWith("script-src"));
    assert.ok(scriptDirective, "Missing script-src directive");
    assert.equal(scriptDirective.includes("unsafe-inline"), false);
    assert.equal(scriptDirective.includes("unsafe-eval"), false);
  });

  it("contains zero inline event handler attributes and zero native confirm/prompt dialogs", () => {
    const files = ["index.html", "src/views.js", "src/modals.js", "src/main.js"];
    const inlineHandlerRe = /\bon(click|input|change|submit|keyup|keydown)=["']/i;
    const nativeDialogRe = /\b(confirm|prompt)\s*\(/;
    for (const rel of files) {
      const txt = fs.readFileSync(path.join(rootDir, rel), "utf8");
      assert.equal(inlineHandlerRe.test(txt), false, `Inline handler found in ${rel}`);
      if (rel.startsWith("src/")) {
        assert.equal(nativeDialogRe.test(txt), false, `Native confirm/prompt found in ${rel}`);
      }
    }
  });
});
