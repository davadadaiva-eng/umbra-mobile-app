/* Umbra mobile — live backend + local state.
 * Nothing here invents data: companions come from the desktop roster
 * (umbra.companions.local), activity from the backend task list and the
 * umbra.activity.v1 log the desktop already writes. */

import { avatarSVG, lookOf } from "./avatar.js";

const LS = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }
};

export const backend = {
  base() {
    let url = String(localStorage.getItem("umbra.backendUrl") || "").trim().replace(/^["']+|["']+$/g, "");
    if (!url) url = "http://127.0.0.1:8787";
    return String(url).replace(/\/+$/, "");
  },
  setBase(url) {
    localStorage.setItem("umbra.backendUrl", String(url || "").trim());
  },
  token() {
    const auth = LS.get("umbra.auth", null);
    return (auth && auth.access_token) || "";
  },
  online: false
};

async function request(url, opts = {}) {
  const headers = { "Content-Type": "application/json" };
  const token = backend.token();
  if (token) headers.Authorization = "Bearer " + token;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs || 15000);
  let res;
  try {
    res = await fetch(url, {
      method: opts.method || "GET",
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      signal: ctrl.signal
    });
  } catch (err) {
    clearTimeout(timer);
    throw new Error("Check your internet connection");
  }
  clearTimeout(timer);
  let json = {};
  try {
    json = await res.json();
  } catch {}
  if (!res.ok) throw new Error((json && (json.error || json.message)) || "HTTP " + res.status);
  return json || {};
}

export function api(path, opts = {}) {
  return request(backend.base() + path, opts);
}

export async function ping() {
  try {
    await api("/api/health", { timeoutMs: 4000 });
    backend.online = true;
  } catch {
    backend.online = false;
  }
  return backend.online;
}

/* ── companions ─────────────────────────────────────────────────────── */
export const agentIdFor = (key) =>
  String(key || "")
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "agent";

/* Agents come from the backend (GET /api/agents/pcs). The desktop roster
 * supplies the role, portrait and look when it has the same key. */
let remoteAgents = LS.get("umbra.mobile.roster.cache", []) || [];

export function roster() {
  const rows = LS.get("umbra.companions.local", null) || LS.get("umbra.companions", null) || [];
  const list = Array.isArray(rows) ? rows.filter((row) => row && row.name) : [];
  const mapped = list.map((row, index) => {
    const key = row.key || agentIdFor(row.name) || "agent-" + index;
    return {
      key,
      agentId: row.agentId || agentIdFor(key),
      name: row.name,
      role: row.role || "Companion",
      avatar: row.avatar || "",
      subtitle: row.subtitle || "",
      chips: Array.isArray(row.chips) ? row.chips : [],
      added: true
    };
  });
  /* Agents you added stay first. Backend agents fill the rest. */
  const seen = new Set(mapped.map((agent) => agent.key));
  return mapped.concat(remoteAgents.filter((agent) => !seen.has(agent.key)));
}

export function setRemoteRoster(rows) {
  remoteAgents = Array.isArray(rows) ? rows : [];
  LS.set("umbra.mobile.roster.cache", remoteAgents);
}

export function remoteRoster() {
  return remoteAgents;
}

export async function syncRoster() {
  let res;
  try {
    res = await api("/api/agents/pcs", { timeoutMs: 25000 });
  } catch {
    return remoteAgents;
  }
  const local = LS.get("umbra.companions.local", []) || [];
  const byKey = new Map((Array.isArray(local) ? local : []).map((row) => [row.key, row]));
  const rows = (Array.isArray(res.pcs) ? res.pcs : [])
    .filter((pc) => pc && pc.agentId)
    .map((pc) => {
      const saved = byKey.get(pc.agentId) || {};
      return {
        key: pc.agentId,
        agentId: pc.agentId,
        name: pc.name || pc.agentId,
        role: saved.role || "Companion",
        avatar: saved.avatar || "",
        subtitle: saved.subtitle || "",
        chips: Array.isArray(saved.chips) ? saved.chips : [],
        running: !!pc.running,
        cdpPort: pc.cdpPort || null,
        audit: Array.isArray(pc.audit) ? pc.audit : []
      };
    });
  if (rows.length) setRemoteRoster(rows);
  return rows.length ? rows : remoteAgents;
}

export function saveRoster(list) {
  LS.set("umbra.companions.local", list);
}

/* Add one agent to the list you own. Backend agents never go in it. */
export function addLocalAgent(agent) {
  const rows = LS.get("umbra.companions.local", []) || [];
  const list = Array.isArray(rows) ? rows : [];
  if (list.some((row) => row && row.key === agent.key)) return;
  LS.set("umbra.companions.local", list.concat([agent]));
}

export function findAgent(key) {
  const list = roster();
  return list.find((a) => a.key === key || a.agentId === key) || list[0] || null;
}

export function hash(text) {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h;
}

const PALETTE = ["#dfe3f2", "#9fe8d3", "#9ad6ff", "#c6b7ff", "#ffc2de", "#ffd39a"];

export function lookFor(agent) {
  if (!agent) return lookOf(null);
  const saved = LS.get("umbra.mobile.look." + agent.key, null);
  if (saved) return lookOf(saved);
  const seed = hash(agent.key + agent.name);
  return lookOf({ shape: "cloud", color: PALETTE[seed % PALETTE.length], eyes: ["dot", "wide", "happy", "sleepy"][seed % 4] });
}

export function saveLook(agent, look) {
  LS.set("umbra.mobile.look." + agent.key, look);
  const rows = LS.get("umbra.companions.local", []) || [];
  const list = (Array.isArray(rows) ? rows : []).map((row) =>
    row && row.key === agent.key ? Object.assign({}, row, { avatar: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(avatarSVG(look)) }) : row
  );
  LS.set("umbra.companions.local", list);
}

/* Give the agent a ready-made look. The picture replaces the drawn avatar,
 * so the saved drawn look is removed. */
export function setAgentAvatar(agent, src) {
  if (!agent || !src) return;
  localStorage.removeItem("umbra.mobile.look." + agent.key);
  const rows = LS.get("umbra.companions.local", []) || [];
  const list = Array.isArray(rows) ? rows : [];
  const same = (row) => row && (String(row.key) === String(agent.key) || String(row.agentId) === String(agent.key));
  const next = list.map((row) => (same(row) ? Object.assign({}, row, { avatar: src }) : row));
  /* An agent from the backend has no saved row yet. Save one, so the
   * picture also shows in the sidebar and on the agents page. */
  if (!list.some(same)) {
    next.push({ key: agent.key, agentId: agent.agentId || agent.key, name: agent.name, role: agent.role || "Companion", avatar: src });
  }
  LS.set("umbra.companions.local", next);
}

export function isPublic(agent) {
  const flag = LS.get("umbra.mobile.public." + agent.key, null);
  return flag === null ? true : !!flag;
}
export function setPublic(agent, value) {
  LS.set("umbra.mobile.public." + agent.key, !!value);
}

/* The one place that decides how a companion is drawn. */
export function avatarMarkup(agent, opts = {}) {
  if (!agent) return avatarSVG(lookOf(null), opts);
  const saved = LS.get("umbra.mobile.look." + agent.key, null);
  const looksLikeImage = agent.avatar && !/^<svg|^data:image\/svg/.test(agent.avatar);
  if (agent.avatar && !saved && looksLikeImage) {
    return `<img class="ava-img" src="${escapeAttr(agent.avatar)}" alt="" loading="lazy">`;
  }
  return avatarSVG(lookFor(agent), opts);
}

/* ── the operator's own profile ─────────────────────────────────────── */
const PROFILE_DEFAULT = {
  name: "Your Umbra",
  handle: "umbra",
  bio: "This is your profile. Each public companion has a sub-profile under it and posts its work here."
};
export function profile() {
  return Object.assign({}, PROFILE_DEFAULT, LS.get("umbra.profile", {}) || {});
}
export function saveProfile(next) {
  LS.set("umbra.profile", Object.assign(profile(), next || {}));
}

/* ── account: Supabase auth, login, signup, onboarding ──────────────── */
/* The publishable key is the public one. The secret key stays out of this
 * app: anything in a browser file is visible to every visitor. */
const SUPABASE = {
  url: "https://wsluncmaitdbjivnozhu.supabase.co",
  key: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndzbHVuY21haXRkYmppdm5vemh1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODY1MzAzNjAsImV4cCI6MjEwMjEwNjM2MH0.Dh6dBtutep0Fet8VA-BeG6khBlARSorDBRri7bNKw_Q"
};

const SESSION_KEY = "umbra.mobile.session";

function authMessage(data, status) {
  const msg = String((data && (data.msg || data.message || data.error_description || data.error)) || "");
  if (/error sending confirmation email|unexpected_failure/i.test(msg)) return "Supabase could not send the confirm email. Turn off Confirm email or set custom SMTP in Supabase. See mobile/supabase/EMAIL_FIX.md.";
  if (/invalid login credentials/i.test(msg)) return "Wrong email or password.";
  if (/email not confirmed/i.test(msg)) return "Confirm your email first. Check your inbox.";
  if (/already registered|already exists/i.test(msg)) return "That email already has an account. Sign in instead.";
  if (/password should be at least/i.test(msg)) return "Use a password with at least 6 characters.";
  if (/rate limit|too many/i.test(msg)) return "Too many tries. Wait a minute, then try again.";
  if (/signups? not allowed|signup.*disabled/i.test(msg)) return "New accounts are closed right now.";
  return msg || "Sign in failed (" + status + ").";
}

async function supaFetch(path, opts = {}) {
  const headers = { apikey: SUPABASE.key, "Content-Type": "application/json" };
  if (opts.token) headers.Authorization = "Bearer " + opts.token;
  if (opts.prefer) headers.Prefer = opts.prefer;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  let res;
  try {
    res = await fetch(SUPABASE.url + path, {
      method: opts.method || "GET",
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      signal: ctrl.signal
    });
  } catch {
    clearTimeout(timer);
    throw new Error("Check your internet connection");
  }
  clearTimeout(timer);
  let data = {};
  try { data = await res.json(); } catch {}
  if (!res.ok) throw new Error(authMessage(data, res.status));
  return data || {};
}

function handleFor(email) {
  const base = String(email || "").split("@")[0].toLowerCase()
    .replace(/[^a-z0-9_]/g, "_").replace(/^_+|_+$/g, "").slice(0, 24);
  return base || "umbra";
}

function makeSession(payload, prev) {
  const user = (payload && payload.user) || (prev && prev.user) || {};
  const meta = user.user_metadata || {};
  const email = user.email || (prev && prev.email) || "";
  const name = meta.name || meta.full_name || (prev && prev.name) || String(email).split("@")[0] || "Umbra user";
  return {
    id: user.id || (prev && prev.id) || "",
    email,
    name,
    handle: meta.handle || (prev && prev.handle) || handleFor(email),
    bio: meta.bio || (prev && prev.bio) || "",
    apiKey: (payload && payload.access_token) || (prev && prev.apiKey) || "",
    refresh: (payload && payload.refresh_token) || (prev && prev.refresh) || "",
    expiresAt: payload && payload.expires_at ? payload.expires_at * 1000 : Date.now() + Number((payload && payload.expires_in) || 3600) * 1000
  };
}

export function session() {
  const row = LS.get(SESSION_KEY, null);
  return row && row.id && row.apiKey ? row : null;
}

export function saveSession(user) {
  if (!user) return;
  LS.set(SESSION_KEY, user);
  if (user.apiKey) LS.set("umbra.auth", { access_token: user.apiKey });
  const local = profile();
  const lastAccount = LS.get("umbra.mobile.account", "");
  const switched = !!(lastAccount && lastAccount !== user.id);
  if (user.name && (switched || !local.name || local.name === PROFILE_DEFAULT.name)) {
    saveProfile({ name: user.name, handle: user.handle || PROFILE_DEFAULT.handle });
  }
  LS.set("umbra.mobile.account", user.id);
}
export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem("umbra.auth");
}

