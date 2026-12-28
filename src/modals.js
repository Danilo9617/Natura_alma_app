import {
  buildNaturaOrderChecklist,
  computeClientBalances,
  getCatalogByCode,
  getClientProfile,
  getCycleObj,
  getTopClients,
  getUniqueClients,
} from "./metrics.js";
import { getSyncCfg } from "./state.js";
import {
  calcIntermedio,
  calcMayorFromRevista,
  CATEGORIES,
  clientKey,
  esc,
  fmtCOP,
  ICO,
  todayISO,
} from "./utils.js";

export function buildOrderModalHtml(state, ui, editId = null, prefill = null) {
  const existing = editId ? state.pedidos.find((p) => p.id === editId) : null;
  const p = existing || {
    ciclo: (prefill && prefill.ciclo) || ui.cycleView || state.config.cicloActivo,
    persona: (prefill && prefill.persona) || "",
    tipo: (prefill && prefill.tipo) || "Cliente",
    codigo: (prefill && prefill.codigo) || "",
    producto: "",
    categoria: "Otros",
    aroma: "",
    cantidad: 1,
    puntosUnit: 0,
    precioMayor: 0,
    precioIntermedio: 0,
    precioRevista: 0,
    estado: "En preparación",
    notas: "",
  };
  if (!existing && p.codigo) {
    const c = getCatalogByCode(state, p.codigo);
    if (c) {
      p.producto = c.nombre;
      p.categoria = c.categoria;
      p.aroma = c.aroma;
      p.puntosUnit = c.puntos;
      p.precioRevista = c.precioRevista;
      p.precioMayor = c.precioRevista > 0
        ? calcMayorFromRevista(c.precioRevista, state.config.descMayorPct)
        : (c.precioMayor || 0);
      p.precioIntermedio = c.precioRevista > 0
        ? calcIntermedio(p.precioMayor, c.precioRevista, state.config.redondeo)
        : (c.precioIntermedio || 0);
    }
  }

  const cycOptions = state.ciclos.map((c) =>
    `<option value="${esc(c.nombre)}" ${c.nombre === p.ciclo ? "selected" : ""}>${esc(c.nombre)}</option>`
  ).join("");
  const clientsList = getUniqueClients(state).map((n) => `<option value="${esc(n)}"></option>`).join("");
  const topClients = getTopClients(state, 8);

  return {
    title: existing ? "Editar Pedido" : "Nuevo Pedido",
    html: `
      <div class="grid-2">
        <div class="field"><label>Ciclo</label><select id="fPedCiclo">${cycOptions}</select></div>
        <div class="field"><label>Tipo</label>
          <select id="fPedTipo" data-change="order-tipo">
            <option value="Cliente" ${p.tipo !== "Propio Alma" ? "selected" : ""}>Cliente</option>
            <option value="Propio Alma" ${p.tipo === "Propio Alma" ? "selected" : ""}>Propio ${esc(state.config.propietaria)}</option>
          </select>
        </div>
      </div>

      <div class="field">
        <label>Persona que hace el pedido</label>
        ${topClients.length ? `
          <div class="quick-chips">
            ${topClients.map((n) => `<button type="button" class="quick-chip ${clientKey(n) === clientKey(p.persona) ? "active" : ""}" data-action="pick-quick-client" data-target="fPedPersona" data-client="${esc(n)}">${esc(n)}</button>`).join("")}
          </div>` : ""}
        <input id="fPedPersona" list="dlClients" placeholder="Ej: María, Laura, Carolina..." value="${esc(p.persona)}" />
        <datalist id="dlClients">${clientsList}</datalist>
      </div>

      <div class="field ac-wrap">
        <label>Buscar producto en catálogo (${state.catalogo.length})</label>
        <input id="fPedSearch" type="search" placeholder="Escribe código o nombre..." value="${esc(p.codigo ? `${p.codigo} — ${p.producto}` : "")}" data-input="order-prod-search" autocomplete="off" />
        <div id="fPedAcList" class="ac-list" style="display:none;"></div>
      </div>

      <div class="grid-2">
        <div class="field"><label>Código Natura (autocompleta)</label><input id="fPedCodigo" value="${esc(p.codigo)}" placeholder="Ej: 147407" data-input="order-code-lookup" /></div>
        <div class="field"><label>Puntos unitarios</label><input id="fPedPuntos" type="number" min="0" value="${p.puntosUnit}" data-input="order-preview" /></div>
      </div>

      <div class="field"><label>Nombre del producto</label><input id="fPedProducto" value="${esc(p.producto)}" placeholder="Nombre completo" /></div>

      <input id="fPedCat" type="hidden" value="${esc(p.categoria)}" />
      <input id="fPedAroma" type="hidden" value="${esc(p.aroma)}" />

      <div class="grid-2">
        <div class="field">
          <label>Cantidad</label>
          <div class="qty-stepper">
            <button type="button" data-action="step-input" data-target="fPedQty" data-delta="-1">−</button>
            <input id="fPedQty" type="number" min="1" value="${p.cantidad}" data-input="order-preview" />
            <button type="button" data-action="step-input" data-target="fPedQty" data-delta="1">+</button>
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
        <strong>Mi costo</strong> (${state.config.descMayorPct}% desc. consultora) → <strong>Intermedio</strong> (cobro al cliente) → <strong>Revista</strong> (público).
      </div>

      <div class="grid-3">
        <div class="field"><label style="color:var(--sage);">Mi costo (bajo)</label><input id="fPedMayor" type="number" min="0" step="100" value="${p.precioMayor}" data-input="order-price" /></div>
        <div class="field"><label style="color:var(--terracotta);">Intermedio</label><input id="fPedInter" type="number" min="0" step="500" value="${p.precioIntermedio}" data-input="order-preview" /></div>
        <div class="field"><label>Revista</label><input id="fPedRev" type="number" min="0" step="100" value="${p.precioRevista}" data-input="order-price-rev" /></div>
      </div>

      <div id="fPedPreview" class="card" style="background:var(--surface-soft);padding:10px 12px;margin-bottom:12px;"></div>

      <div class="field"><label>Notas (opcional)</label><input id="fPedNotas" value="${esc(p.notas)}" placeholder="Aroma, tono, promo..." /></div>

      <div class="row">
        ${existing ? `<button class="btn btn-danger" data-action="delete-order" data-id="${esc(existing.id)}" data-from-modal="1">Eliminar</button>` : ""}
        ${!existing ? `<button class="btn btn-soft grow" data-action="save-order-next">Guardar y +1</button>` : ""}
        <button class="btn btn-primary grow" data-action="save-order" data-id="${existing ? esc(existing.id) : ""}">Guardar pedido</button>
      </div>
    `,
  };
}

