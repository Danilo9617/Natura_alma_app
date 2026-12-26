import {
  clearSessionCookie,
  createSessionCookie,
  getConfigStatus,
  jsonResponse,
  readValidatedJsonBody,
  verifyPin,
  verifySameOrigin,
  verifySession,
} from "./_lib/security.js";

export async function GET(request) {
  try {
    const { hasAuth, hasDrive } = getConfigStatus();
    const session = hasAuth ? verifySession(request) : { ok: false };
    return jsonResponse({
      ok: true,
      configured: hasAuth,
      driveReady: hasDrive,
      authenticated: Boolean(session.ok),
    });
  } catch (err) {
    console.error("[api/auth GET]", err);
    return jsonResponse({ ok: false, error: "Error verificando sesión." }, 500);
  }
}

export async function POST(request) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonResponse({ ok: false, error: "Origen no permitido." }, 403);
    }

    const { hasAuth } = getConfigStatus();
    if (!hasAuth) {
      return jsonResponse(
        { ok: false, error: "Faltan APP_ACCESS_PIN o SESSION_SECRET en las variables de entorno de Vercel." },
        503
      );
    }

    const parsed = await readValidatedJsonBody(request);
    if (!parsed.ok) return jsonResponse({ ok: false, error: parsed.error }, parsed.status);

    const pin = String(parsed.body?.pin || "").trim();
    if (!verifyPin(pin)) {
      return jsonResponse({ ok: false, error: "Clave incorrecta." }, 401);
    }

    return jsonResponse(
      { ok: true, authenticated: true },
      200,
      { "Set-Cookie": createSessionCookie(request) }
    );
  } catch (err) {
    console.error("[api/auth POST]", err);
    return jsonResponse({ ok: false, error: "Error de autenticación." }, 500);
  }
}

export async function DELETE(request) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonResponse({ ok: false, error: "Origen no permitido." }, 403);
    }
    return jsonResponse(
      { ok: true, authenticated: false },
      200,
      { "Set-Cookie": clearSessionCookie(request) }
    );
  } catch (err) {
    console.error("[api/auth DELETE]", err);
    return jsonResponse({ ok: false, error: "Error cerrando sesión." }, 500);
  }
}
