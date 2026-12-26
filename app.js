let state = null;
let currentTab = "inicio";
let ui = {
  cycleView: null,
  pedSearch: "",
  pedType: "Todos",
  cobroFilter: "debe",
  cobroSearch: "",
  stockFilter: "todos",
  stockSearch: "",
  alertaFilter: "prioritarias",
  alertaCat: "Todas",
  alertaSearch: "",
  catSearch: "",
  settingsTab: "drive",
};

const SYNC_KEY = "natura_alma_sync_cfg_v2";
const LS_FALLBACK_KEY = "natura_alma_state_v1";
let syncTimer = null;
let isSyncing = false;
let serverStatus = { available: false, configured: false, driveReady: false, authenticated: false };

const ICO = {
  plus: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
  search: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
  edit: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`,
  trash: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`,
  refresh: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>`,
  wallet: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="3"/><line x1="2" y1="10" x2="22" y2="10"/><circle cx="16.5" cy="14.5" r="1.2" fill="currentColor"/></svg>`,
  trend: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>`,
  box: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>`,
  bell: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
  check: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
  wa: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>`,
  cloud: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z"/></svg>`,
  download: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  upload: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>`,
  bag: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>`,
  list: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="4" cy="6" r="1" fill="currentColor"/><circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="4" cy="18" r="1" fill="currentColor"/></svg>`,
};

function initials(name) {
  const parts = String(name || "?").trim().split(/\s+/);
  return (parts[0][0] + (parts[1] ? parts[1][0] : "")).toUpperCase();
}

function avatarTone(name) {
  let h = 0;
  for (let i = 0; i < String(name).length; i++) h = (h * 31 + name.charCodeAt(i)) % 3;
  return h === 0 ? "" : h === 1 ? "sage" : "plum";
}

function getSyncCfg() {
  try {
    return Object.assign(
      { autoSync: true, lastSync: "", pendingSync: false, spreadsheetTitle: "", hadSession: false },
      JSON.parse(localStorage.getItem(SYNC_KEY) || "{}")
    );
  } catch {
    return { autoSync: true, lastSync: "", pendingSync: false, spreadsheetTitle: "", hadSession: false };
  }
}

function saveSyncCfg(patch) {
  const next = Object.assign(getSyncCfg(), patch);
  localStorage.setItem(SYNC_KEY, JSON.stringify(next));
  updateSyncPill();
  return next;
}

const DB_NAME = "NaturaAlmaDB";
const STORE_NAME = "kv";

function openIDB() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) return reject(new Error("No IndexedDB"));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function loadStateLocal() {
  try {
    const db = await openIDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get("state");
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(LS_FALLBACK_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }
}

async function saveStateLocal(obj) {
  obj.updatedAt = new Date().toISOString();
  try {
    const db = await openIDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(obj, "state");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(obj));
    } catch {}
  }
}

async function commitChange(toastMsg) {
  await saveStateLocal(state);
  renderAll();
  if (toastMsg) showToast(toastMsg);
  const cfg = getSyncCfg();
  if (serverStatus.available && serverStatus.authenticated && serverStatus.driveReady) {
    saveSyncCfg({ pendingSync: true });
    if (cfg.autoSync && navigator.onLine) {
      clearTimeout(syncTimer);
      syncTimer = setTimeout(() => pushToDrive(true), 1200);
    }
  }
}

function showAuthOverlay(msg = "") {
  const ov = document.getElementById("authOverlay");
  const err = document.getElementById("authError");
  const inp = document.getElementById("authPinInput");
  if (!ov) return;
  ov.classList.remove("hidden");
  if (err) {
    err.textContent = msg;
    err.classList.toggle("hidden", !msg);
  }
  if (inp) { inp.value = ""; setTimeout(() => inp.focus(), 50); }
}

function hideAuthOverlay() {
  const ov = document.getElementById("authOverlay");
  if (ov) ov.classList.add("hidden");
}

async function checkServerAuth() {
  if (typeof fetch !== "function" || !navigator.onLine) return serverStatus;
  try {
    const res = await fetch("/api/auth", { credentials: "same-origin", cache: "no-store" });
    if (!res.ok) return serverStatus;
    const json = await res.json();
    if (json && json.ok) {
      serverStatus = {
        available: true,
        configured: Boolean(json.configured),
        driveReady: Boolean(json.driveReady),
        authenticated: Boolean(json.authenticated),
      };
      if (serverStatus.authenticated) saveSyncCfg({ hadSession: true });
    }
  } catch {
  }
  updateSyncPill();
  return serverStatus;
}

async function submitLogin(e) {
  if (e && e.preventDefault) e.preventDefault();
  const inp = document.getElementById("authPinInput");
  const err = document.getElementById("authError");
  const btn = document.getElementById("authSubmitBtn");
  const pin = (inp?.value || "").trim();
  if (!pin) return;
  if (btn) { btn.disabled = true; btn.textContent = "Verificando..."; }
  if (err) err.classList.add("hidden");
  try {
    const res = await fetch("/api/auth", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) {
      throw new Error(json.error || "Clave incorrecta.");
    }
    serverStatus.authenticated = true;
    saveSyncCfg({ hadSession: true });
    hideAuthOverlay();
    await checkServerAuth();
    renderAll();
    if (serverStatus.driveReady) {
      const cfg = getSyncCfg();
      if (cfg.pendingSync) await pushToDrive(true);
      else await pullFromDrive(false);
    } else {
      showToast("Sesión iniciada");
    }
  } catch (ex) {
    if (err) {
      err.textContent = ex.message || "Error al iniciar sesión.";
      err.classList.remove("hidden");
    }
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = "Entrar"; }
  }
}

async function logoutSession() {
  try {
    await fetch("/api/auth", { method: "DELETE", credentials: "same-origin" });
  } catch {}
  serverStatus.authenticated = false;
  saveSyncCfg({ hadSession: false });
  closeModal();
  updateSyncPill();
  if (serverStatus.configured) {
    showAuthOverlay("Sesión cerrada. Ingresa tu clave para volver a entrar.");
  } else {
    showToast("Sesión cerrada");
  }
}

function updateSyncPill(statusOverride) {
  const pill = document.getElementById("syncPill");
  const txt = document.getElementById("syncText");
  if (!pill || !txt) return;
  const cfg = getSyncCfg();
  pill.className = "sync-pill";
  if (statusOverride === "syncing" || isSyncing) {
    pill.classList.add("pending");
    txt.textContent = "Guardando...";
    return;
  }
  if (!navigator.onLine) {
    pill.classList.add("pending");
    txt.textContent = "Sin red";
    return;
  }
  if (!serverStatus.available) {
    txt.textContent = "Local";
    return;
  }
  if (!serverStatus.configured || !serverStatus.driveReady) {
    pill.classList.add("pending");
    txt.textContent = "Configurar";
    return;
  }
  if (!serverStatus.authenticated) {
    pill.classList.add("pending");
    txt.textContent = "Bloqueada";
    return;
  }
  if (cfg.pendingSync) {
    pill.classList.add("pending");
    txt.textContent = "Pendiente";
  } else {
    pill.classList.add("ok");
    txt.textContent = "Drive OK";
  }
}

async function pushToDrive(silent = false, options = {}) {
  if (!navigator.onLine) {
    if (!silent) showToast("Sin internet. Se subirá automáticamente al reconectar.");
    return false;
  }
  if (!serverStatus.available) {
    if (!silent) showToast("Disponible al abrir la app desplegada en Vercel.");
    return false;
  }
  if (!serverStatus.authenticated) {
    if (!silent) showAuthOverlay("Inicia sesión para sincronizar con Google Drive.");
    return false;
  }
  if (!serverStatus.driveReady) {
    if (!silent) showToast("Faltan las variables de Google Sheets en Vercel.");
    return false;
  }
  isSyncing = true;
  updateSyncPill("syncing");
  try {
    const res = await fetch("/api/sync", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        data: state,
        expectedRev: state.rev || 0,
        force: Boolean(options.force),
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.status === 401) {
      serverStatus.authenticated = false;
      isSyncing = false;
      updateSyncPill();
      showAuthOverlay("Tu sesión expiró. Ingresa tu clave nuevamente.");
      return false;
    }
    if (res.status === 409 && json.conflict && json.data && !options._retried) {
      state = mergeStates(state, json.data, json.rev);
      await saveStateLocal(state);
      ui.cycleView = state.config.cicloActivo;
      renderAll();
      isSyncing = false;
      const ok = await pushToDrive(silent, { _retried: true });
      if (ok && !silent) showToast("Cambios combinados y guardados en Drive");
      return ok;
    }
    if (!res.ok || !json.ok) throw new Error(json.error || "Error al guardar en Drive");
    if (json.rev != null) {
      state.rev = json.rev;
      await saveStateLocal(state);
    }
    isSyncing = false;
    saveSyncCfg({ pendingSync: false, lastSync: json.savedAt || new Date().toISOString() });
    if (!silent) showToast("Guardado en Google Drive");
    return true;
  } catch (err) {
    isSyncing = false;
    updateSyncPill();
    const pill = document.getElementById("syncPill");
    if (pill) pill.classList.add("err");
    if (!silent) showToast("Error Drive: " + err.message);
    return false;
  }
}

async function pullFromDrive(silent = false) {
  if (!navigator.onLine) {
    if (!silent) showToast("Sin conexión a internet.");
    return false;
  }
  if (!serverStatus.available) {
    if (!silent) showToast("Disponible al abrir la app desplegada en Vercel.");
    return false;
  }
  if (!serverStatus.authenticated) {
    if (!silent) showAuthOverlay("Inicia sesión para leer desde Google Drive.");
    return false;
  }
  if (!serverStatus.driveReady) {
    if (!silent) showToast("Faltan las variables de Google Sheets en Vercel.");
    return false;
  }
  isSyncing = true;
  updateSyncPill("syncing");
  try {
    const res = await fetch("/api/sync", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    });
    const json = await res.json().catch(() => ({}));
    if (res.status === 401) {
      serverStatus.authenticated = false;
      isSyncing = false;
      updateSyncPill();
      showAuthOverlay("Tu sesión expiró. Ingresa tu clave nuevamente.");
      return false;
    }
    if (!res.ok || !json.ok) throw new Error(json.error || "No se pudo leer desde Drive");
    isSyncing = false;
    if (json.spreadsheetTitle) saveSyncCfg({ spreadsheetTitle: json.spreadsheetTitle });
    if (json.empty) {
      if (state.pedidos && state.pedidos.length > 0) {
        if (!silent) showToast("Hoja lista. Subiendo datos a Drive...");
        return await pushToDrive(silent, { force: true });
      }
      if (!silent) showToast("Hoja conectada. Carga tu respaldo inicial en Ajustes → Drive.");
      return true;
    }
    if (json.data && Array.isArray(json.data.pedidos)) {
      state = ensureStateDefaults(json.data);
      state.rev = json.rev || state.rev || 1;
      await saveStateLocal(state);
      ui.cycleView = state.config.cicloActivo;
      saveSyncCfg({ pendingSync: false, lastSync: new Date().toISOString() });
      renderAll();
      if (!silent) showToast("Actualizado desde Google Drive");
      return true;
    }
    throw new Error("Formato inesperado en Drive");
  } catch (err) {
    isSyncing = false;
    updateSyncPill();
    if (!silent) showToast("Error Drive: " + err.message);
    return false;
  }
}

function genId(prefix) {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeClientName(name) {
  return String(name || "").trim().replace(/\s+/g, " ");
}

function clientKey(name) {
  return normalizeClientName(name).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function ensureStateDefaults(obj) {
  if (!obj || typeof obj !== "object") return obj;
  if (!Array.isArray(obj.clientes)) obj.clientes = [];
  if (!Array.isArray(obj._deletedIds)) obj._deletedIds = [];
  if (obj.rev == null) obj.rev = 0;
  if (obj.config && obj.config.datosPago == null) obj.config.datosPago = "";
  return obj;
}

function recordDeletion(id) {
  if (!id) return;
  if (!Array.isArray(state._deletedIds)) state._deletedIds = [];
  if (!state._deletedIds.includes(id)) {
    state._deletedIds.push(id);
    if (state._deletedIds.length > 250) state._deletedIds = state._deletedIds.slice(-250);
  }
}

function mergeByKey(localArr, remoteArr, keyFn, deletedSet) {
  const map = new Map();
  for (const item of (remoteArr || [])) {
    const k = keyFn(item);
    if (k && !deletedSet.has(k)) map.set(k, item);
  }
  for (const item of (localArr || [])) {
    const k = keyFn(item);
    if (!k || deletedSet.has(k)) continue;
    const prev = map.get(k);
    if (!prev || String(item.updatedAt || "") >= String(prev.updatedAt || "")) {
      map.set(k, item);
    }
  }
  return Array.from(map.values());
}

function mergeStates(local, remote, serverRev) {
  const l = ensureStateDefaults(local);
  const r = ensureStateDefaults(remote);
  const deletedSet = new Set([...(r._deletedIds || []), ...(l._deletedIds || [])]);
  return {
    ...r,
    ...l,
    rev: serverRev || r.rev || l.rev || 0,
    config: { ...(r.config || {}), ...(l.config || {}) },
    pedidos: mergeByKey(l.pedidos, r.pedidos, (x) => x.id, deletedSet),
    pagos: mergeByKey(l.pagos, r.pagos, (x) => x.id, deletedSet),
    stock: mergeByKey(l.stock, r.stock, (x) => x.id, deletedSet),
    ciclos: mergeByKey(l.ciclos, r.ciclos, (x) => x.nombre, deletedSet),
    clientes: mergeByKey(l.clientes, r.clientes, (x) => clientKey(x.nombre), deletedSet),
    catalogo: mergeByKey(l.catalogo, r.catalogo, (x) => x.codigo, deletedSet),
    _deletedIds: Array.from(deletedSet).slice(-250),
  };
}

function resolveCanonicalClientName(rawName) {
  const clean = normalizeClientName(rawName);
  const key = clientKey(clean);
  if (!key) return "";
  for (const c of (state.clientes || [])) {
    if (clientKey(c.nombre) === key) return c.nombre;
  }
  for (const p of state.pedidos) {
    if (p.tipo !== "Propio Alma" && clientKey(p.persona) === key) return normalizeClientName(p.persona);
  }
  for (const pg of state.pagos) {
    if (clientKey(pg.persona) === key) return normalizeClientName(pg.persona);
  }
  return clean;
}

function getClientProfile(nombre) {
  const key = clientKey(nombre);
  return (state.clientes || []).find((c) => clientKey(c.nombre) === key) || null;
}

function formatWaPhone(rawPhone) {
  const digits = String(rawPhone || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10 && digits.startsWith("3")) return "57" + digits;
  return digits;
}

function openWhatsApp(clientName, text) {
  const profile = getClientProfile(clientName);
  const phone = formatWaPhone(profile?.telefono);
  const base = phone ? `https://wa.me/${phone}` : "https://wa.me/";
  window.open(`${base}?text=${encodeURIComponent(text)}`, "_blank");
}