export function buildPaymentModalHtml(state, persona = "", montoSug = "", ciclo = "") {
  const balances = computeClientBalances(state);
  const clientsList = getUniqueClients(state).map((n) => `<option value="${esc(n)}"></option>`).join("");
  const debtorsFirst = balances.filter((c) => c.saldo > 0).map((c) => c.nombre);
  const quickClients = Array.from(new Set([...debtorsFirst, ...getTopClients(state, 8)])).slice(0, 8);
  const cyc = ciclo || state.config.cicloActivo;
  const cycOptions = state.ciclos.map((c) =>
    `<option value="${esc(c.nombre)}" ${c.nombre === cyc ? "selected" : ""}>${esc(c.nombre)}</option>`
  ).join("");

  const curBal = persona ? balances.find((b) => clientKey(b.nombre) === clientKey(persona)) : null;
  const owed = curBal?.saldo || Number(montoSug) || 0;

  return {
    title: "Registrar Pago / Abono",
    html: `
      <div class="field">
        <label>Cliente</label>
        ${quickClients.length ? `
          <div class="quick-chips">
            ${quickClients.map((n) => `<button type="button" class="quick-chip ${clientKey(n) === clientKey(persona) ? "active" : ""}" data-action="pick-payment-client" data-client="${esc(n)}">${esc(n)}</button>`).join("")}
          </div>` : ""}
        <input id="fPagPersona" list="dlPagClients" value="${esc(persona)}" placeholder="Nombre del cliente" />
        <datalist id="dlPagClients">${clientsList}</datalist>
      </div>
      <div id="fPagQuickAmts" class="quick-chips" style="${owed > 0 ? "" : "display:none;"}">
        ${owed > 0 ? `
          <button type="button" class="quick-chip" data-action="set-payment-amount" data-amount="${owed}">Total ${fmtCOP(owed)}</button>
          <button type="button" class="quick-chip" data-action="set-payment-amount" data-amount="${Math.round(owed / 2000) * 1000}">Mitad ${fmtCOP(Math.round(owed / 2000) * 1000)}</button>
        ` : ""}
      </div>
      <div class="grid-2">
        <div class="field"><label>Monto pagado (COP)</label><input id="fPagMonto" type="number" min="0" step="500" value="${esc(montoSug)}" placeholder="Ej: 115000" /></div>
        <div class="field"><label>Fecha pago</label><input id="fPagFecha" type="date" value="${todayISO()}" /></div>
      </div>
      <div class="grid-2">
        <div class="field"><label>Ciclo</label><select id="fPagCiclo">${cycOptions}</select></div>
        <div class="field"><label>Medio de pago</label>
          <select id="fPagMedio"><option>Nequi</option><option>Efectivo</option><option>Daviplata</option><option>Transferencia</option><option>Otro</option></select>
        </div>
      </div>
      <div class="field"><label>Notas</label><input id="fPagNotas" placeholder="Abono parcial, pago completo..." /></div>
      <button class="btn btn-green btn-block" data-action="save-payment" data-id="">Guardar pago</button>
    `,
  };
}

