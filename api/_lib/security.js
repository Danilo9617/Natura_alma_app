import crypto from "node:crypto";

const COOKIE_NAME = "natura_alma_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;
const MAX_PAYLOAD_BYTES = 3_500_000;

export function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
      "Pragma": "no-cache",
      ...extraHeaders,
    },
  });
}

export function getConfigStatus() {
  const hasAuth = Boolean(process.env.APP_ACCESS_PIN && process.env.SESSION_SECRET);
  const hasDrive = Boolean(
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL &&
    process.env.GOOGLE_PRIVATE_KEY &&
    process.env.GOOGLE_SPREADSHEET_ID
  );
  return { hasAuth, hasDrive };
}

function derivePinDigest(value) {
  return crypto.scryptSync(String(value), "natura-alma-pin-kdf-v1", 32, { N: 16384, r: 8, p: 1 });
}

export function verifyPin(candidatePin) {
  const expected = process.env.APP_ACCESS_PIN;
  if (!expected || typeof candidatePin !== "string" || candidatePin.length === 0) {
    return false;
  }
  return crypto.timingSafeEqual(derivePinDigest(candidatePin), derivePinDigest(expected));
}

function signPayload(encodedPayload) {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET no configurado");
  return crypto.createHmac("sha256", secret).update(encodedPayload).digest("base64url");
}

function isSecureRequest(request) {
  const proto = request.headers.get("x-forwarded-proto") || "";
  if (proto) return proto.split(",")[0].trim() === "https";
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return true;
  }
}

export function createSessionCookie(request) {
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    sub: "natura-alma",
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
    jti: crypto.randomBytes(12).toString("hex"),
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signPayload(encoded);
  const token = `${encoded}.${sig}`;
  const secureFlag = isSecureRequest(request) ? "; Secure" : "";
  return `${COOKIE_NAME}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL_SECONDS}${secureFlag}`;
}

export function clearSessionCookie(request) {
  const secureFlag = isSecureRequest(request) ? "; Secure" : "";
  return `${COOKIE_NAME}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secureFlag}`;
}

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = val;
  }
  return out;
}

export function verifySession(request) {
  const secret = process.env.SESSION_SECRET;
  if (!secret) return { ok: false, reason: "not_configured" };

  const cookies = parseCookies(request.headers.get("cookie") || "");
  const token = cookies[COOKIE_NAME];
  if (!token || !token.includes(".")) return { ok: false, reason: "missing" };

  const [encoded, providedSig] = token.split(".");
  if (!encoded || !providedSig) return { ok: false, reason: "malformed" };

  const expectedSig = signPayload(encoded);
  const a = Buffer.from(providedSig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, reason: "bad_signature" };
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    const now = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp < now) return { ok: false, reason: "expired" };
    return { ok: true, payload };
  } catch {
    return { ok: false, reason: "invalid_payload" };
  }
}

export function verifySameOrigin(request) {
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    return false;
  }
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const reqHost = (request.headers.get("x-forwarded-host") || request.headers.get("host") || new URL(request.url).host).toLowerCase();
    return Boolean(reqHost) && originHost === reqHost;
  } catch {
    return false;
  }
}

export async function readValidatedJsonBody(request) {
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > MAX_PAYLOAD_BYTES) {
    return { ok: false, status: 413, error: "El tamaño de los datos supera el límite permitido." };
  }
  try {
    return { ok: true, body: JSON.parse(raw) };
  } catch {
    return { ok: false, status: 400, error: "JSON inválido." };
  }
}

export function validateStateSchema(data, options = {}) {
  if (!data || typeof data !== "object") return "Objeto de estado faltante.";
  const requiredArrays = options.catalogOmitted
    ? ["pedidos", "pagos", "stock", "ciclos"]
    : ["pedidos", "pagos", "stock", "ciclos", "catalogo"];
  for (const key of requiredArrays) {
    if (!Array.isArray(data[key])) return `El campo '${key}' debe ser una lista.`;
  }
  if (!data.config || typeof data.config !== "object") return "Falta objeto 'config'.";
  return null;
}