function fmtCOP(n) {
  const v = Math.round(Number(n) || 0);
  const sign = v < 0 ? "-" : "";
  return sign + "$" + Math.abs(v).toLocaleString("es-CO");
}

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function daysBetween(dateStrA, dateStrB) {
  if (!dateStrA || !dateStrB) return null;
  const a = new Date(dateStrA + "T00:00:00");
  const b = new Date(dateStrB + "T00:00:00");
  if (isNaN(a) || isNaN(b)) return null;
  return Math.round((b - a) / 86400000);
}

function calcMayorFromRevista(revista) {
  const r = Number(revista) || 0;
  const pct = (Number(state.config.descMayorPct) || 25) / 100;
  return Math.round(r * (1 - pct));
}

function calcIntermedio(mayor, revista) {
  const m = Number(mayor) || 0;
  const r = Number(revista) || 0;
  if (!r && !m) return 0;
  const mid = (m + (r || m)) / 2;
  const step = Number(state.config.redondeo) || 1000;
  return step > 0 ? Math.round(mid / step) * step : Math.round(mid);
}

function getCycleDate(cicloNombre) {
  const c = state.ciclos.find((x) => x.nombre === cicloNombre);
  return c ? c.fecha : todayISO();
}

function getCycleObj(cicloNombre) {
  return state.ciclos.find((x) => x.nombre === cicloNombre) || null;
}

function getCatalogByCode(code) {
  const k = String(code || "").trim();
  return state.catalogo.find((c) => c.codigo === k) || null;
}

function getUniqueClients() {
  const map = new Map();
  const add = (n) => {
    const clean = normalizeClientName(n);
    const k = clientKey(clean);
    if (k && !map.has(k)) map.set(k, clean);
  };
  (state.clientes || []).forEach((c) => add(c.nombre));
  state.pedidos.forEach((p) => { if (p.tipo !== "Propio Alma" && p.persona) add(p.persona); });
  state.pagos.forEach((p) => { if (p.persona && clientKey(p.persona) !== clientKey(state.config.propietaria)) add(p.persona); });
  return Array.from(map.values()).sort((a, b) => a.localeCompare(b, "es"));
}

function computeCycleMetrics(cicloNombre) {
  const rows = state.pedidos.filter((p) => p.ciclo === cicloNombre && p.estado !== "Cancelado");
  let puntos = 0, ventasClientes = 0, costoMayorClientes = 0, costoPropiosAlma = 0;
  rows.forEach((p) => {
    const qty = Number(p.cantidad) || 1;
    puntos += (Number(p.puntosUnit) || 0) * qty;
    const costLine = (Number(p.precioMayor) || 0) * qty;
    if (p.tipo === "Propio Alma") costoPropiosAlma += costLine;
    else {
      costoMayorClientes += costLine;
      ventasClientes += (Number(p.precioIntermedio) || 0) * qty;
    }
  });
  const cycObj = getCycleObj(cicloNombre);
  const envio = cycObj && cycObj.gastoEnvio != null ? Number(cycObj.gastoEnvio) : Number(state.config.envioDefault) || 15000;
  const facturaReal = cycObj && Number(cycObj.facturaNatura) > 0 ? Number(cycObj.facturaNatura) : null;
  const costoMayorTotal = costoMayorClientes + costoPropiosAlma;
  const gananciaClientes = ventasClientes - costoMayorClientes;
  const balanceNeto = ventasClientes - costoMayorTotal - envio;
  const balanceReal = facturaReal != null ? ventasClientes - facturaReal : null;
  const recaudado = state.pagos.filter((pg) => pg.ciclo === cicloNombre).reduce((a, pg) => a + (Number(pg.monto) || 0), 0);
  const pendienteCiclo = Math.max(0, ventasClientes - recaudado);
  return { rows, puntos, ventasClientes, costoMayorClientes, costoPropiosAlma, costoMayorTotal, envio, facturaReal, gananciaClientes, balanceNeto, balanceReal, recaudado, pendienteCiclo };
}

function computeClientBalances() {
  const map = {};
  const ensure = (rawName) => {
    const clean = normalizeClientName(rawName);
    const key = clientKey(clean);
    if (!map[key]) {
      const profile = getClientProfile(clean);
      map[key] = {
        nombre: profile ? profile.nombre : clean,
        telefono: profile ? profile.telefono : "",
        lineas: 0, totalCobrado: 0, totalPagado: 0, saldo: 0, saldoFavor: 0,
        cobroActivo: 0, pagadoActivo: 0, saldoActivo: 0, ultimoCiclo: "", ultimaFecha: "",
      };
    }
    return map[key];
  };
  const activeCyc = state.config.cicloActivo;
  const ownerKey = clientKey(state.config.propietaria);
  state.pedidos.forEach((p) => {
    if (p.tipo === "Propio Alma" || p.estado === "Cancelado" || !p.persona) return;
    const c = ensure(p.persona);
    const total = (Number(p.precioIntermedio) || 0) * (Number(p.cantidad) || 1);
    c.lineas += 1;
    c.totalCobrado += total;
    const dt = getCycleDate(p.ciclo);
    if (!c.ultimaFecha || dt >= c.ultimaFecha) { c.ultimaFecha = dt; c.ultimoCiclo = p.ciclo; }
    if (p.ciclo === activeCyc) c.cobroActivo += total;
  });
  state.pagos.forEach((pg) => {
    if (!pg.persona || clientKey(pg.persona) === ownerKey) return;
    const c = ensure(pg.persona);
    const m = Number(pg.monto) || 0;
    c.totalPagado += m;
    if (pg.ciclo === activeCyc) c.pagadoActivo += m;
  });
  Object.values(map).forEach((c) => {
    const diff = c.totalCobrado - c.totalPagado;
    c.saldo = Math.max(0, diff);
    c.saldoFavor = Math.max(0, -diff);
    c.saldoActivo = Math.max(0, c.cobroActivo - c.pagadoActivo);
  });
  return Object.values(map).sort((a, b) => (b.saldo - a.saldo) || (b.saldoFavor - a.saldoFavor) || a.nombre.localeCompare(b.nombre, "es"));
}

function computeStockStatus(item) {
  const qty = Number(item.cantidad) || 0;
  if (qty <= 0) return { key: "agotado", label: "Agotado", badge: "badge-gray", days: null, alert: false };
  if (!item.fechaVencimiento) return { key: "sin_fecha", label: "Sin fecha", badge: "badge-gray", days: null, alert: false };
  const days = daysBetween(todayISO(), item.fechaVencimiento);
  const crit = Number(state.config.diasCritico) || 30;
  const prox = Number(state.config.diasProximo) || 90;
  if (days < 0) return { key: "vencido", label: `Vencido (${Math.abs(days)}d)`, badge: "badge-red", days, alert: true };
  if (days <= crit) return { key: "critico", label: `Crítico · ${days}d`, badge: "badge-red", days, alert: true };
  if (days <= prox) return { key: "proximo", label: `Pronto · ${days}d`, badge: "badge-amber", days, alert: true };
  return { key: "vigente", label: `Vigente · ${days}d`, badge: "badge-green", days, alert: false };
}

function computeProductAlerts() {
  const hist = {};
  const today = todayISO();
  const minMonths = Number(state.config.mesesRecompra) || 3;

  state.pedidos.forEach((p) => {
    if (p.tipo === "Propio Alma" || p.estado === "Cancelado" || !p.persona || !p.codigo) return;
    const canonical = resolveCanonicalClientName(p.persona);
    const key = `${clientKey(canonical)}||${p.codigo}`;
    const dt = getCycleDate(p.ciclo);
    if (!hist[key]) {
      hist[key] = { cliente: canonical, codigo: p.codigo, producto: p.producto, categoria: p.categoria || "Otros", aroma: p.aroma || "", ultimoCiclo: p.ciclo, ultimaFecha: dt, veces: Number(p.cantidad) || 1 };
    } else {
      hist[key].veces += Number(p.cantidad) || 1;
      if (dt >= hist[key].ultimaFecha) { hist[key].ultimaFecha = dt; hist[key].ultimoCiclo = p.ciclo; }
    }
  });

  return Object.values(hist).map((h) => {
    const cat = getCatalogByCode(h.codigo);
    const producto = cat ? cat.nombre : h.producto;
    const categoria = cat ? cat.categoria : h.categoria;
    const aroma = (cat && cat.aroma) || h.aroma || "";
    const vigente = !!(cat && cat.vigente);
    const enPromo = !!(cat && cat.vigente && cat.enPromo);
    const precioRevista = cat ? cat.precioRevista : 0;
    const precioMayor = cat ? (cat.precioMayor || calcMayorFromRevista(precioRevista)) : 0;
    const precioIntermedio = cat ? (cat.precioIntermedio || calcIntermedio(precioMayor, precioRevista)) : 0;

    const stockUds = state.stock.reduce((sum, s) => {
      const q = Number(s.cantidad) || 0;
      if (q <= 0) return sum;
      if (s.codigo && s.codigo === h.codigo) return sum + q;
      if (aroma && s.aroma && s.aroma.toLowerCase() === aroma.toLowerCase() && s.categoria === categoria) return sum + q;
      return sum;
    }, 0);

    const days = daysBetween(h.ultimaFecha, today) || 0;
    const meses = Math.max(0, Math.round((days / 30.4) * 10) / 10);

    let tipo = "reciente", etiqueta = "Reciente", badge = "badge-gray", prio = 5;
    if ((enPromo || stockUds > 0) && meses >= minMonths) {
      tipo = "prioritaria"; etiqueta = "Ofrecer ya · Promo/Stock + Tiempo"; badge = "badge-red"; prio = 1;
    } else if (enPromo) {
      tipo = "prioritaria"; etiqueta = "En promoción este ciclo"; badge = "badge-green"; prio = 2;
    } else if (stockUds > 0) {
      tipo = "prioritaria"; etiqueta = "Disponible en tu stock"; badge = "badge-green"; prio = 2;
    } else if (vigente && meses >= minMonths) {
      tipo = "recompra"; etiqueta = `Recompra sugerida · ${meses} meses`; badge = "badge-amber"; prio = 3;
    } else if (meses >= minMonths) {
      tipo = "recompra"; etiqueta = `Hace ${meses} meses · Sugerir similar`; badge = "badge-gray"; prio = 4;
    }

    return { ...h, producto, categoria, aroma, vigente, enPromo, stockUds, precioMayor, precioIntermedio, precioRevista, meses, tipo, etiqueta, badge, prio };
  }).sort((a, b) => (a.prio - b.prio) || (b.meses - a.meses) || a.cliente.localeCompare(b.cliente, "es"));
}

function switchTab(tab) {
  currentTab = tab;
  document.querySelectorAll(".nav-item").forEach((el) => el.classList.toggle("active", el.dataset.tab === tab));
  renderAll();
  window.scrollTo({ top: 0, behavior: "instant" });
}

function renderBadges() {
  const balances = computeClientBalances();
  const debtors = balances.filter((c) => c.saldo > 0).length;
  const bCob = document.getElementById("badgeCobros");
  bCob.style.display = debtors > 0 ? "flex" : "none";
  bCob.textContent = debtors;

  const stkAlerts = state.stock.filter((s) => computeStockStatus(s).alert).length;
  const bStk = document.getElementById("badgeStock");
  bStk.style.display = stkAlerts > 0 ? "flex" : "none";
  bStk.textContent = stkAlerts;

  const prioAlerts = computeProductAlerts().filter((a) => a.tipo === "prioritaria").length;
  const bAle = document.getElementById("badgeAlertas");
  bAle.style.display = prioAlerts > 0 ? "flex" : "none";
  bAle.textContent = prioAlerts;

  document.getElementById("topCycleSub").textContent = `${state.config.cicloActivo} · Mín. ${state.config.minPuntos} pts`;
}

function renderAll() {
  if (!state) return;
  if (!ui.cycleView) ui.cycleView = state.config.cicloActivo;
  renderBadges();
  updateSyncPill();
  const root = document.getElementById("mainView");
  if (currentTab === "inicio") root.innerHTML = viewInicio();
  else if (currentTab === "pedidos") root.innerHTML = viewPedidos();
  else if (currentTab === "cobros") root.innerHTML = viewCobros();
  else if (currentTab === "stock") root.innerHTML = viewStock();
  else if (currentTab === "alertas") root.innerHTML = viewAlertas();
}