export function buildEditPaymentModalHtml(state, id) {
  const pg = state.pagos.find((x) => x.id === id);
  if (!pg) return null;
  const cycOptions = state.ciclos.map((c) =>
    `<option value="${esc(c.nombre)}" ${c.nombre === pg.ciclo ? "selected" : ""}>${esc(c.nombre)}</option>`
  ).join("");
  return {
    title: "Editar Pago",
    html: `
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
        <button class="btn btn-danger" data-action="delete-payment" data-id="${esc(pg.id)}" data-from-modal="1">Eliminar</button>
        <button class="btn btn-green grow" data-action="save-payment" data-id="${esc(pg.id)}">Actualizar pago</button>
      </div>
    `,
  };
}

export function buildClientDetailModalHtml(state, nombre) {
  const key = clientKey(nombre);
  const bal = computeClientBalances(state).find((c) => clientKey(c.nombre) === key);
  const profile = getClientProfile(state, nombre) || { nombre, telefono: "", notas: "" };
  const peds = state.pedidos.filter((p) => clientKey(p.persona) === key && p.estado !== "Cancelado").slice().reverse();
  const pags = state.pagos.filter((p) => clientKey(p.persona) === key).slice().reverse();
  const displayName = bal?.nombre || nombre;

  return {
    title: displayName,
    html: `
      <div class="card" style="background:var(--surface-soft);">
        <div class="fin-line"><span>Total histórico cobrado</span><strong>${fmtCOP(bal?.totalCobrado || 0)}</strong></div>
        <div class="fin-line"><span>Total pagado</span><strong style="color:var(--sage);">${fmtCOP(bal?.totalPagado || 0)}</strong></div>
        ${(bal?.saldoFavor || 0) > 0
          ? `<div class="fin-line"><span>Saldo a favor</span><strong style="color:var(--plum);">${fmtCOP(bal.saldoFavor)}</strong></div>`
          : `<div class="fin-line"><span>Saldo pendiente</span><strong style="color:${(bal?.saldo || 0) > 0 ? "var(--rose)" : "var(--sage)"};">${fmtCOP(bal?.saldo || 0)}</strong></div>`}
      </div>

      <div class="row" style="margin-bottom:14px;">
        ${(bal?.saldo || 0) > 0 ? `<button class="btn btn-wa grow" data-action="wa-debt" data-client="${esc(displayName)}">${ICO.wa} Cobrar</button>` : ""}
        ${(bal?.saldo || 0) > 0 ? `<button class="btn btn-green grow" data-action="open-payment" data-client="${esc(displayName)}" data-amount="${bal.saldo}" data-cycle="${esc(state.config.cicloActivo)}">${ICO.plus} Pagar</button>` : ""}
        <button class="btn btn-soft" data-action="open-rename-client" data-client="${esc(displayName)}">${ICO.edit} Renombrar</button>
      </div>

      <div class="card" style="margin-bottom:14px;">
        <div class="card-title">Contacto WhatsApp</div>
        <div class="row">
          <input id="fCliTel" type="tel" placeholder="Ej: 3001234567" value="${esc(profile.telefono || "")}" class="grow" />
          <button class="btn btn-primary btn-sm" data-action="save-client-phone" data-client="${esc(displayName)}">Guardar</button>
        </div>
      </div>

      <div class="card-title">Pedidos (${peds.length})</div>
      ${peds.slice(0, 30).map((p) => `
        <div class="fin-line" style="cursor:pointer;" data-action="open-order" data-id="${esc(p.id)}">
          <div><strong>${esc(p.ciclo)}</strong> · ${esc(p.producto)}<div class="item-meta">Cant: ${p.cantidad} · ${fmtCOP(p.precioIntermedio)} c/u</div></div>
          <strong>${fmtCOP(p.precioIntermedio * p.cantidad)}</strong>
        </div>
      `).join("")}

      <div class="card-title" style="margin-top:16px;">Pagos (${pags.length})</div>
      ${pags.length === 0 ? `<div class="item-meta">Sin pagos registrados aún.</div>` : pags.slice(0, 20).map((pg) => `
        <div class="fin-line" style="cursor:pointer;" data-action="open-edit-payment" data-id="${esc(pg.id)}">
          <div><strong>${esc(pg.ciclo)}</strong> · ${esc(pg.fecha)} (${esc(pg.medio)})</div>
          <strong style="color:var(--sage);">${fmtCOP(pg.monto)}</strong>
        </div>
      `).join("")}
    `,
  };
}

