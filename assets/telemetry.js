/* Umbra OS mobile — Usage & Telemetry (live node data).
 *
 * No fixtures: every figure on this screen comes from the Umbra backend via
 * the hub's same-origin /umbra proxy.
 *
 *   GET /api/billing/usage    per-user token/voice/action metering
 *   GET /api/usage/summary    disk, model spend, voice, memory, meetings, tier
 *   GET /api/plan/usage       plan, budget, spend per routing slot
 *   GET /api/account/credits  credit wallet + entitlements for the period
 *
 * /api/billing/usage is the endpoint this screen is meant to read, but this
 * node answers it with 500 "User not found" (no auth on this deployment), so
 * the panel shows that real error rather than invented metering. Nothing here
 * fabricates a number: an unavailable source renders "—" plus the server's
 * own message.
 */
(() => {
  'use strict';

  const view = document.getElementById('view-usage');
  if (!view) return;

  const get = (id) => document.getElementById(id);
  const num = new Intl.NumberFormat('en-IE', { maximumFractionDigits: 2 });
  const int = new Intl.NumberFormat('en-IE');
  const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 2 });

  const usd = new Intl.NumberFormat('en-IE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const show = (v) => (typeof v === 'number' && isFinite(v)) ? num.format(v) : '—';
  const money = (v) => (typeof v === 'number' && isFinite(v)) ? '$' + usd.format(v) : '—';

  async function api(path) {
    let res;
    try {
      res = await fetch('/umbra' + path, { headers: { 'Content-Type': 'application/json' } });
    } catch {
      throw new Error('backend unreachable — is :8787 up?');
    }
    let data = null;
    try { data = await res.json(); } catch { /* non-JSON error page */ }
    if (!res.ok) {
      const message = (data && (data.error || data.message)) || 'request failed';
      throw new Error(message + ' (HTTP ' + res.status + ')');
    }
    return data || {};
  }

  function metricCard(label, big, sub) {
    const card = document.createElement('div');
    card.className = 'metric-card';
    const name = document.createElement('span');
    name.textContent = label;
    const value = document.createElement('strong');
    value.textContent = big;
    const caption = document.createElement('small');
    caption.textContent = sub;
    card.append(name, value, caption);
    return card;
  }

  function barRow(host, name, ratio, label) {
    const row = document.createElement('div');
    row.className = 'agent-bar';
    const track = document.createElement('span');
    track.className = 'track';
    const fill = document.createElement('i');
    fill.style.width = Math.round(Math.max(0, Math.min(1, ratio || 0)) * 100) + '%';
    track.append(fill);
    const key = document.createElement('span');
    key.textContent = name;
    const val = document.createElement('strong');
    val.textContent = label;
    row.append(key, track, val);
    host.append(row);
  }

  function line(host, name, value) {
    const row = document.createElement('div');
    row.className = 'mix-line';
    const key = document.createElement('span');
    key.textContent = name;
    const val = document.createElement('strong');
    val.textContent = value;
    row.append(key, val);
    host.append(row);
  }

  function note(host, text) {
    const p = document.createElement('p');
    p.className = 'hub-note';
    p.textContent = text;
    host.append(p);
  }

  function renderHeader(summary, plan) {
    const subtitle = get('usage-subtitle');
    if (summary.status === 'rejected' && plan.status === 'rejected') {
      subtitle.textContent = 'Live data unavailable · ' + summary.reason.message;
      return {};
    }
    const s = summary.status === 'fulfilled' ? summary.value : {};
    const p = plan.status === 'fulfilled' ? plan.value : {};
    const bits = ['Live node'];
    if (p.planName) bits.push(String(p.planName));
    else if (s.tier) bits.push('tier ' + String(s.tier));
    bits.push('updated ' + new Date().toLocaleTimeString());
    subtitle.textContent = bits.join(' · ');
    return { s, p };
  }

  function renderCards(s, p) {
    const host = get('metric-choices');
    host.replaceChildren();
    const disk = s.disk || {};
    const voice = s.voice || {};
    const meetings = s.meetings || {};
    const budget = (p.budget || {});

    host.append(
      metricCard('Storage used', (typeof disk.usedGB === 'number' ? num.format(disk.usedGB) : '—') + ' GB',
        disk.totalGB ? 'of ' + num.format(disk.totalGB) + ' GB' : 'no quota reported'),
      metricCard('Model spend', money(budget.spentUsd != null ? budget.spentUsd : (s.models || {}).spent),
        budget.monthlyBudgetUsd ? 'of $' + usd.format(budget.monthlyBudgetUsd) + ' this month' : 'no budget on this tier'),
      metricCard('Voice minutes', (typeof voice.used === 'number' ? num.format(voice.used) : '—') + ' min',
        voice.limit ? 'of ' + num.format(voice.limit) + ' min' : 'no limit on this tier'),
      metricCard('Meetings held', show(meetings.used),
        meetings.limit ? 'of ' + int.format(meetings.limit) + ' allowed' : 'recordings'),
    );
  }

  function renderDisk(s) {
    const host = get('companion-bars');
    const total = get('disk-total');
    host.replaceChildren();
    const disk = s.disk || {};
    const agents = Object.entries(disk.agents || {}).sort((a, b) => (b[1].usedGB || 0) - (a[1].usedGB || 0));
    total.textContent = disk.totalGB ? num.format(disk.usedGB || 0) + ' of ' + num.format(disk.totalGB) + ' GB' : '—';
    if (!agents.length) { note(host, 'No companion PCs on this node.'); return; }
    const max = Math.max(...agents.map(([, d]) => d.usedGB || 0), 0.01);
    for (const [id, d] of agents) barRow(host, id, (d.usedGB || 0) / max, num.format(d.usedGB || 0) + ' GB');
  }

  function renderSlots(s, p) {
    const host = get('slot-bars');
    const total = get('slot-total');
    host.replaceChildren();
    // /api/plan/usage reports spentBySlot as bare dollars; /api/usage/summary
    // reports bySlot as {spent, budget}. Accept either shape, one reading.
    const slots = (p.budget && p.budget.spentBySlot) || (s.models && s.models.bySlot) || {};
    const entries = Object.entries(slots);
    const readSpent = (m) => typeof m === 'number' ? m : (m && typeof m.spent === 'number' ? m.spent : null);
    const readBudget = (m) => (m && typeof m === 'object' && typeof m.budget === 'number') ? m.budget : null;
    const accounted = entries.map(([, m]) => readSpent(m)).filter((v) => v !== null);
    total.textContent = accounted.length ? money(accounted.reduce((a, b) => a + b, 0)) + ' spent' : '—';
    if (!entries.length) { note(host, 'This node reports no routing slots.'); return; }
    const max = Math.max(...accounted, 0.01);
    for (const [slot, m] of entries) {
      const value = readSpent(m);
      const cap = readBudget(m);
      barRow(host, slot, value === null ? 0 : value / max,
        value === null ? 'n/a' : (cap ? money(value) + ' / $' + usd.format(cap) : money(value)));
    }
    if (!accounted.length) note(host, 'No metered spend recorded for this plan.');
  }

  function renderBilling(billing) {
    const host = get('billing-fields');
    const state = get('billing-state');
    const label = get('billing-note');
    const rawWrap = get('billing-raw-wrap');
    const raw = get('billing-raw');
    host.replaceChildren();
    rawWrap.hidden = true;

    if (billing.status === 'rejected') {
      state.textContent = 'unavailable';
      state.style.color = '#ff8a80';
      label.textContent = 'GET /api/billing/usage · ' + billing.reason.message;
      note(host, 'Token, voice and action metering lives behind this endpoint; the node refused it, so nothing is shown rather than sample figures.');
      return;
    }

    const data = billing.value || {};
    state.textContent = 'live';
    state.style.color = '';
    label.textContent = 'GET /api/billing/usage · answered ' + new Date().toLocaleTimeString();
    const entries = Object.entries(data).filter(([, v]) => v !== null && typeof v !== 'object');
    if (!entries.length) {
      note(host, 'Endpoint answered with no scalar figures.');
    } else {
      const numeric = entries.map(([, v]) => (typeof v === 'number' ? v : 0));
      const max = Math.max(...numeric, 1);
      for (const [key, v] of entries) {
        barRow(host, key, typeof v === 'number' ? v / max : 0,
          typeof v === 'number' ? compact.format(v) : String(v));
      }
    }
    raw.textContent = JSON.stringify(data, null, 2);
    rawWrap.hidden = false;
  }

  function renderCredits(credits) {
    const host = get('credits-breakdown');
    const total = get('credits-total');
    const period = get('credits-period');
    host.replaceChildren();

    if (credits.status === 'rejected') {
      total.textContent = '—';
      period.textContent = 'GET /api/account/credits · ' + credits.reason.message;
      return;
    }

    const wallet = credits.value.credits || {};
    total.textContent = int.format(Number(wallet.credits || 0)) + ' credits';
    period.textContent = 'Account wallet' + (wallet.period ? ' · period ' + wallet.period : '');
    const addons = wallet.addons || {};
    const rows = [
      ['Images', addons.images],
      ['Videos', addons.video],
      ['Call minutes', addons.phoneMinutes],
      ['Inbound calls', addons.inboundCalls],
      ['Phone calls', addons.phoneCalls],
    ];
    for (const [name, value] of rows) {
      if (typeof value !== 'number') continue;
      line(host, name, int.format(value));
    }
    if (!host.children.length) note(host, 'No entitlements reported for this period.');
  }

  let loading = false;
  async function load() {
    if (loading) return;
    loading = true;
    try {
      const [summary, plan, credits, billing] = await Promise.allSettled([
        api('/api/usage/summary'),
        api('/api/plan/usage'),
        api('/api/account/credits'),
        api('/api/billing/usage'),
      ]);
      const { s, p } = renderHeader(summary, plan);
      renderCards(s || {}, p || {});
      if (summary.status === 'fulfilled') {
        renderDisk(summary.value);
        renderSlots(summary.value, plan.status === 'fulfilled' ? plan.value : {});
      } else {
        get('companion-bars').replaceChildren();
        note(get('companion-bars'), 'GET /api/usage/summary · ' + summary.reason.message);
        get('disk-total').textContent = '—';
        get('slot-bars').replaceChildren();
        note(get('slot-bars'), 'Spend needs /api/usage/summary.');
        get('slot-total').textContent = '—';
      }
      renderBilling(billing);
      renderCredits(credits);
    } finally {
      loading = false;
    }
  }

  // The export's inline switchView() only toggles classes, so refresh when the
  // view opens and when the tab regains focus (numbers change server-side).
  new MutationObserver(() => {
    if (!view.classList.contains('hidden')) load();
  }).observe(view, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !view.classList.contains('hidden')) load();
  });

  window.loadUsage = load;
  load();
})();