function viewInicio() {
  const cyc = ui.cycleView || state.config.cicloActivo;
  const m = computeCycleMetrics(cyc);
  const minPts = Number(state.config.minPuntos) || 70;
  const okPts = m.puntos >= minPts;
  const pct = Math.min(100, Math.round((m.puntos / Math.max(1, minPts)) * 100));
  const balances = computeClientBalances();
  const totalPendiente = balances.reduce((s, c) => s + c.saldo, 0);
  const deudores = balances.filter((c) => c.saldo > 0);
  const stkUds = state.stock.reduce((s, x) => s + (Number(x.cantidad) || 0), 0);
  const stkAlerts = state.stock.filter((x) => computeStockStatus(x).alert).length;
  const prioAlerts = computeProductAlerts().filter((a) => a.tipo === "prioritaria").length;

  const cycOptions = state.ciclos.map((c) => `<option value="${esc(c.nombre)}" ${c.nombre === cyc ? "selected" : ""}>${esc(c.nombre)}</option>`).join("");

  return `
    <section class="hero-card">
      <div class="hero-top">
        <select class="hero-select" onchange="ui.cycleView=this.value; renderAll();">${cycOptions}</select>
        <button class="hero-cta" onclick="openOrderModal()">${ICO.plus} Nuevo pedido</button>
      </div>

      <div class="hero-pts-row">
        <div>
          <div style="font-size:11px;opacity:0.78;font-weight:600;text-transform:uppercase;letter-spacing:0.4px;margin-bottom:4px;">Puntaje acumulado</div>
          <div class="hero-pts-num">${m.puntos} <span class="hero-pts-of">/ ${minPts} pts</span></div>
        </div>
        <span class="hero-pill ${okPts ? "ok" : "low"}">
          ${okPts ? ICO.check + " Listo para pedir" : `Faltan ${minPts - m.puntos} pts`}
        </span>
      </div>

      <div class="hero-bar-track"><div class="hero-bar-fill" style="width:${pct}%"></div></div>

      <div class="hero-stats">
        <div>
          <div class="hero-stat-lbl">Ventas clientes</div>
          <div class="hero-stat-val">${fmtCOP(m.ventasClientes)}</div>
        </div>
        <div>
          <div class="hero-stat-lbl">Mi costo (Natura)</div>
          <div class="hero-stat-val">${fmtCOP(m.costoMayorTotal)}</div>
        </div>
        <div>
          <div class="hero-stat-lbl">Balance neto</div>
          <div class="hero-stat-val">${fmtCOP(m.balanceNeto)}</div>
        </div>
      </div>
    </section>

    <div class="tile-grid">
      <div class="tile" onclick="ui.cobroFilter='debe'; switchTab('cobros')">
        <div class="tile-ico rose">${ICO.wallet}</div>
        <div class="tile-lbl">Por cobrar hoy</div>
        <div class="tile-val">${fmtCOP(totalPendiente)}</div>
        <div class="tile-sub">${deudores.length} cliente(s) pendiente(s)</div>
      </div>
      <div class="tile" onclick="switchTab('pedidos')">
        <div class="tile-ico sage">${ICO.trend}</div>
        <div class="tile-lbl">Margen clientes</div>
        <div class="tile-val">+${fmtCOP(m.gananciaClientes)}</div>
        <div class="tile-sub">Ayuda a envío y propios</div>
      </div>
      <div class="tile" onclick="switchTab('stock')">
        <div class="tile-ico plum">${ICO.box}</div>
        <div class="tile-lbl">Stock en casa</div>
        <div class="tile-val">${stkUds} uds</div>
        <div class="tile-sub">${stkUds === 0 ? "Listo para empezar" : (stkAlerts > 0 ? `${stkAlerts} por vencer` : "Todo vigente")}</div>
      </div>
      <div class="tile" onclick="ui.alertaFilter='prioritarias'; switchTab('alertas')">
        <div class="tile-ico amber">${ICO.bell}</div>
        <div class="tile-lbl">Alertas activas</div>
        <div class="tile-val">${prioAlerts}</div>
        <div class="tile-sub">En promo este ciclo</div>
      </div>
    </div>

    ${deudores.length ? `
    <div class="card">
      <div class="card-title">
        <span>Pendientes por cobrar</span>
        <span class="badge badge-red">${deudores.length}</span>
      </div>
      ${deudores.map((d) => `
        <div class="fin-line">
          <div class="row">
            <div class="avatar ${avatarTone(d.nombre)}" style="width:34px;height:34px;font-size:12px;border-radius:10px;">${initials(d.nombre)}</div>
            <div>
              <strong>${esc(d.nombre)}</strong>
              <div class="item-meta">${esc(d.ultimoCiclo)}</div>
            </div>
          </div>
          <div class="row">
            <strong style="color:var(--rose);">${fmtCOP(d.saldo)}</strong>
            <button class="btn btn-green btn-sm" onclick="openPaymentModal('${esc(d.nombre)}', ${d.saldo}, '${esc(state.config.cicloActivo)}')">Pagar</button>
          </div>
        </div>
      `).join("")}
    </div>` : `
    <div class="card" style="background:var(--sage-soft);border-color:#B7E4CE;color:var(--sage);text-align:center;font-weight:700;">
      Todos los clientes están al día en pagos
    </div>`}

    <div class="card">
      <div class="card-title">
        <span>Desglose · ${esc(cyc)}</span>
        <button class="btn btn-ghost btn-sm" onclick="openCycleModal('${esc(cyc)}')">${ICO.edit} Editar ciclo</button>
      </div>
      <div class="fin-line"><span>Cobro a clientes (Intermedio)</span><strong>${fmtCOP(m.ventasClientes)}</strong></div>
      <div class="fin-line"><span>Mi costo productos clientes (más bajo)</span><span>-${fmtCOP(m.costoMayorClientes)}</span></div>
      <div class="fin-line"><span>Productos propios de ${esc(state.config.propietaria)} (mi costo)</span><span>-${fmtCOP(m.costoPropiosAlma)}</span></div>
      <div class="fin-line"><span>Gasto envío / flete</span><span>-${fmtCOP(m.envio)}</span></div>
      <div class="fin-line">
        <span>Balance neto estimado</span>
        <strong style="color:${m.balanceNeto >= 0 ? "var(--sage)" : "var(--rose)"};">${fmtCOP(m.balanceNeto)}</strong>
      </div>
      ${m.facturaReal != null ? `
      <div class="fin-line"><span>Factura Natura real</span><strong>-${fmtCOP(m.facturaReal)}</strong></div>
      <div class="fin-line">
        <span>Balance real (Cobros - Factura)</span>
        <strong style="color:${m.balanceReal >= 0 ? "var(--sage)" : "var(--rose)"};">${fmtCOP(m.balanceReal)}</strong>
      </div>` : ""}
    </div>

    <div class="grid-2">
      <button class="btn btn-soft" onclick="exportToExcel()">${ICO.download} Exportar Excel</button>
      <button class="btn btn-dark" onclick="openSettings('drive')">${ICO.cloud} Google Drive</button>
    </div>
  `;
}

function viewPedidos() {
  const cyc = ui.cycleView || state.config.cicloActivo;
  const m = computeCycleMetrics(cyc);
  const minPts = Number(state.config.minPuntos) || 70;
  const q = ui.pedSearch.trim().toLowerCase();

  let list = state.pedidos.filter((p) => p.ciclo === cyc);
  if (ui.pedType === "Clientes") list = list.filter((p) => p.tipo !== "Propio Alma");
  if (ui.pedType === "Propio Alma") list = list.filter((p) => p.tipo === "Propio Alma");
  if (q) {
    list = list.filter((p) =>
      (p.persona || "").toLowerCase().includes(q) ||
      (p.codigo || "").toLowerCase().includes(q) ||
      (p.producto || "").toLowerCase().includes(q)
    );
  }

  const cycOptions = state.ciclos.map((c) => `<option value="${esc(c.nombre)}" ${c.nombre === cyc ? "selected" : ""}>${esc(c.nombre)}</option>`).join("");

  return `
    <div class="section-header">
      <h2>Pedidos</h2>
      <div class="row">
        <span class="badge ${m.puntos >= minPts ? "badge-green" : "badge-red"}">${m.puntos}/${minPts} pts</span>
        <button class="btn btn-primary btn-sm" onclick="openOrderModal()">${ICO.plus} Nuevo</button>
      </div>
    </div>

    <div class="grid-2" style="margin-bottom:10px;">
      <select onchange="ui.cycleView=this.value; renderAll();">${cycOptions}</select>
      <div class="search-box" style="margin-bottom:0;">
        ${ICO.search}
        <input type="search" placeholder="Cliente o código..." value="${esc(ui.pedSearch)}" oninput="ui.pedSearch=this.value; renderAll();" />
      </div>
    </div>

    <div class="chips">
      ${["Todos", "Clientes", "Propio Alma"].map((t) =>
        `<button class="chip ${ui.pedType === t ? "active" : ""}" onclick="ui.pedType='${t}'; renderAll();">${t}</button>`
      ).join("")}
    </div>

    ${list.length === 0 ? `
      <div class="empty-card">
        <div class="empty-ico">${ICO.bag}</div>
        <h3>Sin pedidos aquí</h3>
        <p>No hay productos registrados para este filtro en ${esc(cyc)}.</p>
        <button class="btn btn-primary" onclick="openOrderModal()">${ICO.plus} Agregar pedido</button>
      </div>` :
      list.slice().reverse().map((p) => {
        const qty = Number(p.cantidad) || 1;
        const ptsTot = (Number(p.puntosUnit) || 0) * qty;
        const totMayor = (Number(p.precioMayor) || 0) * qty;
        const totCobro = p.tipo === "Propio Alma" ? 0 : (Number(p.precioIntermedio) || 0) * qty;
        const stBadge = p.estado === "En preparación" ? "badge-amber" : p.estado === "Cancelado" ? "badge-red" : "badge-green";
        return `
        <div class="item-card">
          <div class="item-head">
            <div class="avatar ${p.tipo === "Propio Alma" ? "plum" : avatarTone(p.persona)}">${initials(p.persona)}</div>
            <div class="item-main">
              <div class="row" style="justify-content:space-between;align-items:flex-start;">
                <div class="item-title">${esc(p.persona)} ${p.tipo === "Propio Alma" ? '<span class="badge badge-plum">Propio</span>' : ""}</div>
                <span class="badge ${stBadge}">${esc(p.estado)}</span>
              </div>
              <div class="item-meta"><span class="code-tag">${esc(p.codigo)}</span>${esc(p.producto)}</div>
              <div class="item-meta" style="margin-top:4px;">Cant. <strong>${qty}</strong> · <strong>${ptsTot} pts</strong> · ${p.tipo !== "Propio Alma" ? `Total cliente <strong>${fmtCOP(totCobro)}</strong>` : `Costo Alma <strong>${fmtCOP(totMayor)}</strong>`}</div>
            </div>
          </div>

          <div class="price-strip">
            <div class="p-mayor"><div class="p-lbl">Mi costo (bajo)</div><div class="p-val">${fmtCOP(p.precioMayor)}</div></div>
            <div class="p-inter"><div class="p-lbl">Intermedio</div><div class="p-val">${fmtCOP(p.precioIntermedio)}</div></div>
            <div><div class="p-lbl">Revista</div><div class="p-val">${fmtCOP(p.precioRevista)}</div></div>
          </div>

          <div class="item-footer">
            <button class="btn btn-ghost btn-sm" onclick="cycleOrderStatus('${esc(p.id)}')">${ICO.refresh} Estado</button>
            <div class="row">
              <button class="btn btn-soft btn-sm" onclick="moveOrderToStock('${esc(p.id)}')" title="Pasar a stock">${ICO.box} Stock</button>
              <button class="btn btn-soft btn-sm" onclick="openOrderModal('${esc(p.id)}')">${ICO.edit}</button>
              <button class="btn btn-danger btn-sm" onclick="deleteOrder('${esc(p.id)}')" aria-label="Eliminar">${ICO.trash}</button>
            </div>
          </div>
        </div>`;
      }).join("")
    }
  `;
}

function viewCobros() {
  const balances = computeClientBalances();
  const q = ui.cobroSearch.trim().toLowerCase();
  const totalPend = balances.reduce((s, c) => s + c.saldo, 0);
  const countDebe = balances.filter((c) => c.saldo > 0).length;

  let bodyHtml = "";
  if (ui.cobroFilter === "pagos") {
    let plist = state.pagos.slice().reverse();
    if (q) plist = plist.filter((p) => (p.persona || "").toLowerCase().includes(q) || (p.ciclo || "").toLowerCase().includes(q));
    bodyHtml = plist.length === 0
      ? `<div class="empty-card"><div class="empty-ico">${ICO.wallet}</div><h3>Sin pagos</h3><p>Aún no hay pagos registrados para esta búsqueda.</p></div>`
      : plist.slice(0, 80).map((pg) => `
        <div class="item-card">
          <div class="item-head" style="margin-bottom:0;">
            <div class="avatar sage">${initials(pg.persona)}</div>
            <div class="item-main">
              <div class="row" style="justify-content:space-between;">
                <div class="item-title">${esc(pg.persona)}</div>
                <strong style="color:var(--sage);font-size:15.5px;">${fmtCOP(pg.monto)}</strong>
              </div>
              <div class="item-meta">${esc(pg.fecha)} · ${esc(pg.ciclo)} · ${esc(pg.medio || "Efectivo")}</div>
              ${pg.notas ? `<div class="item-meta">${esc(pg.notas)}</div>` : ""}
            </div>
          </div>
          <div class="item-footer">
            <button class="btn btn-wa btn-sm" onclick="sendWhatsAppReceipt('${esc(pg.id)}')">${ICO.wa} Comprobante</button>
            <div class="row">
              <button class="btn btn-soft btn-sm" onclick="openEditPaymentModal('${esc(pg.id)}')">${ICO.edit} Editar</button>
              <button class="btn btn-danger btn-sm" onclick="deletePayment('${esc(pg.id)}')" aria-label="Eliminar">${ICO.trash}</button>
            </div>
          </div>
        </div>`).join("");
  } else {
    let clist = balances;
    if (ui.cobroFilter === "debe") clist = clist.filter((c) => c.saldo > 0);
    if (q) clist = clist.filter((c) => c.nombre.toLowerCase().includes(q));
    bodyHtml = clist.length === 0
      ? `<div class="empty-card"><div class="empty-ico" style="background:var(--sage-soft);color:var(--sage);">${ICO.check}</div><h3>${ui.cobroFilter === "debe" ? "Todo al día" : "Sin resultados"}</h3><p>${ui.cobroFilter === "debe" ? "Ningún cliente tiene saldo pendiente en este momento." : "Prueba buscando con otro nombre."}</p></div>`
      : clist.map((c) => `
        <div class="item-card">
          <div class="item-head" style="margin-bottom:4px;">
            <div class="avatar ${avatarTone(c.nombre)}">${initials(c.nombre)}</div>
            <div class="item-main">
              <div class="row" style="justify-content:space-between;">
                <div class="item-title">${esc(c.nombre)}</div>
                <span class="badge ${c.saldo > 0 ? "badge-red" : (c.saldoFavor > 0 ? "badge-plum" : "badge-green")}">${c.saldo > 0 ? "Debe " + fmtCOP(c.saldo) : (c.saldoFavor > 0 ? "A favor " + fmtCOP(c.saldoFavor) : "Al día")}</span>
              </div>
              <div class="item-meta">${c.lineas} productos · Último: ${esc(c.ultimoCiclo)}${c.telefono ? ` · ${esc(c.telefono)}` : ""}</div>
              <div class="item-meta">Histórico: ${fmtCOP(c.totalCobrado)} · Pagado: ${fmtCOP(c.totalPagado)}</div>
            </div>
          </div>
          <div class="item-footer">
            <button class="btn btn-ghost btn-sm" onclick="openClientDetail('${esc(c.nombre)}')">${ICO.list} Detalle</button>
            <div class="row">
              ${c.saldo > 0 ? `<button class="btn btn-wa btn-sm" onclick="sendWhatsAppDebt('${esc(c.nombre)}')">${ICO.wa} Cobrar</button>` : ""}
              ${c.saldo > 0 ? `<button class="btn btn-green btn-sm" onclick="openPaymentModal('${esc(c.nombre)}', ${c.saldo}, '${esc(state.config.cicloActivo)}')">${ICO.plus} Pagar</button>` : ""}
            </div>
          </div>
        </div>`).join("");
  }

  return `
    <div class="section-header">
      <h2>Cobros</h2>
      <button class="btn btn-green btn-sm" onclick="openPaymentModal()">${ICO.plus} Pago</button>
    </div>

    <div class="card" style="display:flex;justify-content:space-between;align-items:center;background:${totalPend > 0 ? "var(--rose-soft)" : "var(--sage-soft)"};border-color:${totalPend > 0 ? "#F5C2C2" : "#B7E4CE"};">
      <div>
        <div class="tile-lbl" style="color:${totalPend > 0 ? "var(--rose)" : "var(--sage)"};">Saldo total por cobrar</div>
        <div style="font-family:'Fraunces',Georgia,serif;font-size:26px;font-weight:700;color:${totalPend > 0 ? "var(--rose)" : "var(--sage)"};">${fmtCOP(totalPend)}</div>
      </div>
      <span class="badge ${countDebe > 0 ? "badge-red" : "badge-green"}">${countDebe} pendiente(s)</span>
    </div>

    <div class="search-box">
      ${ICO.search}
      <input type="search" placeholder="Buscar cliente..." value="${esc(ui.cobroSearch)}" oninput="ui.cobroSearch=this.value; renderAll();" />
    </div>

    <div class="chips">
      <button class="chip ${ui.cobroFilter === "debe" ? "active" : ""}" onclick="ui.cobroFilter='debe'; renderAll();">Pendientes (${countDebe})</button>
      <button class="chip ${ui.cobroFilter === "todos" ? "active" : ""}" onclick="ui.cobroFilter='todos'; renderAll();">Todos (${balances.length})</button>
      <button class="chip ${ui.cobroFilter === "pagos" ? "active" : ""}" onclick="ui.cobroFilter='pagos'; renderAll();">Pagos (${state.pagos.length})</button>
    </div>

    ${bodyHtml}
  `;
}

