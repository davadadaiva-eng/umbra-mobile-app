/* Umbra OS mobile — Shop (live backend, Stitch (6) design).
 *
 * Drives the export's exact shop DOM (view-shop, shop-balance-*, shop-pack-*,
 * shop-buy, shop-checkout dialog) with live data — no demo balances:
 *
 *   GET  /api/billing/addons            server-priced packs + credit bundles
 *   GET  /api/account/credits           credit balance + purchased usage
 *   POST /api/account/purchases         buy a pack (the server prices it)
 *   POST /api/billing/credits/checkout  Stripe Checkout for a credit top-up
 *
 * Requests go same-origin through the hub's /umbra proxy to the Umbra
 * backend, so this works on PC and on the phone over LAN. Nothing about
 * money is stored on the device: the balance is the backend's users.credits,
 * grants live in addon_grants. Credits are only minted by a Stripe payment
 * confirming through the billing webhook, so the shop cannot be topped up
 * for free.
 */
(() => {
  'use strict';

  const shop = document.getElementById('view-shop');
  if (!shop) return;

  const get = (id) => document.getElementById(id);
  const buy = get('shop-buy');
  const checkout = get('shop-checkout');
  const status = get('shop-status');
  if (!buy || !checkout) return;

  // Server pack categories mapped onto the design's tabs. "minutes" and
  // "calls" share the design's Calls tab; "bundles" gets the extra filter
  // button added in index.html (styled by the existing .shop-filters CSS).
  const TAB_CATEGORIES = {
    images: ['images'],
    video: ['video'],
    calls: ['minutes', 'calls'],
    bundles: ['bundles'],
  };
  const TAB_LEGENDS = {
    images: 'Choose an image pack',
    video: 'Choose a video pack',
    calls: 'Choose a call pack',
    bundles: 'Choose a bundle',
    credits: 'Choose a credit pack',
  };

  const money = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' });
  const number = new Intl.NumberFormat('en-IE');
  const creditLabel = (amount) => number.format(amount) + ' credits';

  const state = {
    packs: [],
    bundles: [],
    credits: 0,
    addons: {},
    product: 'images',
    packIndex: 0,
    pending: null,
    busy: false,
    loaded: false,
  };

  async function api(path, opts = {}) {
    const init = { headers: { 'Content-Type': 'application/json' }, ...opts };
    if (init.body && typeof init.body !== 'string') init.body = JSON.stringify(init.body);
    let res;
    try {
      res = await fetch('/umbra' + path, init);
    } catch {
      throw new Error('the shop server is unreachable — is the hub running?');
    }
    let data = null;
    try { data = await res.json(); } catch { /* non-JSON error page */ }
    if (!res.ok) {
      const message = (data && (data.error || data.message)) || ('request failed (' + res.status + ')');
      throw new Error(message);
    }
    return data || {};
  }

  function packsFor(product) {
    if (product === 'credits') return [];
    const cats = TAB_CATEGORIES[product] || [];
    return state.packs.filter((pack) => cats.includes(pack.category));
  }

  function getSelectedOrder() {
    if (state.product === 'credits') {
      const bundle = state.bundles[state.packIndex];
      return { type: 'topup', bundle, label: '+' + creditLabel(bundle.credits), cost: money.format(bundle.priceCents / 100) };
    }
    const pack = packsFor(state.product)[state.packIndex];
    return { type: 'spend', pack, label: pack.title, cost: creditLabel(pack.credits) };
  }

  function renderBalances() {
    get('shop-balance-credits').textContent = number.format(state.credits);
    get('shop-balance-images').textContent = number.format(state.addons.images || 0);
    get('shop-balance-video').textContent = number.format(state.addons.video || 0);
    get('shop-balance-calls').textContent = number.format(state.addons.phoneMinutes || 0);
    renderAction();
  }

  function renderAction() {
    const note = get('shop-pack-note');
    if (!state.loaded) {
      buy.disabled = true;
      get('shop-buy-price').textContent = '';
      if (note) note.textContent = 'Loading live prices…';
      return;
    }
    let order = null;
    try { order = getSelectedOrder(); } catch { /* empty catalog */ }
    if (!order || (order.type === 'spend' && !order.pack) || (order.type === 'topup' && !order.bundle)) {
      buy.disabled = true;
      get('shop-buy-price').textContent = '';
      if (note) note.textContent = state.packs.length ? 'No packs in this category.' : 'No packs are published by this deployment yet.';
      return;
    }
    const isTopup = order.type === 'topup';
    const shortage = isTopup ? 0 : Math.max(0, Number(order.pack.credits || 0) - state.credits);
    get('shop-buy-label').textContent = isTopup ? 'Buy credits' : 'Spend credits';
    get('shop-buy-price').textContent = order.cost;
    buy.disabled = shortage > 0 || state.busy;
    if (note) {
      note.textContent = isTopup ? 'Secure card checkout · Stripe'
        : shortage > 0 ? 'Add ' + creditLabel(shortage) + ' to buy this pack.' : '';
    }
  }

  function selectCategory(category) {
    state.product = category;
    state.packIndex = 0;
    shop.dataset.product = category;
    for (const button of shop.querySelectorAll('[data-shop-category]')) {
      button.setAttribute('aria-pressed', String(button.dataset.shopCategory === category));
    }
    get('shop-pack-legend').textContent = TAB_LEGENDS[category] || 'Choose a pack';
    const container = get('shop-pack-options');
    const options = category === 'credits'
      ? state.bundles.map((bundle) => ['+' + creditLabel(bundle.credits), money.format(bundle.priceCents / 100)])
      : packsFor(category).map((pack) => [pack.title, creditLabel(pack.credits)]);
    container.replaceChildren();
    options.forEach(([label, cost], index) => {
      const option = document.createElement('label');
      option.className = 'shop-pack';
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'shop-pack';
      input.checked = index === 0;
      input.addEventListener('change', () => {
        state.packIndex = index;
        renderAction();
      });
      const quantity = document.createElement('strong');
      quantity.textContent = label;
      const price = document.createElement('span');
      price.textContent = cost;
      option.append(input, quantity, price);
      container.append(option);
    });
    renderAction();
  }

  function review(order) {
    state.pending = order;
    const isTopup = order.type === 'topup';
    get('shop-checkout-title').textContent = isTopup ? 'Review credit purchase' : 'Spend credits?';
    get('shop-checkout-note').textContent = isTopup
      ? 'You will be redirected to Stripe to complete payment. Credits arrive once it clears.'
      : 'Credits will be deducted from your balance immediately.';
    get('shop-confirm').textContent = isTopup ? 'Buy credits' : 'Confirm redemption';
    get('shop-order-pack').textContent = order.label;
    get('shop-order-price').textContent = order.cost;
    checkout.returnValue = '';
    if (!checkout.open) checkout.showModal();
  }

  async function commit(order) {
    if (state.busy) return;
    state.busy = true;
    renderAction();
    try {
      if (order.type === 'topup') {
        const res = await api('/api/billing/credits/checkout', {
          method: 'POST',
          body: { bundleId: order.bundle.id },
        });
        const url = res && res.checkout && res.checkout.url;
        if (!url) throw new Error('Stripe did not return a checkout URL.');
        const win = window.open(url, '_blank', 'noopener,noreferrer');
        if (!win) window.location.href = url;
        status.textContent = 'Finish the payment in Stripe — ' + creditLabel(order.bundle.credits) + ' appear here once it clears.';
      } else {
        const idempotencyKey = 'pack:' + order.pack.id + ':' + Date.now().toString(36)
          + Math.random().toString(36).slice(2, 8);
        await api('/api/account/purchases', {
          method: 'POST',
          body: { packId: order.pack.id, idempotencyKey },
        });
        status.textContent = 'Added ' + order.pack.title + ' · ' + creditLabel(order.pack.credits) + ' spent.';
        await refreshBalances();
      }
    } catch (err) {
      status.textContent = 'Purchase failed: ' + (err.message || err);
      try { await refreshBalances(); } catch { /* keep stale numbers, message stands */ }
    } finally {
      state.busy = false;
      renderAction();
    }
  }

  async function refreshBalances() {
    const account = await api('/api/account/credits');
    const wallet = (account && account.credits) || {};
    state.credits = Number(wallet.credits || 0);
    state.addons = wallet.addons || {};
    renderBalances();
  }

  async function load() {
    state.loaded = false;
    renderAction();
    try {
      const catalog = await api('/api/billing/addons');
      state.packs = Array.isArray(catalog.packs) ? catalog.packs : [];
      state.bundles = Array.isArray(catalog.creditBundles) ? catalog.creditBundles : [];
      await refreshBalances();
      state.loaded = true;
      selectCategory(state.product);
      if (!status.textContent) status.textContent = '';
    } catch (err) {
      status.textContent = 'Shop is offline: ' + (err.message || err);
      const note = get('shop-pack-note');
      if (note) note.textContent = 'Shop is offline: ' + (err.message || err);
      buy.disabled = true;
    }
  }

  for (const button of shop.querySelectorAll('[data-shop-category]')) {
    button.addEventListener('click', () => {
      if (button.dataset.shopCategory !== state.product) selectCategory(button.dataset.shopCategory);
    });
  }
  buy.addEventListener('click', () => {
    try { review(getSelectedOrder()); } catch { /* nothing selectable */ }
  });
  get('shop-jump-to-topup').addEventListener('click', () => {
    if (state.product !== 'credits') selectCategory('credits');
    shop.querySelector('[data-shop-category="credits"]').focus();
  });
  get('shop-back').addEventListener('click', () => {
    switchView('chat');
    document.querySelector('#view-chat [aria-controls="sidebar-drawer"]').focus({ preventScroll: true });
  });
  checkout.addEventListener('close', () => {
    const order = state.pending;
    state.pending = null;
    if (!order || checkout.returnValue !== 'buy') return;
    commit(order);
  });

  // The export's inline switchView() shows the shop without calling us, so
  // refresh whenever the view opens, and when the tab regains focus (Stripe
  // payments complete in a separate window).
  new MutationObserver(() => {
    if (!shop.classList.contains('hidden')) load();
  }).observe(shop, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !shop.classList.contains('hidden')) load();
  });

  window.loadShop = load;
  selectCategory('images');
  load();
})();
