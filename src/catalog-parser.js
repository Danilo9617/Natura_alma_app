import { calcIntermedio, calcMayorFromRevista } from "./utils.js";

const CATEGORY_RULES = [
  ["Crema Corporal", /crema\s+(nutritiva|hidratante|sorbete|para el cuerpo|corporal)|n[eé]ctar\s+(hidratante\s+)?(para el cuerpo|corporal)|pulpa\s+hidratante\s+(para el cuerpo|corporal)|leche\s+hidratante|hidratante\s+corporal|aceite\s+(trif[aá]sico|corporal|desodorante\s+corporal)|s[eè]ve|manteca\s+hidratante|crema\s+desodorante\s+nutritiva/i],
  ["Crema Manos / Pies", /pulpa\s+(hidratante\s+)?para\s+(manos|pies)|crema\s+(nutritiva\s+|hidratante\s+)?para\s+(manos|pies)|manos\s+y\s+u[ñn]as|n[eé]ctar.*manos|antise[ñn]ales\s+para\s+manos/i],
  ["Jabón", /jab[oó]n|jabones|sabonete|barra\s+puro\s+vegetal|crema\s+de\s+ba[ñn]o/i],
  ["Cabello", /shampoo|acondicionador|m[aá]scara\s+(reparadora|capilar|regeneradora|nutritiva|reconstructora)|crema\s+para\s+peinar|lumina|plant|patau[aá]|murumuru|cabello|antioleosidad|anticaspa|antica[ií]da|t[oó]nico\s+capilar|fluido\s+capilar|[oó]leo\s+capilar/i],
  ["Rostro / Solar", /chronos|s[eé]rum|protector\s+solar|post\s+solar|espuma\s+de\s+limpieza|gel\s+de\s+limpieza|agua\s+micelar|exfoliante\s+facial|antis[eñ]ales|antise[ñn]ales|contorno\s+de\s+ojos|hidratante\s+facial|desmaquillante|t[oó]nico\s+facial|concentrado|elixir\s+reductor|aclarador|biohidratante/i],
  ["Maquillaje", /labial|base\s+|corrector|m[aá]scara\s+(de\s+pesta[ñn]as|para\s+pesta[ñn]as|secret|2\s+en\s+1)|delineador|rubor|polvo\s+|gloss|b[aá]lsamo\s+labial|esmalte|l[aá]piz\s+para|sombra|primer\s+blur|brocha|pincel|iluminador|pesta[ñn]ina|cejas/i],
  ["Perfumería", /eau\s+de\s+(parfum|toilette)|colonia|body\s+splash|body\s+spray|spray\s+perfumado|kaiak|essencial|humor|luna|il[ií]a|homem|biograf[ií]a|kriska|[aá]guas|frescor|horus|paz\s+e\s+humor|una\s+instinct|tododia\s+body|perfume/i],
  ["Desodorante", /desodorante|roll-on|antitranspirante|deo\s+en\s+crema|deo\s+corporal/i],
  ["Kit / Rutina / Regalo", /\b(kit|rutina|regalo|estuche|bolsa|bolso|neceser)\b/i],
  ["Bebé / Hogar / Accesorios", /mam[aá]\s+y\s+beb[eé]|natur[eé]|creer\s+para\s+ver|difusor|toalla|organizador|llavero|vaso|espumador|jabonera|botella|taza|cuaderno/i],
];

const LINE_RULES = [
  ["Tododia", /tododia|t\s+ododia|ciruela|fresa\s+y\s+vainilla|frutos\s+rojos|mora\s+roja|jabuticaba|frambuesa\s+y\s+pimienta|avellana\s+y\s+casis|algod[oó]n|manzanilla\s+y\s+lavanda|acerola\s+e\s+hibisco|mora\s+y\s+flor\s+de\s+durazno|mango\s+rosa|nuez\s+pec[aá]n|cereza\s+y\s+avellana|macadamia|hierba\s+lim[oó]n/i],
  ["Ekos", /\bekos\b|casta[ñn]a|maracuy[aá]|pitanga|tukum[aá]|andiroba|buriti|murumuru|patau[aá]|a[çc]a[ií]|cumaru|cacao|ucuuba|priprioca|ishpink|breu\s+branco/i],
  ["Chronos", /chronos/i],
  ["Lumina", /lumina/i],
  ["Plant", /\bplant\b/i],
  ["Natura Solar", /natura\s+solar|protector\s+solar|post\s+solar/i],
  ["Kaiak", /kaiak/i],
  ["Humor", /humor/i],
  ["Essencial", /essencial/i],
  ["Luna", /\bluna\b/i],
  ["Ilía", /il[ií]a|ilia/i],
  ["Homem", /homem/i],
  ["Una", /\buna\b/i],
  ["Faces", /\bfaces\b/i],
  ["Biografía", /biograf[ií]a/i],
  ["Kriska", /kriska/i],
  ["Erva Doce", /erva\s+doce/i],
  ["Sève", /s[eè]ve/i],
  ["Mamá y Bebé", /mam[aá]\s+y\s+beb[eé]/i],
  ["Creer para Ver", /creer\s+para\s+ver/i],
];

