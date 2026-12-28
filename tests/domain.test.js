import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildNaturaOrderChecklist,
  computeClientBalances,
  computeCycleMetrics,
  computeProductAlerts,
  computeStockStatus,
  getTopClients,
  groupOrdersByClient,
  recalculatePricingForRules,
  resolveCanonicalClientName,
} from "../src/metrics.js";
import { mergeStates } from "../src/state.js";
import { formatWaPhone, genId } from "../src/utils.js";
import { viewAlertas, viewCobros, viewInicio, viewPedidos, viewStock } from "../src/views.js";

function makeSampleState() {
  return {
    version: 2,
    rev: 1,
    config: {
      propietaria: "Alma",
      cicloActivo: "Ciclo 1/2027",
      minPuntos: 70,
      descMayorPct: 25,
      redondeo: 1000,
      envioDefault: 15000,
      mesesRecompra: 3,
      diasCritico: 30,
      diasProximo: 90,
      datosPago: "Nequi 3000000000",
    },
    ciclos: [
      { nombre: "Ciclo 1/2027", anio: "2027", fecha: "2027-01-15", facturaNatura: 160000, gastoEnvio: 15000, notas: "" },
      { nombre: "Ciclo 14/2026", anio: "2026", fecha: "2026-09-10", facturaNatura: null, gastoEnvio: 15000, notas: "" },
    ],
    catalogo: [
      {
        codigo: "147407", nombre: "Crema Nutritiva Algodón 400 ml", linea: "Tododia",
        categoria: "Crema Corporal", aroma: "Algodón", puntos: 10,
        precioMayor: 38000, precioIntermedio: 45000, precioRevista: 52000,
        enPromo: true, vigente: true, ciclo: "Ciclo 1/2027",
      },
    ],
    clientes: [{ id: "CLI-1", nombre: "María López", telefono: "3001234567", notas: "" }],
    pedidos: [
      {
        id: "PED-1", ciclo: "Ciclo 1/2027", fecha: "2027-01-15", persona: "María López", tipo: "Cliente",
        codigo: "147407", producto: "Crema Nutritiva Algodón 400 ml", categoria: "Crema Corporal", aroma: "Algodón",
        cantidad: 5, puntosUnit: 10, precioMayor: 38000, precioIntermedio: 45000, precioRevista: 52000, estado: "Entregado", notas: "",
      },
      {
        id: "PED-2", ciclo: "Ciclo 1/2027", fecha: "2027-01-15", persona: "Alma", tipo: "Propio Alma",
        codigo: "147407", producto: "Crema Nutritiva Algodón 400 ml", categoria: "Crema Corporal", aroma: "Algodón",
        cantidad: 3, puntosUnit: 10, precioMayor: 38000, precioIntermedio: 0, precioRevista: 52000, estado: "Entregado", notas: "",
      },
      {
        id: "PED-3", ciclo: "Ciclo 14/2026", fecha: "2026-09-10", persona: "  maría lópez ", tipo: "Cliente",
        codigo: "147407", producto: "Crema Nutritiva Algodón 400 ml", categoria: "Crema Corporal", aroma: "Algodón",
        cantidad: 1, puntosUnit: 10, precioMayor: 38000, precioIntermedio: 45000, precioRevista: 52000, estado: "Entregado", notas: "",
      },
    ],
    pagos: [
      { id: "PAG-1", fecha: "2026-09-15", ciclo: "Ciclo 14/2026", persona: "María López", monto: 45000, medio: "Nequi", notas: "" },
    ],
    stock: [],
    _deletedIds: [],
  };
}

