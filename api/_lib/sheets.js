import crypto from "node:crypto";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SHEETS_BASE = "https://sheets.googleapis.com/v4/spreadsheets";
const SHEETS_SCOPE = "https://www.googleapis.com/auth/spreadsheets";

const JSON_SHEET = "_APP_JSON";
const CHUNK_SIZE = 45000; // Google Sheets cell limit is 50k chars

const MIRROR_SHEETS = {
  pedidos: "Sync_Pedidos",
  pagos: "Sync_Pagos",
  stock: "Sync_Stock",
  ciclos: "Sync_Ciclos",
  catalogo: "Sync_Catalogo",
};

function normalizePrivateKey(rawKey) {
  let key = String(rawKey || "").trim();
  if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) {
    key = key.slice(1, -1);
  }
  return key.replace(/\\n/g, "\n");
}

function hashCatalog(catalogo) {
  return crypto.createHash("sha256").update(JSON.stringify(catalogo || [])).digest("hex").slice(0, 16);
}

export function buildServiceAccountJwt(email, rawPrivateKey, nowSeconds = Math.floor(Date.now() / 1000)) {
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const claims = Buffer.from(JSON.stringify({
    iss: email,
    scope: SHEETS_SCOPE,
    aud: TOKEN_URL,
    iat: nowSeconds,
    exp: nowSeconds + 3600,
  })).toString("base64url");

  const unsigned = `${header}.${claims}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(unsigned);
  signer.end();
  const signature = signer.sign(normalizePrivateKey(rawPrivateKey)).toString("base64url");
  return `${unsigned}.${signature}`;
}

async function getGoogleAccessToken() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const privateKey = process.env.GOOGLE_PRIVATE_KEY;
  if (!email || !privateKey) {
    throw new Error("Faltan GOOGLE_SERVICE_ACCOUNT_EMAIL o GOOGLE_PRIVATE_KEY en Vercel.");
  }

  const assertion = buildServiceAccountJwt(email, privateKey);
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });

  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || "No se pudo autenticar con Google Cloud.");
  }
  return data.access_token;
}

async function sheetsFetch(token, spreadsheetId, pathAndQuery, options = {}) {
  const url = `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}${pathAndQuery}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let json = {};
  try { json = text ? JSON.parse(text) : {}; } catch {}
  if (!res.ok) {
    const msg = json?.error?.message || `Google Sheets HTTP ${res.status}`;
    throw new Error(msg);
  }
  return json;
}

export function chunkJsonString(str, chunkSize = CHUNK_SIZE) {
  const chunks = [];
  for (let i = 0; i < str.length; i += chunkSize) {
    chunks.push([str.slice(i, i + chunkSize)]);
  }
  return chunks.length ? chunks : [[""]];
}

async function ensureRequiredSheets(token, spreadsheetId, existingSet) {
  const needed = [
    { title: JSON_SHEET, hidden: true },
    ...Object.values(MIRROR_SHEETS).map((title) => ({ title, hidden: false })),
  ].filter((s) => !existingSet.has(s.title));

  if (!needed.length) return false;

  await sheetsFetch(token, spreadsheetId, ":batchUpdate", {
    method: "POST",
    body: JSON.stringify({
      requests: needed.map((s) => ({
        addSheet: {
          properties: {
            title: s.title,
            hidden: s.hidden,
          },
        },
      })),
    }),
  });
  return true;
}