const AROMA_PARTIALS = [
  ["ciruela y flor de vainilla", "Ciruela y flor de vainilla"],
  ["flor de vainilla", "Ciruela y flor de vainilla"],
  ["vainilla dorada", "Fresa y vainilla dorada"],
  ["frutos rojos", "Frutos rojos"],
  ["jabuticaba", "Mora roja y jabuticaba"],
  ["pimienta rosa", "Frambuesa y pimienta rosa"],
  ["avellana y casis", "Avellana y casis"],
  ["algod", "Algodón"],
  ["manzanilla", "Té de manzanilla y lavanda"],
  ["acerola", "Acerola e hibisco"],
  ["durazno", "Mora y flor de durazno"],
  ["mango rosa", "Mango rosa y agua de coco"],
  ["pecán", "Nuez pecán y cacao"],
  ["cereza y avellana", "Cereza y avellana"],
  ["macadamia", "Macadamia"],
  ["maracuy", "Maracuyá"],
  ["castañ", "Castaña"],
  ["tukum", "Tukumá"],
  ["andiroba", "Andiroba"],
  ["pitanga", "Pitanga"],
  ["patau", "Patauá"],
  ["murumuru", "Murumuru"],
  ["aça", "Açaí"],
  ["buriti", "Buriti"],
  ["cumaru", "Cumaru"],
  ["ucuuba", "Ucuuba"],
];

function cleanStr(s) {
  return String(s || "")
    .replace(/\bT\s+ododia\b/g, "Tododia")
    .replace(/\bT\s+e\b/g, "Te")
    .replace(/\bN\s+UEVO\b/g, "NUEVO")
    .replace(/\s+/g, " ")
    .replace(/^[\s\-•|.,:]+|[\s\-•|.,:]+$/g, "");
}

export function parseCOP(s) {
  const digits = String(s || "").replace(/[^\d]/g, "");
  if (!digits) return null;
  const val = parseInt(digits, 10);
  return val >= 2500 && val <= 950000 ? val : null;
}

export function detectCategory(text) {
  for (const [cat, re] of CATEGORY_RULES) {
    if (re.test(text)) return cat;
  }
  return "Otros";
}

export function detectLine(text) {
  for (const [line, re] of LINE_RULES) {
    if (re.test(text)) return line;
  }
  return "Natura";
}

export function detectAroma(text) {
  const low = String(text || "").toLowerCase();
  for (const [pat, label] of AROMA_PARTIALS) {
    if (low.includes(pat)) return label;
  }
  return "";
}

function isMetaLine(ln) {
  const s = ln.trim();
  if (s.length < 3) return true;
  if (/^(de\s*\$|a\s*\$|\$|a$|de$|%|de\s+descuento|descuento\d*|%\s*de|te\s+ahorras|unidad\s+a|ml\s+a|g\s+a|lanzamiento|nuevo|promoci[oó]n|exclusivo|favorito|intensidad|modelos:|las\s+im[aá]genes|el\s+tono\s+del|hace\s+bien|estar\s+bien|cada\s+uno|\d+\s*pts|\(\d+\)|[\d.]+$)/i.test(s)) {
    return true;
  }
  return /^\d+[.,]\d+$/.test(s);
}

