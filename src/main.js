import { apiCheckAuth, apiLogin, apiLogout, apiPullState, apiPushState, catalogFingerprint } from "./api.js";
import { mergeCatalogCycle, parseCatalogCsv, parseNaturaPages } from "./catalog-parser.js";
import { exportJSON, exportToExcel } from "./export.js";
import {
  buildNaturaOrderChecklist,
  computeClientBalances,
  computeProductAlerts,
  computeStockStatus,
  getCatalogByCode,
  getClientProfile,
  getCycleDate,
  recalculatePricingForRules,
  resolveCanonicalClientName,
} from "./metrics.js";
import {
  buildCatalogItemModalHtml,
  buildClientDetailModalHtml,
  buildCycleModalHtml,
  buildEditPaymentModalHtml,
  buildImportCatalogModalHtml,
  buildNaturaChecklistModalHtml,
  buildOrderModalHtml,
  buildPaymentModalHtml,
  buildRenameClientModalHtml,
  buildRulesPreviewText,
  buildSellStockModalHtml,
  buildSettingsModalHtml,
  buildStockModalHtml,
  renderCatalogListHtml,
} from "./modals.js";
import { extractTextPagesFromPdfFile } from "./pdf-reader.js";
import {
  ensureStateDefaults,
  getSyncCfg,
  loadStateLocal,
  mergeStates,
  recordDeletion,
  saveStateLocal,
  saveSyncCfg,
} from "./state.js";
import {
  calcIntermedio,
  calcMayorFromRevista,
  clientKey,
  esc,
  fmtCOP,
  formatWaPhone,
  genId,
  normalizeClientName,
  todayISO,
} from "./utils.js";
import {
  renderAlertasListHtml,
  renderCobrosListHtml,
  renderPedidosListHtml,
  renderStockListHtml,
  viewAlertas,
  viewCobros,
  viewInicio,
  viewPedidos,
  viewStock,
} from "./views.js";

const NATURA_CHECK_KEY = "natura_alma_checklist_v1";

let state = null;
let currentTab = "inicio";
let syncTimer = null;
let isSyncing = false;
let toastTimer = null;
let toastActionFn = null;
let importDraft = null;
let pendingConfirmFn = null;

const serverStatus = { available: false, configured: false, driveReady: false, authenticated: false };
const ui = {
  cycleView: null,
  pedSearch: "",
  pedType: "Todos",
  pedGroup: "lista",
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

function openModal(title, html) {
  document.getElementById("modalTitle").textContent = title;
  document.getElementById("modalBody").innerHTML = html;
  document.getElementById("modalBackdrop").classList.remove("hidden");
}

function closeModal() {
  document.getElementById("modalBackdrop").classList.add("hidden");
}

function openConfirmModal(title, message, confirmLabel, onConfirm) {
  pendingConfirmFn = onConfirm;
  openModal(title, `
    <p style="margin:0 0 18px;color:var(--text-2);font-size:14.5px;line-height:1.5;">${esc(message)}</p>
    <div class="row">
      <button class="btn btn-soft grow" data-action="close-modal">Cancelar</button>
      <button class="btn btn-danger grow" data-action="run-pending-confirm">${esc(confirmLabel)}</button>
    </div>
  `);
}

function showToast(msg, actionOpts = null) {
  const el = document.getElementById("toast");
  const txt = document.getElementById("toastText");
  const btn = document.getElementById("toastAction");
  if (!el || !txt) return;
  txt.textContent = msg;
  if (actionOpts && btn) {
    toastActionFn = actionOpts.onClick;
    btn.textContent = actionOpts.label;
    btn.classList.remove("hidden");
  } else if (btn) {
    toastActionFn = null;
    btn.classList.add("hidden");
  }
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.add("hidden");
    toastActionFn = null;
  }, actionOpts ? 5500 : 2800);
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
  if (inp) {
    inp.value = "";
    setTimeout(() => inp.focus(), 50);
  }
}

function hideAuthOverlay() {
  const ov = document.getElementById("authOverlay");
  if (ov) ov.classList.add("hidden");
}

function loadNaturaChecked(cycleName) {
  try {
    const all = JSON.parse(localStorage.getItem(NATURA_CHECK_KEY) || "{}");
    return Array.isArray(all[cycleName]) ? all[cycleName] : [];
  } catch {
    return [];
  }
}