export function buildMirrorTables(state) {
  const pedidos = [
    ["ID", "Ciclo", "Fecha", "Persona", "Tipo", "Código", "Producto", "Categoría", "Cant", "Pts Unit", "Pts Total", "Costo Consultora", "Intermedio", "Revista", "Total Costo", "Total Cobro", "Estado", "Notas"],
    ...(state.pedidos || []).map((p) => {
      const q = Number(p.cantidad) || 1;
      return [
        p.id || "", p.ciclo || "", p.fecha || "", p.persona || "", p.tipo || "",
        p.codigo || "", p.producto || "", p.categoria || "",
        q, Number(p.puntosUnit) || 0, (Number(p.puntosUnit) || 0) * q,
        Number(p.precioMayor) || 0, Number(p.precioIntermedio) || 0, Number(p.precioRevista) || 0,
        (Number(p.precioMayor) || 0) * q, p.tipo === "Propio Alma" ? 0 : (Number(p.precioIntermedio) || 0) * q,
        p.estado || "", p.notas || "",
      ];
    }),
  ];

  const pagos = [
    ["ID", "Fecha", "Ciclo", "Cliente", "Monto", "Medio", "Notas"],
    ...(state.pagos || []).map((pg) => [
      pg.id || "", pg.fecha || "", pg.ciclo || "", pg.persona || "",
      Number(pg.monto) || 0, pg.medio || "", pg.notas || "",
    ]),
  ];

  const stock = [
    ["ID", "Código", "Producto", "Línea", "Categoría", "Aroma", "Cantidad", "Costo Consultora", "Intermedio", "Revista", "Fecha Vencimiento", "Notas"],
    ...(state.stock || []).map((s) => [
      s.id || "", s.codigo || "", s.producto || "", s.linea || "", s.categoria || "", s.aroma || "",
      Number(s.cantidad) || 0, Number(s.precioMayor) || 0, Number(s.precioIntermedio) || 0, Number(s.precioRevista) || 0,
      s.fechaVencimiento || "", s.notas || "",
    ]),
  ];

  const ciclos = [
    ["Ciclo", "Año", "Fecha", "Factura Natura", "Gasto Envío", "Notas"],
    ...(state.ciclos || []).map((c) => [
      c.nombre || "", c.anio || "", c.fecha || "", c.facturaNatura || "", Number(c.gastoEnvio) || 0, c.notas || "",
    ]),
  ];

  const catalogo = [
    ["Código", "Nombre", "Línea", "Categoría", "Aroma", "Puntos", "Costo Consultora", "Intermedio", "Revista", "Promo", "Vigente", "Ciclo"],
    ...(state.catalogo || []).map((c) => [
      c.codigo || "", c.nombre || "", c.linea || "", c.categoria || "", c.aroma || "",
      Number(c.puntos) || 0, Number(c.precioMayor) || 0, Number(c.precioIntermedio) || 0, Number(c.precioRevista) || 0,
      c.enPromo ? "SÍ" : "NO", c.vigente ? "SÍ" : "NO", c.ciclo || "",
    ]),
  ];

  return { pedidos, pagos, stock, ciclos, catalogo };
}

function parseJsonSheetRows(rows) {
  const raw = rows.map((r) => String(r[0] || "")).join("");
  const rev = Number(rows[0]?.[1]) || 0;
  const catalogHash = String(rows[2]?.[1] || "");
  const chunkCount = rows.filter((r) => String(r[0] || "").length > 0).length;
  if (!raw.trim()) {
    return { empty: true, rev, catalogHash, chunkCount, data: null };
  }
  const data = JSON.parse(raw);
  const effectiveRev = rev || Number(data.rev) || 1;
  data.rev = effectiveRev;
  return { empty: false, rev: effectiveRev, catalogHash, chunkCount, data };
}

export async function loadStateFromGoogleSheets() {
  const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;
  if (!spreadsheetId) throw new Error("Falta GOOGLE_SPREADSHEET_ID en Vercel.");

  const token = await getGoogleAccessToken();
  const meta = await sheetsFetch(token, spreadsheetId, "?fields=properties.title,sheets.properties.title");
  const title = meta.properties?.title || "Google Sheets";
  const existing = new Set((meta.sheets || []).map((s) => s.properties?.title));

  if (!existing.has(JSON_SHEET)) {
    return { empty: true, rev: 0, spreadsheetTitle: title };
  }

  const res = await sheetsFetch(
    token,
    spreadsheetId,
    `/values/${encodeURIComponent(`${JSON_SHEET}!A1:B200`)}`
  );
  const parsed = parseJsonSheetRows(res.values || []);
  return {
    empty: parsed.empty,
    rev: parsed.rev,
    spreadsheetTitle: title,
    data: parsed.data,
  };
}