/* Keep the sign-in alive across visits. The refresh token is rotated and
 * saved again, so the user stays signed in until they sign out. */
export async function restoreSession() {
  const row = session();
  if (!row || !row.refresh) return row;
  if (row.expiresAt && row.expiresAt - Date.now() > 60000) {
    syncSupabaseProfile(row);
    ensureHandle(row);
    return row;
  }
  try {
    const payload = await supaFetch("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: { refresh_token: row.refresh } });
    const next = makeSession(payload, row);
    saveSession(next);
    syncSupabaseProfile(next);
    ensureHandle(next);
    return next;
  } catch {
    return row;
  }
}

/* The display name goes to two places.
 * 1. The account metadata (PUT /auth/v1/user). Supabase lets a signed-in
 *    user write this, so the name always saves.
 * 2. The public profiles table. Row Level Security may refuse it. When
 *    that happens the app stops trying for a day and keeps the name on
 *    this device, so the console stays clean.
 * A blocked table row is not a sign-in error, so this never throws. */
const PROFILES_BLOCKED_KEY = "umbra.mobile.profilesBlocked";

export function profileTableBlocked() {
  return Number(localStorage.getItem(PROFILES_BLOCKED_KEY) || 0) > Date.now();
}

export function clearProfileTableBlock() {
  localStorage.removeItem(PROFILES_BLOCKED_KEY);
}

export async function syncSupabaseProfile(user) {
  const row = user || session();
  if (!row || !row.id || !row.apiKey) return false;
  const name = String(row.name || row.email || "Umbra user").slice(0, 80);
  const handle = cleanHandle(row.handle || handleFor(row.email));
  let saved = false;
  try {
    await supaFetch("/auth/v1/user", {
      method: "PUT",
      token: row.apiKey,
      body: { data: { name, display_name: name, handle } }
    });
    saved = true;
  } catch {}
  if (profileTableBlocked()) return saved;
  const body = { id: row.id, display_name: name, handle, updated_at: new Date().toISOString() };
  try {
    await supaFetch("/rest/v1/profiles?on_conflict=id", {
      method: "POST",
      token: row.apiKey,
      prefer: "resolution=merge-duplicates,return=minimal",
      body
    });
    return true;
  } catch (err) {
    const msg = String((err && err.message) || "");
    if (/row-level security|permission|policy|not allowed|jwt|42501|401|403/i.test(msg)) {
      localStorage.setItem(PROFILES_BLOCKED_KEY, String(Date.now() + 24 * 60 * 60 * 1000));
    }
    return saved;
  }
}

/* ── handles: one row for each handle, the key stops any repeat ──────── */
export const HANDLE_RE = /^[a-z0-9_]{3,24}$/;

export function cleanHandle(value) {
  return String(value || "").trim().replace(/^@+/, "").toLowerCase()
    .replace(/[^a-z0-9_]/g, "_").replace(/^_+|_+$/g, "").slice(0, 24);
}

/* The handles table may not exist until the owner runs handles.sql. In
 * that case the app must still work, so every call below treats it as
 * "check not possible" and never shows a database error to the user. */
function missingHandlesTable(err) {
  return /could not find the table|schema cache|does not exist|PGRST205/i.test(String(err && err.message || err));
}

export function handleProtection() {
  return session() ? LS.get("umbra.mobile.handlesOk", null) : null;
}

/* The handles table has a primary key on the handle, so the database
 * refuses a second row with the same name. Reading it needs no token. */
export async function handleTaken(handle) {
  const clean = cleanHandle(handle);
  if (!clean) return false;
  try {
    const rows = await supaFetch("/rest/v1/handles?handle=eq." + encodeURIComponent(clean) + "&select=handle");
    LS.set("umbra.mobile.handlesOk", true);
    return Array.isArray(rows) && rows.length > 0;
  } catch (err) {
    if (missingHandlesTable(err)) {
      LS.set("umbra.mobile.handlesOk", false);
      return false;
    }
    throw err;
  }
}

/* Claim the handle for this user. False means someone else has it. */
export async function claimHandle(handle, user) {
  const row = user || session();
  const clean = cleanHandle(handle);
  if (!row || !row.id) throw new Error("Sign in first.");
  if (!HANDLE_RE.test(clean)) throw new Error("Use 3 to 24 letters, numbers or _.");
  try {
    await supaFetch("/rest/v1/handles", {
      method: "POST",
      token: row.apiKey,
      prefer: "return=minimal",
      body: { handle: clean, user_id: row.id }
    });
    LS.set("umbra.mobile.handlesOk", true);
    return true;
  } catch (err) {
    const message = String(err && err.message || err);
    if (/duplicate|unique|already exists|409/i.test(message)) return false;
    throw err;
  }
}

async function handleOfUser(row) {
  const rows = await supaFetch("/rest/v1/handles?user_id=eq." + encodeURIComponent(row.id) + "&select=handle", { token: row.apiKey });
  return Array.isArray(rows) && rows.length ? rows[0].handle : "";
}

/* After sign-in, make sure this user owns a handle in Supabase. If the
 * wanted one is gone, a number is added. Failure never blocks sign-in. */
export async function ensureHandle(user) {
  const row = user || session();
  if (!row || !row.id || !row.apiKey) return row;
  try {
    const owned = await handleOfUser(row);
    if (owned) {
      LS.set("umbra.mobile.handlesOk", true);
      if (owned === row.handle) return row;
      const next = Object.assign({}, row, { handle: owned });
      saveSession(next);
      saveProfile({ handle: owned });
      return next;
    }
    let wanted = cleanHandle(row.handle || handleFor(row.email));
    if (!HANDLE_RE.test(wanted)) wanted = cleanHandle(handleFor(row.email)) || "umbra";
    let free = await claimHandle(wanted, row);
    let tries = 2;
    while (!free && tries < 40) {
      const next = cleanHandle(wanted.slice(0, 20) + tries);
      free = await claimHandle(next, row);
      if (free) wanted = next;
      tries += 1;
    }
    if (free) {
      const next = Object.assign({}, row, { handle: wanted });
      saveSession(next);
      saveProfile({ handle: wanted });
      return next;
    }
  } catch {}
  return row;
}

/* Move the user's own handle to a new name. False means it is taken.
 * Any other problem (table missing, no network) keeps the handle on this
 * device and turns the check off, so the user can still save a profile. */
export async function changeHandle(nextHandle) {
  const row = session();
  const clean = cleanHandle(nextHandle);
  if (!row || !row.id) return false;
  if (!HANDLE_RE.test(clean)) throw new Error("Use 3 to 24 letters, numbers or _.");
  if (clean === row.handle) return true;
  let taken = false;
  try {
    taken = await handleTaken(clean);
  } catch {
    LS.set("umbra.mobile.handlesOk", false);
  }
  if (taken) return false;
  try {
    await supaFetch("/rest/v1/handles?user_id=eq." + encodeURIComponent(row.id), {
      method: "PATCH",
      token: row.apiKey,
      prefer: "return=minimal",
      body: { handle: clean }
    });
    LS.set("umbra.mobile.handlesOk", true);
  } catch (err) {
    const message = String(err && err.message || err);
    if (/duplicate|unique|409/i.test(message)) return false;
    LS.set("umbra.mobile.handlesOk", false);
  }
  saveSession(Object.assign({}, row, { handle: clean }));
  saveProfile({ handle: clean });
  return true;
}

export async function signup(email, password, name, wantedHandle) {
  const handle = cleanHandle(wantedHandle || handleFor(email)) || handleFor(email);
  const payload = await supaFetch("/auth/v1/signup", {
    method: "POST",
    body: { email, password, data: { name, handle } }
  });
  if (!payload.access_token) {
    /* Email confirmation is on: the account exists, but there is no session yet. */
    return { id: (payload.user && payload.user.id) || payload.id || "", name, email, handle, pending: true };
  }
  const user = makeSession(payload);
  saveSession(user);
  syncSupabaseProfile(user);
  const claimed = await claimHandle(user.handle || handle, user).catch(() => true);
  if (!claimed) throw new Error("A second user took that handle. Pick another one in Settings.");
  return user;
}

export async function login(email, password) {
  const payload = await supaFetch("/auth/v1/token?grant_type=password", {
    method: "POST",
    body: { email, password }
  });
  const user = makeSession(payload);
  saveSession(user);
  syncSupabaseProfile(user);
  await ensureHandle(user);
  return session();
}
/* Send the reset email. Supabase returns ok even for unknown emails, so
 * the screen cannot be used to find out who has an account. */
export async function recoverPassword(email) {
  await supaFetch("/auth/v1/recover", { method: "POST", body: { email } });
  return true;
}

/* Read the token from the reset link. Supabase sends it in the hash:
 * #access_token=...&type=recovery&refresh_token=... */
export function recoveryFromHash(hash) {
  const raw = String(hash || "").replace(/^#/, "");
  if (!/(^|&)type=recovery(&|$)/.test(raw)) return null;
  const params = new URLSearchParams(raw);
  const token = params.get("access_token");
  return token ? { token, refresh: params.get("refresh_token") || "" } : null;
}

/* Set the new password with the short-lived token from the reset link. */
export async function updatePassword(token, password) {
  if (!token) throw new Error("The reset link is not valid. Send a new one.");
  await supaFetch("/auth/v1/user", { method: "PUT", token, body: { password } });
  return true;
}

export function onboardingAnswers(userId) {
  return LS.get("umbra.mobile.onboarding." + userId, null);
}
export function saveOnboarding(userId, answers) {
  LS.set("umbra.mobile.onboarding." + userId, Object.assign({ at: Date.now() }, answers || {}));
}

/* ── people: friends and direct messages (this device) ─────────────── */
const FRIENDS_KEY = "umbra.mobile.friends";
const REQUESTS_KEY = "umbra.mobile.friendRequests";

function handleKey(handle) {
  return String(handle || "").trim().toLowerCase();
}

export function friends() {
  const rows = LS.get(FRIENDS_KEY, []);
  return Array.isArray(rows) ? rows : [];
}
export function friendRequests() {
  const rows = LS.get(REQUESTS_KEY, []);
  return Array.isArray(rows) ? rows : [];
}
export function isFriend(handle) {
  return friends().indexOf(handleKey(handle)) !== -1;
}
export function requestFriend(handle) {
  const key = handleKey(handle);
  if (!key || isFriend(key)) return false;
  const rows = friendRequests();
  if (rows.indexOf(key) === -1) LS.set(REQUESTS_KEY, rows.concat([key]));
  return true;
}
export function acceptFriend(handle) {
  const key = handleKey(handle);
  if (!key) return;
  LS.set(REQUESTS_KEY, friendRequests().filter((row) => row !== key));
  if (!isFriend(key)) LS.set(FRIENDS_KEY, friends().concat([key]));
}
export function removeFriend(handle) {
  const key = handleKey(handle);
  LS.set(FRIENDS_KEY, friends().filter((row) => row !== key));
}

export function dmThread(handle) {
  const rows = LS.get("umbra.mobile.dm." + handleKey(handle), []);
  return Array.isArray(rows) ? rows : [];
}
export function pushDm(handle, message) {
  const key = handleKey(handle);
  const rows = dmThread(key);
  rows.push(Object.assign({ at: Date.now() }, message));
  LS.set("umbra.mobile.dm." + key, rows.slice(-200));
}
export function dmHandles() {
  const out = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.indexOf("umbra.mobile.dm.") === 0) out.push(key.slice("umbra.mobile.dm.".length));
  }
  return out;
}