export function buildRenameClientModalHtml(oldName) {
  return {
    title: "Renombrar cliente",
    html: `
      <div class="field">
        <label>Nuevo nombre para ${esc(oldName)}</label>
        <input id="fRenameInput" value="${esc(oldName)}" />
      </div>
      <div class="row">
        <button class="btn btn-soft grow" data-action="close-modal">Cancelar</button>
        <button class="btn btn-primary grow" data-action="confirm-rename-client" data-client="${esc(oldName)}">Guardar nombre</button>
      </div>
    `,
  };
}

export function buildNaturaChecklistModalHtml(state, cicloNombre, checkedKeys = []) {
  const items = buildNaturaOrderChecklist(state, cicloNombre);
  const checkedSet = new Set(checkedKeys);
  const totalPts = items.reduce((a, x) => a + x.puntosTotal, 0);
  const totalUds = items.reduce((a, x) => a + x.cantidad, 0);
  const totalCosto = items.reduce((a, x) => a + x.costoTotal, 0);
  const doneCount = items.filter((x) => checkedSet.has(x.key)).length;
  const minPts = Number(state.config.minPuntos) || 70;

  return {
    title: `Montar en Natura · ${cicloNombre}`,
    html: items.length === 0 ? `
      <div class="empty-card">
        <h3>Sin productos en ${esc(cicloNombre)}</h3>
        <p>Agrega pedidos en este ciclo para ver la lista consolidada por código.</p>
      </div>
    ` : `
      <div class="card" style="background:var(--surface-soft);">
        <div class="fin-line"><span>Total puntos</span><strong style="color:${totalPts >= minPts ? "var(--sage)" : "var(--rose)"};">${totalPts} / ${minPts} pts</strong></div>
        <div class="fin-line"><span>Códigos / Unidades</span><strong>${items.length} cód. · ${totalUds} uds</strong></div>
        <div class="fin-line"><span>Mi costo estimado</span><strong>${fmtCOP(totalCosto)}</strong></div>
        <div class="fin-line"><span>Avance en carrito Natura</span><strong>${doneCount} / ${items.length}</strong></div>
      </div>

      <button class="btn btn-dark btn-block" style="margin-bottom:12px;" data-action="copy-natura-checklist" data-cycle="${esc(cicloNombre)}">${ICO.file} Copiar lista de códigos</button>

      <div class="card">
        ${items.map((x) => {
          const isDone = checkedSet.has(x.key);
          return `
            <label class="check-row ${isDone ? "done" : ""}">
              <input type="checkbox" ${isDone ? "checked" : ""} data-change="toggle-natura-check" data-cycle="${esc(cicloNombre)}" data-key="${esc(x.key)}" />
              <div class="grow">
                <div class="item-title"><span class="code-tag">${esc(x.codigo)}</span><strong>${x.cantidad}x</strong> ${esc(x.producto)}</div>
                <div class="item-meta">${x.puntosTotal} pts · ${esc(x.personas.join(", "))}</div>
              </div>
            </label>
          `;
        }).join("")}
      </div>
    `,
  };
}

