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
  const res = await fetch("/api/sync", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      data: state,
      expectedRev: state.rev || 0,
      force: Boolean(options.force),
    }),
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok && Boolean(json.ok), json };
}
