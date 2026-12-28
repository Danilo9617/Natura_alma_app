export function catalogFingerprint(catalogo) {
  const list = Array.isArray(catalogo) ? catalogo : [];
  let hash = 2166136261;
  const s = `${list.length}|${list.map((c) => `${c.codigo}:${c.precioRevista}:${c.precioMayor}:${c.precioIntermedio}:${c.enPromo ? 1 : 0}:${c.vigente ? 1 : 0}`).join(";")}`;
  for (let i = 0; i < s.length; i++) {
    hash ^= s.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

export async function apiCheckAuth() {
  const res = await fetch("/api/auth", { credentials: "same-origin", cache: "no-store" });
  if (!res.ok) return null;
  return res.json();
}

export async function apiLogin(pin) {
  const res = await fetch("/api/auth", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pin }),
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok && Boolean(json.ok), json };
}

export async function apiLogout() {
  await fetch("/api/auth", { method: "DELETE", credentials: "same-origin" });
}

export async function apiPullState() {
  const res = await fetch("/api/sync", {
    method: "GET",
    credentials: "same-origin",
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok && Boolean(json.ok), json };
}

export async function apiPushState(state, options = {}) {
  const omitCatalog = Boolean(options.omitCatalog);
  const dataToSend = omitCatalog ? { ...state, catalogo: undefined } : state;
  const res = await fetch("/api/sync", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      data: dataToSend,
      expectedRev: state.rev || 0,
      force: Boolean(options.force),
      catalogOmitted: omitCatalog,
    }),
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok && Boolean(json.ok), json };
}