function viewStock() {
  const q = ui.stockSearch.trim().toLowerCase();
  let list = state.stock.map((s) => ({ ...s, st: computeStockStatus(s) }));
  if (ui.stockFilter === "alertas") list = list.filter((s) => s.st.alert);
  else if (ui.stockFilter === "sin_fecha") list = list.filter((s) => s.st.key === "sin_fecha");
  else if (ui.stockFilter === "disponible") list = list.filter((s) => (Number(s.cantidad) || 0) > 0);
  if (q) {
    list = list.filter((s) =>
      (s.producto || "").toLowerCase().includes(q) ||
      (s.codigo || "").toLowerCase().includes(q) ||
      (s.aroma || "").toLowerCase().includes(q) ||
      (s.linea || "").toLowerCase().includes(q)
    );
  }
  const totalUds = state.stock.reduce((a, s) => a + (Number(s.cantidad) || 0), 0);
  const countAlerts = state.stock.filter((s) => computeStockStatus(s).alert).length;
  const countSinFecha = state.stock.filter((s) => computeStockStatus(s).key === "sin_fecha").length;

  return `
    <div class="section-header">
      <h2>Stock en Casa</h2>
      <button class="btn btn-primary btn-sm" onclick="openStockModal()">${ICO.plus} Agregar</button>
    </div>

    ${state.stock.length === 0 ? `
      <div class="empty-card">
        <div class="empty-ico">${ICO.box}</div>
        <h3>Tu stock está listo para empezar</h3>
        <p>Agrega los productos que tienes hoy en casa con su código, precios y fecha de vencimiento para llevar el control con alertas automáticas.</p>
        <button class="btn btn-primary" onclick="openStockModal()">${ICO.plus} Agregar primer producto</button>
      </div>
    ` : `
      <div class="search-box">
        ${ICO.search}
        <input type="search" placeholder="Buscar producto, aroma o código..." value="${esc(ui.stockSearch)}" oninput="ui.stockSearch=this.value; renderAll();" />
      </div>

      <div class="chips">
        <button class="chip ${ui.stockFilter === "todos" ? "active" : ""}" onclick="ui.stockFilter='todos'; renderAll();">Todos (${totalUds} uds)</button>
        <button class="chip ${ui.stockFilter === "alertas" ? "active" : ""}" onclick="ui.stockFilter='alertas'; renderAll();">Por vencer (${countAlerts})</button>
        <button class="chip ${ui.stockFilter === "sin_fecha" ? "active" : ""}" onclick="ui.stockFilter='sin_fecha'; renderAll();">Sin fecha (${countSinFecha})</button>
        <button class="chip ${ui.stockFilter === "disponible" ? "active" : ""}" onclick="ui.stockFilter='disponible'; renderAll();">Disponibles</button>
      </div>

      ${list.length === 0 ? `<div class="empty-card"><h3>Sin coincidencias</h3><p>Prueba otro filtro o búsqueda.</p></div>` :
        list.map((s) => `
          <div class="item-card">
            <div class="item-head" style="margin-bottom:4px;">
              <div class="avatar plum">${s.cantidad}</div>
              <div class="item-main">
                <div class="row" style="justify-content:space-between;align-items:flex-start;">
                  <div class="item-title">${esc(s.producto)}</div>
                  <span class="badge ${s.st.badge}">${esc(s.st.label)}</span>
                </div>
                <div class="item-meta">${s.codigo ? `<span class="code-tag">${esc(s.codigo)}</span>` : ""}${esc(s.linea || "Natura")} · ${esc(s.categoria || "Otros")}${s.aroma ? ` · ${esc(s.aroma)}` : ""}</div>
                <div class="item-meta">Vencimiento: <strong>${s.fechaVencimiento ? esc(s.fechaVencimiento) : "Sin definir"}</strong></div>
              </div>
            </div>
            ${(s.precioMayor || s.precioIntermedio || s.precioRevista) ? `
            <div class="price-strip">
              <div class="p-mayor"><div class="p-lbl">Mi costo (bajo)</div><div class="p-val">${fmtCOP(s.precioMayor)}</div></div>
              <div class="p-inter"><div class="p-lbl">Intermedio</div><div class="p-val">${fmtCOP(s.precioIntermedio)}</div></div>
              <div><div class="p-lbl">Revista</div><div class="p-val">${fmtCOP(s.precioRevista)}</div></div>
            </div>` : ""}
            <div class="item-footer">
              ${(Number(s.cantidad) || 0) > 0 ? `<button class="btn btn-green btn-sm" onclick="openSellStockModal('${esc(s.id)}')">${ICO.bag} Vender</button>` : `<span></span>`}
              <div class="row">
                <button class="btn btn-soft btn-sm" onclick="openStockModal('${esc(s.id)}')">${ICO.edit} Editar</button>
                <button class="btn btn-danger btn-sm" onclick="deleteStock('${esc(s.id)}')" aria-label="Eliminar">${ICO.trash}</button>
              </div>
            </div>
          </div>
        `).join("")
      }
    `}
  `;
}

function viewAlertas() {
  const all = computeProductAlerts();
  const cats = ["Todas", ...Array.from(new Set(all.map((a) => a.categoria))).sort()];
  const q = ui.alertaSearch.trim().toLowerCase();

  let list = all;
  if (ui.alertaFilter === "prioritarias") list = list.filter((a) => a.tipo === "prioritaria");
  else if (ui.alertaFilter === "recompra") list = list.filter((a) => a.tipo === "recompra");
  if (ui.alertaCat !== "Todas") list = list.filter((a) => a.categoria === ui.alertaCat);
  if (q) {
    list = list.filter((a) =>
      a.cliente.toLowerCase().includes(q) ||
      a.producto.toLowerCase().includes(q) ||
      a.codigo.toLowerCase().includes(q) ||
      a.aroma.toLowerCase().includes(q)
    );
  }

  const countPrio = all.filter((a) => a.tipo === "prioritaria").length;
  const countRec = all.filter((a) => a.tipo === "recompra").length;

  return `
    <div class="section-header">
      <h2>Alertas</h2>
      <span class="badge badge-amber">${all.length} productos</span>
    </div>

    <div class="grid-2" style="margin-bottom:10px;">
      <div class="search-box" style="margin-bottom:0;">
        ${ICO.search}
        <input type="search" placeholder="Cliente o producto..." value="${esc(ui.alertaSearch)}" oninput="ui.alertaSearch=this.value; renderAll();" />
      </div>
      <select onchange="ui.alertaCat=this.value; renderAll();">
        ${cats.map((c) => `<option value="${esc(c)}" ${c === ui.alertaCat ? "selected" : ""}>${esc(c)}</option>`).join("")}
      </select>
    </div>

    <div class="chips">
      <button class="chip ${ui.alertaFilter === "prioritarias" ? "active" : ""}" onclick="ui.alertaFilter='prioritarias'; renderAll();">Promo / Stock (${countPrio})</button>
      <button class="chip ${ui.alertaFilter === "recompra" ? "active" : ""}" onclick="ui.alertaFilter='recompra'; renderAll();">Por tiempo (${countRec})</button>
      <button class="chip ${ui.alertaFilter === "todas" ? "active" : ""}" onclick="ui.alertaFilter='todas'; renderAll();">Todas (${all.length})</button>
    </div>

    ${list.length === 0 ? `<div class="empty-card"><div class="empty-ico">${ICO.bell}</div><h3>Sin alertas en este filtro</h3><p>Cambia la categoría o selecciona "Todas" para ver el historial completo.</p></div>` :
      list.slice(0, 80).map((a) => `
        <div class="item-card">
          <div class="item-head" style="margin-bottom:6px;">
            <div class="avatar ${avatarTone(a.cliente)}">${initials(a.cliente)}</div>
            <div class="item-main">
              <div class="item-title">${esc(a.cliente)} <span class="item-meta" style="font-weight:600;">· ${esc(a.categoria)}</span></div>
              <div class="item-meta"><span class="code-tag">${esc(a.codigo)}</span>${esc(a.producto)}</div>
              <div style="margin-top:6px;"><span class="badge ${a.badge}">${esc(a.etiqueta)}</span></div>
              <div class="item-meta" style="margin-top:5px;">Último: <strong>${esc(a.ultimoCiclo)}</strong> (hace ${a.meses} meses · ${a.veces}x)${a.precioIntermedio ? ` · Hoy <strong>${fmtCOP(a.precioIntermedio)}</strong>` : ""}</div>
            </div>
          </div>
          <div class="item-footer">
            <button class="btn btn-wa btn-sm grow" onclick="sendWhatsAppAlert('${esc(a.cliente)}','${esc(a.producto)}',${a.precioIntermedio},${a.precioRevista},${a.enPromo ? 1 : 0},${a.stockUds})">${ICO.wa} Avisar por WhatsApp</button>
            <button class="btn btn-primary btn-sm" onclick="quickOrderFromAlert('${esc(a.cliente)}','${esc(a.codigo)}')">${ICO.plus} Pedir</button>
          </div>
        </div>
      `).join("")
    }
  `;
}

function sendWhatsAppAlert(cliente, producto, precioInter, precioRev, enPromo, stockUds) {
  let msg = `¡Hola ${cliente}! `;
  if (enPromo) msg += `Te cuento que *${producto}* (que te gustó antes) está en *promoción* en este ciclo de Natura.`;
  else if (stockUds > 0) msg += `Te cuento que tengo disponible en casa *${producto}* para entrega inmediata.`;
  else msg += `Paso a saludarte y preguntarte si necesitas reponer *${producto}* en este pedido de Natura.`;
  if (precioInter > 0) {
    msg += ` Te queda en *${fmtCOP(precioInter)}*`;
    if (precioRev > precioInter) msg += ` (precio revista ${fmtCOP(precioRev)})`;
    msg += `.`;
  }
  msg += ` ¡Avísame si te lo aparto!`;
  openWhatsApp(cliente, msg);
}

function sendWhatsAppDebt(nombre) {
  const bal = computeClientBalances().find((c) => clientKey(c.nombre) === clientKey(nombre));
  if (!bal || bal.saldo <= 0) return showToast("Este cliente no tiene saldo pendiente.");
  const recentOrders = state.pedidos
    .filter((p) => clientKey(p.persona) === clientKey(nombre) && p.tipo !== "Propio Alma" && p.estado !== "Cancelado" && p.ciclo === bal.ultimoCiclo);
  let msg = `¡Hola ${bal.nombre}! Te comparto el resumen de tu pedido Natura (${bal.ultimoCiclo}):\n`;
  recentOrders.forEach((p) => {
    const qty = Number(p.cantidad) || 1;
    msg += `• ${qty > 1 ? qty + "x " : ""}${p.producto}: ${fmtCOP((Number(p.precioIntermedio) || 0) * qty)}\n`;
  });
  msg += `\nSaldo pendiente: *${fmtCOP(bal.saldo)}*`;
  if (state.config.datosPago) msg += `\n\nDatos de pago: ${state.config.datosPago}`;
  msg += `\n¡Muchas gracias!`;
  openWhatsApp(bal.nombre, msg);
}

function sendWhatsAppReceipt(paymentId) {
  const pg = state.pagos.find((x) => x.id === paymentId);
  if (!pg) return;
  const bal = computeClientBalances().find((c) => clientKey(c.nombre) === clientKey(pg.persona));
  let msg = `¡Hola ${pg.persona}! Confirmo que recibí tu pago de *${fmtCOP(pg.monto)}* por ${pg.medio || "Efectivo"} (${pg.fecha}).`;
  if (bal) {
    if (bal.saldo > 0) msg += ` Tu saldo pendiente queda en *${fmtCOP(bal.saldo)}*.`;
    else if (bal.saldoFavor > 0) msg += ` Quedas con un saldo a favor de *${fmtCOP(bal.saldoFavor)}*.`;
    else msg += ` ¡Quedas 100% al día!`;
  }
  msg += ` ¡Muchas gracias!`;
  openWhatsApp(pg.persona, msg);
}

