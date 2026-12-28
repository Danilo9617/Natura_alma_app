import {
  computeClientBalances,
  computeCycleMetrics,
  computeProductAlerts,
  computeStockStatus,
  groupOrdersByClient,
} from "./metrics.js";
import { avatarTone, esc, fmtCOP, ICO, initials } from "./utils.js";

function buildCycleExplainText(m, ownerName) {
  if (m.ventasClientes === 0 && m.costoPropiosAlma === 0) {
    return "Aún no hay productos registrados en este ciclo.";
  }
  const marginAfterEnvio = m.gananciaClientes - m.envio;
  if (m.balanceNeto >= 0) {
    return `Tu margen de clientas (${fmtCOP(m.gananciaClientes)}) cubrió el envío y todos tus productos propios de ${esc(ownerName)}. Te quedan <strong>+${fmtCOP(m.balanceNeto)}</strong> libres.`;
  }
  if (marginAfterEnvio > 0) {
    return `Tu margen de clientas (${fmtCOP(m.gananciaClientes)}) cubrió el envío y ayudó con <strong>${fmtCOP(marginAfterEnvio)}</strong> de tus productos propios (${fmtCOP(m.costoPropiosAlma)}). Solo pones <strong>${fmtCOP(Math.abs(m.balanceNeto))}</strong> de tu bolsillo.`;
  }
  return `Pones <strong>${fmtCOP(Math.abs(m.balanceNeto))}</strong> de tu bolsillo para cubrir tus productos propios y el envío.`;
}

export function viewInicio(state, ui, cachedAlerts = null) {
  const cyc = ui.cycleView || state.config.cicloActivo;
  const m = computeCycleMetrics(state, cyc);
  const minPts = Number(state.config.minPuntos) || 70;
  const pct = Math.min(100, Math.round((m.puntos / minPts) * 100));
  const okPts = m.puntos >= minPts;

  const balances = computeClientBalances(state);
  const deudores = balances.filter((c) => c.saldo > 0);
  const totalPendiente = deudores.reduce((a, c) => a + c.saldo, 0);

  const stkUds = state.stock.reduce((a, s) => a + (Number(s.cantidad) || 0), 0);
  const stkAlerts = state.stock.filter((s) => computeStockStatus(state, s).alert).length;
  const alerts = cachedAlerts || computeProductAlerts(state);
  const prioAlerts = alerts.filter((a) => !a.avisado && a.tipo === "prioritaria").length;

  const cycOptions = state.ciclos.map((c) =>
    `<option value="${esc(c.nombre)}" ${c.nombre === cyc ? "selected" : ""}>${esc(c.nombre)}</option>`
  ).join("");

  return `
    <section class="hero-card">
      <div class="hero-top">
        <select class="hero-select" data-change="set-cycle" aria-label="Ciclo">${cycOptions}</select>
        <button class="hero-cta" data-action="open-order">${ICO.plus} Pedido</button>
      </div>

      <div class="hero-pts-row">
        <div>
          <span class="hero-pts-num">${m.puntos}</span>
          <span class="hero-pts-of">/ ${minPts} pts</span>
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
          <div class="hero-stat-lbl">Margen clientes</div>
          <div class="hero-stat-val">+${fmtCOP(m.gananciaClientes)}</div>
        </div>
        <div>
          <div class="hero-stat-lbl">Mi costo (Natura)</div>
          <div class="hero-stat-val">${fmtCOP(m.costoMayorTotal)}</div>
        </div>
      </div>
    </section>

    <div class="tile-grid">
      <div class="tile" data-action="go-cobros-debe">
        <div class="tile-ico rose">${ICO.wallet}</div>
        <div class="tile-lbl">Por cobrar hoy</div>
        <div class="tile-val">${fmtCOP(totalPendiente)}</div>
        <div class="tile-sub">${deudores.length} cliente(s) pendiente(s)</div>
      </div>
      <div class="tile" data-action="open-natura-checklist">
        <div class="tile-ico sage">${ICO.list}</div>
        <div class="tile-lbl">Lista Natura</div>
        <div class="tile-val">${m.rows.length} ítems</div>
        <div class="tile-sub">Montar pedido por código</div>
      </div>
      <div class="tile" data-action="switch-tab" data-tab="stock">
        <div class="tile-ico plum">${ICO.box}</div>
        <div class="tile-lbl">Stock en casa</div>
        <div class="tile-val">${stkUds} uds</div>
        <div class="tile-sub">${stkUds === 0 ? "Listo para empezar" : (stkAlerts > 0 ? `${stkAlerts} por vencer` : "Todo vigente")}</div>
      </div>
      <div class="tile" data-action="go-alertas-prio">
        <div class="tile-ico amber">${ICO.bell}</div>
        <div class="tile-lbl">Alertas activas</div>
        <div class="tile-val">${prioAlerts}</div>
        <div class="tile-sub">${prioAlerts > 0 ? "Por avisar en promo" : "Todas avisadas"}</div>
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
            <button class="btn btn-wa btn-sm" data-action="wa-debt" data-client="${esc(d.nombre)}" aria-label="Cobrar por WhatsApp">${ICO.wa}</button>
            <button class="btn btn-green btn-sm" data-action="open-payment" data-client="${esc(d.nombre)}" data-amount="${d.saldo}" data-cycle="${esc(state.config.cicloActivo)}">Pagar</button>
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
        <button class="btn btn-ghost btn-sm" data-action="open-cycle" data-cycle="${esc(cyc)}">${ICO.edit} Editar ciclo</button>
      </div>
      <div class="fin-line"><span>Cobro a clientes (Intermedio)</span><strong>${fmtCOP(m.ventasClientes)}</strong></div>
      <div class="fin-line"><span>Mi costo productos clientes (${state.config.descMayorPct}% desc.)</span><span>-${fmtCOP(m.costoMayorClientes)}</span></div>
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
      <div class="explain-box">${buildCycleExplainText(m, state.config.propietaria)}</div>
    </div>

    <div class="grid-2">
      <button class="btn btn-soft" data-action="export-excel">${ICO.download} Exportar Excel</button>
      <button class="btn btn-dark" data-action="open-settings" data-sub="drive">${ICO.cloud} Google Drive</button>
    </div>
  `;
}