export function buildStockModalHtml(state, editId = null, prefill = null) {
  const s = editId ? state.stock.find((x) => x.id === editId) : Object.assign({
    codigo: "", producto: "", linea: "Tododia", categoria: "Crema Corporal", aroma: "",
    cantidad: 1, precioMayor: 0, precioIntermedio: 0, precioRevista: 0, fechaVencimiento: "", notas: "",
  }, prefill || {});

  return {
    title: editId ? "Editar Stock" : "Agregar al Stock",
    html: `
      <div class="field ac-wrap">
        <label>Buscar en catálogo (autocompletar)</label>
        <input id="fStkSearch" type="search" placeholder="Código o nombre..." data-input="stock-cat-search" autocomplete="off" />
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
          <select id="fStkCat">${CATEGORIES.map((c) => `<option ${c === s.categoria ? "selected" : ""}>${c}</option>`).join("")}</select>
        </div>
      </div>
      <div class="grid-2">
        <div class="field"><label>Aroma (opcional)</label><input id="fStkAroma" value="${esc(s.aroma || "")}" /></div>
        <div class="field"><label>Fecha de vencimiento</label><input id="fStkVenc" type="date" value="${esc(s.fechaVencimiento || "")}" /></div>
      </div>
      <div class="grid-3">
        <div class="field"><label style="color:var(--sage);">Mi costo (bajo)</label><input id="fStkMay" type="number" min="0" value="${s.precioMayor || 0}" data-input="stock-price" /></div>
        <div class="field"><label style="color:var(--terracotta);">Intermedio</label><input id="fStkInt" type="number" min="0" value="${s.precioIntermedio || 0}" /></div>
        <div class="field"><label>Revista</label><input id="fStkRev" type="number" min="0" value="${s.precioRevista || 0}" data-input="stock-price-rev" /></div>
      </div>
      <div class="field"><label>Notas / Lote</label><input id="fStkNotas" value="${esc(s.notas || "")}" /></div>
      <div class="row">
        ${editId ? `<button class="btn btn-danger" data-action="delete-stock" data-id="${esc(editId)}" data-from-modal="1">Eliminar</button>` : ""}
        <button class="btn btn-primary grow" data-action="save-stock" data-id="${editId ? esc(editId) : ""}">Guardar en stock</button>
      </div>
    `,
  };
}

export function buildSellStockModalHtml(state, stockId) {
  const s = state.stock.find((x) => x.id === stockId);
  if (!s) return null;
  const clientsList = getUniqueClients(state).map((n) => `<option value="${esc(n)}"></option>`).join("");
  const topClients = getTopClients(state, 6);
  return {
    title: "Vender desde Stock",
    html: `
      <div class="card" style="background:var(--surface-soft);">
        <strong>${esc(s.producto)}</strong>
        <div class="item-meta">Disponible: <strong>${s.cantidad} ud(s)</strong></div>
      </div>
      <div class="field">
        <label>¿A quién se lo vendes?</label>
        ${topClients.length ? `
          <div class="quick-chips">
            ${topClients.map((n) => `<button type="button" class="quick-chip" data-action="pick-quick-client" data-target="fSellClient" data-client="${esc(n)}">${esc(n)}</button>`).join("")}
          </div>` : ""}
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
      <button class="btn btn-green btn-block" data-action="confirm-sell-stock" data-id="${esc(s.id)}">Confirmar venta y descontar stock</button>
    `,
  };
}

export function renderCatalogListHtml(state, ui) {
  const q = ui.catSearch.trim().toLowerCase();
  const list = q
    ? state.catalogo.filter((c) => c.codigo.toLowerCase().includes(q) || c.nombre.toLowerCase().includes(q) || (c.aroma || "").toLowerCase().includes(q))
    : state.catalogo.slice(0, 40);
  if (!list.length) return `<div class="empty-card"><h3>Sin resultados</h3><p>No se encontró ese código o producto.</p></div>`;
  return list.slice(0, 50).map((c) => `
    <div class="item-card" style="padding:10px 12px;">
      <div class="row" style="justify-content:space-between;align-items:flex-start;">
        <div class="grow">
          <div class="item-title" style="font-size:13.5px;"><span class="code-tag">${esc(c.codigo)}</span>${esc(c.nombre)} ${c.enPromo && c.vigente ? '<span class="badge badge-green">Promo</span>' : ""}</div>
          <div class="item-meta">${c.puntos} pts · Costo ${fmtCOP(c.precioMayor)} → Interm. ${fmtCOP(c.precioIntermedio)} → Rev. ${fmtCOP(c.precioRevista)}</div>
        </div>
        <button class="btn btn-soft btn-sm" data-action="open-cat-item" data-code="${esc(c.codigo)}">${ICO.edit}</button>
      </div>
    </div>
  `).join("");
}

export function buildRulesPreviewText(descPct, redondeo) {
  const sampleRev = 50000;
  const may = calcMayorFromRevista(sampleRev, descPct);
  const inter = calcIntermedio(may, sampleRev, redondeo);
  return `Ejemplo con Revista ${fmtCOP(sampleRev)}: Mi costo <strong>${fmtCOP(may)}</strong> (-${descPct}%) → Intermedio <strong>${fmtCOP(inter)}</strong>`;
}

