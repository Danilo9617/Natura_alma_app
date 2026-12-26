import {
  calcIntermedio,
  calcMayorFromRevista,
  clientKey,
  daysBetween,
  normalizeClientName,
  todayISO,
} from "./utils.js";

export function getCycleObj(state, cicloNombre) {
  return (state.ciclos || []).find((x) => x.nombre === cicloNombre) || null;
}

export function getCycleDate(state, cicloNombre) {
  const c = getCycleObj(state, cicloNombre);
  return c ? c.fecha : todayISO();
}

export function getCatalogByCode(state, code) {
  const k = String(code || "").trim();
  return (state.catalogo || []).find((c) => c.codigo === k) || null;
}

export function getClientProfile(state, nombre) {
  const key = clientKey(nombre);
  return (state.clientes || []).find((c) => clientKey(c.nombre) === key) || null;
}

export function resolveCanonicalClientName(state, rawName) {
  const clean = normalizeClientName(rawName);
  const key = clientKey(clean);
  if (!key) return "";
  for (const c of (state.clientes || [])) {
    if (clientKey(c.nombre) === key) return c.nombre;
  }
  for (const p of (state.pedidos || [])) {
    if (p.tipo !== "Propio Alma" && clientKey(p.persona) === key) return normalizeClientName(p.persona);
  }
  for (const pg of (state.pagos || [])) {
    if (clientKey(pg.persona) === key) return normalizeClientName(pg.persona);
  }
  return clean;
}

export function getUniqueClients(state) {
  const map = new Map();
  const add = (n) => {
    const clean = normalizeClientName(n);
    const k = clientKey(clean);
    if (k && !map.has(k)) map.set(k, clean);
  };
  (state.clientes || []).forEach((c) => add(c.nombre));
  (state.pedidos || []).forEach((p) => { if (p.tipo !== "Propio Alma" && p.persona) add(p.persona); });
  (state.pagos || []).forEach((p) => {
    if (p.persona && clientKey(p.persona) !== clientKey(state.config.propietaria)) add(p.persona);
  });
  return Array.from(map.values()).sort((a, b) => a.localeCompare(b, "es"));
}

export function computeCycleMetrics(state, cicloNombre) {
  const rows = (state.pedidos || []).filter((p) => p.ciclo === cicloNombre && p.estado !== "Cancelado");
  let puntos = 0;
  let ventasClientes = 0;
  let costoMayorClientes = 0;
  let costoPropiosAlma = 0;

  rows.forEach((p) => {
    const qty = Number(p.cantidad) || 1;
    puntos += (Number(p.puntosUnit) || 0) * qty;
    const costLine = (Number(p.precioMayor) || 0) * qty;
    if (p.tipo === "Propio Alma") {
      costoPropiosAlma += costLine;
    } else {
      costoMayorClientes += costLine;
      ventasClientes += (Number(p.precioIntermedio) || 0) * qty;
    }
  });

  const cycObj = getCycleObj(state, cicloNombre);
  const envio = cycObj && cycObj.gastoEnvio != null
    ? Number(cycObj.gastoEnvio)
    : (Number(state.config.envioDefault) || 15000);
  const facturaReal = cycObj && Number(cycObj.facturaNatura) > 0 ? Number(cycObj.facturaNatura) : null;
  const costoMayorTotal = costoMayorClientes + costoPropiosAlma;
  const gananciaClientes = ventasClientes - costoMayorClientes;
  const balanceNeto = ventasClientes - costoMayorTotal - envio;
  const balanceReal = facturaReal != null ? ventasClientes - facturaReal : null;
  const recaudado = (state.pagos || [])
    .filter((pg) => pg.ciclo === cicloNombre)
    .reduce((a, pg) => a + (Number(pg.monto) || 0), 0);
  const pendienteCiclo = Math.max(0, ventasClientes - recaudado);

  return {
    rows, puntos, ventasClientes, costoMayorClientes, costoPropiosAlma, costoMayorTotal,
    envio, facturaReal, gananciaClientes, balanceNeto, balanceReal, recaudado, pendienteCiclo,
  };
}

