import {
  getConfigStatus,
  jsonResponse,
  readValidatedJsonBody,
  validateStateSchema,
  verifySameOrigin,
  verifySession,
} from "./_lib/security.js";
import { loadStateFromGoogleSheets, saveStateToGoogleSheets } from "./_lib/sheets.js";

export async function GET(request) {
  try {
    const { hasAuth, hasDrive } = getConfigStatus();
    if (!hasAuth) {
      return jsonResponse({ ok: false, error: "Configura APP_ACCESS_PIN y SESSION_SECRET en Vercel." }, 503);
    }

    const session = verifySession(request);
    if (!session.ok) {
      return jsonResponse({ ok: false, error: "Sesión requerida." }, 401);
    }

    if (!hasDrive) {
      return jsonResponse(
        { ok: false, error: "Faltan variables de Google Sheets en Vercel (GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY, GOOGLE_SPREADSHEET_ID)." },
        503
      );
    }

    const result = await loadStateFromGoogleSheets();
    return jsonResponse({
      ok: true,
      empty: result.empty,
      spreadsheetTitle: result.spreadsheetTitle,
      data: result.data || null,
    });
  } catch (err) {
    console.error("[api/sync GET]", err);
    return jsonResponse({ ok: false, error: err.message || "Error leyendo Google Sheets." }, 502);
  }
}

export async function POST(request) {
  try {
    if (!verifySameOrigin(request)) {
      return jsonResponse({ ok: false, error: "Origen no permitido." }, 403);
    }

    const { hasAuth, hasDrive } = getConfigStatus();
    if (!hasAuth) {
      return jsonResponse({ ok: false, error: "Configura APP_ACCESS_PIN y SESSION_SECRET en Vercel." }, 503);
    }

    const session = verifySession(request);
    if (!session.ok) {
      return jsonResponse({ ok: false, error: "Sesión requerida." }, 401);
    }

    if (!hasDrive) {
      return jsonResponse(
        { ok: false, error: "Faltan variables de Google Sheets en Vercel." },
        503
      );
    }

    const parsed = await readValidatedJsonBody(request);
    if (!parsed.ok) return jsonResponse({ ok: false, error: parsed.error }, parsed.status);

    const payload = parsed.body?.data;
    const validationError = validateStateSchema(payload);
    if (validationError) {
      return jsonResponse({ ok: false, error: validationError }, 400);
    }

    const result = await saveStateToGoogleSheets(payload);
    return jsonResponse({ ok: true, ...result });
  } catch (err) {
    console.error("[api/sync POST]", err);
    return jsonResponse({ ok: false, error: err.message || "Error guardando en Google Sheets." }, 502);
  }
}