export function extractPricesFromWindow(win, preferLast = false) {
  const pick = (re) => {
    const all = [...win.matchAll(re)];
    if (!all.length) return null;
    return preferLast ? all[all.length - 1] : all[0];
  };

  const m0 = pick(/a\s*\$\s*([\d.]{4,9})\s+a\s*\$\s*([\d.]{4,9})\s+(?:a\s*\$\s*([\d.]{4,9})\s+)?de\s*\$\s*([\d.]{4,9})/gi);
  if (m0) {
    const pDe = parseCOP(m0[4]);
    const pA = parseCOP(m0[3] ? m0[2] : m0[1]);
    if (pA && pDe) return { precioNormal: pDe, precioRevista: pA, enPromo: true };
  }

  const m1 = pick(/([\d.]{4,9})\s+a\s+\$\s+de\s+\$\s*([\d.]{4,9})/gi);
  const m2 = pick(/de\s*\$\s*([\d.]{4,9})\s+a\s*\$\s*([\d.]{4,9})/gi);
  const m3 = pick(/de\s*\$\s*([\d.]{4,9})\s+([\d.]{4,9})\s+a\s*\$/gi);

  const promoCandidates = [
    m1 && { idx: m1.index, pDe: parseCOP(m1[2]), pA: parseCOP(m1[1]) },
    m2 && { idx: m2.index, pDe: parseCOP(m2[1]), pA: parseCOP(m2[2]) },
    m3 && { idx: m3.index, pDe: parseCOP(m3[1]), pA: parseCOP(m3[2]) },
  ].filter((c) => c && c.pA && c.pDe);

  if (promoCandidates.length) {
    promoCandidates.sort((a, b) => preferLast ? (b.idx - a.idx) : (a.idx - b.idx));
    const best = promoCandidates[0];
    return { precioNormal: best.pDe, precioRevista: best.pA, enPromo: true };
  }

  const cleaned = win
    .replace(/(?:unidad|ml|g)\s+a\s+\$\s*[\d.,]+/gi, "")
    .replace(/te\s+ahorras\s+\$\s*[\d.,]+/gi, "");
  const matches = [...cleaned.matchAll(/\$\s*([\d.]{4,9})(?!\s*,)/g)]
    .map((m) => parseCOP(m[1]))
    .filter(Boolean);
  if (matches.length) {
    const chosen = preferLast ? matches[matches.length - 1] : matches[0];
    return { precioNormal: chosen, precioRevista: chosen, enPromo: false };
  }
  return { precioNormal: 0, precioRevista: 0, enPromo: false };
}

export function parseNaturaPages(pagesText, cycleName = "") {
  const byCode = new Map();

  for (let pIdx = 0; pIdx < pagesText.length; pIdx++) {
    const rawTxt = String(pagesText[pIdx] || "");
    if (!rawTxt.trim()) continue;

    const lines = rawTxt.split(/\r?\n/).map(cleanStr).filter(Boolean);
    const fullFlat = lines.join(" ");
    const pageLineCtx = detectLine(fullFlat.slice(0, 400));
    const pageAroma = detectAroma(fullFlat.slice(0, 500));
    const joined = lines.join("\n");

    const matches = [...joined.matchAll(/\((\d{4,6})\)\s*(\d+)\s*pts/gi)];
    for (let i = 0; i < matches.length; i++) {
      const m = matches[i];
      const code = m[1];
      const puntos = parseInt(m[2], 10) || 0;
      const start = m.index;
      const end = start + m[0].length;
      const prevEnd = i > 0 ? matches[i - 1].index + matches[i - 1][0].length : 0;
      const nextStart = i + 1 < matches.length ? matches[i + 1].index : joined.length;

      const beforeSeg = joined.slice(Math.max(prevEnd, start - 280), start);
      const afterSeg = joined.slice(end, Math.min(nextStart, end + 140));

      let prices = extractPricesFromWindow(afterSeg.replace(/\n/g, " "), false);
      if (!prices.precioRevista) prices = extractPricesFromWindow(beforeSeg.replace(/\n/g, " "), true);
      if (!prices.precioRevista) prices = extractPricesFromWindow((beforeSeg + " " + afterSeg).replace(/\n/g, " "), false);

      const bLines = beforeSeg.split("\n").filter((ln) => !isMetaLine(ln));
      const nameCands = [];
      for (let j = bLines.length - 1; j >= 0; j--) {
        const ln = bLines[j];
        if (ln.includes("$") || /te ahorras|descuento|unidad a|ml a|g a/i.test(ln)) {
          if (nameCands.length) break;
          continue;
        }
        if (/^(Floral|Frutal|C[ií]trico|Amaderado|Dulce|Arom[aá]tico|Chipre|Especiado|Hecho con|Piel |Hasta \d+|12hs|24h|48h|72\s*h)/i.test(ln)) {
          if (nameCands.length) break;
          continue;
        }
        if (ln.length > 75) {
          if (nameCands.length) break;
          continue;
        }
        nameCands.push(ln);
        if (nameCands.join(" ").length > 55 || nameCands.length >= 3) break;
      }
      nameCands.reverse();
      let nombre = cleanStr(nameCands.join(" "));

      if (!nombre) {
        const aLines = afterSeg.split("\n").filter((ln) => !isMetaLine(ln) && !ln.includes("$") && ln.length <= 65);
        nombre = cleanStr(aLines.slice(0, 2).join(" "));
      }
      if (!nombre) nombre = `Producto Natura ${code}`;

      const ctx = `${nombre} ${pageLineCtx} ${pageAroma}`;
      const linea = detectLine(nombre) !== "Natura" ? detectLine(nombre) : pageLineCtx;
      const categoria = detectCategory(ctx);
      const aroma = detectAroma(nombre) || pageAroma;

      const existing = byCode.get(code);
      if (!existing || (!existing.precioRevista && prices.precioRevista) || (prices.enPromo && !existing.enPromo)) {
        byCode.set(code, {
          codigo: code,
          nombre,
          linea,
          categoria,
          aroma,
          puntos,
          precioNormal: prices.precioNormal,
          precioRevista: prices.precioRevista,
          enPromo: prices.enPromo,
          vigente: true,
          ciclo: cycleName,
          pagina: String(pIdx + 1),
        });
      }
    }
  }

  return Array.from(byCode.values());
}

