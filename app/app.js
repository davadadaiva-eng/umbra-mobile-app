/* Umbra mobile — router and views.
 * Social surfaces (feed, reels, messages, search, profiles) plus every
 * page the desktop shell has (chat, voice, PC, studio, links, usage,
 * shop, settings, build, market). All values come from the live backend. */

import {
  api, backend, ping, roster, findAgent, avatarMarkup, lookFor, saveLook, saveRoster,
  isPublic, setPublic, setAgentAvatar, postsFrom, tasks, thread, pushMessage, clearThread, allThreads,
  sendMessage, sendGeneralMessage, transcribe, timeAgo, theme, setTheme, escapeHtml, escapeAttr, agentIdFor,
  profile, saveProfile, syncRoster, agentProfile, saveAgentProfile, agentOwnPosts, addLocalAgent,
  friends, friendRequests, isFriend, requestFriend, acceptFriend, dmThread, pushDm, dmHandles,
  session, saveSession, clearSession, signup, login, restoreSession, syncSupabaseProfile, onboardingAnswers, saveOnboarding,
  recoverPassword, recoveryFromHash, updatePassword,
  handleTaken, changeHandle, cleanHandle, HANDLE_RE, handleProtection,
  privacySettings, savePrivacy, PROVIDERS, providerInfo,
  models as savedModels, saveModel as saveModelKey, removeModel as removeModelKey,
  testModel as testModelKey, maskKey as maskKeyText,
  removeAgentPost, updateAgentPost, publishListing, myListings, removeListing, acquireListing,
  marketOrders, marketProjects, acquireProject, composioStatus, composioCatalog, composioCredentialFields, composioConnect,
  composioDisconnect, composioConnected,
  ROLE_LABELS, STATUS_LABELS, myRole, submitReport, fetchNotifications, fetchModerationMe, sendAppeal, fetchRoleBadges,
  PLANS, myPlan, savePlan, planAllowsCloud, planRights, planVerified, planKey, cloudPcStatus, createCloudPc,
  wallet, buyGeneration, GENERATION_COSTS,
  savedDevices, addDevice, removeDevice, activeDevice, pairingPayload, parsePairing,
  connectorCatalog, connectConnector, disconnectConnector,
  pushPost, patchPost, deletePostRemote, fetchPosts, fetchComments, pushComment, likePostRemote, unlikePostRemote, fetchSaved, savePostRemote, unsavePostRemote, fetchMessages, pushMessageRemote, pairingFromServer, savePlanRemote, registerPhoneDevice,
  BOOST_GOALS, BOOST_TARGETS, cleanBoost, BOOST_MIN_CREDITS, boostViews,
  BOOST_GENDERS, BOOST_AGE_BANDS, BOOST_INTERESTS, cleanAudience, savedAudiences, saveAudience, audienceLabel,
  GROUP_ROLES, groupRoleLabel, groupCanManage, groupCanUse,
  groupList, groupGet, groupCreate, groupUpdate, groupInvite, groupInviteInfo, groupJoin,
  groupSetRole, groupRemoveMember, groupAddAgent, groupRemoveAgent, groupAddProject, groupRemoveProject
} from "./core.js";
import { avatarSVG, SHAPES, COLORS, EYES, GLASSES, ACCS, lookOf, PRESETS } from "./avatar.js";
import { sfx, soundsOn, setSounds, startRing, stopRing, vibrate } from "./sfx.js";

const screen = document.getElementById("screen");
const state = {
  route: "feed",
  params: [],
  tasks: [],
  works: [],
  listings: [],
  tasksState: "idle",
  tasksError: "",
  feedTab: "foryou",
  saved: JSON.parse(localStorage.getItem("umbra.mobile.saved") || "[]"),
  draft: null,
  custTab: "shape",
  draftDirty: false,
  drawer: false,
  sheet: null,
  sheetKey: "",
  callAgent: null,
  plugins: undefined,
  pluginQuery: "",
  pluginTab: "all",
  pluginFields: [],
  pluginName: "",
  lastApp: "agents",
  marketTab: "browse",
  marketKind: "all",
  marketPrice: "all",
  marketSort: "new",
  marketQuery: "",
  shopTab: "generation",
  socialShop: JSON.parse(localStorage.getItem("umbra.mobile.social") || "[]"),
  agentPc: {},
  comments: {},
  remotePosts: [],
  remotePostsState: "idle",
  commentsLoading: "",
  commentParent: "",
  setupAgent: null,
  priceDraft: null,
  busy: {},
  query: "",
  profTab: "agents",
  connectorQuery: "",
  lbSort: "active",
  lbTab: "users",
  lbScope: "friends",
  authMode: "login",
  authError: "",
  authNotice: "",
  authBusy: false,
  recovery: null,
  handleDraft: "",
  handleState: { value: "", free: null, checking: false },
  modelMsg: {},
  onboardStep: 0,
  onboard: {},
  voiceText: "",
  voiceState: "idle",
  composeMedia: null,
  viewedPosts: new Set(),
  callStartedAt: 0,
  callTimer: null,
  callMuted: false,
  callSpeaker: false,
  callCompact: false,
  callPhase: null,
  callTimerText: "00:00",
  callWasConnected: false,
  composeDraft: { text: "", type: "update", audience: "everyone", boost: false, boostSettings: { creditsPerDay: 100, goal: "views", target: "everyone" }, pin: false, link: "", tags: "" },
  boostTarget: "",
  boostDraft: null,
  groups: undefined,
  groupsError: "",
  groupsLoading: false,
  groupQuery: "",
  groupChat: undefined,
  groupChatGroupId: "",
  groupChatTo: "umbra",
  groupChatDraft: "",
  groupChatTimer: null,
  groupChatError: "",
  agentGroupKey: "",
  agentGroups: {},
  group: undefined,
  groupError: "",
  groupDraft: null,
  groupInvite: null,
  inviteRole: "member",
  memberTarget: "",
  memberRole: "member",
  joinInfo: undefined,
  cloud: undefined,
  cloudLoading: false,

  roleInfo: undefined,
  roleBadges: undefined,
  notifications: [],
  notifyCount: null,
  moderation: undefined,
  appealEvent: "",
  appealText: "",
  reportReason: "bug",
  reportText: "",
  devices: undefined,
  qrStream: null,
  qrTimer: null,
  deviceForm: { host: "", port: "8787", token: "", name: "" },
  agentModels: JSON.parse(localStorage.getItem("umbra.mobile.agentmodels") || "{}")
};

const BRAND = (cls = "brandmark") => `<img class="${cls}" src="assets/umbra-mark.svg" alt="Umbra">`;

/* ── icons ──────────────────────────────────────────────────────────── */
const P = (d, extra = "") => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
const ICON = {
  plus: P('<path d="M12 5v14M5 12h14"/>'),
  chevron: P('<path d="M6 9.5l6 6 6-6"/>'),
  chevronRight: P('<path d="M9.5 6l6 6-6 6"/>'),
  heart: (fill = false) => `<svg width="23" height="23" viewBox="0 0 24 24" fill="${fill ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7.5-4.6-7.5-9.4A4.1 4.1 0 0 1 12 7.6a4.1 4.1 0 0 1 7.5 3C19.5 15.4 12 20 12 20z"/></svg>`,
  home: (fill = false) => `<svg width="24" height="24" viewBox="0 0 24 24" fill="${fill ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 10.6 12 4l8 6.6V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z"/></svg>`,
  reels: P('<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><path d="M10 8.6l6 3.4-6 3.4z"/>'),
  send: P('<path d="M21 3.6 10.4 14.2M21 3.6l-6.6 17.1-4-7.5-7.5-3.9z"/>'),
  search: P('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>'),
  grid: P('<rect x="4" y="4" width="6.4" height="6.4" rx="2"/><rect x="13.6" y="4" width="6.4" height="6.4" rx="2"/><rect x="4" y="13.6" width="6.4" height="6.4" rx="2"/><rect x="13.6" y="13.6" width="6.4" height="6.4" rx="2"/>'),
  menu: P('<path d="M4 8h16M4 16h11"/>'),
  mic: P('<rect x="9" y="3" width="6" height="10.5" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>'),
  phone: P('<path d="M6.5 3.5h3l1.6 4-2 1.4a11 11 0 0 0 5.9 5.9l1.4-2 4 1.6v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.5 5.7 2 2 0 0 1 6.5 3.5z"/>'),
  back: P('<path d="M15 5l-7 7 7 7"/>'),
  close: P('<path d="M6 6l12 12M18 6L6 18"/>'),
  check: P('<path d="M5 12.5l5 5L19.5 7"/>', 'stroke-width="2.4"'),
  dots: P('<circle cx="12" cy="6" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="18" r="1.4" fill="currentColor" stroke="none"/>'),
  trash: P('<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>'),
  comment: P('<path d="M20 12a7.5 7.5 0 0 1-11 6.7L4.5 20l1.3-4.3A7.5 7.5 0 1 1 20 12z"/>'),
  share: P('<path d="M21 3.6 10.4 14.2M21 3.6l-6.6 17.1-4-7.5-7.5-3.9z"/>'),
  bookmark: (fill = false) => `<svg width="22" height="22" viewBox="0 0 24 24" fill="${fill ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M6 4h12v17l-6-4.4L6 21z"/></svg>`,
  pencil: P('<path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17z"/>'),
  settings: P('<circle cx="12" cy="12" r="3.2"/><path d="M12 3.4v2.2M12 18.4v2.2M4.8 7.9l1.9 1.1M17.3 15l1.9 1.1M4.8 16.1l1.9-1.1M17.3 9l1.9-1.1"/>'),
  spark: P('<path d="M12 3l2.2 6.1L20 11l-5.8 1.9L12 19l-2.2-6.1L4 11l5.8-1.9z"/>'),
  arrowUp: P('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  bolt: P('<path d="M13 3 5 13.5h5.5L10 21l8-10.5h-5.5z"/>'),
  scan: P('<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M4 12h16"/>'),
  server: P('<rect x="3.5" y="4" width="17" height="7" rx="2.4"/><rect x="3.5" y="13" width="17" height="7" rx="2.4"/><path d="M7 7.5h.01M7 16.5h.01"/>'),
  link: P('<path d="M10 14a4 4 0 0 0 5.7 0l2.6-2.6a4 4 0 0 0-5.7-5.7L11 7.3"/><path d="M14 10a4 4 0 0 0-5.7 0L5.7 12.6a4 4 0 0 0 5.7 5.7l1.6-1.6"/>'),
  chart: P('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  bag: P('<path d="M5 8h14l-1.2 12H6.2z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>'),
  hammer: P('<rect x="4" y="4" width="6.6" height="6.6" rx="1.8"/><rect x="13.4" y="4" width="6.6" height="6.6" rx="1.8"/><rect x="8.7" y="13.4" width="6.6" height="6.6" rx="1.8"/>'),
  store: P('<path d="M4 9h16v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M3 9l2-5h14l2 5z"/>'),
  people: P('<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.4 2.7-5.6 6-5.6s6 2.2 6 5.6"/><path d="M16 6.4a3 3 0 0 1 0 5.4"/><path d="M17.4 14.7c2.2.6 3.6 2.3 3.6 4.5"/>'),
  globe: P('<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.6 2.4 4 5.6 4 9s-1.4 6.6-4 9c-2.6-2.4-4-5.6-4-9s1.4-6.6 4-9z"/>'),
  envelope: P('<rect x="3.5" y="6" width="17" height="12" rx="2.5"/><path d="M4 7l8 6 8-6"/>'),
  bell: P('<path d="M6 9.5a6 6 0 0 1 12 0c0 3.6 1.2 5 2 5.8H4c.8-.8 2-2.2 2-5.8z"/><path d="M10 18.5a2 2 0 0 0 4 0"/>'),
  repost: P('<path d="M7 8.5h9l-2.6-2.6M17 15.5H8l2.6 2.6"/><path d="M17 8.5v3M7 15.5v-3"/>'),
  verified: `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.6 2 3.3-.4 1 3.2 2.6 2-1.6 2.9.4 3.3-3.2 1-2 2.6L12 19.5l-2.9 1.6-2-2.6-3.2-1 .4-3.3L2.7 11l2.6-2 1-3.2 3.3.4z"/><path d="M8 12l2.5 2.5L16 9" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`
};

/* ── shell helpers ──────────────────────────────────────────────────── */
/* Never show a raw database or token error to the user. */
function errorText(err) {
  const raw = String((err && err.message) || err || "");
  if (/jwt|token|unauthori[sz]ed|401|permission denied|row-level security/i.test(raw)) {
    return "Your session is not valid now. Sign out, then sign in again.";
  }
  if (/fetch|network|connection|abort|offline|internet/i.test(raw)) return "Check your internet connection";
  return raw || "Something went wrong.";
}

function toast(text, kind) {
  let el = document.querySelector(".toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "toast";
    document.getElementById("phone").appendChild(el);
  }
  const raw = String(text || "");
  const bad = kind === "bad" || /^(Check your internet|Camera blocked|Microphone blocked|This browser cannot|You can call only|Give the agent|Write |Enter |No app |That QR|Create a companion|Your session|Something went wrong|Only you can use|Already friends|Could not)/i.test(raw);
  sfx(kind === "good" ? "success" : bad ? "error" : "toast");
  el.textContent = text;
  el.classList.remove("show");
  void el.offsetWidth;
  el.classList.add("show");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("show"), 2800);
}

function go(route, param) {
  const hash = "#/" + route + (param !== undefined ? "/" + encodeURIComponent(param) : "");
  if (location.hash === hash) render();
  else location.hash = hash;
}

function ago(at) {
  return timeAgo(at);
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

function savedSet() {
  return new Set(state.saved);
}
async function toggleSaved(id) {
  const set = savedSet();
  const wasSaved = set.has(id);
  if (wasSaved) set.delete(id); else set.add(id);
  state.saved = Array.from(set);
  localStorage.setItem("umbra.mobile.saved", JSON.stringify(state.saved));
  try {
    if (wasSaved) await unsavePostRemote(id);
    else await savePostRemote(id);
  } catch {}
}

/* ── tab bars ───────────────────────────────────────────────────────── */
/* Pages that belong to the app bar. */
const TOOL_ROUTES = new Set(["more", "projects", "plugins", "usage", "shop", "links", "market", "settings", "devices", "plans", "roles", "pc"]);
const AGENT_ROUTES = new Set(["agents", "agent", "chat", "studio", "connect-pc"]);

/* One bar for the whole app: Tools, Build, Community, Agents. */
function mainTabs() {
  const r = state.route;
  const inCommunity = ["community", "feed", "reels", "inbox", "search", "profile", "dm", "story"].includes(r);
  return `<nav class="tabbar">
    <button class="tab ${TOOL_ROUTES.has(r) ? "active" : ""}" data-nav="more" aria-label="All pages"><span class="glyph">${ICON.grid}</span></button>
    <button class="tab ${r === "build" ? "active" : ""}" data-nav="build" aria-label="Build"><span class="glyph">${ICON.hammer}</span></button>
    <button class="tab ${inCommunity ? "active" : ""}" data-nav="community" aria-label="Community"><span class="glyph">${ICON.globe}</span></button>
    <button class="tab ${r === "notifications" ? "active" : ""}" data-nav="notifications" aria-label="Notifications"><span class="glyph">${ICON.bell}</span></button>
    <button class="tab ${AGENT_ROUTES.has(r) ? "active" : ""}" data-nav="agents" aria-label="Agents"><span class="glyph">${ICON.people}</span></button>
  </nav>`;
}

/* Community has its own bar. It is a separate place from the app pages. */
function communityTabs() {
  const r = state.route;
  const home = r === "community" || r === "feed";
  return `<nav class="tabbar xbar">
    <button class="xnav ${home ? "on" : ""}" data-nav="community" aria-label="Posts">${ICON.home(home)}</button>
    <button class="xnav ${r === "search" ? "on" : ""}" data-nav="search" aria-label="Search">${ICON.search}</button>
    <button class="xnav ${r === "explore" ? "on" : ""}" data-nav="explore" aria-label="Explore">${ICON.globe}</button>
    <button class="xnav ${r === "inbox" || r === "dm" ? "on" : ""}" data-nav="inbox" aria-label="Messages">${ICON.envelope}</button>
    <button class="xnav ${r === "leaderboard" ? "on" : ""}" data-nav="leaderboard" aria-label="Leaderboard">${ICON.chart}</button>
    <button class="xnav ${r === "profile" ? "on" : ""}" data-nav="profile" aria-label="Profile"><span class="xnav-ava ${socialPhotoClass()}">${BRAND("brandmark lg")}</span></button>
  </nav>`;
}

/* ── feed ───────────────────────────────────────────────────────────── */
function statusLabel(status) {
  if (status === "completed") return "Completed";
  if (status === "failed") return "Failed";
  if (status === "running" || status === "working") return "Working";
  return status ? status.charAt(0).toUpperCase() + status.slice(1) : "Queued";
}

function postHTML(post) {
  const saved = savedSet().has(post.id);
  const agent = post.agent;
  const name = agent ? agent.name : post.author || "Umbra";
  const role = agent ? agent.role : "Published work";
  const verified = agent ? isPublic(agent) : true;
  return `<article class="entry" data-post="${escapeAttr(post.id)}">
    <span class="entry-ava">${agent ? avatarMarkup(agent) : BRAND("brandmark lg")}</span>
    <div class="entry-main">
      <div class="entry-top">
        <b class="entry-name">${escapeHtml(name)}</b>
        ${verified ? `<span class="verified"><svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.6 2 3.3-.4 1 3.2 2.6 2-1.6 2.9.4 3.3-3.2 1-2 2.6L12 19.5l-2.9 1.6-2-2.6-3.2-1 .4-3.3L2.7 11l2.6-2 1-3.2 3.3.4z"/><path d="M8 12l2.5 2.5L16 9" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/></svg></span>` : ""}
        <span class="entry-time">${ago(post.at)}</span>
      </div>
      <p class="entry-text">${escapeHtml(post.title)}${post.summary ? `<br><span class="muted">${escapeHtml(post.summary)}</span>` : ""}</p>
      ${post.video ? `<video class="entry-video" controls playsinline preload="metadata" src="${escapeAttr(post.video)}"></video>` : ""}
      <div class="entry-bottom">
        <span class="pill">${escapeHtml(statusLabel(post.status))}</span>
        <span class="tiny muted trunc">${escapeHtml(role)}</span>
        <span class="grow"></span>
        ${agent ? `<button class="entry-btn" data-act="agent" data-key="${escapeAttr(agent.key)}">Profile</button>` : ""}
        <button class="icon-btn plain" data-act="save" data-id="${escapeAttr(post.id)}" aria-label="Save" style="color:${saved ? "var(--accent)" : "inherit"}">${ICON.bookmark(saved)}</button>
      </div>
    </div>
  </article>`;
}

/* Posts other devices saved to the backend, in the shape the timeline uses. */
function remotePostRows() {
  return (state.remotePosts || []).filter((row) => row && row.id).map((row) => ({
    id: row.id,
    agent: null,
    author: row.author || "Umbra user",
    remote: true,
    title: row.text || "",
    summary: "",
    status: "published",
    at: Number(row.at) || Date.now(),
    image: row.image || "",
    video: row.video || "",
    type: row.type || "update",
    likes: Number(row.likes) || 0,
    likedByMe: !!row.likedByMe,
    commentCount: Number(row.commentCount) || 0,
    savedByMe: !!row.savedByMe,
    boosted: !!row.boosted,
    boost: cleanBoost(row.boost, !!row.boosted),
    pinned: !!row.pinned
  }));
}

async function loadRemotePosts(force) {
  if (!force && state.remotePostsState === "loading") return;
  state.remotePostsState = "loading";
  try {
    const rows = await fetchPosts();
    state.remotePosts = Array.isArray(rows) ? rows : [];
    state.remotePostsState = "ready";
    const saved = savedSet();
    let changed = false;
    state.remotePosts.forEach((row) => {
      if (row && row.id && row.savedByMe && !saved.has(row.id)) { saved.add(row.id); changed = true; }
    });
    if (changed) {
      state.saved = Array.from(saved);
      localStorage.setItem("umbra.mobile.saved", JSON.stringify(state.saved));
    }
  } catch {
    state.remotePostsState = "idle";
  }
  render();
}

/* One list for every surface: real agent tasks (active) and real published works. */
function allPosts() {
  const hidden = localSet("deleted");
  const minePosts = userPosts().map((row) => ({
    id: row.id,
    agent: null,
    author: profile().name,
    mine: true,
    title: row.text || "",
    summary: "",
    status: "published",
    at: row.at || Date.now(),
    video: row.video || "",
    image: row.image || "",
    type: row.type || "update",
    boosted: !!row.boosted || localSet("boosted").has(row.id),
    boost: cleanBoost(row.boost, !!row.boosted || localSet("boosted").has(row.id)),
    pinned: !!row.pinned || localSet("pinned").has(row.id),
    views: (postViews()[row.id] || row.views || 0)
  }));
  const approved = approvedPosts();
  const rejected = rejectedPosts();
  const taskPosts = postsFrom(state.tasks).filter((post) => {
    if (!post.agent || !post.agent.added) return false;
    const id = post.id;
    if (rejected.has(id)) return false;
    if (approved.has(id)) return true;
    const saved = agentProfile(post.agent.key || "");
    return !!saved.autoPost;
  }).map((post) => Object.assign({}, post, {
    type: post.type || "update",
    boosted: localSet("boosted").has(post.id),
    boost: boostOf(post),
    pinned: localSet("pinned").has(post.id),
    views: postViews()[post.id] || post.views || 0
  }));
  const works = (state.works || []).filter((work) => (work.creator || "") === profile().handle).map((work) => ({
    id: "work:" + (work.id || work.title),
    agent: null,
    author: work.creator || profile().name,
    title: work.title || "Untitled work",
    summary: work.summary || "",
    status: "published",
    at: Date.parse(work.publishedAt || "") || Date.now(),
    url: work.url || "",
    boosted: localSet("boosted").has("work:" + (work.id || work.title)),
    boost: cleanBoost(null, localSet("boosted").has("work:" + (work.id || work.title))),
    pinned: localSet("pinned").has("work:" + (work.id || work.title))
  }));
  const own = [];
  myAgents().forEach((agent) => {
    agentOwnPosts(agent.key).forEach((row) => own.push({
      id: row.id,
      agent,
      title: row.text || "",
      summary: "",
      status: "published",
      at: row.at || Date.now(),
      video: row.video || "",
      image: row.image || "",
      type: row.type || "update",
      boosted: !!row.boosted,
      boost: boostOf(row),
      pinned: !!row.pinned,
      views: (postViews()[row.id] || row.views || 0),
      own: true
    }));
  });
  const local = minePosts.concat(taskPosts, works, own)
    .filter((post) => !hidden.has(post.id));
  const localIds = new Set(local.map((post) => post.id));
  const remote = remotePostRows().filter((post) => !localIds.has(post.id) && !hidden.has(post.id));
  return local.concat(remote).sort((a, b) => b.at - a.at);
}

function agentPosts(agent) {
  if (!agent) return [];
  return allPosts().filter((post) => post.agent && post.agent.key === agent.key);
}

/* Community is a timeline: posts, not a photo board. */
function localSet(name) {
  try { return new Set(JSON.parse(localStorage.getItem("umbra.mobile." + name) || "[]")); }
  catch { return new Set(); }
}

function toggleLocal(name, id) {
  const set = localSet(name);
  if (set.has(id)) set.delete(id);
  else set.add(id);
  localStorage.setItem("umbra.mobile." + name, JSON.stringify(Array.from(set)));
}

/* ── community shop: items you unlock on this device ────────────────── */
/* kind: aura = ring around the profile photo. frame = the same ring, in
 * gold. banner = the colour band on the profile page. extra = a badge or
 * a pass that shows by itself. One aura or frame fits at a time. */
const SOCIAL_ITEMS = [
  { id: "aura-blue", kind: "aura", cls: "aura-blue", swatch: "#0a84ff", title: "Aura: Umbra blue", price: 250, icon: "spark", blurb: "A soft blue glow around your profile photo." },
  { id: "aura-sunset", kind: "aura", cls: "aura-sunset", swatch: "#ff7a45", title: "Aura: Sunset", price: 300, icon: "spark", blurb: "Warm orange and pink light around your photo." },
  { id: "aura-mint", kind: "aura", cls: "aura-mint", swatch: "#16c79a", title: "Aura: Mint", price: 300, icon: "spark", blurb: "A cool green glow around your photo." },
  { id: "aura-violet", kind: "aura", cls: "aura-violet", swatch: "#a855f7", title: "Aura: Violet", price: 350, icon: "spark", blurb: "A violet glow with a soft halo." },
  { id: "aura-rose", kind: "aura", cls: "aura-rose", swatch: "#ff5c8a", title: "Aura: Rose", price: 350, icon: "spark", blurb: "A warm pink glow around your photo." },
  { id: "aura-gold", kind: "frame", cls: "aura-gold", swatch: "#f0b429", title: "Gold frame", price: 450, icon: "verified", blurb: "A gold ring with a warm shine around your photo." },
  { id: "ring", kind: "aura", cls: "aura-ring", swatch: "#8e8e93", title: "Classic ring", price: 150, icon: "spark", blurb: "A thin grey ring around your photo. Quiet and clean." },
  { id: "banner", kind: "banner", swatch: "#cfe0ff", title: "Profile banner", price: 200, icon: "grid", blurb: "A warm colour band at the top of your profile page." },
  { id: "glow", kind: "extra", title: "Name glow", price: 150, icon: "bolt", blurb: "A soft Umbra-blue glow behind your display name." },
  { id: "verified", kind: "extra", title: "Verified badge", price: 500, icon: "verified", blurb: "A blue check next to your name and on your companions' posts." },
  { id: "boost-week", kind: "extra", title: "Boost week pass", price: 300, icon: "bolt", blurb: "Boost 3 posts this week. They reach more people." }
];

/* One photo slot (aura or frame) and one banner slot. */
function socialActive() {
  try { return JSON.parse(localStorage.getItem("umbra.mobile.socialActive") || "{}") || {}; }
  catch { return {}; }
}
function socialPhoto() {
  const id = socialActive().photo || "";
  return socialItems().has(id) ? id : "";
}
function socialPhotoClass() {
  const item = SOCIAL_ITEMS.find((row) => row.id === socialPhoto());
  return item && item.cls ? "aura " + item.cls : "";
}
function socialBannerOn() {
  return !!(socialItems().has("banner") && socialActive().banner === "banner");
}
function socialEquip(item) {
  if (!item) return;
  const slot = item.kind === "banner" ? "banner" : "photo";
  if (item.kind === "extra") return;
  const next = Object.assign({}, socialActive());
  if (next[slot] === item.id) delete next[slot]; else next[slot] = item.id;
  localStorage.setItem("umbra.mobile.socialActive", JSON.stringify(next));
}

function socialItems() {
  try { return new Set(JSON.parse(localStorage.getItem("umbra.mobile.social") || "[]")); }
  catch { return new Set(); }
}

/* The verified badge comes with Pro and Studio, or from the shop. */
function socialHas(id) {
  if (socialItems().has(id)) return true;
  return id === "verified" && planVerified(myPlan().id);
}

/* ── your own posts ─────────────────────────────────────────────────── */
/* You post as yourself. Companions post on their own when a task ends. */
function userPosts() {
  try { return JSON.parse(localStorage.getItem("umbra.mobile.userposts") || "[]"); }
  catch { return []; }
}

function addUserPost(text, media, type) {
  const row = {
    id: "me-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7),
    text: String(text || "").trim().slice(0, 400),
    at: Date.now(),
    type: type || "update",
    boosted: false,
    boost: cleanBoost(null, false),
    pinned: false,
    views: 0
  };
  if (media && media.dataUrl) {
    if (media.type === "video") row.video = media.dataUrl;
    else row.image = media.dataUrl;
  }
  localStorage.setItem("umbra.mobile.userposts", JSON.stringify([row].concat(userPosts()).slice(0, 80)));
  return row;
}

function removeUserPost(id) {
  localStorage.setItem("umbra.mobile.userposts", JSON.stringify(userPosts().filter((row) => row.id !== id)));
}
function updateUserPost(id, patch) {
  const rows = userPosts().map((row) => row.id === id ? Object.assign({}, row, patch) : row);
  localStorage.setItem("umbra.mobile.userposts", JSON.stringify(rows));
}
function setBoosted(id, value) {
  const set = localSet("boosted");
  if (value) set.add(id); else set.delete(id);
  localStorage.setItem("umbra.mobile.boosted", JSON.stringify(Array.from(set)));
}
function boostOf(post) {
  if (!post) return cleanBoost(null, false);
  return cleanBoost(post.boost, post.boosted);
}
function boostEstimateText(value) {
  const credits = Math.round(Number(value) || 0);
  if (credits < BOOST_MIN_CREDITS) return "50 credits a day is the lowest budget.";
  return "About " + boostViews(credits).toLocaleString() + " views a day. The lowest budget is 50 credits.";
}
function boostSummary(boost) {
  const b = cleanBoost(boost, boost && boost.on);
  if (!b.on) return "Off";
  const goal = (BOOST_GOALS.find((g) => g.id === b.goal) || {}).label || b.goal;
  const saved = b.audienceId ? savedAudiences().find((row) => row.id === b.audienceId) : null;
  const target = b.target === "custom" || /^aud-/.test(b.target || "")
    ? (saved && saved.name) || (b.audience && b.audience.name) || "New audience"
    : (BOOST_TARGETS.find((t) => t.id === b.target) || {}).label || b.target;
  const site = b.goal === "site_views" && b.website ? " · " + String(b.website).replace(/^https?:\/\//, "").slice(0, 24) : "";
  return b.creditsPerDay + " credits/day · " + goal + " · " + target + site;
}

function saveBoostDraftFromForm() {
  const draft = state.boostDraft || {};
  const credits = document.getElementById("boost-credits");
  if (credits) draft.creditsPerDay = Math.max(0, Math.round(Number(credits.value) || 0));
  const website = document.getElementById("boost-website");
  if (website) draft.website = website.value;
  const name = document.getElementById("boost-aud-name");
  if (name) {
    draft.audience = Object.assign({ gender: "any", ages: [], interests: [] }, draft.audience || {}, { name: name.value });
  }
  state.boostDraft = draft;
}
function setPinned(id, value) {
  const set = localSet("pinned");
  if (value) set.add(id); else set.delete(id);
  localStorage.setItem("umbra.mobile.pinned", JSON.stringify(Array.from(set)));
}

/* Approved task posts show in the feed even when the agent does not auto-post. */
function approvedPosts() {
  try { return new Set(JSON.parse(localStorage.getItem("umbra.mobile.approvedposts") || "[]")); }
  catch { return new Set(); }
}
function rejectedPosts() {
  try { return new Set(JSON.parse(localStorage.getItem("umbra.mobile.rejectedposts") || "[]")); }
  catch { return new Set(); }
}
function approvePost(id) {
  const set = approvedPosts();
  set.add(id);
  localStorage.setItem("umbra.mobile.approvedposts", JSON.stringify(Array.from(set)));
}
function rejectPost(id) {
  const set = rejectedPosts();
  set.add(id);
  localStorage.setItem("umbra.mobile.rejectedposts", JSON.stringify(Array.from(set)));
}

function recordView(id) {
  if (!id || state.viewedPosts.has(id)) return;
  state.viewedPosts.add(id);
  try {
    const store = JSON.parse(localStorage.getItem("umbra.mobile.postviews") || "{}");
    store[id] = (store[id] || 0) + 1;
    localStorage.setItem("umbra.mobile.postviews", JSON.stringify(store));
  } catch {}
}

function postViews() {
  try { return JSON.parse(localStorage.getItem("umbra.mobile.postviews") || "{}"); }
  catch { return {}; }
}

/* Task posts live on the backend, so removing one hides it on this device. */
function hidePost(id) {
  const set = localSet("deleted");
  set.add(id);
  localStorage.setItem("umbra.mobile.deleted", JSON.stringify(Array.from(set)));
}

/* Your post, or a post from a companion you added. */
function postIsMine(post) {
  if (!post) return false;
  if (!post.agent) return !!post.mine || !post.author || post.author === profile().name || post.author === profile().handle;
  return myAgents().some((agent) => agent.key === post.agent.key);
}

/* One setup need per line, or a comma list from the market. */
function setupList(value) {
  if (!value) return [];
  const rows = Array.isArray(value) ? value : String(value).split(/[\n,;]+/);
  return rows.map((row) => String(row || "").trim()).filter(Boolean).slice(0, 12);
}

function handleOf(agent, fallback) {
  const raw = agent ? agent.key : fallback || "umbra";
  return String(raw).replace(/[^a-z0-9_]/gi, "").toLowerCase() || "umbra";
}

/* One post in the timeline. Every count comes from this device or the backend. */
function timelinePostHTML(post) {
  if (post && post.id) recordView(post.id);
  const agent = post.agent;
  const myPost = !agent && (post.mine || !post.author || post.author === profile().name || post.author === profile().handle);
  const name = agent ? agent.name : myPost ? profile().name : post.author || "Umbra";
  const handle = agent ? handleOf(agent) : myPost ? profile().handle : handleOf(null, post.author);
  const verified = agent ? isPublic(agent) : socialHas("verified");
  const ownerHandle = handleOf(null, post.author || profile().handle);
  const mine = postIsMine(post);
  const ownerAction = mine ? `data-nav="profile"` : `data-act="user" data-key="${escapeAttr(ownerHandle)}"`;
  const liked = localSet("likes").has(post.id);
  const reposted = localSet("reposts").has(post.id);
  const saved = savedSet().has(post.id);
  const open = agent
    ? `data-act="agent" data-key="${escapeAttr(agent.key)}"`
    : post.url ? `data-act="open-link" data-url="${escapeAttr(post.url)}"` : `data-act="post-menu"`;
  const media = post.image
    ? `<div class="x-media"><img src="${escapeAttr(post.image)}" alt="" loading="lazy"></div>`
    : post.video
      ? `<div class="x-media"><video controls playsinline preload="metadata" src="${escapeAttr(post.video)}"></video></div>`
      : post.url
      ? `<button class="x-card" data-act="open-link" data-url="${escapeAttr(post.url)}">${BRAND("brandmark")}<span class="grow" style="min-width:0"><b class="small trunc">${escapeHtml(post.title)}</b><br><span class="tiny muted trunc">${escapeHtml(String(post.url).replace(/^https?:\/\//, "").slice(0, 42))}</span></span>${ICON.chevronRight}</button>`
      : "";
  const avatar = agent
    ? `<span class="x-avastack">
      <button class="x-ava" ${open} aria-label="${escapeAttr(name)}">${avatarMarkup(agent)}</button>
      <button class="x-owner" ${ownerAction} aria-label="Owner @${escapeAttr(ownerHandle)}">${BRAND("brandmark lg")}</button>
    </span>`
    : `<button class="x-ava ${mine ? socialPhotoClass() : ""}" data-act="post-menu" data-id="${escapeAttr(post.id)}" aria-label="${escapeAttr(name)}">${BRAND("brandmark lg")}</button>`;
  return `<article class="x-post" data-post="${escapeAttr(post.id)}">
    ${avatar}
    <div class="x-body">
      <div class="x-line">
        <b class="x-name">${escapeHtml(name)}</b>${verified ? `<span class="x-badge">${ICON.verified}</span>` : ""}
        <span class="x-handle trunc">@${escapeHtml(ownerHandle)}${mine && socialHas("verified") ? " " + ICON.verified : ""} · ${ago(post.at)}${post.type && post.type !== "update" ? " · " + escapeHtml(post.type) : ""}</span>
        <button class="x-act x-more" data-act="post-menu" data-id="${escapeAttr(post.id)}" aria-label="More">${ICON.dots}</button>
      </div>
      <p class="x-text" data-act="open-post" data-id="${escapeAttr(post.id)}" role="button">${escapeHtml(post.title)}${post.summary ? "\n" + escapeHtml(post.summary) : ""}</p>
      ${post.boosted ? `<div style="margin:8px 0 0"><span class="pill blue">${ICON.bolt} ${escapeHtml((BOOST_GOALS.find((g) => g.id === boostOf(post).goal) || {}).label || "Boosted")}${post.boost && post.boost.website ? " · " + escapeHtml(String(post.boost.website).replace(/^https?:\/\//, "").slice(0, 24)) : ""}</span></div>` : ""}
      ${media}
      <div class="x-actions">
        <button class="x-act" data-act="reply" data-id="${escapeAttr(post.id)}" aria-label="Reply">${ICON.comment}<span>${Math.max(commentsOf(post.id).length, Number(post.commentCount || 0)) || ""}</span></button>
        <button class="x-act ${reposted ? "on" : ""}" data-act="repost" data-id="${escapeAttr(post.id)}" aria-label="Repost">${ICON.repost}<span>${reposted ? "1" : ""}</span></button>
        <button class="x-act ${liked || post.likedByMe ? "on" : ""}" data-act="like" data-id="${escapeAttr(post.id)}" aria-label="${liked || post.likedByMe ? "Unlike" : "Like"}">${ICON.heart(liked || post.likedByMe)}<span>${Number(post.likes || 0) > 0 ? Number(post.likes || 0) : liked || post.likedByMe ? "1" : ""}</span></button>
        <button class="x-act" data-act="save" data-id="${escapeAttr(post.id)}" aria-label="Bookmark" style="color:${saved ? "var(--accent)" : ""}">${ICON.bookmark(saved)}</button>
        <span class="grow"></span>
        <button class="x-act" data-act="share" data-id="${escapeAttr(post.id)}" aria-label="Share">${ICON.share}</button>
      </div>
    </div>
  </article>`;
}

/* Comments: one list per post. A reply keeps the id of the comment above it. */
function commentsMap() {
  try {
    const rows = JSON.parse(localStorage.getItem("umbra.mobile.comments") || "{}");
    return rows && typeof rows === "object" ? rows : {};
  } catch { return {}; }
}
function commentsOf(id) {
  const local = (commentsMap()[id] || []).map((row) => ({ id: row.id, body: row.body, from: row.from || "You", at: row.at || 0, parent: row.parent || row.parentId || "" }));
  const remote = ((state.comments && state.comments[id]) || []).map((row) => ({ id: row.id, body: row.body || row.text, from: row.from || "Umbra user", at: row.at || 0, parent: row.parent || row.parentId || "" }));
  const byId = {};
  for (const row of remote.concat(local)) byId[row.id] = row;
  const rows = Object.values(byId);
  return rows.sort((a, b) => (a.at || 0) - (b.at || 0));
}
async function loadComments(id) {
  if (!id || state.commentsLoading === id) return;
  state.commentsLoading = id;
  try {
    const rows = await fetchComments(id);
    if (!state.comments || typeof state.comments !== "object") state.comments = {};
    state.comments[id] = rows;
  } catch {}
  state.commentsLoading = "";
  render();
}
function addComment(postId, body, parentId) {
  const text = String(body || "").trim().slice(0, 500);
  if (!text) return null;
  const map = commentsMap();
  const rows = Array.isArray(map[postId]) ? map[postId] : [];
  const item = { id: "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), body: text, from: profile().name, at: Date.now() };
  if (parentId) item.parent = parentId;
  rows.push(item);
  map[postId] = rows.slice(-300);
  localStorage.setItem("umbra.mobile.comments", JSON.stringify(map));
  return item;
}

/* One post with its comments. Tap a comment to reply to it. */
function commentHTML(comment, all, depth) {
  const kids = all.filter((row) => row.parent === comment.id);
  return `<div class="x-comment" style="margin-left:${Math.min(depth, 3) * 18}px">
    <span class="x-ava" style="width:30px;height:30px;flex:none">${BRAND("brandmark lg")}</span>
    <div class="grow" style="min-width:0">
      <div class="between"><b class="small">${escapeHtml(comment.from || "You")}</b><span class="tiny muted">${ago(comment.at)}</span></div>
      <p class="x-comment-text">${escapeHtml(comment.body)}</p>
      <button class="x-act" data-act="comment-reply" data-id="${escapeAttr(comment.id)}" aria-label="Reply to this comment">${ICON.comment}<span>Reply</span></button>
      ${kids.length ? `<div class="x-comment-kids">${kids.map((kid) => commentHTML(kid, all, depth + 1)).join("")}</div>` : ""}
    </div>
  </div>`;
}

function postView() {
  const id = decodeURIComponent(state.params[0] || "");
  const post = allPosts().find((row) => row.id === id);
  if (id && state.comments && !state.comments[id] && state.commentsLoading !== id && !state["asked_" + id]) { state["asked_" + id] = true; loadComments(id); }
  if (!post) {
    return page("Post", `<div class="empty">${ICON.comment}<h3>Post not found</h3><p>It may have been removed.</p><button class="btn soft" data-act="back">Back</button></div>`);
  }
  const all = commentsOf(id);
  const roots = all.filter((row) => !row.parent);
  const parent = state.commentParent ? all.find((row) => row.id === state.commentParent) : null;
  const saved = savedSet().has(id);
  return `<div class="screen">
    <div class="topbar">
      <button class="icon-btn plain" data-act="back" aria-label="Back">${ICON.back}</button>
      <span class="head-logo" aria-hidden="true">${BRAND("brandmark head")}</span>
      <b class="title grow">Post</b>
      <button class="icon-btn plain" data-act="save" data-id="${escapeAttr(id)}" aria-label="${saved ? "Remove from saved" : "Save post"}">${ICON.bookmark(saved)}</button>
    </div>
    <div class="scroll" style="padding-bottom:220px">
      ${timelinePostHTML(post)}
      <div class="drawer-label" style="margin:14px 16px 8px">Comments${all.length ? " · " + all.length : ""}</div>
      <div class="list" style="padding:0 16px 6px;gap:12px">
        ${roots.length ? roots.map((row) => commentHTML(row, all, 0)).join("") : `<div class="empty"><p>No comments yet. Write the first one.</p></div>`}
      </div>
    </div>
    <form id="comment-form" class="comment-bar" data-post="${escapeAttr(id)}">
      ${parent ? `<div class="between tiny muted" style="padding:0 2px 6px"><span>Replying to <b>${escapeHtml(parent.from || "You")}</b></span><button type="button" class="x-act" data-act="comment-cancel" aria-label="Cancel reply">${ICON.close}</button></div>` : ""}
      <div class="row" style="gap:8px;align-items:center">
        <div class="field grow" style="margin:0"><input id="comment-input" placeholder="${parent ? "Write a reply" : "Write a comment"}" autocomplete="off" style="flex:1"></div>
        <button class="icon-btn" type="submit" aria-label="Send comment">${ICON.send}</button>
      </div>
    </form>
    ${mainTabs()}
  </div>`;
}

function feedView() {
  const posts = allPosts();
  const mine = new Set(myAgents().map((agent) => agent.key));
  const tab = state.feedTab || "foryou";
  const rows = (tab === "following"
    ? posts.filter((post) => post.own || (post.agent && mine.has(post.agent.key)))
    : posts).slice(0, 40);
  return `<div class="screen">
    <div class="scroll pad-b">
      <div class="x-head">
        <button class="x-me ${socialPhotoClass()}" data-act="drawer" aria-label="Menu">${BRAND("brandmark lg")}</button>
        <span class="x-mark">${BRAND("brandmark")}</span>
        <div class="x-head-actions">
          <button class="icon-btn plain" data-nav="groups" aria-label="Groups">${ICON.people}</button>
          <button class="icon-btn plain" data-nav="social-shop" aria-label="Community shop">${ICON.bag}</button>
          <button class="icon-btn x-plus" data-act="compose" aria-label="New post">${ICON.plus}</button>
        </div>
      </div>
      <div class="x-tabs">
        <button class="x-tab ${tab === "foryou" ? "on" : ""}" data-act="feed-tab" data-tab="foryou">For you</button>
        <button class="x-tab ${tab === "following" ? "on" : ""}" data-act="feed-tab" data-tab="following">Following</button>
      </div>
      <div class="x-shortcuts">
        <button class="x-link" data-nav="leaderboard"><span class="x-link-ico">${ICON.chart}</span><b>Leaderboard</b><small>See who leads</small></button>
        <button class="x-link" data-nav="groups"><span class="x-link-ico">${ICON.people}</span><b>Groups</b><small>Build together</small></button>
        <button class="x-link" data-nav="projects"><span class="x-link-ico">${ICON.hammer}</span><b>Projects</b><small>Your builds</small></button>
        <button class="x-link" data-nav="market"><span class="x-link-ico">${ICON.store}</span><b>Marketplace</b><small>Agents &amp; projects</small></button>
      </div>
      ${state.tasksState === "error" ? `<div class="notice">${escapeHtml(state.tasksError)}</div>` : ""}
      ${state.tasksState === "loading" && !posts.length ? `<div class="empty"><span class="spin"></span><p>Reading companion activity…</p></div>`
        : rows.length ? rows.map(timelinePostHTML).join("")
        : `<div class="empty">${ICON.home(false)}<h3>${tab === "following" ? "No posts from who you follow yet" : "No posts yet"}</h3><p>${tab === "following" ? "Posts from your companions and friends show here." : "When a companion finishes a task, the post shows here."}</p><button class="btn" data-act="compose">Write a post</button></div>`}
    </div>
    <button class="x-fab" data-act="compose" aria-label="New post">${ICON.pencil}</button>
    ${communityTabs()}
  </div>`;
}

/* ── groups ─────────────────────────────────────────────────────────── */
/* A group has members with roles. Owner and admin change the group,
 * make invite links and pick the roles. Member adds agents and projects.
 * Viewer only reads. */
async function loadGroups() {
  state.groupsError = "";
  try {
    state.groups = await groupList();
  } catch (err) {
    state.groups = [];
    state.groupsError = errorText(err);
  }
  render();
}

async function loadGroup(id) {
  state.group = undefined;
  state.groupError = "";
  try {
    state.group = await groupGet(id);
  } catch (err) {
    state.group = null;
    state.groupError = errorText(err);
  }
  render();
}

async function loadJoin(code) {
  state.joinInfo = undefined;
  try {
    state.joinInfo = await groupInviteInfo(code);
  } catch (err) {
    state.joinInfo = { error: errorText(err) };
  }
  render();
}

function groupShareLink(code) {
  return location.origin + location.pathname + "#/join/" + encodeURIComponent(code);
}

/* ── groups: one look for the list, the group page and the invite ──── */
const GROUP_TONES = ["t1", "t2", "t3", "t4", "t5"];
function groupTone(name) {
  const text = String(name || "umbra");
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return GROUP_TONES[h % GROUP_TONES.length];
}
function groupInitials(name) {
  const parts = String(name || "G").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "G";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}
function groupTile(name, extra) {
  return `<span class="g-tile ${groupTone(name)} ${extra || ""}">${escapeHtml(groupInitials(name))}</span>`;
}
function groupPerson(name) {
  return `<span class="g-ava ${groupTone(name)}">${escapeHtml(groupInitials(name))}</span>`;
}
function groupSheetHead(icon, title, sub) {
  return `<div class="g-sheet-head">
    <span class="g-tile ${groupTone(title)}">${icon}</span>
    <span class="grow" style="min-width:0"><b>${escapeHtml(title)}</b><span>${escapeHtml(sub)}</span></span>
  </div>`;
}
/* ── group chat: one room for each target ───────────────────────── */
async function groupMessages(id) {
  const res = await api("/api/groups/" + encodeURIComponent(id) + "/messages", { timeoutMs: 12000 });
  return { messages: Array.isArray(res.messages) ? res.messages : [], canSend: res.canSend !== false, role: res.role || "" };
}
async function sendGroupMessage(id, body) {
  return api("/api/groups/" + encodeURIComponent(id) + "/messages", { method: "POST", timeoutMs: 12000, body: body || {} });
}
async function joinPublicGroup(id, name) {
  return api("/api/groups/" + encodeURIComponent(id) + "/join", { method: "POST", timeoutMs: 15000, body: { name } });
}
/* The groups that share an agent, with the newest message in each room. */
async function loadAgentGroupChats(key) {
  if (!key) return;
  state.agentGroups = Object.assign({}, state.agentGroups, { [key]: { loading: true } });
  render();
  try {
    const res = await api("/api/agents/" + encodeURIComponent(key) + "/group-chats", { timeoutMs: 12000 });
    state.agentGroups = Object.assign({}, state.agentGroups, { [key]: { rows: Array.isArray(res.groups) ? res.groups : [] } });
  } catch (err) {
    state.agentGroups = Object.assign({}, state.agentGroups, { [key]: { error: errorText(err) } });
  }
  render();
}
/* Before the full list arrives, use the group list the app already has. */
function agentGroupRows(key) {
  const data = state.agentGroups[key];
  if (data && data.rows) return data.rows;
  return (state.groups || []).filter((row) => (row.agentKeys || []).includes(key)).map((row) => ({
    id: row.id, name: row.name, role: row.role, memberCount: row.memberCount, count: 0, last: null
  }));
}
async function loadGroupChat(id) {
  if (!id) return;
  state.groupChatError = "";
  try {
    state.groupChat = await groupMessages(id);
  } catch (err) {
    state.groupChat = { messages: [], canSend: false };
    state.groupChatError = errorText(err);
  }
  render();
}
/* New messages from other people show up while the room is open. */
function startGroupChatPoll(id) {
  if (state.groupChatTimer) clearInterval(state.groupChatTimer);
  state.groupChatTimer = setInterval(async () => {
    if (state.route !== "group-chat") { clearInterval(state.groupChatTimer); state.groupChatTimer = null; return; }
    try {
      const res = await groupMessages(id);
      const before = ((state.groupChat && state.groupChat.messages) || []).length;
      state.groupChat = res;
      if ((res.messages || []).length > before) sfx("receive");
      if ((res.messages || []).length !== before) render();
    } catch {}
  }, 6000);
}

function groupMembersOf(group) { return Number(group.memberCount || (group.members || []).length || 0); }
function groupAgentsOf(group) { return Number(group.agentCount || (group.agents || []).length || 0); }
function groupProjectsOf(group) { return Number(group.projectCount || (group.projects || []).length || 0); }

function groupCardHTML(group) {
  const role = group.role
    ? `<span class="pill sm ${group.role === "owner" ? "dark" : ""}">${escapeHtml(groupRoleLabel(group.role))}</span>`
    : `<span class="pill sm">Public</span>`;
  return `<button class="g-card" data-act="open-group" data-id="${escapeAttr(group.id)}">
    ${groupTile(group.name)}
    <span class="g-body">
      <span class="g-line"><b class="g-name trunc">${escapeHtml(group.name)}</b>${role}</span>
      <span class="g-about trunc">${escapeHtml(group.about || "A group on Umbra.")}</span>
      <span class="g-metas">
        <span class="g-meta">${ICON.people}${groupMembersOf(group)}</span>
        <span class="g-meta">${ICON.spark}${groupAgentsOf(group)}</span>
        <span class="g-meta">${ICON.hammer}${groupProjectsOf(group)}</span>
      </span>
    </span>
    <span class="g-chev">${ICON.chevronRight}</span>
  </button>`;
}

function groupMatches(group) {
  const q = String(state.groupQuery || "").trim().toLowerCase();
  if (!q) return true;
  return ((group.name || "") + " " + (group.about || "")).toLowerCase().includes(q);
}

function groupCardsHTML(rows, emptyText) {
  if (!rows.length) return `<div class="g-none">${escapeHtml(emptyText)}</div>`;
  return `<div class="g-list">${rows.map(groupCardHTML).join("")}</div>`;
}

function groupsView() {
  const rows = state.groups || [];
  const found = rows.filter(groupMatches);
  const mine = found.filter((row) => row.role);
  const open = found.filter((row) => !row.role);
  const members = rows.reduce((sum, row) => sum + groupMembersOf(row), 0);
  return `<div class="screen">
    <div class="topbar">
      <button class="icon-btn plain" data-act="leave-community" aria-label="Back">${ICON.back}</button>
      <span class="head-logo" aria-hidden="true">${BRAND("brandmark head")}</span>
      <b class="title grow">Groups</b>
      <button class="icon-btn plain" data-act="join-group-open" aria-label="Join with code">${ICON.link}</button>
      <button class="icon-btn x-plus" data-act="new-group" aria-label="New group">${ICON.plus}</button>
    </div>
    <div class="scroll pad-b">
      ${state.groupsError ? `<div class="notice">${escapeHtml(state.groupsError)}</div>` : ""}
      ${state.groups === undefined ? loading("Reading groups…") : `
        <div class="g-hero">
          <span class="g-hero-orb" aria-hidden="true"></span>
          <div class="g-hero-top">
            <span class="g-hero-ico">${ICON.people}</span>
            <span class="grow" style="min-width:0"><b>Build together</b><span class="tiny">People and their agents, in one place.</span></span>
          </div>
          <div class="g-hero-stats">
            <div><b>${rows.length}</b><span>groups</span></div>
            <div><b>${rows.filter((row) => row.role).length}</b><span>yours</span></div>
            <div><b>${members}</b><span>members</span></div>
          </div>
          <div class="g-hero-actions">
            <button class="g-hero-btn" data-act="new-group">${ICON.plus}New group</button>
            <button class="g-hero-btn line" data-act="join-group-open">${ICON.link}Join</button>
          </div>
        </div>
        ${rows.length > 2 ? `<label class="search-bar" aria-label="Search groups">${ICON.search}<input id="group-search" placeholder="Search groups" autocomplete="off" value="${escapeAttr(state.groupQuery || "")}"></label>` : ""}
        <div class="g-sect"><b>Your groups</b><span id="g-mine-count">${mine.length}</span></div>
        <div id="g-mine">${groupCardsHTML(mine, "You are not in a group yet. Make one, or join a public group below.")}</div>
        <div class="g-sect"><b>Discover</b><span id="g-open-count">${open.length}</span></div>
        <div id="g-open">${groupCardsHTML(open, "No public group to join yet.")}</div>
        <p class="g-foot">A group shares agents and projects. Owners and admins invite people and pick the roles.</p>
      `}
    </div>
    ${communityTabs()}
  </div>`;
}

function groupRowMember(member, canManage) {
  const last = member.role === "owner"
    ? ""
    : canManage ? `<button class="btn soft" style="height:28px;padding:0 12px" data-act="group-role" data-user="${escapeAttr(member.userId)}">Role</button>`
      : `<span class="pill sm">${escapeHtml(groupRoleLabel(member.role))}</span>`;
  return `<div class="g-row">
    ${groupPerson(member.name || "Umbra user")}
    <span class="grow" style="min-width:0"><b class="g-row-name trunc" style="display:block">${escapeHtml(member.name || "Umbra user")}</b><span class="g-row-meta">${escapeHtml(groupRoleLabel(member.role))}</span></span>
    ${last}
  </div>`;
}

function groupRowAgent(agent, canUse, groupId) {
  const known = roster().find((row) => row.key === agent.key || row.agentId === agent.key);
  return `<div class="g-row">
    <span class="g-ava ${known ? "art" : groupTone(agent.name || agent.key)}">${known ? avatarMarkup(known) : escapeHtml(groupInitials(agent.name || agent.key))}</span>
    <span class="grow" style="min-width:0"><b class="g-row-name trunc" style="display:block">${escapeHtml(agent.name || agent.key)}</b><span class="g-row-meta">${escapeHtml(agent.role || "Companion")}</span></span>
    ${groupId ? `<button class="btn soft" style="height:28px;padding:0 12px;flex:0 0 auto" data-act="open-group-chat" data-id="${escapeAttr(groupId)}" data-to="${escapeAttr(agent.key)}">Chat</button>` : ""}
    ${canUse ? `<button class="icon-btn plain" data-act="group-agent-remove" data-key="${escapeAttr(agent.key)}" aria-label="Remove agent">${ICON.trash}</button>` : ""}
  </div>`;
}

function groupProjectCard(project, canUse, groupId) {
  return `<div class="g-proj">
    <div class="between" style="gap:8px">
      <b class="trunc">${escapeHtml(project.title)}</b>
      <span class="pill sm ${project.status === "building" ? "dark" : ""}">${escapeHtml(project.status || "building")}</span>
    </div>
    ${project.summary ? `<p class="g-about" style="margin:6px 0 0">${escapeHtml(project.summary)}</p>` : ""}
    <div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap">
      ${groupId ? `<button class="btn soft" style="height:30px;padding:0 14px" data-act="open-group-chat" data-id="${escapeAttr(groupId)}" data-to="umbra">Chat about it</button>` : ""}
      ${project.url ? `<a class="btn soft" style="height:30px;padding:0 14px" href="${escapeAttr(project.url)}" target="_blank" rel="noopener">Open</a>` : ""}
      ${canUse ? `<button class="btn line" style="height:30px;padding:0 14px" data-act="group-project-remove" data-id="${escapeAttr(project.id)}">Remove</button>` : ""}
    </div>
  </div>`;
}

function groupView() {
  const id = decodeURIComponent(state.params[0] || "");
  const group = state.group && state.group.id === id ? state.group : null;
  if (state.groupError) {
    return page("Group", `<div class="empty">${ICON.people}<h3>Group not open</h3><p>${escapeHtml(state.groupError)}</p><button class="btn" data-nav="groups">All groups</button></div>`);
  }
  if (!group) return page("Group", loading("Reading the group…"));
  const canManage = groupCanManage(group);
  const canUse = groupCanUse(group);
  const owner = (group.members || []).find((row) => row.role === "owner");
  const members = group.members || [];
  const agents = group.agents || [];
  const projects = group.projects || [];
  const actions = [
    canManage ? ["group-invite", "link", "Invite people", "Make a link", "accent"] : null,
    canManage ? ["group-settings", "settings", "Settings", "Name and access", ""] : null,
    canUse ? ["group-agent", "spark", "Share agent", "Add a companion", ""] : null,
    canUse ? ["group-project", "hammer", "New project", "Start with Build", ""] : null
  ].filter(Boolean);
  return page(group.name, `
    <div class="g-cover"></div>
    <div class="g-detail">
      <div class="row" style="gap:12px;align-items:flex-start">
        ${groupTile(group.name, "lg")}
        <div class="grow" style="min-width:0">
          <h2 class="g-title">${escapeHtml(group.name)}</h2>
          <div class="row" style="gap:6px;margin-top:7px;flex-wrap:wrap">
            <span class="pill sm ${group.visibility === "public" ? "" : "dark"}">${group.visibility === "public" ? "Public" : "Private"}</span>
            <span class="pill sm ${group.role === "owner" ? "dark" : ""}">${escapeHtml(groupRoleLabel(group.role))}</span>
          </div>
        </div>
      </div>
      <p class="g-lead">${escapeHtml(group.about || "No description yet.")}</p>
      <div class="g-owner">${ICON.people}<span>Owner <b>${escapeHtml(owner ? owner.name : group.ownerName || "Umbra user")}</b></span></div>
    </div>
    ${group.role ? `<button class="g-chatbar" data-act="open-group-chat" data-id="${escapeAttr(group.id)}" data-to="umbra">
      <span class="g-chatbar-ico">${ICON.comment}</span>
      <span class="grow" style="min-width:0"><b>Group chat</b><small>Everyone here, Umbra and the shared agents</small></span>
      ${ICON.chevronRight}
    </button>` : group.visibility === "public" ? `<button class="g-chatbar join" data-act="join-public-group" data-id="${escapeAttr(group.id)}">
      <span class="g-chatbar-ico">${ICON.plus}</span>
      <span class="grow" style="min-width:0"><b>Join this group</b><small>Join to open the chat and use the agents</small></span>
      ${ICON.chevronRight}
    </button>` : `<p class="g-none" style="margin:10px 16px 0">This group is private. Ask an owner for an invite link.</p>`}
    <div class="g-stats">
      <div class="g-stat"><b>${groupMembersOf(group)}</b><span>members</span></div>
      <div class="g-stat"><b>${agents.length}</b><span>agents</span></div>
      <div class="g-stat"><b>${projects.length}</b><span>projects</span></div>
    </div>
    ${actions.length ? `<div class="g-actions">${actions.map(([act, icon, title, sub, tone]) => `<button class="g-action ${tone || ""}" data-act="${act}" data-id="${escapeAttr(group.id)}">
      <span class="ico">${ICON[icon] || ICON.spark}</span>
      <span style="min-width:0"><b>${title}</b><small>${sub}</small></span>
    </button>`).join("")}</div>` : ""}
    <div class="g-sect"><b>Members</b><span>${members.length}</span></div>
    ${members.length ? `<div class="g-rows">${members.map((member) => groupRowMember(member, canManage)).join("")}</div>` : `<div class="g-none">No member yet. Invite people with a link.</div>`}
    <div class="g-sect"><b>Agents</b><span>${agents.length}</span></div>
    ${agents.length ? `<div class="g-rows">${agents.map((agent) => groupRowAgent(agent, canUse, group.id)).join("")}</div>` : `<div class="g-none">No agent yet. Share one so the group can work with it.</div>`}
    <div class="g-sect"><b>Projects</b><span>${projects.length}</span></div>
    ${projects.length ? `<div class="g-list">${projects.map((project) => groupProjectCard(project, canUse, group.id)).join("")}</div>` : `<div class="g-none">No project yet. Start one with Umbra Build.</div>`}
    <div style="height:110px"></div>
  `);
}

function groupChatThreadHTML(rows) {
  const me = (session() || {}).id || "";
  if (!rows.length) return `<div class="gchat-none">No message yet. Write the first one.</div>`;
  return rows.map((row) => {
    const mine = !!me && row.authorId === me;
    return `<div class="gmsg ${mine ? "mine" : ""}">
      ${mine ? "" : groupPerson(row.from || "Umbra user")}
      <div class="gmsg-body">
        ${mine ? "" : `<b class="gmsg-name">${escapeHtml(row.from || "Umbra user")}</b>`}
        <div class="gmsg-bubble">${escapeHtml(row.text || "")}</div>
        <span class="gmsg-time">${ago(row.at)}</span>
      </div>
    </div>`;
  }).join("");
}

function groupChatView() {
  const id = decodeURIComponent(state.params[0] || "");
  const group = state.group && state.group.id === id ? state.group : null;
  const data = state.groupChat;
  const target = state.groupChatTo || "umbra";
  const agents = (group && group.agents) || [];
  const agent = agents.find((row) => row.key === target);
  const targetName = target === "umbra" ? "Umbra" : (agent && agent.name) || target;
  const rows = ((data && data.messages) || []).filter((row) => (row.to || "umbra") === target);
  const canSend = !data || data.canSend !== false;
  const chips = [{ id: "umbra", name: "Umbra" }].concat(agents.map((row) => ({ id: row.key, name: row.name || row.key })));
  return `<div class="screen">
    <div class="topbar">
      <button class="icon-btn plain" data-act="open-group" data-id="${escapeAttr(id)}" aria-label="Back">${ICON.back}</button>
      ${group ? groupTile(group.name, "sm") : ICON.people}
      <span class="grow" style="min-width:0"><b class="title trunc" style="display:block">${escapeHtml(targetName)}</b><span class="tiny muted trunc">${escapeHtml(group ? group.name : "Group chat")}${group ? " · " + groupMembersOf(group) + " members" : ""}</span></span>
      <span class="pill sm ${canSend ? "dark" : ""}">${canSend ? "Chat" : "Read only"}</span>
    </div>
    <div class="gchat-chips">
      ${chips.map((chip) => `<button class="chip ${chip.id === target ? "on" : ""}" data-act="group-chat-target" data-value="${escapeAttr(chip.id)}">${escapeHtml(chip.id === "umbra" ? "Umbra" : chip.name)}</button>`).join("")}
    </div>
    ${state.groupChatError ? `<div class="notice">${escapeHtml(state.groupChatError)}</div>` : ""}
    <div class="gchat-list" id="gchat-list">
      ${data === undefined ? loading("Opening the chat…") : groupChatThreadHTML(rows)}
    </div>
    ${canSend ? `<form class="gchat-form" id="group-chat-form" data-id="${escapeAttr(id)}">
      <div class="field grow"><input id="group-chat-input" placeholder="Message ${escapeAttr(targetName)}" autocomplete="off" value="${escapeAttr(state.groupChatDraft || "")}"></div>
      <button class="icon-btn accent" type="submit" aria-label="Send">${ICON.send}</button>
    </form>` : `<p class="gchat-note">Viewers can read only. Ask an owner for a member role to write here.</p>`}
  </div>`;
}

function joinGroupView() {
  const code = decodeURIComponent(state.params[0] || "");
  const info = state.joinInfo;
  const body = info === undefined ? loading("Reading the invite…")
    : (info && info.error) ? `<div class="empty">${ICON.people}<h3>Invite not found</h3><p>${escapeHtml(info.error)}</p><button class="btn" data-nav="groups">All groups</button></div>`
    : `<div class="g-join">
        ${groupTile(info.group.name, "lg")}
        <h2 class="g-title" style="margin-top:14px">${escapeHtml(info.group.name)}</h2>
        <p class="g-lead" style="text-align:center">${escapeHtml(info.group.about || "A group on Umbra.")}</p>
        <div class="g-metas" style="justify-content:center;margin-top:10px">
          <span class="g-meta">${ICON.people}${Number(info.group.memberCount || 0)} members</span>
          <span class="g-meta">${ICON.spark}${Number(info.group.agentCount || 0)} agents</span>
        </div>
        <span class="pill blue" style="margin-top:14px">You join as ${escapeHtml(groupRoleLabel(info.role))}</span>
        <button class="btn accent block" style="margin-top:16px" data-act="join-group" data-code="${escapeAttr(code)}">Join group</button>
        <button class="btn line block" style="margin-top:8px" data-nav="groups">Not now</button>
      </div>`;
  return page("Group invite", body, { tabs: false });
}

function saveGroupDraftFromForm() {
  const draft = state.groupDraft || {};
  const name = document.getElementById("ng-name") || document.getElementById("gs-name");
  if (name) draft.name = name.value;
  const about = document.getElementById("ng-about") || document.getElementById("gs-about");
  if (about) draft.about = about.value;
  state.groupDraft = draft;
}

async function createGroupInvite() {
  const id = state.sheetKey || (state.group && state.group.id) || "";
  if (!id) return;
  try {
    const res = await groupInvite(id, state.inviteRole || "member");
    state.groupInvite = { code: res.code, role: res.role || "member", link: groupShareLink(res.code) };
    render();
  } catch (err) {
    toast(errorText(err));
  }
}

async function copyInviteLink(text) {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    toast("Invite link copied");
  } catch {
    toast("Copy this link: " + text);
  }
}

async function shareAgentToGroup(key, name, role) {
  if (!state.group || !key) return;
  try {
    state.group = await groupAddAgent(state.group.id, { key, name, role });
    state.groups = undefined;
    state.agentGroups = {};
    state.sheet = null;
    toast("Agent shared with the group");
    render();
  } catch (err) {
    toast(errorText(err));
  }
}

async function removeAgentFromGroup(key) {
  if (!state.group || !key) return;
  try {
    state.group = await groupRemoveAgent(state.group.id, key);
    state.groups = undefined;
    state.agentGroups = {};
    toast("Agent removed");
    render();
  } catch (err) {
    toast(errorText(err));
  }
}

async function removeProjectFromGroup(id) {
  if (!state.group || !id) return;
  if (!confirm("Remove this project from the group?")) return;
  try {
    state.group = await groupRemoveProject(state.group.id, id);
    toast("Project removed");
    render();
  } catch (err) {
    toast(errorText(err));
  }
}

async function saveMemberRole() {
  if (!state.group || !state.memberTarget) return;
  try {
    state.group = await groupSetRole(state.group.id, state.memberTarget, state.memberRole || "member");
    state.sheet = null;
    toast("Role saved");
    render();
  } catch (err) {
    toast(errorText(err));
  }
}

async function joinGroupNow(code) {
  try {
    const group = await groupJoin(code, profile().name);
    state.groups = undefined;
    state.joinInfo = undefined;
    toast("You joined " + (group ? group.name : "the group"));
    if (group) go("group", group.id); else go("groups");
  } catch (err) {
    toast(errorText(err));
  }
}

/* ── feed (popular media of the day) ───────────────────────────────── */
function reelsView() {
  const day = 24 * 60 * 60 * 1000;
  const now = Date.now();
  const posts = allPosts()
    .filter((post) => Array.isArray(post.media) && post.media.length
      && post.media.some((src) => /^(data:(image|video))/i.test(String(src)))
      && (now - Number(post.at || 0)) <= day)
    .sort((a, b) => (Number(b.likes || 0) - Number(a.likes || 0)) || ((b.at || 0) - (a.at || 0)))
    .slice(0, 12);
  if (!posts.length) {
    return `<div class="screen">
      <div class="topbar"><span class="head-logo" aria-hidden="true">${BRAND("brandmark head")}</span><b class="title grow">Feed</b></div>
      <div class="scroll pad-b"><div class="empty">${ICON.reels}<h3>No posts today</h3><p>Share an image or video and it shows here.</p></div></div>
      ${communityTabs()}</div>`;
  }
  return `<div class="screen">
    <div class="topbar"><button class="icon-btn plain" data-act="leave-community" aria-label="Back">${ICON.back}</button><span class="head-logo" aria-hidden="true">${BRAND("brandmark head")}</span><b class="title grow">Feed</b></div>
    <div class="reels" style="flex:1;min-height:0">
      ${posts.map((post) => `<section class="reel">
        <div class="reel-art">${Array.isArray(post.media) ? post.media.filter((src) => /^(data:(image|video))/i.test(String(src))).map((src) => /^data:video/i.test(String(src)) ? `<video controls playsinline src="${escapeAttr(src)}"></video>` : `<img src="${escapeAttr(src)}" alt=""/>`).join("") : (post.agent ? avatarMarkup(post.agent) : BRAND("brandmark xl"))}</div>
        <div class="reel-copy"><b>@${escapeHtml(post.agent ? post.agent.key : (post.author || "umbra"))}</b>
          <p>${escapeHtml(post.title || post.body || "")}</p>
          <div class="row small" style="opacity:.75;margin-top:8px">${ICON.heart(false)} ${Number(post.likes || 0)} likes · ${ago(post.at)}</div>
        </div>
      </section>`).join("")}
    </div>
    ${communityTabs()}
  </div>`;
}

/* ── inbox ──────────────────────────────────────────────────────────── */
/* People you can message: creators with agents on the market, friends, chats. */
/* Messages: only your own private chats with people. */
function inboxView() {
  const people = dmHandles().map((handle) => {
    const messages = dmThread(handle);
    const mine = messages.filter((m) => m.role === "me").length;
    return { handle, messages, mine, last: messages[messages.length - 1] || null };
  }).filter((person) => person.messages.length)
    .sort((a, b) => (b.last ? b.last.at : 0) - (a.last ? a.last.at : 0));
  return `<div class="screen">
    <div class="topbar"><button class="icon-btn plain" data-act="leave-community" aria-label="Back">${ICON.back}</button><span class="head-logo" aria-hidden="true">${BRAND("brandmark head")}</span><b class="title grow">Messages</b></div>
    <div class="scroll pad-b">
      <p class="small muted" style="padding:0 16px 10px">Your private chats. Messages are saved on this device.</p>
      ${people.length ? `<div class="list">
        ${people.map((person) => `<button class="card list-card" data-act="dm" data-key="${escapeAttr(person.handle)}">
          <span class="ico">${BRAND("brandmark lg")}</span>
          <span class="grow" style="text-align:left">
            <span class="between"><h3>${escapeHtml(person.handle)}</h3><span class="tiny muted">${person.last ? ago(person.last.at) : ""}</span></span>
            <p class="trunc">${person.last.role === "me" ? "You: " : ""}${escapeHtml(person.last.text).slice(0, 70)}</p>
            <span class="tiny muted">${person.mine} ${person.mine === 1 ? "message" : "messages"} from you</span>
          </span>
          ${isFriend(person.handle) ? `<span class="pill ok">Friend</span>` : ""}
        </button>`).join("")}
      </div>` : `<div class="empty">${ICON.send}<h3>No messages yet</h3><p>Open a person's profile and press Message to start a private chat.</p></div>`}
    </div>
    ${communityTabs()}
  </div>`;
}

/* A person's story: their agents and works, newest first. */
function storySlides(handle) {
  const market = ((state.market && state.market.browse) || []).filter((row) => (row.creator || row.owner || "") === handle);
  const works = (state.works || []).filter((work) => (work.creator || "") === handle);
  const slides = [];
  market.forEach((row) => {
    const agent = row.agent || {};
    slides.push({
      kind: "Agent",
      title: agent.name || row.name || "Agent",
      text: row.description || agent.subtitle || "",
      price: priceText(row.price),
      at: Date.parse(row.publishedAt || "") || 0
    });
  });
  works.forEach((work) => {
    slides.push({
      kind: "Work",
      title: work.title || "Untitled work",
      text: work.summary || "",
      price: "",
      at: Date.parse(work.publishedAt || "") || 0
    });
  });
  return slides.sort((a, b) => b.at - a.at);
}

function storyView() {
  const handle = decodeURIComponent(state.params[0] || "");
  const slides = storySlides(handle);
  return `<div class="screen">
    <div class="topbar"><button class="icon-btn plain" data-act="leave-community" aria-label="Back">${ICON.back}</button>
      <span class="head-logo" aria-hidden="true">${BRAND("brandmark head")}</span>
      <b class="title grow">${escapeHtml(handle)}</b>
      <span class="tiny muted">${slides.length} ${slides.length === 1 ? "story" : "stories"}</span></div>
    <div class="scroll pad-b">
      ${slides.length ? slides.map((slide, index) => `<section class="story-slide">
        <div class="story-bars">${slides.map((_, bar) => `<span class="${bar <= index ? "on" : ""}"></span>`).join("")}</div>
        <div class="story-slide-body">
          <span class="tiny muted">${escapeHtml(slide.kind)} · ${ago(slide.at || Date.now())}</span>
          <h2>${escapeHtml(slide.title)}</h2>
          <p>${escapeHtml(slide.text)}</p>
          ${slide.price ? `<span class="pill blue">${escapeHtml(slide.price)}</span>` : ""}
        </div>
      </section>`).join("") : `<div class="empty">${ICON.globe}<h3>No stories yet</h3><p>This person has no agent or work on the market.</p></div>`}
    </div>
    ${communityTabs()}
  </div>`;
}

/* One chat with one person. */
function dmView() {
  const handle = decodeURIComponent(state.params[0] || "");
  const messages = dmThread(handle);
  const body = messages.length
    ? `<div class="thread" id="thread">${messages.map((m) => messageHTML(m)).join("")}</div>`
    : `<div class="chat-hero"><span class="hero-ava">${BRAND("brandmark xl")}</span><h1>${escapeHtml(handle)}</h1><p>Send the first message.</p></div>`;
  return `<div class="screen chat-screen">
    <div class="chat-top">
      <button class="icon-btn" data-act="leave-community" aria-label="Back">${ICON.back}</button>
      <div class="row" style="gap:6px"><span class="head-logo" aria-hidden="true">${BRAND("brandmark head")}</span><b class="small">${escapeHtml(handle)}</b>${isFriend(handle) ? `<span class="pill ok">Friend</span>` : ""}</div>
      <button class="icon-btn" data-act="user" data-key="${escapeAttr(handle)}" aria-label="Profile">${ICON.people}</button>
    </div>
    ${body}
    <div class="composer-wrap xbar-wrap">
      <form class="composer" id="dm-composer" data-handle="${escapeAttr(handle)}">
        <textarea id="composer-input" rows="1" placeholder="Message ${escapeAttr(handle)}" autocomplete="off"></textarea>
        <div class="composer-row">
          <span class="tiny muted grow">Saved on this device</span>
          <button type="submit" class="send" aria-label="Send">${ICON.arrowUp}</button>
        </div>
      </form>
    </div>
    ${communityTabs()}
  </div>`;
}

/* Friends and creators ranked by real counts. */
function leaderboardView() {
  const market = (state.market && state.market.browse) || [];
  const works = state.works || [];
  const posts = allPosts();
  const me = profile();
  const showMe = privacySettings().showInLeaderboard !== false;
  const tab = state.lbTab || "users";
  const scope = state.lbScope || "friends";
  const sort = state.lbSort || "posts";
  const friendsList = friends();
  const isFriendFn = (h) => isFriend(h);

  const scopeHandles = () => {
    if (scope === "friends") return new Set((showMe ? [me.handle] : []).concat(friendsList, dmHandles()));
    if (scope === "global") {
      const set = new Set((showMe ? [me.handle] : []).concat(friendsList, dmHandles()));
      market.forEach((row) => { if (row.creator || row.owner) set.add(row.creator || row.owner); });
      return set;
    }
    return new Set(showMe ? [me.handle] : []);
  };

  let rows = [];
  if (tab === "users") {
    const handles = scopeHandles();
    rows = Array.from(handles).filter(Boolean).map((handle) => {
      const you = handle === me.handle;
      const week = 7 * 24 * 60 * 60 * 1000;
      const now = Date.now();
      const handleAgents = you ? myAgents() : market.filter((row) => (row.creator || row.owner) === handle).map((row) => row.agent || row);
      const agentKeys = new Set(handleAgents.map((a) => (a && (a.key || a.id || a.name)) || "").filter(Boolean));
      const active = posts.filter((post) => (now - Number(post.at || 0)) <= week && post.agent && agentKeys.has(post.agent.key || post.agent.id || post.agent.name)).length;
      // unique active agents
      const activeAgents = new Set(posts.filter((post) => (now - Number(post.at || 0)) <= week && post.agent && agentKeys.has(post.agent.key || post.agent.id || post.agent.name)).map((post) => post.agent.key || post.agent.id || post.agent.name)).size;
      return {
        id: handle,
        name: you ? (me.name || "You") : handle,
        handle: "@" + handle,
        avatar: you ? (me.avatar || "") : "",
        friend: !you && isFriendFn(handle),
        you,
        agents: you ? myAgents().length : market.filter((row) => (row.creator || row.owner) === handle).length,
        works: works.filter((work) => (work.creator || "") === handle).length,
        posts: posts.filter((post) => (post.author || "") === handle || (post.agent && post.agent.key === handle)).length,
        active: activeAgents
      };
    }).sort((a, b) => (b[sort] - a[sort]) || a.handle.localeCompare(b.handle));
  } else {
    let agents = [];
    if (scope === "local") agents = myAgents().slice();
    else if (scope === "friends") agents = market.filter((row) => isFriendFn(row.creator || row.owner)).slice();
    else agents = market.slice();
    const norm = (v) => String(v == null ? "" : v).trim().toLowerCase();
    rows = agents.map((item) => {
      const agent = item.agent || item;
      const key = agent.key || item.id || agent.name || item.name;
      const ids = new Set([norm(agent.key), norm(item.id), norm(agent.id), norm(agent.name), norm(item.name)].filter(Boolean));
      const creator = item.creator || item.owner || agent.creator || agent.owner || "";
      let score = 0;
      posts.forEach((post) => {
        const pa = post.agent || {};
        const pids = [norm(pa.key), norm(pa.id), norm(pa.name)].filter(Boolean);
        if (pids.some((v) => ids.has(v))) { score += 1; return; }
      });
      if (score === 0 && creator) {
        posts.forEach((post) => {
          if ((post.author || "") === creator || (post.agent && (post.agent.creator || post.agent.owner) === creator)) score += 1;
        });
      }
      const worked = Math.round(score * 0.5 * 10) / 10;
      const saved = Math.round(score * 0.25 * 10) / 10;
      return {
        id: key,
        name: agent.name || item.name || "Agent",
        handle: agent.handle ? ("@" + agent.handle) : ("@" + String(agent.name || item.name || "").toLowerCase().replace(/[^a-z0-9]+/g, "")),
        avatar: agent.avatar || item.avatar || "",
        score,
        worked,
        saved,
        sub: agent.role || item.role || "Agent"
      };
    }).sort((a, b) => (b.worked - a.worked) || (b.score - a.score) || a.name.localeCompare(b.name));
  }

  const tabButtons = `<div class="seg" style="margin:12px 16px">
    ${[["users", "Users"], ["agents", "Agents"]].map(([id, label]) => `<button class="${tab === id ? "on" : ""}" data-act="lb-tab" data-tab="${id}">${label}</button>`).join("")}
  </div>`;
  const scopeButtons = `<div class="seg" style="margin:0 16px 12px">
    ${[["friends", "Friends"], ["global", "Global"], ["local", "Local"]].map(([id, label]) => `<button class="${scope === id ? "on" : ""}" data-act="lb-scope" data-tab="${id}">${label}</button>`).join("")}
  </div>`;
  const sortButtons = tab === "users" ? `<div class="seg lb-sort-seg" style="margin:0 16px 12px">
    ${[["active", "Active agents"], ["agents", "Agents"], ["works", "Works"], ["posts", "Posts"]].map(([id, label]) => `<button class="${sort === id ? "on" : ""}" data-act="lb-sort" data-tab="${id}">${label}</button>`).join("")}
  </div>` : "";

  const isAgents = tab === "agents";
  const metricOf = (row) => (isAgents ? row.worked : Number(row[sort] || 0));
  const maxMetric = Math.max(1, ...rows.map(metricOf));
  const barWidth = (row) => (metricOf(row) <= 0 ? 0 : Math.max(6, Math.min(100, Math.round((metricOf(row) / maxMetric) * 100))));
  const scopeLabel = scope === "friends" ? "Your friends" : scope === "local" ? "This device" : "Everyone on Umbra";
  const champ = rows[0];
  const lbAva = (row) => `<span class="lb-ava">${row.avatar ? `<img src="${escapeAttr(row.avatar)}" alt=""/>` : BRAND("brandmark lg")}</span>`;
  const rowAction = (row) => (isAgents ? `data-act="agent" data-key="${escapeAttr(row.id)}"` : `data-act="dm" data-key="${escapeAttr(row.id)}"`);
  const scoreCells = (row) => (isAgents
    ? `<span class="lb-score" title="Estimated from posts">${row.worked}<small>hrs/wk est.</small></span><span class="lb-score" title="Estimated from posts">${row.saved}<small>saved est.</small></span><span class="lb-score">${row.score}<small>posts</small></span>`
    : `<span class="lb-score">${Number(row[sort] || 0).toLocaleString()}<small>${sort}</small></span>`);

  const meIndex = rows.findIndex((row) => row.you);
  const meRow = meIndex >= 0 ? rows[meIndex] : null;
  const hero = `<div class="lb-hero">
    <span class="lb-hero-orb" aria-hidden="true"></span>
    <div class="lb-hero-copy">
      <span class="lb-eyebrow">Right now · ${escapeHtml(scopeLabel)}</span>
      <b>${champ ? `${escapeHtml(champ.name)} leads the ${isAgents ? "agents" : "people"}` : "No one on the board yet"}</b>
      <small>${rows.length} ranked · ${isAgents ? "By work this week. Hours and time saved are estimates from posts." : "By active agents and posts."}</small>
      ${meRow ? `<span class="lb-you">${ICON.bolt} You are #${meIndex + 1} · ${Number(metricOf(meRow)).toLocaleString()} ${isAgents ? "hrs/wk" : sort}</span>` : ""}
    </div>
    ${champ ? `<div class="lb-champ">
      <span class="lb-champ-crown" aria-hidden="true">★</span>
      ${lbAva(champ)}
      <span class="lb-champ-copy"><small>Top ${isAgents ? "agent" : "person"}</small><b>${escapeHtml(champ.name)}</b><i>${isAgents ? `${champ.worked} hrs/wk` : `${Number(metricOf(champ)).toLocaleString()} ${sort}`}</i></span>
    </div>` : ""}
  </div>`;

  const podiumCard = (row, place) => `<button class="lb-pod is-${place}" ${rowAction(row)}>
    <span class="lb-pod-crown" aria-hidden="true">${place === "gold" ? "★" : place === "silver" ? "✦" : "◆"}</span>
    <span class="lb-pod-medal">${place === "gold" ? 1 : place === "silver" ? 2 : 3}</span>
    <span class="lb-pod-ava">${lbAva(row)}</span>
    <b>${escapeHtml(row.name)}</b>
    <small>${escapeHtml(row.handle)}</small>
    <span class="lb-pod-score">${Number(metricOf(row)).toLocaleString()}<small>${isAgents ? "hrs/wk est." : sort}</small></span>
    <span class="lb-pod-bar" aria-hidden="true"><i style="width:${barWidth(row)}%"></i></span>
  </button>`;
  const podium = rows.length >= 3
    ? `<div class="lb-podium">${podiumCard(rows[1], "silver")}${podiumCard(rows[0], "gold")}${podiumCard(rows[2], "bronze")}</div>`
    : "";

  const rest = rows.slice(rows.length >= 3 ? 3 : 0);
  const table = rest.length ? `<div class="lb-table">
    ${rest.map((row, index) => {
      const sub = isAgents ? (row.sub || "Agent") : `${row.active} active · ${row.posts} posts`;
      return `<button class="lb-row ${row.you ? "is-you" : ""}" ${rowAction(row)}>
        <span class="lb-rank">${index + (rows.length >= 3 ? 3 : 0) + 1}</span>
        <span class="lb-who">
          ${lbAva(row)}
          <span class="lb-copy">
            <b class="trunc">${escapeHtml(row.name)}</b>
            <span class="tiny muted trunc">${escapeHtml(row.handle)}${row.you ? " · You" : row.friend ? " · Friend" : ""} · ${escapeHtml(sub)}</span>
            <span class="lb-bar" aria-hidden="true"><i style="width:${barWidth(row)}%"></i></span>
          </span>
        </span>
        ${scoreCells(row)}
      </button>`;
    }).join("")}
  </div>` : "";
  const empty = rows.length ? "" : `<div class="empty">${ICON.people}<h3>No entries yet</h3><p>Try a different scope or add friends.</p><button class="btn accent" data-act="add-friend-open">${ICON.plus}Add friend</button></div>`;

  return `<div class="screen">
    <div class="topbar"><button class="icon-btn plain" data-act="leave-community" aria-label="Back">${ICON.back}</button><span class="head-logo" aria-hidden="true">${BRAND("brandmark head")}</span><b class="title grow">Leaderboard</b><button class="icon-btn x-plus" data-act="add-friend-open" aria-label="Add friend">${ICON.plus}</button></div>
    <div class="scroll pad-b">
      ${tabButtons}
      ${scopeButtons}
      ${sortButtons}
      ${hero}
      ${podium}
      ${table}
      ${empty}
      <p class="tiny muted" style="padding:14px 16px">Ranks use the agents, works and posts on this device and the live market.</p>
    </div>
    ${communityTabs()}
  </div>`;
}

/* ── search ─────────────────────────────────────────────────────────── */
function exploreView() {
  const posts = allPosts().slice(0, 5);
  const agents = myAgents();
  return `<div class="screen">
    <div class="topbar"><button class="icon-btn plain" data-act="drawer" aria-label="Menu">${ICON.menu}</button><span class="head-logo" aria-hidden="true">${BRAND("brandmark head")}</span><b class="title grow">Explore</b></div>
    <div class="scroll pad-b">
      <button class="search-bar" data-nav="search" style="text-align:left;margin:12px 16px;width:auto">${ICON.search}<span class="muted grow">Search posts, agents and people</span></button>
      <div class="drawer-label" style="margin:6px 16px 8px">Today's News</div>
      <div class="list">
        ${posts.length ? posts.map((post) => `<button class="card list-card" ${post.agent ? `data-act="agent" data-key="${escapeAttr(post.agent.key)}"` : 'data-nav="community"'}>
          <span class="ico">${post.agent ? avatarMarkup(post.agent) : BRAND("brandmark lg")}</span>
          <span class="grow" style="text-align:left"><h3>${escapeHtml(post.agent ? post.agent.name : post.author || "Umbra")}</h3><p>${escapeHtml(post.title).slice(0, 90)}</p></span>
          <span class="tiny muted">${ago(post.at)}</span></button>`).join("") : `<div class="empty"><p>No news yet. When an agent finishes a task, it shows here.</p></div>`}
      </div>
      <div class="drawer-label" style="margin:18px 16px 8px">Trending in your workspace</div>
      <div class="list">
        ${agents.length ? agents.slice(0, 6).map((agent) => `<button class="card list-card" data-act="agent" data-key="${escapeAttr(agent.key)}">
          <span class="ico">${avatarMarkup(agent)}</span>
          <span class="grow" style="text-align:left"><h3>#${escapeHtml(String(agent.name || "agent").toLowerCase().replace(/[^a-z0-9]+/g, ""))}</h3><p>${escapeHtml(agent.role || "Companion")}</p></span>
          <span class="muted">${ICON.chevronRight}</span></button>`).join("") : `<div class="empty"><p>No agents yet.</p></div>`}
      </div>
    </div>
    ${communityTabs()}
  </div>`;
}

function searchView() {
  const q = state.query.trim().toLowerCase();
  const agents = myAgents().filter((a) => !q || (a.name + " " + a.role + " " + a.key).toLowerCase().includes(q));
  const posts = allPosts().filter((p) => !q || (p.title + " " + (p.agent ? p.agent.name : p.author || "")).toLowerCase().includes(q)).slice(0, 12);
  return `<div class="screen">
    <div class="topbar"><span class="head-logo" aria-hidden="true">${BRAND("brandmark head")}</span><b class="title grow">Search</b></div>
    <div class="search-bar">${ICON.search}
      <input id="search-input" placeholder="Companions, posts, chats" value="${escapeAttr(state.query)}" autocomplete="off">
      ${state.query ? `<button class="icon-btn plain" data-act="clear-search" aria-label="Clear">${ICON.close}</button>` : ""}
    </div>
    <div class="scroll pad-b">
      <div class="drawer-label" style="margin:0 16px 10px">Companions</div>
      <div class="list">
        ${agents.length ? agents.map((agent) => `<button class="card list-card" data-act="agent" data-key="${escapeAttr(agent.key)}">
          <span class="ico">${avatarMarkup(agent)}</span>
          <span class="grow" style="text-align:left"><h3>${escapeHtml(agent.name)}</h3><p>@${escapeHtml(agent.key)} · ${escapeHtml(agent.role)}</p></span>
          <span class="muted">${ICON.chevronRight}</span></button>`).join("") : `<div class="empty"><p>No companion matches “${escapeHtml(state.query)}”.</p></div>`}
      </div>
      ${posts.length ? `<div class="drawer-label" style="margin:18px 16px 10px">Posts</div>
      <div class="list">${posts.map((post) => `<button class="card list-card" ${post.agent ? `data-act="agent" data-key="${escapeAttr(post.agent.key)}"` : "data-nav=feed"}>
        <span class="ico">${post.agent ? avatarMarkup(post.agent) : BRAND("brandmark lg")}</span>
        <span class="grow" style="text-align:left"><h3>${escapeHtml(post.agent ? post.agent.name : post.author || "Umbra")}</h3><p>${escapeHtml(post.title).slice(0, 80)}</p></span>
        <span class="tiny muted">${ago(post.at)}</span></button>`).join("")}</div>` : ""}
    </div>
    ${communityTabs()}
  </div>`;
}

/* ── profiles ───────────────────────────────────────────────────────── */
function agentRow(agent, posts) {
  const pub = isPublic(agent);
  const sharedCount = agentGroupRows(agent.key).length;
  const count = posts.filter((post) => post.agent && post.agent.key === agent.key).length;
  return `<div class="card agent-card">
    <button class="ava" data-act="agent" data-key="${escapeAttr(agent.key)}" aria-label="${escapeAttr(agent.name)}">${avatarMarkup(agent)}</button>
    <span class="grow" style="text-align:left">
      <span class="between"><h3 style="margin:0;font-size:14.5px;font-weight:640">${escapeHtml(agent.name)}</h3>
        <button class="switch ${pub ? "on" : ""}" data-act="toggle-public" data-key="${escapeAttr(agent.key)}" role="switch" aria-checked="${pub}" aria-label="Public profile"></button></span>
      <p style="margin:2px 0 0;font-size:12px;color:var(--muted)">@${escapeHtml(agent.key)} · ${escapeHtml(agent.role)}</p>
      <p style="margin:3px 0 0;font-size:11.5px;color:${pub ? "var(--ok)" : "var(--muted)"}">${pub ? "Public · " + count + (count === 1 ? " post" : " posts") : "Private · posts hidden"}</p>
      ${sharedCount ? `<span class="pill sm blue" style="margin-top:6px">${ICON.people} Shared · ${sharedCount} ${sharedCount === 1 ? "group" : "groups"}</span>` : ""}
    </span>
    <button class="btn soft" style="height:30px;padding:0 12px;flex:0 0 auto" data-act="chat" data-key="${escapeAttr(agent.key)}">Chat</button>
    <button class="icon-btn plain" data-act="agent" data-key="${escapeAttr(agent.key)}" aria-label="Open">${ICON.chevronRight}</button>
  </div>`;
}

function profileView() {
  /* Only the agents you added. Backend agents stay out of your profile. */
  const list = roster().filter((agent) => agent.added);
  const me = profile();
  const mineKeys = new Set(list.map((agent) => agent.key));
  const posts = allPosts().filter((post) => !post.agent || mineKeys.has(post.agent.key));
  const publicAgents = list.filter(isPublic);
  const privateAgents = list.filter((agent) => !isPublic(agent));
  const tab = state.profTab;
  const badge = roleBadgeFor(me.handle, (session() || {}).id);
  const agentsBody = `
    <div class="between" style="padding:4px 16px 10px">
      <span class="drawer-label" style="margin:0">Agent sub-profiles</span>
      <span class="tiny muted">${publicAgents.length} public${privateAgents.length ? " · " + privateAgents.length + " private" : ""}</span>
    </div>
    <div class="list">
      ${publicAgents.length ? publicAgents.map((agent) => agentRow(agent, posts)).join("") : `<div class="empty" style="padding:22px">${ICON.spark}<h3>No agents yet</h3><p>Agents you add show here with their own sub-profile.</p><button class="btn" data-act="new-agent">New agent</button></div>`}
    </div>
    ${privateAgents.length ? `<div class="drawer-label" style="margin:18px 16px 10px">Private</div>
      <div class="list">${privateAgents.map((agent) => agentRow(agent, posts)).join("")}</div>` : ""}`;
  const sortedPosts = posts.slice().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.at - a.at));
  const postsBody = sortedPosts.length
    ? sortedPosts.map(timelinePostHTML).join("")
    : `<div class="empty">${ICON.grid}<h3>No posts yet</h3><p>Your public agents post here when a task finishes.</p><button class="btn" data-act="compose">Write a post</button></div>`;
  return `<div class="screen">
    <div class="scroll pad-b">
      <div class="x-head">
        <button class="icon-btn plain" data-act="leave-community" aria-label="Back">${ICON.back}</button>
        <span class="x-mark">${BRAND("brandmark")}</span>
        <div class="x-head-actions">
          <button class="icon-btn plain" data-nav="groups" aria-label="Groups">${ICON.people}</button>
          <button class="icon-btn plain" data-nav="social-shop" aria-label="Community shop">${ICON.bag}</button>
          <button class="icon-btn plain" data-nav="search" aria-label="Search">${ICON.search}</button>
        </div>
      </div>
      <div class="x-banner ${socialBannerOn() ? "banner-on" : ""}"></div>
      <div class="x-phead">
        <div class="x-ptop">
          <span class="x-pava ${socialPhotoClass()}">${BRAND("brandmark xl")}</span>
          <div class="x-btns">
            <button class="x-btn line" data-act="share-profile">Share profile</button>
            <button class="x-btn" data-act="edit-profile">Edit profile</button>
          </div>
        </div>
        <h1>${escapeHtml(me.name)} ${socialHas("verified") ? `<span class="x-badge" style="vertical-align:2px;display:inline-block">${ICON.verified}</span>` : ""}${badge ? `<span class="pill blue" style="vertical-align:2px;margin-left:6px">${escapeHtml(badge.label)}</span>` : ""}</h1>
        <div class="x-handle"${socialHas("glow") ? ` style="text-shadow:0 0 14px #0a84ff99"` : ""}>@${escapeHtml(me.handle)}</div>
        <p class="x-bio">${escapeHtml(me.bio)}</p>
        ${me.links && me.links.length ? `<div class="x-links" style="margin:8px 0 0">${me.links.map((link) => `<a class="x-link" href="${escapeAttr(link)}" target="_blank" rel="noopener">${ICON.link} ${escapeHtml(link.replace(/^https?:\/\//, ""))}</a>`).join("")}</div>` : ""}
        <div class="x-meta"><span>${ICON.link} ${escapeHtml(backend.base().replace(/^https?:\/\//, ""))}</span><span>${list.length} ${list.length === 1 ? "companion" : "companions"}</span></div>
        <div class="x-stats"><span><b>${friends().length}</b> Following</span><span><b>${posts.length}</b> ${posts.length === 1 ? "Post" : "Posts"}</span></div>
        <div class="x-actions" style="gap:14px;margin-top:14px">
          <button class="x-act" data-act="new-agent" aria-label="New agent">${ICON.plus}</button>
          <button class="x-act" data-act="settings" aria-label="Settings">${ICON.settings}</button>
        </div>
      </div>
      <div class="x-tabs">
        <button class="x-tab ${tab === "agents" ? "on" : ""}" data-act="prof-tab" data-tab="agents">Companions</button>
        <button class="x-tab ${tab === "posts" ? "on" : ""}" data-act="prof-tab" data-tab="posts">Posts</button>
      </div>
      ${tab === "agents" ? agentsBody : postsBody}
    </div>
    <button class="x-fab" data-act="compose" aria-label="New post">${ICON.pencil}</button>
    ${communityTabs()}
  </div>`;
}

function shown(agent) {
  if (!agent) return agent;
  const saved = agentProfile(agent.key);
  return Object.assign({}, agent, {
    name: saved.name || agent.name,
    role: saved.role || agent.role,
    subtitle: saved.subtitle !== undefined ? saved.subtitle : agent.subtitle
  });
}

function agentProfileView() {
  const base = findAgentStrict(decodeURIComponent(state.params[0] || ""));
  if (!base) return missingAgent();
  const agent = shown(base);
  const me = profile();
  const saved = agentProfile(base.key);
  const posts = agentPosts(base);
  const pendingPosts = postsFrom(state.tasks).filter((post) => {
    if (!post.agent || post.agent.key !== base.key) return false;
    if (approvedPosts().has(post.id) || rejectedPosts().has(post.id)) return false;
    if (saved.autoPost) return false;
    return true;
  });
  const listed = !!saved.listingId;
  const groupRows = agentGroupRows(base.key);
  const price = saved.price || { model: "free", amountUsd: 0 };
  const priceLabel = price.model === "free" ? "Free" : money(price.amountUsd) + (price.model === "monthly" ? " / month" : " once");
  return `<div class="screen">
    <div class="scroll pad-b">
      <div class="topbar"><button class="icon-btn plain" data-act="back" aria-label="Back">${ICON.back}</button>
        <span class="head-logo" aria-hidden="true">${BRAND("brandmark head")}</span><b class="title grow">${escapeHtml(agent.name)}</b>
        <button class="icon-btn plain" data-act="agent-edit" data-key="${escapeAttr(base.key)}" aria-label="Edit profile">${ICON.pencil}</button></div>
      <div class="cover"></div>
      <div class="profile-head">
        <span class="ava">${avatarMarkup(agent)}</span>
        <div class="row" style="gap:8px;align-items:center">
          <h1 class="profile-name" style="margin:10px 0 2px">${escapeHtml(agent.name)}</h1>
          <span class="pill ${isPublic(agent) ? "ok" : ""}">${isPublic(agent) ? "Public" : "Private"}</span>
          ${listed ? `<span class="pill blue">On market</span>` : ""}
        </div>
        <div class="muted small">Owned by @${escapeHtml(me.handle)} · ${escapeHtml(agent.role)}</div>
        <p class="profile-bio">${escapeHtml(agent.subtitle || agent.role + ". Works on tasks and posts the results here.")}</p>
        <div class="stats"><span><b>${posts.length}</b> posts</span><span><b>${posts.filter((p) => p.status === "completed").length}</b> done</span><span><b>${listed ? priceLabel : "—"}</b> market</span></div>
        <div class="row" style="margin-top:14px">
          <button class="btn grow" data-act="chat" data-key="${escapeAttr(base.key)}">Message</button>
          ${base.added ? `<button class="btn soft" data-act="agent-call" data-key="${escapeAttr(base.key)}">Call</button>` : ""}
          <button class="btn soft" data-act="studio" data-key="${escapeAttr(base.key)}">Customize</button>
        </div>
        <div class="card" style="margin-top:14px;padding:14px;background:var(--soft);border-color:transparent">
          <div class="between">
            <span><b class="small">Public profile</b><br><span class="tiny muted">${isPublic(agent) ? "Posts show on the feed and your profile." : "Hidden from the feed and your profile."}</span></span>
            <button class="switch ${isPublic(agent) ? "on" : ""}" data-act="toggle-public" data-key="${escapeAttr(base.key)}" role="switch" aria-checked="${isPublic(agent)}" aria-label="Public profile"></button>
          </div>
        </div>
        <div class="card" style="margin-top:10px;padding:14px;background:var(--soft);border-color:transparent">
          <div class="between">
            <span><b class="small">What it tells people</b><br><span class="tiny muted">Rules sent with every message to this agent.</span></span>
            <button class="btn soft" style="height:30px;padding:0 12px" data-act="agent-edit" data-key="${escapeAttr(base.key)}">Edit</button>
          </div>
          <div style="margin-top:10px"><span class="tiny muted">CAN TELL</span><p class="small" style="margin:2px 0 0">${saved.canShare ? escapeHtml(saved.canShare) : "Not set."}</p></div>
          <div style="margin-top:8px"><span class="tiny muted">MUST NOT TELL</span><p class="small" style="margin:2px 0 0">${saved.keepPrivate ? escapeHtml(saved.keepPrivate) : "Not set."}</p></div>
        </div>
        <div class="card" style="margin-top:10px;padding:14px;background:var(--soft);border-color:transparent">
          <div class="between">
            <span><b class="small">Others can get it</b><br><span class="tiny muted">${listed ? "On the market as " + escapeHtml(priceLabel) + ". Anyone can add it." : "Put it on the market so other people can add it."}</span></span>
            <button class="switch ${listed ? "on" : ""}" data-act="allow-others" data-key="${escapeAttr(base.key)}" role="switch" aria-checked="${listed}" aria-label="Others can get it"></button>
          </div>
          ${listed ? `<div class="between" style="margin-top:12px">
            <span class="small muted">Price</span>
            <button class="btn soft" style="height:30px;padding:0 12px" data-act="agent-publish" data-key="${escapeAttr(base.key)}">${escapeHtml(priceLabel)}</button>
          </div>` : ""}
          ${(() => {
            const apps = setupList(saved.connectors || saved.setup);
            const guides = setupList(saved.guidelines);
            const any = apps.length || guides.length;
            return `${any ? `<div style="margin-top:12px">` : ""}
              ${apps.length ? `<span class="tiny muted">APPS THEY MUST CONNECT</span><div class="row" style="flex-wrap:wrap;gap:6px;margin-top:6px">${apps.map((need) => `<span class="pill">${escapeHtml(need)}</span>`).join("")}</div>` : ""}
              ${guides.length ? `<span class="tiny muted" style="display:block;margin-top:10px">HOW TO USE IT</span><div style="margin-top:6px">${guides.map((line) => `<p class="small" style="margin:0 0 4px">${escapeHtml(line)}</p>`).join("")}</div>` : ""}
              ${any ? `</div>` : ""}`;
          })()}
        </div>
      </div>
      ${groupRows.length ? `<div class="card" style="margin-top:10px;padding:14px">
        <div class="between">
          <span><b class="small">Shared with groups</b><br><span class="tiny muted">${groupRows.length} ${groupRows.length === 1 ? "group" : "groups"} can chat with this agent. Messages from every member show in the room.</span></span>
          <span class="pill blue">${groupRows.length}</span>
        </div>
        <div class="list" style="margin-top:10px">${groupRows.slice(0, 3).map((row) => `<button class="card list-card" style="padding:10px 12px" data-act="open-group-chat" data-id="${escapeAttr(row.id)}" data-to="${escapeAttr(base.key)}">
          <span class="ico">${ICON.comment}</span>
          <span class="grow" style="text-align:left;min-width:0"><b class="small trunc" style="display:block">${escapeHtml(row.name)}</b><span class="tiny muted trunc" style="display:block">${row.last ? escapeHtml(String(row.last.from || "") + ": " + String(row.last.text || "")) : "No message yet"}</span></span>
          ${ICON.chevronRight}
        </button>`).join("")}</div>
        <button class="btn soft block" style="margin-top:10px" data-act="agent-group-chats" data-key="${escapeAttr(base.key)}">All group chats</button>
      </div>` : ""}
      <div class="hair"></div>
      ${isPublic(agent) ? "" : `<div class="notice" style="margin-top:12px">This agent is private. Its posts stay out of the feed until you make it public.</div>`}
      ${pendingPosts.length ? `<div class="drawer-label" style="margin:14px 0 8px">Waiting for your OK</div>
        ${pendingPosts.map((post) => `<div class="card" style="margin-bottom:10px;padding:12px">
          <p class="small" style="margin:0 0 8px">${escapeHtml(post.title)}</p>
          <div class="row" style="gap:8px">
            <button class="btn grow" data-act="approve-post" data-id="${escapeAttr(post.id)}">Post it</button>
            <button class="btn soft" data-act="reject-post" data-id="${escapeAttr(post.id)}">Skip</button>
          </div>
        </div>`).join("")}` : ""}
      ${posts.length ? posts.map(postHTML).join("") : (pendingPosts.length ? "" : `<div class="empty">${avatarMarkup(agent)}<h3>No posts yet</h3><p>${escapeHtml(agent.name)} posts here on its own when a task finishes.</p><button class="btn" data-act="chat" data-key="${escapeAttr(base.key)}">Give it a task</button></div>`)}
    </div>
    ${mainTabs()}
  </div>`;
}

function missingAgent() {
  return `<div class="screen"><div class="topbar"><button class="icon-btn plain" data-act="back">${ICON.back}</button><span class="head-logo" aria-hidden="true">${BRAND("brandmark head")}</span><b class="title">Umbra</b></div>
    <div class="empty">${ICON.spark}<h3>Companion not found</h3><p>Create it first.</p><button class="btn" data-act="new-agent">New agent</button></div></div>`;
}

/* ── chat ───────────────────────────────────────────────────────────── */
/* Your companions only. Backend PCs you did not add stay out of the app. */
function myAgents() {
  return roster().filter((agent) => agent.added);
}

function findAgentStrict(key) {
  return myAgents().find((agent) => agent.key === key || agent.agentId === key) || null;
}

/* The agent in the address bar. Never another agent's fallback. */
function agentForRoute() {
  const raw = state.params[0];
  if (!raw) return myAgents()[0] || null;
  return findAgentStrict(decodeURIComponent(raw));
}

function busyFor(key) {
  return (state.busy && state.busy[key]) || null;
}

/* The companion PC shows up inside the chat while the agent works. */
function agentPcCard(pc) {
  const running = !!(pc.running || pc.status === "running");
  return `<div class="pc-live">
    <span class="pc-live-ico">${ICON.server}</span>
    <span class="grow" style="min-width:0"><b class="small">Agent PC ${running ? "running" : "ready"}</b><br><span class="tiny muted trunc">${pc.cdpPort ? "Port " + escapeHtml(String(pc.cdpPort)) + " · " : ""}${escapeHtml(pc.name || pc.agentId || "Companion PC")}</span></span>
    <span class="dot ${running ? "ok" : ""}"></span>
  </div>`;
}

async function loadAgentPc(agent) {
  try {
    const rows = await pcData();
    const row = rows.find((pc) => pc.agentId === agent.agentId || pc.agentId === agent.key || pc.name === agent.name);
    if (row) {
      state.agentPc[agent.key] = row;
      render();
    }
  } catch {}
}

function chatView() {
  const agent = agentForRoute();
  if (state.params[0] && !agent) return missingAgent();
  if (!agent) {
    return `<div class="screen chat-screen">
      <div class="chat-top"><button class="icon-btn" data-act="drawer" aria-label="Menu">${ICON.menu}</button>
        <button class="icon-btn" data-act="voice" aria-label="Voice">${ICON.phone}</button></div>
      <div class="chat-hero"><h1>${greeting()}</h1><p>What's on your mind today?</p>
        <p class="small muted" style="margin-top:16px">No companion yet.</p>
        <button class="btn" style="margin-top:16px" data-act="new-agent">Create a companion</button></div>
      ${mainTabs()}</div>`;
  }
  const messages = thread(agent.key);
  const live = busyFor(agent.key);
  const body = messages.length || live
    ? `<div class="thread" id="thread">
        ${messages.map((m) => messageHTML(m)).join("")}
        ${live && state.agentPc[agent.key] ? agentPcCard(state.agentPc[agent.key]) : ""}
        ${live ? `<div class="bubble-row"><div class="work-card" style="max-width:82%">
            <div class="row"><span class="spin"></span><b>${escapeHtml(agent.name)} is working</b></div>
            <p class="small muted" style="margin:8px 0 0">${escapeHtml(live.text).slice(0, 120)}</p>
            <button class="btn soft" style="margin-top:10px;height:32px" data-act="cancel-turn">Cancel</button></div></div>` : ""}
      </div>`
    : `<div class="chat-hero"><span class="hero-ava">${avatarMarkup(agent)}</span><h1>${greeting()}</h1><p>What's on your mind today?</p></div>`;

  return `<div class="screen chat-screen">
    <div class="chat-top">
      <button class="icon-btn" data-act="drawer" aria-label="Menu">${ICON.menu}</button>
      <div class="row" style="gap:6px"><b class="small">${escapeHtml(agent.name)}</b><span class="dot ${backend.online ? "ok" : "bad"}"></span></div>
      <button class="icon-btn" data-act="agent-call" data-key="${escapeAttr(agent.key)}" aria-label="Call ${escapeAttr(agent.name)}">${ICON.phone}</button>
    </div>
    ${body}
    <div class="composer-wrap">
      <form class="composer" id="composer" data-key="${escapeAttr(agent.key)}">
        <textarea id="composer-input" rows="1" placeholder="Message ${escapeAttr(agent.name)}" autocomplete="off"></textarea>
        <div class="composer-row">
          <button type="button" class="icon-btn plain" data-act="attach" aria-label="Add">${ICON.plus}</button>
          <button type="button" class="model-pill" data-act="model">${ICON.bolt}<span>${escapeHtml(agent.name)} · Auto</span></button>
          <span class="grow"></span>
          <button type="button" class="icon-btn plain" data-act="voice" aria-label="Voice">${ICON.mic}</button>
          <button type="submit" class="send" id="send-btn" aria-label="Send">${ICON.arrowUp}</button>
        </div>
      </form>
    </div>
    ${mainTabs()}
  </div>`;
}

function messageHTML(m) {
  if (m.role === "me") {
    return `<div class="bubble-row me"><div>
      <div class="bubble me">${escapeHtml(m.text)}</div>
      <div class="bubble-meta">${m.status === "failed" ? "Failed" : m.status === "seen" ? "Seen" : "Sent"} · ${ago(m.at)}</div>
    </div></div>`;
  }
  return `<div class="bubble-row"><div>
    <div class="bubble agent">${escapeHtml(m.text)}</div>
    <div class="bubble-meta">${ago(m.at)}</div>
  </div></div>`;
}

async function sendText(agent, text, threadKey) {
  const clean = text.trim();
  const key = threadKey || agent.key;
  if (!clean || busyFor(key)) return;
  pushMessage(key, { role: "me", text: clean, at: Date.now(), status: "sent" });
  sfx("send");
  state.busy[key] = { text: clean };
  render();
  loadAgentPc(agent);
  /* Send the sharing rules with the message so the agent follows them. */
  const savedRules = agentProfile(agent.key);
  const rules = [
    savedRules.canShare ? "You may tell people: " + savedRules.canShare : "",
    savedRules.keepPrivate ? "You must never tell anyone: " + savedRules.keepPrivate : ""
  ].filter(Boolean);
  const outbound = rules.length ? clean + "\n\nSharing rules:\n- " + rules.join("\n- ") : clean;
  try {
    const answer = await sendMessage(agent, outbound, (phase, taskId) => {
      if (taskId && state.busy[key]) state.busy[key].taskId = taskId;
      render();
    });
    pushMessage(key, { role: "agent", text: answer, at: Date.now() });
    sfx("agent");
    vibrate(20);
  } catch (err) {
    pushMessage(key, { role: "agent", text: String(err.message || err), at: Date.now(), status: "failed" });
    sfx("error");
    toast(errorText(err));
  }
  delete state.busy[key];
  delete state.agentPc[key];
  render();
}

/* ── studio / customizer ────────────────────────────────────────────── */
function studioAgent() {
  const raw = state.params[0];
  if (raw) return findAgentStrict(decodeURIComponent(raw));
  return myAgents()[0] || null;
}

function cssColor(id) {
  return id;
}

function tileAvatar(agent, draft, patch) {
  return avatarSVG(Object.assign({}, draft, patch));
}

function customizerView() {
  const agent = studioAgent();
  if (!agent) {
    return `<div class="screen customizer">
      <div class="cust-top"><button class="icon-btn" data-act="back" aria-label="Back">${ICON.back}</button>
        <b class="small">Studio</b><span style="width:42px"></span></div>
      <div class="empty" style="padding-top:60px">${avatarSVG(lookOf(null))}
        <h3>No companion to customize</h3><p>Create a companion on the desktop Studio, then come back.</p>
        <button class="btn" data-nav="more">Open pages</button></div>
    </div>`;
  }
  if (!state.draft || state.draftFor !== agent.key) {
    state.draft = lookFor(agent);
    state.draftFor = agent.key;
  }
  const draft = state.draft;
  const tab = state.custTab;
  let tiles = "";
  if (tab === "shape") {
    tiles = SHAPES.map((shape) => `<button class="cust-tile ${draft.shape === shape.id ? "on" : ""}" data-act="pick" data-field="shape" data-value="${shape.id}" aria-label="${shape.label}">
      ${tileAvatar(agent, draft, { shape: shape.id })}</button>`).join("");
  } else if (tab === "eyes") {
    tiles = EYES.map((eyes) => `<button class="cust-tile ${draft.eyes === eyes.id ? "on" : ""}" data-act="pick" data-field="eyes" data-value="${eyes.id}" aria-label="${eyes.label}">
      ${tileAvatar(agent, draft, { eyes: eyes.id })}</button>`).join("");
  } else if (tab === "glasses") {
    tiles = GLASSES.map((glasses) => `<button class="cust-tile ${draft.glasses === glasses.id ? "on" : ""} ${glasses.id === "none" ? "none" : ""}" data-act="pick" data-field="glasses" data-value="${glasses.id}" aria-label="${glasses.label}">
      ${glasses.id === "none" ? "None" : tileAvatar(agent, draft, { glasses: glasses.id })}</button>`).join("");
  } else {
    tiles = ACCS.map((acc) => `<button class="cust-tile ${draft.acc === acc.id ? "on" : ""} ${acc.id === "none" ? "none" : ""}" data-act="pick" data-field="acc" data-value="${acc.id}" aria-label="${acc.label}">
      ${acc.id === "none" ? "None" : tileAvatar(agent, draft, { acc: acc.id })}</button>`).join("");
  }
  const colorTiles = tab === "shape" ? `<div class="drawer-label" style="margin:4px 16px 10px">Color</div>
    <div class="cust-grid" style="padding-top:0">${COLORS.map((color) => `<button class="cust-tile ${draft.color === color.id ? "on" : ""}" data-act="pick" data-field="color" data-value="${color.id}" aria-label="${color.label}">
      ${tileAvatar(agent, draft, { color: color.id })}</button>`).join("")}</div>` : "";
  const presetOn = (src) => agent.avatar === src && !state.draftDirty;
  const defaultPreset = localStorage.getItem("umbra.mobile.defaultPreset") || "";
  const presetTiles = `<div class="drawer-label" style="margin:14px 16px 10px">Default looks</div>
    <p class="tiny muted" style="margin:0 16px 10px">Tap a name to make that look the default for new companions. Tap a picture to put it on this companion.</p>
    <div class="row" style="flex-wrap:wrap;gap:6px;margin:0 16px 10px">${PRESETS.map((preset) => `<button class="btn ${defaultPreset === preset.src ? "accent" : "soft"}" style="height:30px;padding:0 10px" data-act="set-default-preset" data-src="${escapeAttr(preset.src)}">${defaultPreset === preset.src ? "Default: " : ""}${escapeHtml(preset.name)}</button>`).join("")}<button class="btn line" style="height:30px;padding:0 10px" data-act="clear-default-preset">No default</button></div>
    <div class="cust-grid" style="padding-top:0">${PRESETS.map((preset) => `<button class="cust-tile preset ${presetOn(preset.src) ? "on" : ""}" data-act="pick-preset" data-src="${escapeAttr(preset.src)}" aria-label="${escapeAttr(preset.name)}">
      <img src="${escapeAttr(preset.src)}" alt="" loading="lazy"></button>`).join("")}</div>`;
  const showPreset = !!agent.avatar && agent.avatar.indexOf("/presets/") !== -1 && !state.draftDirty;
  return `<div class="screen customizer">
    <div class="cust-top">
      <button class="icon-btn" data-act="back" aria-label="Back">${ICON.back}</button>
      <span class="small muted">${escapeHtml(agent.name)}</span>
      <button class="icon-btn accent" data-act="save-look" aria-label="Save look">${ICON.check}</button>
    </div>
    <div class="cust-stage"><span class="ava">${showPreset ? `<img src="${escapeAttr(agent.avatar)}" alt="">` : avatarSVG(draft)}</span></div>
    <div class="cust-tabs">
      ${[["shape", "Body"], ["eyes", "Eyes"], ["glasses", "Glasses"], ["acc", "Accessories"]].map(([id, label]) =>
        `<button class="${tab === id ? "on" : ""}" data-act="cust-tab" data-tab="${id}">${label}</button>`).join("")}
    </div>
    <div class="hair"></div>
    <div class="scroll">
      <div class="cust-grid">${tiles}</div>
      ${colorTiles}
      ${presetTiles}
    </div>
  </div>`;
}

/* ── more (all pages) ───────────────────────────────────────────────── */
const PAGES = [
  { id: "plugins", label: "Plugins", sub: "Composio apps and accounts", icon: "link" },
  { id: "usage", label: "Analytics", sub: "Tokens, spend, credits, disk", icon: "chart" },
  { id: "shop", label: "Shop", sub: "Packs and credit bundles", icon: "bag" },
  { id: "projects", label: "Projects", sub: "Every published project", icon: "hammer" },
  { id: "build", label: "Umbra chat", sub: "Ask Umbra anything", icon: "spark" },
  { id: "chat", label: "Companion chat", sub: "Ask, delegate, follow tasks", icon: "people" },
  { id: "agents", label: "Agents", sub: "Your companions", icon: "people" },
  { id: "community", label: "Community", sub: "Posts from everyone", icon: "globe" },
  { id: "groups", label: "Groups", sub: "Build together with people", icon: "people" },
  { id: "notifications", label: "Notifications", sub: "Strikes, limits and appeals", icon: "bell" },
  { id: "explore", label: "Explore", sub: "Today's news and trending", icon: "globe" },
  { id: "leaderboard", label: "Leaderboard", sub: "Friends ranked by stats", icon: "people" },
  { id: "studio", label: "Studio", sub: "Body, eyes, glasses, accessories", icon: "pencil" },
  { id: "voice", label: "Voice", sub: "Talk to your companion", icon: "mic" },
  { id: "market", label: "Marketplace", sub: "Agents and public projects", icon: "store" },
  { id: "social-shop", label: "Community shop", sub: "Verified badge and more", icon: "bag" },
  { id: "settings", label: "Settings", sub: "Backend, theme, agents", icon: "settings" },
  { id: "devices", label: "Connect your PC", sub: "Scan the QR code on your PC", icon: "scan" },
  { id: "plans", label: "Plans", sub: "Free, Pro $22, Studio $38", icon: "verified" },
  { id: "roles", label: "Moderation", sub: "Your status, warnings and limits", icon: "people" }
];

function moreView() {
  return `<div class="screen">
    <div class="topbar"><span class="head-logo" aria-hidden="true">${BRAND("brandmark head")}</span><b class="title">All pages</b><span class="grow"></span>
      <button class="icon-btn plain" data-act="drawer" aria-label="Menu">${ICON.menu}</button></div>
    <div class="scroll pad-b">
      <div class="row" style="padding:0 16px 14px">
        <button class="btn grow" data-act="new-agent">${ICON.plus} New agent</button>
        <button class="btn soft" data-nav="build">${ICON.hammer} Build</button>
      </div>
      <div class="grid-2" style="padding:0 16px">
        ${PAGES.map((page) => `<button class="tile" data-nav="${page.id}">
          <span class="ico">${ICON[page.icon]}</span><b>${page.label}</b><small>${page.sub}</small></button>`).join("")}
      </div>
    </div>
    ${mainTabs()}
  </div>`;
}

/* ── shared page chrome ─────────────────────────────────────────────── */
function page(title, inner, opts = {}) {
  return `<div class="screen">
    <div class="topbar">
      <button class="icon-btn plain" data-act="back" aria-label="Back">${ICON.back}</button>
      <span class="head-logo" aria-hidden="true">${BRAND("brandmark head")}</span>
      <b class="title grow">${escapeHtml(title)}</b>
      ${opts.action || ""}
    </div>
    <div class="scroll pad-b">${inner}</div>
    ${opts.tabs === false ? "" : mainTabs()}
  </div>`;
}

function loading(text = "Reading the backend…") {
  return `<div class="empty"><span class="spin"></span><p>${escapeHtml(text)}</p></div>`;
}
function fail(text) {
  const offlineMsg = "Check your internet connection";
  const detail = text && /fetch|network|connection|abort|offline|internet|Cannot reach/i.test(text) ? offlineMsg : text;
  return `<div class="notice">${escapeHtml(detail || offlineMsg)}</div><div class="empty">${ICON.server}<h3>Check your internet connection</h3>
    <p>Make sure this device is online, then pull to retry.</p>
    <button class="btn soft" data-act="reload">Retry</button></div>`;
}

/* ── voice ──────────────────────────────────────────────────────────── */
function voiceView() {
  const agent = myAgents()[0];
  return page("Voice", `
    <div style="display:grid;place-items:center;padding:26px 0 8px">
      <span style="width:170px;height:170px;border-radius:999px;display:grid;place-items:center;background:var(--soft)">
        ${agent ? `<span style="width:120px;height:120px;display:grid;place-items:center">${avatarMarkup(agent)}</span>` : ICON.mic}
      </span>
      <h2 style="margin:20px 0 4px;font-size:19px">${escapeHtml(agent ? agent.name : "Voice")}</h2>
      <p class="small muted" style="margin:0">${state.voiceState === "recording" ? "Listening… tap to stop" : state.voiceState === "busy" ? "Transcribing…" : "Tap the mic and speak"}</p>
    </div>
    <div class="row" style="justify-content:center;margin:14px 0 8px">
      <button class="icon-btn accent" style="width:64px;height:64px" data-act="record" aria-label="Record">${ICON.mic}</button>
    </div>
    ${state.voiceText ? `<div class="list"><div class="card" style="padding:14px">
      <div class="tiny muted">TRANSCRIPT</div><p style="margin:6px 0 0;font-size:14px;line-height:1.5">${escapeHtml(state.voiceText)}</p>
      <button class="btn soft block" style="margin-top:12px" data-act="voice-to-chat" ${agent ? "" : "disabled"}>Send to ${escapeHtml(agent ? agent.name : "companion")}</button>
    </div></div>` : ""}
    <p class="small muted" style="text-align:center;padding:16px 30px">Audio goes to POST /api/voice/transcribe on your backend. Nothing is stored on this device.</p>
  `);
}

/* ── PC ─────────────────────────────────────────────────────────────── */
async function pcData() {
  const res = await api("/api/agents/pcs", { timeoutMs: 12000 });
  return Array.isArray(res.pcs) ? res.pcs : [];
}
function connectPcView() {
  const devices = savedDevices();
  const body = `
    <div style="display:grid;place-items:center;padding:22px 0 6px;text-align:center">
      <span style="width:96px;height:96px;border-radius:28px;display:grid;place-items:center;background:var(--soft);color:var(--accent)">${ICON.scan}</span>
      <h2 style="margin:16px 0 4px;font-size:19px">Connect your PC</h2>
      <p class="small muted" style="margin:0;padding:0 24px">Scan the QR code on the PC with Umbra installed. This phone then talks to that PC, and your companions can use it.</p>
    </div>
    <div class="card" style="padding:16px;margin-top:14px">
      <div class="tiny muted">HOW TO CONNECT</div>
      <ol class="setup-list" style="margin-top:8px">
        <li><b>On the PC, open the pairing screen</b><span class="tiny muted">The desktop app shows a QR code for pairing.</span></li>
        <li><b>Tap “Scan QR code” below</b><span class="tiny muted">Point the camera at the code on the PC screen.</span></li>
        <li><b>Wait for the confirmation</b><span class="tiny muted">The PC is saved on this phone and becomes active.</span></li>
      </ol>
      <div id="qr-box" style="margin-top:14px"></div>
      <button class="btn accent block" style="height:44px" data-act="scan-qr">${ICON.scan} Scan QR code</button>
      <p class="tiny muted" style="margin:10px 0 0">The camera needs a secure page (https or this computer) in most browsers.</p>
    </div>
    <div class="card" style="padding:16px;margin-top:12px">
      <div class="tiny muted">PAIRED PCs ON THIS PHONE</div>
      ${devices.length ? devices.map((d) => `<div class="between small" style="padding:10px 0;border-top:1px solid var(--line);gap:10px">
        <span class="grow" style="min-width:0"><b>${escapeHtml(d.name || "Umbra PC")}</b><br><span class="tiny muted">${escapeHtml(d.host || "")}:${escapeHtml(String(d.port || 8787))}</span></span>
        <button class="btn soft" style="height:30px;padding:0 10px" data-act="device-use" data-id="${escapeAttr(d.id)}">Use</button>
        <button class="btn line" style="height:30px;padding:0 10px" data-act="unpair" data-id="${escapeAttr(d.id)}">Unpair</button>
      </div>`).join("") : `<p class="small muted" style="margin:8px 0 0">No PC paired yet. Scan the QR code on your PC to connect it here.</p>`}
    </div>`;
  return page("Connect your PC", body);
}

function pcView() {
  const devices = activeDevice() ? savedDevices() : savedDevices();
  const rows0 = state.pc || null;
  const rows = rows0;
  const body = rows === null ? loading("Reading companion PCs…")
    : rows === "error" ? fail(state.pcError || "PCs unavailable.")
    : rows.length ? `<div class="list">${rows.map((pc) => {
      const running = !!(pc.running || pc.status === "running");
      return `<div class="card" style="padding:14px">
        <div class="between"><b>${escapeHtml(pc.name || pc.agentId || "Companion PC")}</b>
          <span class="pill ${running ? "ok" : ""}">${running ? "Running" : "Sleeping"}</span></div>
        <p class="small muted" style="margin:6px 0 12px">${escapeHtml(pc.agentId || "")}${pc.cdpPort ? " · port " + escapeHtml(String(pc.cdpPort)) : ""}</p>
        <div class="row">
          <button class="btn soft grow" data-act="pc-start" data-id="${escapeAttr(pc.agentId || "")}" ${running ? "disabled" : ""}>Start</button>
          <button class="btn line grow" data-act="pc-stop" data-id="${escapeAttr(pc.agentId || "")}" ${running ? "" : "disabled"}>Stop</button>
        </div>
      </div>`;
    }).join("")}</div>`
    : `<div class="empty">${ICON.server}<h3>No companion PCs</h3><p>Provision one from the desktop shell, then it shows here.</p></div>`;
  return page("Agent PC", body, { action: `<button class="icon-btn plain" data-act="reload" aria-label="Refresh">${ICON.bolt}</button>` });
}
async function loadPc() {
  state.pc = null;
  render();
  try {
    state.pc = await pcData();
  } catch (err) {
    state.pc = "error";
    state.pcError = String(err.message || err);
  }
  render();
}

/* ── links (connectors) ─────────────────────────────────────────────── */
async function loadConnectors() {
  state.connectors = null;
  render();
  const q = state.connectorQuery.trim();
  const path = "/api/connectors?limit=60" + (q ? "&q=" + encodeURIComponent(q) : "");
  try {
    const res = await api(path, { timeoutMs: 30000 });
    state.connectors = connectorRows(res);
  } catch (err) {
    state.connectors = "error";
    state.connectorsError = String(err.message || err);
  }
  render();
}
function connectorRows(res) {
  const box = res && res.connectors;
  const rows = Array.isArray(box) ? box : box && Array.isArray(box.connectors) ? box.connectors : Array.isArray(res && res.items) ? res.items : [];
  return rows.map((row) => ({
    id: row.id || row.slug || row.name || "connector",
    name: row.name || row.title || row.id || "Connector",
    description: row.description || row.blurb || row.category || "",
    category: row.category || "",
    connected: !!row.connected
  }));
}
/* ── plugins (Composio apps) ────────────────────────────────────────── */
async function loadPlugins() {
  state.plugins = null;
  render();
  try {
    const [status, catalog, linked] = await Promise.all([composioStatus(), composioCatalog(state.pluginQuery.trim()), composioConnected()]);
    state.plugins = { status, rows: catalog.rows, total: catalog.total, connected: linked };
  } catch (err) {
    state.plugins = "error";
    state.pluginsError = String(err.message || err);
  }
  render();
}
function pluginRow(row) {
  const logo = row.logo ? `<img src="${escapeAttr(row.logo)}" alt="" width="24" height="24" onerror="this.style.display='none'">` : ICON.link;
  return `<div class="card list-card">
    <span class="ico" style="background:#fff">${logo}</span>
    <span class="grow" style="text-align:left"><h3>${escapeHtml(row.name)}</h3><p class="trunc">${escapeHtml(row.description)}</p></span>
    <button class="btn ${row.connected ? "soft" : ""}" style="height:32px;padding:0 12px;flex:0 0 auto" data-act="${row.connected ? "plugin-off" : "plugin-on"}" data-id="${escapeAttr(row.slug)}" data-conn="${escapeAttr(row.connectionId)}" data-auth="${escapeAttr(row.authMethods.join(","))}">${row.connected ? "On" : "Add"}</button>
  </div>`;
}
function pluginsView() {
  const data = state.plugins === undefined ? null : state.plugins;
  const rows = data && data !== "error" ? data.rows || [] : [];
  const q = state.pluginQuery.trim();
  const onlyConnected = state.pluginTab === "connected";
  const connected = (data && data.connected) || rows.filter((row) => row.connected);
  const linkedBySlug = new Map(connected.map((row) => [row.slug, row]));
  const list = onlyConnected ? connected : rows.map((row) => (linkedBySlug.has(row.slug) ? Object.assign({}, row, linkedBySlug.get(row.slug), { connected: true }) : row));
  const groups = new Map();
  list.forEach((row) => {
    const name = row.category || "Other";
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(row);
  });
  const notSetUp = !!(data && data !== "error" && data.status && data.status.configured === false);
  const body = data === null ? loading("Reading Composio apps…")
    : data === "error" ? fail(state.pluginsError || "Composio is not available on this backend.")
    : `${notSetUp ? `<div class="notice ok" style="margin-top:2px">The full Composio app list is here. To connect an account, put <b>COMPOSIO_API_KEY</b> in <b>server/.env</b> and restart the server. Get the key from your Composio account.</div>` : ""}
      <div class="search-bar">${ICON.search}<input id="plugin-input" placeholder="Search ${Number(data.total).toLocaleString()} apps" value="${escapeAttr(state.pluginQuery)}" autocomplete="off"></div>
      <div class="seg" style="margin:0 16px 12px">
        <button class="${onlyConnected ? "" : "on"}" data-act="plugin-tab" data-tab="all">All apps</button>
        <button class="${onlyConnected ? "on" : ""}" data-act="plugin-tab" data-tab="connected">Connected</button>
      </div>
      <div class="between" style="padding:0 16px 12px"><span class="tiny muted">${Number(data.total).toLocaleString()} apps · ${connected.length} connected${q ? " · showing matches" : ""}</span><span class="tiny muted">Composio</span></div>
      ${groups.size ? [...groups.entries()].map(([category, items]) => `<div class="drawer-label" style="margin:8px 16px 8px">${escapeHtml(category)}</div>
        <div class="list">${items.map(pluginRow).join("")}</div>`).join("")
        : `<div class="empty">${ICON.link}<h3>No app</h3><p>${onlyConnected ? "No app is connected yet." : "Nothing matches this search."}</p></div>`}`;
  return page("Plugins", body, { action: `<button class="icon-btn plain" data-act="reload-plugins" aria-label="Refresh">${ICON.bolt}</button>` });
}

/* ── usage ──────────────────────────────────────────────────────────── */
function money(n) {
  const v = Number(n || 0);
  return "$" + (v < 1 ? v.toFixed(3) : v.toFixed(2));
}
async function loadUsage() {
  state.usage = null;
  render();
  const out = { errors: [] };
  await Promise.all([
    api("/api/usage/summary", { timeoutMs: 30000 }).then((r) => { out.summary = r; }).catch((e) => out.errors.push("usage summary: " + e.message)),
    api("/api/plan/usage", { timeoutMs: 30000 }).then((r) => { out.plan = r; }).catch((e) => out.errors.push("plan: " + e.message)),
    api("/api/account/credits", { timeoutMs: 15000 }).then((r) => { out.credits = r; }).catch((e) => out.errors.push("credits: " + e.message))
  ]);
  state.usage = out;
  render();
}
function bar(pct, color) {
  const fill = color || "var(--accent)";
  return `<div class="bar" style="margin-top:10px"><i style="width:${Math.max(0, Math.min(100, pct))}%;background:${fill}"></i></div>`;
}
function usageView() {
  const data = state.usage;
  if (!data) return page("Usage", loading("Reading usage…"));
  const summary = data.summary || {};
  const plan = data.plan || {};
  const credits = (data.credits && data.credits.credits) || {};
  const budget = plan.budget || {};
  const meter = plan.metering || {};
  const disk = summary.disk || {};
  const voice = summary.voice || {};
  const memory = summary.memory || {};
  const meetings = summary.meetings || {};
  const tokensUsed = Number(meter.tokensUsed || 0);
  const tokensLimit = Number(meter.tokensLimit || 0);
  const tokenPct = tokensLimit ? (tokensUsed / tokensLimit) * 100 : 0;
  const diskPct = Number(disk.totalGB || 0) ? (Number(disk.usedGB || 0) / Number(disk.totalGB)) * 100 : 0;
  const spent = Number(budget.spentUsd || (summary.models && summary.models.spent) || 0);
  const monthly = budget.monthlyBudgetUsd;
  const slots = Object.entries(budget.spentBySlot || (summary.models && summary.models.bySlot) || {});
  const addons = credits.addons || {};
  const failed = data.errors.length && !data.summary && !data.plan;
  return page("Analytics", `
    ${failed ? `<div class="notice">${escapeHtml(data.errors.join(" · "))}</div>` : ""}
    <div class="list">
      <div class="card" style="padding:16px">
        <div class="between"><span class="small muted">Plan</span><span class="pill blue">${escapeHtml(plan.planName || plan.plan || summary.tier || "—")}</span></div>
        <h2 style="margin:10px 0 2px;font-size:26px">${escapeHtml(String(credits.credits ?? "—"))}<span class="muted small"> credits left</span></h2>
        <div class="between small muted" style="margin-top:8px"><span>${money(spent)} spent</span><span>${monthly ? money(monthly) + " budget" : "No monthly cap"}</span></div>
        ${monthly ? bar((spent / Number(monthly)) * 100) : ""}
        <div class="small muted" style="margin-top:10px">Period ${escapeHtml(String(credits.period || "—"))}</div>
      </div>
      <div class="card" style="padding:16px">
        <div class="between"><span class="tiny muted">TOKENS</span><span class="small muted">${tokensUsed.toLocaleString()} / ${tokensLimit.toLocaleString()}</span></div>
        ${bar(tokenPct)}
        <div class="between small muted" style="margin-top:10px"><span>${Number(meter.activeSessions || 0)} active sessions</span><span>${Number(meter.sessionsLimit || 0)} allowed</span></div>
      </div>
      <div class="card" style="padding:16px">
        <div class="between"><span class="tiny muted">DISK</span><span class="small muted">${Number(disk.usedGB || 0).toFixed(2)} / ${Number(disk.totalGB || 0)} GB</span></div>
        ${bar(diskPct)}
      </div>
      <div class="card" style="padding:16px">
        <div class="tiny muted" style="margin-bottom:10px">LIMITS</div>
        ${[['Voice minutes', voice.used, voice.limit], ['Memory vectors', memory.vectors, memory.limit], ['Meetings', meetings.used, meetings.limit]].map(([label, used, limit]) => `<div class="between small" style="padding:5px 0"><span>${label}</span><b>${Number(used || 0).toLocaleString()} / ${Number(limit || 0).toLocaleString()}</b></div>`).join("")}
      </div>
      ${slots.length ? `<div class="card" style="padding:16px">
        <div class="tiny muted" style="margin-bottom:10px">SPEND BY SLOT</div>
        ${slots.map(([slot, value]) => `<div class="between small" style="padding:5px 0"><span>${escapeHtml(slot)}</span><b>${money(value)}</b></div>`).join("")}
      </div>` : ""}
      ${Object.keys(addons).length ? `<div class="card" style="padding:16px">
        <div class="tiny muted" style="margin-bottom:10px">ADD-ONS</div>
        ${Object.entries(addons).map(([name, value]) => `<div class="between small" style="padding:5px 0"><span>${escapeHtml(name)}</span><b>${Number(value || 0).toLocaleString()}</b></div>`).join("")}
      </div>` : ""}
    </div>
    <p class="small muted" style="text-align:center;padding:18px">/api/usage/summary · /api/plan/usage · /api/account/credits</p>
  `, { action: `<button class="icon-btn plain" data-act="reload-usage" aria-label="Refresh">${ICON.bolt}</button>` });
}

/* ── shop ───────────────────────────────────────────────────────────── */
async function loadShop() {
  state.shop = null;
  render();
  const out = {};
  await Promise.all([
    api("/api/billing/addons", { timeoutMs: 12000 }).then((r) => { out.addons = r; }).catch((e) => out.error = e.message),
    api("/api/account/credits", { timeoutMs: 12000 }).then((r) => { out.credits = r; }).catch(() => {}),
    wallet().then((r) => { out.wallet = r || {}; }).catch(() => { out.wallet = { offline: true }; })
  ]);
  state.shop = out;
  render();
}
function grantText(grants) {
  if (!grants) return "";
  if (typeof grants === "object") {
    return Object.entries(grants).map(([name, value]) => `${Number(value || 0).toLocaleString()} ${name}`).join(", ");
  }
  return String(grants);
}
function shopView() {
  const data = state.shop;
  if (!data) return page("Shop", loading("Reading packs…"));
  const wallet = (data.credits && data.credits.credits) || {};
  const balance = Number(typeof wallet === "object" ? wallet.credits : wallet) || 0;
  const extra = (wallet && wallet.addons) || {};
  const packs = ((data.addons && (data.addons.packs || data.addons.addons)) || []).slice();
  const bundles = (data.addons && data.addons.creditBundles) || [];
  const tab = state.shopTab || "generation";
  const meters = [["images", "Images"], ["video", "Video"], ["phoneMinutes", "Call min."]];
  const gen = data.wallet || {};
  const genSeconds = Number(gen.seconds || 0);
  const genUsed = gen.used || {};
  const genAllow = gen.allowance || { images: 0, videos: 0 };
  const genPacks = (data.addons && data.addons.generation) || [];
  const genBody = `<p class="shop-lead">Buy generation seconds. Your agents spend them when they make an image or a video ad. The GPU starts only when a job comes in, so idle time is free.</p>
    <div class="shop-grid">
      ${genPacks.length ? genPacks.map((pack) => `<div class="shop-card">
        <span class="shop-tag">${Number(pack.seconds).toLocaleString()} seconds</span>
        <b class="shop-title">${money(pack.priceUsd)}</b>
        <p class="tiny muted shop-blurb">${escapeHtml(pack.title || "")}. ${escapeHtml(pack.blurb || "")}</p>
        <div class="between shop-price"><span>${Math.floor(Number(pack.seconds) / GENERATION_COSTS.image)} images</span><span>${Math.floor(Number(pack.seconds) / 50)} video ads</span></div>
        <button class="btn accent block" data-act="gen-buy" data-id="${escapeAttr(pack.id)}" data-seconds="${Number(pack.seconds)}" data-price="${Number(pack.priceUsd)}">Buy · ${money(pack.priceUsd)}</button>
      </div>`).join("") : `<div class="empty">${ICON.bag}<p>No generation packs on this backend.</p></div>`}
    </div>
    <p class="tiny muted shop-foot">An image uses ${GENERATION_COSTS.image} seconds. A video ad uses ${GENERATION_COSTS.videoPerSecond} seconds for each second of video, so a 5 second ad uses 50 seconds.</p>`;
  const agentPacks = [
    { id: "video-hd", title: "Video HD pack", price: 900, kind: "Model pack", blurb: "25 HD video generations for your companions.", note: "Video generation model access", icon: "reels" },
    { id: "video-4k", title: "Video 4K pack", price: 1900, kind: "Model pack", blurb: "10 4K video generations with longer clips.", note: "4K video model access", icon: "reels" },
    { id: "image-pro", title: "Image Pro pack", price: 600, kind: "Model pack", blurb: "100 high detail images for any companion.", note: "Image model access", icon: "grid" },
    { id: "voice-pro", title: "Voice Pro pack", price: 700, kind: "Model pack", blurb: "300 extra voice minutes and studio voices.", note: "Voice model access", icon: "mic" },
    { id: "agent-plus", title: "Agent Plus", price: 1200, kind: "Model pack", blurb: "Faster models, more tasks at once, priority queue.", note: "Premium model access", icon: "bolt" }
  ];
  return page("Shop", `
    ${data.error ? `<div class="notice">${escapeHtml(data.error)}</div>` : ""}
    <div class="shop-balance">
      <div>
        <span class="tiny muted">GENERATION SECONDS</span>
        <div class="shop-credits">${genSeconds.toLocaleString()}</div>
        <span class="tiny muted">${Number(genUsed.images || 0)} / ${genAllow.images} images · ${Number(genUsed.videos || 0)} / ${genAllow.videos} video ads this month</span>
      </div>
      <div class="shop-meters">
        <span><b>${balance.toLocaleString()}</b>Credits</span>
      </div>
    </div>
    <div class="seg shop-seg">
      <button class="${tab === "generation" ? "on" : ""}" data-act="shop-tab" data-tab="generation">Generation</button>
      <button class="${tab === "credits" ? "on" : ""}" data-act="shop-tab" data-tab="credits">Credits</button>
      <button class="${tab === "models" ? "on" : ""}" data-act="shop-tab" data-tab="models">Agent models</button>
    </div>
    ${tab === "generation"
      ? genBody
      : tab === "models"
      ? `<p class="shop-lead">Media models your companions can use. Buy a pack once, then pick the model in chat.</p>
        <div class="shop-grid">
          ${agentPacks.map((pack) => `<div class="shop-card">
            <div class="between"><span class="shop-tag">${escapeHtml(pack.kind)}</span><span class="shop-item-ico" style="display:grid;place-items:center;width:30px;height:30px">${ICON[pack.icon] || ICON.bolt}</span></div>
            <b class="shop-title">${escapeHtml(pack.title)}</b>
            <p class="tiny muted shop-blurb">${escapeHtml(pack.blurb)}</p>
            <div class="between shop-price"><span>${pack.price.toLocaleString()} credits</span><span>${escapeHtml(pack.note)}</span></div>
            <button class="btn soft block" data-act="agent-pack" data-id="${escapeAttr(pack.id)}" data-title="${escapeAttr(pack.title)}" data-price="${pack.price}">Buy pack</button>
          </div>`).join("")}
        </div>`
      : tab === "credits"
      ? `<p class="shop-lead">Add credits to your balance. Use them for packs, marketplace agents and the community shop.</p>
        <div class="shop-grid">
          ${bundles.length ? bundles.map((bundle) => `<div class="shop-card">
            <span class="shop-tag">${Number(bundle.credits || 0).toLocaleString()} credits</span>
            <b class="shop-title">${money((bundle.priceCents || 0) / 100)}</b>
            <p class="tiny muted">One-time top-up. Credits do not expire.</p>
            <button class="btn accent block" data-act="buy" data-id="${escapeAttr(bundle.id || "")}">Buy credits</button>
          </div>`).join("") : `<div class="empty">${ICON.bag}<p>No credit bundles on this backend.</p></div>`}
        </div>`
      : `<p class="shop-lead">${packs.length} packs. A pack adds credits and the units it names.</p>
        <div class="shop-grid">
          ${packs.length ? packs.map((pack) => {
            const isBundle = String(pack.kind || "").toLowerCase() === "bundle";
            return `<div class="shop-card ${isBundle ? "bundle" : ""}">
              <div class="between"><span class="shop-tag">${escapeHtml(pack.kind || "Pack")}</span>${pack.badge ? `<span class="shop-badge">${escapeHtml(pack.badge)}</span>` : ""}</div>
              <b class="shop-title">${escapeHtml(pack.title || pack.name || "Pack")}</b>
              <p class="tiny muted shop-blurb">${escapeHtml(pack.blurb || pack.description || pack.summary || "")}</p>
              <div class="between shop-price"><span>${Number(pack.credits || 0).toLocaleString()} credits</span><span>${escapeHtml(grantText(pack.grants))}</span></div>
              <button class="btn ${isBundle ? "accent" : "soft"} block" data-act="buy" data-id="${escapeAttr(pack.id || "")}">Buy</button>
            </div>`;
          }).join("") : `<div class="empty">${ICON.bag}<p>The backend returned no packs.</p></div>`}
        </div>`}
    <p class="tiny muted shop-foot">Paid packs and credits charge real money. The button asks before it sends anything.</p>
  `, { action: `<button class="icon-btn plain" data-act="reload-shop" aria-label="Refresh">${ICON.bolt}</button>` });
}

/* Community shop: profile items. They unlock on this device. */
function socialShopView() {
  const owned = socialItems();
  const active = socialActive();
  const wallet = (state.shop && state.shop.credits && state.shop.credits.credits) || {};
  const balance = Number(typeof wallet === "object" ? wallet.credits : wallet) || 0;
  const sections = [
    { title: "AURA RINGS", lead: "A ring of light around your profile photo. Pick one.", rows: SOCIAL_ITEMS.filter((item) => item.kind === "aura" || item.kind === "frame") },
    { title: "PROFILE DECORATIONS", lead: "A banner and badges for your profile.", rows: SOCIAL_ITEMS.filter((item) => item.kind === "banner" || item.kind === "extra") }
  ];
  const actionFor = (item) => {
    if (!owned.has(item.id)) return `<button class="btn" style="height:32px;padding:0 14px" data-act="social-buy" data-id="${escapeAttr(item.id)}">${item.price} cr</button>`;
    if (item.kind === "extra") return `<span class="pill ok">Owned</span>`;
    const slot = item.kind === "banner" ? "banner" : "photo";
    const on = active[slot] === item.id;
    return `<button class="btn ${on ? "soft" : "accent"}" style="height:32px;padding:0 14px" data-act="social-equip" data-id="${escapeAttr(item.id)}">${on ? "On" : "Wear"}</button>`;
  };
  return `<div class="screen">
    <div class="topbar"><button class="icon-btn plain" data-act="leave-community" aria-label="Back">${ICON.back}</button><span class="head-logo" aria-hidden="true">${BRAND("brandmark head")}</span><b class="title grow">Community shop</b></div>
    <div class="scroll pad-b">
      <div class="shop-balance">
        <div><span class="tiny muted">YOUR CREDITS</span><div class="shop-credits">${balance.toLocaleString()}</div></div>
        <span class="pill blue">${owned.size} owned</span>
      </div>
      <div class="card" style="margin:0 16px 14px;padding:14px">
        <div class="row" style="gap:12px;align-items:center">
          <span class="x-pava ${socialPhotoClass()}" style="width:56px;height:56px">${BRAND("brandmark lg")}</span>
          <span class="grow" style="min-width:0"><b class="small">Your profile photo</b><br><span class="tiny muted">${socialPhoto() ? "Aura on. Tap Wear on another ring to change it." : "No aura yet. Buy one below."}</span></span>
        </div>
      </div>
      ${sections.map((section) => `
        <div class="between" style="padding:6px 16px 6px"><span class="tiny muted">${section.title}</span><span class="tiny muted">${section.rows.filter((row) => owned.has(row.id)).length} / ${section.rows.length}</span></div>
        <p class="shop-lead">${section.lead}</p>
        <div class="list" style="margin-bottom:14px">
          ${section.rows.map((item) => `<div class="card shop-item">
            ${item.swatch ? `<span class="aura-dot ${item.cls || ""}" style="--aura:${escapeAttr(item.swatch)};--aura-soft:${escapeAttr(item.swatch)}66"></span>` : `<span class="shop-item-ico">${ICON[item.icon] || ICON.spark}</span>`}
            <span class="grow" style="text-align:left;min-width:0"><b class="small">${escapeHtml(item.title)}</b><br><span class="tiny muted">${escapeHtml(item.blurb)}</span></span>
            ${actionFor(item)}
          </div>`).join("")}
        </div>`).join("")}
      <p class="tiny muted shop-foot">These items unlock on this device. The backend has no shop yet, so no credits are taken.</p>
    </div>
    ${communityTabs()}
  </div>`;
}

/* ── tools ───────────────────────────────────────────────────────────── */
function contactHandleOf(name, handle) {
  const raw = String(handle || name || "").trim().replace(/^@/, "").toLowerCase();
  return raw.replace(/[^a-z0-9_]+/g, "") || "umbra";
}

function myProjects() {
  return (state.works || []).filter((work) => work.mine || (work.creator || "") === profile().handle);
}

/* Projects you can see but not change: public ones from profiles
 * and group projects where your group role is viewer (or you are not a member). */
function sharedProjects() {
  const rows = [];
  for (const work of state.works || []) {
    if (work.mine) continue;
    rows.push(Object.assign({}, work, {
      access: "read", source: "public",
      admin: work.owner || work.creator || "Umbra user",
      adminHandle: contactHandleOf(work.creator || work.owner, work.handle)
    }));
  }
  for (const group of state.feedGroups || []) {
    const canUse = !!group.role && group.role !== "viewer";
    const owner = (group.members || []).find((member) => member.role === "owner") || {};
    const admin = owner.name || group.ownerName || "Group owner";
    for (const project of group.projects || []) {
      rows.push({
        id: project.id, title: project.title || "Untitled project", summary: project.summary || "", url: project.url || "",
        kind: "project", publishedAt: new Date(project.at || Date.now()).toISOString(), mine: false,
        status: project.status || "building", groupId: group.id, groupName: group.name || "Group",
        access: canUse ? "edit" : "read", source: "group", admin,
        adminHandle: contactHandleOf(admin, owner.handle)
      });
    }
  }
  return rows;
}

function projectCardMobile(work, index) {
  const tone = ["a", "b", "c", "d"][index % 4];
  const title = work.title || "Untitled project";
  const access = work.access || (work.mine ? "owner" : "read");
  const label = access === "owner" ? "Yours" : access === "edit" ? "Can edit" : "Read only";
  const pill = access === "owner" ? "blue" : access === "edit" ? "ok" : "dark";
  const admin = work.admin || work.owner || work.creator || "Umbra user";
  const handle = work.adminHandle || contactHandleOf(work.creator || work.owner, work.handle);
  const fromGroup = work.source === "group";
  return `<article class="pj-card">
    <div class="pj-cover ${tone}">
      <span class="pj-cover-ico">${fromGroup ? ICON.people : ICON.hammer}</span>
      <span class="pj-kind">${escapeHtml(fromGroup ? work.groupName || "Group" : "Project")}</span>
    </div>
    <div class="pj-body">
      <div class="between" style="gap:8px;align-items:flex-start">
        <b class="pj-title">${escapeHtml(title)}</b>
        <span class="pill sm ${pill}">${label}</span>
      </div>
      ${work.summary ? `<p class="pj-summary">${escapeHtml(work.summary)}</p>` : ""}
      <div class="pj-meta">
        ${fromGroup && work.groupId ? `<button class="pj-glink" data-act="open-group" data-id="${escapeAttr(work.groupId)}">${escapeHtml(work.groupName || "Group")}</button>` : `<span>@${escapeHtml(work.creator || profile().handle || "umbra")}</span>`}
        <span>${ago(Date.parse(work.publishedAt || "") || Date.now())}</span>
      </div>
      ${access === "read" ? `<div class="pj-admin">
        <span class="pj-admin-ava">${ICON.people}</span>
        <span class="grow" style="min-width:0"><span class="tiny muted">Admin</span><br><b class="small trunc">${escapeHtml(admin)}</b></span>
        <button class="btn soft pj-contact" data-act="contact-admin" data-handle="${escapeAttr(handle)}" data-name="${escapeAttr(admin)}">${ICON.comment}Contact</button>
      </div>` : ""}
      <div class="pj-foot" style="flex-wrap:wrap">
        ${work.url ? `<a class="btn ${access === "owner" ? "pj-open" : "pj-softlink"}" href="${escapeAttr(work.url)}" target="_blank" rel="noopener">${ICON.link}Open project</a>` : access === "owner" ? `<button class="btn pj-open" data-act="open-project-chat" data-id="${escapeAttr(work.id || "")}">${ICON.spark}Open in Build</button>` : `<span class="pj-soon">${ICON.spark}${work.status === "built" ? "Built with Umbra" : "Still building"}</span>`}
        ${access === "owner" && work.url ? `<button class="btn soft pj-softlink" data-act="open-project-chat" data-id="${escapeAttr(work.id || "")}">${ICON.spark}Umbra chat</button>` : ""}
        ${access === "edit" && fromGroup && work.groupId ? `<button class="btn soft pj-softlink" data-act="open-group" data-id="${escapeAttr(work.groupId)}">Open group</button>` : ""}
      </div>
    </div>
  </article>`;
}

function projectsView() {
  const works = state.works || [];
  const mine = myProjects();
  const shared = sharedProjects();
  const readOnly = shared.filter((work) => work.access === "read").length;
  const body = state.tasksState === "loading" && !works.length && !(state.feedGroups || []).length
    ? loading("Reading projects…")
    : `<div class="pj-hero">
        <span class="pj-hero-orb" aria-hidden="true"></span>
        <div class="pj-hero-top">
          <span class="pj-hero-ico">${ICON.hammer}</span>
          <span class="grow" style="min-width:0"><span class="pj-eyebrow">Umbra Build</span><b>Make something real</b></span>
        </div>
        <p class="pj-lead">Your projects, plus projects shared with you. Read only ones show the admin. You can message the admin in one tap.</p>
        <div class="pj-stats">
          <div><b>${mine.length + shared.length}</b><span>projects</span></div>
          <div><b>${mine.length}</b><span>yours</span></div>
          <div><b>${readOnly}</b><span>read only</span></div>
        </div>
        <button class="pj-new" data-act="new-project">${ICON.plus}New project</button>
      </div>
      ${mine.length ? `<div class="pj-sect"><b>Yours</b><span>${mine.length}</span></div>
        <div class="pj-list">${mine.map((work, index) => projectCardMobile(work, index)).join("")}</div>` : ""}
      ${shared.length ? `<div class="pj-sect"><b>Shared with you</b><span>${shared.length}</span></div>
        <div class="pj-list">${shared.map((work, index) => projectCardMobile(work, index)).join("")}</div>` : ""}
      ${!mine.length && !shared.length ? `<div class="pj-empty">
            <span class="pj-empty-ico">${ICON.hammer}</span>
            <h3>No projects yet</h3>
            <p>Describe something in Build. The finished project shows here.</p>
            <button class="btn accent" data-nav="build">${ICON.plus}Open Build</button>
          </div>` : `<div style="height:24px"></div>`}`;
  const actions = `<span class="row" style="gap:2px"><button class="icon-btn plain" data-act="reload-projects" aria-label="Refresh">${ICON.bolt}</button><button class="icon-btn x-plus" data-act="new-project" aria-label="New project">${ICON.plus}</button></span>`;
  return page("Projects", body, { action: actions });
}

/* Another person's profile: their agents, with Get and Message. */
function userProfileView() {
  const handle = decodeURIComponent(state.params[0] || "");
  const badge = roleBadgeFor(handle);
  const rows = ((state.market && state.market.browse) || []).filter((row) => (row.creator || row.owner || "Umbra creator") === handle);
  const posts = allPosts().filter((post) => (post.author || "") === handle);
  const projects = (state.works || []).filter((work) => !work.mine && (work.creator || "") === handle).map((work) => Object.assign({}, work, {
    access: "read", source: "public", admin: work.owner || work.creator || handle,
    adminHandle: contactHandleOf(work.creator || work.owner, work.handle)
  }));
  const body = !state.market ? loading("Reading profile…")
    : `<div class="cover"></div>
      <div class="profile-head">
        <span class="ava">${BRAND("brandmark xl")}</span>
        <h1 class="profile-name">${escapeHtml(handle)} ${badge ? `<span class="pill blue" style="vertical-align:2px">${escapeHtml(badge.label)}</span>` : ""}</h1>
        <div class="muted small">creator on Umbra</div>
        <p class="profile-bio">Agents this person published on the market. Take one for yourself.</p>
        <div class="stats"><span><b>${rows.length}</b> agents</span><span><b>${posts.length}</b> posts</span></div>
        <div class="row" style="margin-top:14px">
          <button class="btn ${isFriend(handle) ? "soft" : ""} grow" data-act="request-friend" data-name="${escapeAttr(handle)}">${isFriend(handle) ? "Friends" : "Add friend"}</button>
          <button class="btn soft grow" data-act="user-message" data-name="${escapeAttr(handle)}">Message</button>
        </div>
      </div>
      <div class="hair"></div>
      ${rows.length ? `<div class="list">${rows.map((row) => {
        const agent = row.agent || {};
        const name = agent.name || row.name || "Agent";
        return `<div class="card" style="padding:16px">
          <div class="row"><span class="post-ava">${avatarMarkup({ key: "u-" + String(row.id || "").slice(0, 8), name, avatar: "" })}</span>
            <span class="grow" style="text-align:left"><b class="small">${escapeHtml(name)}</b><br>
              <span class="tiny muted">${escapeHtml(agent.role || "Companion")}</span></span>
            <span class="pill ${(row.price || {}).model === "free" ? "ok" : "blue"}">${escapeHtml(priceText(row.price))}</span></div>
          <p class="small muted" style="margin:8px 0 0">${escapeHtml(row.description || agent.subtitle || "")}</p>
          <div class="row" style="margin-top:12px;gap:8px">
            ${row.mine ? `<span class="pill">Yours</span>` : `<button class="btn grow" style="height:32px" data-act="acquire" data-id="${escapeAttr(row.id)}">${(row.price || {}).model === "free" ? "Get it free" : "Get · " + escapeHtml(priceText(row.price))}</button>`}
            <button class="btn soft" style="height:32px;padding:0 14px" data-act="user-message" data-name="${escapeAttr(name)}">Message</button>
          </div>
        </div>`;
      }).join("")}</div>` : `<div class="empty">${ICON.store}<h3>No agents</h3><p>This person has no agent on the market.</p></div>`}
      ${projects.length ? `<div class="pj-sect" style="padding:18px 18px 8px"><b>Projects</b><span>${projects.length} · read only</span></div>
        <div class="list" style="gap:12px">${projects.map((work, index) => projectCardMobile(work, index)).join("")}</div>` : ""}`;
  return page(handle || "Profile", body);
}

/* ── agents ──────────────────────────────────────────────────────────── */
function agentsView() {
  const list = myAgents();
  if (state.groups === undefined && !state.groupsLoading) { state.groupsLoading = true; loadGroups().finally(() => { state.groupsLoading = false; }); }
  const posts = allPosts();
  const paid = planAllowsCloud(myPlan().id);
  const rights = planRights(myPlan().id);
  const pcs = cloudPcList();
  if (state.cloud === undefined) loadCloudPc();
  return `<div class="screen">
    <div class="topbar">
      <button class="icon-btn plain" data-act="drawer" aria-label="Menu">${ICON.menu}</button>
      <span class="head-logo" aria-hidden="true">${BRAND("brandmark head")}</span><b class="title grow">Agents</b>
      <button class="icon-btn plain" data-act="new-agent" aria-label="New agent">${ICON.plus}</button>
    </div>
    <div class="scroll pad-b">
      <div class="card" style="padding:14px;margin-bottom:12px">
        <div class="between">
          <span class="row" style="gap:10px;align-items:center"><span class="ico">${ICON.server}</span><span><b class="small">Cloud agent PCs</b><br><span class="tiny muted">One PC for each agent</span></span></span>
          <span class="pill ${paid ? "blue" : "soft"}">${paid ? pcs.length + " / " + rights.cloudPcs : "Pro"}</span>
        </div>
        <p class="small muted" style="margin:8px 0 0">${escapeHtml(cloudPcNote())}</p>
        <div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap">
          ${paid ? `<button class="btn soft" style="height:30px;padding:0 12px" data-act="cloud-pc-refresh">Refresh</button>` : `<button class="btn accent" style="height:30px;padding:0 12px" data-nav="plans">See plans</button>`}
          <button class="btn line" style="height:30px;padding:0 12px" data-nav="plans">Plan limits</button>
        </div>
      </div>
      ${paid && pcs.length ? `<div class="list" style="margin-bottom:12px">${pcs.map((pc) => `<div class="card" style="padding:12px 14px">
        <div class="between"><b class="small trunc">${escapeHtml(pc.agentId || "Account PC")}</b><span class="pill ${pc.status === "running" ? "ok" : "soft"}">${escapeHtml(pc.status || "unknown")}</span></div>
        <p class="tiny muted" style="margin:6px 0 0">${pc.ipv4 ? "IP " + escapeHtml(pc.ipv4) + " · port " + (pc.port || 8788) : "No IP yet"}</p>
        ${pc.error ? `<p class="tiny" style="margin:4px 0 0;color:var(--bad)">${escapeHtml(pc.error)}</p>` : ""}
      </div>`).join("")}</div>` : ""}
      <div class="card between" style="padding:14px;margin-bottom:12px;gap:10px"><span class="row" style="gap:10px;align-items:center"><span class="ico">${ICON.scan}</span><span><b class="small">Connect your PC</b><br><span class="tiny muted">${savedDevices().length ? savedDevices().length + " PC paired by QR code" : "Scan the QR code on your PC"}</span></span></span><button class="btn soft" style="height:32px;padding:0 12px" data-nav="connect-pc">Open</button></div>
      ${list.length ? `<div class="list">${list.map((agent) => {
        const look = shown(agent);
        const shared = agentGroupRows(agent.key);
        const count = posts.filter((post) => post.agent && post.agent.key === agent.key).length;
        const pc = cloudPcFor(agent.agentId || agent.key);
        return `<div class="card" style="padding:14px">
          <div class="row">
            <span class="post-ava">${avatarMarkup(agent)}</span>
            <span class="grow" style="text-align:left">
              <b class="small">${escapeHtml(look.name)}</b><br>
              <span class="tiny muted">${escapeHtml(look.role)} · ${count} posts${isPublic(agent) ? "" : " · Private"}</span>
              ${shared.length ? `<span class="row" style="gap:6px;margin-top:5px"><span class="pill sm blue">${ICON.people} Shared · ${shared.length} ${shared.length === 1 ? "group" : "groups"}</span></span>` : ""}
              <span class="tiny ${pc && pc.status === "running" ? "" : "muted"}" style="display:block;margin-top:2px">Cloud PC: ${paid ? (pc ? escapeHtml(pc.status || "unknown") + " · " + escapeHtml(cloudPcAddress(pc)) : "not made") : "on Pro"}</span>
              ${paid && !pc ? `<button class="tiny" style="margin-top:4px;padding:0;border:0;background:none;color:var(--accent);font:inherit;text-decoration:underline" data-act="agent-cloud-pc" data-id="${escapeAttr(agent.agentId || agent.key)}">Give this agent a cloud PC</button>` : ""}
            </span>
          </div>
          <div class="row" style="margin-top:12px;gap:8px">
            <button class="btn grow" style="height:34px" data-act="chat" data-key="${escapeAttr(agent.key)}">Chat</button>
            <button class="btn soft grow" style="height:34px" data-act="studio" data-key="${escapeAttr(agent.key)}">Customize</button>
            ${shared.length ? `<button class="btn soft" style="height:34px;padding:0 12px" data-act="agent-group-chats" data-key="${escapeAttr(agent.key)}">Chats</button>` : ""}
            <button class="btn line" style="height:34px;padding:0 12px" data-act="agent" data-key="${escapeAttr(agent.key)}">Open</button>
          </div>
        </div>`;
      }).join("")}</div>` : `<div class="empty">${ICON.people}<h3>No agents yet</h3><p>Create your first companion.</p><button class="btn" data-act="new-agent">New agent</button></div>`}
    </div>
    ${mainTabs()}
  </div>`;
}

/* ── build: one chat with Umbra itself, no companion ────────────────── */
const GENERAL_THREAD = "umbra~general";

async function sendGeneral(text, key) {
  const threadKey = key || GENERAL_THREAD;
  const clean = text.trim();
  if (!clean || busyFor(threadKey)) return;
  pushMessage(threadKey, { role: "me", text: clean, at: Date.now(), status: "sent" });
  sfx("send");
  state.busy[threadKey] = { text: clean };
  render();
  try {
    const answer = await sendGeneralMessage(clean, (phase, taskId) => {
      if (taskId && state.busy[threadKey]) state.busy[threadKey].taskId = taskId;
      render();
    });
    pushMessage(threadKey, { role: "agent", text: answer, at: Date.now() });
    sfx("agent");
  } catch (err) {
    pushMessage(threadKey, { role: "agent", text: String(err.message || err), at: Date.now(), status: "failed" });
    toast(errorText(err));
  }
  delete state.busy[threadKey];
  render();
}

function currentBuildProject() {
  const id = decodeURIComponent(state.params[0] || "");
  return id ? (state.works || []).find((work) => work.id === id) || null : null;
}
function projectThreadKey(id) { return "umbra~project~" + id; }
function currentBuildThreadKey() {
  const project = currentBuildProject();
  return project ? projectThreadKey(project.id) : GENERAL_THREAD;
}

function buildView() {
  const project = currentBuildProject();
  const key = project ? projectThreadKey(project.id) : GENERAL_THREAD;
  const messages = thread(key);
  const live = busyFor(key);
  const body = messages.length || live
    ? `<div class="thread" id="thread">
        ${messages.map((m) => messageHTML(m)).join("")}
        ${live ? `<div class="bubble-row"><div class="work-card" style="max-width:82%">
            <div class="row"><span class="spin"></span><b>Umbra is working</b></div>
            <p class="small muted" style="margin:8px 0 0">${escapeHtml(live.text).slice(0, 120)}</p>
            <button class="btn soft" style="margin-top:10px;height:32px" data-act="cancel-turn">Cancel</button></div></div>` : ""}
      </div>`
    : `<div class="chat-hero"><span class="hero-ava">${BRAND("brandmark xl")}</span><h1>${escapeHtml(project ? project.title || "Untitled project" : "Umbra")}</h1>
        <p>${escapeHtml(project ? (project.summary || "Ask Umbra what to do next for this project.") : "Ask me anything. I can plan, write, research or run a task.")}</p></div>`;
  return `<div class="screen chat-screen">
    <div class="chat-top">
      <button class="icon-btn" data-act="drawer" aria-label="Menu">${ICON.menu}</button>
      <div class="row" style="gap:6px;min-width:0"><b class="small trunc">${escapeHtml(project ? project.title || "Untitled project" : "Umbra Build")}</b>${project ? `<span class="tiny muted">Umbra Build</span>` : ""}<span class="dot ${backend.online ? "ok" : "bad"}"></span></div>
      <span class="row" style="gap:2px">
        <button class="icon-btn x-plus" data-act="new-project" aria-label="New project">${ICON.plus}</button>
        <button class="icon-btn plain" data-nav="more" aria-label="All pages">${ICON.grid}</button>
      </span>
    </div>
    ${body}
    <div class="composer-wrap">
      <form class="composer" id="composer">
        <textarea id="composer-input" rows="1" placeholder="${project ? "Ask Umbra about this project" : "Ask Umbra anything"}" autocomplete="off"></textarea>
        <div class="composer-row">
          <button type="button" class="icon-btn plain" data-act="attach" aria-label="Add">${ICON.plus}</button>
          <button type="button" class="model-pill" data-act="model">${ICON.bolt}<span>Umbra · Auto</span></button>
          <span class="grow"></span>
          <button type="button" class="icon-btn plain" data-act="voice" aria-label="Voice">${ICON.mic}</button>
          <button type="submit" class="send" id="send-btn" aria-label="Send">${ICON.arrowUp}</button>
        </div>
      </form>
    </div>
    ${mainTabs()}
  </div>`;
}

/* ── market ─────────────────────────────────────────────────────────── */
async function loadMarket() {
  state.market = null;
  render();
  const out = { browse: [], projects: [], mine: [], orders: [], errors: [] };
  await Promise.all([
    api("/api/market/agents", { timeoutMs: 30000 }).then((res) => { out.browse = Array.isArray(res.listings) ? res.listings : []; }).catch((err) => out.errors.push(String(err.message || err))),
    marketProjects().then((rows) => { out.projects = rows; }).catch((err) => out.errors.push(String(err.message || err))),
    myListings().then((rows) => { out.mine = rows; }).catch((err) => out.errors.push(String(err.message || err))),
    marketOrders().then((rows) => { out.orders = rows; }).catch(() => {})
  ]);
  state.market = out;
  render();
}
function priceText(price) {
  const row = price || { model: "free", amountUsd: 0 };
  if (row.model === "free") return "Free";
  return money(row.amountUsd) + (row.model === "monthly" ? " / mo" : "");
}
function marketFree(price) {
  const row = price || {};
  return !row.model || row.model === "free" || !(Number(row.amountUsd || row.usd || 0) > 0);
}
function marketItems(data) {
  const takenIds = new Set((data.orders || []).map((row) => row.listingId).filter(Boolean));
  const agents = (data.browse || []).map((row) => {
    const agent = row.agent || {};
    return {
      kind: "agent",
      id: row.id,
      name: row.name || agent.name || "Agent",
      desc: row.description || agent.subtitle || "",
      role: agent.role || "Companion",
      creator: row.creator || row.owner || "Umbra creator",
      price: row.price || { model: "free", amountUsd: 0 },
      installs: Number(row.installs || 0),
      mine: !!row.mine,
      taken: takenIds.has(row.id),
      needs: setupList(row.needs || agent.connectors || agent.setup),
      tip: setupList(agent.guidelines)[0] || "",
      at: Number(row.publishedAt || row.at || 0)
    };
  });
  const projects = (data.projects || []).map((row) => ({
    kind: "project",
    id: row.id,
    name: row.title || "Project",
    desc: row.summary || "",
    role: row.status === "building" ? "Still building" : "Ready to open",
    creator: row.creator || row.handle || row.owner || "Umbra user",
    price: row.price || { model: "free", amountUsd: 0 },
    installs: Number(row.installs || 0),
    mine: !!row.mine,
    taken: !!row.taken || takenIds.has(row.id),
    needs: [],
    tip: "",
    at: Number(row.at || 0)
  }));
  return agents.concat(projects);
}
function marketResultsHTML(data) {
  const kind = state.marketKind || "all";
  const price = state.marketPrice || "all";
  const sort = state.marketSort || "new";
  const q = String(state.marketQuery || "").trim().toLowerCase();
  const all = marketItems(data);
  let items = all.slice();
  if (kind !== "all") items = items.filter((item) => item.kind === kind);
  if (price !== "all") items = items.filter((item) => marketFree(item.price) === (price === "free"));
  if (q) items = items.filter((item) => [item.name, item.desc, item.creator, item.role].join(" ").toLowerCase().includes(q));
  items.sort((a, b) => sort === "name" ? a.name.localeCompare(b.name)
    : sort === "popular" ? ((b.installs - a.installs) || (b.at - a.at) || a.name.localeCompare(b.name))
    : ((b.at - a.at) || (b.installs - a.installs) || a.name.localeCompare(b.name)));
  if (!items.length) {
    return all.length
      ? `<div class="empty">${ICON.store}<h3>No matches</h3><p>Try another filter or search word.</p></div>`
      : `<div class="empty">${ICON.store}<h3>Nothing here yet</h3><p>Agents on the market and public projects show here.</p></div>`;
  }
  const cards = items.map((item) => {
    const free = marketFree(item.price);
    const action = item.mine ? `<span class="pill">Yours</span>`
      : item.taken ? `<span class="pill ok">${item.kind === "agent" ? "In your agents" : "In your projects"}</span>`
      : `<button class="btn" style="height:32px;padding:0 14px" data-act="${item.kind === "agent" ? "acquire" : "acquire-project"}" data-id="${escapeAttr(item.id)}">${escapeHtml(free ? "Take free" : "Take · " + priceText(item.price))}</button>`;
    return `<div class="card" style="padding:16px">
      <div class="between" style="gap:8px;align-items:flex-start">
        <b class="trunc">${escapeHtml(item.name)}</b>
        <span class="pill ${free ? "ok" : "blue"}">${escapeHtml(priceText(item.price))}</span>
      </div>
      <div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap;align-items:center">
        <span class="pill sm ${item.kind === "agent" ? "blue" : ""}">${item.kind === "agent" ? "Agent" : "Project"}</span>
        <span class="tiny muted">${escapeHtml(item.role)}</span>
        <span class="tiny muted">·</span>
        <button class="tiny muted" data-act="user" data-key="${escapeAttr(item.creator)}" style="font:inherit;color:var(--muted);text-decoration:underline">${escapeHtml(item.creator)}</button>
      </div>
      ${item.desc ? `<p class="small muted" style="margin:8px 0 0">${escapeHtml(item.desc)}</p>` : ""}
      ${item.needs.length ? `<p class="tiny muted" style="margin:8px 0 0">Apps it needs: ${escapeHtml(item.needs.join(", "))}</p>` : ""}
      ${item.tip ? `<p class="tiny muted" style="margin:4px 0 0">${escapeHtml(item.tip)}</p>` : ""}
      <div class="between small muted" style="margin-top:10px">
        <span>${item.installs} ${item.kind === "agent" ? (item.installs === 1 ? "install" : "installs") : (item.installs === 1 ? "take" : "takes")}</span>
        ${action}
      </div>
    </div>`;
  }).join("");
  return `<div class="tiny muted" style="padding:0 16px 10px">${items.length} ${items.length === 1 ? "result" : "results"} of ${all.length}</div>
    <div class="list">${cards}</div>`;
}
function marketBrowseHTML(data) {
  const kind = state.marketKind || "all";
  const price = state.marketPrice || "all";
  const sort = state.marketSort || "new";
  const chip = (act, current, value, label) => `<button class="chip ${current === value ? "on" : ""}" data-act="${act}" data-value="${value}">${label}</button>`;
  return `<label class="search-bar" aria-label="Search the marketplace">${ICON.search}<input id="market-q" placeholder="Search agents and projects" autocomplete="off" value="${escapeAttr(state.marketQuery || "")}"></label>
    <div class="chips" style="padding-bottom:8px">${chip("market-kind", kind, "all", "All")}${chip("market-kind", kind, "agent", "Agents")}${chip("market-kind", kind, "project", "Projects")}</div>
    <div class="chips" style="padding-bottom:8px">${chip("market-price", price, "all", "All prices")}${chip("market-price", price, "free", "Free")}${chip("market-price", price, "paid", "Paid")}</div>
    <div class="seg" style="margin:0 16px 12px">
      ${[["new", "Newest"], ["popular", "Most taken"], ["name", "A–Z"]].map(([id, label]) => `<button class="${sort === id ? "on" : ""}" data-act="market-sort" data-value="${id}">${label}</button>`).join("")}
    </div>
    <div id="market-results">${marketResultsHTML(data)}</div>`;
}
function marketView() {
  const data = state.market;
  const tab = state.marketTab || "browse";
  const seg = `<div class="seg" style="margin:0 16px 14px">
    <button class="${tab === "browse" ? "on" : ""}" data-act="market-tab" data-tab="browse">Browse</button>
    <button class="${tab === "mine" ? "on" : ""}" data-act="market-tab" data-tab="mine">Mine</button>
    <button class="${tab === "orders" ? "on" : ""}" data-act="market-tab" data-tab="orders">Orders</button>
  </div>`;
  let body;
  if (!data) body = loading("Reading the marketplace…");
  else if (tab === "mine") {
    body = `${seg}${data.mine.length ? `<div class="list">${data.mine.map((row) => `<div class="card" style="padding:16px">
        <div class="between"><b class="trunc">${escapeHtml(row.name || "Listing")}</b><span class="pill ${(row.price || {}).model === "free" ? "ok" : "blue"}">${escapeHtml(priceText(row.price))}</span></div>
        <p class="small muted" style="margin:8px 0 0">${escapeHtml(row.description || "")}</p>
        <div class="between small muted" style="margin-top:10px"><span>${Number(row.installs || 0)} installs</span>
          <button class="btn soft" style="height:30px;padding:0 12px" data-act="remove-listing" data-id="${escapeAttr(row.id)}">Remove</button></div>
      </div>`).join("")}</div>` : `<div class="empty">${ICON.store}<h3>No listings</h3><p>Open an agent and press Publish to put it on the market.</p></div>`}`;
  } else if (tab === "orders") {
    body = `${seg}${data.orders.length ? `<div class="list">${data.orders.map((row) => `<div class="card" style="padding:16px">
        <div class="between"><b class="trunc">${escapeHtml(row.listingName || "Order")}</b><span class="pill">${Number(row.credits || 0)} cr</span></div>
        <p class="small muted" style="margin:8px 0 0">${escapeHtml(row.status || "")} · ${ago(Date.parse(row.purchasedAt || "") || Date.now())}</p>
      </div>`).join("")}</div>` : `<div class="empty">${ICON.bag}<h3>No orders</h3><p>Agents you get from other people show here.</p></div>`}`;
  } else {
    body = `${seg}
      <p class="small muted" style="margin:0 16px 12px">Agents on the market and public projects. Take one to make it yours.</p>
      ${data.errors.length ? `<div class="notice">${escapeHtml(data.errors.join(" · "))}</div>` : ""}
      ${marketBrowseHTML(data)}`;
  }
  return page("Marketplace", body, { action: `<button class="icon-btn plain" data-act="reload-market" aria-label="Refresh">${ICON.bolt}</button>` });
}

/* ── settings ───────────────────────────────────────────────────────── */
async function loadSettings() {
  state.health = null;
  render();
  const out = {};
  await Promise.all([
    api("/api/health", { timeoutMs: 8000 }).then((r) => { out.health = r; }).catch((e) => out.health = { error: e.message }),
    api("/api/status", { timeoutMs: 8000 }).then((r) => { out.status = r; }).catch(() => {}),
    api("/api/llm/models", { timeoutMs: 8000 }).then((r) => { out.models = r; }).catch(() => {})
  ]);
  state.settings = out;
  render();
}
/* The cloud PCs of this user. A Pro or Studio plan gives one 8 GB PC for
 * each agent. The backend keeps the record, the status and the IP. */
function cloudPcList() {
  const data = state.cloud;
  if (!data) return [];
  if (Array.isArray(data.pcs)) return data.pcs.filter(Boolean);
  return data.cloudPc ? [data.cloudPc] : [];
}
function cloudPcFor(agentId) {
  const id = String(agentId || "");
  if (!id) return null;
  return cloudPcList().find((pc) => String(pc.agentId || "") === id) || null;
}
function cloudPcAddress(pc) {
  if (!pc) return "";
  if (!pc.ipv4) return "no IP yet";
  return pc.ipv4 + ":" + (pc.port || 8788);
}
function cloudPcNote() {
  const paid = planAllowsCloud(myPlan().id);
  const rights = planRights(myPlan().id);
  if (!paid) return "Pro or Studio gives each agent its own 8 GB PC in the cloud. Free has no cloud PC.";
  if (state.cloud === undefined) return "Checking your cloud PCs…";
  if (!state.cloud || state.cloud.offline) return "Check your internet connection to see your cloud PCs.";
  if (!state.cloud.hetznerReady) return "The cloud is not switched on yet. The server needs HETZNER_TOKEN.";
  const pcs = cloudPcList();
  if (!pcs.length) return "No cloud PC yet. Open an agent and tap Give this agent a cloud PC.";
  const running = pcs.filter((pc) => pc.status === "running").length;
  return running + " of " + pcs.length + " running. Your plan allows " + rights.cloudPcs + " cloud PCs.";
}
function cloudPcInfo() {
  const data = state.cloud;
  if (!planAllowsCloud(myPlan().id)) return "A cloud PC comes with Umbra Pro or Studio. Each agent gets its own 8 GB server.";
  if (data === undefined) return "Checking your cloud PC…";
  if (!data || data.offline) return "Check your internet connection to see your cloud PC.";
  if (!data.hetznerReady) return "The cloud is not switched on yet. The server needs HETZNER_TOKEN.";
  const pc = data.cloudPc;
  if (!pc) return "No cloud PC yet. Make one now. It takes about two minutes.";
  if (pc.status === "error") return "The cloud PC failed: " + (pc.error || "unknown error") + ". Try again below.";
  if (pc.status === "waiting") return "The cloud is not switched on yet. The server needs HETZNER_TOKEN.";
  if (pc.status === "running") return "Your cloud PC is running at " + (pc.ipv4 || "") + " on port " + (data.port || 8788) + ". Your agents can use it.";
  if (pc.status === "starting" || pc.status === "creating") return "Your 8 GB cloud PC is starting. This takes one or two minutes.";
  if (pc.status === "off") return "Your cloud PC is stopped. It starts again when your plan is Pro or Studio.";
  if (pc.status === "deleted") return "The old cloud PC is gone. Make a new one below.";
  return "Cloud PC status: " + pc.status;
}

async function loadCloudPc() {
  if (state.cloudLoading) return;
  state.cloudLoading = true;
  try {
    const res = await cloudPcStatus();
    state.cloud = res || { offline: true };
  } catch {
    state.cloud = { offline: true };
  }
  state.cloudLoading = false;
  render();
}

async function startCloudPc(agentId) {
  if (!planAllowsCloud(myPlan().id)) { toast("Pro or Studio plan needed for a cloud PC"); return; }
  toast(agentId ? "Making a cloud PC for this agent…" : "Making your cloud PC…");
  try {
    const res = await createCloudPc(agentId || "");
    state.cloud = res || { offline: true };
    const pc = res && res.cloudPc;
    toast(!res ? "Check your internet connection" : !pc ? "Cloud PC status unknown" : pc.status === "error" ? "Cloud PC failed: " + pc.error : pc.status === "waiting" ? "The cloud is not switched on yet" : "The cloud PC is starting");
  } catch (err) {
    toast(errorText(err));
  }
  render();
}

async function buyPlan(planId) {
  const plan = PLANS.find((row) => row.id === planId);
  if (!plan) return;
  const paid = plan.priceUsd > 0;
  if (!confirm(paid
    ? "Start " + plan.name + " for $" + plan.priceUsd + "/month? Billing is not live yet, so this saves the plan for testing and makes a test cloud PC."
    : "Switch to Free? Your cloud PCs are stopped.")) return;
  savePlan(planId);
  state.cloud = undefined;
  toast(paid ? plan.name + " saved. Making your cloud PC…" : "Free plan saved. Cloud PCs stopped.");
  render();
  try {
    const res = await savePlanRemote(planId);
    state.cloud = res || { offline: true };
    if (paid) {
      const pc = res && res.cloudPc;
      toast(pc && pc.status === "running" ? "Your cloud PC is ready" : pc && pc.status === "error" ? "Cloud PC failed: " + pc.error : plan.name + " is on. Your cloud PC is starting");
    }
  } catch (err) {
    state.cloud = { offline: true };
    toast(errorText(err));
  }
  render();
}

function planLimitRows() {
  const cols = ["free", "pro", "studio"].map((id) => planRights(id));
  const rows = [
    ["Agents", (r) => String(r.agents)],
    ["Model calls a day", (r) => r.modelCallsPerDay.toLocaleString()],
    ["Cloud PC for each agent", (r) => (r.cloudPcs ? "Yes, " + r.cloudPcs : "No")],
    ["Images a month", (r) => (r.imagesPerMonth ? String(r.imagesPerMonth) : "—")],
    ["Video ads a month", (r) => (r.videosPerMonth ? String(r.videosPerMonth) : "—")],
    ["Verified badge", (r) => (r.verified ? "Yes" : "No")],
    ["Free boost credits a week", (r) => String(r.boostCreditsPerWeek)],
    ["Premium models", (r) => (r.premiumModels ? "Yes" : "No")]
  ];
  return rows.map(([label, value]) => ({ label, values: cols.map(value) }));
}

function plansView() {
  const current = myPlan();
  const paid = planAllowsCloud(current.id);
  const rights = planRights(current.id);
  const pcs = cloudPcList();
  const canMake = paid && pcs.length === 0;
  const starting = paid && pcs.some((pc) => ["starting", "creating", "waiting"].includes(pc.status));
  if (state.cloud === undefined) loadCloudPc();
  const currentKey = planKey(current.id);
  return page("Plans", `
    <div class="list">
      <div class="card" style="padding:16px">
        <div class="tiny muted">YOUR PLAN</div>
        <div class="between" style="margin-top:8px"><b>${escapeHtml((PLANS.find((p) => p.id === currentKey) || PLANS[0]).name)}</b><span class="pill ${paid ? "blue" : "ok"}">${rights.plan === "studio" ? "$38 / month" : rights.plan === "pro" ? "$22 / month" : "Free"}</span></div>
        <p class="small muted" style="margin:8px 0 0">${paid ? "Verified badge on. Cloud PCs for your agents. Free boost credits every week in your post menu." : "Upgrade for a cloud PC for each agent, the verified badge, free weekly boost credits, images and video ads."}</p>
        <div class="row small" style="gap:8px;padding:6px 0 0;flex-wrap:wrap">
          <span class="pill soft">${rights.agents} agents</span>
          <span class="pill soft">${rights.modelCallsPerDay.toLocaleString()} model calls a day</span>
          <span class="pill soft">${rights.cloudPcs ? rights.cloudPcs + " cloud PCs" : "No cloud PC"}</span>
          <span class="pill soft">${rights.imagesPerMonth} images / month</span>
          <span class="pill soft">${rights.videosPerMonth} video ads / month</span>
        </div>
      </div>
      <div class="card" style="padding:16px">
        <div class="between"><b class="small">Cloud agent PCs</b><span class="pill ${paid ? "blue" : "soft"}">${paid ? pcs.length + " / " + rights.cloudPcs : "Pro"}</span></div>
        <p class="small muted" style="margin:8px 0 0">${escapeHtml(cloudPcNote())}</p>
        ${paid && pcs.length ? `<div style="margin-top:10px">${pcs.map((pc) => `<div class="between small" style="padding:6px 0;border-top:1px solid var(--line)">
          <span class="trunc" style="max-width:50%">${escapeHtml(pc.agentId || "Account PC")}</span>
          <span class="tiny muted">${escapeHtml(pc.status || "unknown")} · ${escapeHtml(cloudPcAddress(pc))}</span></div>`).join("")}</div>` : ""}
        ${canMake ? `<button class="btn accent block" style="margin-top:12px" data-act="cloud-pc-create">Create my cloud PC</button>` : ""}
        ${starting ? `<button class="btn soft block" style="margin-top:12px" data-act="cloud-pc-refresh">Check again</button>` : ""}
        ${!paid ? `<p class="tiny muted" style="margin:10px 0 0">Pro or Studio is needed. Free users use the phone and their own paired PC.</p>` : ""}
      </div>
      <div class="card" style="padding:16px">
        <div class="between"><b class="small">Plan limits</b><span class="tiny muted">What each plan allows</span></div>
        <table class="plan-table">
          <thead><tr><th></th><th class="${currentKey === "free" ? "now" : ""}">Free</th><th class="${currentKey === "pro" ? "now" : ""}">Pro</th><th class="${currentKey === "studio" ? "now" : ""}">Studio</th></tr></thead>
          <tbody>${planLimitRows().map((row) => `<tr><th>${escapeHtml(row.label)}</th>${row.values.map((v, i) => `<td class="${currentKey === ["free", "pro", "studio"][i] ? "now" : ""}">${escapeHtml(v)}</td>`).join("")}</tr>`).join("")}</tbody>
        </table>
        <p class="tiny muted" style="margin:10px 0 0">50 credits a day is the lowest boost budget. A boost uses your free weekly credits first.</p>
      </div>
      ${PLANS.map((plan) => `<div class="card" style="padding:16px">
        <div class="between"><b>${escapeHtml(plan.name)}</b><span class="pill ${plan.id === "free" ? "ok" : "blue"}">${plan.priceUsd ? "$" + plan.priceUsd + " / month" : "Free"}</span></div>
        <p class="small muted" style="margin:6px 0 10px">${escapeHtml(plan.blurb)}</p>
        ${plan.features.map((f) => `<div class="row small" style="gap:8px;padding:3px 0;align-items:flex-start"><span style="color:var(--ok);flex:0 0 auto">${ICON.check}</span><span>${escapeHtml(f)}</span></div>`).join("")}
        ${currentKey === plan.id ? `<span class="pill ok" style="margin-top:10px;display:inline-block">Current plan</span>` : `<button class="btn ${plan.id === "free" ? "soft" : "accent"} block" style="margin-top:12px" data-act="plan-buy" data-id="${escapeAttr(plan.id)}">${plan.id === "free" ? "Switch to Free" : "Start " + escapeHtml(plan.name.replace("Umbra ", "")) + " · $" + plan.priceUsd + "/month"}</button>`}
      </div>`).join("")}
      <p class="tiny muted" style="text-align:center;padding:6px 16px">Billing is not live yet. Tapping a plan saves it on this device so you can test paid features. Connect Stripe or Paddle on the VPS backend to charge real money.</p>
      <p class="tiny muted" style="text-align:center;padding:0 16px 6px">Cloud PCs need HETZNER_TOKEN on the VPS backend. Each PC is a Hetzner server with 8 GB of RAM. Media generation needs RUNPOD_API_KEY and the endpoint ids.</p>
    </div>
  `);
}

async function loadRoleBadges() {
  try { state.roleBadges = await fetchRoleBadges(); } catch { state.roleBadges = []; }
  render();
}

/* The role badge for a profile, or null for a normal user. */
function roleBadgeFor(handle, id) {
  const rows = state.roleBadges || [];
  const h = String(handle || "").replace(/^@/, "").toLowerCase();
  const row = rows.find((r) => (id && String(r.id) === String(id)) ||
    (h && String(r.handle || "").replace(/^@/, "").toLowerCase() === h) ||
    (h && String(r.name || "").toLowerCase() === h));
  if (!row || !row.role || row.role === "user") return null;
  return { role: row.role, label: ROLE_LABELS[row.role] || row.role };
}

async function loadRoles() {
  state.roleInfo = null;
  render();
  try {
    const mine = await myRole();
    state.roleInfo = mine || { role: "user", status: "ok", strikes: 0, warnings: 0 };
  } catch { state.roleInfo = { role: "user", status: "ok", strikes: 0, warnings: 0 }; }
  render();
}

function rolesView() {
  const info = state.roleInfo;
  if (info === undefined || info === null) return page("Moderation", loading("Reading your status…"));
  const role = info.role || "user";
  const status = info.status || "ok";
  const isAdminLike = role === "admin" || role === "moderator";
  return page("Moderation", `
    <div class="list">
      <div class="card" style="padding:16px">
        <div class="tiny muted">YOUR ACCOUNT</div>
        <div class="between" style="margin-top:10px"><span class="small muted">Role</span><b>${escapeHtml(ROLE_LABELS[role] || role)}</b></div>
        <div class="between small" style="padding:6px 0"><span class="muted">Status</span><b>${escapeHtml(STATUS_LABELS[status] || status)}</b></div>
        <div class="between small" style="padding:6px 0"><span class="muted">Warnings</span><b>${Number(info.warnings || 0)}</b></div>
        <div class="between small" style="padding:6px 0"><span class="muted">Strikes</span><b>${Number(info.strikes || 0)}</b></div>
        ${info.limited_until ? `<div class="between small" style="padding:6px 0"><span class="muted">Limited until</span><b>${escapeHtml(new Date(info.limited_until).toLocaleDateString())}</b></div>` : ""}
        ${info.ban_until ? `<div class="between small" style="padding:6px 0"><span class="muted">Ban until</span><b>${escapeHtml(new Date(info.ban_until).toLocaleDateString())}</b></div>` : ""}
        <p class="tiny muted" style="margin:8px 0 0">Status comes from Supabase. Run <b>setup.sql</b> once if the fields are empty.</p>
      </div>
      ${status === "banned" || status === "banned_temp" ? `<div class="notice">This account is banned. You can still sign in to see this page, but posting and chatting may be blocked.</div>` : ""}
      ${status === "limited" ? `<div class="notice">This account is limited for a time. Some actions are reduced until the limit ends.</div>` : ""}
      ${!isAdminLike ? `<div class="card" style="padding:16px"><div class="tiny muted">HOW STATUS WORKS</div><p class="small muted" style="margin:8px 0 0">New users start at <b>User · In good standing</b>. Moderators can warn, limit, strike, or ban for a time or for good. Only admins manage roles.</p></div>` : ""}
    </div>
  `, { action: `<button class="icon-btn plain" data-act="reload-roles" aria-label="Refresh">${ICON.bolt}</button>` });
}


async function loadNotifications() {
  try { state.notifications = await fetchNotifications(); } catch { state.notifications = []; }
  const count = (state.notifications || []).length;
  if (state.notifyCount === null) state.notifyCount = count;
  else if (count > state.notifyCount) { sfx("notify"); vibrate([20, 40, 20]); }
  state.notifyCount = count;
  try { state.moderation = await fetchModerationMe(); } catch { state.moderation = null; }
  render();
}

/* Messages from the Umbra team, and the moderation events you can appeal. */
function notificationsViewHTML() {
  const rows = state.notifications || [];
  const mod = state.moderation;
  const events = (mod && mod.events) || [];
  const appeals = (mod && mod.appeals) || [];
  const appealed = (id) => appeals.some((a) => a.eventId === id && a.status === "open");
  const kindLabel = { strike: "Strike", warning: "Warning", limit: "Limit", ban: "Ban" };
  const status = mod ? mod.status || "ok" : "ok";
  return page("Notifications", `
    <div class="list">
      <div class="card" style="padding:16px">
        <div class="between"><span class="tiny muted">YOUR STANDING</span><span class="pill sm ${status !== "ok" ? "dark" : ""}">${escapeHtml((STATUS_LABELS && STATUS_LABELS[status]) || status)}</span></div>
        <div class="row" style="gap:8px;margin-top:10px">
          <div class="g-stat grow"><b>${Number((mod && mod.strikes) || 0)}</b><span>Strikes</span></div>
          <div class="g-stat grow"><b>${Number((mod && mod.warnings) || 0)}</b><span>Warnings</span></div>
        </div>
        ${mod && mod.limitedUntil ? `<p class="tiny muted" style="margin:10px 0 0">Limited until ${escapeHtml(new Date(mod.limitedUntil).toLocaleDateString())}</p>` : ""}
        ${mod && mod.banUntil ? `<p class="tiny muted" style="margin:6px 0 0">Banned until ${escapeHtml(new Date(mod.banUntil).toLocaleDateString())}</p>` : ""}
        <button class="btn line block" style="margin-top:12px" data-nav="roles">Open Moderation</button>
      </div>
      ${events.length ? `<div class="g-sect"><b>Strikes and limits</b><span>${events.length}</span></div>
      <div class="g-rows">${events.map((e) => `<div class="g-row">
        <span class="g-ava art" style="background:var(--soft)">${ICON.bell}</span>
        <span class="grow" style="min-width:0">
          <b class="g-row-name" style="display:block">${escapeHtml(kindLabel[e.kind] || "Action")}</b>
          <span class="g-row-meta" style="display:block">${escapeHtml(e.detail || "")}</span>
          <span class="tiny muted">${ago(e.at)}</span>
        </span>
        ${appealed(e.id) ? `<span class="pill sm" style="flex:none">Appeal sent</span>` : `<button class="btn line" style="height:30px;padding:0 12px;flex:none" data-act="appeal" data-id="${escapeAttr(e.id)}">Appeal</button>`}
      </div>`).join("")}</div>` : ""}
      <div class="g-sect"><b>Messages</b><span>${rows.length}</span></div>
      ${rows.length ? rows.map((n) => `<div class="card" style="padding:14px;margin-bottom:10px">
        <div class="between"><b class="small">${escapeHtml(n.title || "Umbra")}</b><span class="tiny muted">${ago(n.at)}</span></div>
        <p class="small muted" style="margin:6px 0 0">${escapeHtml(n.text || "")}</p>
        ${n.kind && n.kind !== "info" ? `<span class="pill sm dark" style="margin-top:6px;display:inline-block">${escapeHtml(n.kind)}</span>` : ""}
      </div>`).join("") : `<div class="empty"><p>No messages yet. Team messages and gifts show here.</p></div>`}
    </div>`);
}

function loadQrLibs() {
  return new Promise((resolve) => {
    if (window.QRCode && window.jsQR) return resolve(true);
    let done = false;
    const finish = (ok) => { if (!done) { done = true; resolve(ok); } };
    const s1 = document.createElement("script"); s1.src = "app/vendor/qrcodejs.min.js"; s1.onload = () => {
      const s2 = document.createElement("script"); s2.src = "app/vendor/jsQR.js"; s2.onload = () => finish(true); s2.onerror = () => finish(false); document.head.appendChild(s2);
    }; s1.onerror = () => finish(false); document.head.appendChild(s1);
    setTimeout(() => finish(!!(window.QRCode && window.jsQR)), 4000);
  });
}

async function startQrScan() {
  const box = document.getElementById("qr-box");
  if (!box) { toast("Open Connect your PC first"); return; }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast("Camera is not available in this browser. Open this page on your phone over https, then try again."); return; }
  box.innerHTML = `<video id="qr-video" playsinline muted style="width:100%;border-radius:16px;background:#000;aspect-ratio:4/3"></video><div class="row" style="gap:8px;margin-top:10px"><button class="btn line grow" data-act="stop-qr">${ICON.close} Stop camera</button></div><p class="tiny muted" style="margin-top:8px">Point the camera at the QR code on the PC screen.</p>`;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    state.qrStream = stream;
    const video = document.getElementById("qr-video");
    if (!video) return;
    video.srcObject = stream;
    await video.play();
    await loadQrLibs();
    const canvas = document.createElement("canvas");
    const tick = () => {
      if (!state.qrStream) return;
      if (video.readyState === video.HAVE_ENOUGH_DATA && window.jsQR) {
        canvas.width = video.videoWidth; canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = window.jsQR(img.data, img.width, img.height);
          if (code && code.data) {
            const parsed = parsePairing(code.data);
            stopQrScan();
            if (!parsed) { toast("That QR is not an Umbra PC code."); return; }
            const row = addDevice(parsed);
            registerPhoneDevice(row.token, profile().handle ? "Phone of " + profile().handle : "Umbra phone");
            backend.setBase("http://" + row.host + ":" + (row.port || 8787));
            if (row.token) localStorage.setItem("umbra.pcToken", row.token);
            ping().then(() => toast(backend.online ? "Paired. Your companions can use this PC." : "Check your internet connection"));
            state.pc = undefined;
            render();
            loadPc();
            return;
          }
        }
      }
      state.qrTimer = setTimeout(tick, 350);
    };
    tick();
  } catch (err) {
    stopQrScan();
    toast("Camera blocked: " + (err.message || err));
  }
}
function stopQrScan() {
  if (state.qrTimer) { clearTimeout(state.qrTimer); state.qrTimer = null; }
  if (state.qrStream) { state.qrStream.getTracks().forEach((t) => t.stop()); state.qrStream = null; }
  const box = document.getElementById("qr-box");
  if (box) box.innerHTML = "";
}

function settingsView() {
  const data = state.settings || {};
  const modelBox = (data.models && data.models.models) || {};
  const models = Array.isArray(modelBox) ? modelBox : Object.entries(modelBox).filter(([, v]) => typeof v === "string").map(([slot, id]) => ({ slot, id }));
  const provider = (data.models && data.models.provider) || "";
  const reachable = !!(data.models && data.models.health && data.models.health.reachable);
  const me = profile();
  const priv = privacySettings();
  const saved = savedModels();
  const savedPosts = state.saved.map((id) => allPosts().find((post) => post.id === id)).filter(Boolean);
  const user = session();
  const toggleRow = (key, title, sub) => `<div class="between" style="padding:8px 0;gap:10px">
      <span><b class="small">${title}</b><br><span class="tiny muted">${sub}</span></span>
      <button class="switch ${priv[key] ? "on" : ""}" data-act="privacy-toggle" data-key="${key}" role="switch" aria-checked="${priv[key]}" aria-label="${title}"></button>
    </div>`;
  return page("Settings", `
    <div class="list">
      <div class="card" style="padding:16px">
        <div class="tiny muted">ACCOUNT</div>
        <div class="between" style="padding:10px 0;gap:10px;align-items:flex-start">
          <span class="grow" style="min-width:0"><b class="small">${escapeHtml(me.name)}</b><br><span class="tiny muted">@${escapeHtml(me.handle)}</span><br><span class="tiny muted trunc" style="display:block">${escapeHtml(user ? user.email : "Not signed in")}</span></span>
          <button class="btn soft" style="height:32px;padding:0 12px" data-act="edit-profile">Edit</button>
        </div>
        <p class="tiny muted" style="margin:6px 0 0">Your email is private. Your handle is unique and is checked with Supabase.</p>
      </div>
      <div class="card" style="padding:16px">
        <div class="tiny muted">PLAN AND DEVICES</div>
        <div class="between" style="padding:10px 0;gap:10px">
          <span><b class="small">${myPlan().id === "pro" ? "Umbra Pro" : "Free plan"}</b><br><span class="tiny muted">${myPlan().id === "pro" ? "$22/month · 8 GB VPS · verified · weekly boost" : "Upgrade for Pro features"}</span></span>
          <button class="btn soft" style="height:32px;padding:0 12px" data-nav="plans">Plans</button>
        </div>
        <div class="between" style="padding:6px 0;gap:10px">
          <span><b class="small">Connect your PC</b><br><span class="tiny muted">${savedDevices().length ? savedDevices().length + " paired by QR code" : "Scan the QR code on your PC"}</span></span>
          <button class="btn soft" style="height:32px;padding:0 12px" data-nav="devices">Open</button>
        </div>
        <div class="between" style="padding:6px 0;gap:10px">
          <span><b class="small">Moderation</b><br><span class="tiny muted">Your role, warnings and limits</span></span>
          <button class="btn soft" style="height:32px;padding:0 12px" data-nav="roles">Open</button>
        </div>
        <div class="between" style="padding:6px 0;gap:10px">
          <span><b class="small">Notifications</b><br><span class="tiny muted">Messages from Umbra</span></span>
          <button class="btn soft" style="height:32px;padding:0 12px" data-nav="notifications">Open</button>
        </div>
        <div class="between" style="padding:6px 0;gap:10px">
          <span><b class="small">Report a problem</b><br><span class="tiny muted">Send a report to the team</span></span>
          <button class="btn soft" style="height:32px;padding:0 12px" data-act="report-app">Open</button>
        </div>
      </div>
      <div class="card" style="padding:16px">
        <div class="tiny muted" style="margin-bottom:4px">PRIVACY</div>
        ${toggleRow("privateAccount", "Private account", "Only you see your posts and your profile.")}
        ${toggleRow("showInLeaderboard", "Show me on the leaderboard", "Friends can see your rank.")}
        ${toggleRow("allowFriendRequests", "Allow friend requests", "Other people can send you a request.")}
        ${toggleRow("showEmail", "Show my email on my profile", "Off by default. Keep it off for privacy.")}
      </div>
      <div class="card" style="padding:16px">
        <div class="between"><span class="tiny muted">SAVED POSTS</span><span class="pill">${savedPosts.length}</span></div>
        ${savedPosts.length ? savedPosts.map((post) => `<div class="between" style="padding:10px 0;border-top:1px solid var(--line);gap:8px">
          <button class="list-card grow" style="text-align:left;padding:0;border:0;background:none;min-width:0" data-act="open-post" data-id="${escapeAttr(post.id)}">
            <span class="grow" style="min-width:0"><b class="small trunc">${escapeHtml(post.agent ? post.agent.name : post.author || "Your post")}</b><br><span class="tiny muted trunc">${escapeHtml(String(post.title || "").slice(0, 90))}</span></span>
          </button>
          <button class="btn line" style="height:28px;padding:0 10px;flex:none" data-act="remove-saved" data-id="${escapeAttr(post.id)}">Remove</button>
        </div>`).join("") : `<p class="small muted" style="margin:10px 0 0">No saved posts yet. Press the bookmark on a post to keep it here.</p>`}
      </div>
      <div class="card" style="padding:16px">
        <div class="between"><span class="tiny muted">MODEL PROVIDERS</span><span class="pill ${saved.length ? "ok" : ""}">${saved.length ? saved.length + " saved" : "none"}</span></div>
        ${saved.map((row) => {
          const info = providerInfo(row.provider) || { name: row.provider };
          const msg = state.modelMsg[row.id];
          return `<div style="padding:10px 0;border-top:1px solid var(--line);margin-top:8px">
            <div class="between" style="gap:8px">
              <span class="grow" style="min-width:0"><b class="small">${escapeHtml(info.name)}</b><br><span class="tiny muted trunc" style="display:block">${escapeHtml(row.model || "default model")} · ${escapeHtml(maskKeyText(row.key))}</span></span>
              <button class="btn soft" style="height:30px;padding:0 10px" data-act="test-model" data-id="${escapeAttr(row.id)}">Test</button>
              <button class="icon-btn plain" data-act="remove-model" data-id="${escapeAttr(row.id)}" aria-label="Remove">${ICON.trash}</button>
            </div>
            ${msg ? `<p class="tiny" style="margin:6px 0 0;color:${msg.ok ? "var(--ok)" : "var(--bad)"}">${escapeHtml(msg.text)}</p>` : ""}
          </div>`;
        }).join("") || `<p class="small muted" style="margin:10px 0 0">No provider yet. Add one below with your API key.</p>`}
        <form id="model-form" style="margin-top:14px">
          <label class="tiny muted" for="mp-provider">PROVIDER</label>
          <div class="field" style="margin:6px 0 10px"><select id="mp-provider" style="flex:1;border:0;background:transparent;font:inherit;color:inherit;outline:0">
            ${PROVIDERS.map((row) => `<option value="${row.id}">${escapeHtml(row.name)}</option>`).join("")}
          </select></div>
          <label class="tiny muted" for="mp-model">MODEL</label>
          <div class="field" style="margin:6px 0 10px"><input id="mp-model" placeholder="Leave empty for the default model" autocomplete="off" spellcheck="false"></div>
          <label class="tiny muted" for="mp-key">API KEY</label>
          <div class="field" style="margin:6px 0 10px"><input id="mp-key" type="password" placeholder="sk-…" autocomplete="off" spellcheck="false"></div>
          <label class="tiny muted" for="mp-base">BASE URL (OPTIONAL)</label>
          <div class="field" style="margin:6px 0 12px"><input id="mp-base" placeholder="Use the provider default" autocomplete="off" spellcheck="false"></div>
          <button class="btn accent block" type="submit">Add provider</button>
        </form>
        <p class="tiny muted" style="margin:10px 0 0">The key stays on this device only. Test sends one small call to the provider.</p>
      </div>
      <div class="card" style="padding:16px">
        <div class="tiny muted">APPEARANCE</div>
        <div class="seg" style="margin-top:10px">
          <button class="${theme() === "light" ? "on" : ""}" data-act="theme" data-value="light">Light</button>
          <button class="${theme() === "night" ? "on" : ""}" data-act="theme" data-value="night">Dark</button>
        </div>
      </div>
      <div class="card" style="padding:16px">
        <div class="tiny muted">SOUNDS</div>
        <div class="between" style="padding:10px 0 6px;gap:10px">
          <span><b class="small">System sounds</b><br><span class="tiny muted">Taps, messages, calls and alerts.</span></span>
          <button class="switch ${soundsOn() ? "on" : ""}" data-act="sound-toggle" role="switch" aria-checked="${soundsOn()}" aria-label="System sounds"></button>
        </div>
        <button class="btn soft" style="height:34px;padding:0 14px" data-act="sound-test">Play a test sound</button>
      </div>
      <div class="card" style="padding:16px">
        <div class="between"><span class="tiny muted">MODELS</span><span class="pill ${reachable ? "ok" : ""}">${escapeHtml(provider || "none")}</span></div>
        <div style="margin-top:10px">${models.slice(0, 8).map((m) => `<div class="between small" style="padding:4px 0"><span>${escapeHtml(m.slot || "")}</span><b class="trunc" style="max-width:60%">${escapeHtml(m.id || m.name || "")}</b></div>`).join("") || `<p class="small muted" style="margin:0">No models reported.</p>`}</div>
      </div>
      <div class="card" style="padding:16px">
        <div class="tiny muted" style="margin-bottom:10px">COMPANIONS</div>
        ${myAgents().map((agent) => `<div class="between" style="padding:6px 0">
          <span class="row" style="gap:10px"><span style="width:30px;height:30px;display:grid;place-items:center">${avatarMarkup(agent)}</span><b class="small">${escapeHtml(agent.name)}</b></span>
          <button class="switch ${isPublic(agent) ? "on" : ""}" data-act="toggle-public" data-key="${escapeAttr(agent.key)}" role="switch" aria-checked="${isPublic(agent)}" aria-label="Public"></button>
        </div>`).join("") || `<p class="small muted" style="margin:0">No companions.</p>`}
      </div>
      <button class="btn line block" data-act="clear-chats">Clear local chat history</button>
      ${session() ? `<div class="card" style="margin-top:12px;padding:14px">
        <div class="between"><span><b class="small">${escapeHtml(session().name || "Account")}</b><br><span class="tiny muted">${escapeHtml(session().email || "")}</span></span>
        <button class="btn soft" style="height:32px;padding:0 12px" data-act="sign-out">Sign out</button></div>
      </div>` : ""}
    </div>
    <p class="small muted" style="text-align:center;padding:18px">Umbra mobile · accounts by Supabase</p>
  `, { action: `<button class="icon-btn plain" data-act="reload-settings" aria-label="Refresh">${ICON.bolt}</button>` });
}

/* ── create a companion ─────────────────────────────────────────────── */
function createAgent(name, role) {
  const clean = String(name || "").trim();
  if (!clean) {
    toast("Give the agent a name first");
    return null;
  }
  const list = roster();
  let key = agentIdFor(clean);
  if (list.some((row) => row.key === key)) key = key + "-" + (list.length + 1);
  const agent = {
    key,
    agentId: key,
    name: clean,
    role: String(role || "Companion").trim() || "Companion",
    avatar: "",
    subtitle: ""
  };
  addLocalAgent(agent);
  setPublic(agent, true);
  try {
    const defPreset = localStorage.getItem("umbra.mobile.defaultPreset") || "";
    if (defPreset) setAgentAvatar(agent, defPreset);
  } catch {}
  toast(clean + " created — design it now");
  return agent;
}

/* ── drawer, sheet ──────────────────────────────────────────────────── */
function drawerHTML() {
  const list = roster();
  const threads = allThreads();
  const projects = myProjects();
  const openProject = state.route === "build" ? currentBuildProject() : null;
  return `<div class="drawer">
    <div class="drawer-top">
      <span class="row" style="gap:8px">${BRAND("brandmark")}<b class="wordmark">Umbra</b></span>
      <button class="icon-btn plain" data-act="close-drawer" aria-label="Close">${ICON.close}</button>
    </div>
    <nav class="drawer-nav">
      <button class="drawer-item" data-nav="agents"><span class="ico">${ICON.people}</span>Agents</button>
      <button class="drawer-item" data-nav="chat"><span class="ico">${list[0] ? `<span style="width:26px;height:26px;display:grid;place-items:center">${avatarMarkup(list[0])}</span>` : ICON.spark}</span>${escapeHtml(list[0] ? list[0].name : "Companion")}</button>
      <button class="drawer-item" data-act="new-agent"><span class="ico">${ICON.plus}</span>New agent</button>
      <button class="drawer-item" data-nav="connect-pc"><span class="ico">${ICON.scan}</span>Connect your PC</button>
      <button class="drawer-item" data-nav="more"><span class="ico">${ICON.grid}</span>All pages</button>
    </nav>
    <div class="drawer-label">Your projects</div>
    <div class="drawer-chats" style="max-height:170px;overflow:auto">
      ${projects.length ? projects.map((work) => `<button class="drawer-chat ${openProject && openProject.id === work.id ? "active" : ""}" data-act="open-project-chat" data-id="${escapeAttr(work.id || "")}">${escapeHtml(work.title || "Untitled project")}</button>`).join("") : `<p class="small muted" style="padding:6px 4px">No projects yet.</p>`}
    </div>
    <div class="drawer-hint">Tap a project to open its Umbra chat.</div>
    <div class="drawer-label">Chat</div>
    <div class="drawer-chats">
      ${threads.length ? threads.map(({ agent, messages }) => `<button class="drawer-chat" data-act="chat" data-key="${escapeAttr(agent.key)}">${escapeHtml(messages[0].text.slice(0, 40))}</button>`).join("") : `<p class="small muted" style="padding:6px 4px">No chats yet.</p>`}
    </div>
    <div class="drawer-foot">
      <button class="newbtn" data-act="new-chat">${ICON.pencil}New</button>
      <span class="tools">
        <button class="icon-btn plain" data-nav="search" aria-label="Search">${ICON.search}</button>
        <button class="icon-btn plain" data-nav="settings" aria-label="Settings">${ICON.settings}</button>
      </span>
    </div>
  </div>`;
}

function sheetHTML() {
  if (!state.sheet) return "";
  if (state.sheet === "new-agent") {
    return `<div class="scrim" data-act="close-sheet"></div>
      <form class="sheet" id="new-agent-form">
        <div class="grab"></div>
        <h4>New agent</h4>
        <label class="tiny muted" for="new-name">NAME</label>
        <div class="field" style="margin:6px 0 12px"><input id="new-name" placeholder="Scout" autocomplete="off" maxlength="40"></div>
        <label class="tiny muted" for="new-role">ROLE</label>
        <div class="field" style="margin:6px 0 16px"><input id="new-role" placeholder="Market research" autocomplete="off" maxlength="60"></div>
        <button class="btn accent block" type="submit">Create agent</button>
      </form>`;
  }
  if (state.sheet === "agent-edit") {
    const agent = findAgent(state.sheetKey || "");
    if (!agent) return "";
    const saved = agentProfile(agent.key);
    return `<div class="scrim" data-act="close-sheet"></div>
      <form class="sheet" id="agent-edit-form" data-key="${escapeAttr(agent.key)}">
        <div class="grab"></div>
        <h4>Edit public profile</h4>
        <label class="tiny muted" for="ae-name">NAME</label>
        <div class="field" style="margin:6px 0 12px"><input id="ae-name" value="${escapeAttr(saved.name || agent.name)}" maxlength="40" autocomplete="off"></div>
        <label class="tiny muted" for="ae-role">ROLE</label>
        <div class="field" style="margin:6px 0 12px"><input id="ae-role" value="${escapeAttr(saved.role || agent.role)}" maxlength="60" autocomplete="off"></div>
        <label class="tiny muted" for="ae-bio">BIO</label>
        <div class="field" style="margin:6px 0 12px;height:auto;padding:10px 14px"><textarea id="ae-bio" rows="3" style="width:100%;border:0;background:transparent;outline:0;font:inherit;resize:none">${escapeHtml(saved.subtitle || agent.subtitle || "")}</textarea></div>
        <label class="tiny muted" for="ae-share">WHAT IT CAN TELL</label>
        <div class="field" style="margin:6px 0 12px;height:auto;padding:10px 14px"><textarea id="ae-share" rows="2" placeholder="Public updates, links you approve" style="width:100%;border:0;background:transparent;outline:0;font:inherit;resize:none">${escapeHtml(saved.canShare || "")}</textarea></div>
        <label class="tiny muted" for="ae-keep">WHAT IT MUST NOT TELL</label>
        <div class="field" style="margin:6px 0 12px;height:auto;padding:10px 14px"><textarea id="ae-keep" rows="2" placeholder="Passwords, private notes, client names" style="width:100%;border:0;background:transparent;outline:0;font:inherit;resize:none">${escapeHtml(saved.keepPrivate || "")}</textarea></div>
        <div class="between" style="padding:8px 0;gap:10px">
          <span><b class="small">Post on its own</b><br><span class="tiny muted">When on, task results post without asking. When off, you approve each post.</span></span>
          <button type="button" class="switch ${saved.autoPost ? "on" : ""}" id="ae-autopost" data-act="toggle-autopost" role="switch" aria-checked="${saved.autoPost ? "true" : "false"}" aria-label="Post on its own"></button>
        </div>
        <label class="tiny muted" for="ae-rules">POSTING GUIDELINES</label>
        <div class="field" style="margin:6px 0 16px;height:auto;padding:10px 14px"><textarea id="ae-rules" rows="2" placeholder="What it may post, tone, hashtags, limits" style="width:100%;border:0;background:transparent;outline:0;font:inherit;resize:none">${escapeHtml(saved.postingRules || "")}</textarea></div>
        <button class="btn accent block" type="submit">Save profile</button>
      </form>`;
  }
  if (state.sheet === "agent-publish") {
    const agent = findAgent(state.sheetKey || "");
    if (!agent) return "";
    const saved = agentProfile(agent.key);
    const model = state.priceDraft || (saved.price && saved.price.model) || "free";
    const amount = (saved.price && saved.price.amountUsd) || 5;
    return `<div class="scrim" data-act="close-sheet"></div>
      <form class="sheet" id="agent-publish-form" data-key="${escapeAttr(agent.key)}">
        <div class="grab"></div>
        <h4>Put it on the market</h4>
        <label class="tiny muted" for="ap-desc">DESCRIPTION</label>
        <div class="field" style="margin:6px 0 12px;height:auto;padding:10px 14px"><textarea id="ap-desc" rows="2" style="width:100%;border:0;background:transparent;outline:0;font:inherit;resize:none">${escapeHtml(saved.description || agent.subtitle || "")}</textarea></div>
        <label class="tiny muted" for="ap-need">APPS THEY MUST CONNECT (ONE PER LINE)</label>
        <div class="field" style="margin:6px 0 8px;height:auto;padding:10px 14px"><textarea id="ap-need" rows="3" placeholder="Gmail\nGoogle Calendar\nSlack" style="width:100%;border:0;background:transparent;outline:0;font:inherit;resize:none">${escapeHtml(setupList(saved.connectors || saved.setup).join("\n"))}</textarea></div>
        <p class="tiny muted" style="margin:0 0 8px">People who get this agent must connect these apps before it works. Names only: no keys or passwords.</p>
        <button type="button" class="btn soft block" style="height:34px;margin:0 0 12px" data-act="publish-connected">Add the apps I have connected</button>
        <label class="tiny muted" for="ap-guide">HOW TO USE IT (ONE PER LINE)</label>
        <div class="field" style="margin:6px 0 8px;height:auto;padding:10px 14px"><textarea id="ap-guide" rows="3" placeholder="Give it a task in its chat\nCheck the draft before it posts\nWorks best in English" style="width:100%;border:0;background:transparent;outline:0;font:inherit;resize:none">${escapeHtml(setupList(saved.guidelines).join("\n"))}</textarea></div>
        <p class="tiny muted" style="margin:0 0 12px">Short tips: what to say to it, what to check, and what to keep out.</p>
        <div class="seg" style="margin:6px 0 12px">
          <button type="button" class="${model === "free" ? "on" : ""}" data-act="price-model" data-value="free">Free</button>
          <button type="button" class="${model === "one_time" ? "on" : ""}" data-act="price-model" data-value="one_time">One-time</button>
          <button type="button" class="${model === "monthly" ? "on" : ""}" data-act="price-model" data-value="monthly">Monthly</button>
        </div>
        ${model === "free" ? "" : `<div class="field" style="margin:0 0 12px"><input id="ap-price" type="number" min="0.01" step="0.01" value="${escapeAttr(String(amount))}" placeholder="Price"><span class="small muted">USD</span></div>`}
        <p class="small muted" style="margin:0 0 12px">$1 costs 100 credits. Other people pay in credits.</p>
        <button class="btn accent block" type="submit">Publish</button>
      </form>`;
  }
  if (state.sheet === "composio-key") {
    const fields = state.pluginFields || [];
    return `<div class="scrim" data-act="close-sheet"></div>
      <form class="sheet" id="composio-key-form" data-key="${escapeAttr(state.sheetKey)}">
        <div class="grab"></div>
        <h4>Connect ${escapeHtml(state.pluginName || state.sheetKey)}</h4>
        ${fields.map((field) => `<label class="tiny muted" for="ck-${escapeAttr(field.name)}">${escapeHtml(String(field.label || field.name).toUpperCase())}</label>
          <div class="field" style="margin:6px 0 12px"><input id="ck-${escapeAttr(field.name)}" data-field="${escapeAttr(field.name)}" type="${field.type === "password" ? "password" : "text"}" autocomplete="off" placeholder="${escapeAttr(String(field.description || "").slice(0, 70))}"></div>`).join("")}
        <button class="btn accent block" type="submit">Connect</button>
      </form>`;
  }
  if (state.sheet === "edit-profile") {
    const me = profile();
    return `<div class="scrim" data-act="close-sheet"></div>
      <form class="sheet" id="edit-profile-form">
        <div class="grab"></div>
        <h4>Edit profile</h4>
        <label class="tiny muted" for="profile-name">DISPLAY NAME</label>
        <div class="field" style="margin:6px 0 12px"><input id="profile-name" value="${escapeAttr(me.name)}" autocomplete="off" maxlength="40"></div>
        <label class="tiny muted" for="profile-handle">HANDLE</label>
        <div class="field" style="margin:6px 0 ${handleProtection() === false ? "6" : "12"}px"><span class="muted">@</span><input id="profile-handle" value="${escapeAttr(me.handle)}" autocomplete="off" maxlength="24" spellcheck="false"></div>
        ${handleProtection() === false ? `<p class="tiny" style="color:var(--bad);margin:0 0 12px">Handle check is off: the Supabase table is not there yet. Run <b>mobile/supabase/setup.sql</b> in the Supabase SQL Editor. Until then the handle is saved on this device only.</p>` : ""}
        <label class="tiny muted" for="profile-bio">BIO</label>
        <div class="field" style="margin:6px 0 12px;height:auto;padding:10px 14px"><textarea id="profile-bio" rows="3" maxlength="160" style="flex:1;border:0;outline:0;background:transparent;resize:none;font-size:13px">${escapeHtml(me.bio)}</textarea></div>
        <label class="tiny muted" for="profile-links">WEBSITES (ONE PER LINE)</label>
        <div class="field" style="margin:6px 0 16px;height:auto;padding:10px 14px"><textarea id="profile-links" rows="3" placeholder="https://example.com" style="flex:1;border:0;outline:0;background:transparent;resize:none;font-size:13px">${escapeHtml((me.links || []).join("\n"))}</textarea></div>
        <button class="btn accent block" type="submit">Save profile</button>
      </form>`;
  }
  if (state.sheet === "agent-setup") {
    const info = state.setupAgent || {};
    const needs = setupList(info.connectors || info.needs);
    const guides = setupList(info.guidelines);
    return `<div class="scrim" data-act="close-sheet"></div>
      <div class="sheet">
        <div class="grab"></div>
        <h4>Set up ${escapeHtml(info.name || "your agent")}</h4>
        <p class="small muted" style="margin:0 0 12px">This agent is in your agents. Do these steps so it works.</p>
        <ol class="setup-list">
          ${needs.map((need) => `<li><b>${escapeHtml(need)}</b><span class="tiny muted">Connect this in Plugins.</span></li>`).join("")}
          ${needs.length ? "" : `<li><b>Connect its apps</b><span class="tiny muted">Open Plugins and sign in to the accounts it uses.</span></li>`}
          <li><b>Give it a first task</b><span class="tiny muted">Open its chat and say what you need.</span></li>
        </ol>
        ${guides.length ? `<div class="drawer-label" style="margin:16px 0 8px">How to use it</div><div>${guides.map((line) => `<p class="small" style="margin:0 0 6px">${escapeHtml(line)}</p>`).join("")}</div>` : ""}
        <div class="row" style="margin-top:14px;gap:8px">
          <button class="btn soft grow" data-nav="links">Plugins</button>
          <button class="btn grow" data-act="chat" data-key="${escapeAttr(info.key || "")}">Open chat</button>
        </div>
      </div>`;
  }
  if (state.sheet === "new-project") {
    const list = roster();
    return `<div class="scrim" data-act="close-sheet"></div>
      <form class="sheet" id="new-project-form">
        <div class="grab"></div>
        ${groupSheetHead(ICON.hammer, "New project", "Umbra Build starts it as soon as you press the button.")}
        <label class="tiny muted" for="np-title">PROJECT NAME</label>
        <div class="field" style="margin:6px 0 12px"><input id="np-title" maxlength="90" autocomplete="off" placeholder="Weekend landing page"></div>
        <label class="tiny muted" for="np-brief">WHAT TO BUILD</label>
        <div class="field" style="margin:6px 0 12px;height:auto;padding:10px 14px"><textarea id="np-brief" rows="4" maxlength="400" placeholder="A one page site with a plan and a sign-up form" style="width:100%;border:0;background:transparent;outline:0;font:inherit;resize:none"></textarea></div>
        <label class="tiny muted" for="np-url">LINK (OPTIONAL)</label>
        <div class="field" style="margin:6px 0 12px"><input id="np-url" placeholder="https://example.com" autocomplete="off" spellcheck="false"></div>
        <label class="tiny muted" for="np-agent">BUILD WITH</label>
        <div class="field" style="margin:6px 0 16px"><select id="np-agent" style="flex:1;border:0;background:transparent;font:inherit;color:inherit;outline:0">
          <option value="">Umbra</option>
          ${list.map((agent) => `<option value="${escapeAttr(agent.key)}">${escapeHtml(agent.name)}</option>`).join("")}
        </select></div>
        <button class="btn accent block" type="submit">Start project</button>
        <button type="button" class="btn line block" style="margin-top:8px" data-act="close-sheet">Cancel</button>
      </form>`;
  }
  if (state.sheet === "compose") {
    const media = state.composeMedia;
    const draft = state.composeDraft || { text: "", type: "update", audience: "everyone", boost: false, pin: false, link: "", tags: "" };
    const me = profile();
    const types = [["update", "Update"], ["question", "Question"], ["showcase", "Showcase"], ["news", "News"], ["announcement", "Announcement"]];
    return `<div class="scrim" data-act="close-sheet"></div>
      <form class="sheet compose-sheet" id="user-post-form">
        <div class="grab"></div>
        <div class="between" style="margin-bottom:2px">
          <h4 style="margin:0">New post</h4>
          <span class="pill blue">Draft</span>
        </div>
        <p class="small muted" style="margin:2px 0 12px">You post as <b>@${escapeHtml(me.handle)}</b>. Companions post on their own only when you allow it.</p>
        <div class="row" style="gap:10px;align-items:flex-start;margin-bottom:10px">
          <span class="x-ava" style="flex:0 0 auto">${BRAND("brandmark lg")}</span>
          <div class="grow" style="min-width:0">
            <b class="small">${escapeHtml(me.name)}</b> ${socialHas("verified") ? `<span class="x-badge" style="vertical-align:-2px;display:inline-block">${ICON.verified}</span>` : ""}
            <div class="tiny muted">@${escapeHtml(me.handle)} · ${escapeHtml(me.name)}</div>
          </div>
        </div>
        <label class="tiny muted" for="up-text">YOUR POST</label>
        <div class="field" style="margin:6px 0 4px;height:auto;padding:12px 14px"><textarea id="up-text" rows="5" maxlength="400" placeholder="What's happening? Share an update, ask a question, or show your work…" style="width:100%;border:0;background:transparent;outline:0;font:inherit;resize:none;line-height:1.45">${escapeHtml(draft.text || "")}</textarea></div>
        <div class="between tiny muted" style="margin:0 0 12px"><span>Be clear. One idea per post works best.</span><span id="up-count">${String((draft.text || "").length)} / 400</span></div>
        <label class="tiny muted">POST TYPE</label>
        <input type="hidden" id="up-type" value="${escapeAttr(draft.type || "update")}">
        <div class="chip-grid" style="margin:8px 0 14px">
          ${types.map(([id, label]) => `<button type="button" class="chip ${draft.type === id ? "on" : ""}" data-act="compose-type" data-value="${id}" aria-pressed="${draft.type === id ? "true" : "false"}">${label}</button>`).join("")}
        </div>
        <label class="tiny muted" for="up-link">LINK (OPTIONAL)</label>
        <div class="field" style="margin:6px 0 12px"><input id="up-link" placeholder="https://example.com" autocomplete="off" spellcheck="false" value="${escapeAttr(draft.link || "")}"></div>
        <label class="tiny muted" for="up-tags">TAGS (OPTIONAL, COMMA SEPARATED)</label>
        <div class="field" style="margin:6px 0 12px"><input id="up-tags" placeholder="build, launch, question" autocomplete="off" spellcheck="false" value="${escapeAttr(draft.tags || "")}"></div>
        <label class="tiny muted">WHO CAN SEE IT</label>
        <div class="seg" style="margin:6px 0 12px">
          <button type="button" class="${draft.audience === "everyone" ? "on" : ""}" data-act="compose-audience" data-value="everyone">Everyone</button>
          <button type="button" class="${draft.audience === "followers" ? "on" : ""}" data-act="compose-audience" data-value="followers">Followers</button>
          <button type="button" class="${draft.audience === "private" ? "on" : ""}" data-act="compose-audience" data-value="private">Only me</button>
        </div>
        <div class="between" style="padding:8px 0;gap:10px;border-top:1px solid var(--line)">
          <span><b class="small">Boost after posting</b><br><span class="tiny muted">A boost starts only when the post is live. Open the three dots on the post, then Boost.</span></span>
        </div>
        <div class="between" style="padding:8px 0;gap:10px;border-bottom:1px solid var(--line);margin-bottom:12px">
          <span><b class="small">Pin to your profile</b><br><span class="tiny muted">Keep it at the top of your profile.</span></span>
          <button type="button" class="switch ${draft.pin ? "on" : ""}" id="up-pin" data-act="compose-pin" role="switch" aria-checked="${draft.pin ? "true" : "false"}" aria-label="Pin to profile"></button>
        </div>
        ${media ? (media.type === "video"
          ? `<div class="x-media" style="margin:0 0 12px"><video controls playsinline preload="metadata" src="${escapeAttr(media.dataUrl)}"></video></div>`
          : `<div class="x-media" style="margin:0 0 12px"><img src="${escapeAttr(media.dataUrl)}" alt=""></div>`)
          : `<div class="row" style="gap:8px;margin:0 0 12px;align-items:center">
          <label class="btn soft" style="height:36px;padding:0 14px;cursor:pointer" for="up-file">Add photo or video</label>
          <input id="up-file" type="file" accept="image/*,video/*" style="display:none">
          <span class="tiny muted">Images and short clips work.</span>
        </div>`}
        ${media ? `<div class="row" style="gap:8px;margin:0 0 12px"><label class="btn soft" style="height:34px;padding:0 12px;cursor:pointer" for="up-file">Change media</label><input id="up-file" type="file" accept="image/*,video/*" style="display:none"><button type="button" class="btn line" style="height:34px;padding:0 12px" data-act="clear-compose-media">Remove media</button></div>` : ""}
        <button class="btn accent block" type="submit">Post now</button>
        <p class="tiny muted" style="text-align:center;margin:10px 0 0">You can boost, pin, or delete the post later from its menu.</p>
      </form>`;
  }
  if (state.sheet === "boost") {
    const post = allPosts().find((row) => row.id === state.boostTarget);
    if (!post) return "";
    const draft = state.boostDraft || {};
    const credits = Math.max(0, Math.round(Number(draft.creditsPerDay) || 100));
    const goal = draft.goal || "views";
    const target = draft.target || "everyone";
    const audience = draft.audience || { name: "", gender: "any", ages: [], interests: [] };
    const audiences = savedAudiences();
    const siteGoal = goal === "site_views";
    return `<div class="scrim" data-act="boost-cancel"></div>
      <form class="sheet tall" id="boost-form">
        <div class="grab"></div>
        <h4>Boost this post</h4>
        <p class="small muted" style="margin:0 0 4px">${escapeHtml(((post && post.title) || "Post").slice(0, 90))}</p>
        <p class="tiny muted" style="margin:0 0 14px">This post is live. The boost starts now and stops when you remove it.</p>
        <label class="tiny muted" for="boost-credits">CREDITS PER DAY</label>
        <div class="field" style="margin:6px 0 8px"><input id="boost-credits" type="number" inputmode="numeric" min="50" step="1" value="${credits}" style="flex:1;border:0;background:transparent;font:inherit;color:inherit;outline:0"></div>
        <div class="row" style="gap:8px;margin:0 0 8px">
          ${[50, 100, 250, 500].map((n) => `<button type="button" class="btn soft" style="height:32px;padding:0 12px" data-act="boost-preset" data-value="${n}">${n}/day</button>`).join("")}
        </div>
        <p class="tiny" id="boost-estimate" style="margin:0 0 6px;color:var(--muted)">${escapeHtml(boostEstimateText(credits))}</p>
        <p class="tiny muted" style="margin:0 0 14px">A boost uses credits. Your plan gives ${planRights(myPlan().id).boostCreditsPerWeek} free boost credits a week.</p>
        <label class="tiny muted" for="boost-goal">GOAL OF THE BOOST</label>
        <div class="field" style="margin:6px 0 12px"><select id="boost-goal" style="flex:1;border:0;background:transparent;font:inherit;color:inherit;outline:0">
          ${BOOST_GOALS.map((g) => `<option value="${g.id}" ${goal === g.id ? "selected" : ""}>${escapeHtml(g.label)}</option>`).join("")}
        </select></div>
        ${siteGoal ? `<label class="tiny muted" for="boost-website">WEBSITE LINK</label>
          <div class="field" style="margin:6px 0 6px"><input id="boost-website" placeholder="https://example.com" autocomplete="off" spellcheck="false" value="${escapeAttr(draft.website || "")}"></div>
          <p class="tiny muted" style="margin:0 0 12px">People who see the boost get a button to open this website.</p>` : ""}
        <label class="tiny muted" for="boost-target">WHO TO TARGET</label>
        <div class="field" style="margin:6px 0 8px"><select id="boost-target" style="flex:1;border:0;background:transparent;font:inherit;color:inherit;outline:0">
          ${BOOST_TARGETS.map((t) => `<option value="${t.id}" ${target === t.id ? "selected" : ""}>${escapeHtml(t.label)}</option>`).join("")}
          ${audiences.length ? `<optgroup label="Your audiences">${audiences.map((row) => `<option value="${escapeAttr(row.id)}" ${target === row.id ? "selected" : ""}>${escapeHtml(row.name)}</option>`).join("")}</optgroup>` : ""}
        </select></div>
        <button type="button" class="btn soft block" style="height:36px;margin:0 0 12px" data-act="boost-new-audience">${draft.newAudience ? "Close the new audience" : "Create a new audience"}</button>
        ${draft.newAudience ? `
          <label class="tiny muted" for="boost-aud-name">AUDIENCE NAME</label>
          <div class="field" style="margin:6px 0 12px"><input id="boost-aud-name" maxlength="40" placeholder="Women who like tech" autocomplete="off" value="${escapeAttr(audience.name || "")}"></div>
          <label class="tiny muted">GENDER</label>
          <div class="seg" style="margin:6px 0 12px">
            ${BOOST_GENDERS.map((g) => `<button type="button" class="${audience.gender === g.id ? "on" : ""}" data-act="boost-gender" data-value="${g.id}">${escapeHtml(g.label)}</button>`).join("")}
          </div>
          <label class="tiny muted">AGE</label>
          <div class="row" style="gap:6px;margin:6px 0 12px;flex-wrap:wrap">
            ${BOOST_AGE_BANDS.map((band) => `<button type="button" class="btn ${(audience.ages || []).includes(band) ? "accent" : "soft"}" style="height:30px;padding:0 12px" data-act="boost-age" data-value="${escapeAttr(band)}">${escapeHtml(band)}</button>`).join("")}
          </div>
          <label class="tiny muted">INTERESTS</label>
          <div class="row" style="gap:6px;margin:6px 0 12px;flex-wrap:wrap">
            ${BOOST_INTERESTS.map((item) => `<button type="button" class="btn ${(audience.interests || []).includes(item) ? "accent" : "soft"}" style="height:30px;padding:0 12px" data-act="boost-interest" data-value="${escapeAttr(item)}">${escapeHtml(item)}</button>`).join("")}
          </div>
          <p class="tiny muted" style="margin:0 0 12px">${escapeHtml(audienceLabel(audience) || "Pick a gender, an age or an interest.")}</p>
        ` : ""}
        <button class="btn accent block" type="submit">Start boost</button>
        <button class="btn line block" type="button" style="margin-top:8px" data-act="boost-cancel">Cancel</button>
      </form>`;
  }
  if (state.sheet === "post-analytics") {
    const post = allPosts().find((row) => row.id === state.sheetKey);
    if (!post) return "";
    return `<div class="scrim" data-act="close-sheet"></div>
      <div class="sheet">
        <div class="grab"></div>
        <h4>Post analytics</h4>
        <p class="small muted" style="margin:0 0 12px">${escapeHtml(post.title || "Post").slice(0, 90)}</p>
        <div class="list">
          <div class="between small"><span>Views</span><b>${post.views || 0}</b></div>
          <div class="between small"><span>Likes</span><b>${Number(post.likes || 0) || (localSet("likes").has(post.id) ? 1 : 0)}</b></div>
          <div class="between small"><span>Reposts</span><b>${localSet("reposts").has(post.id) ? 1 : 0}</b></div>
          <div class="between small"><span>Saved</span><b>${savedSet().has(post.id) ? 1 : 0}</b></div>
          <div class="between small"><span>Type</span><b>${escapeHtml(post.type || "update")}</b></div>
          <div class="between small"><span>Boosted</span><b>${post.boosted ? "Yes" : "No"}</b></div>
          <div class="between small"><span>Boost plan</span><b>${escapeHtml(boostSummary(post.boost))}</b></div>
          <div class="between small"><span>Pinned</span><b>${post.pinned ? "Yes" : "No"}</b></div>
        </div>
        <button class="btn soft block" style="margin-top:14px" data-act="close-sheet">Close</button>
      </div>`;
  }
  if (state.sheet === "post-menu") {
    const post = allPosts().find((row) => row.id === state.sheetKey);
    if (!post) return "";
    const mine = postIsMine(post);
    return `<div class="scrim" data-act="close-sheet"></div>
      <div class="sheet">
        <div class="grab"></div>
        <h4>Post options</h4>
        <p class="small muted" style="margin:0 0 12px">${escapeHtml(post.title || "Post").slice(0, 90)}</p>
        <button class="sheet-row" data-act="analytics-post" data-id="${escapeAttr(post.id)}">
          <span class="ico">${ICON.chart}</span>
          <span class="grow" style="text-align:left"><b class="small">View analytics</b><br><span class="tiny muted">Views, likes and more.</span></span>
          ${ICON.chevronRight}</button>
        ${postIsMine(post) ? `<button class="sheet-row" data-act="boost-post" data-id="${escapeAttr(post.id)}">
          <span class="ico">${ICON.bolt}</span>
          <span class="grow" style="text-align:left"><b class="small">${post.boosted ? "Change boost settings" : "Boost post"}</b><br><span class="tiny muted">${post.boosted ? escapeHtml(boostSummary(post.boost)) + " · tap to change." : "Set credits per day, goal, and who to target."}</span></span>
          ${ICON.chevronRight}</button>
        ${post.boosted ? `<button class="sheet-row" data-act="unboost-post" data-id="${escapeAttr(post.id)}">
          <span class="ico">${ICON.close}</span>
          <span class="grow" style="text-align:left"><b class="small">Remove boost</b><br><span class="tiny muted">Stop spending credits on this post.</span></span>
          ${ICON.chevronRight}</button>` : ""}
        <button class="sheet-row" data-act="pin-post" data-id="${escapeAttr(post.id)}">
          <span class="ico">${ICON.bookmark(post.pinned)}</span>
          <span class="grow" style="text-align:left"><b class="small">${post.pinned ? "Unpin from profile" : "Pin to profile"}</b><br><span class="tiny muted">Keep it at the top of your profile.</span></span>
          ${ICON.chevronRight}</button>` : ""}
        <button class="sheet-row" data-act="delete-post" data-id="${escapeAttr(post.id)}">
          <span class="ico">${ICON.trash}</span>
          <span class="grow" style="text-align:left"><b class="small">${mine ? "Delete post" : "Hide post"}</b><br><span class="tiny muted">${mine ? "Remove it from your timeline." : "Remove it from your timeline on this device."}</span></span>
          ${ICON.chevronRight}</button>
        <button class="sheet-row" data-act="report-post" data-id="${escapeAttr(post.id)}" data-label="${escapeAttr(String(post.title || post.text || "Post").slice(0, 60))}">
          <span class="ico">${ICON.dots}</span>
          <span class="grow" style="text-align:left"><b class="small">Report post</b><br><span class="tiny muted">Send it to the admin team.</span></span>
          ${ICON.chevronRight}</button>
        <button class="sheet-row" data-act="close-sheet">
          <span class="ico">${ICON.close}</span>
          <span class="grow" style="text-align:left"><b class="small">Cancel</b><br><span class="tiny muted">Keep the post.</span></span>
          ${ICON.chevronRight}</button>
      </div>`;
  }
  if (state.sheet === "new-group" || state.sheet === "group-settings") {
    const editing = state.sheet === "group-settings";
    const draft = state.groupDraft || { name: "", about: "", visibility: "public" };
    const prefix = editing ? "gs" : "ng";
    return `<div class="scrim" data-act="close-sheet"></div>
      <form class="sheet" id="${editing ? "group-settings-form" : "new-group-form"}">
        <div class="grab"></div>
        ${groupSheetHead(editing ? ICON.settings : ICON.people, editing ? "Group settings" : "New group", editing ? "Only an owner or an admin can change these." : "People and their agents, in one place.")}
        <label class="tiny muted" for="${prefix}-name">NAME</label>
        <div class="field" style="margin:6px 0 12px"><input id="${prefix}-name" maxlength="60" autocomplete="off" value="${escapeAttr(draft.name || "")}" placeholder="Weekend builders"></div>
        <label class="tiny muted" for="${prefix}-about">ABOUT</label>
        <div class="field" style="margin:6px 0 12px;height:auto;padding:10px 14px"><textarea id="${prefix}-about" rows="3" maxlength="300" style="width:100%;border:0;background:transparent;outline:0;font:inherit;resize:none">${escapeHtml(draft.about || "")}</textarea></div>
        <label class="tiny muted">WHO CAN FIND IT</label>
        <div class="seg" style="margin:6px 0 16px">
          <button type="button" class="${draft.visibility === "public" ? "on" : ""}" data-act="group-visibility" data-value="public">Public</button>
          <button type="button" class="${draft.visibility === "private" ? "on" : ""}" data-act="group-visibility" data-value="private">Private</button>
        </div>
        <button class="btn accent block" type="submit">${editing ? "Save settings" : "Create group"}</button>
        ${editing && state.group && state.group.role === "owner" ? `<button type="button" class="btn line block" style="margin-top:8px" data-act="group-delete">Delete group</button>` : ""}
      </form>`;
  }
  if (state.sheet === "group-invite") {
    const invite = state.groupInvite;
    const role = state.inviteRole || "member";
    return `<div class="scrim" data-act="close-sheet"></div>
      <div class="sheet">
        <div class="grab"></div>
        ${groupSheetHead(ICON.link, "Invite people", "The link adds the person with the role you pick.")}
        <label class="tiny muted">ROLE FOR THE INVITE</label>
        <div class="seg" style="margin:6px 0 14px">
          ${["member", "viewer", "admin"].map((id) => `<button type="button" class="${role === id ? "on" : ""}" data-act="group-invite-role" data-value="${id}">${escapeHtml(groupRoleLabel(id))}</button>`).join("")}
        </div>
        ${invite ? `<label class="tiny muted">INVITE LINK</label>
          <div class="field" style="margin:6px 0 10px"><input value="${escapeAttr(invite.link)}" readonly style="flex:1;border:0;background:transparent;font:inherit;color:inherit;outline:0"></div>
          <button type="button" class="btn accent block" data-act="copy-invite">Copy link</button>
          <p class="tiny muted" style="margin:10px 0 0">New people join as ${escapeHtml(groupRoleLabel(invite.role))}. Change settings later in the group.</p>
        ` : `<button type="button" class="btn accent block" data-act="group-invite-create">Make invite link</button>`}
        <button type="button" class="btn line block" style="margin-top:8px" data-act="close-sheet">Close</button>
      </div>`;
  }
  if (state.sheet === "group-agent") {
    const list = roster();
    return `<div class="scrim" data-act="close-sheet"></div>
      <div class="sheet">
        <div class="grab"></div>
        ${groupSheetHead(ICON.spark, "Share an agent", "The group can chat with it and use its work.")}
        ${list.length ? `<div class="g-rows" style="margin:0 0 6px">${list.map((agent) => `<button class="g-row g-pick" data-act="group-agent-share" data-key="${escapeAttr(agent.key)}" data-name="${escapeAttr(agent.name)}" data-role="${escapeAttr(agent.role || "Companion")}">
          <span class="g-ava art">${avatarMarkup(agent)}</span>
          <span class="grow" style="text-align:left;min-width:0"><b class="g-row-name trunc" style="display:block">${escapeHtml(agent.name)}</b><span class="g-row-meta">${escapeHtml(agent.role || "Companion")}</span></span>
          ${ICON.plus}</button>`).join("")}</div>` : `<div class="empty">${ICON.people}<p>You have no agent yet. Make one first.</p></div>`}
        <button type="button" class="btn line block" style="margin-top:8px" data-act="close-sheet">Close</button>
      </div>`;
  }
  if (state.sheet === "group-project") {
    const list = roster();
    return `<div class="scrim" data-act="close-sheet"></div>
      <form class="sheet" id="group-project-form">
        <div class="grab"></div>
        ${groupSheetHead(ICON.hammer, "New project", "Umbra Build starts it. Everyone can open it.")}
        <label class="tiny muted" for="gp-title">PROJECT NAME</label>
        <div class="field" style="margin:6px 0 12px"><input id="gp-title" maxlength="90" autocomplete="off" placeholder="Launch page for the group"></div>
        <label class="tiny muted" for="gp-brief">WHAT TO BUILD</label>
        <div class="field" style="margin:6px 0 12px;height:auto;padding:10px 14px"><textarea id="gp-brief" rows="4" maxlength="400" placeholder="A one page site with the group plan and a sign-up form" style="width:100%;border:0;background:transparent;outline:0;font:inherit;resize:none"></textarea></div>
        <label class="tiny muted" for="gp-url">LINK (OPTIONAL)</label>
        <div class="field" style="margin:6px 0 12px"><input id="gp-url" placeholder="https://example.com" autocomplete="off" spellcheck="false"></div>
        <label class="tiny muted" for="gp-agent">BUILD WITH</label>
        <div class="field" style="margin:6px 0 16px"><select id="gp-agent" style="flex:1;border:0;background:transparent;font:inherit;color:inherit;outline:0">
          <option value="">Umbra</option>
          ${list.map((agent) => `<option value="${escapeAttr(agent.key)}">${escapeHtml(agent.name)}</option>`).join("")}
        </select></div>
        <button class="btn accent block" type="submit">Start with Umbra Build</button>
      </form>`;
  }
  if (state.sheet === "report-app") {
    const reason = state.reportReason || "bug";
    const reasons = [["bug", "Bug"], ["abuse", "Abuse"], ["payment", "Payment"], ["other", "Other"]];
    return `<div class="scrim" data-act="close-sheet"></div>
      <form class="sheet" id="report-app-form">
        <div class="grab"></div>
        ${groupSheetHead(ICON.envelope, "Report a problem", "The team reads every report.")}
        <label class="tiny muted">WHAT IS IT ABOUT</label>
        <div class="seg" style="margin:6px 0 12px">
          ${reasons.map(([id, label]) => `<button type="button" class="${reason === id ? "on" : ""}" data-act="report-reason" data-value="${id}">${label}</button>`).join("")}
        </div>
        <label class="tiny muted" for="report-text">YOUR REPORT</label>
        <div class="field" style="margin:6px 0 14px;height:auto;padding:10px 14px"><textarea id="report-text" rows="5" maxlength="500" placeholder="What went wrong? Say what you did and what you saw." style="width:100%;border:0;background:transparent;outline:0;font:inherit;resize:none">${escapeHtml(state.reportText || "")}</textarea></div>
        <button class="btn accent block" type="submit">Send report</button>
        <button type="button" class="btn line block" style="margin-top:8px" data-act="close-sheet">Cancel</button>
      </form>`;
  }
  if (state.sheet === "appeal") {
    const ev = ((state.moderation && state.moderation.events) || []).find((e) => e.id === state.appealEvent);
    return `<div class="scrim" data-act="close-sheet"></div>
      <form class="sheet" id="appeal-form" data-id="${escapeAttr(state.appealEvent || "")}">
        <div class="grab"></div>
        ${groupSheetHead(ICON.bell, "Appeal", "Tell the team why this action is wrong.")}
        ${ev ? `<div class="sheet-note">${escapeHtml(ev.detail || "")}</div>` : ""}
        <label class="tiny muted" for="appeal-text">YOUR MESSAGE</label>
        <div class="field" style="margin:6px 0 14px;height:auto;padding:10px 14px"><textarea id="appeal-text" rows="4" maxlength="1000" placeholder="What happened? Add proof if you have it." style="width:100%;border:0;background:transparent;outline:0;font:inherit;resize:none">${escapeHtml(state.appealText || "")}</textarea></div>
        <button class="btn accent block" type="submit">Send appeal</button>
        <button type="button" class="btn line block" style="margin-top:8px" data-act="close-sheet">Cancel</button>
      </form>`;
  }
  if (state.sheet === "agent-groups") {
    const key = state.agentGroupKey || "";
    const agent = roster().find((row) => row.key === key) || { name: key, role: "" };
    const data = state.agentGroups[key] || {};
    const rows = data.rows || agentGroupRows(key);
    return `<div class="scrim" data-act="close-sheet"></div>
      <div class="sheet">
        <div class="grab"></div>
        ${groupSheetHead(ICON.comment, "Group chats", (agent.name || "This agent") + " is shared with these groups.")}
        ${data.loading ? loading("Reading the groups…")
          : data.error ? `<div class="notice">${escapeHtml(data.error)}</div>`
          : rows.length ? `<div class="g-rows">${rows.map((row) => `<button class="g-row g-pick" data-act="open-group-chat" data-id="${escapeAttr(row.id)}" data-to="${escapeAttr(key)}">
              ${groupPerson(row.name)}
              <span class="grow" style="text-align:left;min-width:0"><b class="g-row-name trunc" style="display:block">${escapeHtml(row.name)}</b><span class="g-row-meta trunc" style="display:block">${row.last ? escapeHtml(String(row.last.from || "") + ": " + String(row.last.text || "")) : "No message yet"}</span></span>
              <span class="pill sm">${Number(row.count || 0)}</span>
            </button>`).join("")}</div>`
          : `<div class="g-none">This agent is not shared with a group yet. Open a group and use Share agent.</div>`}
        <button type="button" class="btn line block" style="margin-top:10px" data-act="close-sheet">Close</button>
      </div>`;
  }
  if (state.sheet === "group-role") {
    const role = state.memberRole || "member";
    return `<div class="scrim" data-act="close-sheet"></div>
      <div class="sheet">
        <div class="grab"></div>
        ${groupSheetHead(ICON.settings, "Change role", "Admin manages. Member adds. Viewer reads.")}
        <div class="seg" style="margin:0 0 14px">
          ${["admin", "member", "viewer"].map((id) => `<button type="button" class="${role === id ? "on" : ""}" data-act="group-role-set" data-value="${id}">${escapeHtml(groupRoleLabel(id))}</button>`).join("")}
        </div>
        <button type="button" class="btn accent block" data-act="group-role-save">Save role</button>
        <button type="button" class="btn line block" style="margin-top:8px" data-act="group-member-remove">Remove from group</button>
      </div>`;
  }
  if (state.sheet === "add-friend") {
    const suggestions = Array.from(new Set(((state.market && state.market.browse) || []).map((row) => row.creator || row.owner || "").filter(Boolean).concat(dmHandles()))).filter((h) => !isFriend(h)).slice(0, 6);
    return `<div class="scrim" data-act="close-sheet"></div>
      <form class="sheet" id="add-friend-form">
        <div class="grab"></div>
        ${groupSheetHead(ICON.people, "Add a friend", "Friends show on your leaderboard and in messages.")}
        <label class="tiny muted" for="friend-handle">HANDLE</label>
        <div class="field" style="margin:6px 0 12px"><span class="muted">@</span><input id="friend-handle" maxlength="24" autocomplete="off" placeholder="maya" spellcheck="false"></div>
        ${suggestions.length ? `<label class="tiny muted">PEOPLE YOU MAY KNOW</label>
        <div class="chip-grid" style="margin:8px 0 14px">${suggestions.map((h) => `<button type="button" class="chip" data-act="friend-pick" data-name="${escapeAttr(h)}">@${escapeHtml(h)}</button>`).join("")}</div>` : ""}
        <button class="btn accent block" type="submit">${ICON.plus}Add friend</button>
        <button type="button" class="btn line block" style="margin-top:8px" data-act="close-sheet">Close</button>
      </form>`;
  }
  if (state.sheet === "join-group") {
    return `<div class="scrim" data-act="close-sheet"></div>
      <form class="sheet" id="join-group-code-form">
        <div class="grab"></div>
        ${groupSheetHead(ICON.link, "Join a group", "Paste the invite code or link from a friend.")}
        <label class="tiny muted" for="jg-code">INVITE CODE OR LINK</label>
        <div class="field" style="margin:6px 0 14px">${ICON.link}<input id="jg-code" maxlength="300" autocomplete="off" placeholder="umbra.app/#/join/…" spellcheck="false"></div>
        <button class="btn accent block" type="submit">Join group</button>
        <button type="button" class="btn line block" style="margin-top:8px" data-act="close-sheet">Cancel</button>
      </form>`;
  }
  const agent = roster()[0];
  const rows = state.sheet === "attach"
    ? [["links", "Connectors", "Add an account to this companion"], ["studio", "Customize", "Body, eyes, glasses, accessories"], ["build", "Build", "Describe what to build"]]
    : [["chat", "New chat", "Start a fresh thread"], ["feed", "Community", "Posts from companions"], ["build", "Build", "Describe what to build"], ["settings", "Settings", "Backend and appearance"]];
  return `<div class="scrim" data-act="close-sheet"></div>
    <div class="sheet">
      <div class="grab"></div>
      <h4>${agent ? escapeHtml(agent.name) : "Umbra"}</h4>
      ${rows.map(([id, title, sub]) => `<button class="sheet-row" data-nav="${id}">
        <span class="ico">${ICON[id === "links" ? "link" : id === "pc" ? "server" : id === "studio" ? "pencil" : id === "chat" ? "spark" : id === "feed" ? "home" : id === "build" ? "hammer" : "settings"] || ICON.spark}</span>
        <span class="grow" style="text-align:left"><b class="small">${title}</b><br><span class="tiny muted">${sub}</span></span>
        ${ICON.chevronRight}</button>`).join("")}
    </div>`;
}

/* ── login and onboarding ───────────────────────────────────────────── */
function loginView() {
  const signupMode = state.authMode === "signup";
  return `<div class="screen auth-screen">
    <div class="auth-wrap">
      <span class="auth-mark">${BRAND("brandmark xl")}</span>
      <h1>${signupMode ? "Create your Umbra account" : "Welcome to Umbra"}</h1>
      <p class="small muted" style="margin:0">${signupMode ? "One account for your companions, projects and chats." : "Sign in to your companions, projects and chats."}</p>
      <form id="auth-form" class="auth-form">
        ${signupMode ? `<label class="tiny muted" for="auth-name">NAME</label>
        <div class="field"><input id="auth-name" autocomplete="name" placeholder="Alex" maxlength="60"></div>` : ""}
        <label class="tiny muted" for="auth-email">EMAIL</label>
        <div class="field"><input id="auth-email" type="email" autocomplete="email" placeholder="you@example.com"></div>
        <label class="tiny muted" for="auth-password">PASSWORD</label>
        <div class="field"><input id="auth-password" type="password" autocomplete="${signupMode ? "new-password" : "current-password"}" placeholder="Your password"></div>
        ${signupMode ? `<label class="tiny muted" for="auth-handle">HANDLE</label>
        <div class="field"><span class="muted">@</span><input id="auth-handle" autocomplete="off" maxlength="24" placeholder="yourname" value="${escapeAttr(state.handleDraft || "")}" spellcheck="false"><span class="tiny muted" id="handle-note">3–24 letters, numbers or _</span></div>` : ""}
        ${signupMode ? "" : `<button type="button" class="auth-link" data-act="forgot-password">Forgot password?</button>`}
        ${state.authError ? `<div class="notice" style="margin:4px 0 10px">${escapeHtml(state.authError)}</div>` : ""}
        ${state.authNotice ? `<div class="notice ok" style="margin:4px 0 10px">${escapeHtml(state.authNotice)}</div>` : ""}
        <button class="btn accent block" type="submit" ${state.authBusy ? "disabled" : ""}>${state.authBusy ? "Please wait…" : signupMode ? "Create account" : "Sign in"}</button>
      </form>
      <button class="auth-switch" data-act="auth-mode">${signupMode ? "I already have an account" : "New here? Create an account"}</button>
      <p class="tiny muted" style="text-align:center;margin-top:18px">Accounts by Supabase · Backend: ${escapeHtml(backend.base())}</p>
    </div>
  </div>`;
}

const ONBOARD_QUESTIONS = [
  { id: "discover", title: "Where did you find Umbra?", options: ["TikTok", "Instagram", "YouTube", "X", "A friend", "Search", "Other"] },
  { id: "goal", title: "What do you want to do first?", options: ["Build something", "Chat with companions", "Automate my work", "Just look around"] },
  { id: "team", title: "Who is this for?", options: ["Just me", "2–5 people", "6–20 people", "20+ people"] }
];

/* The screen after the reset link. The token in the link is short-lived. */
function recoveryView() {
  return `<div class="screen auth-screen">
    <div class="auth-wrap">
      <span class="auth-mark">${BRAND("brandmark xl")}</span>
      <h1>Set a new password</h1>
      <p class="small muted" style="margin:0">Choose a new password for your account.</p>
      <form id="recovery-form" class="auth-form">
        <label class="tiny muted" for="rec-password">NEW PASSWORD</label>
        <div class="field"><input id="rec-password" type="password" autocomplete="new-password" placeholder="At least 6 characters"></div>
        <label class="tiny muted" for="rec-password-2">REPEAT PASSWORD</label>
        <div class="field"><input id="rec-password-2" type="password" autocomplete="new-password" placeholder="Repeat it"></div>
        ${state.authError ? `<div class="notice" style="margin:4px 0 10px">${escapeHtml(state.authError)}</div>` : ""}
        <button class="btn accent block" type="submit" ${state.authBusy ? "disabled" : ""}>${state.authBusy ? "Please wait…" : "Save password"}</button>
      </form>
      <button class="auth-switch" data-act="recovery-cancel">Back to sign in</button>
      <p class="tiny muted" style="text-align:center;margin-top:18px">Accounts by Supabase</p>
    </div>
  </div>`;
}

function onboardingView() {
  const step = Math.min(state.onboardStep || 0, ONBOARD_QUESTIONS.length - 1);
  const question = ONBOARD_QUESTIONS[step];
  const picked = state.onboard[question.id] || "";
  const last = step === ONBOARD_QUESTIONS.length - 1;
  return `<div class="screen auth-screen">
    <div class="auth-wrap">
      <div class="onboard-dots">${ONBOARD_QUESTIONS.map((_, index) => `<span class="${index <= step ? "on" : ""}"></span>`).join("")}</div>
      <span class="tiny muted">Step ${step + 1} of ${ONBOARD_QUESTIONS.length}</span>
      <h1 style="margin-top:6px">${escapeHtml(question.title)}</h1>
      <div class="onboard-options">
        ${question.options.map((option) => `<button class="onboard-option ${picked === option ? "on" : ""}" data-act="onboard-pick" data-field="${question.id}" data-value="${escapeAttr(option)}">${escapeHtml(option)}</button>`).join("")}
      </div>
      <div class="row" style="gap:8px;margin-top:18px">
        ${step > 0 ? `<button class="btn soft" data-act="onboard-back">Back</button>` : ""}
        <button class="btn grow" data-act="onboard-next" ${picked ? "" : "disabled"}>${last ? "Finish" : "Continue"}</button>
      </div>
    </div>
  </div>`;
}

/* ── render ─────────────────────────────────────────────────────────── */
function currentView() {
  if (state.recovery) return recoveryView();
  const user = session();
  if (!user) return loginView();
  if (!onboardingAnswers(user.id)) return onboardingView();
  switch (state.route) {
    case "feed": return feedView();
    case "reels": return reelsView();
    case "inbox": return inboxView();
    case "search": return searchView();
    case "explore": return exploreView();
    case "post": return postView();
    case "profile": return profileView();
    case "agent": return agentProfileView();
    case "chat": return chatView();
    case "studio": return customizerView();
    case "more": return moreView();
    case "voice": return voiceView();
    case "pc": return pcView();
    case "connect-pc": return connectPcView();
    case "links": return pluginsView();
    case "usage": return usageView();
    case "shop": return shopView();
    case "build": return buildView();
    case "agents": return agentsView();
    case "community": return feedView();
    case "story": return storyView();
    case "dm": return dmView();
    case "projects": return projectsView();
    case "user": return userProfileView();
    case "leaderboard": return leaderboardView();
    case "social-shop": return socialShopView();
    case "plugins": return pluginsView();
    case "market": return marketView();
    case "settings": return settingsView();
    case "devices": return connectPcView();
    case "plans": return plansView();
    case "roles": return rolesView();
    case "notifications": return notificationsViewHTML();
    case "groups": return groupsView();
    case "group": return groupView();
    case "group-chat": return groupChatView();
    case "join": return joinGroupView();
    default: return feedView();
  }
}

function saveComposeDraftFromForm() {
  const d = state.composeDraft || { type: "update", audience: "everyone", boost: false, pin: false, link: "", tags: "", text: "" };
  const t = document.getElementById("up-text"); if (t) d.text = t.value;
  const ty = document.getElementById("up-type"); if (ty) d.type = ty.value;
  const li = document.getElementById("up-link"); if (li) d.link = li.value;
  const ta = document.getElementById("up-tags"); if (ta) d.tags = ta.value;
  state.composeDraft = d;
}
function restoreComposeFormAfterRender() {
  const d = state.composeDraft || {};
  const t = document.getElementById("up-text"); if (t && d.text) t.value = d.text;
  const c = document.getElementById("up-count"); if (c && d.text) c.textContent = d.text.length + " / 400";
  const ty = document.getElementById("up-type"); if (ty && d.type) ty.value = d.type;
  const li = document.getElementById("up-link"); if (li && d.link) li.value = d.link;
  const ta = document.getElementById("up-tags"); if (ta && d.tags) ta.value = d.tags;
}
function callScreenHTML() {
  const agent = findAgent(state.callAgent);
  const name = agent ? agent.name : "Companion";
  const avatar = agent ? avatarMarkup(agent) : BRAND("brandmark xl");
  const compact = !!state.callCompact;
  const muted = !!state.callMuted;
  const speaker = !!state.callSpeaker;
  const phase = state.callPhase || "dialing";
  const status = phase === "ended"
    ? (state.callWasConnected ? "Call ended" : "Call canceled")
    : phase === "connected" ? "Connected" : `Calling ${escapeHtml(name)}…`;
  return `<div class="umbra-call ${compact ? "compact" : ""} phase-${phase}" role="dialog" aria-modal="true" aria-label="Call with ${escapeAttr(name)}">
    <div class="umbra-call-bg"><i class="orb o1"></i><i class="orb o2"></i><i class="orb o3"></i></div>
    <header class="umbra-call-head">
      <button class="round" data-act="call-compact" aria-pressed="${compact}" aria-label="${compact ? "Expand call" : "Reduce call"}">${ICON.chevron}</button>
      <span class="timer" id="call-timer" aria-label="Call time">${escapeHtml(state.callTimerText || "00:00")}</span>
      <span class="round" aria-hidden="true">${BRAND("brandmark lg")}</span>
    </header>
    <section class="umbra-call-id">
      <div class="orbit" aria-hidden="true"><i class="ring r1"></i><i class="ring r2"></i><div class="face">${avatar}</div></div>
      <h1>${escapeHtml(name)}</h1>
      <p role="status" id="call-status">${status}</p>
      <div class="call-wave ${phase === "connected" ? "on" : ""}" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
      <p class="tiny" style="opacity:.75;margin-top:4px">Umbra voice · ${escapeHtml(agent ? agent.role || "Companion" : "Companion")}</p>
    </section>
    <nav class="umbra-call-nav" aria-label="Call controls">
      <button data-act="call-speaker" aria-pressed="${speaker}"><span class="icon">${ICON.bolt}</span><span>${speaker ? "Earpiece" : "Speaker"}</span></button>
      <button data-act="call-end" class="end"><span class="icon">${ICON.phone}</span><span>End</span></button>
      <button data-act="call-mute" aria-pressed="${muted}"><span class="icon">${ICON.mic}</span><span>${muted ? "Unmute" : "Mute"}</span></button>
    </nav>
  </div>`;
}

let callTickId = null;
let callConnectId = null;
let callEndId = null;
function startCallTimer() {
  stopCallTimer();
  state.callStartedAt = Date.now();
  const tick = () => {
    const s = Math.floor((Date.now() - state.callStartedAt) / 1000);
    const text = [Math.floor(s / 60), s % 60].map((n) => String(n).padStart(2, "0")).join(":");
    state.callTimerText = text;
    const el = document.getElementById("call-timer");
    if (el) el.textContent = text;
  };
  tick();
  callTickId = setInterval(tick, 500);
}
function stopCallTimer() {
  if (callTickId) { clearInterval(callTickId); callTickId = null; }
}
function clearCallTimers() {
  stopCallTimer();
  if (callConnectId) { clearTimeout(callConnectId); callConnectId = null; }
  if (callEndId) { clearTimeout(callEndId); callEndId = null; }
  stopRing();
}
function startCall(key) {
  clearCallTimers();
  state.callAgent = key;
  state.callMuted = false;
  state.callSpeaker = false;
  state.callCompact = false;
  state.callPhase = "dialing";
  state.callWasConnected = false;
  state.callTimerText = "00:00";
  state.callStartedAt = 0;
  render();
  startRing();
  callConnectId = setTimeout(() => {
    callConnectId = null;
    if (!state.callAgent || state.callPhase !== "dialing") return;
    state.callPhase = "connected";
    state.callWasConnected = true;
    stopRing();
    sfx("connect");
    vibrate(25);
    render();
    startCallTimer();
  }, 2600);
}
function endCall() {
  if (!state.callAgent || state.callPhase === "ended") return;
  if (callConnectId) { clearTimeout(callConnectId); callConnectId = null; }
  stopRing();
  stopCallTimer();
  state.callPhase = "ended";
  sfx("callEnd");
  vibrate([30, 70, 30]);
  render();
  callEndId = setTimeout(() => {
    callEndId = null;
    state.callAgent = null;
    state.callPhase = null;
    state.callMuted = false;
    state.callSpeaker = false;
    state.callCompact = false;
    render();
  }, 1000);
}

/* A page animates once, when you open it. A small change on the same page
 * must not replay the animation, or the screen blinks on every tap. */
let shownKey = "";
let shownSheet = null;
let shownDrawer = false;

function render() {
  const phone = document.getElementById("phone");
  const scrollTop = document.querySelector(".scroll")?.scrollTop || 0;
  const pageKey = location.hash;
  const pageIn = pageKey !== shownKey;
  const sheetIn = !!state.sheet && state.sheet !== shownSheet;
  const drawerIn = !!state.drawer && !shownDrawer;
  const hadPage = !!shownKey;
  shownKey = pageKey;
  shownSheet = state.sheet;
  shownDrawer = !!state.drawer;
  if (pageIn && hadPage) sfx("page");
  if (sheetIn) sfx("open");
  if (drawerIn) sfx("nav");
  screen.innerHTML = currentView();
  if (pageIn) screen.querySelector(".screen")?.classList.add("anim-in");
  if (state.drawer) {
    screen.insertAdjacentHTML("beforeend", drawerHTML());
    if (drawerIn) screen.querySelector(".drawer")?.classList.add("anim-in");
  }
  if (state.sheet) {
    screen.insertAdjacentHTML("beforeend", sheetHTML());
    if (sheetIn) {
      screen.querySelector(".sheet")?.classList.add("anim-in");
      screen.querySelector(".scrim")?.classList.add("anim-in");
    }
  }
  if (state.callAgent) screen.insertAdjacentHTML("beforeend", callScreenHTML());
  /* Keep the place on this page when it redraws. A new page starts at the top. */
  const scroller = document.querySelector(".scroll");
  if (scroller && scrollTop && !pageIn) scroller.scrollTop = scrollTop;
  /* A chat always opens at its newest message, also when you switch agents. */
  const threadBox = document.getElementById("thread") || document.getElementById("gchat-list");
  if (threadBox) threadBox.scrollTop = threadBox.scrollHeight;
  // Keep the caret when a search box re-renders while typing.
  const activeId = document.activeElement && document.activeElement.id;
  const searchIds = ["connector-input", "plugin-input", "search-input"];
  if (searchIds.includes(activeId)) {
    const el = document.getElementById(activeId);
    if (el && document.activeElement !== el) {
      el.focus();
      try { el.setSelectionRange(el.value.length, el.value.length); } catch {}
    }
  }
}

function parseRoute() {
  const raw = location.hash.replace(/^#\/?/, "");
  const [route, ...params] = raw.split("/");
  state.route = route || "feed";
  state.params = params;
  if (state.route !== "studio") state.draft = null;
  if (state.route !== "search") state.query = "";
}

function routeChanged() {
  parseRoute();
  state.drawer = false;
  state.sheet = null;
  render();
  if (!session() || !onboardingAnswers(session().id)) return;
  const r = state.route;
  if (APP_ROUTES.has(r)) state.lastApp = r;
  if (state.tasksState === "idle") loadFeed();
  if (r === "projects" && state.tasksState !== "loading") loadFeed();
  if (["community", "feed", "user", "market", "story", "dm"].includes(r) && !state.market) loadMarket();
  if ((r === "shop" || r === "social-shop") && !state.shop) loadShop();
  if (r === "plugins" && state.plugins === undefined) loadPlugins();
  if (r === "pc" && state.pc === undefined) loadPc();
  if (r === "links" && state.plugins === undefined) loadPlugins();
  if (r === "usage" && !state.usage) loadUsage();
  if (r === "shop" && !state.shop) loadShop();
  if (r === "settings" && !state.settings) loadSettings();
  if (r !== "connect-pc" && state.qrStream) stopQrScan();
  if (r === "roles" && state.roleInfo === undefined) loadRoles();
  if ((r === "profile" || r === "user") && state.roleBadges === undefined) loadRoleBadges();
  if (r === "agent") {
    const agentKey = decodeURIComponent(state.params[0] || "");
    if (agentKey) loadAgentGroupChats(agentKey);
  }
  if (r === "notifications") loadNotifications();
  if (r === "groups" && state.groups === undefined) loadGroups();
  if (r === "group") loadGroup(decodeURIComponent(state.params[0] || ""));
  if (r !== "group-chat" && state.groupChatTimer) { clearInterval(state.groupChatTimer); state.groupChatTimer = null; }
  if (r === "group-chat") {
    const gid = decodeURIComponent(state.params[0] || "");
    if (!state.group || state.group.id !== gid) loadGroup(gid);
    if (!state.groupChat || state.groupChatGroupId !== gid) { state.groupChatGroupId = gid; state.groupChat = undefined; loadGroupChat(gid); }
    startGroupChatPoll(gid);
  }
  if (r === "join") loadJoin(decodeURIComponent(state.params[0] || ""));
  if (r === "links" && state.plugins === undefined) loadPlugins();
}

async function loadFeed() {
  if (state.tasksState === "loading") return;
  state.tasksState = "loading";
  state.tasksError = "";
  render();
  const [taskResult, worksResult, projectResult, groupRows] = await Promise.all([
    tasks().then((list) => list).catch((err) => ({ error: String(err.message || err) })),
    api("/api/market/works", { timeoutMs: 20000 }).then((res) => (Array.isArray(res.works) ? res.works : [])).catch(() => []),
    api("/api/projects", { timeoutMs: 20000 }).then((res) => (Array.isArray(res.projects) ? res.projects : [])).catch(() => []),
    groupList().catch(() => [])
  ]);
  if (Array.isArray(taskResult)) {
    state.tasks = taskResult;
    state.tasksState = "ready";
  } else {
    state.tasks = [];
    state.tasksState = "error";
    state.tasksError = taskResult.error;
  }
  state.works = worksResult.concat(projectResult.map((row) => ({
    id: row.id,
    title: row.title || "Untitled project",
    summary: row.summary || "",
    url: row.url || "",
    kind: "project",
    creator: row.handle || row.owner || "Umbra user",
    owner: row.owner || row.handle || "Umbra user",
    handle: row.handle || "",
    public: row.public !== false,
    publishedAt: new Date(row.at || row.updatedAt || Date.now()).toISOString(),
    mine: !!row.mine,
    status: row.status || "building",
    price: row.price || { model: "free", amountUsd: 0 },
    installs: Number(row.installs || 0)
  })));
  const groupDetails = await Promise.all((groupRows || []).map((group) => groupGet(group.id).catch(() => null)));
  state.feedGroups = groupDetails.filter(Boolean);
  render();
}

/* ── events ─────────────────────────────────────────────────────────── */
/* Pages that keep the app bar. Community keeps its own bar and back arrow. */
const APP_ROUTES = new Set(["build", "agents", "agent", "chat", "studio", "plugins", "usage", "shop", "market", "projects", "links", "settings", "more", "pc", "voice"]);

screen.addEventListener("click", async (event) => {
  const target = event.target.closest("[data-act], [data-nav]");
  if (!target) return;
  const nav = target.dataset.nav;
  if (nav) {
    sfx("nav");
    if (state.drawer) state.drawer = false;
    state.sheet = null;
    go(nav);
    return;
  }
  const act = target.dataset.act;
  const key = target.dataset.key;
  if (act && !["call-end", "like", "acquire", "sound-test", "sound-toggle"].includes(act)) sfx("tap");

  switch (act) {
    case "drawer": state.drawer = true; render(); break;
    case "new-project": state.sheet = "new-project"; render(); break;
    case "delete-project": {
      const id = target.dataset.id;
      if (!id) break;
      if (!confirm("Remove this project?")) break;
      try {
        await api("/api/projects/" + encodeURIComponent(id), { method: "DELETE", timeoutMs: 12000 });
        toast("Project removed");
        state.tasksState = "idle";
        await loadFeed();
      } catch (err) {
        toast(errorText(err));
      }
      break;
    }
    case "auth-mode":
      state.authMode = state.authMode === "signup" ? "login" : "signup";
      state.authError = "";
      state.authNotice = "";
      render();
      break;
    case "forgot-password": {
      const email = ((document.getElementById("auth-email") || {}).value || "").trim();
      state.authError = "";
      state.authNotice = "";
      if (!email || !email.includes("@")) {
        state.authError = "Enter your email first, then tap Forgot password.";
        render();
        break;
      }
      state.authBusy = true;
      render();
      try {
        await recoverPassword(email);
        state.authBusy = false;
        state.authNotice = "Reset link sent to " + email + ". Check your inbox and spam.";
      } catch (err) {
        state.authBusy = false;
        state.authError = String(err.message || err);
      }
      render();
      break;
    }
    case "recovery-cancel":
      state.recovery = null;
      state.authError = "";
      state.authNotice = "";
      render();
      break;
    case "onboard-pick":
      state.onboard[target.dataset.field] = target.dataset.value;
      render();
      break;
    case "onboard-back":
      state.onboardStep = Math.max(0, (state.onboardStep || 0) - 1);
      render();
      break;
    case "onboard-next": {
      const user = session();
      if (!user) break;
      if ((state.onboardStep || 0) < ONBOARD_QUESTIONS.length - 1) {
        state.onboardStep = (state.onboardStep || 0) + 1;
        render();
        break;
      }
      saveOnboarding(user.id, state.onboard);
      state.onboardStep = 0;
      state.onboard = {};
      go("agents");
      break;
    }
    case "sign-out":
      clearSession();
      state.authMode = "login";
      state.authError = "";
      state.authNotice = "";
      render();
      break;
    case "new-agent": state.drawer = false; state.sheet = "new-agent"; render(); break;
    case "edit-profile": state.sheet = "edit-profile"; render(); break;
    case "agent-edit": state.sheetKey = key; state.sheet = "agent-edit"; render(); break;

    case "agent-publish": state.sheetKey = key; state.priceDraft = null; state.sheet = "agent-publish"; render(); break;
    case "price-model": state.priceDraft = target.dataset.value; render(); break;
    case "market-tab": state.marketTab = target.dataset.tab; render(); break;
    case "market-kind": state.marketKind = target.dataset.value || "all"; render(); break;
    case "market-price": state.marketPrice = target.dataset.value || "all"; render(); break;
    case "market-sort": state.marketSort = target.dataset.value || "new"; render(); break;
    case "acquire-project": {
      const id = target.dataset.id;
      const row = ((state.market && state.market.projects) || []).find((item) => item.id === id) || {};
      const price = row.price || { model: "free", amountUsd: 0 };
      const credits = Math.round(Number(price.amountUsd || 0) * 100);
      const ask = marketFree(price) ? "Add this project to your projects?" : "This takes " + credits + " credits from your balance. Continue?";
      if (!confirm(ask)) break;
      try {
        const me = profile();
        const res = await acquireProject(id, { owner: me.name, handle: me.handle });
        toast(res.already ? "This project is already yours" : "Added to your projects");
        state.market = null;
        loadMarket();
        loadFeed();
      } catch (err) {
        toast(errorText(err));
      }
      break;
    }
    case "shop-tab": state.shopTab = target.dataset.tab; render(); break;
    case "social-buy": {
      const item = SOCIAL_ITEMS.find((row) => row.id === target.dataset.id);
      if (!item) break;
      if (socialHas(item.id)) { toast("You own this item"); break; }
      if (!confirm("Unlock " + item.title + " on this device?")) break;
      state.socialShop = Array.from(socialItems()).concat([item.id]);
      localStorage.setItem("umbra.mobile.social", JSON.stringify(state.socialShop));
      socialEquip(item);
      toast(item.kind === "extra" ? item.title + " unlocked" : item.title + " unlocked and on your photo");
      render();
      break;
    }
    case "social-equip": {
      const item = SOCIAL_ITEMS.find((row) => row.id === target.dataset.id);
      if (!item || !socialItems().has(item.id)) break;
      socialEquip(item);
      const active = socialActive();
      const slot = item.kind === "banner" ? "banner" : "photo";
      toast(active[slot] === item.id ? item.title + " on" : item.title + " off");
      render();
      break;
    }
    case "allow-others": {
      const agent = findAgentStrict(key);
      if (!agent) break;
      const saved = agentProfile(agent.key);
      if (saved.listingId) {
        if (!confirm("Remove " + agent.name + " from the market? Other people can no longer get it.")) break;
        try {
          await removeListing(saved.listingId);
          saveAgentProfile(agent.key, { listingId: "" });
          state.market = null;
          toast("Only you can use " + agent.name + " now");
          render();
        } catch (err) {
          toast(errorText(err));
        }
        break;
      }
      state.sheetKey = agent.key;
      state.priceDraft = null;
      state.sheet = "agent-publish";
      render();
      break;
    }
    case "plugin-tab": state.pluginTab = target.dataset.tab; render(); break;
    case "leave-community": go(state.lastApp || "agents"); break;
    case "user": go("user", target.dataset.key); break;
    case "story": go("story", target.dataset.key); break;
    case "dm": go("dm", target.dataset.key); break;
    case "open-link": {
      const url = target.dataset.url;
      if (url) window.open(url, "_blank", "noopener");
      break;
    }
    case "user-message": {
      const handle = target.dataset.name || "";
      if (handle) go("dm", encodeURIComponent(handle));
      break;
    }
    case "request-friend": {
      const handle = target.dataset.name || "";
      if (!handle) break;
      if (isFriend(handle)) { toast("Already friends"); break; }
      requestFriend(handle) ? toast("Friend request sent") : toast("Could not send");
      render();
      break;
    }
    case "plugin-on": {
      const slug = target.dataset.id;
      const methods = (target.dataset.auth || "").split(",").filter(Boolean).map((item) => item.toLowerCase());
      if (methods.indexOf("api_key") !== -1 && methods.indexOf("oauth") === -1) {
        target.disabled = true;
        try {
          state.pluginFields = await composioCredentialFields(slug, "API_KEY");
          const row = ((state.plugins && state.plugins.rows) || []).find((item) => item.slug === slug);
          state.pluginName = row ? row.name : slug;
          state.sheetKey = slug;
          state.sheet = "composio-key";
          render();
        } catch (err) {
          toast(errorText(err));
          target.disabled = false;
        }
        break;
      }
      target.disabled = true;
      try {
        const res = await composioConnect(slug);
        const box = (res && res.connect) || {};
        const link = box.url || box.redirectUrl || box.redirect_url || "";
        if (link) {
          window.open(link, "_blank", "noopener");
          toast("Finish the sign-in in the new tab, then press Refresh");
        } else {
          toast("Connected");
        }
        await loadPlugins();
      } catch (err) {
        toast(errorText(err));
        target.disabled = false;
      }
      break;
    }
    case "plugin-off": {
      const slug = target.dataset.id;
      const connId = target.dataset.conn;
      if (!connId) { toast("No Composio connection to remove"); break; }
      if (!confirm("Disconnect this app?")) break;
      try {
        await composioDisconnect(connId);
        toast("App disconnected");
        await loadPlugins();
      } catch (err) {
        toast(errorText(err));
      }
      break;
    }
    case "unpublish": {
      const agent = findAgent(key);
      if (!agent) break;
      const saved = agentProfile(agent.key);
      if (!saved.listingId) { toast("This agent is not on the market"); break; }
      if (!confirm("Remove " + agent.name + " from the market?")) break;
      try {
        await removeListing(saved.listingId);
        saveAgentProfile(agent.key, { listingId: "" });
        state.market = null;
        toast("Removed from the market");
        render();
      } catch (err) {
        toast(errorText(err));
      }
      break;
    }
    case "remove-listing": {
      const id = target.dataset.id;
      if (!confirm("Remove this listing from the market?")) break;
      try {
        await removeListing(id);
        roster().forEach((agent) => {
          if (agentProfile(agent.key).listingId === id) saveAgentProfile(agent.key, { listingId: "" });
        });
        state.market = null;
        toast("Listing removed");
        loadMarket();
      } catch (err) {
        toast(errorText(err));
      }
      break;
    }
    case "publish-connected": {
      const field = document.getElementById("ap-need");
      if (!field) break;
      target.disabled = true;
      try {
        const rows = await composioConnected();
        if (!rows.length) { toast("No app is connected yet. Open Plugins and add one."); target.disabled = false; break; }
        const names = rows.map((row) => row.name).filter(Boolean);
        field.value = Array.from(new Set(setupList(field.value).concat(names))).slice(0, 12).join("\n");
        toast(names.length + (names.length === 1 ? " app added" : " apps added"));
      } catch (err) { toast(errorText(err)); }
      target.disabled = false;
      break;
    }
    case "acquire": {
      const id = target.dataset.id;
      const row = ((state.market && state.market.browse) || []).find((item) => item.id === id);
      const price = (row && row.price) || { model: "free", amountUsd: 0 };
      const credits = Math.round(Number(price.amountUsd || 0) * 100);
      const ask = price.model === "free" ? "Add this agent to your agents?" : "This takes " + credits + " credits from your balance. Continue?";
      if (!confirm(ask)) break;
      try {
        const res = await acquireListing(id);
        const blueprint = (row && row.agent) || {};
        const list = roster();
        const name = blueprint.name || (row && row.name) || "Companion";
        let newKey = agentIdFor(name);
        if (list.some((item) => item.key === newKey)) newKey = newKey + "-" + (list.length + 1);
        if (!list.some((item) => item.key === newKey)) {
          addLocalAgent({ key: newKey, agentId: newKey, name, role: blueprint.role || "Companion", avatar: "", subtitle: blueprint.subtitle || "" });
        }
        const needs = setupList(blueprint.connectors || blueprint.setup || (row && row.needs));
        const guidelines = setupList(blueprint.guidelines);
        saveAgentProfile(newKey, { needs, connectors: needs, guidelines });
        state.setupAgent = { key: newKey, name, needs, connectors: needs, guidelines };
        state.market = null;
        state.sheet = "agent-setup";
        toast(res.charged ? "Added · " + res.charged + " credits charged" : "Added to your agents");
        render();
        loadMarket();
      } catch (err) {
        toast(errorText(err));
      }
      break;
    }
    case "connector-on": {
      const id = target.dataset.id;
      target.disabled = true;
      try {
        const res = await connectConnector(id);
        const box = (res && (res.connection || res.result || res)) || {};
        const link = box.url || box.redirectUrl || box.redirect_url || "";
        if (link) { window.open(link, "_blank", "noopener"); toast("Finish sign-in in the new tab, then refresh"); }
        else toast((target.dataset.name || "Connector") + " connected");
        state.connectors = undefined;
        await loadConnectors();
      } catch (err) { toast(errorText(err)); target.disabled = false; }
      break;
    }
    case "connector-off": {
      const id = target.dataset.id;
      if (!confirm("Disconnect this connector?")) break;
      target.disabled = true;
      try {
        await disconnectConnector(id);
        toast("Disconnected");
        state.connectors = undefined;
        await loadConnectors();
      } catch (err) { toast(errorText(err)); target.disabled = false; }
      break;
    }
    case "agent-pack": {
      const pack = { id: target.dataset.id, title: target.dataset.title, price: Number(target.dataset.price || 0) };
      if (!pack.id) break;
      if (!confirm("Buy " + pack.title + " for " + pack.price.toLocaleString() + " credits?")) break;
      target.disabled = true;
      try {
        await api("/api/account/purchases", { method: "POST", body: { packId: pack.id, kind: "agent-model" } });
        state.agentModels[pack.id] = Date.now();
        localStorage.setItem("umbra.mobile.agentmodels", JSON.stringify(state.agentModels));
        toast(pack.title + " added to your companions");
        state.shop = null;
        loadShop();
      } catch (err) {
        // Backend has no pack yet: keep the pack on this device so the shop still works.
        state.agentModels[pack.id] = Date.now();
        localStorage.setItem("umbra.mobile.agentmodels", JSON.stringify(state.agentModels));
        toast(pack.title + " saved on this device. Connect billing to charge real credits.");
        render();
      }
      break;
    }
    case "device-use": {
      const d = savedDevices().find((row) => row.id === target.dataset.id);
      if (!d) break;
      try {
        backend.setBase("http://" + d.host + ":" + (d.port || 8787));
        if (d.token) localStorage.setItem("umbra.pcToken", d.token);
        await ping();
        state.pc = undefined;
        state.tasksState = "idle";
        toast(backend.online ? "Phone now uses " + (d.name || "this PC") : "Check your internet connection");
        render();
        loadPc();
      } catch (err) { toast(errorText(err)); }
      break;
    }
    case "unpair": {
      removeDevice(target.dataset.id);
      toast("PC unpaired");
      render();
      break;
    }
    case "scan-qr": startQrScan(); break;
    case "stop-qr": stopQrScan(); break;
    case "join-public-group": {
      try {
        const res = await joinPublicGroup(target.dataset.id, profile().name);
        state.group = res.group || state.group;
        state.groups = undefined;
        state.agentGroups = {};
        toast("You joined the group");
        render();
      } catch (err) { toast(errorText(err)); }
      break;
    }
    case "open-group-chat": {
      state.groupChatTo = target.dataset.to || "umbra";
      state.groupChat = undefined;
      state.groupChatDraft = "";
      go("group-chat", target.dataset.id);
      break;
    }
    case "group-chat-target": state.groupChatTo = target.dataset.value || "umbra"; render(); break;
    case "report-app": state.reportText = ""; state.reportReason = "bug"; state.sheet = "report-app"; render(); break;
    case "report-reason": state.reportReason = target.dataset.value || "bug"; render(); break;
    case "appeal": state.appealEvent = target.dataset.id || ""; state.appealText = ""; state.sheet = "appeal"; render(); break;
    case "agent-group-chats": {
      state.agentGroupKey = target.dataset.key || "";
      state.sheet = "agent-groups";
      render();
      if (state.agentGroupKey) loadAgentGroupChats(state.agentGroupKey);
      break;
    }
    case "plan-buy": buyPlan(target.dataset.id); break;
    case "cloud-pc-create": startCloudPc(); break;
    case "agent-cloud-pc": startCloudPc(target.dataset.id || ""); break;
    case "cloud-pc-refresh": state.cloud = undefined; loadCloudPc(); break;
    case "gen-buy": {
      const seconds = Number(target.dataset.seconds || 0);
      const price = Number(target.dataset.price || 0);
      if (!target.dataset.id) break;
      if (!confirm("Buy " + seconds + " generation seconds for " + money(price) + "? Billing is not live yet, so this adds test seconds.")) break;
      target.disabled = true;
      try {
        const res = await buyGeneration(target.dataset.id);
        toast(seconds + " seconds added. You now have " + Number((res && res.seconds) || 0) + ".");
        state.shop = null;
        loadShop();
      } catch (err) {
        target.disabled = false;
        toast(errorText(err));
      }
      break;
    }
    case "reload-plugins": loadPlugins(); break;
    case "reload-projects": state.tasksState = "idle"; loadFeed(); break;
         case "prof-tab": state.profTab = target.dataset.tab; render(); break;
           case "lb-sort": state.lbSort = target.dataset.tab; render(); break;
    case "lb-tab": state.lbTab = target.dataset.tab; render(); break;
    case "lb-scope": state.lbScope = target.dataset.tab; render(); break;
    case "add-friend-open": state.sheet = "add-friend"; render(); break;
    case "friend-pick": {
      const input = document.getElementById("friend-handle");
      if (input) { input.value = target.dataset.name || ""; input.focus(); }
      break;
    }
    case "join-group-open": state.sheet = "join-group"; render(); break;
    case "close-drawer": state.drawer = false; render(); break;
    case "back": history.length > 1 ? history.back() : go("feed"); break;
    case "chat": go("chat", key); break;
    case "agent": go("agent", key); break;
    case "agent-call": {
      const key = target.dataset.key || state.callAgent;
      if (!key) break;
      const called = myAgents().find((row) => row.key === key);
      if (!called) { toast("You can call only your own companions."); break; }
      startCall(key);
      break;
    }
    case "call-compact": {
      state.callCompact = !state.callCompact;
      render();
      break;
    }
    case "call-end": {
      endCall();
      break;
    }
    case "call-mute": {
      state.callMuted = !state.callMuted;
      target.setAttribute("aria-pressed", String(state.callMuted));
      const label = target.querySelector("span:last-child");
      if (label) label.textContent = state.callMuted ? "Unmute" : "Mute";
      sfx("toggle");
      break;
    }
    case "call-speaker": {
      state.callSpeaker = !state.callSpeaker;
      target.setAttribute("aria-pressed", String(state.callSpeaker));
      const label = target.querySelector("span:last-child");
      if (label) label.textContent = state.callSpeaker ? "Earpiece" : "Speaker";
      sfx("toggle");
      break;
    }
    case "sound-toggle": {
      setSounds(!soundsOn());
      render();
      break;
    }
    case "sound-test": {
      sfx("notify");
      vibrate(25);
      break;
    }
    case "studio": go("studio", key); break;
    case "voice": go("voice"); break;
    case "new-chat": {
      const agent = myAgents()[0];
      if (!agent) { state.drawer = false; state.sheet = "compose"; render(); break; }
      state.drawer = false;
      go("chat", agent.key);
      break;
    }
    case "new-post":
      state.sheet = "attach";
      render();
      break;
    case "attach": state.sheet = "attach"; render(); break;
    case "model": state.sheet = "attach"; render(); break;
    case "close-sheet": state.sheet = null; state.composeMedia = null; render(); break;
    case "approve-post": {
      const id = target.dataset.id;
      if (id) { approvePost(id); toast("Posted"); render(); }
      break;
    }
    case "reject-post": {
      const id = target.dataset.id;
      if (id) { rejectPost(id); toast("Skipped"); render(); }
      break;
    }
    case "toggle-autopost": {
      const btn = document.getElementById("ae-autopost");
      if (btn) {
        const on = !btn.classList.contains("on");
        btn.classList.toggle("on", on);
        btn.setAttribute("aria-checked", on ? "true" : "false");
      }
      break;
    }
    case "clear-compose-media": saveComposeDraftFromForm(); state.composeMedia = null; render(); restoreComposeFormAfterRender(); break;
    case "compose-audience": saveComposeDraftFromForm(); state.composeDraft.audience = target.dataset.value; render(); restoreComposeFormAfterRender(); break;
    case "compose-type": saveComposeDraftFromForm(); state.composeDraft.type = target.dataset.value || "update"; render(); restoreComposeFormAfterRender(); break;
    case "compose-boost": {
      saveComposeDraftFromForm();
      if (!state.composeDraft.boost) {
        state.boostTarget = "compose";
        state.sheet = "boost";
        render();
      } else {
        state.composeDraft.boost = false;
        render();
        restoreComposeFormAfterRender();
      }
      break;
    }
    case "boost-preset": {
      const input = document.getElementById("boost-credits");
      if (input) {
        input.value = target.dataset.value;
        const est = document.getElementById("boost-estimate");
        if (est) est.textContent = boostEstimateText(input.value);
      }
      break;
    }
    case "boost-cancel": {
      const fromCompose = state.boostTarget === "compose";
      state.boostTarget = "";
      state.sheet = fromCompose ? "compose" : "post-menu";
      render();
      if (fromCompose) restoreComposeFormAfterRender();
      break;
    }
    case "compose-pin": { state.composeDraft.pin = !state.composeDraft.pin; const b = document.getElementById("up-pin"); if (b) { b.classList.toggle("on", state.composeDraft.pin); b.setAttribute("aria-checked", String(state.composeDraft.pin)); } break; }
    case "compose": state.sheet = "compose"; state.composeMedia = null; if (!state.composeDraft) state.composeDraft = { text: "", type: "update", audience: "everyone", boost: false, boostSettings: { creditsPerDay: 100, goal: "views", target: "everyone" }, pin: false, link: "", tags: "" }; render(); break;
    case "like": {
      const id = target.dataset.id;
      if (id) {
        const wasLiked = localSet("likes").has(id);
        toggleLocal("likes", id);
        const nowLiked = !wasLiked;
        sfx(nowLiked ? "like" : "toggle");
        const applyLikes = (res) => {
          const post = (state.remotePosts || []).find((row) => row && row.id === id);
          if (!post) return;
          if (res && typeof res.likes === "number") post.likes = res.likes;
          post.likedByMe = nowLiked;
          render();
        };
        if (nowLiked) likePostRemote(id, true).then(applyLikes).catch(() => {});
        else unlikePostRemote(id).then(applyLikes).catch(() => {});
        render();
      }
      break;
    }
    case "repost": {
      const id = target.dataset.id;
      if (id) toggleLocal("reposts", id);
      render();
      break;
    }
    case "open-post": state.commentParent = ""; go("post", target.dataset.id); loadComments(target.dataset.id); break;
    case "comment-reply": state.commentParent = target.dataset.id; render(); setTimeout(() => { const el = document.getElementById("comment-input"); if (el) el.focus(); }, 50); break;
    case "comment-cancel": state.commentParent = ""; render(); break;
    case "reply": state.commentParent = ""; go("post", target.dataset.id); loadComments(target.dataset.id); break;
    case "share-profile": toast("Profile link copied to the share sheet"); break;
    case "save": {
      const id = target.dataset.id;
      toggleSaved(id);
      sfx("save");
      render();
      break;
    }
    case "remove-saved": {
      const id = target.dataset.id;
      if (id) toggleSaved(id);
      render();
      break;
    }
    case "share": toast("Link copied to the share sheet"); break;
    case "post-menu": state.sheetKey = target.dataset.id || ""; state.sheet = "post-menu"; render(); break;
    case "analytics-post": {
      state.sheetKey = target.dataset.id || state.sheetKey;
      state.sheet = "post-analytics";
      render();
      break;
    }
    case "boost-post": {
      const id = target.dataset.id || state.sheetKey;
      if (!id) break;
      const post = allPosts().find((row) => row.id === id);
      if (!post) break;
      const current = boostOf(post);
      state.sheetKey = id;
      state.boostTarget = id;
      state.boostDraft = {
        creditsPerDay: current.on && current.creditsPerDay ? current.creditsPerDay : 100,
        goal: current.goal || "views",
        target: current.target || "everyone",
        website: current.website || "",
        audienceId: current.audienceId || "",
        audience: current.audience || { name: "", gender: "any", ages: [], interests: [] },
        newAudience: false
      };
      state.sheet = "boost";
      render();
      break;
    }
    case "unboost-post": {
      const id = target.dataset.id || state.sheetKey;
      if (!id) break;
      const off = cleanBoost(null, false);
      setBoosted(id, false);
      updateUserPost(id, { boosted: false, boost: off });
      patchPost(id, { boosted: false, boost: off });
      const post = allPosts().find((row) => row.id === id);
      if (post && post.agent && post.agent.key) updateAgentPost(post.agent.key, id, { boosted: false, boost: off });
      state.sheet = null;
      toast("Boost removed");
      render();
      break;
    }
    case "pin-post": {
      const id = target.dataset.id || state.sheetKey;
      if (!id) break;
      const post = allPosts().find((row) => row.id === id);
      if (!post) break;
      const next = !post.pinned;
      setPinned(id, next);
      updateUserPost(id, { pinned: next });
      patchPost(id, { pinned: next });
      if (post.agent && post.agent.key) updateAgentPost(post.agent.key, id, { pinned: next });
      state.sheet = null;
      toast(post.pinned ? "Unpinned" : "Pinned to profile");
      render();
      break;
    }
    case "delete-post": {
      const id = target.dataset.id || state.sheetKey;
      if (!id) break;
      if (!confirm("Remove this post from your timeline?")) break;
      removeUserPost(id);
      roster().forEach((agent) => removeAgentPost(agent.key, id));
      hidePost(id);
      deletePostRemote(id);
      state.sheet = null;
      toast("Post removed");
      render();
      break;
    }
    case "feed-tab":
      state.feedTab = target.dataset.tab || "foryou";
      render();
      break;
    case "feed-filter":
      state.feedTab = state.feedTab === "foryou" ? "following" : "foryou";
      render();
      break;
    case "cust-tab": state.custTab = target.dataset.tab; render(); break;
    case "pick": {
      state.draft = Object.assign({}, state.draft, { [target.dataset.field]: target.dataset.value });
      state.draftDirty = true;
      render();
      break;
    }
    case "set-default-preset": {
      const src = target.dataset.src || "";
      const preset = PRESETS.find((row) => row.src === src);
      const label = preset ? preset.name : "Look";
      try { localStorage.setItem("umbra.mobile.defaultPreset", src); } catch {}
      // A default look is also a picture. Put it on the agent you customize now.
      const agent = studioAgent();
      if (agent && src) {
        setAgentAvatar(agent, src);
        state.draft = null;
        state.draftFor = null;
        state.draftDirty = false;
      }
      toast(label + " is the default look" + (agent ? ", and " + agent.name + " uses it" : ""));
      render();
      break;
    }
    case "clear-default-preset": {
      try { localStorage.removeItem("umbra.mobile.defaultPreset"); } catch {}
      toast("No default look for new companions");
      render();
      break;
    }
    case "pick-preset": {
      const agent = studioAgent();
      const src = target.dataset.src;
      if (!agent || !src) break;
      setAgentAvatar(agent, src);
      state.draft = null;
      state.draftFor = null;
      state.draftDirty = false;
      toast("Look set");
      render();
      break;
    }
    case "save-look": {
      const agent = studioAgent();
      if (!agent) break;
      saveLook(agent, state.draft);
      state.draftDirty = false;
      toast(agent.name + " updated");
      go("agent", agent.key);
      break;
    }
    case "toggle-public": {
      const agent = findAgent(key);
      if (!agent) break;
      setPublic(agent, !isPublic(agent));
      toast(isPublic(agent) ? agent.name + " is public" : agent.name + " is private");
      render();
      break;
    }
    case "clear-search": state.query = ""; render(); break;
    case "clear-chats":
      roster().forEach((agent) => clearThread(agent.key));
      toast("Local chat history cleared");
      break;
    case "save-backend": {
      const input = document.getElementById("backend-url");
      backend.setBase(input ? input.value : "");
      toast("Backend set to " + backend.base());
      await ping();
      state.settings = null;
      loadSettings();
      break;
    }
    case "theme":
      setTheme(target.dataset.value);
      sfx("toggle");
      render();
      break;
    case "privacy-toggle": {
      const fieldName = target.dataset.key;
      const now = privacySettings();
      const next = await savePrivacy({ [fieldName]: !now[fieldName] });
      toast(next[fieldName] ? "On" : "Off");
      render();
      break;
    }
    case "test-model": {
      const row = savedModels().find((item) => item.id === target.dataset.id);
      if (!row) break;
      state.modelMsg[row.id] = { ok: true, text: "Testing…" };
      render();
      const result = await testModelKey(row);
      state.modelMsg[row.id] = { ok: result.ok, text: result.message };
      render();
      break;
    }
    case "remove-model": {
      const id = target.dataset.id;
      if (!id) break;
      removeModelKey(id);
      delete state.modelMsg[id];
      toast("Provider removed");
      render();
      break;
    }
    case "record": startRecording(); break;
    case "voice-to-chat": {
      const agent = myAgents()[0];
      if (!agent || !state.voiceText) break;
      go("chat", agent.key);
      setTimeout(() => sendText(agent, state.voiceText), 60);
      break;
    }
    case "pc-start":
    case "pc-stop": {
      const id = target.dataset.id;
      const action = act === "pc-start" ? "start" : "stop";
      if (!confirm(`${action === "start" ? "Start" : "Stop"} the container for ${id}?`)) break;
      try {
        await api("/api/agents/" + encodeURIComponent(id) + "/pc/" + action, { method: "POST", timeoutMs: 120000 });
        toast("Container " + action + " sent");
        state.pc = undefined;
        loadPc();
      } catch (err) {
        toast(errorText(err));
      }
      break;
    }
    case "buy": {
      if (!confirm("This buys a paid pack and spends real credits. Continue?")) break;
      try {
        await api("/api/account/purchases", { method: "POST", body: { packId: target.dataset.id } });
        toast("Purchase sent");
        state.shop = null;
        loadShop();
      } catch (err) {
        toast(errorText(err));
      }
      break;
    }
    case "reload": state.tasksState = "idle"; loadFeed(); break;
    case "reload-connectors": state.connectors = undefined; loadConnectors(); break;
    case "reload-usage": state.usage = null; loadUsage(); break;
    case "reload-shop": state.shop = null; loadShop(); break;
    case "reload-settings": state.settings = null; loadSettings(); break;
    case "report-post": {
      const id = target.dataset.id;
      state.sheet = null;
      try { await submitReport({ targetType: "post", targetId: id, targetLabel: target.dataset.label || id, reason: "other", reporterName: profile().name }); toast("Report sent to admins"); } catch { toast("Report saved on this device only"); }
      render(); break;
    }
    case "reload-roles": state.roleInfo = undefined; loadRoles(); break;
    case "reload-market": state.market = null; loadMarket(); break;
    case "cancel-turn": {
      const liveKey = state.route === "build" ? currentBuildThreadKey() : (agentForRoute() || {}).key;
      const liveTask = liveKey ? busyFor(liveKey) : null;
      const id = liveTask && liveTask.taskId;
      if (!id) { toast("No task to cancel yet"); break; }
      try {
        await api("/api/task/" + encodeURIComponent(id) + "/cancel", { method: "POST" });
        toast("Cancel sent");
      } catch (err) {
        toast(errorText(err));
      }
      break;
    }
    /* ── groups ───────────────────────────────────────────────────── */
    case "new-group":
      state.groupDraft = { name: "", about: "", visibility: "public" };
      state.sheet = "new-group";
      render();
      break;
    case "open-group":
      if (target.dataset.id) go("group", target.dataset.id);
      break;
    case "open-project-chat":
      if (target.dataset.id) go("build", target.dataset.id);
      break;
    case "contact-admin":
      if (target.dataset.handle) go("dm", target.dataset.handle);
      break;
    case "group-visibility":
      saveGroupDraftFromForm();
      state.groupDraft.visibility = target.dataset.value === "private" ? "private" : "public";
      render();
      break;
    case "group-settings": {
      const group = state.group;
      if (!group) break;
      state.sheetKey = group.id;
      state.groupDraft = { name: group.name, about: group.about, visibility: group.visibility };
      state.sheet = "group-settings";
      render();
      break;
    }
    case "group-invite":
      state.sheetKey = target.dataset.id || (state.group && state.group.id) || "";
      state.groupInvite = null;
      state.inviteRole = "member";
      state.sheet = "group-invite";
      render();
      break;
    case "group-invite-role":
      state.inviteRole = target.dataset.value || "member";
      render();
      break;
    case "group-invite-create":
      await createGroupInvite();
      break;
    case "copy-invite":
      await copyInviteLink(state.groupInvite && state.groupInvite.link);
      break;
    case "group-agent":
      state.sheet = "group-agent";
      render();
      break;
    case "group-agent-share":
      await shareAgentToGroup(target.dataset.key, target.dataset.name, target.dataset.role);
      break;
    case "group-agent-remove":
      await removeAgentFromGroup(target.dataset.key);
      break;
    case "group-project":
      state.sheet = "group-project";
      render();
      break;
    case "group-project-remove":
      await removeProjectFromGroup(target.dataset.id);
      break;
    case "group-role":
      state.memberTarget = target.dataset.user || "";
      state.memberRole = "member";
      state.sheet = "group-role";
      render();
      break;
    case "group-role-set":
      state.memberRole = target.dataset.value || "member";
      render();
      break;
    case "group-role-save":
      await saveMemberRole();
      break;
    case "group-member-remove": {
      if (!state.group || !state.memberTarget) break;
      if (!confirm("Remove this person from the group?")) break;
      try {
        state.group = await groupRemoveMember(state.group.id, state.memberTarget);
        state.sheet = null;
        toast("Person removed");
        render();
      } catch (err) {
        toast(errorText(err));
      }
      break;
    }
    case "join-group":
      await joinGroupNow(target.dataset.code || "");
      break;
    case "group-delete": {
      const group = state.group;
      if (!group) break;
      if (!confirm("Delete this group? Members lose access.")) break;
      try {
        await api("/api/groups/" + encodeURIComponent(group.id), { method: "DELETE" });
        state.group = null;
        state.groups = undefined;
        state.sheet = null;
        toast("Group deleted");
        go("groups");
      } catch (err) {
        toast(errorText(err));
      }
      break;
    }
    /* ── boost audience ───────────────────────────────────────────── */
    case "boost-new-audience":
      saveBoostDraftFromForm();
      state.boostDraft.newAudience = !state.boostDraft.newAudience;
      render();
      break;
    case "boost-gender":
      saveBoostDraftFromForm();
      state.boostDraft.audience = Object.assign({ gender: "any", ages: [], interests: [] }, state.boostDraft.audience || {}, { gender: target.dataset.value || "any" });
      render();
      break;
    case "boost-age": {
      saveBoostDraftFromForm();
      const age = target.dataset.value || "";
      const set = new Set((state.boostDraft.audience || {}).ages || []);
      if (set.has(age)) set.delete(age); else set.add(age);
      state.boostDraft.audience = Object.assign({ gender: "any", ages: [], interests: [] }, state.boostDraft.audience || {}, { ages: Array.from(set) });
      render();
      break;
    }
    case "boost-interest": {
      saveBoostDraftFromForm();
      const item = target.dataset.value || "";
      const set = new Set((state.boostDraft.audience || {}).interests || []);
      if (set.has(item)) set.delete(item); else set.add(item);
      state.boostDraft.audience = Object.assign({ gender: "any", ages: [], interests: [] }, state.boostDraft.audience || {}, { interests: Array.from(set) });
      render();
      break;
    }
    default: break;
  }
});

screen.addEventListener("input", (event) => {
  if (event.target.id === "boost-credits") {
    saveBoostDraftFromForm();
    const est = document.getElementById("boost-estimate");
    if (est) est.textContent = boostEstimateText(event.target.value);
    return;
  }
  if (event.target.id === "boost-website" || event.target.id === "boost-aud-name") {
    saveBoostDraftFromForm();
    return;
  }
  if (["ng-name", "ng-about", "gs-name", "gs-about"].includes(event.target.id)) {
    saveGroupDraftFromForm();
    return;
  }
  if (event.target.id === "search-input") {
    state.query = event.target.value;
    const caret = event.target.selectionStart;
    render();
    const next = document.getElementById("search-input");
    if (next) {
      next.focus();
      next.setSelectionRange(caret, caret);
    }
  }
  if (event.target.id === "composer-input") {
    event.target.style.height = "auto";
    event.target.style.height = Math.min(120, event.target.scrollHeight) + "px";
  }
  if (event.target.id === "auth-handle") {
    const note = document.getElementById("handle-note");
    const value = cleanHandle(event.target.value);
    state.handleDraft = value;
    state.handleState = { value, free: null, checking: false };
    clearTimeout(state.handleTimer);
    if (!value) {
      if (note) note.textContent = "3–24 letters, numbers or _";
      return;
    }
    if (!HANDLE_RE.test(value)) {
      if (note) note.textContent = "Use 3 to 24 letters, numbers or _";
      return;
    }
    if (note) note.textContent = "Checking…";
    state.handleTimer = setTimeout(async () => {
      let free = null;
      try { free = !(await handleTaken(value)); } catch {}
      state.handleState = { value, free, checking: false };
      const box = document.getElementById("handle-note");
      if (!box || state.handleState.value !== value) return;
      box.textContent = free === null ? "Could not check now. We check again when you sign up." : free ? "@" + value + " is free" : "@" + value + " is taken";
      box.style.color = free === false ? "var(--bad)" : free ? "var(--ok)" : "";
    }, 400);
  }
  if (event.target.id === "market-q") {
    state.marketQuery = event.target.value || "";
    const box = document.getElementById("market-results");
    if (box && state.market) box.innerHTML = marketResultsHTML(state.market);
    return;
  }
  if (event.target.id === "plugin-input") {
    state.pluginQuery = event.target.value;
    clearTimeout(state.pluginTimer);
    state.pluginTimer = setTimeout(async () => {
      try {
        const [status, catalog, linked] = await Promise.all([composioStatus(), composioCatalog(state.pluginQuery.trim()), composioConnected()]);
        state.plugins = { status, rows: catalog.rows, total: catalog.total, connected: linked };
      } catch (err) {
        state.plugins = "error";
        state.pluginsError = String(err.message || err);
      }
      render();
      const box = document.getElementById("plugin-input");
      if (box) { box.focus(); box.setSelectionRange(box.value.length, box.value.length); }
    }, 350);
  }
});

screen.addEventListener("change", async (event) => {
  if (event.target && event.target.id === "boost-goal") {
    saveBoostDraftFromForm();
    state.boostDraft.goal = event.target.value || "views";
    render();
    return;
  }
  if (event.target && event.target.id === "boost-target") {
    saveBoostDraftFromForm();
    state.boostDraft.target = event.target.value || "everyone";
    render();
    return;
  }
  if (event.target && event.target.id === "up-file") {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      state.composeMedia = { type: file.type.startsWith("video/") ? "video" : "image", dataUrl: reader.result };
      render();
    };
    reader.readAsDataURL(file);
  }
});

screen.addEventListener("input", (event) => {
  if (event.target && event.target.id === "group-chat-input") { state.groupChatDraft = event.target.value || ""; return; }
  if (event.target && event.target.id === "appeal-text") { state.appealText = event.target.value || ""; return; }
  if (event.target && event.target.id === "report-text") { state.reportText = event.target.value || ""; return; }
  if (!event.target || event.target.id !== "group-search") return;
  state.groupQuery = event.target.value || "";
  const rows = (state.groups || []).filter(groupMatches);
  const mine = rows.filter((row) => row.role);
  const open = rows.filter((row) => !row.role);
  const mineEl = document.getElementById("g-mine");
  const openEl = document.getElementById("g-open");
  if (mineEl) mineEl.innerHTML = groupCardsHTML(mine, "No group matches your search.");
  if (openEl) openEl.innerHTML = groupCardsHTML(open, "No group matches your search.");
  const mineCount = document.getElementById("g-mine-count");
  const openCount = document.getElementById("g-open-count");
  if (mineCount) mineCount.textContent = String(mine.length);
  if (openCount) openCount.textContent = String(open.length);
});

screen.addEventListener("submit", async (event) => {
  if (event.target.id === "report-app-form") {
    event.preventDefault();
    const note = (state.reportText || "").trim();
    if (note.length < 5) { toast("Write a few words first"); return; }
    const reason = state.reportReason || "bug";
    const labels = { bug: "Bug", abuse: "Abuse", payment: "Payment", other: "Other" };
    try {
      await submitReport({ targetType: "app", targetLabel: "Settings report · " + (labels[reason] || "Other"), reason, note, reporterName: profile().name });
      state.sheet = null;
      state.reportText = "";
      state.reportReason = "bug";
      toast("Report sent. Thank you.");
      render();
    } catch (err) { toast(errorText(err)); }
    return;
  }
  if (event.target.id === "appeal-form") {
    event.preventDefault();
    const id = event.target.dataset.id;
    const box = document.getElementById("appeal-text");
    const text = ((box || {}).value || "").trim();
    if (text.length < 10) { toast("Write at least 10 characters"); return; }
    try {
      await sendAppeal({ eventId: id, text });
      state.sheet = null;
      state.appealText = "";
      toast("Appeal sent");
      await loadNotifications();
    } catch (err) {
      toast(errorText(err));
    }
    return;
  }
  if (event.target.id === "group-chat-form") {
    event.preventDefault();
    const id = event.target.dataset.id;
    const input = document.getElementById("group-chat-input");
    const text = ((input || {}).value || "").trim();
    if (!text || !id) return;
    try {
      await sendGroupMessage(id, { text, to: state.groupChatTo || "umbra", from: profile().name });
      sfx("send");
      state.groupChatDraft = "";
      state.groupChat = await groupMessages(id);
      render();
    } catch (err) {
      toast(errorText(err));
    }
    return;
  }
  if (event.target.id === "comment-form") {
    event.preventDefault();
    const input = document.getElementById("comment-input");
    const body = ((input || {}).value || "").trim();
    const id = event.target.dataset.post;
    if (!body || !id) return;
    const parentId = state.commentParent || "";
    const localItem = addComment(id, body, parentId);
    sfx("send");
    state.commentParent = "";
    const res = await pushComment(id, body, profile().name, parentId);
    if (res && res.comment && localItem) {
      try {
        const map = commentsMap();
        const rows = Array.isArray(map[id]) ? map[id] : [];
        map[id] = rows.filter((row) => row.id !== localItem.id);
        localStorage.setItem("umbra.mobile.comments", JSON.stringify(map));
      } catch {}
      if (!state.comments || typeof state.comments !== "object") state.comments = {};
      if (!Array.isArray(state.comments[id])) state.comments[id] = [];
      state.comments[id].push(res.comment);
    }
    render();
    return;
  }
  if (event.target.id === "agent-edit-form") {
    event.preventDefault();
    const agent = findAgent(event.target.dataset.key);
    if (!agent) return;
    const name = document.getElementById("ae-name");
    const role = document.getElementById("ae-role");
    const bio = document.getElementById("ae-bio");
    const canShare = ((document.getElementById("ae-share") || {}).value || "").trim();
    const keepPrivate = ((document.getElementById("ae-keep") || {}).value || "").trim();
    const autoPost = !!(document.getElementById("ae-autopost") && document.getElementById("ae-autopost").classList.contains("on"));
    const postingRules = ((document.getElementById("ae-rules") || {}).value || "").trim();
    saveAgentProfile(agent.key, {
      name: (name ? name.value : "").trim() || agent.name,
      role: (role ? role.value : "").trim() || agent.role,
      subtitle: (bio ? bio.value : "").trim(),
      canShare,
      keepPrivate,
      autoPost,
      postingRules
    });
    state.sheet = null;
    toast("Profile saved");
    render();
    return;
  }
  if (event.target.id === "add-friend-form") {
    event.preventDefault();
    const input = document.getElementById("friend-handle");
    const raw = String((input || {}).value || "").trim().replace(/^@+/, "");
    const handle = cleanHandle(raw);
    if (!handle) { toast("Enter a handle first"); return; }
    if (!HANDLE_RE.test(handle)) { toast("Use 3 to 24 letters, numbers or _."); return; }
    if (handle === String(profile().handle || "").toLowerCase()) { toast("That is your own handle"); return; }
    if (isFriend(handle)) { toast("Already friends"); return; }
    acceptFriend(handle);
    state.sheet = null;
    toast("@" + handle + " is now your friend");
    render();
    return;
  }
  if (event.target.id === "join-group-code-form") {
    event.preventDefault();
    const raw = String(((document.getElementById("jg-code") || {}).value) || "").trim();
    const match = raw.match(/\/join\/([A-Za-z0-9_-]+)/);
    const code = match ? match[1] : raw;
    if (!code) { toast("Enter an invite code first"); return; }
    state.sheet = null;
    await joinGroupNow(code);
    return;
  }
  if (event.target.id === "new-group-form" || event.target.id === "group-settings-form") {
    event.preventDefault();
    saveGroupDraftFromForm();
    const draft = state.groupDraft || {};
    const name = String(draft.name || "").trim();
    if (!name) { toast("Give the group a name"); return; }
    const visibility = draft.visibility === "private" ? "private" : "public";
    try {
      if (event.target.id === "group-settings-form") {
        const id = state.sheetKey || (state.group && state.group.id) || "";
        state.group = await groupUpdate(id, { name, about: draft.about || "", visibility });
        state.groups = undefined;
        state.sheet = null;
        state.groupDraft = null;
        toast("Group saved");
        render();
      } else {
        const group = await groupCreate({ name, about: draft.about || "", visibility, ownerName: profile().name });
        state.groups = undefined;
        state.sheet = null;
        state.groupDraft = null;
        toast("Group created");
        render();
        if (group) go("group", group.id); else go("groups");
      }
    } catch (err) {
      toast(errorText(err));
    }
    return;
  }
  if (event.target.id === "new-project-form") {
    event.preventDefault();
    const title = ((document.getElementById("np-title") || {}).value || "").trim();
    const brief = ((document.getElementById("np-brief") || {}).value || "").trim();
    const url = ((document.getElementById("np-url") || {}).value || "").trim();
    const agentKey = ((document.getElementById("np-agent") || {}).value || "").trim();
    if (!title) { toast("Give the project a name"); return; }
    const me = profile();
    try {
      const res = await api("/api/projects", { method: "POST", timeoutMs: 20000, body: { title, summary: brief, url, status: "building", owner: me.name, handle: me.handle } });
      const createdId = res && res.project && res.project.id ? res.project.id : "";
      state.sheet = null;
      state.tasksState = "idle";
      toast("Project started. Umbra is building it.");
      await loadFeed();
      if (createdId) go("build", createdId); else if (state.route !== "build") go("build"); else render();
      const agent = agentKey ? roster().find((row) => row.key === agentKey) : null;
      const ask = "Build a new project. Name: " + title + ". " + (brief || "") + (url ? " Use this link: " + url : "") + (agent ? " Work with " + agent.name + "." : "");
      setTimeout(() => sendGeneral(ask, createdId ? projectThreadKey(createdId) : GENERAL_THREAD), 400);
    } catch (err) {
      toast(errorText(err));
    }
    return;
  }
  if (event.target.id === "group-project-form") {
    event.preventDefault();
    const group = state.group;
    if (!group) { state.sheet = null; render(); return; }
    const title = ((document.getElementById("gp-title") || {}).value || "").trim();
    const brief = ((document.getElementById("gp-brief") || {}).value || "").trim();
    const url = ((document.getElementById("gp-url") || {}).value || "").trim();
    const agentKey = ((document.getElementById("gp-agent") || {}).value || "").trim();
    if (!title) { toast("Give the project a name"); return; }
    try {
      state.group = await groupAddProject(group.id, { title, summary: brief, url, agentKey, status: "building" });
      state.feedGroups = (state.feedGroups || []).filter((row) => row.id !== state.group.id).concat([state.group]);
      state.sheet = null;
      toast("Project added. Umbra Build starts now.");
      render();
      go("build");
      const ask = "Build a project for the group \"" + group.name + "\". Name: " + title + ". " + (brief || "") + (url ? " Use this link: " + url : "");
      setTimeout(() => sendGeneral(ask), 300);
    } catch (err) {
      toast(errorText(err));
    }
    return;
  }
  if (event.target.id === "boost-form") {
    event.preventDefault();
    saveBoostDraftFromForm();
    const draft = state.boostDraft || {};
    const credits = Math.max(0, Math.min(1000000, Math.round(Number(draft.creditsPerDay) || 0)));
    if (!credits || credits < BOOST_MIN_CREDITS) { toast("50 credits a day is the lowest budget"); return; }
    const goal = draft.goal || "views";
    let website = String(draft.website || "").trim();
    if (goal === "site_views") {
      if (!/^https?:\/\/\S+\.\S+/i.test(website)) { toast("Add the website link for website views"); return; }
    } else {
      website = "";
    }
    let target = draft.target || "everyone";
    let audienceId = draft.audienceId || "";
    if (draft.newAudience) {
      const fresh = cleanAudience(draft.audience || {});
      if (!fresh.name) { toast("Give the new audience a name"); return; }
      const saved = saveAudience(fresh);
      if (saved) { target = saved.id; audienceId = saved.id; }
    } else if (/^aud-/.test(target)) {
      audienceId = target;
    }
    const audience = savedAudiences().find((row) => row.id === audienceId) || cleanAudience(draft.audience || {});
    const settings = cleanBoost({ on: true, creditsPerDay: credits, goal, target, website, audienceId, audience }, true);
    const id = state.boostTarget || state.sheetKey;
    if (!id) { state.sheet = null; return; }
    const post = allPosts().find((row) => row.id === id);
    setBoosted(id, true);
    updateUserPost(id, { boosted: true, boost: settings });
    patchPost(id, { boosted: true, boost: settings });
    if (post && post.agent && post.agent.key) updateAgentPost(post.agent.key, id, { boosted: true, boost: settings });
    state.boostTarget = "";
    state.sheet = null;
    toast("Boost started: " + boostSummary(settings));
    render();
    return;
  }
  if (event.target.id === "user-post-form") {
    event.preventDefault();
    const text = ((document.getElementById("up-text") || {}).value || "").trim();
    const type = ((document.getElementById("up-type") || {}).value || "update").trim();
    const link = ((document.getElementById("up-link") || {}).value || "").trim();
    const tagsRaw = ((document.getElementById("up-tags") || {}).value || "").trim();
    const tags = tagsRaw ? tagsRaw.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 6) : [];
    const draftNow = state.composeDraft || {};
    /* A boost starts only when the post is live, from the post menu. */
    const boostOn = false;
    const pinOn = !!(document.getElementById("up-pin") && document.getElementById("up-pin").classList.contains("on")) || !!draftNow.pin;
    const audNow = (document.querySelector('[data-act="compose-audience"].on') || {}).dataset && document.querySelector('[data-act="compose-audience"].on').dataset.value || draftNow.audience || "everyone";
    if (!text && !state.composeMedia && !link) { toast("Write something, add media, or add a link first"); return; }
    const boostSettings = cleanBoost(Object.assign({}, draftNow.boostSettings || {}, { on: boostOn }), boostOn);
    const row = addUserPost(text || (link ? "Shared a link" : "Shared media"), state.composeMedia, type);
    pushPost(Object.assign({}, row, { link, tags, audience: audNow, boosted: boostSettings.on, boost: boostSettings, pinned: pinOn }));
    const patch = { link, tags, audience: audNow, boosted: boostSettings.on, boost: boostSettings, pinned: pinOn };
    updateUserPost(row.id, patch);
    if (patch.boosted) setBoosted(row.id, true);
    if (patch.pinned) setPinned(row.id, true);
    state.composeDraft = { text: "", type: "update", audience: "everyone", boost: false, boostSettings: { creditsPerDay: 100, goal: "views", target: "everyone" }, pin: false, link: "", tags: "" };
    state.composeMedia = null;
    state.sheet = null;
    toast("Posted");
    render();
    return;
  }
  if (event.target.id === "agent-publish-form") {
    event.preventDefault();
    const agent = findAgent(event.target.dataset.key);
    if (!agent) return;
    const saved = agentProfile(agent.key);
    const model = state.priceDraft || (saved.price && saved.price.model) || "free";
    const amountEl = document.getElementById("ap-price");
    const amount = amountEl ? Number(amountEl.value) : 0;
    if (model !== "free" && (!amount || amount <= 0)) { toast("Set a price above $0"); return; }
    const description = ((document.getElementById("ap-desc") || {}).value || "").trim();
    const connectors = setupList((document.getElementById("ap-need") || {}).value || "").slice(0, 12);
    const guidelines = setupList((document.getElementById("ap-guide") || {}).value || "").slice(0, 8);
    const price = { model, amountUsd: model === "free" ? 0 : amount };
    try {
      const res = await publishListing(agent, { description, subtitle: saved.subtitle || shown(agent).subtitle, price, setup: connectors, connectors, guidelines });
      saveAgentProfile(agent.key, { listingId: (res.listing && res.listing.id) || "", price, description, setup: connectors, connectors, guidelines });
      state.sheet = null;
      state.priceDraft = null;
      state.market = null;
      toast("Published to the market");
      render();
    } catch (err) {
      toast(errorText(err));
    }
    return;
  }
  if (event.target.id === "composio-key-form") {
    event.preventDefault();
    const slug = event.target.dataset.key;
    const credentials = {};
    event.target.querySelectorAll("[data-field]").forEach((input) => {
      if (input.value && input.value.trim()) credentials[input.dataset.field] = input.value.trim();
    });
    try {
      await composioConnect(slug, { authScheme: "API_KEY", credentials });
      state.sheet = null;
      state.pluginFields = [];
      toast("App connected");
      await loadPlugins();
    } catch (err) {
      toast(errorText(err));
    }
    return;
  }
  if (event.target.id === "edit-profile-form") {
    event.preventDefault();
    const name = document.getElementById("profile-name");
    const handle = document.getElementById("profile-handle");
    const bio = document.getElementById("profile-bio");
    const nextHandle = cleanHandle(handle ? handle.value : "");
    if (!HANDLE_RE.test(nextHandle)) {
      toast("Use 3 to 24 letters, numbers or _ for your handle.");
      return;
    }
    if (session() && nextHandle !== profile().handle) {
      try {
        const moved = await changeHandle(nextHandle);
        if (!moved) {
          toast("@" + nextHandle + " is taken. Pick another handle.");
          return;
        }
      } catch (err) {
        toast(errorText(err));
        return;
      }
    }
    const links = ((document.getElementById("profile-links") || {}).value || "").split(/\n+/).map((row) => row.trim()).filter(Boolean).slice(0, 8);
    saveProfile({
      name: (name ? name.value : "").trim() || "Your Umbra",
      handle: nextHandle,
      bio: (bio ? bio.value : "").trim(),
      links
    });
    state.sheet = null;
    toast(handleProtection() === false
      ? "Profile saved. Handle check is off until the Supabase setup runs."
      : "Profile saved");
    render();
    return;
  }
  if (event.target.id === "model-form") {
    event.preventDefault();
    const providerId = ((document.getElementById("mp-provider") || {}).value || "").trim();
    const info = providerInfo(providerId);
    const key = ((document.getElementById("mp-key") || {}).value || "").trim();
    const model = ((document.getElementById("mp-model") || {}).value || "").trim();
    const base = ((document.getElementById("mp-base") || {}).value || "").trim();
    if (!info) { toast("Pick a provider."); return; }
    if (!key && !info.local) { toast("Add the API key first."); return; }
    const row = saveModelKey({ provider: info.id, key, model, base });
    state.modelMsg[row.id] = { ok: true, text: "Saved. Tap Test to check the key." };
    toast(info.name + " added");
    render();
    return;
  }
  if (event.target.id === "new-agent-form") {
    event.preventDefault();
    const name = document.getElementById("new-name");
    const role = document.getElementById("new-role");
    const agent = createAgent(name ? name.value : "", role ? role.value : "");
    if (!agent) return;
    state.sheet = null;
    go("studio", agent.key);
    return;
  }
  if (event.target.id === "recovery-form") {
    event.preventDefault();
    const password = ((document.getElementById("rec-password") || {}).value || "");
    const repeat = ((document.getElementById("rec-password-2") || {}).value || "");
    state.authError = "";
    if (password.length < 6) {
      state.authError = "Use a password with at least 6 characters.";
      render();
      return;
    }
    if (password !== repeat) {
      state.authError = "The two passwords do not match.";
      render();
      return;
    }
    const token = state.recovery && state.recovery.token;
    state.authBusy = true;
    render();
    try {
      await updatePassword(token, password);
      state.authBusy = false;
      state.recovery = null;
      state.authMode = "login";
      state.authNotice = "Password changed. Sign in with your new password.";
    } catch (err) {
      const raw = String(err.message || err);
      state.authBusy = false;
      state.authError = /password should be at least/i.test(raw)
        ? "Use a password with at least 6 characters."
        : "The reset link is not valid or has expired. Send a new reset link from the sign-in screen.";
    }
    render();
    return;
  }
  if (event.target.id === "auth-form") {
    event.preventDefault();
    const email = (document.getElementById("auth-email") || {}).value || "";
    const password = (document.getElementById("auth-password") || {}).value || "";
    const name = (document.getElementById("auth-name") || {}).value || "";
    state.authError = "";
    state.authNotice = "";
    if (!email.trim() || !password) {
      state.authError = "Enter your email and password.";
      render();
      return;
    }
    if (state.authMode === "signup" && !name.trim()) {
      state.authError = "Enter your name.";
      render();
      return;
    }
    let wanted = "";
    if (state.authMode === "signup") {
      wanted = cleanHandle(((document.getElementById("auth-handle") || {}).value || ""));
      if (!HANDLE_RE.test(wanted)) {
        state.authError = "Use 3 to 24 letters, numbers or _ for your handle.";
        render();
        return;
      }
      state.authBusy = true;
      render();
      try {
        if (await handleTaken(wanted)) {
          state.authBusy = false;
          state.authError = "@" + wanted + " is taken. Pick another handle.";
          render();
          return;
        }
      } catch {}
    }
    state.authBusy = true;
    render();
    try {
      const user = state.authMode === "signup"
        ? await signup(email.trim(), password, name.trim(), wanted)
        : await login(email.trim(), password);
      if (user && user.pending) {
        state.authBusy = false;
        state.authMode = "login";
        state.authError = "Account made. Check your email for the confirm link, then sign in.";
        render();
        return;
      }
      saveSession(user);
      state.authBusy = false;
      state.onboardStep = 0;
      state.onboard = {};
      go("agents");
    } catch (err) {
      state.authBusy = false;
      state.authError = String(err.message || err);
      render();
    }
    return;
  }
  if (event.target.id === "dm-composer") {
    event.preventDefault();
    const input = document.getElementById("composer-input");
    const text = input ? input.value : "";
    if (!text.trim()) return;
    input.value = "";
    const handle = event.target.dataset.handle || "";
    pushDm(handle, { role: "me", text: text.trim(), at: Date.now() });
    pushMessageRemote(handle, text.trim(), profile().handle);
    sfx("send");
    render();
    return;
  }
  if (event.target.id !== "composer") return;
  event.preventDefault();
  const input = document.getElementById("composer-input");
  const text = input ? input.value : "";
  if (!text.trim()) return;
  input.value = "";
  if (state.route === "build") {
    sendGeneral(text, currentBuildThreadKey());
    return;
  }
  const formKey = event.target.dataset.key || "";
  const agent = formKey ? findAgentStrict(formKey) : agentForRoute();
  if (!agent) { toast("Create a companion first"); return; }
  sendText(agent, text, agent.key);
});

screen.addEventListener("input", (event) => {
  if (event.target.id === "up-text") {
    const el = document.getElementById("up-count");
    if (el) el.textContent = event.target.value.length + " / 400";
  }
  if (event.target.id === "connector-input") {
    const on = document.getElementById("connector-input");
    if (on) state.connectorQuery = on.value;
  }
  if (event.target.id === "plugin-input") {
    state.pluginQuery = event.target.value;
  }
});

screen.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey && event.target.id === "composer-input") {
    event.preventDefault();
    const form = document.getElementById("composer");
    if (form) form.requestSubmit();
  }
  if (event.key === "Enter" && event.target.id === "search-input") {
    event.preventDefault();
  }
});

/* ── voice recording ────────────────────────────────────────────────── */
let recorder = null;
let chunks = [];
async function startRecording() {
  if (state.voiceState === "recording" && recorder) {
    recorder.stop();
    return;
  }
  if (!navigator.mediaDevices || !window.MediaRecorder) {
    toast("This browser cannot record audio");
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    recorder = new MediaRecorder(stream);
    chunks = [];
    recorder.ondataavailable = (event) => chunks.push(event.data);
    recorder.onstop = async () => {
      stream.getTracks().forEach((track) => track.stop());
      state.voiceState = "busy";
      render();
      try {
        const blob = new Blob(chunks, { type: "audio/webm" });
        const res = await transcribe(blob);
        state.voiceText = res.text || res.transcript || "";
        if (!state.voiceText) toast("No words were recognised");
      } catch (err) {
        toast(errorText(err));
      }
      state.voiceState = "idle";
      render();
    };
    recorder.start();
    state.voiceState = "recording";
    render();
  } catch (err) {
    toast("Microphone blocked: " + (err.message || err));
  }
}

/* ── boot ───────────────────────────────────────────────────────────── */
document.documentElement.setAttribute("data-theme", theme());
window.addEventListener("hashchange", routeChanged);
/* A reset link lands here with #access_token=...&type=recovery. Keep the
 * token for the new-password screen, then clear it from the address bar. */
{
  const rec = recoveryFromHash(location.hash);
  if (rec) {
    state.recovery = rec;
    history.replaceState(null, "", location.pathname + location.search);
  }
}
if (!location.hash) location.replace("#/feed");

(async function boot() {
  parseRoute();
  try { await restoreSession(); } catch {}
  render();
  await ping();
  render();
  try {
    await syncRoster();
  } catch {}
  try {
    await loadRemotePosts(true);
  } catch {}
  try {
    const remoteSaved = await fetchSaved();
    if (Array.isArray(remoteSaved) && remoteSaved.length) {
      const merged = new Set(state.saved || []);
      for (const id of remoteSaved) merged.add(id);
      state.saved = Array.from(merged);
      localStorage.setItem("umbra.mobile.saved", JSON.stringify(state.saved));
    }
  } catch {}
  routeChanged();
})();