describe("Domain calculations, normalization, and merge logic", () => {
  it("computes cycle points, estimated net balance, and real invoice balance", () => {
    const st = makeSampleState();
    const m = computeCycleMetrics(st, "Ciclo 1/2027");
    assert.equal(m.puntos, 80);
    assert.equal(m.ventasClientes, 225000);
    assert.equal(m.costoMayorClientes, 190000);
    assert.equal(m.costoPropiosAlma, 114000);
    assert.equal(m.facturaReal, 160000);
    assert.equal(m.balanceReal, 65000);
  });

  it("normalizes client names case/accent-insensitively and tracks saldo a favor", () => {
    const st = makeSampleState();
    assert.equal(resolveCanonicalClientName(st, "  maria lopez "), "María López");

    const bals = computeClientBalances(st);
    assert.equal(bals.length, 1);
    assert.equal(bals[0].nombre, "María López");
    assert.equal(bals[0].saldo, 225000);
    assert.equal(bals[0].saldoFavor, 0);

    st.pagos.push({ id: "PAG-2", fecha: "2027-01-20", ciclo: "Ciclo 1/2027", persona: "maria lopez", monto: 250000, medio: "Nequi", notas: "" });
    const after = computeClientBalances(st);
    assert.equal(after[0].saldo, 0);
    assert.equal(after[0].saldoFavor, 25000);
  });

  it("merges concurrent state changes by ID while honoring tombstones", () => {
    const local = {
      rev: 1, config: { cicloActivo: "Ciclo 1/2027" },
      pedidos: [
        { id: "PED-A", persona: "Ana", updatedAt: "2027-01-02" },
        { id: "PED-LOCAL", persona: "Luis", updatedAt: "2027-01-03" },
      ],
      pagos: [], stock: [], ciclos: [], clientes: [], catalogo: [], _deletedIds: ["PED-REMOVED"],
    };
    const remote = {
      rev: 2, config: { cicloActivo: "Ciclo 1/2027" },
      pedidos: [
        { id: "PED-A", persona: "Ana", updatedAt: "2027-01-01" },
        { id: "PED-REMOTE", persona: "Carla", updatedAt: "2027-01-02" },
        { id: "PED-REMOVED", persona: "Old", updatedAt: "2027-01-01" },
      ],
      pagos: [], stock: [], ciclos: [], clientes: [], catalogo: [], _deletedIds: [],
    };
    const merged = mergeStates(local, remote, 2);
    assert.deepEqual(merged.pedidos.map((p) => p.id).sort(), ["PED-A", "PED-LOCAL", "PED-REMOTE"]);
    assert.equal(merged.rev, 2);
  });

  it("evaluates stock expiration thresholds, alerts, UUID uniqueness, and WA phone formatting", () => {
    const st = makeSampleState();
    assert.equal(computeStockStatus(st, { cantidad: 1, fechaVencimiento: "2026-01-01" }, "2027-01-15").key, "vencido");
    assert.equal(computeStockStatus(st, { cantidad: 1, fechaVencimiento: "2027-02-01" }, "2027-01-15").key, "critico");
    assert.equal(computeStockStatus(st, { cantidad: 1, fechaVencimiento: "2027-03-15" }, "2027-01-15").key, "proximo");
    assert.equal(computeStockStatus(st, { cantidad: 1, fechaVencimiento: "2028-01-01" }, "2027-01-15").key, "vigente");

    const alerts = computeProductAlerts(st, "2027-01-15");
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0].tipo, "prioritaria");

    const ids = new Set(Array.from({ length: 100 }, () => genId("PED")));
    assert.equal(ids.size, 100);
    assert.equal(formatWaPhone("300 123-4567"), "573001234567");
  });

  it("renders all 5 views without NaN or undefined leaks", () => {
    const st = makeSampleState();
    const ui = {
      cycleView: "Ciclo 1/2027", pedSearch: "", pedType: "Todos", pedGroup: "lista",
      cobroFilter: "debe", cobroSearch: "", stockFilter: "todos", stockSearch: "",
      alertaFilter: "prioritarias", alertaCat: "Todas", alertaSearch: "",
    };
    for (const fn of [viewInicio, viewPedidos, viewCobros, viewStock, viewAlertas]) {
      const html = fn(st, ui);
      assert.ok(html.length > 200);
      assert.equal(html.includes("NaN"), false);
      assert.equal(html.includes(">undefined<"), false);
    }
    ui.pedGroup = "cliente";
    assert.ok(viewPedidos(st, ui).includes("María López"));
  });

  it("recalculates catalog and active En preparación orders when consultant % changes", () => {
    const st = makeSampleState();
    st.pedidos.push({
      id: "PED-PREP", ciclo: "Ciclo 1/2027", fecha: "2027-01-15", persona: "María López", tipo: "Cliente",
      codigo: "147407", producto: "Crema Algodón", categoria: "Crema Corporal", aroma: "Algodón",
      cantidad: 1, puntosUnit: 10, precioMayor: 39000, precioIntermedio: 46000, precioRevista: 52000,
      estado: "En preparación", notas: "",
    });
    st.config.descMayorPct = 35;
    const res = recalculatePricingForRules(st, { includeActiveOrders: true });
    assert.equal(res.catalogUpdated, 1);
    assert.equal(res.ordersUpdated, 1);
    assert.equal(st.catalogo[0].precioMayor, 33800);
    assert.equal(st.catalogo[0].precioIntermedio, 43000);
    // Entregado order remains untouched while En preparación order updates
    const delivered = st.pedidos.find((p) => p.id === "PED-1");
    const prep = st.pedidos.find((p) => p.id === "PED-PREP");
    assert.equal(delivered.precioMayor, 38000);
    assert.equal(prep.precioMayor, 33800);
    assert.equal(prep.precioIntermedio, 43000);
  });

  it("consolidates Natura checklist by code, groups orders by client, ranks top clients, and tracks avisado alerts", () => {
    const st = makeSampleState();
    const checklist = buildNaturaOrderChecklist(st, "Ciclo 1/2027");
    assert.equal(checklist.length, 1);
    assert.equal(checklist[0].cantidad, 8);
    assert.equal(checklist[0].puntosTotal, 80);

    const groups = groupOrdersByClient(st.pedidos.filter((p) => p.ciclo === "Ciclo 1/2027"));
    assert.equal(groups.length, 2);
    assert.equal(groups[0].nombre, "María López");

    const top = getTopClients(st, 5);
    assert.deepEqual(top, ["María López"]);

    const alertsBefore = computeProductAlerts(st, "2027-01-15");
    assert.equal(alertsBefore[0].avisado, false);
    st.alertasAvisadas = { "Ciclo 1/2027": [alertsBefore[0].alertKey] };
    const alertsAfter = computeProductAlerts(st, "2027-01-15");
    assert.equal(alertsAfter[0].avisado, true);
  });
});