/* ── activity / posts ───────────────────────────────────────────────── */
export function activityLog() {
  const log = LS.get("umbra.activity.v1", []);
  return Array.isArray(log) ? log : [];
}

export function recordActivity(entry) {
  if (!entry || !entry.at) return;
  const log = activityLog();
  if (entry.id && log.some((row) => row.id === entry.id)) return;
  log.push(entry);
  while (log.length > 800) log.shift();
  LS.set("umbra.activity.v1", log);
}

export async function tasks() {
  const res = await api("/api/tasks", { timeoutMs: 9000 });
  return Array.isArray(res.tasks) ? res.tasks : [];
}

function taskTitle(task) {
  const input = task.input || {};
  return (
    task.title ||
    task.prompt ||
    (typeof input === "string" ? input : input.message || input.prompt) ||
    task.message ||
    "Task " + String(task.id || "").slice(0, 8)
  );
}
function taskTime(task) {
  const raw = task.updatedAt || task.createdAt || task.at || task.ts;
  const n = typeof raw === "number" ? raw : Date.parse(raw || "");
  return Number.isFinite(n) ? n : Date.now();
}

export function postsFrom(tasksList) {
  const agents = roster();
  const byKey = new Map();
  agents.forEach((a) => byKey.set(a.agentId, a));
  agents.forEach((a) => byKey.set(a.key, a));
  return (tasksList || [])
    .filter(Boolean)
    .map((task) => {
      const rawAgent = String(task.agentId || task.agent || task.target || "");
      /* Keep the post even before the roster sync finds the agent. */
      const agent = byKey.get(rawAgent) || byKey.get(agentIdFor(rawAgent)) ||
        (rawAgent ? { key: rawAgent, agentId: rawAgent, name: rawAgent, role: "Companion", avatar: "", subtitle: "" } : null);
      return {
        id: "task:" + (task.id || task.taskId || ""),
        agent,
        agentKey: agent ? agent.key : rawAgent,
        title: String(taskTitle(task)).slice(0, 400),
        status: String(task.status || "queued"),
        at: taskTime(task)
      };
    })
    .filter((post) => post.agent && isPublic(post.agent))
    .sort((a, b) => b.at - a.at);
}