function quickOrderFromAlert(cliente, codigo) {
  openOrderModal(null, { persona: cliente, codigo, ciclo: state.config.cicloActivo });
}

function openOrderModal(editId = null, prefill = null) {
  const existing = editId ? state.pedidos.find((p) => p.id === editId) : null;
  const p = existing || {
    ciclo: (prefill && prefill.ciclo) || ui.cycleView || state.config.cicloActivo,
    persona: (prefill && prefill.persona) || "",
    tipo: "Cliente",
    codigo: (prefill && prefill.codigo) || "",
    producto: "", categoria: "Otros", aroma: "",
    cantidad: 1, puntosUnit: 0, precioMayor: 0, precioIntermedio: 0, precioRevista: 0,
    estado: "En preparación", notas: "",
  };
  if (!existing && p.codigo) {
    const c = getCatalogByCode(p.codigo);
    if (c) {
      p.producto = c.nombre; p.categoria = c.categoria; p.aroma = c.aroma; p.puntosUnit = c.puntos;
      p.precioRevista = c.precioRevista;
      p.precioMayor = c.precioMayor || calcMayorFromRevista(c.precioRevista);
      p.precioIntermedio = c.precioIntermedio || calcIntermedio(p.precioMayor, c.precioRevista);
    }
  }

  const cycOptions = state.ciclos.map((c) => `<option value="${esc(c.nombre)}" ${c.nombre === p.ciclo ? "selected" : ""}>${esc(c.nombre)}</option>`).join("");
  const clientsList = getUniqueClients().map((n) => `<option value="${esc(n)}"></option>`).join("");

  openModal(existing ? "Editar Pedido" : "Nuevo Pedido", `
    <div class="grid-2">
      <div class="field"><label>Ciclo</label><select id="fPedCiclo">${cycOptions}</select></div>
      <div class="field"><label>Tipo</label>
        <select id="fPedTipo" onchange="onOrderTipoChange()">
          <option value="Cliente" ${p.tipo !== "Propio Alma" ? "selected" : ""}>Cliente</option>
          <option value="Propio Alma" ${p.tipo === "Propio Alma" ? "selected" : ""}>Propio ${esc(state.config.propietaria)}</option>
        </select>
      </div>
    </div>

    <div class="field">
      <label>Persona que hace el pedido</label>
      <div class="row">
        <input id="fPedPersona" list="dlClients" placeholder="Ej: María, Laura, Carolina..." value="${esc(p.persona)}" />
        <button type="button" class="btn btn-soft btn-sm" onclick="document.getElementById('fPedPersona').value='${esc(state.config.propietaria)}';document.getElementById('fPedTipo').value='Propio Alma';updateOrderPreview();">Alma</button>
      </div>
      <datalist id="dlClients">${clientsList}</datalist>
    </div>

    <div class="field ac-wrap">
      <label>Buscar en catálogo (código o nombre)</label>
      <input id="fPedSearch" type="search" placeholder="Escribe código (ej. 181138) o nombre..." value="${esc(p.codigo ? p.codigo + ' — ' + p.producto : '')}" oninput="onOrderProdSearch(this.value)" autocomplete="off" />
      <div id="fPedAcList" class="ac-list" style="display:none;"></div>
    </div>

    <div class="grid-2">
      <div class="field"><label>Código</label><input id="fPedCodigo" value="${esc(p.codigo)}" placeholder="Código Natura" /></div>
      <div class="field"><label>Puntos (unit.)</label><input id="fPedPuntos" type="number" min="0" value="${p.puntosUnit}" oninput="updateOrderPreview()" /></div>
    </div>

    <div class="field">
      <label>Nombre del producto</label>
      <input id="fPedProducto" value="${esc(p.producto)}" placeholder="Nombre completo" />
      <input type="hidden" id="fPedCat" value="${esc(p.categoria)}" />
      <input type="hidden" id="fPedAroma" value="${esc(p.aroma)}" />
    </div>

    <div class="grid-2">
      <div class="field">
        <label>Cantidad</label>
        <div class="qty-stepper">
          <button type="button" onclick="stepInput('fPedQty', -1); updateOrderPreview();">−</button>
          <input id="fPedQty" type="number" min="1" value="${p.cantidad}" oninput="updateOrderPreview()" />
          <button type="button" onclick="stepInput('fPedQty', 1); updateOrderPreview();">+</button>
        </div>
      </div>
      <div class="field">
        <label>Estado</label>
        <select id="fPedEstado">
          ${["En preparación", "Pedido enviado", "Recibido", "Entregado", "Cancelado"].map((s) => `<option ${s === p.estado ? "selected" : ""}>${s}</option>`).join("")}
        </select>
      </div>
    </div>

    <div class="info-box">
      <strong>Mi costo</strong> (precio más bajo que cobra Natura) → <strong>Intermedio</strong> (cobro al cliente) → <strong>Revista</strong> (precio público).
    </div>

    <div class="grid-3">
      <div class="field"><label style="color:var(--sage);">Mi costo (bajo)</label><input id="fPedMayor" type="number" min="0" step="100" value="${p.precioMayor}" oninput="onOrderMayorOrRevChange()" /></div>
      <div class="field"><label style="color:var(--terracotta);">Intermedio</label><input id="fPedInter" type="number" min="0" step="500" value="${p.precioIntermedio}" oninput="updateOrderPreview()" /></div>
      <div class="field"><label>Revista</label><input id="fPedRev" type="number" min="0" step="100" value="${p.precioRevista}" oninput="onOrderMayorOrRevChange()" /></div>
    </div>

    <div id="fPedPreview" class="card" style="background:var(--surface-soft);padding:10px 12px;margin-bottom:12px;"></div>

    <div class="field"><label>Notas (opcional)</label><input id="fPedNotas" value="${esc(p.notas)}" placeholder="Aroma, tono, promo..." /></div>

    <div class="row">
      ${existing ? `<button class="btn btn-danger" onclick="deleteOrder('${esc(existing.id)}', true)">Eliminar</button>` : ""}
      <button class="btn btn-primary grow" onclick="saveOrder('${existing ? esc(existing.id) : ""}')">Guardar pedido</button>
    </div>
  `);
  updateOrderPreview();
}

function stepInput(id, delta) {
  const el = document.getElementById(id);
  el.value = Math.max(1, (parseInt(el.value, 10) || 1) + delta);
}

function onOrderTipoChange() {
  if (document.getElementById("fPedTipo").value === "Propio Alma") {
    document.getElementById("fPedPersona").value = state.config.propietaria;
  }
  updateOrderPreview();
}

function onOrderProdSearch(val) {
  const box = document.getElementById("fPedAcList");
  const q = val.trim().toLowerCase();
  if (q.length < 2) { box.style.display = "none"; return; }
  const hits = state.catalogo.filter((c) =>
    c.codigo.toLowerCase().includes(q) || c.nombre.toLowerCase().includes(q) || (c.aroma || "").toLowerCase().includes(q)
  ).slice(0, 12);
  if (!hits.length) { box.style.display = "none"; return; }
  box.innerHTML = hits.map((c) => `
    <div class="ac-item" onclick="selectCatalogForOrder('${esc(c.codigo)}')">
      <div class="ac-name">${esc(c.codigo)} · ${esc(c.nombre)} ${c.enPromo && c.vigente ? '<span class="badge badge-green">Promo</span>' : ""}</div>
      <div class="ac-sub">${c.puntos} pts · Costo ${fmtCOP(c.precioMayor)} → Interm. ${fmtCOP(c.precioIntermedio)} → Rev. ${fmtCOP(c.precioRevista)}</div>
    </div>
  `).join("");
  box.style.display = "block";
}

function selectCatalogForOrder(code) {
  const c = getCatalogByCode(code);
  if (!c) return;
  document.getElementById("fPedAcList").style.display = "none";
  document.getElementById("fPedSearch").value = `${c.codigo} — ${c.nombre}`;
  document.getElementById("fPedCodigo").value = c.codigo;
  document.getElementById("fPedProducto").value = c.nombre;
  document.getElementById("fPedCat").value = c.categoria || "Otros";
  document.getElementById("fPedAroma").value = c.aroma || "";
  document.getElementById("fPedPuntos").value = c.puntos || 0;
  const rev = c.precioRevista || 0;
  const may = c.precioMayor || calcMayorFromRevista(rev);
  const inter = c.precioIntermedio || calcIntermedio(may, rev);
  document.getElementById("fPedMayor").value = may;
  document.getElementById("fPedInter").value = inter;
  document.getElementById("fPedRev").value = rev;
  updateOrderPreview();
}

function onOrderMayorOrRevChange() {
  const may = Number(document.getElementById("fPedMayor").value) || 0;
  const rev = Number(document.getElementById("fPedRev").value) || 0;
  if (rev > 0) document.getElementById("fPedInter").value = calcIntermedio(may, rev);
  updateOrderPreview();
}

function updateOrderPreview() {
  const qty = Number(document.getElementById("fPedQty")?.value) || 1;
  const pts = (Number(document.getElementById("fPedPuntos")?.value) || 0) * qty;
  const may = (Number(document.getElementById("fPedMayor")?.value) || 0) * qty;
  const inter = (Number(document.getElementById("fPedInter")?.value) || 0) * qty;
  const tipo = document.getElementById("fPedTipo")?.value || "Cliente";
  const el = document.getElementById("fPedPreview");
  if (!el) return;
  if (tipo === "Propio Alma") {
    el.innerHTML = `<strong>Compra propia (${esc(state.config.propietaria)}):</strong> Mi costo <strong>${fmtCOP(may)}</strong> · Suma <strong>+${pts} pts</strong>.`;
  } else {
    const gan = inter - may;
    el.innerHTML = `<strong>Total cliente:</strong> ${fmtCOP(inter)} · <strong>Mi costo:</strong> ${fmtCOP(may)} · <strong style="color:${gan >= 0 ? "var(--sage)" : "var(--rose)"};">Margen: ${fmtCOP(gan)}</strong> · <strong>+${pts} pts</strong>`;
  }
}

async function saveOrder(editId) {
  const ciclo = document.getElementById("fPedCiclo").value;
  const tipo = document.getElementById("fPedTipo").value;
  const rawPersona = document.getElementById("fPedPersona").value.trim() || (tipo === "Propio Alma" ? state.config.propietaria : "");
  const persona = tipo === "Propio Alma" ? normalizeClientName(rawPersona) : resolveCanonicalClientName(rawPersona);
  const codigo = document.getElementById("fPedCodigo").value.trim();
  const producto = document.getElementById("fPedProducto").value.trim();
  if (!persona) return showToast("Escribe el nombre de la persona.");
  if (!producto && !codigo) return showToast("Selecciona o escribe un producto.");

  const rec = {
    id: editId || genId("PED"),
    ciclo, fecha: getCycleDate(ciclo), persona, tipo,
    codigo: codigo || "SIN-COD",
    producto: producto || `Producto ${codigo}`,
    categoria: document.getElementById("fPedCat").value || "Otros",
    aroma: document.getElementById("fPedAroma").value || "",
    cantidad: Math.max(1, parseInt(document.getElementById("fPedQty").value, 10) || 1),
    puntosUnit: Math.max(0, parseInt(document.getElementById("fPedPuntos").value, 10) || 0),
    precioMayor: Math.max(0, parseInt(document.getElementById("fPedMayor").value, 10) || 0),
    precioIntermedio: Math.max(0, parseInt(document.getElementById("fPedInter").value, 10) || 0),
    precioRevista: Math.max(0, parseInt(document.getElementById("fPedRev").value, 10) || 0),
    estado: document.getElementById("fPedEstado").value,
    notas: document.getElementById("fPedNotas").value.trim(),
    updatedAt: new Date().toISOString(),
  };

  if (editId) {
    const idx = state.pedidos.findIndex((x) => x.id === editId);
    if (idx >= 0) state.pedidos[idx] = rec;
  } else {
    state.pedidos.push(rec);
  }
  ui.cycleView = ciclo;
  closeModal();
  await commitChange(editId ? "Pedido actualizado" : "Pedido guardado");
}

async function cycleOrderStatus(id) {
  const p = state.pedidos.find((x) => x.id === id);
  if (!p) return;
  const seq = ["En preparación", "Pedido enviado", "Recibido", "Entregado"];
  p.estado = seq[(seq.indexOf(p.estado) + 1) % seq.length];
  p.updatedAt = new Date().toISOString();
  await commitChange(`Estado: ${p.estado}`);
}

function moveOrderToStock(id) {
  const p = state.pedidos.find((x) => x.id === id);
  if (!p) return;
  const cat = getCatalogByCode(p.codigo);
  openStockModal(null, {
    codigo: p.codigo === "SIN-COD" ? "" : p.codigo,
    producto: p.producto,
    linea: (cat && cat.linea) || "Natura",
    categoria: p.categoria || "Otros",
    aroma: p.aroma || "",
    cantidad: Number(p.cantidad) || 1,
    precioMayor: Number(p.precioMayor) || 0,
    precioIntermedio: Number(p.precioIntermedio) || 0,
    precioRevista: Number(p.precioRevista) || 0,
    notas: `Desde pedido ${p.ciclo}`,
  });
}

async function deleteOrder(id, fromModal = false) {
  if (!confirm("¿Eliminar este pedido?")) return;
  recordDeletion(id);
  state.pedidos = state.pedidos.filter((x) => x.id !== id);
  if (fromModal) closeModal();
  await commitChange("Pedido eliminado");
}

