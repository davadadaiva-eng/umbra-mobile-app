/* Umbra OS mobile — Connectors (live backend, no local catalog).
 *
 *   GET  /api/connectors?limit=2000    the whole catalog (826 rows, 18 categories)
 *   GET  /api/connectors/readiness     per-connector state + required action
 *   GET  /api/connectors/:id/status    live status for one connector
 *   POST /api/connectors/:id/connect   {action:'oauth_redirect', authorizeUrl} or an error
 *   POST /api/connectors/:id/disconnect
 *
 * Requests go same-origin through the hub's /umbra proxy. Nothing is stored
 * on the device: "Added" is whatever the backend says is connected right now.
 */
(() => {
  'use strict';

  const view = document.getElementById('view-plugins');
  if (!view) return;

  const get = (id) => document.getElementById(id);
  const grid = get('tool-grid');
  const allTab = get('all-tools');
  const addedTab = get('added-tools');
  const search = get('tool-search');
  const categories = get('tool-category');
  const empty = get('no-tools');
  const status = get('tool-status');
  const note = view.querySelector('.hub-note');

  const RENDER_CAP = 80;
  const state = { items: [], tab: 'all', query: '', category: '', loaded: false, busy: null, poll: null };

  async function api(path, opts = {}) {
    const init = { headers: { 'Content-Type': 'application/json' }, ...opts };
    if (init.body && typeof init.body !== 'string') init.body = JSON.stringify(init.body);
    let res;
    try {
      res = await fetch('/umbra' + path, init);
    } catch {
      throw new Error('backend unreachable — is :8787 up?');
    }
    let data = null;
    try { data = await res.json(); } catch { /* non-JSON error page */ }
    if (!res.ok) {
      const message = (data && (data.error || data.message)) || ('request failed (HTTP ' + res.status + ')');
      throw new Error(message);
    }
    return data || {};
  }

  const slug = (id) => String(id).replace(/^saas-/, '');

  function toItem(catalogRow, ready) {
    const remote = ready || {};
    return {
      id: catalogRow.id,
      name: catalogRow.name || remote.provider || slug(catalogRow.id),
      category: catalogRow.category || 'Other',
      description: catalogRow.description || remote.action || '',
      logo: catalogRow.logoUrl || '',
      auth: catalogRow.authType || remote.authType || 'oauth',
      connected: remote.state === 'connected' || (remote.state === undefined && catalogRow.enabled === true),
      action: remote.action || '',
      state: remote.state || 'available',
    };
  }

  function tell(text) {
    status.textContent = text;
    if (note) note.textContent = text;
  }

  function logoNode(item) {
    const cap = document.createElement('span');
    cap.className = 'logo-cap';
    cap.dataset.brand = slug(item.id);
    if (item.logo) {
      const img = document.createElement('img');
      img.src = item.logo;
      img.alt = '';
      img.width = 28;
      img.height = 28;
      img.loading = 'lazy';
      img.addEventListener('error', () => {
        img.remove();
        cap.textContent = item.name.slice(0, 2).toUpperCase();
        cap.style.fontSize = '13px';
        cap.style.fontWeight = '650';
        cap.style.color = 'var(--muted)';
      });
      cap.append(img);
    } else {
      cap.textContent = item.name.slice(0, 2).toUpperCase();
      cap.style.fontSize = '13px';
      cap.style.fontWeight = '650';
      cap.style.color = 'var(--muted)';
    }
    return cap;
  }

  function buttonFor(item) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tool-switch';
    button.dataset.id = item.id;
    button.dataset.connected = String(item.connected);
    button.setAttribute('aria-pressed', String(item.connected));
    if (state.busy === item.id) {
      button.disabled = true;
      button.textContent = 'Working…';
      return button;
    }
    if (item.connected) {
      button.textContent = '✓ Connected';
      button.setAttribute('aria-label', 'Disconnect ' + item.name);
      return button;
    }
    button.textContent = '+ Add';
    button.setAttribute('aria-label', 'Connect ' + item.name);
    return button;
  }

  function render(focusId) {
    const needle = state.query.trim().toLowerCase();
    const matches = state.items.filter((item) =>
      (state.tab === 'all' || item.connected) &&
      (!state.category || state.category === item.category) &&
      ((item.name + ' ' + item.description + ' ' + item.category).toLowerCase().includes(needle)));

    allTab.querySelector('b').textContent = String(state.items.length);
    addedTab.querySelector('b').textContent = String(state.items.filter((i) => i.connected).length);
    allTab.setAttribute('aria-pressed', String(state.tab === 'all'));
    addedTab.setAttribute('aria-pressed', String(state.tab === 'connected'));

    grid.replaceChildren();
    const shown = matches.slice(0, RENDER_CAP);
    empty.hidden = matches.length > 0;
    if (!matches.length) {
      empty.textContent = needle || state.category
        ? 'No matching connectors. Try another search or category.'
        : state.tab === 'connected' ? 'Nothing is connected yet — add one from All connectors.' : 'The backend returned no connectors.';
    }

    const frag = document.createDocumentFragment();
    for (const [i, item] of shown.entries()) {
      const card = document.createElement('article');
      card.className = 'connector';
      card.style.setProperty('--delay', Math.min(i, 7) * 20 + 'ms');
      const heading = document.createElement('h2');
      heading.textContent = item.name;
      const desc = document.createElement('p');
      desc.textContent = item.description;
      card.append(logoNode(item), buttonFor(item), heading, desc);
      frag.append(card);
    }
    grid.append(frag);

    if (matches.length > shown.length) {
      const more = document.createElement('p');
      more.className = 'hub-note';
      more.textContent = 'Showing ' + shown.length + ' of ' + matches.length + ' — narrow the search to see the rest.';
      grid.append(more);
    }

    if (focusId) {
      const btn = grid.querySelector('[data-id="' + focusId + '"]') || allTab;
      btn.focus({ preventScroll: true });
    }
  }

  function stopPolling() {
    if (state.poll) { clearInterval(state.poll); state.poll = null; }
  }

  function watchConnection(id, name) {
    stopPolling();
    const deadline = Date.now() + 120000;
    state.poll = setInterval(async () => {
      if (Date.now() > deadline) { stopPolling(); tell('Still waiting on ' + name + '. Finish the authorization, then reopen this screen.'); return; }
      try {
        const res = await api('/api/connectors/' + encodeURIComponent(id) + '/status');
        const s = res.status || {};
        if (s.isConnected) {
          stopPolling();
          const item = state.items.find((i) => i.id === id);
          if (item) item.connected = true;
          tell(name + ' connected.');
          render(id);
        }
      } catch { /* keep waiting; the status endpoint may flap during OAuth */ }
    }, 4000);
  }

  async function connect(item, button) {
    state.busy = item.id;
    button.disabled = true;
    button.textContent = 'Working…';
    try {
      const res = await api('/api/connectors/' + encodeURIComponent(item.id) + '/connect', { method: 'POST', body: {} });
      const url = res.authorizeUrl || (res.redirectUrl || '');
      if (url) {
        const win = window.open(url, '_blank', 'noopener,noreferrer');
        if (!win) window.location.href = url;
        tell('Authorize ' + item.name + ' — waiting for the backend to confirm…');
        watchConnection(item.id, item.name);
      } else if (res.action === 'connected' || res.connected) {
        item.connected = true;
        tell(item.name + ' connected.');
      } else {
        tell(res.message || item.name + ': ' + (res.action || 'no action returned by the backend'));
      }
    } catch (err) {
      tell(item.name + ': ' + (err.message || err));
    } finally {
      state.busy = null;
      render();
    }
  }

  async function disconnect(item) {
    state.busy = item.id;
    render();
    try {
      await api('/api/connectors/' + encodeURIComponent(item.id) + '/disconnect', { method: 'POST', body: {} });
      item.connected = false;
      tell(item.name + ' disconnected.');
    } catch (err) {
      tell(item.name + ': ' + (err.message || err));
    } finally {
      state.busy = null;
      render(item.id);
    }
  }

  grid.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-id]');
    if (!button || button.disabled) return;
    const item = state.items.find((i) => i.id === button.dataset.id);
    if (!item) return;
    if (item.connected) {
      if (window.confirm('Disconnect ' + item.name + '? Tools using it stop working until you reconnect.')) disconnect(item);
      return;
    }
    connect(item, button);
  });

  allTab.addEventListener('click', () => { state.tab = 'all'; render(); });
  addedTab.addEventListener('click', () => { state.tab = 'connected'; render(); });
  search.addEventListener('input', () => { state.query = search.value; render(); });
  categories.addEventListener('change', () => { state.category = categories.value; render(); });

  function fillCategories() {
    const current = categories.value;
    const seen = [...new Set(state.items.map((i) => i.category))].sort();
    categories.replaceChildren(new Option('All categories', ''));
    for (const category of seen) categories.add(new Option(category, category));
    categories.value = seen.includes(current) ? current : '';
    state.category = categories.value;
  }

  let loading = false;
  async function load() {
    if (loading) return;
    loading = true;
    if (!state.loaded && note) note.textContent = 'Reading the live connector catalog…';
    try {
      const [catalog, readiness] = await Promise.all([
        api('/api/connectors?limit=2000'),
        api('/api/connectors/readiness'),
      ]);
      const rows = Array.isArray(catalog.connectors) ? catalog.connectors
        : (catalog.connectors && catalog.connectors.connectors) || [];
      const ready = new Map(((readiness.readiness && readiness.readiness.connectors) || readiness.connectors || [])
        .map((c) => [c.connectorId, c]));
      const items = rows.map((row) => toItem(row, ready.get(row.id)));
      const known = new Set(items.map((i) => i.id));
      for (const [id, row] of ready) {
        if (!known.has(id)) items.push(toItem({ id, name: row.provider || id }, row));
      }
      state.items = items;
      state.loaded = true;
      const connected = items.filter((i) => i.connected).length;
      if (!categories.dataset.filled) { fillCategories(); categories.dataset.filled = '1'; }
      tell('Live · ' + items.length + ' connectors · ' + connected + ' connected');
      render();
    } catch (err) {
      empty.hidden = false;
      empty.textContent = 'Connectors are offline: ' + (err.message || err);
      tell('Connectors: ' + (err.message || err));
    } finally {
      loading = false;
    }
  }

  // The export's switchView() only toggles classes.
  new MutationObserver(() => {
    if (!view.classList.contains('hidden')) load();
  }).observe(view, { attributes: true, attributeFilter: ['class'] });

  window.loadConnectors = load;
  load();
})();