export async function saveStateToGoogleSheets(state, options = {}) {
  const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID;
  if (!spreadsheetId) throw new Error("Falta GOOGLE_SPREADSHEET_ID en Vercel.");

  const token = await getGoogleAccessToken();
  const meta = await sheetsFetch(token, spreadsheetId, "?fields=sheets.properties.title");
  const existing = new Set((meta.sheets || []).map((s) => s.properties?.title));
  const createdSheets = await ensureRequiredSheets(token, spreadsheetId, existing);

  let current = { empty: true, rev: 0, catalogHash: "", chunkCount: 0, data: null };
  if (existing.has(JSON_SHEET)) {
    const res = await sheetsFetch(
      token,
      spreadsheetId,
      `/values/${encodeURIComponent(`${JSON_SHEET}!A1:B200`)}`
    );
    current = parseJsonSheetRows(res.values || []);
  }

  if (
    !options.force &&
    !current.empty &&
    options.expectedRev != null &&
    Number(options.expectedRev) !== current.rev
  ) {
    return {
      conflict: true,
      rev: current.rev,
      data: current.data,
    };
  }

  const effectiveCatalog = options.catalogOmitted
    ? (current.data?.catalogo || null)
    : state.catalogo;
  if (!Array.isArray(effectiveCatalog)) {
    return { needsFullCatalog: true };
  }

  const nextRev = current.rev + 1;
  const savedAt = new Date().toISOString();
  const nextCatalogHash = options.catalogOmitted && current.catalogHash
    ? current.catalogHash
    : hashCatalog(effectiveCatalog);
  const shouldUpdateCatalog = !options.catalogOmitted && (
    createdSheets || !existing.has(MIRROR_SHEETS.catalogo) || nextCatalogHash !== current.catalogHash
  );

  const stateToSave = { ...state, catalogo: effectiveCatalog, rev: nextRev, updatedAt: savedAt };
  const chunks = chunkJsonString(JSON.stringify(stateToSave));
  const tables = buildMirrorTables(stateToSave);

  // Clear only readable mirror tabs before rewriting; never clear _APP_JSON before writing new chunks
  const mirrorClearRanges = [
    `${MIRROR_SHEETS.pedidos}!A:Z`,
    `${MIRROR_SHEETS.pagos}!A:Z`,
    `${MIRROR_SHEETS.stock}!A:Z`,
    `${MIRROR_SHEETS.ciclos}!A:Z`,
  ];
  if (shouldUpdateCatalog) mirrorClearRanges.push(`${MIRROR_SHEETS.catalogo}!A:Z`);

  await sheetsFetch(token, spreadsheetId, "/values:batchClear", {
    method: "POST",
    body: JSON.stringify({ ranges: mirrorClearRanges }),
  });

  const dataRanges = [
    { range: `${JSON_SHEET}!A1`, values: chunks },
    { range: `${JSON_SHEET}!B1:B3`, values: [[String(nextRev)], [savedAt], [nextCatalogHash]] },
    { range: `${MIRROR_SHEETS.pedidos}!A1`, values: tables.pedidos },
    { range: `${MIRROR_SHEETS.pagos}!A1`, values: tables.pagos },
    { range: `${MIRROR_SHEETS.stock}!A1`, values: tables.stock },
    { range: `${MIRROR_SHEETS.ciclos}!A1`, values: tables.ciclos },
  ];
  if (shouldUpdateCatalog) {
    dataRanges.push({ range: `${MIRROR_SHEETS.catalogo}!A1`, values: tables.catalogo });
  }

  await sheetsFetch(token, spreadsheetId, "/values:batchUpdate", {
    method: "POST",
    body: JSON.stringify({
      valueInputOption: "RAW",
      data: dataRanges,
    }),
  });

  // Only trim trailing cells in _APP_JSON after new payload is safely committed
  if (current.chunkCount > chunks.length) {
    const startRow = chunks.length + 1;
    await sheetsFetch(token, spreadsheetId, "/values:batchClear", {
      method: "POST",
      body: JSON.stringify({ ranges: [`${JSON_SHEET}!A${startRow}:A${current.chunkCount}`] }),
    });
  }

  return {
    conflict: false,
    rev: nextRev,
    savedAt,
    catalogSynced: shouldUpdateCatalog,
    counts: {
      pedidos: (stateToSave.pedidos || []).length,
      pagos: (stateToSave.pagos || []).length,
      stock: (stateToSave.stock || []).length,
      catalogo: effectiveCatalog.length,
    },
  };
}