export function parseCatalogCsv(csvText, cycleName = "") {
  const lines = String(csvText || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return [];
  const sep = lines[0].includes(";") ? ";" : (lines[0].includes("\t") ? "\t" : ",");
  const headers = lines[0].split(sep).map((h) => h.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
  const idxOf = (...keys) => headers.findIndex((h) => keys.some((k) => h.includes(k)));

  const iCod = idxOf("codigo", "code");
  const iNom = idxOf("nombre", "producto", "name");
  const iPts = idxOf("punto", "pts");
  const iRev = idxOf("revista", "precio");
  const iMay = idxOf("costo", "mayor");
  const iInt = idxOf("intermedio");
  const iPro = idxOf("promo");
  const iLin = idxOf("linea");
  const iCat = idxOf("categ");
  const iAro = idxOf("aroma");
  if (iCod === -1 || iNom === -1) return [];

  const out = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(sep).map((c) => c.trim().replace(/^"|"$/g, ""));
    const codigo = cols[iCod] || "";
    const nombre = cols[iNom] || "";
    if (!codigo || !nombre) continue;
    const precioRevista = iRev >= 0 ? (parseCOP(cols[iRev]) || 0) : 0;
    const precioMayor = iMay >= 0 ? (parseCOP(cols[iMay]) || 0) : 0;
    const precioIntermedio = iInt >= 0 ? (parseCOP(cols[iInt]) || 0) : 0;
    const enPromo = iPro >= 0 ? /^(si|sí|1|true|x)$/i.test(cols[iPro] || "") : false;
    out.push({
      codigo,
      nombre,
      linea: (iLin >= 0 && cols[iLin]) || detectLine(nombre),
      categoria: (iCat >= 0 && cols[iCat]) || detectCategory(nombre),
      aroma: (iAro >= 0 && cols[iAro]) || detectAroma(nombre),
      puntos: iPts >= 0 ? (parseInt(cols[iPts], 10) || 0) : 0,
      precioNormal: precioRevista,
      precioRevista,
      precioMayor,
      precioIntermedio,
      enPromo,
      vigente: true,
      ciclo: cycleName,
      pagina: "",
    });
  }
  return out;
}

export function mergeCatalogCycle(existingCatalog, parsedItems, cycleName, config = {}) {
  const descPct = Number(config.descMayorPct) || 25;
  const redond = Number(config.redondeo) || 1000;
  const byCode = new Map();

  for (const old of (existingCatalog || [])) {
    byCode.set(old.codigo, { ...old, vigente: false, enPromo: false });
  }

  let added = 0;
  let updated = 0;
  let promos = 0;

  for (const raw of (parsedItems || [])) {
    const prev = byCode.get(raw.codigo);
    const rev = Number(raw.precioRevista) || (prev ? prev.precioRevista : 0);
    const may = Number(raw.precioMayor) || (rev > 0 ? calcMayorFromRevista(rev, descPct) : (prev ? prev.precioMayor : 0));
    const inter = Number(raw.precioIntermedio) || (rev > 0 ? calcIntermedio(may, rev, redond) : (prev ? prev.precioIntermedio : 0));
    const merged = {
      codigo: raw.codigo,
      nombre: raw.nombre && !raw.nombre.startsWith("Producto Natura ") ? raw.nombre : (prev?.nombre || raw.nombre),
      linea: raw.linea !== "Natura" ? raw.linea : (prev?.linea || "Natura"),
      categoria: raw.categoria !== "Otros" ? raw.categoria : (prev?.categoria || "Otros"),
      aroma: raw.aroma || prev?.aroma || "",
      puntos: Number(raw.puntos) || prev?.puntos || 0,
      precioNormal: Number(raw.precioNormal) || rev,
      precioRevista: rev,
      precioMayor: may,
      precioIntermedio: inter,
      enPromo: Boolean(raw.enPromo),
      vigente: true,
      ciclo: cycleName || raw.ciclo || "",
      pagina: raw.pagina || prev?.pagina || "",
      updatedAt: new Date().toISOString(),
    };
    if (prev) updated++;
    else added++;
    if (merged.enPromo) promos++;
    byCode.set(raw.codigo, merged);
  }

  const catalog = Array.from(byCode.values()).sort(
    (a, b) => (Number(b.vigente) - Number(a.vigente)) || (Number(b.enPromo) - Number(a.enPromo)) || a.nombre.localeCompare(b.nombre, "es")
  );
  return { catalog, stats: { totalParsed: parsedItems.length, added, updated, promos } };
}