export function renderPedidosListHtml(state, ui) {
  const cyc = ui.cycleView || state.config.cicloActivo;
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

  if (list.length === 0) {
    return `
      <div class="empty-card">
        <div class="empty-ico">${ICO.bag}</div>
        <h3>Sin pedidos aquí</h3>
        <p>No hay productos registrados para este filtro en ${esc(cyc)}.</p>
        <button class="btn btn-primary" data-action="open-order">${ICO.plus} Agregar pedido</button>
      </div>`;
  }

  if (ui.pedGroup === "cliente") {
    const groups = groupOrdersByClient(list);
    return groups.map((g) => `
      <div class="item-card">
        <div class="item-head" style="margin-bottom:6px;">
          <div class="avatar ${g.isPropio ? "plum" : avatarTone(g.nombre)}">${initials(g.nombre)}</div>
          <div class="item-main">
            <div class="row" style="justify-content:space-between;">
              <div class="item-title">${esc(g.nombre)} ${g.isPropio ? '<span class="badge badge-plum">Propio</span>' : ""}</div>
              <strong>${g.isPropio ? fmtCOP(g.totalCosto) : fmtCOP(g.totalCobro)}</strong>
            </div>
            <div class="item-meta">${g.totalUds} ud(s) · ${g.pendientesEntrega > 0 ? `${g.pendientesEntrega} por entregar` : "Todo entregado"}</div>
          </div>
        </div>
        ${g.items.map((p) => `
          <div class="fin-line" style="cursor:pointer;" data-action="open-order" data-id="${esc(p.id)}">
            <div>
              <span class="code-tag">${esc(p.codigo)}</span><strong>${Number(p.cantidad) || 1}x</strong> ${esc(p.producto)}
              <div class="item-meta">${esc(p.estado)}</div>
            </div>
            <strong>${p.tipo === "Propio Alma" ? fmtCOP((Number(p.precioMayor) || 0) * (Number(p.cantidad) || 1)) : fmtCOP((Number(p.precioIntermedio) || 0) * (Number(p.cantidad) || 1))}</strong>
          </div>
        `).join("")}
        <div class="item-footer">
          <button class="btn btn-soft btn-sm" data-action="open-order-for-client" data-client="${esc(g.nombre)}" data-cycle="${esc(cyc)}">${ICO.plus} Agregar otro</button>
          ${g.pendientesEntrega > 0
            ? `<button class="btn btn-green btn-sm" data-action="mark-client-delivered" data-client="${esc(g.nombre)}" data-cycle="${esc(cyc)}">${ICO.check} Entregado</button>`
            : `<span class="badge badge-green">${ICO.check} Entregado</span>`}
        </div>
      </div>
    `).join("");
  }

  return list.slice().reverse().map((p) => {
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
        <button class="btn btn-ghost btn-sm" data-action="cycle-order-status" data-id="${esc(p.id)}">${ICO.refresh} Estado</button>
        <div class="row">
          <button class="btn btn-soft btn-sm" data-action="move-to-stock" data-id="${esc(p.id)}" title="Pasar a stock">${ICO.box} Stock</button>
          <button class="btn btn-soft btn-sm" data-action="open-order" data-id="${esc(p.id)}">${ICO.edit}</button>
          <button class="btn btn-danger btn-sm" data-action="delete-order" data-id="${esc(p.id)}" aria-label="Eliminar">${ICO.trash}</button>
        </div>
      </div>
    </div>`;
  }).join("");
}

export function viewPedidos(state, ui) {
  const cyc = ui.cycleView || state.config.cicloActivo;
  const m = computeCycleMetrics(state, cyc);
  const minPts = Number(state.config.minPuntos) || 70;
  const pendingReceive = m.rows.filter((p) => p.estado === "En preparación" || p.estado === "Pedido enviado").length;

  const cycOptions = state.ciclos.map((c) =>
    `<option value="${esc(c.nombre)}" ${c.nombre === cyc ? "selected" : ""}>${esc(c.nombre)}</option>`
  ).join("");

  return `
    <div class="section-header">
      <h2>Pedidos</h2>
      <div class="row">
        <span class="badge ${m.puntos >= minPts ? "badge-green" : "badge-red"}">${m.puntos}/${minPts} pts</span>
        <button class="btn btn-primary btn-sm" data-action="open-order">${ICO.plus} Nuevo</button>
      </div>
    </div>

    <div class="grid-2" style="margin-bottom:10px;">
      <select data-change="set-cycle">${cycOptions}</select>
      <div class="search-box" style="margin-bottom:0;">
        ${ICO.search}
        <input type="search" placeholder="Cliente o código..." value="${esc(ui.pedSearch)}" data-input="ped-search" />
      </div>
    </div>

    <div class="grid-2" style="margin-bottom:10px;">
      <button class="btn btn-dark btn-sm" data-action="open-natura-checklist">${ICO.list} Lista Natura (${m.rows.length})</button>
      ${pendingReceive > 0
        ? `<button class="btn btn-soft btn-sm" data-action="mark-cycle-received" data-cycle="${esc(cyc)}">${ICO.check} Recibidos (${pendingReceive})</button>`
        : `<button class="btn btn-soft btn-sm" data-action="toggle-ped-group">${ui.pedGroup === "cliente" ? "Ver en lista" : "Empacar por clienta"}</button>`}
    </div>

    <div class="chips">
      <button class="chip ${ui.pedGroup === "lista" ? "active" : ""}" data-action="set-ped-group" data-filter="lista">Lista</button>
      <button class="chip ${ui.pedGroup === "cliente" ? "active" : ""}" data-action="set-ped-group" data-filter="cliente">Por clienta</button>
      ${["Todos", "Clientes", "Propio Alma"].map((t) =>
        `<button class="chip ${ui.pedType === t ? "active" : ""}" data-action="set-ped-type" data-filter="${esc(t)}">${t}</button>`
      ).join("")}
    </div>

    <div id="pedListWrap">${renderPedidosListHtml(state, ui)}</div>
  `;
}

export function renderCobrosListHtml(state, ui) {
  const balances = computeClientBalances(state);
  const q = ui.cobroSearch.trim().toLowerCase();

  if (ui.cobroFilter === "pagos") {
    let plist = state.pagos.slice().reverse();
    if (q) plist = plist.filter((p) => (p.persona || "").toLowerCase().includes(q) || (p.ciclo || "").toLowerCase().includes(q));
    return plist.length === 0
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
            <button class="btn btn-wa btn-sm" data-action="wa-receipt" data-id="${esc(pg.id)}">${ICO.wa} Comprobante</button>
            <div class="row">
              <button class="btn btn-soft btn-sm" data-action="open-edit-payment" data-id="${esc(pg.id)}">${ICO.edit} Editar</button>
              <button class="btn btn-danger btn-sm" data-action="delete-payment" data-id="${esc(pg.id)}" aria-label="Eliminar">${ICO.trash}</button>
            </div>
          </div>
        </div>`).join("");
  }

  let clist = balances;
  if (ui.cobroFilter === "debe") clist = clist.filter((c) => c.saldo > 0);
  if (q) clist = clist.filter((c) => c.nombre.toLowerCase().includes(q));
  return clist.length === 0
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
          <button class="btn btn-ghost btn-sm" data-action="open-client" data-client="${esc(c.nombre)}">${ICO.list} Detalle</button>
          <div class="row">
            ${c.saldo > 0 ? `<button class="btn btn-wa btn-sm" data-action="wa-debt" data-client="${esc(c.nombre)}">${ICO.wa} Cobrar</button>` : ""}
            ${c.saldo > 0 ? `<button class="btn btn-green btn-sm" data-action="open-payment" data-client="${esc(c.nombre)}" data-amount="${c.saldo}" data-cycle="${esc(state.config.cicloActivo)}">${ICO.plus} Pagar</button>` : ""}
          </div>
        </div>
      </div>`).join("");
}

export function viewCobros(state, ui) {
  const balances = computeClientBalances(state);
  const totalPend = balances.reduce((s, c) => s + c.saldo, 0);
  const countDebe = balances.filter((c) => c.saldo > 0).length;

  return `
    <div class="section-header">
      <h2>Cobros</h2>
      <button class="btn btn-green btn-sm" data-action="open-payment">${ICO.plus} Pago</button>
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
      <input type="search" placeholder="Buscar cliente..." value="${esc(ui.cobroSearch)}" data-input="cobro-search" />
    </div>

    <div class="chips">
      <button class="chip ${ui.cobroFilter === "debe" ? "active" : ""}" data-action="set-cobro-filter" data-filter="debe">Pendientes (${countDebe})</button>
      <button class="chip ${ui.cobroFilter === "todos" ? "active" : ""}" data-action="set-cobro-filter" data-filter="todos">Todos (${balances.length})</button>
      <button class="chip ${ui.cobroFilter === "pagos" ? "active" : ""}" data-action="set-cobro-filter" data-filter="pagos">Pagos (${state.pagos.length})</button>
    </div>

    <div id="cobroListWrap">${renderCobrosListHtml(state, ui)}</div>
  `;
}

export function renderStockListHtml(state, ui) {
  const q = ui.stockSearch.trim().toLowerCase();
  let list = state.stock.map((s) => ({ ...s, st: computeStockStatus(state, s) }));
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

  if (list.length === 0) {
    return `<div class="empty-card"><h3>Sin coincidencias</h3><p>No hay productos en este filtro.</p></div>`;
  }

  return list.map((s) => `
    <div class="item-card">
      <div class="item-head" style="margin-bottom:6px;">
        <div class="avatar plum">${Number(s.cantidad) || 0}</div>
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
        ${(Number(s.cantidad) || 0) > 0 ? `<button class="btn btn-green btn-sm" data-action="open-sell-stock" data-id="${esc(s.id)}">${ICO.bag} Vender</button>` : `<span></span>`}
        <div class="row">
          <button class="btn btn-soft btn-sm" data-action="open-stock" data-id="${esc(s.id)}">${ICO.edit} Editar</button>
          <button class="btn btn-danger btn-sm" data-action="delete-stock" data-id="${esc(s.id)}" aria-label="Eliminar">${ICO.trash}</button>
        </div>
      </div>
    </div>
  `).join("");
}

export function viewStock(state, ui) {
  const totalUds = state.stock.reduce((a, s) => a + (Number(s.cantidad) || 0), 0);
  const countAlerts = state.stock.filter((s) => computeStockStatus(state, s).alert).length;
  const countSinFecha = state.stock.filter((s) => computeStockStatus(state, s).key === "sin_fecha").length;

  return `
    <div class="section-header">
      <h2>Stock</h2>
      <div class="row">
        <span class="badge badge-plum">${totalUds} uds</span>
        <button class="btn btn-primary btn-sm" data-action="open-stock">${ICO.plus} Agregar</button>
      </div>
    </div>

    ${state.stock.length === 0 ? `
      <div class="empty-card">
        <div class="empty-ico">${ICO.box}</div>
        <h3>Tu inventario está limpio</h3>
        <p>Empieza a registrar los productos que tienes hoy en casa con su fecha de vencimiento para recibir avisos antes de que caduquen.</p>
        <button class="btn btn-primary" data-action="open-stock">${ICO.plus} Registrar primer producto</button>
      </div>
    ` : `
      <div class="search-box">
        ${ICO.search}
        <input type="search" placeholder="Buscar producto, aroma o código..." value="${esc(ui.stockSearch)}" data-input="stock-search" />
      </div>

      <div class="chips">
        <button class="chip ${ui.stockFilter === "todos" ? "active" : ""}" data-action="set-stock-filter" data-filter="todos">Todos (${state.stock.length})</button>
        <button class="chip ${ui.stockFilter === "disponible" ? "active" : ""}" data-action="set-stock-filter" data-filter="disponible">Con stock</button>
        <button class="chip ${ui.stockFilter === "alertas" ? "active" : ""}" data-action="set-stock-filter" data-filter="alertas">Por vencer (${countAlerts})</button>
        <button class="chip ${ui.stockFilter === "sin_fecha" ? "active" : ""}" data-action="set-stock-filter" data-filter="sin_fecha">Sin fecha (${countSinFecha})</button>
      </div>

      <div id="stockListWrap">${renderStockListHtml(state, ui)}</div>
    `}
  `;
}

export function renderAlertasListHtml(state, ui, cachedAlerts = null) {
  const all = cachedAlerts || computeProductAlerts(state);
  const q = ui.alertaSearch.trim().toLowerCase();

  let list = all;
  if (ui.alertaFilter === "prioritarias") list = list.filter((a) => !a.avisado && a.tipo === "prioritaria");
  else if (ui.alertaFilter === "recompra") list = list.filter((a) => !a.avisado && a.tipo === "recompra");
  else if (ui.alertaFilter === "avisadas") list = list.filter((a) => a.avisado);

  if (ui.alertaCat !== "Todas") list = list.filter((a) => a.categoria === ui.alertaCat);
  if (q) {
    list = list.filter((a) =>
      a.cliente.toLowerCase().includes(q) ||
      a.producto.toLowerCase().includes(q) ||
      a.codigo.toLowerCase().includes(q) ||
      a.aroma.toLowerCase().includes(q)
    );
  }

  if (list.length === 0) {
    return `<div class="empty-card"><div class="empty-ico">${ICO.bell}</div><h3>Sin alertas aquí</h3><p>${ui.alertaFilter === "prioritarias" ? "Ya avisaste todas las promociones activas." : "Cambia la categoría o filtro para ver más."}</p></div>`;
  }

  return list.slice(0, 80).map((a) => `
    <div class="item-card" style="${a.avisado ? "opacity:0.72;" : ""}">
      <div class="item-head" style="margin-bottom:6px;">
        <div class="avatar ${avatarTone(a.cliente)}">${initials(a.cliente)}</div>
        <div class="item-main">
          <div class="item-title">${esc(a.cliente)} <span class="item-meta" style="font-weight:600;">· ${esc(a.categoria)}</span></div>
          <div class="item-meta"><span class="code-tag">${esc(a.codigo)}</span>${esc(a.producto)}</div>
          <div style="margin-top:6px;">
            <span class="badge ${a.badge}">${esc(a.etiqueta)}</span>
            ${a.avisado ? `<span class="badge badge-gray" style="margin-left:4px;">${ICO.check} Avisado</span>` : ""}
          </div>
          <div class="item-meta" style="margin-top:5px;">Último: <strong>${esc(a.ultimoCiclo)}</strong> (hace ${a.meses} meses · ${a.veces}x)${a.precioIntermedio ? ` · Hoy <strong>${fmtCOP(a.precioIntermedio)}</strong>` : ""}</div>
        </div>
      </div>
      <div class="item-footer">
        <button class="btn btn-wa btn-sm grow" data-action="wa-alert" data-alert-key="${esc(a.alertKey)}" data-client="${esc(a.cliente)}" data-product="${esc(a.producto)}" data-inter="${a.precioIntermedio}" data-rev="${a.precioRevista}" data-promo="${a.enPromo ? 1 : 0}" data-stock="${a.stockUds}">${ICO.wa} WhatsApp</button>
        <button class="btn btn-soft btn-sm" data-action="toggle-alert-notified" data-alert-key="${esc(a.alertKey)}">${a.avisado ? "Reactivar" : "Ya avisé"}</button>
        <button class="btn btn-primary btn-sm" data-action="quick-order-alert" data-client="${esc(a.cliente)}" data-code="${esc(a.codigo)}">${ICO.plus} Pedir</button>
      </div>
    </div>
  `).join("");
}

export function viewAlertas(state, ui, cachedAlerts = null) {
  const all = cachedAlerts || computeProductAlerts(state);
  const cats = ["Todas", ...Array.from(new Set(all.map((a) => a.categoria))).sort()];
  const countPrio = all.filter((a) => !a.avisado && a.tipo === "prioritaria").length;
  const countRec = all.filter((a) => !a.avisado && a.tipo === "recompra").length;
  const countAvis = all.filter((a) => a.avisado).length;

  return `
    <div class="section-header">
      <h2>Alertas</h2>
      <span class="badge badge-amber">${all.length} productos</span>
    </div>

    <div class="grid-2" style="margin-bottom:10px;">
      <div class="search-box" style="margin-bottom:0;">
        ${ICO.search}
        <input type="search" placeholder="Cliente o producto..." value="${esc(ui.alertaSearch)}" data-input="alerta-search" />
      </div>
      <select data-change="set-alerta-cat">
        ${cats.map((c) => `<option value="${esc(c)}" ${c === ui.alertaCat ? "selected" : ""}>${esc(c)}</option>`).join("")}
      </select>
    </div>

    <div class="chips">
      <button class="chip ${ui.alertaFilter === "prioritarias" ? "active" : ""}" data-action="set-alerta-filter" data-filter="prioritarias">Promo / Stock (${countPrio})</button>
      <button class="chip ${ui.alertaFilter === "recompra" ? "active" : ""}" data-action="set-alerta-filter" data-filter="recompra">Por tiempo (${countRec})</button>
      <button class="chip ${ui.alertaFilter === "avisadas" ? "active" : ""}" data-action="set-alerta-filter" data-filter="avisadas">Avisados (${countAvis})</button>
      <button class="chip ${ui.alertaFilter === "todas" ? "active" : ""}" data-action="set-alerta-filter" data-filter="todas">Todas (${all.length})</button>
    </div>

    <div id="alertaListWrap">${renderAlertasListHtml(state, ui, all)}</div>
  `;
}
