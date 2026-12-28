import { clientKey } from "./utils.js";

export const SYNC_KEY = "natura_alma_sync_cfg_v2";
const LS_FALLBACK_KEY = "natura_alma_state_v1";
const DB_NAME = "NaturaAlmaDB";
const STORE_NAME = "kv";

export function getSyncCfg() {
  try {
    return Object.assign(
      { autoSync: true, lastSync: "", pendingSync: false, spreadsheetTitle: "", hadSession: false, lastCatalogFp: "" },
      JSON.parse(localStorage.getItem(SYNC_KEY) || "{}")
    );
  } catch {
    return { autoSync: true, lastSync: "", pendingSync: false, spreadsheetTitle: "", hadSession: false, lastCatalogFp: "" };
  }
}

export function saveSyncCfg(patch) {
  const next = Object.assign(getSyncCfg(), patch);
  try {
    localStorage.setItem(SYNC_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function ensureStateDefaults(obj) {
  if (!obj || typeof obj !== "object") return obj;
  if (!Array.isArray(obj.clientes)) obj.clientes = [];
  if (!Array.isArray(obj._deletedIds)) obj._deletedIds = [];
  if (!obj.alertasAvisadas || typeof obj.alertasAvisadas !== "object") obj.alertasAvisadas = {};
  if (obj.rev == null) obj.rev = 0;
  if (obj.config && obj.config.datosPago == null) obj.config.datosPago = "";
  return obj;
}

export function recordDeletion(state, id) {
  if (!state || !id) return;
  if (!Array.isArray(state._deletedIds)) state._deletedIds = [];
  if (!state._deletedIds.includes(id)) {
    state._deletedIds.push(id);
    if (state._deletedIds.length > 250) state._deletedIds = state._deletedIds.slice(-250);
  }
}

export function mergeByKey(localArr, remoteArr, keyFn, deletedSet) {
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

export function mergeStates(local, remote, serverRev) {
  const l = ensureStateDefaults(local);
  const r = ensureStateDefaults(remote);
  const deletedSet = new Set([...(r._deletedIds || []), ...(l._deletedIds || [])]);
  const mergedAvisadas = {};
  const allCycles = new Set([...Object.keys(r.alertasAvisadas || {}), ...Object.keys(l.alertasAvisadas || {})]);
  for (const cyc of allCycles) {
    mergedAvisadas[cyc] = Array.from(new Set([...(r.alertasAvisadas?.[cyc] || []), ...(l.alertasAvisadas?.[cyc] || [])]));
  }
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
    alertasAvisadas: mergedAvisadas,
    _deletedIds: Array.from(deletedSet).slice(-250),
  };
}

function openIDB() {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) return reject(new Error("No IndexedDB"));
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

export async function loadStateLocal() {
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

export async function saveStateLocal(obj) {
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