function openPaymentModal(persona = "", montoSug = "", ciclo = "") {
  const clientsList = getUniqueClients().map((n) => `<option value="${esc(n)}"></option>`).join("");
  const cyc = ciclo || state.config.cicloActivo;
  const cycOptions = state.ciclos.map((c) => `<option value="${esc(c.nombre)}" ${c.nombre === cyc ? "selected" : ""}>${esc(c.nombre)}</option>`).join("");

  openModal("Registrar Pago / Abono", `
    <div class="field">
      <label>Cliente</label>
      <input id="fPagPersona" list="dlPagClients" value="${esc(persona)}" placeholder="Nombre del cliente" />
      <datalist id="dlPagClients">${clientsList}</datalist>
    </div>
    <div class="grid-2">
      <div class="field"><label>Monto pagado (COP)</label><input id="fPagMonto" type="number" min="0" step="500" value="${montoSug}" placeholder="Ej: 115000" /></div>
      <div class="field"><label>Fecha pago</label><input id="fPagFecha" type="date" value="${todayISO()}" /></div>
    </div>
    <div class="grid-2">
      <div class="field"><label>Ciclo</label><select id="fPagCiclo">${cycOptions}</select></div>
      <div class="field"><label>Medio de pago</label>
        <select id="fPagMedio"><option>Nequi</option><option>Efectivo</option><option>Daviplata</option><option>Transferencia</option><option>Otro</option></select>
      </div>
    </div>
    <div class="field"><label>Notas</label><input id="fPagNotas" placeholder="Abono parcial, pago completo..." /></div>
    <button class="btn btn-green btn-block" onclick="savePayment()">Guardar pago</button>
  `);
}

function openEditPaymentModal(id) {
  const pg = state.pagos.find((x) => x.id === id);
  if (!pg) return;
  const cycOptions = state.ciclos.map((c) => `<option value="${esc(c.nombre)}" ${c.nombre === pg.ciclo ? "selected" : ""}>${esc(c.nombre)}</option>`).join("");
  openModal("Editar Pago", `
    <div class="field"><label>Cliente</label><input id="fPagPersona" value="${esc(pg.persona)}" /></div>
    <div class="grid-2">
      <div class="field"><label>Monto (COP)</label><input id="fPagMonto" type="number" value="${pg.monto}" /></div>
      <div class="field"><label>Fecha</label><input id="fPagFecha" type="date" value="${esc(pg.fecha)}" /></div>
    </div>
    <div class="grid-2">
      <div class="field"><label>Ciclo</label><select id="fPagCiclo">${cycOptions}</select></div>
      <div class="field"><label>Medio</label>
        <select id="fPagMedio">${["Efectivo", "Nequi", "Daviplata", "Transferencia", "Efectivo/Transf", "Otro"].map((m) => `<option ${m === pg.medio ? "selected" : ""}>${m}</option>`).join("")}</select>
      </div>
    </div>
    <div class="field"><label>Notas</label><input id="fPagNotas" value="${esc(pg.notas || "")}" /></div>
    <div class="row">
      <button class="btn btn-danger" onclick="deletePayment('${esc(pg.id)}', true)">Eliminar</button>
      <button class="btn btn-green grow" onclick="savePayment('${esc(pg.id)}')">Actualizar pago</button>
    </div>
  `);
}

async function savePayment(editId = "") {
  const persona = resolveCanonicalClientName(document.getElementById("fPagPersona").value);
  const monto = parseInt(document.getElementById("fPagMonto").value, 10) || 0;
  if (!persona || monto <= 0) return showToast("Indica cliente y monto mayor a 0.");
  const rec = {
    id: editId || genId("PAG"),
    fecha: document.getElementById("fPagFecha").value || todayISO(),
    ciclo: document.getElementById("fPagCiclo").value,
    persona, monto,
    medio: document.getElementById("fPagMedio").value,
    notas: document.getElementById("fPagNotas").value.trim(),
    updatedAt: new Date().toISOString(),
  };
  if (editId) {
    const idx = state.pagos.findIndex((x) => x.id === editId);
    if (idx >= 0) state.pagos[idx] = rec;
  } else {
    state.pagos.push(rec);
  }
  closeModal();
  await commitChange(editId ? "Pago actualizado" : `Pago de ${fmtCOP(monto)} registrado`);
}

async function deletePayment(id, fromModal = false) {
  if (!confirm("¿Eliminar este pago?")) return;
  recordDeletion(id);
  state.pagos = state.pagos.filter((x) => x.id !== id);
  if (fromModal) closeModal();
  await commitChange("Pago eliminado");
}

function openClientDetail(nombre) {
  const key = clientKey(nombre);
  const bal = computeClientBalances().find((c) => clientKey(c.nombre) === key);
  const profile = getClientProfile(nombre) || { nombre, telefono: "", notas: "" };
  const peds = state.pedidos.filter((p) => clientKey(p.persona) === key && p.estado !== "Cancelado").slice().reverse();
  const pags = state.pagos.filter((p) => clientKey(p.persona) === key).slice().reverse();

  openModal(bal?.nombre || nombre, `
    <div class="card" style="background:var(--surface-soft);">
      <div class="fin-line"><span>Total histórico cobrado</span><strong>${fmtCOP(bal?.totalCobrado || 0)}</strong></div>
      <div class="fin-line"><span>Total pagado</span><strong style="color:var(--sage);">${fmtCOP(bal?.totalPagado || 0)}</strong></div>
      ${(bal?.saldoFavor || 0) > 0
        ? `<div class="fin-line"><span>Saldo a favor</span><strong style="color:var(--plum);">${fmtCOP(bal.saldoFavor)}</strong></div>`
        : `<div class="fin-line"><span>Saldo pendiente</span><strong style="color:${(bal?.saldo || 0) > 0 ? "var(--rose)" : "var(--sage)"};">${fmtCOP(bal?.saldo || 0)}</strong></div>`}
    </div>

    <div class="row" style="margin-bottom:14px;">
      ${(bal?.saldo || 0) > 0 ? `<button class="btn btn-wa grow" onclick="sendWhatsAppDebt('${esc(bal.nombre)}')">${ICO.wa} Cobrar</button>` : ""}
      ${(bal?.saldo || 0) > 0 ? `<button class="btn btn-green grow" onclick="openPaymentModal('${esc(bal.nombre)}', ${bal.saldo}, '${esc(state.config.cicloActivo)}')">${ICO.plus} Pagar</button>` : ""}
      <button class="btn btn-soft" onclick="renameClient('${esc(bal?.nombre || nombre)}')">${ICO.edit} Renombrar</button>
    </div>

    <div class="card" style="margin-bottom:14px;">
      <div class="card-title">Contacto WhatsApp</div>
      <div class="row">
        <input id="fCliTel" type="tel" placeholder="Ej: 3001234567" value="${esc(profile.telefono || "")}" class="grow" />
        <button class="btn btn-primary btn-sm" onclick="saveClientPhone('${esc(bal?.nombre || nombre)}')">Guardar</button>
      </div>
    </div>

    <div class="card-title">Pedidos (${peds.length})</div>
    ${peds.slice(0, 30).map((p) => `
      <div class="fin-line" style="cursor:pointer;" onclick="openOrderModal('${esc(p.id)}')">
        <div><strong>${esc(p.ciclo)}</strong> · ${esc(p.producto)}<div class="item-meta">Cant: ${p.cantidad} · ${fmtCOP(p.precioIntermedio)} c/u</div></div>
        <strong>${fmtCOP(p.precioIntermedio * p.cantidad)}</strong>
      </div>
    `).join("")}

    <div class="card-title" style="margin-top:16px;">Pagos (${pags.length})</div>
    ${pags.length === 0 ? `<div class="item-meta">Sin pagos registrados aún.</div>` : pags.slice(0, 20).map((pg) => `
      <div class="fin-line" style="cursor:pointer;" onclick="openEditPaymentModal('${esc(pg.id)}')">
        <div><strong>${esc(pg.ciclo)}</strong> · ${esc(pg.fecha)} (${esc(pg.medio)})</div>
        <strong style="color:var(--sage);">${fmtCOP(pg.monto)}</strong>
      </div>
    `).join("")}
  `);
}

async function saveClientPhone(nombre) {
  const tel = document.getElementById("fCliTel").value.trim();
  const key = clientKey(nombre);
  if (!Array.isArray(state.clientes)) state.clientes = [];
  const idx = state.clientes.findIndex((c) => clientKey(c.nombre) === key);
  const rec = {
    id: idx >= 0 ? state.clientes[idx].id : genId("CLI"),
    nombre: normalizeClientName(nombre),
    telefono: tel,
    notas: idx >= 0 ? (state.clientes[idx].notas || "") : "",
    updatedAt: new Date().toISOString(),
  };
  if (idx >= 0) state.clientes[idx] = rec;
  else state.clientes.push(rec);
  await commitChange("Teléfono guardado");
}

async function renameClient(oldName) {
  const newName = prompt("Nuevo nombre para este cliente:", oldName);
  if (!newName || !newName.trim() || normalizeClientName(newName) === oldName) return;
  const clean = normalizeClientName(newName);
  const oldKey = clientKey(oldName);
  state.pedidos.forEach((p) => { if (clientKey(p.persona) === oldKey) { p.persona = clean; p.updatedAt = new Date().toISOString(); } });
  state.pagos.forEach((p) => { if (clientKey(p.persona) === oldKey) { p.persona = clean; p.updatedAt = new Date().toISOString(); } });
  (state.clientes || []).forEach((c) => { if (clientKey(c.nombre) === oldKey) { c.nombre = clean; c.updatedAt = new Date().toISOString(); } });
  closeModal();
  await commitChange(`Renombrado: ${oldName} → ${clean}`);
}

function openStockModal(editId = null, prefill = null) {
  const s = editId ? state.stock.find((x) => x.id === editId) : Object.assign({
    codigo: "", producto: "", linea: "Tododia", categoria: "Crema Corporal", aroma: "",
    cantidad: 1, precioMayor: 0, precioIntermedio: 0, precioRevista: 0, fechaVencimiento: "", notas: ""
  }, prefill || {});
  openModal(editId ? "Editar Stock" : "Agregar al Stock", `
    <div class="field ac-wrap">
      <label>Buscar en catálogo (autocompletar)</label>
      <input id="fStkSearch" type="search" placeholder="Código o nombre..." oninput="onStockSearch(this.value)" autocomplete="off" />
      <div id="fStkAcList" class="ac-list" style="display:none;"></div>
    </div>
    <div class="grid-2">
      <div class="field"><label>Código</label><input id="fStkCod" value="${esc(s.codigo || "")}" /></div>
      <div class="field"><label>Cantidad disponible</label><input id="fStkQty" type="number" min="0" value="${s.cantidad}" /></div>
    </div>
    <div class="field"><label>Nombre del producto</label><input id="fStkProd" value="${esc(s.producto)}" /></div>
    <div class="grid-2">
      <div class="field"><label>Línea</label><input id="fStkLinea" value="${esc(s.linea || "Natura")}" /></div>
      <div class="field"><label>Categoría</label>
        <select id="fStkCat">${["Crema Corporal", "Crema Manos / Pies", "Jabón", "Cabello", "Rostro / Solar", "Perfumería", "Maquillaje", "Desodorante", "Kit / Rutina / Regalo", "Bebé / Hogar / Accesorios", "Otros"].map((c) => `<option ${c === s.categoria ? "selected" : ""}>${c}</option>`).join("")}</select>
      </div>
    </div>
    <div class="grid-2">
      <div class="field"><label>Aroma (opcional)</label><input id="fStkAroma" value="${esc(s.aroma || "")}" /></div>
      <div class="field"><label>Fecha de vencimiento</label><input id="fStkVenc" type="date" value="${esc(s.fechaVencimiento || "")}" /></div>
    </div>
    <div class="grid-3">
      <div class="field"><label style="color:var(--sage);">Mi costo (bajo)</label><input id="fStkMay" type="number" min="0" value="${s.precioMayor || 0}" oninput="onStkPriceChange()" /></div>
      <div class="field"><label style="color:var(--terracotta);">Intermedio</label><input id="fStkInt" type="number" min="0" value="${s.precioIntermedio || 0}" /></div>
      <div class="field"><label>Revista</label><input id="fStkRev" type="number" min="0" value="${s.precioRevista || 0}" oninput="onStkPriceChange()" /></div>
    </div>
    <div class="field"><label>Notas / Lote</label><input id="fStkNotas" value="${esc(s.notas || "")}" /></div>
    <div class="row">
      ${editId ? `<button class="btn btn-danger" onclick="deleteStock('${esc(editId)}', true)">Eliminar</button>` : ""}
      <button class="btn btn-primary grow" onclick="saveStock('${editId ? esc(editId) : ""}')">Guardar en stock</button>
    </div>
  `);
}

function onStockSearch(val) {
  const box = document.getElementById("fStkAcList");
  const q = val.trim().toLowerCase();
  if (q.length < 2) { box.style.display = "none"; return; }
  const hits = state.catalogo.filter((c) => c.codigo.toLowerCase().includes(q) || c.nombre.toLowerCase().includes(q)).slice(0, 10);
  if (!hits.length) { box.style.display = "none"; return; }
  box.innerHTML = hits.map((c) => `
    <div class="ac-item" onclick="selectCatalogForStock('${esc(c.codigo)}')">
      <div class="ac-name">${esc(c.codigo)} · ${esc(c.nombre)}</div>
      <div class="ac-sub">Costo ${fmtCOP(c.precioMayor)} → Interm. ${fmtCOP(c.precioIntermedio)} → Rev. ${fmtCOP(c.precioRevista)}</div>
    </div>
  `).join("");
  box.style.display = "block";
}

function selectCatalogForStock(code) {
  const c = getCatalogByCode(code);
  if (!c) return;
  document.getElementById("fStkAcList").style.display = "none";
  document.getElementById("fStkCod").value = c.codigo;
  document.getElementById("fStkProd").value = c.nombre;
  document.getElementById("fStkLinea").value = c.linea || "Natura";
  document.getElementById("fStkCat").value = c.categoria || "Otros";
  document.getElementById("fStkAroma").value = c.aroma || "";
  document.getElementById("fStkMay").value = c.precioMayor || 0;
  document.getElementById("fStkInt").value = c.precioIntermedio || 0;
  document.getElementById("fStkRev").value = c.precioRevista || 0;
}

function onStkPriceChange() {
  const may = Number(document.getElementById("fStkMay").value) || 0;
  const rev = Number(document.getElementById("fStkRev").value) || 0;
  if (rev > 0) document.getElementById("fStkInt").value = calcIntermedio(may, rev);
}