function saveNaturaChecked(cycleName, keys) {
  try {
    const all = JSON.parse(localStorage.getItem(NATURA_CHECK_KEY) || "{}");
    all[cycleName] = keys;
    localStorage.setItem(NATURA_CHECK_KEY, JSON.stringify(all));
  } catch {}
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

function renderBadges(cachedAlerts = null) {
  const balances = computeClientBalances(state);
  const debtors = balances.filter((c) => c.saldo > 0).length;
  const bCob = document.getElementById("badgeCobros");
  bCob.style.display = debtors > 0 ? "flex" : "none";
  bCob.textContent = debtors;

  const stkAlerts = state.stock.filter((s) => computeStockStatus(state, s).alert).length;
  const bStk = document.getElementById("badgeStock");
  bStk.style.display = stkAlerts > 0 ? "flex" : "none";
  bStk.textContent = stkAlerts;

  const alerts = cachedAlerts || computeProductAlerts(state);
  const prioAlerts = alerts.filter((a) => !a.avisado && a.tipo === "prioritaria").length;
  const bAle = document.getElementById("badgeAlertas");
  bAle.style.display = prioAlerts > 0 ? "flex" : "none";
  bAle.textContent = prioAlerts > 99 ? "99+" : prioAlerts;
}

function renderAll() {
  if (!state) return;
  if (!ui.cycleView) ui.cycleView = state.config.cicloActivo;
  const sub = document.getElementById("topCycleSub");
  if (sub) sub.textContent = `${state.config.cicloActivo} · ${state.catalogo.length} productos`;
  updateSyncPill();

  const cachedAlerts = computeProductAlerts(state);
  renderBadges(cachedAlerts);

  const main = document.getElementById("mainView");
  if (!main) return;
  if (currentTab === "inicio") main.innerHTML = viewInicio(state, ui, cachedAlerts);
  else if (currentTab === "pedidos") main.innerHTML = viewPedidos(state, ui);
  else if (currentTab === "cobros") main.innerHTML = viewCobros(state, ui);
  else if (currentTab === "stock") main.innerHTML = viewStock(state, ui);
  else if (currentTab === "alertas") main.innerHTML = viewAlertas(state, ui, cachedAlerts);
}

function switchTab(tab) {
  currentTab = tab;
  document.querySelectorAll(".nav-item").forEach((el) => el.classList.toggle("active", el.dataset.tab === tab));
  renderAll();
  window.scrollTo({ top: 0, behavior: "instant" });
}

async function commitChange(toastMsg, toastAction = null) {
  await saveStateLocal(state);
  renderAll();
  if (toastMsg) showToast(toastMsg, toastAction);
  const cfg = getSyncCfg();
  if (serverStatus.available && serverStatus.authenticated && serverStatus.driveReady) {
    saveSyncCfg({ pendingSync: true });
    updateSyncPill();
    if (cfg.autoSync && navigator.onLine) {
      clearTimeout(syncTimer);
      syncTimer = setTimeout(() => pushToDrive(true), 1200);
    }
  }
}

async function checkServerAuth() {
  if (!navigator.onLine) return serverStatus;
  try {
    const json = await apiCheckAuth();
    if (json && json.ok) {
      serverStatus.available = true;
      serverStatus.configured = Boolean(json.configured);
      serverStatus.driveReady = Boolean(json.driveReady);
      serverStatus.authenticated = Boolean(json.authenticated);
      if (serverStatus.authenticated) saveSyncCfg({ hadSession: true });
    }
  } catch {}
  updateSyncPill();
  return serverStatus;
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
    const cfg = getSyncCfg();
    const currentFp = catalogFingerprint(state.catalogo);
    const canOmitCatalog = !options.force && !options.sendFullCatalog && Boolean(cfg.lastCatalogFp) && cfg.lastCatalogFp === currentFp;

    const { status, ok, json } = await apiPushState(state, { ...options, omitCatalog: canOmitCatalog });
    if (status === 401) {
      serverStatus.authenticated = false;
      isSyncing = false;
      updateSyncPill();
      showAuthOverlay("Tu sesión expiró. Ingresa tu clave nuevamente.");
      return false;
    }
    if (status === 409 && json.needsFullCatalog && !options.sendFullCatalog) {
      isSyncing = false;
      return await pushToDrive(silent, { ...options, sendFullCatalog: true });
    }
    if (status === 409 && json.conflict && json.data && !options._retried) {
      state = mergeStates(state, json.data, json.rev);
      await saveStateLocal(state);
      ui.cycleView = state.config.cicloActivo;
      renderAll();
      isSyncing = false;
      const retryOk = await pushToDrive(silent, { _retried: true, sendFullCatalog: true });
      if (retryOk && !silent) showToast("Cambios combinados y guardados en Drive");
      return retryOk;
    }
    if (!ok) throw new Error(json.error || "Error al guardar en Drive");
    if (json.rev != null) {
      state.rev = json.rev;
      await saveStateLocal(state);
    }
    isSyncing = false;
    saveSyncCfg({
      pendingSync: false,
      lastSync: json.savedAt || new Date().toISOString(),
      lastCatalogFp: currentFp,
    });
    updateSyncPill();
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
    const { status, ok, json } = await apiPullState();
    if (status === 401) {
      serverStatus.authenticated = false;
      isSyncing = false;
      updateSyncPill();
      showAuthOverlay("Tu sesión expiró. Ingresa tu clave nuevamente.");
      return false;
    }
    if (!ok) throw new Error(json.error || "No se pudo leer desde Drive");
    isSyncing = false;
    if (json.spreadsheetTitle) saveSyncCfg({ spreadsheetTitle: json.spreadsheetTitle });
    if (json.empty) {
      if (state.pedidos && state.pedidos.length > 0) {
        if (!silent) showToast("Hoja lista. Subiendo datos a Drive...");
        return await pushToDrive(silent, { force: true, sendFullCatalog: true });
      }
      if (!silent) showToast("Hoja conectada. Carga tu respaldo inicial en Ajustes → Drive.");
      return true;
    }
    if (json.data && Array.isArray(json.data.pedidos)) {
      state = ensureStateDefaults(json.data);
      state.rev = json.rev || state.rev || 1;
      await saveStateLocal(state);
      ui.cycleView = state.config.cicloActivo;
      saveSyncCfg({
        pendingSync: false,
        lastSync: new Date().toISOString(),
        lastCatalogFp: catalogFingerprint(state.catalogo),
      });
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

function openWhatsApp(clientName, text) {
  const profile = getClientProfile(state, clientName);
  const phone = formatWaPhone(profile?.telefono);
  const base = phone ? `https://wa.me/${phone}` : "https://wa.me/";
  window.open(`${base}?text=${encodeURIComponent(text)}`, "_blank");
}

function markAlertNotified(alertKey, forceState = null) {
  if (!alertKey) return;
  const cyc = state.config.cicloActivo;
  if (!state.alertasAvisadas || typeof state.alertasAvisadas !== "object") state.alertasAvisadas = {};
  const list = Array.isArray(state.alertasAvisadas[cyc]) ? state.alertasAvisadas[cyc] : [];
  const exists = list.includes(alertKey);
  const shouldAdd = forceState === null ? !exists : Boolean(forceState);
  if (shouldAdd && !exists) list.push(alertKey);
  else if (!shouldAdd && exists) state.alertasAvisadas[cyc] = list.filter((k) => k !== alertKey);
  if (shouldAdd) state.alertasAvisadas[cyc] = list;
}

async function sendWhatsAppAlert(ds) {
  const precioInter = Number(ds.inter) || 0;
  const precioRev = Number(ds.rev) || 0;
  const enPromo = ds.promo === "1";
  const stockUds = Number(ds.stock) || 0;
  let msg = `¡Hola ${ds.client}! `;
  if (enPromo) msg += `Te cuento que *${ds.product}* (que te gustó antes) está en *promoción* en este ciclo de Natura.`;
  else if (stockUds > 0) msg += `Te cuento que tengo disponible en casa *${ds.product}* para entrega inmediata.`;
  else msg += `Paso a saludarte y preguntarte si necesitas reponer *${ds.product}* en este pedido de Natura.`;
  if (precioInter > 0) {
    msg += ` Te queda en *${fmtCOP(precioInter)}*`;
    if (precioRev > precioInter) msg += ` (precio revista ${fmtCOP(precioRev)})`;
    msg += `.`;
  }
  msg += ` ¡Avísame si te lo aparto!`;
  openWhatsApp(ds.client, msg);
  if (ds.alertKey) {
    markAlertNotified(ds.alertKey, true);
    await commitChange("Marcado como avisado");
  }
}

function sendWhatsAppDebt(nombre) {
  const bal = computeClientBalances(state).find((c) => clientKey(c.nombre) === clientKey(nombre));
  if (!bal || bal.saldo <= 0) return showToast("Este cliente no tiene saldo pendiente.");
  const recentOrders = state.pedidos.filter(
    (p) => clientKey(p.persona) === clientKey(nombre) && p.tipo !== "Propio Alma" && p.estado !== "Cancelado" && p.ciclo === bal.ultimoCiclo
  );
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
  const bal = computeClientBalances(state).find((c) => clientKey(c.nombre) === clientKey(pg.persona));
  let msg = `¡Hola ${pg.persona}! Confirmo que recibí tu pago de *${fmtCOP(pg.monto)}* por ${pg.medio || "Efectivo"} (${pg.fecha}).`;
  if (bal) {
    if (bal.saldo > 0) msg += ` Tu saldo pendiente queda en *${fmtCOP(bal.saldo)}*.`;
    else if (bal.saldoFavor > 0) msg += ` Quedas con un saldo a favor de *${fmtCOP(bal.saldoFavor)}*.`;
    else msg += ` ¡Quedas 100% al día!`;
  }
  msg += ` ¡Muchas gracias!`;
  openWhatsApp(pg.persona, msg);
}

function applyCatalogItemToOrderForm(c) {
  const ac = document.getElementById("fPedAcList");
  if (ac) ac.style.display = "none";
  const srch = document.getElementById("fPedSearch");
  if (srch) srch.value = `${c.codigo} — ${c.nombre}`;
  document.getElementById("fPedCodigo").value = c.codigo;
  document.getElementById("fPedProducto").value = c.nombre;
  document.getElementById("fPedCat").value = c.categoria || "Otros";
  document.getElementById("fPedAroma").value = c.aroma || "";
  document.getElementById("fPedPuntos").value = c.puntos || 0;
  const rev = c.precioRevista || 0;
  const may = rev > 0 ? calcMayorFromRevista(rev, state.config.descMayorPct) : (c.precioMayor || 0);
  const inter = rev > 0 ? calcIntermedio(may, rev, state.config.redondeo) : (c.precioIntermedio || 0);
  document.getElementById("fPedMayor").value = may;
  document.getElementById("fPedInter").value = inter;
  document.getElementById("fPedRev").value = rev;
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

function openSettingsModal(subTab = "drive") {
  ui.settingsTab = subTab;
  const m = buildSettingsModalHtml(state, ui, serverStatus);
  openModal(m.title, m.html);
}

function openImportCatalogModal() {
  const m = buildImportCatalogModalHtml(state, importDraft);
  openModal(m.title, m.html);
}

function openNaturaChecklist(cicloNombre) {
  const cyc = cicloNombre || ui.cycleView || state.config.cicloActivo;
  const m = buildNaturaChecklistModalHtml(state, cyc, loadNaturaChecked(cyc));
  openModal(m.title, m.html);
}

async function saveOrderFromModal(editId, keepAdding = false) {
  const ciclo = document.getElementById("fPedCiclo").value;
  const tipo = document.getElementById("fPedTipo").value;
  const rawPersona = document.getElementById("fPedPersona").value.trim() || (tipo === "Propio Alma" ? state.config.propietaria : "");
  const persona = tipo === "Propio Alma" ? normalizeClientName(rawPersona) : resolveCanonicalClientName(state, rawPersona);
  const codigo = document.getElementById("fPedCodigo").value.trim();
  const producto = document.getElementById("fPedProducto").value.trim();
  if (!persona) return showToast("Escribe o selecciona la persona.");
  if (!producto && !codigo) return showToast("Selecciona o escribe un producto.");

  const rec = {
    id: editId || genId("PED"),
    ciclo,
    fecha: getCycleDate(state, ciclo),
    persona,
    tipo,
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

  if (keepAdding) {
    await commitChange(`Guardado (${rec.producto}). Agrega el siguiente de ${persona}`);
    const m = buildOrderModalHtml(state, ui, null, { persona, ciclo, tipo });
    openModal(m.title, m.html);
    updateOrderPreview();
    const srch = document.getElementById("fPedSearch");
    if (srch) srch.focus();
  } else {
    closeModal();
    await commitChange(editId ? "Pedido actualizado" : "Pedido guardado");
  }
}

async function handleCatalogFileImport(file, kind) {
  if (!file) return;
  const cycleName = (document.getElementById("fImpCycle")?.value || "").trim() || `Ciclo/${new Date().getFullYear()}`;
  const statusEl = document.getElementById("fImpStatus");
  if (statusEl) statusEl.textContent = kind === "pdf" ? "Cargando lector PDF..." : "Leyendo CSV...";
  try {
    let parsed = [];
    if (kind === "pdf") {
      const pages = await extractTextPagesFromPdfFile(file, (cur, tot) => {
        if (statusEl) statusEl.textContent = `Analizando página ${cur} de ${tot}...`;
      });
      parsed = parseNaturaPages(pages, cycleName);
    } else {
      const text = await file.text();
      parsed = parseCatalogCsv(text, cycleName);
    }
    if (!parsed.length) {
      importDraft = { cycleName, parsed: [], stats: null, statusText: "No se detectaron códigos Natura válidos en este archivo." };
      openImportCatalogModal();
      return;
    }
    const { stats } = mergeCatalogCycle(state.catalogo, parsed, cycleName, state.config);
    importDraft = {
      cycleName,
      parsed,
      stats,
      statusText: `Archivo listo: ${stats.totalParsed} productos encontrados (${stats.promos} en promo).`,
    };
    openImportCatalogModal();
  } catch (err) {
    if (statusEl) statusEl.textContent = `Error leyendo archivo: ${err.message}`;
  }
}

async function confirmCatalogImport() {
  if (!importDraft || !importDraft.parsed?.length) return;
  const cycleName = (document.getElementById("fImpCycle")?.value || importDraft.cycleName || "").trim();
  if (!cycleName) return showToast("Indica el nombre del ciclo.");

  const { catalog, stats } = mergeCatalogCycle(state.catalogo, importDraft.parsed, cycleName, state.config);
  state.catalogo = catalog;
  if (!state.ciclos.some((c) => c.nombre === cycleName)) {
    state.ciclos.unshift({
      id: cycleName,
      nombre: cycleName,
      anio: String(new Date().getFullYear()),
      fecha: todayISO(),
      facturaNatura: null,
      gastoEnvio: state.config.envioDefault || 15000,
      notas: `Importado (${stats.totalParsed} productos)`,
      updatedAt: new Date().toISOString(),
    });
  }
  state.config.cicloActivo = cycleName;
  ui.cycleView = cycleName;
  importDraft = null;
  closeModal();
  await commitChange(`Catálogo actualizado: ${stats.totalParsed} productos (${stats.promos} en promo)`);
}

async function handleAction(action, el) {
  const ds = el.dataset;
  switch (action) {
    case "run-pending-confirm": {
      const fn = pendingConfirmFn;
      pendingConfirmFn = null;
      closeModal();
      if (fn) await fn();
      return;
    }
    case "switch-tab":
      switchTab(ds.tab);
      return;
    case "go-cobros-debe":
      ui.cobroFilter = "debe";
      switchTab("cobros");
      return;
    case "go-alertas-prio":
      ui.alertaFilter = "prioritarias";
      switchTab("alertas");
      return;
    case "open-settings":
    case "settings-tab":
      openSettingsModal(ds.sub || "drive");
      return;
    case "close-modal":
      closeModal();
      return;
    case "open-auth":
      closeModal();
      showAuthOverlay();
      return;
    case "logout":
      try { await apiLogout(); } catch {}
      serverStatus.authenticated = false;
      saveSyncCfg({ hadSession: false });
      closeModal();
      updateSyncPill();
      if (serverStatus.configured) showAuthOverlay("Sesión cerrada. Ingresa tu clave para volver a entrar.");
      else showToast("Sesión cerrada");
      return;
    case "push-drive":
      await pushToDrive(false, { sendFullCatalog: true });
      return;
    case "pull-drive":
      await pullFromDrive(false);
      return;
    case "export-excel":
      exportToExcel(state);
      showToast("Excel descargado");
      return;
    case "export-json":
      exportJSON(state);
      showToast("Respaldo JSON descargado");
      return;
    case "set-ped-type":
      ui.pedType = ds.filter;
      renderAll();
      return;
    case "set-ped-group":
      ui.pedGroup = ds.filter;
      renderAll();
      return;
    case "toggle-ped-group":
      ui.pedGroup = ui.pedGroup === "cliente" ? "lista" : "cliente";
      renderAll();
      return;
    case "set-cobro-filter":
      ui.cobroFilter = ds.filter;
      renderAll();
      return;
    case "set-stock-filter":
      ui.stockFilter = ds.filter;
      renderAll();
      return;
    case "set-alerta-filter":
      ui.alertaFilter = ds.filter;
      renderAll();
      return;
    case "open-natura-checklist":
      openNaturaChecklist(ds.cycle || ui.cycleView || state.config.cicloActivo);
      return;
    case "copy-natura-checklist": {
      const cyc = ds.cycle || state.config.cicloActivo;
      const items = buildNaturaOrderChecklist(state, cyc);
      const totPts = items.reduce((a, x) => a + x.puntosTotal, 0);
      const lines = [`Pedido Natura - ${cyc} (${totPts} pts)`];
      items.forEach((x) => lines.push(`${x.codigo} x${x.cantidad} - ${x.producto} (${x.puntosTotal} pts)`));
      try {
        await navigator.clipboard.writeText(lines.join("\n"));
        showToast("Lista copiada al portapapeles");
      } catch {
        showToast("No se pudo copiar automáticamente");
      }
      return;
    }
    case "mark-cycle-received": {
      const cyc = ds.cycle || state.config.cicloActivo;
      const now = new Date().toISOString();
      let count = 0;
      state.pedidos.forEach((p) => {
        if (p.ciclo === cyc && (p.estado === "En preparación" || p.estado === "Pedido enviado")) {
          p.estado = "Recibido";
          p.updatedAt = now;
          count += 1;
        }
      });
      if (count > 0) await commitChange(`${count} producto(s) marcados como Recibidos`);
      return;
    }
    case "mark-client-delivered": {
      const cyc = ds.cycle || state.config.cicloActivo;
      const cKey = clientKey(ds.client);
      const now = new Date().toISOString();
      let count = 0;
      state.pedidos.forEach((p) => {
        if (p.ciclo === cyc && clientKey(p.persona) === cKey && p.estado !== "Cancelado" && p.estado !== "Entregado") {
          p.estado = "Entregado";
          p.updatedAt = now;
          count += 1;
        }
      });
      if (count > 0) await commitChange(`Pedido de ${ds.client} marcado como Entregado`);
      return;
    }
    case "open-order": {
      const m = buildOrderModalHtml(state, ui, ds.id || null);
      openModal(m.title, m.html);
      updateOrderPreview();
      return;
    }
    case "open-order-for-client": {
      const m = buildOrderModalHtml(state, ui, null, { persona: ds.client, ciclo: ds.cycle || ui.cycleView });
      openModal(m.title, m.html);
      updateOrderPreview();
      return;
    }
    case "quick-order-alert": {
      const m = buildOrderModalHtml(state, ui, null, {
        persona: ds.client,
        codigo: ds.code,
        ciclo: state.config.cicloActivo,
      });
      openModal(m.title, m.html);
      updateOrderPreview();
      return;
    }
    case "pick-quick-client": {
      const inp = document.getElementById(ds.target);
      if (inp) inp.value = ds.client;
      el.parentElement?.querySelectorAll(".quick-chip").forEach((b) => b.classList.toggle("active", b === el));
      return;
    }
    case "pick-payment-client": {
      const inp = document.getElementById("fPagPersona");
      if (inp) inp.value = ds.client;
      el.parentElement?.querySelectorAll(".quick-chip").forEach((b) => b.classList.toggle("active", b === el));
      const bal = computeClientBalances(state).find((c) => clientKey(c.nombre) === clientKey(ds.client));
      const owed = bal?.saldo || 0;
      const amtInp = document.getElementById("fPagMonto");
      if (amtInp && owed > 0) amtInp.value = owed;
      const box = document.getElementById("fPagQuickAmts");
      if (box) {
        if (owed > 0) {
          const half = Math.round(owed / 2000) * 1000;
          box.style.display = "flex";
          box.innerHTML = `
            <button type="button" class="quick-chip" data-action="set-payment-amount" data-amount="${owed}">Total ${fmtCOP(owed)}</button>
            <button type="button" class="quick-chip" data-action="set-payment-amount" data-amount="${half}">Mitad ${fmtCOP(half)}</button>
          `;
        } else {
          box.style.display = "none";
          box.innerHTML = "";
        }
      }
      return;
    }
    case "set-payment-amount": {
      const amtInp = document.getElementById("fPagMonto");
      if (amtInp) amtInp.value = ds.amount;
      return;
    }
    case "step-input": {
      const inp = document.getElementById(ds.target);
      if (inp) {
        inp.value = Math.max(1, (parseInt(inp.value, 10) || 1) + (parseInt(ds.delta, 10) || 0));
        updateOrderPreview();
      }
      return;
    }
    case "pick-order-cat": {
      const c = getCatalogByCode(state, ds.code);
      if (c) applyCatalogItemToOrderForm(c);
      return;
    }
    case "save-order":
      await saveOrderFromModal(ds.id || "", false);
      return;
    case "save-order-next":
      await saveOrderFromModal("", true);
      return;
    case "cycle-order-status": {
      const p = state.pedidos.find((x) => x.id === ds.id);
      if (!p) return;
      const seq = ["En preparación", "Pedido enviado", "Recibido", "Entregado"];
      p.estado = seq[(seq.indexOf(p.estado) + 1) % seq.length];
      p.updatedAt = new Date().toISOString();
      await commitChange(`Estado: ${p.estado}`);
      return;
    }
    case "move-to-stock": {
      const p = state.pedidos.find((x) => x.id === ds.id);
      if (!p) return;
      const cat = getCatalogByCode(state, p.codigo);
      const m = buildStockModalHtml(state, null, {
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
      openModal(m.title, m.html);
      return;
    }
    case "delete-order": {
      const removed = state.pedidos.find((x) => x.id === ds.id);
      if (!removed) return;
      recordDeletion(state, ds.id);
      state.pedidos = state.pedidos.filter((x) => x.id !== ds.id);
      if (ds.fromModal === "1") closeModal();
      await commitChange("Pedido eliminado", {
        label: "Deshacer",
        onClick: async () => {
          state._deletedIds = (state._deletedIds || []).filter((x) => x !== removed.id);
          state.pedidos.push(removed);
          await commitChange("Pedido restaurado");
        },
      });
      return;
    }
    case "open-payment": {
      const m = buildPaymentModalHtml(state, ds.client || "", ds.amount || "", ds.cycle || "");
      openModal(m.title, m.html);
      return;
    }
    case "open-edit-payment": {
      const m = buildEditPaymentModalHtml(state, ds.id);
      if (m) openModal(m.title, m.html);
      return;
    }
    case "save-payment": {
      const editId = ds.id || "";
      const persona = resolveCanonicalClientName(state, document.getElementById("fPagPersona").value);
      const monto = parseInt(document.getElementById("fPagMonto").value, 10) || 0;
      if (!persona || monto <= 0) return showToast("Indica cliente y monto mayor a 0.");
      const rec = {
        id: editId || genId("PAG"),
        fecha: document.getElementById("fPagFecha").value || todayISO(),
        ciclo: document.getElementById("fPagCiclo").value,
        persona,
        monto,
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
      await commitChange(
        editId ? "Pago actualizado" : `Pago de ${fmtCOP(monto)} registrado`,
        { label: "Comprobante", onClick: () => sendWhatsAppReceipt(rec.id) }
      );
      return;
    }
    case "delete-payment": {
      const removed = state.pagos.find((x) => x.id === ds.id);
      if (!removed) return;
      recordDeletion(state, ds.id);
      state.pagos = state.pagos.filter((x) => x.id !== ds.id);
      if (ds.fromModal === "1") closeModal();
      await commitChange("Pago eliminado", {
        label: "Deshacer",
        onClick: async () => {
          state._deletedIds = (state._deletedIds || []).filter((x) => x !== removed.id);
          state.pagos.push(removed);
          await commitChange("Pago restaurado");
        },
      });
      return;
    }
    case "open-client": {
      const m = buildClientDetailModalHtml(state, ds.client);
      openModal(m.title, m.html);
      return;
    }
    case "save-client-phone": {
      const tel = document.getElementById("fCliTel").value.trim();
      const key = clientKey(ds.client);
      if (!Array.isArray(state.clientes)) state.clientes = [];
      const idx = state.clientes.findIndex((c) => clientKey(c.nombre) === key);
      const rec = {
        id: idx >= 0 ? state.clientes[idx].id : genId("CLI"),
        nombre: normalizeClientName(ds.client),
        telefono: tel,
        notas: idx >= 0 ? (state.clientes[idx].notas || "") : "",
        updatedAt: new Date().toISOString(),
      };
      if (idx >= 0) state.clientes[idx] = rec;
      else state.clientes.push(rec);
      await commitChange("Teléfono guardado");
      return;
    }
    case "open-rename-client": {
      const m = buildRenameClientModalHtml(ds.client);
      openModal(m.title, m.html);
      return;
    }
    case "confirm-rename-client": {
      const oldName = ds.client;
      const newName = (document.getElementById("fRenameInput")?.value || "").trim();
      if (!newName || normalizeClientName(newName) === oldName) {
        closeModal();
        return;
      }
      const clean = normalizeClientName(newName);
      const oldKey = clientKey(oldName);
      const now = new Date().toISOString();
      state.pedidos.forEach((p) => { if (clientKey(p.persona) === oldKey) { p.persona = clean; p.updatedAt = now; } });
      state.pagos.forEach((p) => { if (clientKey(p.persona) === oldKey) { p.persona = clean; p.updatedAt = now; } });
      (state.clientes || []).forEach((c) => { if (clientKey(c.nombre) === oldKey) { c.nombre = clean; c.updatedAt = now; } });
      closeModal();
      await commitChange(`Renombrado: ${oldName} → ${clean}`);
      return;
    }
    case "wa-debt":
      sendWhatsAppDebt(ds.client);
      return;
    case "wa-receipt":
      sendWhatsAppReceipt(ds.id);
      return;
    case "wa-alert":
      await sendWhatsAppAlert(ds);
      return;
    case "toggle-alert-notified":
      markAlertNotified(ds.alertKey, null);
      await commitChange("Estado de alerta actualizado");
      return;
    case "open-stock": {
      const m = buildStockModalHtml(state, ds.id || null);
      openModal(m.title, m.html);
      return;
    }
    case "pick-stock-cat": {
      const c = getCatalogByCode(state, ds.code);
      if (!c) return;
      document.getElementById("fStkAcList").style.display = "none";
      document.getElementById("fStkCod").value = c.codigo;
      document.getElementById("fStkProd").value = c.nombre;
      document.getElementById("fStkLinea").value = c.linea || "Natura";
      document.getElementById("fStkCat").value = c.categoria || "Otros";
      document.getElementById("fStkAroma").value = c.aroma || "";
      const rev = c.precioRevista || 0;
      const may = rev > 0 ? calcMayorFromRevista(rev, state.config.descMayorPct) : (c.precioMayor || 0);
      const inter = rev > 0 ? calcIntermedio(may, rev, state.config.redondeo) : (c.precioIntermedio || 0);
      document.getElementById("fStkMay").value = may;
      document.getElementById("fStkInt").value = inter;
      document.getElementById("fStkRev").value = rev;
      return;
    }
    case "save-stock": {
      const editId = ds.id || "";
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
      return;
    }
    case "delete-stock": {
      const removed = state.stock.find((x) => x.id === ds.id);
      if (!removed) return;
      recordDeletion(state, ds.id);
      state.stock = state.stock.filter((x) => x.id !== ds.id);
      if (ds.fromModal === "1") closeModal();
      await commitChange("Eliminado del stock", {
        label: "Deshacer",
        onClick: async () => {
          state._deletedIds = (state._deletedIds || []).filter((x) => x !== removed.id);
          state.stock.unshift(removed);
          await commitChange("Producto restaurado");
        },
      });
      return;
    }
    case "open-sell-stock": {
      const m = buildSellStockModalHtml(state, ds.id);
      if (m) openModal(m.title, m.html);
      return;
    }
    case "confirm-sell-stock": {
      const s = state.stock.find((x) => x.id === ds.id);
      if (!s) return;
      const cliente = resolveCanonicalClientName(state, document.getElementById("fSellClient").value);
      const qty = Math.max(1, parseInt(document.getElementById("fSellQty").value, 10) || 1);
      const price = Math.max(0, parseInt(document.getElementById("fSellPrice").value, 10) || 0);
      const paid = document.getElementById("fSellPaid").value === "si";
      if (!cliente) return showToast("Indica el nombre del cliente.");
      if (qty > s.cantidad) return showToast("No hay suficientes unidades.");
      const now = new Date().toISOString();
      s.cantidad -= qty;
      s.updatedAt = now;
      const cyc = state.config.cicloActivo;
      state.pedidos.push({
        id: genId("PED"),
        ciclo: cyc,
        fecha: todayISO(),
        persona: cliente,
        tipo: "Cliente",
        codigo: s.codigo || "STOCK",
        producto: s.producto,
        categoria: s.categoria || "Otros",
        aroma: s.aroma || "",
        cantidad: qty,
        puntosUnit: 0,
        precioMayor: s.precioMayor || 0,
        precioIntermedio: price,
        precioRevista: s.precioRevista || price,
        estado: "Entregado",
        notas: "Vendido desde Stock en casa",
        updatedAt: now,
      });
      let paymentId = null;
      if (paid && price > 0) {
        paymentId = genId("PAG");
        state.pagos.push({
          id: paymentId,
          fecha: todayISO(),
          ciclo: cyc,
          persona: cliente,
          monto: price * qty,
          medio: "Efectivo",
          notas: `Venta desde stock (${s.producto})`,
          updatedAt: now,
        });
      }
      closeModal();
      await commitChange(
        `Venta registrada y stock descontado (-${qty})`,
        paymentId ? { label: "Comprobante", onClick: () => sendWhatsAppReceipt(paymentId) } : null
      );
      return;
    }
    case "open-import-catalog":
      importDraft = null;
      openImportCatalogModal();
      return;
    case "confirm-import-catalog":
      await confirmCatalogImport();
      return;
    case "open-cat-item": {
      const m = buildCatalogItemModalHtml(state, ds.code || null);
      openModal(m.title, m.html);
      return;
    }
    case "save-cat-item": {
      const origCode = ds.code || "";
      const codigo = document.getElementById("cCod").value.trim();
      const nombre = document.getElementById("cNom").value.trim();
      if (!codigo || !nombre) return showToast("Código y nombre son obligatorios.");
      const rec = {
        codigo,
        nombre,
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
        ciclo: state.config.cicloActivo,
        pagina: "",
        updatedAt: new Date().toISOString(),
      };
      const idx = state.catalogo.findIndex((x) => x.codigo === (origCode || codigo));
      if (idx >= 0) state.catalogo[idx] = rec;
      else state.catalogo.unshift(rec);
      await commitChange("Catálogo actualizado");
      openSettingsModal("catalogo");
      return;
    }
    case "delete-cat-item":
      openConfirmModal(
        "Eliminar del catálogo",
        `¿Seguro que deseas eliminar el código ${ds.code} del catálogo?`,
        "Eliminar",
        async () => {
          recordDeletion(state, ds.code);
          state.catalogo = state.catalogo.filter((x) => x.codigo !== ds.code);
          await commitChange("Producto eliminado");
          openSettingsModal("catalogo");
        }
      );
      return;
    case "open-cycle": {
      const m = buildCycleModalHtml(state, ds.cycle || null);
      openModal(m.title, m.html);
      return;
    }
    case "save-cycle": {
      const origName = ds.cycle || "";
      const nombre = document.getElementById("cyNom").value.trim();
      const fecha = document.getElementById("cyFec").value || todayISO();
      if (!nombre) return showToast("Escribe el nombre del ciclo.");
      const facRaw = document.getElementById("cyFac").value.trim();
      const rec = {
        id: nombre,
        nombre,
        anio: fecha.slice(0, 4),
        fecha,
        facturaNatura: facRaw ? parseInt(facRaw, 10) : null,
        gastoEnvio: parseInt(document.getElementById("cyEnv").value, 10) || 0,
        notas: document.getElementById("cyNot").value.trim(),
        updatedAt: new Date().toISOString(),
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
      return;
    }
    case "set-active-cycle":
      state.config.cicloActivo = ds.cycle;
      ui.cycleView = ds.cycle;
      await commitChange(`Ciclo activo: ${ds.cycle}`);
      openSettingsModal("ciclos");
      return;
    case "save-rules": {
      const prevDesc = state.config.descMayorPct;
      const prevRed = state.config.redondeo;
      state.config.minPuntos = Math.max(1, parseInt(document.getElementById("rMinPts").value, 10) || 70);
      state.config.descMayorPct = Math.max(0, Math.min(80, Number(document.getElementById("rDescMay").value) || 25));
      state.config.redondeo = Math.max(0, parseInt(document.getElementById("rRedond").value, 10) || 1000);
      state.config.envioDefault = Math.max(0, parseInt(document.getElementById("rEnvio").value, 10) || 15000);
      state.config.mesesRecompra = Math.max(1, parseInt(document.getElementById("rMeses").value, 10) || 3);
      state.config.diasCritico = Math.max(1, parseInt(document.getElementById("rCrit").value, 10) || 30);
      state.config.diasProximo = Math.max(1, parseInt(document.getElementById("rProx").value, 10) || 90);
      state.config.propietaria = document.getElementById("rProp").value.trim() || "Alma";
      state.config.datosPago = (document.getElementById("rDatosPago")?.value || "").trim();

      const includeActiveOrders = Boolean(document.getElementById("rRecalcOrders")?.checked);
      const pricingChanged = prevDesc !== state.config.descMayorPct || prevRed !== state.config.redondeo || includeActiveOrders;
      let msg = "Reglas actualizadas";
      if (pricingChanged) {
        const res = recalculatePricingForRules(state, { includeActiveOrders });
        msg = `Descuento ${state.config.descMayorPct}% aplicado · ${res.catalogUpdated} precios actualizados` +
          (res.ordersUpdated > 0 ? ` (+${res.ordersUpdated} pedidos)` : "");
      }
      closeModal();
      await commitChange(msg);
      return;
    }
  }
}

function handleInput(kind, el) {
  switch (kind) {
    case "ped-search": {
      ui.pedSearch = el.value;
      const wrap = document.getElementById("pedListWrap");
      if (wrap) wrap.innerHTML = renderPedidosListHtml(state, ui);
      return;
    }
    case "cobro-search": {
      ui.cobroSearch = el.value;
      const wrap = document.getElementById("cobroListWrap");
      if (wrap) wrap.innerHTML = renderCobrosListHtml(state, ui);
      return;
    }
    case "stock-search": {
      ui.stockSearch = el.value;
      const wrap = document.getElementById("stockListWrap");
      if (wrap) wrap.innerHTML = renderStockListHtml(state, ui);
      return;
    }
    case "alerta-search": {
      ui.alertaSearch = el.value;
      const wrap = document.getElementById("alertaListWrap");
      if (wrap) wrap.innerHTML = renderAlertasListHtml(state, ui);
      return;
    }
    case "cat-search": {
      ui.catSearch = el.value;
      const wrap = document.getElementById("catListWrap");
      if (wrap) wrap.innerHTML = renderCatalogListHtml(state, ui);
      return;
    }
    case "rules-preview": {
      const desc = Math.max(0, Math.min(80, Number(document.getElementById("rDescMay")?.value) || 0));
      const red = Math.max(0, parseInt(document.getElementById("rRedond")?.value, 10) || 1000);
      const box = document.getElementById("rPricePreview");
      if (box) box.innerHTML = buildRulesPreviewText(desc, red);
      return;
    }
    case "order-code-lookup": {
      const code = el.value.trim();
      if (code.length >= 4) {
        const hit = getCatalogByCode(state, code);
        if (hit) applyCatalogItemToOrderForm(hit);
      }
      return;
    }
    case "order-preview":
      updateOrderPreview();
      return;
    case "order-price": {
      const may = Number(document.getElementById("fPedMayor").value) || 0;
      const rev = Number(document.getElementById("fPedRev").value) || 0;
      if (rev > 0) document.getElementById("fPedInter").value = calcIntermedio(may, rev, state.config.redondeo);
      updateOrderPreview();
      return;
    }
    case "order-price-rev": {
      const rev = Number(document.getElementById("fPedRev").value) || 0;
      if (rev > 0) {
        const may = calcMayorFromRevista(rev, state.config.descMayorPct);
        document.getElementById("fPedMayor").value = may;
        document.getElementById("fPedInter").value = calcIntermedio(may, rev, state.config.redondeo);
      }
      updateOrderPreview();
      return;
    }
    case "order-prod-search": {
      const box = document.getElementById("fPedAcList");
      const q = el.value.trim().toLowerCase();
      if (q.length < 2) { box.style.display = "none"; return; }
      const hits = state.catalogo.filter((c) =>
        c.codigo.toLowerCase().includes(q) || c.nombre.toLowerCase().includes(q) || (c.aroma || "").toLowerCase().includes(q)
      ).slice(0, 12);
      if (!hits.length) { box.style.display = "none"; return; }
      box.innerHTML = hits.map((c) => {
        const rev = c.precioRevista || 0;
        const may = rev > 0 ? calcMayorFromRevista(rev, state.config.descMayorPct) : (c.precioMayor || 0);
        const inter = rev > 0 ? calcIntermedio(may, rev, state.config.redondeo) : (c.precioIntermedio || 0);
        return `
        <div class="ac-item" data-action="pick-order-cat" data-code="${esc(c.codigo)}">
          <div class="ac-name">${esc(c.codigo)} · ${esc(c.nombre)} ${c.enPromo && c.vigente ? '<span class="badge badge-green">Promo</span>' : ""}</div>
          <div class="ac-sub">${c.puntos} pts · Costo ${fmtCOP(may)} → Interm. ${fmtCOP(inter)} → Rev. ${fmtCOP(rev)}</div>
        </div>
      `;
      }).join("");
      box.style.display = "block";
      return;
    }
    case "stock-cat-search": {
      const box = document.getElementById("fStkAcList");
      const q = el.value.trim().toLowerCase();
      if (q.length < 2) { box.style.display = "none"; return; }
      const hits = state.catalogo.filter((c) => c.codigo.toLowerCase().includes(q) || c.nombre.toLowerCase().includes(q)).slice(0, 10);
      if (!hits.length) { box.style.display = "none"; return; }
      box.innerHTML = hits.map((c) => {
        const rev = c.precioRevista || 0;
        const may = rev > 0 ? calcMayorFromRevista(rev, state.config.descMayorPct) : (c.precioMayor || 0);
        const inter = rev > 0 ? calcIntermedio(may, rev, state.config.redondeo) : (c.precioIntermedio || 0);
        return `
        <div class="ac-item" data-action="pick-stock-cat" data-code="${esc(c.codigo)}">
          <div class="ac-name">${esc(c.codigo)} · ${esc(c.nombre)}</div>
          <div class="ac-sub">Costo ${fmtCOP(may)} → Interm. ${fmtCOP(inter)} → Rev. ${fmtCOP(rev)}</div>
        </div>
      `;
      }).join("");
      box.style.display = "block";
      return;
    }
    case "stock-price": {
      const may = Number(document.getElementById("fStkMay").value) || 0;
      const rev = Number(document.getElementById("fStkRev").value) || 0;
      if (rev > 0) document.getElementById("fStkInt").value = calcIntermedio(may, rev, state.config.redondeo);
      return;
    }
    case "stock-price-rev": {
      const rev = Number(document.getElementById("fStkRev").value) || 0;
      if (rev > 0) {
        const may = calcMayorFromRevista(rev, state.config.descMayorPct);
        document.getElementById("fStkMay").value = may;
        document.getElementById("fStkInt").value = calcIntermedio(may, rev, state.config.redondeo);
      }
      return;
    }
    case "cat-price-rev": {
      const rev = Number(document.getElementById("cRev").value) || 0;
      if (rev > 0) {
        const may = calcMayorFromRevista(rev, state.config.descMayorPct);
        document.getElementById("cMay").value = may;
        document.getElementById("cInt").value = calcIntermedio(may, rev, state.config.redondeo);
      }
      return;
    }
    case "cat-price-may": {
      const may = Number(document.getElementById("cMay").value) || 0;
      const rev = Number(document.getElementById("cRev").value) || 0;
      if (rev > 0) document.getElementById("cInt").value = calcIntermedio(may, rev, state.config.redondeo);
      return;
    }
  }
}

async function handleChange(kind, el) {
  switch (kind) {
    case "set-cycle":
      ui.cycleView = el.value;
      renderAll();
      return;
    case "set-alerta-cat":
      ui.alertaCat = el.value;
      renderAll();
      return;
    case "order-tipo":
      if (el.value === "Propio Alma") {
        document.getElementById("fPedPersona").value = state.config.propietaria;
      }
      updateOrderPreview();
      return;
    case "drive-auto": {
      const autoSync = el.value === "1";
      saveSyncCfg({ autoSync });
      updateSyncPill();
      showToast(autoSync ? "Auto-guardado activado" : "Modo manual activado");
      return;
    }
    case "toggle-natura-check": {
      const cyc = el.dataset.cycle;
      const key = el.dataset.key;
      const current = new Set(loadNaturaChecked(cyc));
      if (el.checked) current.add(key);
      else current.delete(key);
      saveNaturaChecked(cyc, Array.from(current));
      openNaturaChecklist(cyc);
      return;
    }
    case "import-json": {
      const file = el.files && el.files[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        if (!parsed.pedidos || !parsed.catalogo) throw new Error("Archivo inválido");
        openConfirmModal(
          "Restaurar respaldo",
          `Se cargarán ${parsed.pedidos.length} pedidos y ${parsed.catalogo.length} productos reemplazando los datos actuales.`,
          "Restaurar",
          async () => {
            state = ensureStateDefaults(parsed);
            ui.cycleView = state.config.cicloActivo;
            await saveStateLocal(state);
            renderAll();
            if (serverStatus.available && serverStatus.authenticated && serverStatus.driveReady && navigator.onLine) {
              showToast("Respaldo cargado. Subiendo a Google Drive...");
              await pushToDrive(false, { force: true, sendFullCatalog: true });
            } else {
              showToast("Respaldo restaurado localmente");
            }
          }
        );
      } catch (err) {
        showToast("Error al importar: " + err.message);
      }
      return;
    }
    case "parse-catalog-pdf":
      await handleCatalogFileImport(el.files && el.files[0], "pdf");
      return;
    case "parse-catalog-csv":
      await handleCatalogFileImport(el.files && el.files[0], "csv");
      return;
  }
}

function bindEvents() {
  document.addEventListener("click", (e) => {
    if (e.target.id === "toastAction" && typeof toastActionFn === "function") {
      const fn = toastActionFn;
      toastActionFn = null;
      document.getElementById("toast")?.classList.add("hidden");
      fn();
      return;
    }
    if (e.target.id === "modalBackdrop") {
      closeModal();
      return;
    }
    const target = e.target.closest("[data-action]");
    if (!target) return;
    handleAction(target.dataset.action, target);
  });

  document.addEventListener("input", (e) => {
    const target = e.target.closest("[data-input]");
    if (!target) return;
    handleInput(target.dataset.input, target);
  });

  document.addEventListener("change", (e) => {
    const target = e.target.closest("[data-change]");
    if (!target) return;
    handleChange(target.dataset.change, target);
  });

  const authForm = document.getElementById("authForm");
  if (authForm) {
    authForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const inp = document.getElementById("authPinInput");
      const err = document.getElementById("authError");
      const btn = document.getElementById("authSubmitBtn");
      const pin = (inp?.value || "").trim();
      if (!pin) return;
      if (btn) { btn.disabled = true; btn.textContent = "Verificando..."; }
      if (err) err.classList.add("hidden");
      try {
        const { ok, json } = await apiLogin(pin);
        if (!ok) throw new Error(json.error || "Clave incorrecta.");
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
    });
  }

  window.addEventListener("online", async () => {
    await checkServerAuth();
    const cfg = getSyncCfg();
    if (serverStatus.available && serverStatus.authenticated && serverStatus.driveReady && cfg.autoSync && cfg.pendingSync) {
      pushToDrive(true);
    }
  });
  window.addEventListener("offline", () => updateSyncPill());
}

async function init() {
  bindEvents();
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
}

init();