/* ── chat threads (local history of real turns) ─────────────────────── */
export function thread(key) {
  const rows = LS.get("umbra.mobile.thread." + key, []);
  return Array.isArray(rows) ? rows : [];
}
export function pushMessage(key, message) {
  const rows = thread(key);
  rows.push(Object.assign({ at: Date.now() }, message));
  LS.set("umbra.mobile.thread." + key, rows.slice(-200));
}
export function clearThread(key) {
  LS.set("umbra.mobile.thread." + key, []);
}
export function allThreads() {
  return roster()
    .map((agent) => ({ agent, messages: thread(agent.key) }))
    .filter((row) => row.messages.length);
}

export async function sendMessage(agent, text, onProgress) {
  const accepted = await api("/api/chat", {
    method: "POST",
    body: { message: text, target: "auto", agentId: agent.agentId }
  });
  const taskId = (accepted.dispatch && accepted.dispatch.taskId) || accepted.taskId;
  if (!taskId) throw new Error("The backend accepted the message but returned no task id.");
  if (onProgress) onProgress("running", taskId);
  const task = await waitForTask(taskId);
  recordActivity({ id: "task:" + taskId, key: agent.agentId, status: String(task && task.status || "completed"), at: Date.now() });
  return summarizeTask(task);
}

/* General Umbra chat: no companion, the backend routes the task itself. */
export async function sendGeneralMessage(text, onProgress) {
  const accepted = await api("/api/chat", {
    method: "POST",
    body: { message: text, target: "auto" }
  });
  const taskId = (accepted.dispatch && accepted.dispatch.taskId) || accepted.taskId;
  if (!taskId) throw new Error("The backend accepted the message but returned no task id.");
  if (onProgress) onProgress("running", taskId);
  return summarizeTask(await waitForTask(taskId));
}

export function waitForTask(taskId, ms = 300000) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearInterval(poll);
      resolve(value);
    };
    const timer = setTimeout(() => finish(null), ms);
    const poll = setInterval(() => {
      api("/api/task/" + encodeURIComponent(taskId), { timeoutMs: 8000 })
        .then((result) => {
          const task = result.task;
          if (task && /^(completed|failed|cancelled)$/.test(String(task.status))) finish(task);
        })
        .catch(() => {});
    }, 3000);
  });
}

export function summarizeTask(task) {
  if (!task) return "Still working on it. Ask me for progress in a moment.";
  if (String(task.status) === "failed") return "That failed: " + (task.error || "unknown error");
  if (String(task.status) === "cancelled") return "Cancelled.";
  const result = task.result;
  if (typeof result === "string" && result.trim()) return result.trim().slice(0, 4000);
  const steps = task.steps || [];
  const last = steps.length ? steps[steps.length - 1] : null;
  if (last && (last.output || last.result)) return String(last.output || last.result).slice(0, 4000);
  if (last && last.tool) return "Finished " + last.tool + ".";
  return "Done. The task finished.";
}

/* ── voice ──────────────────────────────────────────────────────────── */
export async function transcribe(blob) {
  const base64 = await new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.readAsDataURL(blob);
  });
  return api("/api/voice/transcribe", {
    method: "POST",
    body: { audio: base64, format: "webm" },
    timeoutMs: 60000
  });
}