async function saveStock(editId) {
  const producto = document.getElementById("fStkProd").value.trim();
  if (!producto) return showToast("Escribe el nombre del producto.");
  const rec = {
    id: editId || genId("STK"),
    codigo: document.getElementById("fStkCod").value.trim(),
    producto,
    linea: document.getElementById("fStkLinea").value.trim() || "Natura",
    categoria: document.getElementById("fStkCat").value,
    aroma: document.getElementById("fStkAroma").value.trim(),
    cantidad: Math.max(0, parseInt(document.getElementById("fStkQty").value, 10) || 0),
    precioMayor: Math.max(0, parseInt(document.getElementById("fStkMay").value, 10) || 0),
    precioIntermedio: Math.max(0, parseInt(document.getElementById("fStkInt").value, 10) || 0),
    precioRevista: Math.max(0, parseInt(document.getElementById("fStkRev").value, 10) || 0),
    fechaVencimiento: document.getElementById("fStkVenc").value || "",
    notas: document.getElementById("fStkNotas").value.trim(),
    updatedAt: new Date().toISOString(),
  };
  if (editId) {
    const idx = state.stock.findIndex((x) => x.id === editId);
    if (idx >= 0) state.stock[idx] = rec;
  } else {
    state.stock.unshift(rec);
  }
  closeModal();
  await commitChange(editId ? "Stock actualizado" : "Producto agregado al stock");
}

async function deleteStock(id, fromModal = false) {
  if (!confirm("¿Eliminar este producto del stock?")) return;
  recordDeletion(id);
  state.stock = state.stock.filter((x) => x.id !== id);
  if (fromModal) closeModal();
  await commitChange("Eliminado del stock");
}

function openSellStockModal(stockId) {
  const s = state.stock.find((x) => x.id === stockId);
  if (!s) return;
  const clientsList = getUniqueClients().map((n) => `<option value="${esc(n)}"></option>`).join("");
  openModal("Vender desde Stock", `
    <div class="card" style="background:var(--surface-soft);">
      <strong>${esc(s.producto)}</strong>
      <div class="item-meta">Disponible: <strong>${s.cantidad} ud(s)</strong></div>
    </div>
    <div class="field">
      <label>¿A quién se lo vendes?</label>
      <input id="fSellClient" list="dlSellCli" placeholder="Nombre del cliente" />
      <datalist id="dlSellCli">${clientsList}</datalist>
    </div>
    <div class="grid-2">
      <div class="field"><label>Cantidad</label><input id="fSellQty" type="number" min="1" max="${s.cantidad}" value="1" /></div>
      <div class="field"><label>Precio venta unitario</label><input id="fSellPrice" type="number" min="0" step="500" value="${s.precioIntermedio || s.precioRevista || 0}" /></div>
    </div>
    <div class="field">
      <label>¿Ya pagó?</label>
      <select id="fSellPaid">
        <option value="no">No — dejar saldo pendiente</option>
        <option value="si">Sí — registrar pago de una vez</option>
      </select>
    </div>
    <button class="btn btn-green btn-block" onclick="confirmSellStock('${esc(s.id)}')">Confirmar venta y descontar stock</button>
  `);
}

async function confirmSellStock(stockId) {
  const s = state.stock.find((x) => x.id === stockId);
  if (!s) return;
  const cliente = resolveCanonicalClientName(document.getElementById("fSellClient").value);
  const qty = Math.max(1, parseInt(document.getElementById("fSellQty").value, 10) || 1);
  const price = Math.max(0, parseInt(document.getElementById("fSellPrice").value, 10) || 0);
  const paid = document.getElementById("fSellPaid").value === "si";
  if (!cliente) return showToast("Indica el nombre del cliente.");
  if (qty > s.cantidad) return showToast("No hay suficientes unidades.");

  s.cantidad -= qty;
  s.updatedAt = new Date().toISOString();
  const cyc = state.config.cicloActivo;
  state.pedidos.push({
    id: genId("PED"),
    ciclo: cyc, fecha: todayISO(), persona: cliente, tipo: "Cliente",
    codigo: s.codigo || "STOCK", producto: s.producto,
    categoria: s.categoria || "Otros", aroma: s.aroma || "",
    cantidad: qty, puntosUnit: 0,
    precioMayor: s.precioMayor || 0, precioIntermedio: price, precioRevista: s.precioRevista || price,
    estado: "Entregado", notas: "Vendido desde Stock en casa",
    updatedAt: new Date().toISOString(),
  });
  if (paid && price > 0) {
    state.pagos.push({
      id: genId("PAG"),
      fecha: todayISO(), ciclo: cyc, persona: cliente, monto: price * qty,
      medio: "Efectivo", notas: `Venta desde stock (${s.producto})`,
      updatedAt: new Date().toISOString(),
    });
  }
  closeModal();
  await commitChange(`Venta registrada y stock descontado (-${qty})`);
}

function openSettings(subTab = "drive") {
  ui.settingsTab = subTab;
  renderSettingsModal();
}

function renderSettingsModal() {
  const t = ui.settingsTab;
  let body = `
    <div class="tab-pills">
      <button class="tab-pill ${t === "drive" ? "active" : ""}" onclick="ui.settingsTab='drive';renderSettingsModal();">Drive</button>
      <button class="tab-pill ${t === "catalogo" ? "active" : ""}" onclick="ui.settingsTab='catalogo';renderSettingsModal();">Catálogo</button>
      <button class="tab-pill ${t === "ciclos" ? "active" : ""}" onclick="ui.settingsTab='ciclos';renderSettingsModal();">Ciclos</button>
      <button class="tab-pill ${t === "reglas" ? "active" : ""}" onclick="ui.settingsTab='reglas';renderSettingsModal();">Reglas</button>
    </div>
  `;

  if (t === "drive") {
    const cfg = getSyncCfg();
    const statusBadge = !serverStatus.available
      ? `<span class="badge badge-muted">Modo local (sin Vercel)</span>`
      : !serverStatus.configured || !serverStatus.driveReady
        ? `<span class="badge badge-amber">Faltan variables en Vercel</span>`
        : serverStatus.authenticated
          ? `<span class="badge badge-green">Conectado seguro</span>`
          : `<span class="badge badge-red">Sesión bloqueada</span>`;

    body += `
      <div class="card" style="margin-bottom:12px;">
        <div class="card-title">
          <span>Google Drive API (Vercel)</span>
          ${statusBadge}
        </div>
        <div class="item-meta" style="margin-bottom:10px;">
          Tus credenciales y el ID del Excel viven <strong>solo en variables Secret de Vercel</strong> (nada hardcodeado en el código ni en el navegador).
        </div>
        ${cfg.spreadsheetTitle ? `<div class="fin-line"><span>Hoja conectada</span><strong>${esc(cfg.spreadsheetTitle)}</strong></div>` : ""}
        ${cfg.lastSync ? `<div class="fin-line"><span>Última sincronización</span><strong>${new Date(cfg.lastSync).toLocaleString("es-CO")}</strong></div>` : ""}
      </div>

      <div class="field">
        <label>Sincronización automática con Google Drive</label>
        <select id="fDriveAuto" onchange="saveDriveConfig()">
          <option value="1" ${cfg.autoSync ? "selected" : ""}>Activada (guarda cada cambio automáticamente)</option>
          <option value="0" ${!cfg.autoSync ? "selected" : ""}>Manual</option>
        </select>
      </div>

      <div class="grid-2" style="margin-bottom:10px;">
        <button class="btn btn-green" onclick="pushToDrive(false)">${ICO.upload} Subir a Drive</button>
        <button class="btn btn-soft" onclick="pullFromDrive(false)">${ICO.download} Bajar de Drive</button>
      </div>

      ${serverStatus.available && serverStatus.configured ? `
        <button class="btn btn-danger btn-block" style="margin-bottom:14px;" onclick="${serverStatus.authenticated ? "logoutSession()" : "closeModal();showAuthOverlay();"}">
          ${serverStatus.authenticated ? "Cerrar sesión (bloquear dispositivo)" : "Iniciar sesión"}
        </button>
      ` : ""}

      <div class="card">
        <div class="card-title">Exportar y Respaldos</div>
        <div class="grid-2" style="margin-bottom:8px;">
          <button class="btn btn-soft btn-sm" onclick="exportToExcel()">${ICO.download} Excel (.xls)</button>
          <button class="btn btn-soft btn-sm" onclick="exportJSON()">${ICO.download} Respaldo JSON</button>
        </div>
        <label class="btn btn-soft btn-sm btn-block" style="cursor:pointer;">
          ${ICO.upload} Restaurar respaldo JSON
          <input type="file" accept=".json" style="display:none;" onchange="importJSON(this)" />
        </label>
      </div>
    `;
  } else if (t === "catalogo") {
    const q = ui.catSearch.trim().toLowerCase();
    const list = q
      ? state.catalogo.filter((c) => c.codigo.toLowerCase().includes(q) || c.nombre.toLowerCase().includes(q) || (c.aroma || "").toLowerCase().includes(q))
      : state.catalogo.slice(0, 40);
    body += `
      <div class="row" style="margin-bottom:10px;">
        <div class="search-box grow" style="margin-bottom:0;">
          ${ICO.search}
          <input type="search" placeholder="Buscar en ${state.catalogo.length} productos..." value="${esc(ui.catSearch)}" oninput="ui.catSearch=this.value;renderSettingsModal();" />
        </div>
        <button class="btn btn-primary btn-sm" onclick="openCatalogItemModal()">${ICO.plus} Nuevo</button>
      </div>
      ${list.slice(0, 50).map((c) => `
        <div class="item-card" style="padding:10px 12px;">
          <div class="row" style="justify-content:space-between;align-items:flex-start;">
            <div class="grow">
              <div class="item-title" style="font-size:13.5px;"><span class="code-tag">${esc(c.codigo)}</span>${esc(c.nombre)}</div>
              <div class="item-meta">${c.puntos} pts · Costo ${fmtCOP(c.precioMayor)} → Interm. ${fmtCOP(c.precioIntermedio)} → Rev. ${fmtCOP(c.precioRevista)}</div>
            </div>
            <button class="btn btn-soft btn-sm" onclick="openCatalogItemModal('${esc(c.codigo)}')">${ICO.edit}</button>
          </div>
        </div>
      `).join("")}
    `;
  } else if (t === "ciclos") {
    body += `
      <button class="btn btn-primary btn-block" style="margin-bottom:12px;" onclick="openCycleModal()">${ICO.plus} Crear nuevo ciclo</button>
      ${state.ciclos.map((c) => `
        <div class="item-card" style="padding:10px 12px;">
          <div class="row" style="justify-content:space-between;">
            <div>
              <div class="item-title">${esc(c.nombre)} ${c.nombre === state.config.cicloActivo ? '<span class="badge badge-green">Activo</span>' : ""}</div>
              <div class="item-meta">${esc(c.fecha)} · Envío ${fmtCOP(c.gastoEnvio)}${c.facturaNatura ? ` · Fact. ${fmtCOP(c.facturaNatura)}` : ""}</div>
            </div>
            <div class="row">
              ${c.nombre !== state.config.cicloActivo ? `<button class="btn btn-soft btn-sm" onclick="setActiveCycle('${esc(c.nombre)}')">Activar</button>` : ""}
              <button class="btn btn-soft btn-sm" onclick="openCycleModal('${esc(c.nombre)}')">${ICO.edit}</button>
            </div>
          </div>
        </div>
      `).join("")}
    `;
  } else if (t === "reglas") {
    const cfg = state.config;
    body += `
      <div class="grid-2">
        <div class="field"><label>Puntos mínimos</label><input id="rMinPts" type="number" value="${cfg.minPuntos}" /></div>
        <div class="field"><label>% Desc. consultora</label><input id="rDescMay" type="number" value="${cfg.descMayorPct}" /></div>
      </div>
      <div class="grid-2">
        <div class="field"><label>Redondeo Intermedio</label><input id="rRedond" type="number" step="500" value="${cfg.redondeo}" /></div>
        <div class="field"><label>Envío por defecto (COP)</label><input id="rEnvio" type="number" step="1000" value="${cfg.envioDefault}" /></div>
      </div>
      <div class="grid-3">
        <div class="field"><label>Meses recompra</label><input id="rMeses" type="number" value="${cfg.mesesRecompra}" /></div>
        <div class="field"><label>Crítico (días)</label><input id="rCrit" type="number" value="${cfg.diasCritico}" /></div>
        <div class="field"><label>Próximo (días)</label><input id="rProx" type="number" value="${cfg.diasProximo}" /></div>
      </div>
      <div class="field"><label>Nombre propietaria</label><input id="rProp" value="${esc(cfg.propietaria)}" /></div>
      <div class="field"><label>Datos de pago para WhatsApp (Nequi / Daviplata)</label><input id="rDatosPago" placeholder="Ej: Nequi 300 123 4567" value="${esc(cfg.datosPago || "")}" /></div>
      <button class="btn btn-primary btn-block" onclick="saveRules()">Guardar reglas</button>
    `;
  }

  openModal("Ajustes", body);
}

function saveDriveConfig() {
  const autoSync = document.getElementById("fDriveAuto").value === "1";
  saveSyncCfg({ autoSync });
  showToast(autoSync ? "Auto-guardado activado" : "Modo manual activado");
}

async function saveRules() {
  state.config.minPuntos = Math.max(1, parseInt(document.getElementById("rMinPts").value, 10) || 70);
  state.config.descMayorPct = Math.max(0, Math.min(80, Number(document.getElementById("rDescMay").value) || 25));
  state.config.redondeo = Math.max(0, parseInt(document.getElementById("rRedond").value, 10) || 1000);
  state.config.envioDefault = Math.max(0, parseInt(document.getElementById("rEnvio").value, 10) || 15000);
  state.config.mesesRecompra = Math.max(1, parseInt(document.getElementById("rMeses").value, 10) || 3);
  state.config.diasCritico = Math.max(1, parseInt(document.getElementById("rCrit").value, 10) || 30);
  state.config.diasProximo = Math.max(1, parseInt(document.getElementById("rProx").value, 10) || 90);
  state.config.propietaria = document.getElementById("rProp").value.trim() || "Alma";
  state.config.datosPago = (document.getElementById("rDatosPago")?.value || "").trim();
  closeModal();
  await commitChange("Reglas actualizadas");
}