export function buildSettingsModalHtml(state, ui, serverStatus) {
  const t = ui.settingsTab;
  let body = `
    <div class="tab-pills">
      <button class="tab-pill ${t === "drive" ? "active" : ""}" data-action="settings-tab" data-sub="drive">Drive</button>
      <button class="tab-pill ${t === "catalogo" ? "active" : ""}" data-action="settings-tab" data-sub="catalogo">Catálogo</button>
      <button class="tab-pill ${t === "ciclos" ? "active" : ""}" data-action="settings-tab" data-sub="ciclos">Ciclos</button>
      <button class="tab-pill ${t === "reglas" ? "active" : ""}" data-action="settings-tab" data-sub="reglas">Reglas</button>
    </div>
  `;

  if (t === "drive") {
    const cfg = getSyncCfg();
    const statusBadge = !serverStatus.available
      ? `<span class="badge badge-gray">Modo local</span>`
      : !serverStatus.configured || !serverStatus.driveReady
        ? `<span class="badge badge-amber">Faltan variables</span>`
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
          Credenciales protegidas en variables Secret del servidor con control de conflictos (rev ${state.rev || 0}).
        </div>
        ${cfg.spreadsheetTitle ? `<div class="fin-line"><span>Hoja conectada</span><strong>${esc(cfg.spreadsheetTitle)}</strong></div>` : ""}
        ${cfg.lastSync ? `<div class="fin-line"><span>Última sincronización</span><strong>${new Date(cfg.lastSync).toLocaleString("es-CO")}</strong></div>` : ""}
      </div>

      <div class="field">
        <label>Sincronización automática con Google Drive</label>
        <select id="fDriveAuto" data-change="drive-auto">
          <option value="1" ${cfg.autoSync ? "selected" : ""}>Activada (guarda cada cambio automáticamente)</option>
          <option value="0" ${!cfg.autoSync ? "selected" : ""}>Manual</option>
        </select>
      </div>

      <div class="grid-2" style="margin-bottom:10px;">
        <button class="btn btn-green" data-action="push-drive">${ICO.upload} Subir a Drive</button>
        <button class="btn btn-soft" data-action="pull-drive">${ICO.download} Bajar de Drive</button>
      </div>

      ${serverStatus.available && serverStatus.configured ? `
        <button class="btn btn-danger btn-block" style="margin-bottom:14px;" data-action="${serverStatus.authenticated ? "logout" : "open-auth"}">
          ${serverStatus.authenticated ? "Cerrar sesión (bloquear dispositivo)" : "Iniciar sesión"}
        </button>
      ` : ""}

      <div class="card">
        <div class="card-title">Exportar y Respaldos</div>
        <div class="grid-2" style="margin-bottom:8px;">
          <button class="btn btn-soft btn-sm" data-action="export-excel">${ICO.download} Excel (.xls)</button>
          <button class="btn btn-soft btn-sm" data-action="export-json">${ICO.download} Respaldo JSON</button>
        </div>
        <label class="btn btn-soft btn-sm btn-block" style="cursor:pointer;">
          ${ICO.upload} Restaurar respaldo JSON
          <input type="file" accept=".json" style="display:none;" data-change="import-json" />
        </label>
      </div>
    `;
  } else if (t === "catalogo") {
    body += `
      <button class="btn btn-dark btn-block" style="margin-bottom:10px;" data-action="open-import-catalog">${ICO.file} Importar revista nueva (PDF o CSV)</button>
      <div class="row" style="margin-bottom:10px;">
        <div class="search-box grow" style="margin-bottom:0;">
          ${ICO.search}
          <input type="search" placeholder="Buscar en ${state.catalogo.length} productos..." value="${esc(ui.catSearch)}" data-input="cat-search" />
        </div>
        <button class="btn btn-primary btn-sm" data-action="open-cat-item">${ICO.plus} Nuevo</button>
      </div>
      <div id="catListWrap">${renderCatalogListHtml(state, ui)}</div>
    `;
  } else if (t === "ciclos") {
    body += `
      <button class="btn btn-primary btn-block" style="margin-bottom:12px;" data-action="open-cycle">${ICO.plus} Crear nuevo ciclo</button>
      ${state.ciclos.map((c) => `
        <div class="item-card" style="padding:10px 12px;">
          <div class="row" style="justify-content:space-between;">
            <div>
              <div class="item-title">${esc(c.nombre)} ${c.nombre === state.config.cicloActivo ? '<span class="badge badge-green">Activo</span>' : ""}</div>
              <div class="item-meta">${esc(c.fecha)} · Envío ${fmtCOP(c.gastoEnvio)}${c.facturaNatura ? ` · Fact. ${fmtCOP(c.facturaNatura)}` : ""}</div>
            </div>
            <div class="row">
              ${c.nombre !== state.config.cicloActivo ? `<button class="btn btn-soft btn-sm" data-action="set-active-cycle" data-cycle="${esc(c.nombre)}">Activar</button>` : ""}
              <button class="btn btn-soft btn-sm" data-action="open-cycle" data-cycle="${esc(c.nombre)}">${ICO.edit}</button>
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
        <div class="field"><label>% Desc. consultora</label><input id="rDescMay" type="number" min="0" max="80" step="1" value="${cfg.descMayorPct}" data-input="rules-preview" /></div>
      </div>
      <div id="rPricePreview" class="info-box">${buildRulesPreviewText(cfg.descMayorPct, cfg.redondeo)}</div>
      <label class="check-inline">
        <input id="rRecalcOrders" type="checkbox" checked />
        <span>Recalcular también pedidos "En preparación" de ${esc(cfg.cicloActivo)}</span>
      </label>
      <div class="grid-2">
        <div class="field"><label>Redondeo Intermedio</label><input id="rRedond" type="number" step="500" value="${cfg.redondeo}" data-input="rules-preview" /></div>
        <div class="field"><label>Envío por defecto (COP)</label><input id="rEnvio" type="number" step="1000" value="${cfg.envioDefault}" /></div>
      </div>
      <div class="grid-3">
        <div class="field"><label>Meses recompra</label><input id="rMeses" type="number" value="${cfg.mesesRecompra}" /></div>
        <div class="field"><label>Crítico (días)</label><input id="rCrit" type="number" value="${cfg.diasCritico}" /></div>
        <div class="field"><label>Próximo (días)</label><input id="rProx" type="number" value="${cfg.diasProximo}" /></div>
      </div>
      <div class="field"><label>Nombre propietaria</label><input id="rProp" value="${esc(cfg.propietaria)}" /></div>
      <div class="field"><label>Datos de pago para WhatsApp (Nequi / Daviplata)</label><input id="rDatosPago" placeholder="Ej: Nequi 300 123 4567" value="${esc(cfg.datosPago || "")}" /></div>
      <button class="btn btn-primary btn-block" data-action="save-rules">Guardar y actualizar precios</button>
    `;
  }

  return { title: "Ajustes", html: body };
}

export function buildImportCatalogModalHtml(state, importDraft) {
  const defaultCycle = importDraft?.cycleName || `Ciclo nuevo/${new Date().getFullYear()}`;
  const preview = importDraft?.parsed || null;
  const stats = importDraft?.stats || null;

  return {
    title: "Importar Revista Natura",
    html: `
      <div class="info-box">
        Sube el <strong>PDF oficial</strong> de la revista Natura (o un CSV). El procesamiento ocurre localmente en tu dispositivo: extrae códigos, nombres, puntos, precios revista y promociones automáticamente.
      </div>
      <div class="field">
        <label>Nombre del nuevo ciclo</label>
        <input id="fImpCycle" value="${esc(defaultCycle)}" placeholder="Ej: Ciclo 2/2027" />
      </div>
      <div class="grid-2" style="margin-bottom:12px;">
        <label class="btn btn-primary" style="cursor:pointer;">
          ${ICO.file} Elegir PDF
          <input type="file" accept=".pdf,application/pdf" style="display:none;" data-change="parse-catalog-pdf" />
        </label>
        <label class="btn btn-soft" style="cursor:pointer;">
          ${ICO.upload} Elegir CSV
          <input type="file" accept=".csv,.tsv,text/csv" style="display:none;" data-change="parse-catalog-csv" />
        </label>
      </div>
      <div id="fImpStatus" class="item-meta" style="margin-bottom:12px;text-align:center;">
        ${importDraft?.statusText || "Selecciona un archivo para previsualizar antes de guardar."}
      </div>
      ${preview && preview.length ? `
        <div class="card" style="background:var(--sage-soft);border-color:#B7E4CE;">
          <div class="fin-line"><span>Productos detectados</span><strong>${stats.totalParsed}</strong></div>
          <div class="fin-line"><span>En promoción</span><strong style="color:var(--sage);">${stats.promos}</strong></div>
          <div class="fin-line"><span>Nuevos / Actualizados</span><strong>${stats.added} / ${stats.updated}</strong></div>
        </div>
        <div class="card-title">Vista previa (primeros 15)</div>
        ${preview.slice(0, 15).map((c) => `
          <div class="fin-line">
            <div><span class="code-tag">${esc(c.codigo)}</span><strong>${esc(c.nombre)}</strong> ${c.enPromo ? '<span class="badge badge-green">Promo</span>' : ""}<div class="item-meta">${c.puntos} pts · ${esc(c.categoria)}</div></div>
            <strong>${c.precioRevista ? fmtCOP(c.precioRevista) : "Sin precio"}</strong>
          </div>
        `).join("")}
        <button class="btn btn-green btn-block" style="margin-top:12px;" data-action="confirm-import-catalog">Aplicar catálogo y activar ciclo</button>
      ` : ""}
    `,
  };
}

export function buildCatalogItemModalHtml(state, code = null) {
  const c = code ? getCatalogByCode(state, code) : {
    codigo: "", nombre: "", linea: "Tododia", categoria: "Crema Corporal", aroma: "",
    puntos: 0, precioRevista: 0, precioMayor: 0, precioIntermedio: 0, enPromo: false, vigente: true, ciclo: state.config.cicloActivo,
  };
  return {
    title: code ? `Editar ${code}` : "Nuevo Producto",
    html: `
      <div class="grid-2">
        <div class="field"><label>Código Natura</label><input id="cCod" value="${esc(c.codigo)}" ${code ? "readonly" : ""} /></div>
        <div class="field"><label>Puntos</label><input id="cPts" type="number" value="${c.puntos}" /></div>
      </div>
      <div class="field"><label>Nombre completo</label><input id="cNom" value="${esc(c.nombre)}" /></div>
      <div class="grid-2">
        <div class="field"><label>Línea</label><input id="cLin" value="${esc(c.linea)}" /></div>
        <div class="field"><label>Categoría</label>
          <select id="cCat">${CATEGORIES.map((x) => `<option ${x === c.categoria ? "selected" : ""}>${x}</option>`).join("")}</select>
        </div>
      </div>
      <div class="field"><label>Aroma (opcional)</label><input id="cAro" value="${esc(c.aroma || "")}" /></div>
      <div class="grid-3">
        <div class="field"><label style="color:var(--sage);">Mi costo (bajo)</label><input id="cMay" type="number" value="${c.precioMayor || 0}" data-input="cat-price-may" /></div>
        <div class="field"><label style="color:var(--terracotta);">Intermedio</label><input id="cInt" type="number" value="${c.precioIntermedio || 0}" /></div>
        <div class="field"><label>Revista</label><input id="cRev" type="number" value="${c.precioRevista || 0}" data-input="cat-price-rev" /></div>
      </div>
      <div class="grid-2">
        <div class="field"><label>¿En promoción?</label><select id="cPromo"><option value="0" ${!c.enPromo ? "selected" : ""}>NO</option><option value="1" ${c.enPromo ? "selected" : ""}>SÍ</option></select></div>
        <div class="field"><label>¿Vigente ciclo actual?</label><select id="cVig"><option value="1" ${c.vigente ? "selected" : ""}>SÍ</option><option value="0" ${!c.vigente ? "selected" : ""}>NO</option></select></div>
      </div>
      <div class="row">
        ${code ? `<button class="btn btn-danger" data-action="delete-cat-item" data-code="${esc(code)}">Eliminar</button>` : ""}
        <button class="btn btn-primary grow" data-action="save-cat-item" data-code="${code ? esc(code) : ""}">Guardar producto</button>
      </div>
    `,
  };
}

export function buildCycleModalHtml(state, nombre = null) {
  const c = nombre ? getCycleObj(state, nombre) : {
    nombre: "", anio: String(new Date().getFullYear()), fecha: todayISO(),
    facturaNatura: "", gastoEnvio: state.config.envioDefault, notas: "",
  };
  return {
    title: nombre ? `Editar ${nombre}` : "Nuevo Ciclo",
    html: `
      <div class="grid-2">
        <div class="field"><label>Nombre del ciclo</label><input id="cyNom" placeholder="Ej: Ciclo 2/2027" value="${esc(c.nombre)}" /></div>
        <div class="field"><label>Fecha del ciclo</label><input id="cyFec" type="date" value="${esc(c.fecha)}" /></div>
      </div>
      <div class="grid-2">
        <div class="field"><label>Gasto envío / flete (COP)</label><input id="cyEnv" type="number" step="1000" value="${c.gastoEnvio ?? state.config.envioDefault}" /></div>
        <div class="field"><label>Factura Natura real (COP)</label><input id="cyFac" type="number" step="1000" value="${c.facturaNatura || ""}" placeholder="Opcional" /></div>
      </div>
      <div class="field"><label>Notas</label><input id="cyNot" value="${esc(c.notas || "")}" /></div>
      <button class="btn btn-primary btn-block" data-action="save-cycle" data-cycle="${nombre ? esc(nombre) : ""}">Guardar ciclo</button>
    `,
  };
}
