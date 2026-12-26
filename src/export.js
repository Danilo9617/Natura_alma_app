import {
  computeClientBalances,
  computeProductAlerts,
  computeStockStatus,
  getCycleDate,
} from "./metrics.js";
import { todayISO } from "./utils.js";

function xmlEsc(v) {
  return String(v == null ? "" : v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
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

function downloadBlob(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

export function exportToExcel(state) {
  const balances = computeClientBalances(state);
  const alerts = computeProductAlerts(state);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles><Style ss:ID="hdr"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#3A1F1B" ss:Pattern="Solid"/></Style></Styles>
  ${buildWorksheetXml("Pedidos", ["ID", "Ciclo", "Fecha", "Persona", "Tipo", "Código", "Producto", "Categoría", "Cant", "Pts Unit", "Pts Total", "Costo Consultora", "Precio Intermedio", "Precio Revista", "Total Costo Consultora", "Total Cobro", "Estado", "Notas"],
    state.pedidos.map((p) => [p.id, p.ciclo, getCycleDate(state, p.ciclo), p.persona, p.tipo, p.codigo, p.producto, p.categoria, p.cantidad, p.puntosUnit, p.puntosUnit * p.cantidad, p.precioMayor, p.precioIntermedio, p.precioRevista, p.precioMayor * p.cantidad, p.tipo === "Propio Alma" ? 0 : p.precioIntermedio * p.cantidad, p.estado, p.notas]))}
  ${buildWorksheetXml("Estado_Clientes", ["Cliente", "Pedidos", "Último Ciclo", "Total Cobrado", "Total Pagado", "Saldo Pendiente", "Saldo a Favor", "Estado"],
    balances.map((c) => [c.nombre, c.lineas, c.ultimoCiclo, c.totalCobrado, c.totalPagado, c.saldo, c.saldoFavor, c.saldo > 0 ? "DEBE" : (c.saldoFavor > 0 ? "A FAVOR" : "AL DÍA")]))}
  ${buildWorksheetXml("Stock", ["ID", "Código", "Producto", "Línea", "Categoría", "Aroma", "Cantidad", "Costo Consultora", "Intermedio", "Revista", "Vencimiento", "Alerta", "Notas"],
    state.stock.map((s) => [s.id, s.codigo, s.producto, s.linea, s.categoria, s.aroma, s.cantidad, s.precioMayor, s.precioIntermedio, s.precioRevista, s.fechaVencimiento, computeStockStatus(state, s).label, s.notas]))}
  ${buildWorksheetXml("Pagos", ["ID", "Fecha", "Ciclo", "Cliente", "Monto", "Medio", "Notas"],
    state.pagos.map((p) => [p.id, p.fecha, p.ciclo, p.persona, p.monto, p.medio, p.notas]))}
  ${buildWorksheetXml("Alertas_Productos", ["Cliente", "Código", "Producto", "Categoría", "Último Ciclo", "Meses", "Vigente", "Promo", "Stock Casa", "Intermedio Hoy", "Acción"],
    alerts.map((a) => [a.cliente, a.codigo, a.producto, a.categoria, a.ultimoCiclo, a.meses, a.vigente ? "SÍ" : "NO", a.enPromo ? "SÍ" : "NO", a.stockUds, a.precioIntermedio, a.etiqueta]))}
  ${buildWorksheetXml("Ciclos", ["Ciclo", "Año", "Fecha", "Factura Natura", "Envío", "Notas"],
    state.ciclos.map((c) => [c.nombre, c.anio, c.fecha, c.facturaNatura || "", c.gastoEnvio, c.notas]))}
</Workbook>`;
  downloadBlob(xml, `Natura_Alma_${todayISO()}.xls`, "application/vnd.ms-excel");
}

export function exportJSON(state) {
  downloadBlob(JSON.stringify(state, null, 2), `Natura_Alma_Respaldo_${todayISO()}.json`, "application/json");
}