function openCatalogItemModal(code = null) {
  const c = code ? getCatalogByCode(code) : {
    codigo: "", nombre: "", linea: "Tododia", categoria: "Crema Corporal", aroma: "",
    puntos: 0, precioRevista: 0, precioMayor: 0, precioIntermedio: 0, enPromo: false, vigente: true, ciclo: state.config.cicloActivo
  };
  openModal(code ? `Editar ${code}` : "Nuevo Producto", `
    <div class="grid-2">
      <div class="field"><label>Código Natura</label><input id="cCod" value="${esc(c.codigo)}" ${code ? "readonly" : ""} /></div>
      <div class="field"><label>Puntos</label><input id="cPts" type="number" value="${c.puntos}" /></div>
    </div>
    <div class="field"><label>Nombre completo</label><input id="cNom" value="${esc(c.nombre)}" /></div>
    <div class="grid-2">
      <div class="field"><label>Línea</label><input id="cLin" value="${esc(c.linea)}" /></div>
      <div class="field"><label>Categoría</label>
        <select id="cCat">${["Crema Corporal", "Crema Manos / Pies", "Jabón", "Cabello", "Rostro / Solar", "Perfumería", "Maquillaje", "Desodorante", "Kit / Rutina / Regalo", "Bebé / Hogar / Accesorios", "Otros"].map((x) => `<option ${x === c.categoria ? "selected" : ""}>${x}</option>`).join("")}</select>
      </div>
    </div>
    <div class="field"><label>Aroma (opcional)</label><input id="cAro" value="${esc(c.aroma || "")}" /></div>
    <div class="grid-3">
      <div class="field"><label style="color:var(--sage);">Mi costo (bajo)</label><input id="cMay" type="number" value="${c.precioMayor || 0}" oninput="onCatPriceChange()" /></div>
      <div class="field"><label style="color:var(--terracotta);">Intermedio</label><input id="cInt" type="number" value="${c.precioIntermedio || 0}" /></div>
      <div class="field"><label>Revista</label><input id="cRev" type="number" value="${c.precioRevista || 0}" oninput="onCatPriceChange(true)" /></div>
    </div>
    <div class="grid-2">
      <div class="field"><label>¿En promoción?</label><select id="cPromo"><option value="0" ${!c.enPromo ? "selected" : ""}>NO</option><option value="1" ${c.enPromo ? "selected" : ""}>SÍ</option></select></div>
      <div class="field"><label>¿Vigente ciclo actual?</label><select id="cVig"><option value="1" ${c.vigente ? "selected" : ""}>SÍ</option><option value="0" ${!c.vigente ? "selected" : ""}>NO</option></select></div>
    </div>
    <div class="row">
      ${code ? `<button class="btn btn-danger" onclick="deleteCatalogItem('${esc(code)}')">Eliminar</button>` : ""}
      <button class="btn btn-primary grow" onclick="saveCatalogItem('${code ? esc(code) : ""}')">Guardar producto</button>
    </div>
  `);
}

function onCatPriceChange(revChanged = false) {
  const rev = Number(document.getElementById("cRev").value) || 0;
  if (revChanged && rev > 0) document.getElementById("cMay").value = calcMayorFromRevista(rev);
  const may = Number(document.getElementById("cMay").value) || 0;
  if (rev > 0) document.getElementById("cInt").value = calcIntermedio(may, rev);
}

async function saveCatalogItem(origCode) {
  const codigo = document.getElementById("cCod").value.trim();
  const nombre = document.getElementById("cNom").value.trim();
  if (!codigo || !nombre) return showToast("Código y nombre son obligatorios.");
  const rec = {
    codigo, nombre,
    linea: document.getElementById("cLin").value.trim() || "Natura",
    categoria: document.getElementById("cCat").value,
    aroma: document.getElementById("cAro").value.trim(),
    puntos: parseInt(document.getElementById("cPts").value, 10) || 0,
    precioNormal: parseInt(document.getElementById("cRev").value, 10) || 0,
    precioRevista: parseInt(document.getElementById("cRev").value, 10) || 0,
    precioMayor: parseInt(document.getElementById("cMay").value, 10) || 0,
    precioIntermedio: parseInt(document.getElementById("cInt").value, 10) || 0,
    enPromo: document.getElementById("cPromo").value === "1",
    vigente: document.getElementById("cVig").value === "1",
    ciclo: state.config.cicloActivo, pagina: "",
  };
  const idx = state.catalogo.findIndex((x) => x.codigo === (origCode || codigo));
  if (idx >= 0) state.catalogo[idx] = rec;
  else state.catalogo.unshift(rec);
  await commitChange("Catálogo actualizado");
  openSettings("catalogo");
}

async function deleteCatalogItem(code) {
  if (!confirm(`¿Eliminar el código ${code} del catálogo?`)) return;
  state.catalogo = state.catalogo.filter((x) => x.codigo !== code);
  await commitChange("Producto eliminado");
  openSettings("catalogo");
}

function openCycleModal(nombre = null) {
  const c = nombre ? getCycleObj(nombre) : {
    nombre: "", anio: String(new Date().getFullYear()), fecha: todayISO(),
    facturaNatura: "", gastoEnvio: state.config.envioDefault, notas: ""
  };
  openModal(nombre ? `Editar ${nombre}` : "Nuevo Ciclo", `
    <div class="grid-2">
      <div class="field"><label>Nombre del ciclo</label><input id="cyNom" placeholder="Ej: Ciclo 2/2027" value="${esc(c.nombre)}" /></div>
      <div class="field"><label>Fecha del ciclo</label><input id="cyFec" type="date" value="${esc(c.fecha)}" /></div>
    </div>
    <div class="grid-2">
      <div class="field"><label>Gasto envío / flete (COP)</label><input id="cyEnv" type="number" step="1000" value="${c.gastoEnvio ?? state.config.envioDefault}" /></div>
      <div class="field"><label>Factura Natura real (COP)</label><input id="cyFac" type="number" step="1000" value="${c.facturaNatura || ""}" placeholder="Opcional" /></div>
    </div>
    <div class="field"><label>Notas</label><input id="cyNot" value="${esc(c.notas || "")}" /></div>
    <button class="btn btn-primary btn-block" onclick="saveCycle('${nombre ? esc(nombre) : ""}')">Guardar ciclo</button>
  `);
}

async function saveCycle(origName) {
  const nombre = document.getElementById("cyNom").value.trim();
  const fecha = document.getElementById("cyFec").value || todayISO();
  if (!nombre) return showToast("Escribe el nombre del ciclo.");
  const facRaw = document.getElementById("cyFac").value.trim();
  const rec = {
    id: nombre, nombre, anio: fecha.slice(0, 4), fecha,
    facturaNatura: facRaw ? parseInt(facRaw, 10) : null,
    gastoEnvio: parseInt(document.getElementById("cyEnv").value, 10) || 0,
    notas: document.getElementById("cyNot").value.trim(),
  };
  if (origName) {
    const idx = state.ciclos.findIndex((x) => x.nombre === origName);
    if (idx >= 0) state.ciclos[idx] = rec;
    if (origName !== nombre) {
      state.pedidos.forEach((p) => { if (p.ciclo === origName) p.ciclo = nombre; });
      state.pagos.forEach((p) => { if (p.ciclo === origName) p.ciclo = nombre; });
      if (state.config.cicloActivo === origName) state.config.cicloActivo = nombre;
      if (ui.cycleView === origName) ui.cycleView = nombre;
    }
  } else {
    state.ciclos.unshift(rec);
    state.config.cicloActivo = nombre;
    ui.cycleView = nombre;
  }
  closeModal();
  await commitChange(`Ciclo ${nombre} guardado`);
}

async function setActiveCycle(nombre) {
  state.config.cicloActivo = nombre;
  ui.cycleView = nombre;
  await commitChange(`Ciclo activo: ${nombre}`);
  renderSettingsModal();
}

function xmlEsc(v) {
  return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function buildWorksheetXml(name, headers, rows) {
  const cellXml = (val) => (typeof val === "number" && !isNaN(val))
    ? `<Cell><Data ss:Type="Number">${val}</Data></Cell>`
    : `<Cell><Data ss:Type="String">${xmlEsc(val)}</Data></Cell>`;
  let out = `<Worksheet ss:Name="${xmlEsc(name.slice(0, 31))}"><Table>`;
  out += `<Row>${headers.map((h) => `<Cell ss:StyleID="hdr"><Data ss:Type="String">${xmlEsc(h)}</Data></Cell>`).join("")}</Row>`;
  rows.forEach((r) => { out += `<Row>${r.map(cellXml).join("")}</Row>`; });
  out += `</Table></Worksheet>`;
  return out;
}

function exportToExcel() {
  const balances = computeClientBalances();
  const alerts = computeProductAlerts();
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles><Style ss:ID="hdr"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#3A1F1B" ss:Pattern="Solid"/></Style></Styles>
  ${buildWorksheetXml("Pedidos", ["ID", "Ciclo", "Fecha", "Persona", "Tipo", "Código", "Producto", "Categoría", "Cant", "Pts Unit", "Pts Total", "Costo Consultora", "Precio Intermedio", "Precio Revista", "Total Costo Consultora", "Total Cobro", "Estado", "Notas"],
    state.pedidos.map((p) => [p.id, p.ciclo, getCycleDate(p.ciclo), p.persona, p.tipo, p.codigo, p.producto, p.categoria, p.cantidad, p.puntosUnit, p.puntosUnit * p.cantidad, p.precioMayor, p.precioIntermedio, p.precioRevista, p.precioMayor * p.cantidad, p.tipo === "Propio Alma" ? 0 : p.precioIntermedio * p.cantidad, p.estado, p.notas]))}
  ${buildWorksheetXml("Estado_Clientes", ["Cliente", "Pedidos", "Último Ciclo", "Total Cobrado", "Total Pagado", "Saldo Pendiente", "Estado"],
    balances.map((c) => [c.nombre, c.lineas, c.ultimoCiclo, c.totalCobrado, c.totalPagado, c.saldo, c.saldo > 0 ? "DEBE" : "AL DÍA"]))}
  ${buildWorksheetXml("Stock", ["ID", "Código", "Producto", "Línea", "Categoría", "Aroma", "Cantidad", "Costo Consultora", "Intermedio", "Revista", "Vencimiento", "Alerta", "Notas"],
    state.stock.map((s) => [s.id, s.codigo, s.producto, s.linea, s.categoria, s.aroma, s.cantidad, s.precioMayor, s.precioIntermedio, s.precioRevista, s.fechaVencimiento, computeStockStatus(s).label, s.notas]))}
  ${buildWorksheetXml("Pagos", ["ID", "Fecha", "Ciclo", "Cliente", "Monto", "Medio", "Notas"],
    state.pagos.map((p) => [p.id, p.fecha, p.ciclo, p.persona, p.monto, p.medio, p.notas]))}
  ${buildWorksheetXml("Alertas_Productos", ["Cliente", "Código", "Producto", "Categoría", "Último Ciclo", "Meses", "Vigente", "Promo", "Stock Casa", "Intermedio Hoy", "Acción"],
    alerts.map((a) => [a.cliente, a.codigo, a.producto, a.categoria, a.ultimoCiclo, a.meses, a.vigente ? "SÍ" : "NO", a.enPromo ? "SÍ" : "NO", a.stockUds, a.precioIntermedio, a.etiqueta]))}
  ${buildWorksheetXml("Ciclos", ["Ciclo", "Año", "Fecha", "Factura Natura", "Envío", "Notas"],
    state.ciclos.map((c) => [c.nombre, c.anio, c.fecha, c.facturaNatura || "", c.gastoEnvio, c.notas]))}
</Workbook>`;
  downloadBlob(xml, `Natura_Alma_${todayISO()}.xls`, "application/vnd.ms-excel");
  showToast("Excel descargado");
}

function exportJSON() {
  downloadBlob(JSON.stringify(state, null, 2), `Natura_Alma_Respaldo_${todayISO()}.json`, "application/json");
  showToast("Respaldo JSON descargado");
}

function importJSON(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (!parsed.pedidos || !parsed.catalogo) throw new Error("Archivo inválido");
      if (!confirm("¿Reemplazar los datos actuales con este respaldo?")) return;
      state = ensureStateDefaults(parsed);
      ui.cycleView = state.config.cicloActivo;
      closeModal();
      await saveStateLocal(state);
      renderAll();
      if (serverStatus.available && serverStatus.authenticated && serverStatus.driveReady && navigator.onLine) {
        showToast("Respaldo cargado. Subiendo a Google Drive...");
        await pushToDrive(false, { force: true });
      } else {
        showToast("Respaldo restaurado localmente");
      }
    } catch (e) {
      showToast("Error al importar: " + e.message);
    }
  };
  reader.readAsText(file);
}

function downloadBlob(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

function openModal(title, html) {
  document.getElementById("modalTitle").textContent = title;
  document.getElementById("modalBody").innerHTML = html;
  document.getElementById("modalBackdrop").classList.remove("hidden");
}
function closeModal() { document.getElementById("modalBackdrop").classList.add("hidden"); }
function onBackdropClick(e) { if (e.target.id === "modalBackdrop") closeModal(); }

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 2800);
}

window.addEventListener("online", async () => {
  await checkServerAuth();
  const cfg = getSyncCfg();
  if (serverStatus.available && serverStatus.authenticated && serverStatus.driveReady && cfg.autoSync && cfg.pendingSync) {
    pushToDrive(true);
  }
});
window.addEventListener("offline", () => updateSyncPill());

(async function init() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
  const saved = await loadStateLocal();
  if (saved && Array.isArray(saved.pedidos)) {
    state = ensureStateDefaults(saved);
    if ((state.version || 1) < 2) {
      state.stock = [];
      state.version = 2;
      await saveStateLocal(state);
    }
  } else if (window.NATURA_SEED_DATA) {
    state = ensureStateDefaults(JSON.parse(JSON.stringify(window.NATURA_SEED_DATA)));
    await saveStateLocal(state);
  }
  ui.cycleView = state.config.cicloActivo;

  await checkServerAuth();
  if (serverStatus.available && serverStatus.configured && !serverStatus.authenticated) {
    showAuthOverlay();
    return;
  }

  renderAll();

  const cfg = getSyncCfg();
  if (serverStatus.available && serverStatus.authenticated && serverStatus.driveReady && cfg.autoSync && navigator.onLine) {
    if (cfg.pendingSync) pushToDrive(true);
    else pullFromDrive(true);
  }
})();
