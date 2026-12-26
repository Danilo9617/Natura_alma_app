import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { mergeCatalogCycle, parseCatalogCsv, parseNaturaPages } from "../src/catalog-parser.js";

describe("Natura catalog PDF/CSV parser and cycle merge", () => {
  it("extracts codes, points, promo prices, categories, lines, and aromas from catalog pages", () => {
    const pages = [
      `
      Tododia
      Crema nutritiva para el cuerpo Algodón 400 ml
      (147407) 05 pts
      35.100 a $ de $ 46.800
      ml a $ 87,75
      Te ahorras $ 11.700

      Ekos
      Pulpa hidratante para manos Castaña 75 g
      de $ 42.000 a $ 31.500
      (98765) 04 pts

      Chronos
      Protector solar facial FPS 50
      (102397) 08 pts
      $ 77.000
      `,
    ];

    const items = parseNaturaPages(pages, "Ciclo 2/2027");
    assert.equal(items.length, 3);

    const crema = items.find((i) => i.codigo === "147407");
    assert.equal(crema.puntos, 5);
    assert.equal(crema.precioNormal, 46800);
    assert.equal(crema.precioRevista, 35100);
    assert.equal(crema.enPromo, true);
    assert.equal(crema.linea, "Tododia");
    assert.equal(crema.categoria, "Crema Corporal");
    assert.equal(crema.aroma, "Algodón");

    const pulpa = items.find((i) => i.codigo === "98765");
    assert.equal(pulpa.precioNormal, 42000);
    assert.equal(pulpa.precioRevista, 31500);
    assert.equal(pulpa.enPromo, true);
    assert.equal(pulpa.categoria, "Crema Manos / Pies");
    assert.equal(pulpa.aroma, "Castaña");

    const solar = items.find((i) => i.codigo === "102397");
    assert.equal(solar.precioRevista, 77000);
    assert.equal(solar.enPromo, false);
    assert.equal(solar.categoria, "Rostro / Solar");
  });

  it("parses CSV catalogs and merges cycles marking prior items non-vigente", () => {
    const csv = [
      "codigo;nombre;puntos;precio_revista;promo",
      "147407;Crema Algodón 400 ml;5;36000;SI",
      "55555;Jabón en barra Frutos rojos;3;24000;NO",
    ].join("\n");

    const parsed = parseCatalogCsv(csv, "Ciclo 2/2027");
    assert.equal(parsed.length, 2);

    const existing = [
      { codigo: "147407", nombre: "Crema Algodón", puntos: 5, precioRevista: 45000, precioMayor: 33750, precioIntermedio: 39000, vigente: true, enPromo: true },
      { codigo: "99999", nombre: "Producto Anterior", puntos: 4, precioRevista: 40000, precioMayor: 30000, precioIntermedio: 35000, vigente: true, enPromo: true },
    ];

    const { catalog, stats } = mergeCatalogCycle(existing, parsed, "Ciclo 2/2027", { descMayorPct: 25, redondeo: 1000 });
    assert.equal(stats.added, 1);
    assert.equal(stats.updated, 1);
    assert.equal(stats.promos, 1);

    const oldItem = catalog.find((c) => c.codigo === "99999");
    assert.equal(oldItem.vigente, false);
    assert.equal(oldItem.enPromo, false);

    const updatedItem = catalog.find((c) => c.codigo === "147407");
    assert.equal(updatedItem.vigente, true);
    assert.equal(updatedItem.enPromo, true);
    assert.ok(updatedItem.precioMayor <= updatedItem.precioIntermedio);
    assert.ok(updatedItem.precioIntermedio <= updatedItem.precioRevista);
  });
});