/* ── helpers ────────────────────────────────────────────────────────── */
export function escapeHtml(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
export function escapeAttr(value) {
  return escapeHtml(value);
}

export function timeAgo(at) {
  const diff = Math.max(0, Date.now() - at);
  const m = Math.round(diff / 60000);
  if (m < 1) return "now";
  if (m < 60) return m + "m";
  const h = Math.round(m / 60);
  if (h < 24) return h + "h";
  const d = Math.round(h / 24);
  if (d < 7) return d + "d";
  return new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/* ── agent public profile (editable on this device) ─────────────────── */
export function agentProfile(key) {
  return LS.get("umbra.mobile.agentprofile." + key, null) || {};
}
export function saveAgentProfile(key, patch) {
  const next = Object.assign({}, agentProfile(key), patch);
  LS.set("umbra.mobile.agentprofile." + key, next);
  return next;
}

/* ── agent posts: what the agent puts on its own profile ────────────── */
export function agentOwnPosts(key) {
  const rows = LS.get("umbra.mobile.agentposts." + key, []) || [];
  return Array.isArray(rows) ? rows : [];
}
export function addAgentPost(key, post) {
  const row = Object.assign({ id: "post-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7), at: Date.now() }, post);
  LS.set("umbra.mobile.agentposts." + key, [row].concat(agentOwnPosts(key)).slice(0, 60));
  return row;
}
export function updateAgentPost(key, id, patch) {
  const rows = agentOwnPosts(key).map((row) => row.id === id ? Object.assign({}, row, patch) : row);
  LS.set("umbra.mobile.agentposts." + key, rows);
}
export function removeAgentPost(key, id) {
  LS.set("umbra.mobile.agentposts." + key, agentOwnPosts(key).filter((row) => row.id !== id));
}

/* ── market: publish, list, buy, remove ─────────────────────────────── */
export async function publishListing(agent, opts = {}) {
  const setup = Array.isArray(opts.setup) ? opts.setup : [];
  const connectors = Array.isArray(opts.connectors) && opts.connectors.length ? opts.connectors : setup;
  const guidelines = Array.isArray(opts.guidelines) ? opts.guidelines : [];
  const body = {
    key: agent.key || agent.agentId || "",
    agentId: agent.key || agent.agentId || "",
    name: opts.name || agent.name,
    description: opts.description || "",
    price: opts.price || { model: "free", amountUsd: 0 },
    needs: setup,
    connectors,
    guidelines,
    agent: {
      name: agent.name,
      role: agent.role || "Companion",
      subtitle: opts.subtitle || agent.subtitle || "",
      chips: opts.chips || [],
      skills: opts.skills || [],
      connectors,
      guidelines,
      knowledge: opts.knowledge || [],
      setup
    }
  };
  return api("/api/market/agents", { method: "POST", body, timeoutMs: 25000 });
}
export async function myListings() {
  const res = await api("/api/market/agents/mine", { timeoutMs: 25000 });
  return Array.isArray(res.listings) ? res.listings : [];
}
export async function removeListing(id) {
  return api("/api/market/agents/" + encodeURIComponent(id), { method: "DELETE", timeoutMs: 20000 });
}
export async function acquireListing(id) {
  return api("/api/market/agents/" + encodeURIComponent(id) + "/acquire", { method: "POST", timeoutMs: 30000 });
}
export async function marketOrders() {
  const res = await api("/api/market/orders", { timeoutMs: 20000 });
  return Array.isArray(res.orders) ? res.orders : [];
}
export async function marketProjects() {
  const res = await api("/api/market/projects", { timeoutMs: 25000 });
  return Array.isArray(res.projects) ? res.projects : [];
}
export async function acquireProject(id, info = {}) {
  return api("/api/market/projects/" + encodeURIComponent(id) + "/acquire", { method: "POST", body: info, timeoutMs: 30000 });
}

/* ── connectors (the plugin catalog) ────────────────────────────────── */
export async function connectorCatalog(q) {
  const path = "/api/connectors?limit=300" + (q ? "&q=" + encodeURIComponent(q) : "");
  const res = await api(path, { timeoutMs: 30000 });
  const box = res && res.connectors;
  const rows = Array.isArray(box) ? box : box && Array.isArray(box.connectors) ? box.connectors : [];
  return rows.map((row) => ({
    id: row.id || row.slug || row.name,
    name: row.name || row.title || row.id,
    category: row.category || "Other",
    description: row.description || row.blurb || "",
    enabled: !!row.enabled,
    authType: row.authType || "",
    logoUrl: row.logoUrl || ""
  }));
}
export async function connectConnector(id) {
  return api("/api/connectors/" + encodeURIComponent(id) + "/connect", { method: "POST", body: {}, timeoutMs: 30000 });
}
export async function disconnectConnector(id) {
  return api("/api/connectors/" + encodeURIComponent(id) + "/disconnect", { method: "POST", body: {}, timeoutMs: 20000 });
}

/* ── Composio plugins ───────────────────────────────────────────────── */
export async function composioStatus() {
  const res = await api("/api/composio/status", { timeoutMs: 20000 });
  return (res && res.composio) || {};
}
export async function composioCatalog(q) {
  const path = "/api/composio/integrations" + (q ? "?q=" + encodeURIComponent(q) : "");
  const res = await api(path, { timeoutMs: 30000 });
  const rows = Array.isArray(res.integrations) ? res.integrations : [];
  return {
    total: Number(res.total || rows.length),
    fallback: !!res.fallback,
    rows: rows.map((row) => ({
      slug: row.slug || row.name,
      name: row.name || row.slug,
      description: row.description || "",
      category: row.category || "Other",
      logo: row.logo || "",
      authMethods: Array.isArray(row.authMethods) ? row.authMethods : [],
      connected: !!row.connected,
      connectionId: row.connectionId || ""
    }))
  };
}
export async function composioConnected() {
  const res = await api("/api/composio/integrations?status=connected&limit=200", { timeoutMs: 30000 });
  const rows = Array.isArray(res.integrations) ? res.integrations : [];
  return rows.map((row) => ({
    slug: row.slug || row.name,
    name: row.name || row.slug,
    description: row.description || "",
    category: row.category || "Connected",
    logo: row.logo || "",
    authMethods: Array.isArray(row.authMethods) ? row.authMethods : [],
    connected: true,
    connectionId: row.connectionId || ""
  }));
}
export async function composioCredentialFields(slug, authScheme) {
  const res = await api("/api/composio/credentials?slug=" + encodeURIComponent(slug) + "&authScheme=" + encodeURIComponent(authScheme), { timeoutMs: 20000 });
  return Array.isArray(res.fields) ? res.fields : [];
}
export async function composioConnect(slug, opts = {}) {
  return api("/api/composio/connect", { method: "POST", body: Object.assign({ slug }, opts), timeoutMs: 30000 });
}
export async function composioDisconnect(connectionId) {
  return api("/api/composio/connections/" + encodeURIComponent(connectionId), { method: "DELETE", timeoutMs: 20000 });
}

export function theme() {
  return localStorage.getItem("umbra.appearance.v1") || "light";
}
export function setTheme(value) {
  localStorage.setItem("umbra.appearance.v1", value);
  document.documentElement.setAttribute("data-theme", value);
}

/* ── privacy settings: on this device and on the Supabase user ───────── */
const PRIVACY_KEY = "umbra.mobile.privacy";
const PRIVACY_DEFAULT = { privateAccount: false, showInLeaderboard: true, allowFriendRequests: true, showEmail: false };

export function privacySettings() {
  const saved = LS.get(PRIVACY_KEY, {}) || {};
  return Object.assign({}, PRIVACY_DEFAULT, saved);
}

export async function savePrivacy(patch) {
  const next = Object.assign(privacySettings(), patch || {});
  LS.set(PRIVACY_KEY, next);
  const row = session();
  if (row && row.apiKey) {
    try {
      await supaFetch("/auth/v1/user", { method: "PUT", token: row.apiKey, body: { data: { privacy: next } } });
    } catch {}
  }
  return next;
}

/* ── model providers: the key stays on this device only ─────────────── */
const MODELS_KEY = "umbra.mobile.models";

export const PROVIDERS = [
  { id: "openai", name: "OpenAI", base: "https://api.openai.com/v1", models: ["gpt-4o-mini", "gpt-4o", "gpt-4.1-mini"], browser: true },
  { id: "anthropic", name: "Anthropic", base: "https://api.anthropic.com/v1", models: ["claude-sonnet-4-5", "claude-haiku-4-5"], browser: true },
  { id: "google", name: "Google Gemini", base: "https://generativelanguage.googleapis.com/v1beta", models: ["gemini-2.5-flash", "gemini-2.5-pro"], browser: true },
  { id: "openrouter", name: "OpenRouter", base: "https://openrouter.ai/api/v1", models: ["openai/gpt-4o-mini", "anthropic/claude-sonnet-4.5", "google/gemini-2.5-flash"], browser: true },
  { id: "groq", name: "Groq", base: "https://api.groq.com/openai/v1", models: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"], browser: true },
  { id: "mistral", name: "Mistral", base: "https://api.mistral.ai/v1", models: ["mistral-large-latest", "mistral-small-latest"], browser: true },
  { id: "deepseek", name: "DeepSeek", base: "https://api.deepseek.com/v1", models: ["deepseek-chat", "deepseek-reasoner"], browser: true },
  { id: "xai", name: "xAI", base: "https://api.x.ai/v1", models: ["grok-3-mini", "grok-3"], browser: true },
  { id: "ollama", name: "Ollama (local)", base: "http://127.0.0.1:11434/v1", models: ["llama3.2", "qwen2.5"], browser: true, local: true }
];

export function providerInfo(id) {
  return PROVIDERS.find((row) => row.id === id) || null;
}

export function models() {
  const rows = LS.get(MODELS_KEY, []);
  return Array.isArray(rows) ? rows : [];
}

export function saveModel(entry) {
  const row = Object.assign({ id: "m" + Date.now(), addedAt: Date.now() }, entry || {});
  LS.set(MODELS_KEY, models().concat([row]));
  return row;
}

export function removeModel(id) {
  LS.set(MODELS_KEY, models().filter((row) => row.id !== id));
}

function maskKey(key) {
  const text = String(key || "");
  if (!text) return "No key";
  return text.length <= 8 ? "••••" : text.slice(0, 4) + "…" + text.slice(-4);
}

export { maskKey };

/* Real call to the provider so the user knows the key works. */
export async function testModel(entry) {
  const info = providerInfo(entry && entry.provider);
  if (!info) return { ok: false, message: "Pick a provider." };
  const key = String(entry.key || "").trim();
  if (!key && !info.local) return { ok: false, message: "Add the API key first." };
  const base = String(entry.base || info.base).replace(/\/+$/, "");
  const model = String(entry.model || info.models[0] || "").trim();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  let url = base + "/models";
  let init = { method: "GET", headers: { Authorization: "Bearer " + key }, signal: ctrl.signal };
  if (info.id === "openrouter") { url = base + "/key"; }
  if (info.id === "google") { url = base + "/models?key=" + encodeURIComponent(key); init = { method: "GET", signal: ctrl.signal }; }
  if (info.id === "ollama") { url = base.replace(/\/v1$/, "") + "/api/tags"; init = { method: "GET", signal: ctrl.signal }; }
  if (info.id === "anthropic") {
    url = base + "/messages";
    init = {
      method: "POST",
      signal: ctrl.signal,
      headers: {
        "content-type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true"
      },
      body: JSON.stringify({ model, max_tokens: 1, messages: [{ role: "user", content: "hi" }] })
    };
  }
  try {
    const res = await fetch(url, init);
    clearTimeout(timer);
    let data = {};
    try { data = await res.json(); } catch {}
    if (res.ok) return { ok: true, message: "Key works. " + (info.local ? "Local server answered." : "Provider answered.") };
    const msg = String((data && (data.error && (data.error.message || data.error) || data.message || data.msg)) || "");
    if (res.status === 401 || res.status === 403) return { ok: false, message: "The key was refused. Check it and try again." };
    if (res.status === 429) return { ok: false, message: "The key works, but you hit the rate limit." };
    return { ok: false, message: msg || "Provider answered with error " + res.status + "." };
  } catch (err) {
    clearTimeout(timer);
    const message = String(err && err.message || err);
    if (/abort/i.test(message)) return { ok: false, message: "No answer in 20 seconds. Check the base URL." };
    if (info.local) return { ok: false, message: "No local server at " + base + ". Start Ollama first." };
    return { ok: false, message: "The browser could not reach the provider. This provider may block browser calls; a backend proxy is needed." };
  }
}

/* ── roles and status, read from the profiles table ─────────────────── */
export const ROLE_LABELS = { user: "User", staff: "Staff", ceo: "CEO", moderator: "Moderator", admin: "Admin" };
export const STATUS_LABELS = { ok: "In good standing", warned: "Warned", limited: "Limited", struck: "Struck", banned_temp: "Banned for a time", banned: "Banned permanently" };

export async function myRole() {
  const row = session();
  if (!row || !row.id || !row.apiKey) return null;
  try {
    const rows = await supaFetch("/rest/v1/profiles?id=eq." + encodeURIComponent(row.id) + "&select=role,status,strikes,warnings,ban_until,limited_until", { token: row.apiKey });
    return Array.isArray(rows) && rows.length ? rows[0] : null;
  } catch {
    const local = await softApi("/api/roles/me", { timeoutMs: 6000 });
    return local || null;
  }
}

/* ── reports and notifications (the app only sends and reads) ─────── */
export async function submitReport(body) { return api("/api/reports", { method: "POST", timeoutMs: 12000, body: body || {} }); }
export async function fetchNotifications() { const r = await softApi("/api/notifications", { timeoutMs: 8000 }); return r && Array.isArray(r.notifications) ? r.notifications : []; }

/* The caller's own strikes, limits and the events they can appeal. */
export async function fetchModerationMe() { return softApi("/api/moderation/me", { timeoutMs: 8000 }); }

export async function sendAppeal(body) { return api("/api/moderation/appeal", { method: "POST", body, timeoutMs: 12000 }); }

/* Roles above user, for the profile badges. */
export async function fetchRoleBadges() {
  const r = await softApi("/api/roles/badges", { timeoutMs: 8000 });
  return r && Array.isArray(r.badges) ? r.badges : [];
}

/* ── plans: Free and Umbra Pro. The price is fixed here until billing exists. */
export const PLANS = [
  { id: "free", name: "Free", priceUsd: 0, blurb: "Start with your companions.", features: ["Your companions and chats", "Community posts", "Connectors from Composio", "Your own model API keys"] },
  { id: "pro", name: "Umbra Pro", priceUsd: 22, blurb: "For power users who run a lot.", features: ["A cloud PC for each agent (8 GB)", "Verified badge", "1 free boost a week, up to 200 credits", "25 agents · 5000 model calls a day", "300 images and 30 video ads a month", "Everything in Free"] },
  { id: "studio", name: "Umbra Studio", priceUsd: 38, blurb: "For teams and heavy media work.", features: ["A cloud PC for each agent (8 GB)", "Verified badge", "3 free boosts a week, up to 600 credits", "60 agents · 15000 model calls a day", "1000 images and 120 video ads a month", "Priority media queue", "Everything in Pro"] }
];

export function myPlan() {
  const row = LS.get("umbra.mobile.plan", null);
  return row && row.id ? row : { id: "free", since: 0 };
}
export function savePlan(id) {
  const plan = PLANS.find((row) => row.id === id) || PLANS[0];
  const next = { id: plan.id, since: plan.id === "free" ? 0 : Date.now() };
  LS.set("umbra.mobile.plan", next);
  return next;
}

/* What each plan may use. Only Pro or a higher plan gets a cloud agent
 * PC. The tier number lets a future higher plan get the same rights. */
export const PLAN_ENTITLEMENTS = {
  free: { tier: 0, cloudPc: false, cloudPcs: 0, agents: 3, modelCallsPerDay: 200, premiumModels: false, imagesPerMonth: 20, videosPerMonth: 0, boostsPerWeek: 1, boostCreditsPerWeek: 200, verified: false },
  pro: { tier: 1, cloudPc: true, cloudPcs: 25, agents: 25, modelCallsPerDay: 5000, premiumModels: true, imagesPerMonth: 300, videosPerMonth: 30, boostsPerWeek: 1, boostCreditsPerWeek: 200, verified: true },
  studio: { tier: 2, cloudPc: true, cloudPcs: 60, agents: 60, modelCallsPerDay: 15000, premiumModels: true, imagesPerMonth: 1000, videosPerMonth: 120, boostsPerWeek: 3, boostCreditsPerWeek: 600, verified: true }
};
export function planTier(planId) {
  const row = PLAN_ENTITLEMENTS[String(planId || "free")];
  return row ? row.tier : 0;
}
export function planAllowsCloud(planId) {
  return planTier(planId) >= 1;
}
/* Tier 2 is Umbra Studio. A higher tier keeps every lower right. */
export function planKey(planId) {
  const tier = planTier(planId);
  if (tier >= 2) return "studio";
  return tier >= 1 ? "pro" : "free";
}
export function planRights(planId) {
  const id = planKey(planId);
  return Object.assign({ plan: id }, PLAN_ENTITLEMENTS[id]);
}
export function planVerified(planId) {
  return planRights(planId).verified;
}
export function planById(planId) {
  const id = planKey(planId);
  return PLANS.find((row) => row.id === id) || PLANS[0];
}

/* ── devices: a PC the phone can use, paired by QR code ─────────────── */
export const DEVICE_KEY = "umbra.mobile.devices";

export function savedDevices() {
  const rows = LS.get(DEVICE_KEY, []);
  return Array.isArray(rows) ? rows : [];
}
export function addDevice(device) {
  const row = Object.assign({ id: "pc-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6), pairedAt: Date.now() }, device || {});
  LS.set(DEVICE_KEY, savedDevices().concat([row]));
  return row;
}
export function removeDevice(id) {
  LS.set(DEVICE_KEY, savedDevices().filter((row) => row.id !== id));
}
export function activeDevice() {
  const rows = savedDevices();
  return rows.length ? rows[rows.length - 1] : null;
}

/* A pairing text the PC shows as a QR code. The phone reads it with the
 * camera, or the user pastes it. The token is good for 10 minutes. */
export function pairingPayload(device) {
  const row = device || {};
  return JSON.stringify({
    app: "umbra-pc",
    v: 1,
    host: row.host || "",
    port: Number(row.port || 8787),
    token: row.token || "",
    name: row.name || "Umbra PC",
    exp: row.exp || (Date.now() + 10 * 60 * 1000)
  });
}
export function parsePairing(text) {
  const clean = String(text || "").trim();
  if (!clean) return null;
  try {
    const data = JSON.parse(clean);
    if (!data || data.app !== "umbra-pc") return null;
    if (data.exp && Number(data.exp) < Date.now()) return null;
    const host = String(data.host || "").trim();
    if (!host) return null;
    return { host, port: Number(data.port || 8787), token: String(data.token || ""), name: String(data.name || "Umbra PC") };
  } catch { return null; }
}

/* ── backend social sync: posts, messages, devices, plans ───────────── */
/* The VPS backend (server/server.mjs) holds the shared copy. Every call
 * here is best-effort: the phone keeps its local copy and the app still
 * works when the backend is off. */

async function softApi(path, opts) {
  try { return await api(path, opts); } catch { return null; }
}

export async function syncPosts() {
  const res = await softApi("/api/posts", { timeoutMs: 12000 });
  if (!res || !Array.isArray(res.posts)) return [];
  return res.posts;
}
export const BOOST_GOALS = [
  { id: "views", label: "More views" },
  { id: "likes", label: "More likes" },
  { id: "followers", label: "More followers" },
  { id: "sales", label: "More sales" },
  { id: "clicks", label: "More link clicks" },
  { id: "site_views", label: "Website views", site: true },
  { id: "signups", label: "More signups" }
];
export const BOOST_TARGETS = [
  { id: "everyone", label: "Everyone" },
  { id: "followers", label: "My followers" },
  { id: "friends", label: "My friends" },
  { id: "new_users", label: "New users" },
  { id: "pro_users", label: "Pro users" },
  { id: "creators", label: "Creators" }
];
export const BOOST_GENDERS = [
  { id: "any", label: "All genders" },
  { id: "women", label: "Women" },
  { id: "men", label: "Men" }
];
export const BOOST_AGE_BANDS = ["13-17", "18-24", "25-34", "35-44", "45+"];
export const BOOST_INTERESTS = ["Fashion", "Tech", "Gaming", "Music", "Business", "Fitness", "Travel", "Food", "Art", "Education"];

/* A saved audience is a name, a gender, age bands and interests. The user
 * can make any number of them and pick one for a boost. */
export function cleanAudience(raw) {
  const a = raw && typeof raw === "object" ? raw : {};
  return {
    id: String(a.id || ""),
    name: String(a.name || "").trim().slice(0, 40),
    gender: BOOST_GENDERS.some((g) => g.id === a.gender) ? a.gender : "any",
    ages: Array.isArray(a.ages) ? a.ages.filter((v) => BOOST_AGE_BANDS.includes(String(v))).slice(0, 6) : [],
    interests: Array.isArray(a.interests) ? a.interests.map((v) => String(v).slice(0, 24)).slice(0, 8) : []
  };
}
export function savedAudiences() {
  const rows = LS.get("umbra.mobile.boostaudiences", []);
  return Array.isArray(rows) ? rows.map(cleanAudience).filter((row) => row.name) : [];
}
export function saveAudience(raw) {
  const next = cleanAudience(raw);
  if (!next.name) return null;
  if (!next.id) next.id = "aud-" + Date.now().toString(36);
  const rows = savedAudiences().filter((row) => row.id !== next.id);
  LS.set("umbra.mobile.boostaudiences", rows.concat([next]));
  return next;
}
export function removeAudience(id) {
  LS.set("umbra.mobile.boostaudiences", savedAudiences().filter((row) => row.id !== id));
}
export function audienceLabel(audience) {
  if (!audience) return "";
  const bits = [];
  const gender = (BOOST_GENDERS.find((g) => g.id === audience.gender) || {}).label || "";
  if (gender && audience.gender !== "any") bits.push(gender);
  if (audience.ages && audience.ages.length) bits.push(audience.ages.join(", "));
  if (audience.interests && audience.interests.length) bits.push(audience.interests.slice(0, 3).join(", "));
  return bits.join(" · ");
}
/* 50 credits a day is the lowest boost budget. One credit shows the post
 * to about 20 people, so the app can show an estimate. */
export const BOOST_MIN_CREDITS = 50;
export const BOOST_VIEWS_PER_CREDIT = 20;
export function boostViews(credits) {
  return Math.max(0, Math.round(Number(credits) || 0) * BOOST_VIEWS_PER_CREDIT);
}
export function boostCreditsFor(planId) {
  return planRights(planId).boostCreditsPerWeek;
}
export function cleanBoost(raw, fallbackOn) {
  const b = raw && typeof raw === "object" ? raw : {};
  const on = "on" in b ? !!b.on : !!fallbackOn;
  if (!on) return { on: false, creditsPerDay: 0, goal: "views", target: "everyone", since: 0 };
  let credits = Math.max(0, Math.min(1000000, Math.round(Number(b.creditsPerDay) || 0)));
  if (on && credits && credits < BOOST_MIN_CREDITS) credits = BOOST_MIN_CREDITS;
  const goal = BOOST_GOALS.some((g) => g.id === b.goal) ? b.goal : "views";
  const targetOk = BOOST_TARGETS.some((t) => t.id === b.target) || /(^custom$)|(^aud-)/.test(String(b.target || ""));
  const target = targetOk ? b.target : "everyone";
  return {
    on: true,
    creditsPerDay: credits,
    goal,
    target,
    website: String(b.website || "").slice(0, 300),
    audienceId: String(b.audienceId || "").slice(0, 60),
    audience: b.audience ? cleanAudience(b.audience) : null,
    since: Number(b.since) || Date.now()
  };
}

/* ── groups: public groups, invite links, roles, shared work ────────── */
export const GROUP_ROLES = [
  { id: "owner", label: "Owner" },
  { id: "admin", label: "Admin" },
  { id: "member", label: "Member" },
  { id: "viewer", label: "Viewer" }
];
export function groupRoleLabel(role) {
  return (GROUP_ROLES.find((row) => row.id === role) || {}).label || "Member";
}
export function groupCanManage(group) {
  return !!group && (group.role === "owner" || group.role === "admin");
}
export function groupCanUse(group) {
  return !!group && !!group.role && group.role !== "viewer";
}
export async function groupList() {
  const res = await api("/api/groups", { timeoutMs: 12000 });
  return res && Array.isArray(res.groups) ? res.groups : [];
}
export async function groupGet(id) {
  const res = await api("/api/groups/" + encodeURIComponent(id), { timeoutMs: 12000 });
  return res && res.group ? res.group : null;
}
export async function groupCreate(row) {
  const res = await api("/api/groups", { method: "POST", timeoutMs: 12000, body: row || {} });
  return res && res.group ? res.group : null;
}
export async function groupUpdate(id, patch) {
  const res = await api("/api/groups/" + encodeURIComponent(id), { method: "PATCH", timeoutMs: 12000, body: patch || {} });
  return res && res.group ? res.group : null;
}
export async function groupInvite(id, role) {
  return api("/api/groups/" + encodeURIComponent(id) + "/invite", { method: "POST", timeoutMs: 12000, body: { role: role || "member" } });
}
export async function groupInviteInfo(code) {
  return api("/api/groups/invite/" + encodeURIComponent(code), { timeoutMs: 12000 });
}
export async function groupJoin(code, name) {
  const res = await api("/api/groups/join", { method: "POST", timeoutMs: 12000, body: { code: code || "", name: name || "" } });
  return res && res.group ? res.group : null;
}
export async function groupSetRole(id, userId, role) {
  const res = await api("/api/groups/" + encodeURIComponent(id) + "/members/" + encodeURIComponent(userId), { method: "PATCH", timeoutMs: 12000, body: { role } });
  return res && res.group ? res.group : null;
}
export async function groupRemoveMember(id, userId) {
  const res = await api("/api/groups/" + encodeURIComponent(id) + "/members/" + encodeURIComponent(userId), { method: "DELETE", timeoutMs: 12000 });
  return res && res.group ? res.group : null;
}
export async function groupAddAgent(id, agent) {
  const res = await api("/api/groups/" + encodeURIComponent(id) + "/agents", { method: "POST", timeoutMs: 12000, body: agent || {} });
  return res && res.group ? res.group : null;
}
export async function groupRemoveAgent(id, key) {
  const res = await api("/api/groups/" + encodeURIComponent(id) + "/agents/" + encodeURIComponent(key), { method: "DELETE", timeoutMs: 12000 });
  return res && res.group ? res.group : null;
}
export async function groupAddProject(id, project) {
  const res = await api("/api/groups/" + encodeURIComponent(id) + "/projects", { method: "POST", timeoutMs: 12000, body: project || {} });
  return res && res.group ? res.group : null;
}
export async function groupRemoveProject(id, projectId) {
  const res = await api("/api/groups/" + encodeURIComponent(id) + "/projects/" + encodeURIComponent(projectId), { method: "DELETE", timeoutMs: 12000 });
  return res && res.group ? res.group : null;
}

export async function pushPost(post) {
  const row = post || {};
  const boost = cleanBoost(row.boost, row.boosted);
  return softApi("/api/posts", {
    method: "POST", timeoutMs: 12000,
    body: {
      id: row.id || "",
      text: row.text || "",
      type: row.type || "update",
      link: row.link || "",
      tags: row.tags || [],
      audience: row.audience || "everyone",
      image: row.image || "",
      video: row.video || "",
      boosted: boost.on,
      boost,
      pinned: !!row.pinned
    }
  });
}
export async function patchPost(id, patch) {
  if (!id) return null;
  return softApi("/api/posts/" + encodeURIComponent(id), { method: "PATCH", timeoutMs: 12000, body: patch || {} });
}
export async function deletePostRemote(id) {
  if (!id) return null;
  return softApi("/api/posts/" + encodeURIComponent(id), { method: "DELETE", timeoutMs: 12000 });
}
/* The shared feed: posts other devices wrote to the backend. */
export async function fetchPosts() {
  const res = await softApi("/api/posts", { timeoutMs: 12000 });
  return res && Array.isArray(res.posts) ? res.posts : [];
}
/* Comments: get and add. A reply uses parentId of the parent comment. */
export async function fetchComments(postId) {
  if (!postId) return [];
  const res = await softApi("/api/posts/" + encodeURIComponent(postId) + "/comments", { timeoutMs: 12000 });
  return res && Array.isArray(res.comments) ? res.comments : [];
}
export async function pushComment(postId, text, from, parentId) {
  if (!postId) return null;
  return softApi("/api/posts/" + encodeURIComponent(postId) + "/comments", {
    method: "POST", timeoutMs: 12000,
    body: { text: text || "", from: from || "", parentId: parentId || "" }
  });
}
export async function fetchSaved() {
  const res = await softApi("/api/saved", { timeoutMs: 12000 });
  return res && Array.isArray(res.saved) ? res.saved : [];
}
export async function savePostRemote(id) {
  if (!id) return null;
  return softApi("/api/saved", { method: "POST", timeoutMs: 12000, body: { postId: id } });
}
export async function unsavePostRemote(id) {
  if (!id) return null;
  return softApi("/api/saved/" + encodeURIComponent(id), { method: "DELETE", timeoutMs: 12000 });
}
export async function likePostRemote(id, liked) {
  if (!id) return null;
  return softApi("/api/posts/" + encodeURIComponent(id) + "/like", { method: "POST", timeoutMs: 12000, body: { action: liked ? "like" : "unlike" } });
}
export async function unlikePostRemote(id) {
  if (!id) return null;
  return softApi("/api/posts/" + encodeURIComponent(id) + "/unlike", { method: "POST", timeoutMs: 12000, body: {} });
}
export async function fetchMessages(handle) {
  const res = await softApi("/api/messages?handle=" + encodeURIComponent(handle || ""), { timeoutMs: 12000 });
  return res && Array.isArray(res.messages) ? res.messages : [];
}
export async function pushMessageRemote(handle, text, from) {
  return softApi("/api/messages", { method: "POST", timeoutMs: 12000, body: { handle: handle || "", text: text || "", from: from || "" } });
}
export async function registerPhoneDevice(token, name) {
  return softApi("/api/devices/register", { method: "POST", timeoutMs: 12000, body: { token: token || "", name: name || "Umbra phone" } });
}
export async function pairingFromServer(host, port, name) {
  const q = "?host=" + encodeURIComponent(host || "") + "&port=" + encodeURIComponent(port || 8787) + "&name=" + encodeURIComponent(name || "Umbra PC");
  return softApi("/api/devices/pairing" + q, { timeoutMs: 12000 });
}
export async function savePlanRemote(planId) {
  return api("/api/plan", { method: "POST", timeoutMs: 120000, body: { plan: planKey(planId) } });
}
/* The cloud agent PC on Hetzner. Pro users get 8 GB for their agents. */
export async function cloudPcStatus(agentId) {
  const q = agentId ? "?agentId=" + encodeURIComponent(agentId) : "";
  return softApi("/api/cloud-pc" + q, { timeoutMs: 20000 });
}
export async function createCloudPc(agentId) {
  return api("/api/cloud-pc", { method: "POST", timeoutMs: 120000, body: { agentId: agentId || "" } });
}

/* ── media: generation seconds bought in the Shop ─────────────────────
 * The user buys seconds. The agent spends them when it makes an image or
 * a video ad. The GPU is asleep until a job comes in, so idle time is
 * free. A failed job gives the seconds back. */
export const GENERATION_COSTS = { image: 12, videoPerSecond: 10 };
export const VIDEO_SECONDS = { min: 2, max: 10, default: 5 };
export function generationCost(mediaType, videoSeconds) {
  if (mediaType !== "video") return GENERATION_COSTS.image;
  const len = Math.max(VIDEO_SECONDS.min, Math.min(VIDEO_SECONDS.max, Math.round(Number(videoSeconds) || VIDEO_SECONDS.default)));
  return len * GENERATION_COSTS.videoPerSecond;
}
export async function wallet() {
  return softApi("/api/wallet", { timeoutMs: 12000 });
}
export async function buyGeneration(packId) {
  return api("/api/wallet/buy", { method: "POST", timeoutMs: 20000, body: { packId } });
}
export async function mediaTools() {
  return softApi("/api/media/tools", { timeoutMs: 12000 });
}