export function computeClientBalances(state) {
  const map = {};
  const ensure = (rawName) => {
    const clean = normalizeClientName(rawName);
    const key = clientKey(clean);
    if (!map[key]) {
      const profile = getClientProfile(state, clean);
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

  (state.pedidos || []).forEach((p) => {
    if (p.tipo === "Propio Alma" || p.estado === "Cancelado" || !p.persona) return;
    const c = ensure(p.persona);
    const total = (Number(p.precioIntermedio) || 0) * (Number(p.cantidad) || 1);
    c.lineas += 1;
    c.totalCobrado += total;
    const dt = getCycleDate(state, p.ciclo);
    if (!c.ultimaFecha || dt >= c.ultimaFecha) { c.ultimaFecha = dt; c.ultimoCiclo = p.ciclo; }
    if (p.ciclo === activeCyc) c.cobroActivo += total;
  });

  (state.pagos || []).forEach((pg) => {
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

  return Object.values(map).sort(
    (a, b) => (b.saldo - a.saldo) || (b.saldoFavor - a.saldoFavor) || a.nombre.localeCompare(b.nombre, "es")
  );
}

export function computeStockStatus(state, item, today = todayISO()) {
  const qty = Number(item.cantidad) || 0;
  if (qty <= 0) return { key: "agotado", label: "Agotado", badge: "badge-gray", days: null, alert: false };
  if (!item.fechaVencimiento) return { key: "sin_fecha", label: "Sin fecha", badge: "badge-gray", days: null, alert: false };
  const days = daysBetween(today, item.fechaVencimiento);
  const crit = Number(state.config.diasCritico) || 30;
  const prox = Number(state.config.diasProximo) || 90;
  if (days < 0) return { key: "vencido", label: `Vencido (${Math.abs(days)}d)`, badge: "badge-red", days, alert: true };
  if (days <= crit) return { key: "critico", label: `Crítico · ${days}d`, badge: "badge-red", days, alert: true };
  if (days <= prox) return { key: "proximo", label: `Pronto · ${days}d`, badge: "badge-amber", days, alert: true };
  return { key: "vigente", label: `Vigente · ${days}d`, badge: "badge-green", days, alert: false };
}

export function computeProductAlerts(state, today = todayISO()) {
  const hist = {};
  const minMonths = Number(state.config.mesesRecompra) || 3;
  const descPct = state.config.descMayorPct;
  const redond = state.config.redondeo;

  (state.pedidos || []).forEach((p) => {
    if (p.tipo === "Propio Alma" || p.estado === "Cancelado" || !p.persona || !p.codigo) return;
    const canonical = resolveCanonicalClientName(state, p.persona);
    const key = `${clientKey(canonical)}||${p.codigo}`;
    const dt = getCycleDate(state, p.ciclo);
    if (!hist[key]) {
      hist[key] = {
        cliente: canonical, codigo: p.codigo, producto: p.producto,
        categoria: p.categoria || "Otros", aroma: p.aroma || "",
        ultimoCiclo: p.ciclo, ultimaFecha: dt, veces: Number(p.cantidad) || 1,
      };
    } else {
      hist[key].veces += Number(p.cantidad) || 1;
      if (dt >= hist[key].ultimaFecha) { hist[key].ultimaFecha = dt; hist[key].ultimoCiclo = p.ciclo; }
    }
  });

  return Object.values(hist).map((h) => {
    const cat = getCatalogByCode(state, h.codigo);
    const producto = cat ? cat.nombre : h.producto;
    const categoria = cat ? cat.categoria : h.categoria;
    const aroma = (cat && cat.aroma) || h.aroma || "";
    const vigente = Boolean(cat && cat.vigente);
    const enPromo = Boolean(cat && cat.vigente && cat.enPromo);
    const precioRevista = cat ? cat.precioRevista : 0;
    const precioMayor = cat ? (cat.precioMayor || calcMayorFromRevista(precioRevista, descPct)) : 0;
    const precioIntermedio = cat ? (cat.precioIntermedio || calcIntermedio(precioMayor, precioRevista, redond)) : 0;

    const stockUds = (state.stock || []).reduce((sum, s) => {
      const q = Number(s.cantidad) || 0;
      if (q <= 0) return sum;
      if (s.codigo && s.codigo === h.codigo) return sum + q;
      if (aroma && s.aroma && s.aroma.toLowerCase() === aroma.toLowerCase() && s.categoria === categoria) return sum + q;
      return sum;
    }, 0);

    const days = daysBetween(h.ultimaFecha, today) || 0;
    const meses = Math.max(0, Math.round((days / 30.4) * 10) / 10);

    let tipo = "reciente";
    let etiqueta = "Reciente";
    let badge = "badge-gray";
    let prio = 5;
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

    return {
      ...h, producto, categoria, aroma, vigente, enPromo, stockUds,
      precioMayor, precioIntermedio, precioRevista, meses, tipo, etiqueta, badge, prio,
    };
  }).sort((a, b) => (a.prio - b.prio) || (b.meses - a.meses) || a.cliente.localeCompare(b.cliente, "es"));
}
