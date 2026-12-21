/* Umbra OS — Shop (backend-backed).
*
* Fills the design's #view-shop section from the real backend:
*
*   GET  /api/billing/addons            server-priced packs + credit bundles
*   GET  /api/account/credits           credit balance + purchased usage
*   POST /api/account/purchases         buy a pack (the server prices it)
*   POST /api/billing/credits/checkout  Stripe Checkout for a credit top-up
*
* Nothing about money is stored on this device: the balance is the backend's
* `users.credits`, grants live in `addon_grants`. Credits can only be added by
* a Stripe payment confirming through the billing webhook.
*/
(() => {
	"use strict";
	const CREDITS = "credits";
	const ORDER = [
		"images",
		"video",
		"minutes",
		"calls",
		"bundles"
	];
	const ICONS = {
		images: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><rect x=\"3\" y=\"4\" width=\"18\" height=\"16\" rx=\"3\"/><circle cx=\"8\" cy=\"9\" r=\"1.4\"/><path d=\"m4 17 5-5 3 3 3-4 6 6\"/></svg>",
		video: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"3\"/><path d=\"m10 9 5 3-5 3z\"/></svg>",
		minutes: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><circle cx=\"12\" cy=\"12\" r=\"8\"/><path d=\"M12 8v4l3 2\"/></svg>",
		calls: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><path d=\"M8 3 5 4c-2 1-1 6 3 11s9 7 11 5l2-3-5-3-2 2c-2-1-5-4-6-6l2-2z\"/></svg>",
		bundles: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><path d=\"m12 3 8 4v10l-8 4-8-4V7z\"/><path d=\"m4 7 8 4 8-4M12 11v10\"/></svg>",
		[CREDITS]: "<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linejoin=\"round\" stroke-linecap=\"round\"><ellipse cx=\"12\" cy=\"7\" rx=\"8\" ry=\"3\"/><path d=\"M4 7v5c0 4 16 4 16 0V7M4 12v5c0 4 16 4 16 0v-5\"/></svg>"
	};
	const LABELS = {
		images: "Images",
		video: "Video",
		minutes: "Call minutes",
		calls: "Calls",
		bundles: "Bundles",
		[CREDITS]: "Credits"
	};
	const state = {
		loading: false,
		loaded: false,
		error: "",
		signedOut: false,
		packs: [],
		bundles: [],
		credits: 0,
		addons: {},
		period: "",
		category: "",
		index: 0,
		busy: "",
		note: "",
		pending: null,
		picked: false
	};
	const money = (value) => Number(value || 0).toLocaleString("en-US");
	const usd = (cents) => {
		const value = Number(cents || 0) / 100;
		return "$" + (Number.isInteger(value) ? value.toFixed(0) : value.toFixed(2));
	};
	const el = (id) => document.getElementById(id);
	function setText(id, text) {
		const node = el(id);
		if (node) node.textContent = text;
	}
	function notify(message, ms = 3600) {
		let node = el("umbra-toast");
		if (!node) {
			node = document.createElement("div");
			node.id = "umbra-toast";
			node.setAttribute("role", "status");
			node.style.cssText = [
				"position:fixed",
				"left:50%",
				"bottom:26px",
				"transform:translateX(-50%)",
				"z-index:80",
				"max-width:min(520px,calc(100vw - 40px))",
				"padding:10px 16px",
				"border-radius:12px",
				"font-size:12.5px",
				"line-height:1.45",
				"background:var(--strong,#292632)",
				"color:var(--page,#fff)",
				"box-shadow:0 12px 28px rgba(0,0,0,.28)",
				"opacity:0",
				"transition:opacity .2s ease",
				"pointer-events:none",
				"text-align:center"
			].join(";");
			document.body.appendChild(node);
		}
		node.textContent = message;
		node.style.opacity = "1";
		clearTimeout(node._timer);
		node._timer = setTimeout(() => {
			node.style.opacity = "0";
		}, ms);
	}
	/** The app bridge (umbra-app.js) owns the base URL and the session token. */
	function api(path, opts) {
		const bridge = window.UmbraBackend;
		if (!bridge || typeof bridge.api !== "function") {
			return Promise.reject(new Error("Backend bridge not loaded — reload the app."));
		}
		return bridge.api(path, opts || {});
	}
	const isAuthError = (message) => /authentication required|unauthori[sz]ed|sign in|401/i.test(String(message || ""));
	function grantedText(grants) {
		const parts = [];
		Object.keys(grants || {}).forEach((key) => {
			const amount = money(grants[key]);
			if (key === "video") parts.push(amount + " video minutes");
			else if (key === "images") parts.push(amount + " image renders");
			else if (key === "phoneMinutes") parts.push(amount + " call minutes");
			else if (key === "phoneCalls") parts.push(amount + " outbound calls");
			else if (key === "inboundCalls") parts.push(amount + " inbound calls");
			else parts.push(amount + " " + key);
		});
		return parts.join(" + ");
	}
	/* ── data ─────────────────────────────────────────────────────────── */
	async function load() {
		if (!window.UmbraBackend) {
			state.error = "Backend bridge not loaded — reload the app.";
			render();
			return;
		}
		state.loading = true;
		state.error = "";
		state.note = "";
		render();
		try {
			const [catalog, credits] = await Promise.all([api("/api/billing/addons"), api("/api/account/credits")]);
			state.packs = Array.isArray(catalog.packs) ? catalog.packs : [];
			state.bundles = Array.isArray(catalog.creditBundles) ? catalog.creditBundles : [];
			const account = credits && credits.credits || {};
			state.credits = Number(account.credits || 0);
			state.addons = account.addons || {};
			state.period = account.period || "";
			state.signedOut = false;
			state.loaded = true;
			if (!state.picked) state.category = categories()[0] || CREDITS;
		} catch (err) {
			const message = err && err.message || String(err);
			if (isAuthError(message)) {
				state.signedOut = true;
				state.error = "Sign in to your Umbra account to see credits and buy packs.";
			} else {
				state.signedOut = false;
				state.error = message;
			}
			state.packs = [];
			state.bundles = [];
			state.loaded = false;
		} finally {
			state.loading = false;
			render();
		}
	}
	async function purchase(pack) {
		if (state.busy) return;
		state.busy = pack.id;
		state.note = "";
		render();
		try {
			const idempotencyKey = "pack:" + pack.id + ":" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
			const res = await api("/api/account/purchases", {
				method: "POST",
				body: {
					packId: pack.id,
					idempotencyKey
				}
			});
			const result = res && res.purchase || {};
			if (result.credits !== undefined) state.credits = Number(result.credits) || 0;
			if (result.addons && typeof result.addons === "object") state.addons = result.addons;
			state.note = "Added " + grantedText(pack.grants) + " · " + money(pack.credits) + " credits spent.";
			notify(state.note);
		} catch (err) {
			const message = err && err.message || String(err);
			if (isAuthError(message)) state.signedOut = true;
			state.note = "Purchase failed: " + message;
			notify(message, 4600);
			await load();
		} finally {
			state.busy = "";
			render();
		}
	}
	async function topUp(bundle) {
		if (state.busy) return;
		state.busy = "topup";
		state.note = "";
		render();
		try {
			const res = await api("/api/billing/credits/checkout", {
				method: "POST",
				body: { bundleId: bundle.id }
			});
			const url = res && res.checkout && res.checkout.url;
			if (!url) throw new Error("Stripe did not return a checkout URL.");
			openExternal(url);
			state.note = "Finish the payment in Stripe — " + money(bundle.credits) + " credits appear here once it clears.";
			notify(state.note, 5200);
		} catch (err) {
			const message = err && err.message || String(err);
			if (isAuthError(message)) state.signedOut = true;
			state.note = "Top-up failed: " + message;
			notify(message, 4600);
		} finally {
			state.busy = "";
			render();
		}
	}
	/** Stripe Checkout needs a real browser: the Electron window denies window.open. */
	function openExternal(url) {
		const desktop = window.umbraDesktop;
		if (desktop && typeof desktop.openExternal === "function") {
			Promise.resolve(desktop.openExternal(url)).catch(() => {
				window.open(url, "_blank", "noopener,noreferrer");
			});
			return;
		}
		const win = window.open(url, "_blank", "noopener,noreferrer");
		if (!win) window.location.href = url;
	}
	/* ── selection ────────────────────────────────────────────────────── */
	function categories() {
		const present = [];
		state.packs.forEach((pack) => {
			const id = String(pack.category || "");
			if (id && present.indexOf(id) === -1) present.push(id);
		});
		present.sort((a, b) => {
			const ai = ORDER.indexOf(a);
			const bi = ORDER.indexOf(b);
			return (ai === -1 ? ORDER.length : ai) - (bi === -1 ? ORDER.length : bi) || a.localeCompare(b);
		});
		return present.concat(CREDITS);
	}
	function categoryLabel(id) {
		if (LABELS[id]) return LABELS[id];
		const words = String(id || "").replace(/[-_]+/g, " ").trim();
		if (!words) return "Other";
		return words.charAt(0).toUpperCase() + words.slice(1);
	}
	function options() {
		if (state.category === CREDITS) {
			return state.bundles.map((bundle) => ({
				type: "topup",
				id: bundle.id,
				title: "+" + money(bundle.credits) + " credits",
				detail: usd(bundle.priceCents) + " · Stripe checkout",
				cost: usd(bundle.priceCents),
				bundle
			}));
		}
		return state.packs.filter((pack) => String(pack.category || "") === state.category).map((pack) => {
			const save = Number(pack.save || 0);
			return {
				type: "spend",
				id: pack.id,
				title: grantedText(pack.grants) || pack.title,
				detail: money(pack.credits) + " credits" + (save > 0 ? " · save " + money(save) : ""),
				cost: money(pack.credits) + " credits",
				pack
			};
		});
	}
	/* ── render ───────────────────────────────────────────────────────── */
	function renderWallet() {
		const ready = state.loaded && !state.signedOut;
		setText("shop-balance-credits", ready ? money(state.credits) : "—");
		setText("shop-balance-images", ready ? money(state.addons.images || 0) : "—");
		setText("shop-balance-video", ready ? money(state.addons.video || 0) : "—");
		setText("shop-balance-calls", ready ? money(state.addons.phoneMinutes || 0) : "—");
	}
	function renderFilters() {
		const host = el("shop-filters");
		if (!host) return;
		const list = categories();
		if (list.indexOf(state.category) === -1) state.category = list[0];
		host.replaceChildren();
		list.forEach((id) => {
			const button = document.createElement("button");
			button.type = "button";
			button.setAttribute("data-shop-category", id);
			button.setAttribute("aria-pressed", String(id === state.category));
			const key = document.createElement("span");
			key.className = "shop-key-icon";
			key.setAttribute("aria-hidden", "true");
			key.innerHTML = ICONS[id] || ICONS.bundles;
			if (!LABELS[id]) button.style.setProperty("--key", "#cfd8e3");
			button.append(key, document.createTextNode(categoryLabel(id)));
			button.addEventListener("click", () => {
				if (state.category === id) return;
				state.picked = true;
				state.category = id;
				state.index = 0;
				render();
			});
			host.appendChild(button);
		});
	}
	function renderPacks() {
		const host = el("shop-pack-options");
		if (!host) return;
		host.replaceChildren();
		const list = options();
		if (state.index >= list.length) state.index = 0;
		const legend = el("shop-pack-legend");
		if (legend) {
			legend.textContent = state.category === CREDITS ? "Choose a credit pack" : "Choose a " + categoryLabel(state.category).toLowerCase() + " pack";
		}
		if (!list.length) {
			const empty = document.createElement("p");
			empty.className = "shop-note";
			if (state.loading && !state.loaded) empty.textContent = "Loading packs…";
			else if (state.signedOut) empty.textContent = "Sign in to see packs and credits.";
			else if (state.error) empty.textContent = state.error;
			else if (state.category === CREDITS) empty.textContent = "No credit bundles are published by this deployment.";
			else empty.textContent = "No packs in this category.";
			host.appendChild(empty);
			return;
		}
		list.forEach((item, index) => {
			const option = document.createElement("label");
			option.className = "shop-pack";
			option.dataset.pack = item.id;
			const input = document.createElement("input");
			input.type = "radio";
			input.name = "shop-pack";
			input.checked = index === state.index;
			input.addEventListener("change", () => {
				state.index = index;
				renderAction();
			});
			const title = document.createElement("strong");
			title.textContent = item.title;
			const detail = document.createElement("span");
			detail.textContent = item.detail;
			option.append(input, title, detail);
			host.appendChild(option);
		});
	}
	function renderAction() {
		const buy = el("shop-buy");
		const note = el("shop-pack-note");
		if (!buy) return;
		const list = options();
		const item = list[state.index];
		if (!item) {
			buy.disabled = true;
			setText("shop-buy-label", state.category === CREDITS ? "Buy credits" : "Spend credits");
			setText("shop-buy-price", "");
			if (note) note.textContent = "";
			return;
		}
		const isTopup = item.type === "topup";
		const short = isTopup ? 0 : Math.max(0, Number(item.pack.credits || 0) - state.credits);
		setText("shop-buy-label", isTopup ? "Buy credits" : "Spend credits");
		setText("shop-buy-price", item.cost);
		buy.disabled = !state.loaded || !!state.busy || short > 0;
		buy.setAttribute("aria-label", isTopup ? "Buy " + money(item.bundle.credits) + " credits for " + usd(item.bundle.priceCents) : short > 0 ? "Not enough credits: " + item.pack.title + " costs " + money(item.pack.credits) + " credits" : "Buy " + item.pack.title + " for " + money(item.pack.credits) + " credits");
		if (!note) return;
		if (state.busy) note.textContent = "Working…";
		else if (short > 0) note.textContent = "Add " + money(short) + " credits to buy this pack.";
		else if (isTopup) note.textContent = "Credits land in your balance once the Stripe payment clears.";
		else note.textContent = item.pack.blurb || "";
	}
	function renderStatus() {
		let message = state.note;
		if (!message) {
			if (state.loading && !state.loaded) message = "Loading your balance…";
			else if (state.signedOut) message = "Sign in to your Umbra account to see credits.";
			else if (state.error) message = state.error;
			else if (state.loaded && state.period) message = "Balance for " + state.period + ".";
		}
		setText("shop-status", message);
	}
	function render() {
		const view = el("view-shop");
		if (view) {
			const silhouette = state.category === "minutes" ? "calls" : state.category;
			view.dataset.product = [
				"images",
				"video",
				"calls",
				CREDITS
			].indexOf(silhouette) === -1 ? "" : silhouette;
		}
		renderWallet();
		renderFilters();
		renderPacks();
		renderAction();
		renderStatus();
	}
	/* ── checkout dialog ──────────────────────────────────────────────── */
	function openCheckout() {
		const item = options()[state.index];
		if (!item) return;
		const dialog = el("shop-checkout");
		if (!dialog) return;
		state.pending = item;
		const isTopup = item.type === "topup";
		setText("shop-checkout-title", isTopup ? "Review credit purchase" : "Spend credits?");
		setText("shop-checkout-note", isTopup ? "Stripe checkout opens in your browser. Credits are added once the payment clears." : "Credits are deducted immediately and the usage is added to your balance.");
		setText("shop-confirm", isTopup ? "Continue to Stripe" : "Confirm purchase");
		setText("shop-order-pack", item.title);
		setText("shop-order-price", item.cost);
		dialog.returnValue = "";
		if (typeof dialog.showModal === "function") dialog.showModal();
		else {
			const go = window.confirm("Buy " + item.title + " for " + item.cost + "?");
			if (go) isTopup ? topUp(item.bundle) : purchase(item.pack);
		}
	}
	function wireCheckout() {
		const dialog = el("shop-checkout");
		if (!dialog) return;
		dialog.addEventListener("close", () => {
			const item = state.pending;
			state.pending = null;
			if (!item || dialog.returnValue !== "buy") return;
			if (item.type === "topup") topUp(item.bundle);
			else purchase(item.pack);
		});
	}
	/* ── wiring ───────────────────────────────────────────────────────── */
	const shopOpen = () => {
		const view = el("view-shop");
		return !!view && !view.classList.contains("hidden");
	};
	function init() {
		if (!el("view-shop")) return;
		const buy = el("shop-buy");
		if (buy) buy.addEventListener("click", openCheckout);
		const jump = el("shop-jump-to-topup");
		if (jump) jump.addEventListener("click", () => {
			if (state.category !== CREDITS) {
				state.picked = true;
				state.category = CREDITS;
				state.index = 0;
				render();
			}
			const key = el("shop-filters")?.querySelector("[data-shop-category=\"" + CREDITS + "\"]");
			if (key) key.focus({ preventScroll: true });
		});
		const back = el("shop-back");
		if (back) back.addEventListener("click", () => {
			window.switchView("ask");
			el("btn-nav-shop")?.focus({ preventScroll: true });
		});
		wireCheckout();
		const nav = el("btn-nav-shop");
		if (nav) nav.addEventListener("click", () => load());
		// umbra-app.js wraps switchView for its own loaders; wrap on top of it so a
		// fresh balance is fetched every time the shop is opened.
		const outer = window.switchView;
		if (typeof outer === "function") {
			window.switchView = function switchViewWrapped(view) {
				const result = outer.apply(this, arguments);
				if (view === "shop") load();
				return result;
			};
		}
		// Returning from Stripe: the payment lands in a separate window, so refresh
		// when this window regains focus instead of leaving a stale balance.
		document.addEventListener("visibilitychange", () => {
			if (!document.hidden && shopOpen()) load();
		});
		render();
		if (shopOpen()) load();
	}
	if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
	else init();
})();

//# sourceMappingURL=data:application/json;base64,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LEtBQUs7R0FDdkIsR0FBRyxjQUFjLENBQUMsRUFBRSxNQUFNLEVBQUUsZUFBZSxLQUFLLENBQUM7RUFDbkQsQ0FBQztFQUVELGFBQWE7RUFFYixNQUFNLE1BQU0sR0FBRyxjQUFjO0VBQzdCLElBQUksS0FBSyxJQUFJLGlCQUFpQixlQUFlLEtBQUssQ0FBQzs7O0VBSW5ELE1BQU0sUUFBUSxPQUFPO0VBQ3JCLElBQUksT0FBTyxVQUFVLFlBQVk7R0FDL0IsT0FBTyxhQUFhLFNBQVMsa0JBQWtCLE1BQU07SUFDbkQsTUFBTSxTQUFTLE1BQU0sTUFBTSxNQUFNLFNBQVM7SUFDMUMsSUFBSSxTQUFTLFFBQVEsS0FBSztJQUMxQixPQUFPO0dBQ1Q7RUFDRjs7O0VBSUEsU0FBUyxpQkFBaUIsMEJBQTBCO0dBQ2xELElBQUksQ0FBQyxTQUFTLFVBQVUsU0FBUyxHQUFHLEtBQUs7RUFDM0MsQ0FBQztFQUVELE9BQU87RUFDUCxJQUFJLFNBQVMsR0FBRyxLQUFLO0NBQ3ZCO0NBRUEsSUFBSSxTQUFTLGVBQWUsV0FBVyxTQUFTLGlCQUFpQixvQkFBb0IsSUFBSTtNQUNwRixLQUFLO0FBQ1osRUFBQyxDQUFFIiwibmFtZXMiOltdLCJzb3VyY2VzIjpbInVtYnJhLXNob3AuanMiXSwidmVyc2lvbiI6Mywic291cmNlc0NvbnRlbnQiOlsiLyogVW1icmEgT1Mg4oCUIFNob3AgKGJhY2tlbmQtYmFja2VkKS5cbiAqXG4gKiBGaWxscyB0aGUgZGVzaWduJ3MgI3ZpZXctc2hvcCBzZWN0aW9uIGZyb20gdGhlIHJlYWwgYmFja2VuZDpcbiAqXG4gKiAgIEdFVCAgL2FwaS9iaWxsaW5nL2FkZG9ucyAgICAgICAgICAgIHNlcnZlci1wcmljZWQgcGFja3MgKyBjcmVkaXQgYnVuZGxlc1xuICogICBHRVQgIC9hcGkvYWNjb3VudC9jcmVkaXRzICAgICAgICAgICBjcmVkaXQgYmFsYW5jZSArIHB1cmNoYXNlZCB1c2FnZVxuICogICBQT1NUIC9hcGkvYWNjb3VudC9wdXJjaGFzZXMgICAgICAgICBidXkgYSBwYWNrICh0aGUgc2VydmVyIHByaWNlcyBpdClcbiAqICAgUE9TVCAvYXBpL2JpbGxpbmcvY3JlZGl0cy9jaGVja291dCAgU3RyaXBlIENoZWNrb3V0IGZvciBhIGNyZWRpdCB0b3AtdXBcbiAqXG4gKiBOb3RoaW5nIGFib3V0IG1vbmV5IGlzIHN0b3JlZCBvbiB0aGlzIGRldmljZTogdGhlIGJhbGFuY2UgaXMgdGhlIGJhY2tlbmQnc1xuICogYHVzZXJzLmNyZWRpdHNgLCBncmFudHMgbGl2ZSBpbiBgYWRkb25fZ3JhbnRzYC4gQ3JlZGl0cyBjYW4gb25seSBiZSBhZGRlZCBieVxuICogYSBTdHJpcGUgcGF5bWVudCBjb25maXJtaW5nIHRocm91Z2ggdGhlIGJpbGxpbmcgd2ViaG9vay5cbiAqL1xuKCgpID0+IHtcbiAgJ3VzZSBzdHJpY3QnO1xuXG4gIGNvbnN0IENSRURJVFMgPSAnY3JlZGl0cyc7XG4gIGNvbnN0IE9SREVSID0gWydpbWFnZXMnLCAndmlkZW8nLCAnbWludXRlcycsICdjYWxscycsICdidW5kbGVzJ107XG5cbiAgY29uc3QgSUNPTlMgPSB7XG4gICAgaW1hZ2VzOiAnPHN2ZyB2aWV3Qm94PVwiMCAwIDI0IDI0XCIgZmlsbD1cIm5vbmVcIiBzdHJva2U9XCJjdXJyZW50Q29sb3JcIiBzdHJva2Utd2lkdGg9XCIxLjdcIiBzdHJva2UtbGluZWpvaW49XCJyb3VuZFwiIHN0cm9rZS1saW5lY2FwPVwicm91bmRcIj48cmVjdCB4PVwiM1wiIHk9XCI0XCIgd2lkdGg9XCIxOFwiIGhlaWdodD1cIjE2XCIgcng9XCIzXCIvPjxjaXJjbGUgY3g9XCI4XCIgY3k9XCI5XCIgcj1cIjEuNFwiLz48cGF0aCBkPVwibTQgMTcgNS01IDMgMyAzLTQgNiA2XCIvPjwvc3ZnPicsXG4gICAgdmlkZW86ICc8c3ZnIHZpZXdCb3g9XCIwIDAgMjQgMjRcIiBmaWxsPVwibm9uZVwiIHN0cm9rZT1cImN1cnJlbnRDb2xvclwiIHN0cm9rZS13aWR0aD1cIjEuN1wiIHN0cm9rZS1saW5lam9pbj1cInJvdW5kXCIgc3Ryb2tlLWxpbmVjYXA9XCJyb3VuZFwiPjxyZWN0IHg9XCIzXCIgeT1cIjVcIiB3aWR0aD1cIjE4XCIgaGVpZ2h0PVwiMTRcIiByeD1cIjNcIi8+PHBhdGggZD1cIm0xMCA5IDUgMy01IDN6XCIvPjwvc3ZnPicsXG4gICAgbWludXRlczogJzxzdmcgdmlld0JveD1cIjAgMCAyNCAyNFwiIGZpbGw9XCJub25lXCIgc3Ryb2tlPVwiY3VycmVudENvbG9yXCIgc3Ryb2tlLXdpZHRoPVwiMS43XCIgc3Ryb2tlLWxpbmVqb2luPVwicm91bmRcIiBzdHJva2UtbGluZWNhcD1cInJvdW5kXCI+PGNpcmNsZSBjeD1cIjEyXCIgY3k9XCIxMlwiIHI9XCI4XCIvPjxwYXRoIGQ9XCJNMTIgOHY0bDMgMlwiLz48L3N2Zz4nLFxuICAgIGNhbGxzOiAnPHN2ZyB2aWV3Qm94PVwiMCAwIDI0IDI0XCIgZmlsbD1cIm5vbmVcIiBzdHJva2U9XCJjdXJyZW50Q29sb3JcIiBzdHJva2Utd2lkdGg9XCIxLjdcIiBzdHJva2UtbGluZWpvaW49XCJyb3VuZFwiIHN0cm9rZS1saW5lY2FwPVwicm91bmRcIj48cGF0aCBkPVwiTTggMyA1IDRjLTIgMS0xIDYgMyAxMXM5IDcgMTEgNWwyLTMtNS0zLTIgMmMtMi0xLTUtNC02LTZsMi0yelwiLz48L3N2Zz4nLFxuICAgIGJ1bmRsZXM6ICc8c3ZnIHZpZXdCb3g9XCIwIDAgMjQgMjRcIiBmaWxsPVwibm9uZVwiIHN0cm9rZT1cImN1cnJlbnRDb2xvclwiIHN0cm9rZS13aWR0aD1cIjEuN1wiIHN0cm9rZS1saW5lam9pbj1cInJvdW5kXCIgc3Ryb2tlLWxpbmVjYXA9XCJyb3VuZFwiPjxwYXRoIGQ9XCJtMTIgMyA4IDR2MTBsLTggNC04LTRWN3pcIi8+PHBhdGggZD1cIm00IDcgOCA0IDgtNE0xMiAxMXYxMFwiLz48L3N2Zz4nLFxuICAgIFtDUkVESVRTXTogJzxzdmcgdmlld0JveD1cIjAgMCAyNCAyNFwiIGZpbGw9XCJub25lXCIgc3Ryb2tlPVwiY3VycmVudENvbG9yXCIgc3Ryb2tlLXdpZHRoPVwiMS43XCIgc3Ryb2tlLWxpbmVqb2luPVwicm91bmRcIiBzdHJva2UtbGluZWNhcD1cInJvdW5kXCI+PGVsbGlwc2UgY3g9XCIxMlwiIGN5PVwiN1wiIHJ4PVwiOFwiIHJ5PVwiM1wiLz48cGF0aCBkPVwiTTQgN3Y1YzAgNCAxNiA0IDE2IDBWN000IDEydjVjMCA0IDE2IDQgMTYgMHYtNVwiLz48L3N2Zz4nLFxuICB9O1xuXG4gIGNvbnN0IExBQkVMUyA9IHtcbiAgICBpbWFnZXM6ICdJbWFnZXMnLFxuICAgIHZpZGVvOiAnVmlkZW8nLFxuICAgIG1pbnV0ZXM6ICdDYWxsIG1pbnV0ZXMnLFxuICAgIGNhbGxzOiAnQ2FsbHMnLFxuICAgIGJ1bmRsZXM6ICdCdW5kbGVzJyxcbiAgICBbQ1JFRElUU106ICdDcmVkaXRzJyxcbiAgfTtcblxuICBjb25zdCBzdGF0ZSA9IHtcbiAgICBsb2FkaW5nOiBmYWxzZSxcbiAgICBsb2FkZWQ6IGZhbHNlLFxuICAgIGVycm9yOiAnJyxcbiAgICBzaWduZWRPdXQ6IGZhbHNlLFxuICAgIHBhY2tzOiBbXSxcbiAgICBidW5kbGVzOiBbXSxcbiAgICBjcmVkaXRzOiAwLFxuICAgIGFkZG9uczoge30sXG4gICAgcGVyaW9kOiAnJyxcbiAgICBjYXRlZ29yeTogJycsXG4gICAgaW5kZXg6IDAsXG4gICAgYnVzeTogJycsXG4gICAgbm90ZTogJycsXG4gICAgcGVuZGluZzogbnVsbCxcbiAgICBwaWNrZWQ6IGZhbHNlLFxuICB9O1xuXG4gIGNvbnN0IG1vbmV5ID0gKHZhbHVlKSA9PiBOdW1iZXIodmFsdWUgfHwgMCkudG9Mb2NhbGVTdHJpbmcoJ2VuLVVTJyk7XG4gIGNvbnN0IHVzZCA9IChjZW50cykgPT4ge1xuICAgIGNvbnN0IHZhbHVlID0gTnVtYmVyKGNlbnRzIHx8IDApIC8gMTAwO1xuICAgIHJldHVybiAnJCcgKyAoTnVtYmVyLmlzSW50ZWdlcih2YWx1ZSkgPyB2YWx1ZS50b0ZpeGVkKDApIDogdmFsdWUudG9GaXhlZCgyKSk7XG4gIH07XG5cbiAgY29uc3QgZWwgPSAoaWQpID0+IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKGlkKTtcbiAgZnVuY3Rpb24gc2V0VGV4dChpZCwgdGV4dCkge1xuICAgIGNvbnN0IG5vZGUgPSBlbChpZCk7XG4gICAgaWYgKG5vZGUpIG5vZGUudGV4dENvbnRlbnQgPSB0ZXh0O1xuICB9XG5cbiAgZnVuY3Rpb24gbm90aWZ5KG1lc3NhZ2UsIG1zID0gMzYwMCkge1xuICAgIGxldCBub2RlID0gZWwoJ3VtYnJhLXRvYXN0Jyk7XG4gICAgaWYgKCFub2RlKSB7XG4gICAgICBub2RlID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICBub2RlLmlkID0gJ3VtYnJhLXRvYXN0JztcbiAgICAgIG5vZGUuc2V0QXR0cmlidXRlKCdyb2xlJywgJ3N0YXR1cycpO1xuICAgICAgbm9kZS5zdHlsZS5jc3NUZXh0ID0gW1xuICAgICAgICAncG9zaXRpb246Zml4ZWQnLCAnbGVmdDo1MCUnLCAnYm90dG9tOjI2cHgnLCAndHJhbnNmb3JtOnRyYW5zbGF0ZVgoLTUwJSknLFxuICAgICAgICAnei1pbmRleDo4MCcsICdtYXgtd2lkdGg6bWluKDUyMHB4LGNhbGMoMTAwdncgLSA0MHB4KSknLFxuICAgICAgICAncGFkZGluZzoxMHB4IDE2cHgnLCAnYm9yZGVyLXJhZGl1czoxMnB4JywgJ2ZvbnQtc2l6ZToxMi41cHgnLCAnbGluZS1oZWlnaHQ6MS40NScsXG4gICAgICAgICdiYWNrZ3JvdW5kOnZhcigtLXN0cm9uZywjMjkyNjMyKScsICdjb2xvcjp2YXIoLS1wYWdlLCNmZmYpJyxcbiAgICAgICAgJ2JveC1zaGFkb3c6MCAxMnB4IDI4cHggcmdiYSgwLDAsMCwuMjgpJywgJ29wYWNpdHk6MCcsXG4gICAgICAgICd0cmFuc2l0aW9uOm9wYWNpdHkgLjJzIGVhc2UnLCAncG9pbnRlci1ldmVudHM6bm9uZScsICd0ZXh0LWFsaWduOmNlbnRlcicsXG4gICAgICBdLmpvaW4oJzsnKTtcbiAgICAgIGRvY3VtZW50LmJvZHkuYXBwZW5kQ2hpbGQobm9kZSk7XG4gICAgfVxuICAgIG5vZGUudGV4dENvbnRlbnQgPSBtZXNzYWdlO1xuICAgIG5vZGUuc3R5bGUub3BhY2l0eSA9ICcxJztcbiAgICBjbGVhclRpbWVvdXQobm9kZS5fdGltZXIpO1xuICAgIG5vZGUuX3RpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7IG5vZGUuc3R5bGUub3BhY2l0eSA9ICcwJzsgfSwgbXMpO1xuICB9XG5cbiAgLyoqIFRoZSBhcHAgYnJpZGdlICh1bWJyYS1hcHAuanMpIG93bnMgdGhlIGJhc2UgVVJMIGFuZCB0aGUgc2Vzc2lvbiB0b2tlbi4gKi9cbiAgZnVuY3Rpb24gYXBpKHBhdGgsIG9wdHMpIHtcbiAgICBjb25zdCBicmlkZ2UgPSB3aW5kb3cuVW1icmFCYWNrZW5kO1xuICAgIGlmICghYnJpZGdlIHx8IHR5cGVvZiBicmlkZ2UuYXBpICE9PSAnZnVuY3Rpb24nKSB7XG4gICAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdCYWNrZW5kIGJyaWRnZSBub3QgbG9hZGVkIOKAlCByZWxvYWQgdGhlIGFwcC4nKSk7XG4gICAgfVxuICAgIHJldHVybiBicmlkZ2UuYXBpKHBhdGgsIG9wdHMgfHwge30pO1xuICB9XG5cbiAgY29uc3QgaXNBdXRoRXJyb3IgPSAobWVzc2FnZSkgPT4gL2F1dGhlbnRpY2F0aW9uIHJlcXVpcmVkfHVuYXV0aG9yaVtzel1lZHxzaWduIGlufDQwMS9pLnRlc3QoU3RyaW5nKG1lc3NhZ2UgfHwgJycpKTtcblxuICBmdW5jdGlvbiBncmFudGVkVGV4dChncmFudHMpIHtcbiAgICBjb25zdCBwYXJ0cyA9IFtdO1xuICAgIE9iamVjdC5rZXlzKGdyYW50cyB8fCB7fSkuZm9yRWFjaCgoa2V5KSA9PiB7XG4gICAgICBjb25zdCBhbW91bnQgPSBtb25leShncmFudHNba2V5XSk7XG4gICAgICBpZiAoa2V5ID09PSAndmlkZW8nKSBwYXJ0cy5wdXNoKGFtb3VudCArICcgdmlkZW8gbWludXRlcycpO1xuICAgICAgZWxzZSBpZiAoa2V5ID09PSAnaW1hZ2VzJykgcGFydHMucHVzaChhbW91bnQgKyAnIGltYWdlIHJlbmRlcnMnKTtcbiAgICAgIGVsc2UgaWYgKGtleSA9PT0gJ3Bob25lTWludXRlcycpIHBhcnRzLnB1c2goYW1vdW50ICsgJyBjYWxsIG1pbnV0ZXMnKTtcbiAgICAgIGVsc2UgaWYgKGtleSA9PT0gJ3Bob25lQ2FsbHMnKSBwYXJ0cy5wdXNoKGFtb3VudCArICcgb3V0Ym91bmQgY2FsbHMnKTtcbiAgICAgIGVsc2UgaWYgKGtleSA9PT0gJ2luYm91bmRDYWxscycpIHBhcnRzLnB1c2goYW1vdW50ICsgJyBpbmJvdW5kIGNhbGxzJyk7XG4gICAgICBlbHNlIHBhcnRzLnB1c2goYW1vdW50ICsgJyAnICsga2V5KTtcbiAgICB9KTtcbiAgICByZXR1cm4gcGFydHMuam9pbignICsgJyk7XG4gIH1cblxuICAvKiDilIDilIAgZGF0YSDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIAgKi9cblxuICBhc3luYyBmdW5jdGlvbiBsb2FkKCkge1xuICAgIGlmICghd2luZG93LlVtYnJhQmFja2VuZCkge1xuICAgICAgc3RhdGUuZXJyb3IgPSAnQmFja2VuZCBicmlkZ2Ugbm90IGxvYWRlZCDigJQgcmVsb2FkIHRoZSBhcHAuJztcbiAgICAgIHJlbmRlcigpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBzdGF0ZS5sb2FkaW5nID0gdHJ1ZTtcbiAgICBzdGF0ZS5lcnJvciA9ICcnO1xuICAgIHN0YXRlLm5vdGUgPSAnJztcbiAgICByZW5kZXIoKTtcbiAgICB0cnkge1xuICAgICAgY29uc3QgW2NhdGFsb2csIGNyZWRpdHNdID0gYXdhaXQgUHJvbWlzZS5hbGwoW1xuICAgICAgICBhcGkoJy9hcGkvYmlsbGluZy9hZGRvbnMnKSxcbiAgICAgICAgYXBpKCcvYXBpL2FjY291bnQvY3JlZGl0cycpLFxuICAgICAgXSk7XG4gICAgICBzdGF0ZS5wYWNrcyA9IEFycmF5LmlzQXJyYXkoY2F0YWxvZy5wYWNrcykgPyBjYXRhbG9nLnBhY2tzIDogW107XG4gICAgICBzdGF0ZS5idW5kbGVzID0gQXJyYXkuaXNBcnJheShjYXRhbG9nLmNyZWRpdEJ1bmRsZXMpID8gY2F0YWxvZy5jcmVkaXRCdW5kbGVzIDogW107XG4gICAgICBjb25zdCBhY2NvdW50ID0gKGNyZWRpdHMgJiYgY3JlZGl0cy5jcmVkaXRzKSB8fCB7fTtcbiAgICAgIHN0YXRlLmNyZWRpdHMgPSBOdW1iZXIoYWNjb3VudC5jcmVkaXRzIHx8IDApO1xuICAgICAgc3RhdGUuYWRkb25zID0gYWNjb3VudC5hZGRvbnMgfHwge307XG4gICAgICBzdGF0ZS5wZXJpb2QgPSBhY2NvdW50LnBlcmlvZCB8fCAnJztcbiAgICAgIHN0YXRlLnNpZ25lZE91dCA9IGZhbHNlO1xuICAgICAgc3RhdGUubG9hZGVkID0gdHJ1ZTtcbiAgICAgIGlmICghc3RhdGUucGlja2VkKSBzdGF0ZS5jYXRlZ29yeSA9IGNhdGVnb3JpZXMoKVswXSB8fCBDUkVESVRTO1xuICAgIH0gY2F0Y2ggKGVycikge1xuICAgICAgY29uc3QgbWVzc2FnZSA9IChlcnIgJiYgZXJyLm1lc3NhZ2UpIHx8IFN0cmluZyhlcnIpO1xuICAgICAgaWYgKGlzQXV0aEVycm9yKG1lc3NhZ2UpKSB7XG4gICAgICAgIHN0YXRlLnNpZ25lZE91dCA9IHRydWU7XG4gICAgICAgIHN0YXRlLmVycm9yID0gJ1NpZ24gaW4gdG8geW91ciBVbWJyYSBhY2NvdW50IHRvIHNlZSBjcmVkaXRzIGFuZCBidXkgcGFja3MuJztcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHN0YXRlLnNpZ25lZE91dCA9IGZhbHNlO1xuICAgICAgICBzdGF0ZS5lcnJvciA9IG1lc3NhZ2U7XG4gICAgICB9XG4gICAgICBzdGF0ZS5wYWNrcyA9IFtdO1xuICAgICAgc3RhdGUuYnVuZGxlcyA9IFtdO1xuICAgICAgc3RhdGUubG9hZGVkID0gZmFsc2U7XG4gICAgfSBmaW5hbGx5IHtcbiAgICAgIHN0YXRlLmxvYWRpbmcgPSBmYWxzZTtcbiAgICAgIHJlbmRlcigpO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHB1cmNoYXNlKHBhY2spIHtcbiAgICBpZiAoc3RhdGUuYnVzeSkgcmV0dXJuO1xuICAgIHN0YXRlLmJ1c3kgPSBwYWNrLmlkO1xuICAgIHN0YXRlLm5vdGUgPSAnJztcbiAgICByZW5kZXIoKTtcbiAgICB0cnkge1xuICAgICAgY29uc3QgaWRlbXBvdGVuY3lLZXkgPSAncGFjazonICsgcGFjay5pZCArICc6JyArIERhdGUubm93KCkudG9TdHJpbmcoMzYpICsgTWF0aC5yYW5kb20oKS50b1N0cmluZygzNikuc2xpY2UoMiwgOCk7XG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBhcGkoJy9hcGkvYWNjb3VudC9wdXJjaGFzZXMnLCB7XG4gICAgICAgIG1ldGhvZDogJ1BPU1QnLFxuICAgICAgICBib2R5OiB7IHBhY2tJZDogcGFjay5pZCwgaWRlbXBvdGVuY3lLZXkgfSxcbiAgICAgIH0pO1xuICAgICAgY29uc3QgcmVzdWx0ID0gKHJlcyAmJiByZXMucHVyY2hhc2UpIHx8IHt9O1xuICAgICAgaWYgKHJlc3VsdC5jcmVkaXRzICE9PSB1bmRlZmluZWQpIHN0YXRlLmNyZWRpdHMgPSBOdW1iZXIocmVzdWx0LmNyZWRpdHMpIHx8IDA7XG4gICAgICBpZiAocmVzdWx0LmFkZG9ucyAmJiB0eXBlb2YgcmVzdWx0LmFkZG9ucyA9PT0gJ29iamVjdCcpIHN0YXRlLmFkZG9ucyA9IHJlc3VsdC5hZGRvbnM7XG4gICAgICBzdGF0ZS5ub3RlID0gJ0FkZGVkICcgKyBncmFudGVkVGV4dChwYWNrLmdyYW50cykgKyAnIMK3ICcgKyBtb25leShwYWNrLmNyZWRpdHMpICsgJyBjcmVkaXRzIHNwZW50Lic7XG4gICAgICBub3RpZnkoc3RhdGUubm90ZSk7XG4gICAgfSBjYXRjaCAoZXJyKSB7XG4gICAgICBjb25zdCBtZXNzYWdlID0gKGVyciAmJiBlcnIubWVzc2FnZSkgfHwgU3RyaW5nKGVycik7XG4gICAgICBpZiAoaXNBdXRoRXJyb3IobWVzc2FnZSkpIHN0YXRlLnNpZ25lZE91dCA9IHRydWU7XG4gICAgICBzdGF0ZS5ub3RlID0gJ1B1cmNoYXNlIGZhaWxlZDogJyArIG1lc3NhZ2U7XG4gICAgICBub3RpZnkobWVzc2FnZSwgNDYwMCk7XG4gICAgICBhd2FpdCBsb2FkKCk7XG4gICAgfSBmaW5hbGx5IHtcbiAgICAgIHN0YXRlLmJ1c3kgPSAnJztcbiAgICAgIHJlbmRlcigpO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHRvcFVwKGJ1bmRsZSkge1xuICAgIGlmIChzdGF0ZS5idXN5KSByZXR1cm47XG4gICAgc3RhdGUuYnVzeSA9ICd0b3B1cCc7XG4gICAgc3RhdGUubm90ZSA9ICcnO1xuICAgIHJlbmRlcigpO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBhcGkoJy9hcGkvYmlsbGluZy9jcmVkaXRzL2NoZWNrb3V0Jywge1xuICAgICAgICBtZXRob2Q6ICdQT1NUJyxcbiAgICAgICAgYm9keTogeyBidW5kbGVJZDogYnVuZGxlLmlkIH0sXG4gICAgICB9KTtcbiAgICAgIGNvbnN0IHVybCA9IHJlcyAmJiByZXMuY2hlY2tvdXQgJiYgcmVzLmNoZWNrb3V0LnVybDtcbiAgICAgIGlmICghdXJsKSB0aHJvdyBuZXcgRXJyb3IoJ1N0cmlwZSBkaWQgbm90IHJldHVybiBhIGNoZWNrb3V0IFVSTC4nKTtcbiAgICAgIG9wZW5FeHRlcm5hbCh1cmwpO1xuICAgICAgc3RhdGUubm90ZSA9ICdGaW5pc2ggdGhlIHBheW1lbnQgaW4gU3RyaXBlIOKAlCAnICsgbW9uZXkoYnVuZGxlLmNyZWRpdHMpICsgJyBjcmVkaXRzIGFwcGVhciBoZXJlIG9uY2UgaXQgY2xlYXJzLic7XG4gICAgICBub3RpZnkoc3RhdGUubm90ZSwgNTIwMCk7XG4gICAgfSBjYXRjaCAoZXJyKSB7XG4gICAgICBjb25zdCBtZXNzYWdlID0gKGVyciAmJiBlcnIubWVzc2FnZSkgfHwgU3RyaW5nKGVycik7XG4gICAgICBpZiAoaXNBdXRoRXJyb3IobWVzc2FnZSkpIHN0YXRlLnNpZ25lZE91dCA9IHRydWU7XG4gICAgICBzdGF0ZS5ub3RlID0gJ1RvcC11cCBmYWlsZWQ6ICcgKyBtZXNzYWdlO1xuICAgICAgbm90aWZ5KG1lc3NhZ2UsIDQ2MDApO1xuICAgIH0gZmluYWxseSB7XG4gICAgICBzdGF0ZS5idXN5ID0gJyc7XG4gICAgICByZW5kZXIoKTtcbiAgICB9XG4gIH1cblxuICAvKiogU3RyaXBlIENoZWNrb3V0IG5lZWRzIGEgcmVhbCBicm93c2VyOiB0aGUgRWxlY3Ryb24gd2luZG93IGRlbmllcyB3aW5kb3cub3Blbi4gKi9cbiAgZnVuY3Rpb24gb3BlbkV4dGVybmFsKHVybCkge1xuICAgIGNvbnN0IGRlc2t0b3AgPSB3aW5kb3cudW1icmFEZXNrdG9wO1xuICAgIGlmIChkZXNrdG9wICYmIHR5cGVvZiBkZXNrdG9wLm9wZW5FeHRlcm5hbCA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgUHJvbWlzZS5yZXNvbHZlKGRlc2t0b3Aub3BlbkV4dGVybmFsKHVybCkpLmNhdGNoKCgpID0+IHsgd2luZG93Lm9wZW4odXJsLCAnX2JsYW5rJywgJ25vb3BlbmVyLG5vcmVmZXJyZXInKTsgfSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHdpbiA9IHdpbmRvdy5vcGVuKHVybCwgJ19ibGFuaycsICdub29wZW5lcixub3JlZmVycmVyJyk7XG4gICAgaWYgKCF3aW4pIHdpbmRvdy5sb2NhdGlvbi5ocmVmID0gdXJsO1xuICB9XG5cbiAgLyog4pSA4pSAIHNlbGVjdGlvbiDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIAgKi9cblxuICBmdW5jdGlvbiBjYXRlZ29yaWVzKCkge1xuICAgIGNvbnN0IHByZXNlbnQgPSBbXTtcbiAgICBzdGF0ZS5wYWNrcy5mb3JFYWNoKChwYWNrKSA9PiB7XG4gICAgICBjb25zdCBpZCA9IFN0cmluZyhwYWNrLmNhdGVnb3J5IHx8ICcnKTtcbiAgICAgIGlmIChpZCAmJiBwcmVzZW50LmluZGV4T2YoaWQpID09PSAtMSkgcHJlc2VudC5wdXNoKGlkKTtcbiAgICB9KTtcbiAgICBwcmVzZW50LnNvcnQoKGEsIGIpID0+IHtcbiAgICAgIGNvbnN0IGFpID0gT1JERVIuaW5kZXhPZihhKTtcbiAgICAgIGNvbnN0IGJpID0gT1JERVIuaW5kZXhPZihiKTtcbiAgICAgIHJldHVybiAoYWkgPT09IC0xID8gT1JERVIubGVuZ3RoIDogYWkpIC0gKGJpID09PSAtMSA/IE9SREVSLmxlbmd0aCA6IGJpKSB8fCBhLmxvY2FsZUNvbXBhcmUoYik7XG4gICAgfSk7XG4gICAgcmV0dXJuIHByZXNlbnQuY29uY2F0KENSRURJVFMpO1xuICB9XG5cbiAgZnVuY3Rpb24gY2F0ZWdvcnlMYWJlbChpZCkge1xuICAgIGlmIChMQUJFTFNbaWRdKSByZXR1cm4gTEFCRUxTW2lkXTtcbiAgICBjb25zdCB3b3JkcyA9IFN0cmluZyhpZCB8fCAnJykucmVwbGFjZSgvWy1fXSsvZywgJyAnKS50cmltKCk7XG4gICAgaWYgKCF3b3JkcykgcmV0dXJuICdPdGhlcic7XG4gICAgcmV0dXJuIHdvcmRzLmNoYXJBdCgwKS50b1VwcGVyQ2FzZSgpICsgd29yZHMuc2xpY2UoMSk7XG4gIH1cblxuICBmdW5jdGlvbiBvcHRpb25zKCkge1xuICAgIGlmIChzdGF0ZS5jYXRlZ29yeSA9PT0gQ1JFRElUUykge1xuICAgICAgcmV0dXJuIHN0YXRlLmJ1bmRsZXMubWFwKChidW5kbGUpID0+ICh7XG4gICAgICAgIHR5cGU6ICd0b3B1cCcsXG4gICAgICAgIGlkOiBidW5kbGUuaWQsXG4gICAgICAgIHRpdGxlOiAnKycgKyBtb25leShidW5kbGUuY3JlZGl0cykgKyAnIGNyZWRpdHMnLFxuICAgICAgICBkZXRhaWw6IHVzZChidW5kbGUucHJpY2VDZW50cykgKyAnIMK3IFN0cmlwZSBjaGVja291dCcsXG4gICAgICAgIGNvc3Q6IHVzZChidW5kbGUucHJpY2VDZW50cyksXG4gICAgICAgIGJ1bmRsZSxcbiAgICAgIH0pKTtcbiAgICB9XG4gICAgcmV0dXJuIHN0YXRlLnBhY2tzXG4gICAgICAuZmlsdGVyKChwYWNrKSA9PiBTdHJpbmcocGFjay5jYXRlZ29yeSB8fCAnJykgPT09IHN0YXRlLmNhdGVnb3J5KVxuICAgICAgLm1hcCgocGFjaykgPT4ge1xuICAgICAgICBjb25zdCBzYXZlID0gTnVtYmVyKHBhY2suc2F2ZSB8fCAwKTtcbiAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICB0eXBlOiAnc3BlbmQnLFxuICAgICAgICAgIGlkOiBwYWNrLmlkLFxuICAgICAgICAgIHRpdGxlOiBncmFudGVkVGV4dChwYWNrLmdyYW50cykgfHwgcGFjay50aXRsZSxcbiAgICAgICAgICBkZXRhaWw6IG1vbmV5KHBhY2suY3JlZGl0cykgKyAnIGNyZWRpdHMnICsgKHNhdmUgPiAwID8gJyDCtyBzYXZlICcgKyBtb25leShzYXZlKSA6ICcnKSxcbiAgICAgICAgICBjb3N0OiBtb25leShwYWNrLmNyZWRpdHMpICsgJyBjcmVkaXRzJyxcbiAgICAgICAgICBwYWNrLFxuICAgICAgICB9O1xuICAgICAgfSk7XG4gIH1cblxuICAvKiDilIDilIAgcmVuZGVyIOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgOKUgCAqL1xuXG4gIGZ1bmN0aW9uIHJlbmRlcldhbGxldCgpIHtcbiAgICBjb25zdCByZWFkeSA9IHN0YXRlLmxvYWRlZCAmJiAhc3RhdGUuc2lnbmVkT3V0O1xuICAgIHNldFRleHQoJ3Nob3AtYmFsYW5jZS1jcmVkaXRzJywgcmVhZHkgPyBtb25leShzdGF0ZS5jcmVkaXRzKSA6ICfigJQnKTtcbiAgICBzZXRUZXh0KCdzaG9wLWJhbGFuY2UtaW1hZ2VzJywgcmVhZHkgPyBtb25leShzdGF0ZS5hZGRvbnMuaW1hZ2VzIHx8IDApIDogJ+KAlCcpO1xuICAgIHNldFRleHQoJ3Nob3AtYmFsYW5jZS12aWRlbycsIHJlYWR5ID8gbW9uZXkoc3RhdGUuYWRkb25zLnZpZGVvIHx8IDApIDogJ+KAlCcpO1xuICAgIHNldFRleHQoJ3Nob3AtYmFsYW5jZS1jYWxscycsIHJlYWR5ID8gbW9uZXkoc3RhdGUuYWRkb25zLnBob25lTWludXRlcyB8fCAwKSA6ICfigJQnKTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHJlbmRlckZpbHRlcnMoKSB7XG4gICAgY29uc3QgaG9zdCA9IGVsKCdzaG9wLWZpbHRlcnMnKTtcbiAgICBpZiAoIWhvc3QpIHJldHVybjtcbiAgICBjb25zdCBsaXN0ID0gY2F0ZWdvcmllcygpO1xuICAgIGlmIChsaXN0LmluZGV4T2Yoc3RhdGUuY2F0ZWdvcnkpID09PSAtMSkgc3RhdGUuY2F0ZWdvcnkgPSBsaXN0WzBdO1xuICAgIGhvc3QucmVwbGFjZUNoaWxkcmVuKCk7XG4gICAgbGlzdC5mb3JFYWNoKChpZCkgPT4ge1xuICAgICAgY29uc3QgYnV0dG9uID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnYnV0dG9uJyk7XG4gICAgICBidXR0b24udHlwZSA9ICdidXR0b24nO1xuICAgICAgYnV0dG9uLnNldEF0dHJpYnV0ZSgnZGF0YS1zaG9wLWNhdGVnb3J5JywgaWQpO1xuICAgICAgYnV0dG9uLnNldEF0dHJpYnV0ZSgnYXJpYS1wcmVzc2VkJywgU3RyaW5nKGlkID09PSBzdGF0ZS5jYXRlZ29yeSkpO1xuICAgICAgY29uc3Qga2V5ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgICAga2V5LmNsYXNzTmFtZSA9ICdzaG9wLWtleS1pY29uJztcbiAgICAgIGtleS5zZXRBdHRyaWJ1dGUoJ2FyaWEtaGlkZGVuJywgJ3RydWUnKTtcbiAgICAgIGtleS5pbm5lckhUTUwgPSBJQ09OU1tpZF0gfHwgSUNPTlMuYnVuZGxlcztcbiAgICAgIGlmICghTEFCRUxTW2lkXSkgYnV0dG9uLnN0eWxlLnNldFByb3BlcnR5KCctLWtleScsICcjY2ZkOGUzJyk7XG4gICAgICBidXR0b24uYXBwZW5kKGtleSwgZG9jdW1lbnQuY3JlYXRlVGV4dE5vZGUoY2F0ZWdvcnlMYWJlbChpZCkpKTtcbiAgICAgIGJ1dHRvbi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgaWYgKHN0YXRlLmNhdGVnb3J5ID09PSBpZCkgcmV0dXJuO1xuICAgICAgICBzdGF0ZS5waWNrZWQgPSB0cnVlO1xuICAgICAgICBzdGF0ZS5jYXRlZ29yeSA9IGlkO1xuICAgICAgICBzdGF0ZS5pbmRleCA9IDA7XG4gICAgICAgIHJlbmRlcigpO1xuICAgICAgfSk7XG4gICAgICBob3N0LmFwcGVuZENoaWxkKGJ1dHRvbik7XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiByZW5kZXJQYWNrcygpIHtcbiAgICBjb25zdCBob3N0ID0gZWwoJ3Nob3AtcGFjay1vcHRpb25zJyk7XG4gICAgaWYgKCFob3N0KSByZXR1cm47XG4gICAgaG9zdC5yZXBsYWNlQ2hpbGRyZW4oKTtcbiAgICBjb25zdCBsaXN0ID0gb3B0aW9ucygpO1xuICAgIGlmIChzdGF0ZS5pbmRleCA+PSBsaXN0Lmxlbmd0aCkgc3RhdGUuaW5kZXggPSAwO1xuICAgIGNvbnN0IGxlZ2VuZCA9IGVsKCdzaG9wLXBhY2stbGVnZW5kJyk7XG4gICAgaWYgKGxlZ2VuZCkge1xuICAgICAgbGVnZW5kLnRleHRDb250ZW50ID0gc3RhdGUuY2F0ZWdvcnkgPT09IENSRURJVFNcbiAgICAgICAgPyAnQ2hvb3NlIGEgY3JlZGl0IHBhY2snXG4gICAgICAgIDogJ0Nob29zZSBhICcgKyBjYXRlZ29yeUxhYmVsKHN0YXRlLmNhdGVnb3J5KS50b0xvd2VyQ2FzZSgpICsgJyBwYWNrJztcbiAgICB9XG4gICAgaWYgKCFsaXN0Lmxlbmd0aCkge1xuICAgICAgY29uc3QgZW1wdHkgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdwJyk7XG4gICAgICBlbXB0eS5jbGFzc05hbWUgPSAnc2hvcC1ub3RlJztcbiAgICAgIGlmIChzdGF0ZS5sb2FkaW5nICYmICFzdGF0ZS5sb2FkZWQpIGVtcHR5LnRleHRDb250ZW50ID0gJ0xvYWRpbmcgcGFja3PigKYnO1xuICAgICAgZWxzZSBpZiAoc3RhdGUuc2lnbmVkT3V0KSBlbXB0eS50ZXh0Q29udGVudCA9ICdTaWduIGluIHRvIHNlZSBwYWNrcyBhbmQgY3JlZGl0cy4nO1xuICAgICAgZWxzZSBpZiAoc3RhdGUuZXJyb3IpIGVtcHR5LnRleHRDb250ZW50ID0gc3RhdGUuZXJyb3I7XG4gICAgICBlbHNlIGlmIChzdGF0ZS5jYXRlZ29yeSA9PT0gQ1JFRElUUykgZW1wdHkudGV4dENvbnRlbnQgPSAnTm8gY3JlZGl0IGJ1bmRsZXMgYXJlIHB1Ymxpc2hlZCBieSB0aGlzIGRlcGxveW1lbnQuJztcbiAgICAgIGVsc2UgZW1wdHkudGV4dENvbnRlbnQgPSAnTm8gcGFja3MgaW4gdGhpcyBjYXRlZ29yeS4nO1xuICAgICAgaG9zdC5hcHBlbmRDaGlsZChlbXB0eSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGxpc3QuZm9yRWFjaCgoaXRlbSwgaW5kZXgpID0+IHtcbiAgICAgIGNvbnN0IG9wdGlvbiA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2xhYmVsJyk7XG4gICAgICBvcHRpb24uY2xhc3NOYW1lID0gJ3Nob3AtcGFjayc7XG4gICAgICBvcHRpb24uZGF0YXNldC5wYWNrID0gaXRlbS5pZDtcbiAgICAgIGNvbnN0IGlucHV0ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnaW5wdXQnKTtcbiAgICAgIGlucHV0LnR5cGUgPSAncmFkaW8nO1xuICAgICAgaW5wdXQubmFtZSA9ICdzaG9wLXBhY2snO1xuICAgICAgaW5wdXQuY2hlY2tlZCA9IGluZGV4ID09PSBzdGF0ZS5pbmRleDtcbiAgICAgIGlucHV0LmFkZEV2ZW50TGlzdGVuZXIoJ2NoYW5nZScsICgpID0+IHtcbiAgICAgICAgc3RhdGUuaW5kZXggPSBpbmRleDtcbiAgICAgICAgcmVuZGVyQWN0aW9uKCk7XG4gICAgICB9KTtcbiAgICAgIGNvbnN0IHRpdGxlID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3Ryb25nJyk7XG4gICAgICB0aXRsZS50ZXh0Q29udGVudCA9IGl0ZW0udGl0bGU7XG4gICAgICBjb25zdCBkZXRhaWwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgICBkZXRhaWwudGV4dENvbnRlbnQgPSBpdGVtLmRldGFpbDtcbiAgICAgIG9wdGlvbi5hcHBlbmQoaW5wdXQsIHRpdGxlLCBkZXRhaWwpO1xuICAgICAgaG9zdC5hcHBlbmRDaGlsZChvcHRpb24pO1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcmVuZGVyQWN0aW9uKCkge1xuICAgIGNvbnN0IGJ1eSA9IGVsKCdzaG9wLWJ1eScpO1xuICAgIGNvbnN0IG5vdGUgPSBlbCgnc2hvcC1wYWNrLW5vdGUnKTtcbiAgICBpZiAoIWJ1eSkgcmV0dXJuO1xuICAgIGNvbnN0IGxpc3QgPSBvcHRpb25zKCk7XG4gICAgY29uc3QgaXRlbSA9IGxpc3Rbc3RhdGUuaW5kZXhdO1xuICAgIGlmICghaXRlbSkge1xuICAgICAgYnV5LmRpc2FibGVkID0gdHJ1ZTtcbiAgICAgIHNldFRleHQoJ3Nob3AtYnV5LWxhYmVsJywgc3RhdGUuY2F0ZWdvcnkgPT09IENSRURJVFMgPyAnQnV5IGNyZWRpdHMnIDogJ1NwZW5kIGNyZWRpdHMnKTtcbiAgICAgIHNldFRleHQoJ3Nob3AtYnV5LXByaWNlJywgJycpO1xuICAgICAgaWYgKG5vdGUpIG5vdGUudGV4dENvbnRlbnQgPSAnJztcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3QgaXNUb3B1cCA9IGl0ZW0udHlwZSA9PT0gJ3RvcHVwJztcbiAgICBjb25zdCBzaG9ydCA9IGlzVG9wdXAgPyAwIDogTWF0aC5tYXgoMCwgTnVtYmVyKGl0ZW0ucGFjay5jcmVkaXRzIHx8IDApIC0gc3RhdGUuY3JlZGl0cyk7XG4gICAgc2V0VGV4dCgnc2hvcC1idXktbGFiZWwnLCBpc1RvcHVwID8gJ0J1eSBjcmVkaXRzJyA6ICdTcGVuZCBjcmVkaXRzJyk7XG4gICAgc2V0VGV4dCgnc2hvcC1idXktcHJpY2UnLCBpdGVtLmNvc3QpO1xuICAgIGJ1eS5kaXNhYmxlZCA9ICFzdGF0ZS5sb2FkZWQgfHwgISFzdGF0ZS5idXN5IHx8IHNob3J0ID4gMDtcbiAgICBidXkuc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgaXNUb3B1cFxuICAgICAgPyAnQnV5ICcgKyBtb25leShpdGVtLmJ1bmRsZS5jcmVkaXRzKSArICcgY3JlZGl0cyBmb3IgJyArIHVzZChpdGVtLmJ1bmRsZS5wcmljZUNlbnRzKVxuICAgICAgOiBzaG9ydCA+IDBcbiAgICAgICAgPyAnTm90IGVub3VnaCBjcmVkaXRzOiAnICsgaXRlbS5wYWNrLnRpdGxlICsgJyBjb3N0cyAnICsgbW9uZXkoaXRlbS5wYWNrLmNyZWRpdHMpICsgJyBjcmVkaXRzJ1xuICAgICAgICA6ICdCdXkgJyArIGl0ZW0ucGFjay50aXRsZSArICcgZm9yICcgKyBtb25leShpdGVtLnBhY2suY3JlZGl0cykgKyAnIGNyZWRpdHMnKTtcbiAgICBpZiAoIW5vdGUpIHJldHVybjtcbiAgICBpZiAoc3RhdGUuYnVzeSkgbm90ZS50ZXh0Q29udGVudCA9ICdXb3JraW5n4oCmJztcbiAgICBlbHNlIGlmIChzaG9ydCA+IDApIG5vdGUudGV4dENvbnRlbnQgPSAnQWRkICcgKyBtb25leShzaG9ydCkgKyAnIGNyZWRpdHMgdG8gYnV5IHRoaXMgcGFjay4nO1xuICAgIGVsc2UgaWYgKGlzVG9wdXApIG5vdGUudGV4dENvbnRlbnQgPSAnQ3JlZGl0cyBsYW5kIGluIHlvdXIgYmFsYW5jZSBvbmNlIHRoZSBTdHJpcGUgcGF5bWVudCBjbGVhcnMuJztcbiAgICBlbHNlIG5vdGUudGV4dENvbnRlbnQgPSBpdGVtLnBhY2suYmx1cmIgfHwgJyc7XG4gIH1cblxuICBmdW5jdGlvbiByZW5kZXJTdGF0dXMoKSB7XG4gICAgbGV0IG1lc3NhZ2UgPSBzdGF0ZS5ub3RlO1xuICAgIGlmICghbWVzc2FnZSkge1xuICAgICAgaWYgKHN0YXRlLmxvYWRpbmcgJiYgIXN0YXRlLmxvYWRlZCkgbWVzc2FnZSA9ICdMb2FkaW5nIHlvdXIgYmFsYW5jZeKApic7XG4gICAgICBlbHNlIGlmIChzdGF0ZS5zaWduZWRPdXQpIG1lc3NhZ2UgPSAnU2lnbiBpbiB0byB5b3VyIFVtYnJhIGFjY291bnQgdG8gc2VlIGNyZWRpdHMuJztcbiAgICAgIGVsc2UgaWYgKHN0YXRlLmVycm9yKSBtZXNzYWdlID0gc3RhdGUuZXJyb3I7XG4gICAgICBlbHNlIGlmIChzdGF0ZS5sb2FkZWQgJiYgc3RhdGUucGVyaW9kKSBtZXNzYWdlID0gJ0JhbGFuY2UgZm9yICcgKyBzdGF0ZS5wZXJpb2QgKyAnLic7XG4gICAgfVxuICAgIHNldFRleHQoJ3Nob3Atc3RhdHVzJywgbWVzc2FnZSk7XG4gIH1cblxuICBmdW5jdGlvbiByZW5kZXIoKSB7XG4gICAgY29uc3QgdmlldyA9IGVsKCd2aWV3LXNob3AnKTtcbiAgICBpZiAodmlldykge1xuICAgICAgY29uc3Qgc2lsaG91ZXR0ZSA9IHN0YXRlLmNhdGVnb3J5ID09PSAnbWludXRlcycgPyAnY2FsbHMnIDogc3RhdGUuY2F0ZWdvcnk7XG4gICAgICB2aWV3LmRhdGFzZXQucHJvZHVjdCA9IFsnaW1hZ2VzJywgJ3ZpZGVvJywgJ2NhbGxzJywgQ1JFRElUU10uaW5kZXhPZihzaWxob3VldHRlKSA9PT0gLTEgPyAnJyA6IHNpbGhvdWV0dGU7XG4gICAgfVxuICAgIHJlbmRlcldhbGxldCgpO1xuICAgIHJlbmRlckZpbHRlcnMoKTtcbiAgICByZW5kZXJQYWNrcygpO1xuICAgIHJlbmRlckFjdGlvbigpO1xuICAgIHJlbmRlclN0YXR1cygpO1xuICB9XG5cbiAgLyog4pSA4pSAIGNoZWNrb3V0IGRpYWxvZyDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIDilIAgKi9cblxuICBmdW5jdGlvbiBvcGVuQ2hlY2tvdXQoKSB7XG4gICAgY29uc3QgaXRlbSA9IG9wdGlvbnMoKVtzdGF0ZS5pbmRleF07XG4gICAgaWYgKCFpdGVtKSByZXR1cm47XG4gICAgY29uc3QgZGlhbG9nID0gZWwoJ3Nob3AtY2hlY2tvdXQnKTtcbiAgICBpZiAoIWRpYWxvZykgcmV0dXJuO1xuICAgIHN0YXRlLnBlbmRpbmcgPSBpdGVtO1xuICAgIGNvbnN0IGlzVG9wdXAgPSBpdGVtLnR5cGUgPT09ICd0b3B1cCc7XG4gICAgc2V0VGV4dCgnc2hvcC1jaGVja291dC10aXRsZScsIGlzVG9wdXAgPyAnUmV2aWV3IGNyZWRpdCBwdXJjaGFzZScgOiAnU3BlbmQgY3JlZGl0cz8nKTtcbiAgICBzZXRUZXh0KCdzaG9wLWNoZWNrb3V0LW5vdGUnLCBpc1RvcHVwXG4gICAgICA/ICdTdHJpcGUgY2hlY2tvdXQgb3BlbnMgaW4geW91ciBicm93c2VyLiBDcmVkaXRzIGFyZSBhZGRlZCBvbmNlIHRoZSBwYXltZW50IGNsZWFycy4nXG4gICAgICA6ICdDcmVkaXRzIGFyZSBkZWR1Y3RlZCBpbW1lZGlhdGVseSBhbmQgdGhlIHVzYWdlIGlzIGFkZGVkIHRvIHlvdXIgYmFsYW5jZS4nKTtcbiAgICBzZXRUZXh0KCdzaG9wLWNvbmZpcm0nLCBpc1RvcHVwID8gJ0NvbnRpbnVlIHRvIFN0cmlwZScgOiAnQ29uZmlybSBwdXJjaGFzZScpO1xuICAgIHNldFRleHQoJ3Nob3Atb3JkZXItcGFjaycsIGl0ZW0udGl0bGUpO1xuICAgIHNldFRleHQoJ3Nob3Atb3JkZXItcHJpY2UnLCBpdGVtLmNvc3QpO1xuICAgIGRpYWxvZy5yZXR1cm5WYWx1ZSA9ICcnO1xuICAgIGlmICh0eXBlb2YgZGlhbG9nLnNob3dNb2RhbCA9PT0gJ2Z1bmN0aW9uJykgZGlhbG9nLnNob3dNb2RhbCgpO1xuICAgIGVsc2Uge1xuICAgICAgY29uc3QgZ28gPSB3aW5kb3cuY29uZmlybSgnQnV5ICcgKyBpdGVtLnRpdGxlICsgJyBmb3IgJyArIGl0ZW0uY29zdCArICc/Jyk7XG4gICAgICBpZiAoZ28pIChpc1RvcHVwID8gdG9wVXAoaXRlbS5idW5kbGUpIDogcHVyY2hhc2UoaXRlbS5wYWNrKSk7XG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gd2lyZUNoZWNrb3V0KCkge1xuICAgIGNvbnN0IGRpYWxvZyA9IGVsKCdzaG9wLWNoZWNrb3V0Jyk7XG4gICAgaWYgKCFkaWFsb2cpIHJldHVybjtcbiAgICBkaWFsb2cuYWRkRXZlbnRMaXN0ZW5lcignY2xvc2UnLCAoKSA9PiB7XG4gICAgICBjb25zdCBpdGVtID0gc3RhdGUucGVuZGluZztcbiAgICAgIHN0YXRlLnBlbmRpbmcgPSBudWxsO1xuICAgICAgaWYgKCFpdGVtIHx8IGRpYWxvZy5yZXR1cm5WYWx1ZSAhPT0gJ2J1eScpIHJldHVybjtcbiAgICAgIGlmIChpdGVtLnR5cGUgPT09ICd0b3B1cCcpIHRvcFVwKGl0ZW0uYnVuZGxlKTtcbiAgICAgIGVsc2UgcHVyY2hhc2UoaXRlbS5wYWNrKTtcbiAgICB9KTtcbiAgfVxuXG4gIC8qIOKUgOKUgCB3aXJpbmcg4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSA4pSAICovXG5cbiAgY29uc3Qgc2hvcE9wZW4gPSAoKSA9PiB7XG4gICAgY29uc3QgdmlldyA9IGVsKCd2aWV3LXNob3AnKTtcbiAgICByZXR1cm4gISF2aWV3ICYmICF2aWV3LmNsYXNzTGlzdC5jb250YWlucygnaGlkZGVuJyk7XG4gIH07XG5cbiAgZnVuY3Rpb24gaW5pdCgpIHtcbiAgICBpZiAoIWVsKCd2aWV3LXNob3AnKSkgcmV0dXJuO1xuXG4gICAgY29uc3QgYnV5ID0gZWwoJ3Nob3AtYnV5Jyk7XG4gICAgaWYgKGJ1eSkgYnV5LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgb3BlbkNoZWNrb3V0KTtcblxuICAgIGNvbnN0IGp1bXAgPSBlbCgnc2hvcC1qdW1wLXRvLXRvcHVwJyk7XG4gICAgaWYgKGp1bXApIGp1bXAuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBpZiAoc3RhdGUuY2F0ZWdvcnkgIT09IENSRURJVFMpIHtcbiAgICAgICAgc3RhdGUucGlja2VkID0gdHJ1ZTtcbiAgICAgICAgc3RhdGUuY2F0ZWdvcnkgPSBDUkVESVRTO1xuICAgICAgICBzdGF0ZS5pbmRleCA9IDA7XG4gICAgICAgIHJlbmRlcigpO1xuICAgICAgfVxuICAgICAgY29uc3Qga2V5ID0gZWwoJ3Nob3AtZmlsdGVycycpPy5xdWVyeVNlbGVjdG9yKCdbZGF0YS1zaG9wLWNhdGVnb3J5PVwiJyArIENSRURJVFMgKyAnXCJdJyk7XG4gICAgICBpZiAoa2V5KSBrZXkuZm9jdXMoeyBwcmV2ZW50U2Nyb2xsOiB0cnVlIH0pO1xuICAgIH0pO1xuXG4gICAgY29uc3QgYmFjayA9IGVsKCdzaG9wLWJhY2snKTtcbiAgICBpZiAoYmFjaykgYmFjay5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHdpbmRvdy5zd2l0Y2hWaWV3KCdhc2snKTtcbiAgICAgIGVsKCdidG4tbmF2LXNob3AnKT8uZm9jdXMoeyBwcmV2ZW50U2Nyb2xsOiB0cnVlIH0pO1xuICAgIH0pO1xuXG4gICAgd2lyZUNoZWNrb3V0KCk7XG5cbiAgICBjb25zdCBuYXYgPSBlbCgnYnRuLW5hdi1zaG9wJyk7XG4gICAgaWYgKG5hdikgbmF2LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gbG9hZCgpKTtcblxuICAgIC8vIHVtYnJhLWFwcC5qcyB3cmFwcyBzd2l0Y2hWaWV3IGZvciBpdHMgb3duIGxvYWRlcnM7IHdyYXAgb24gdG9wIG9mIGl0IHNvIGFcbiAgICAvLyBmcmVzaCBiYWxhbmNlIGlzIGZldGNoZWQgZXZlcnkgdGltZSB0aGUgc2hvcCBpcyBvcGVuZWQuXG4gICAgY29uc3Qgb3V0ZXIgPSB3aW5kb3cuc3dpdGNoVmlldztcbiAgICBpZiAodHlwZW9mIG91dGVyID09PSAnZnVuY3Rpb24nKSB7XG4gICAgICB3aW5kb3cuc3dpdGNoVmlldyA9IGZ1bmN0aW9uIHN3aXRjaFZpZXdXcmFwcGVkKHZpZXcpIHtcbiAgICAgICAgY29uc3QgcmVzdWx0ID0gb3V0ZXIuYXBwbHkodGhpcywgYXJndW1lbnRzKTtcbiAgICAgICAgaWYgKHZpZXcgPT09ICdzaG9wJykgbG9hZCgpO1xuICAgICAgICByZXR1cm4gcmVzdWx0O1xuICAgICAgfTtcbiAgICB9XG5cbiAgICAvLyBSZXR1cm5pbmcgZnJvbSBTdHJpcGU6IHRoZSBwYXltZW50IGxhbmRzIGluIGEgc2VwYXJhdGUgd2luZG93LCBzbyByZWZyZXNoXG4gICAgLy8gd2hlbiB0aGlzIHdpbmRvdyByZWdhaW5zIGZvY3VzIGluc3RlYWQgb2YgbGVhdmluZyBhIHN0YWxlIGJhbGFuY2UuXG4gICAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcigndmlzaWJpbGl0eWNoYW5nZScsICgpID0+IHtcbiAgICAgIGlmICghZG9jdW1lbnQuaGlkZGVuICYmIHNob3BPcGVuKCkpIGxvYWQoKTtcbiAgICB9KTtcblxuICAgIHJlbmRlcigpO1xuICAgIGlmIChzaG9wT3BlbigpKSBsb2FkKCk7XG4gIH1cblxuICBpZiAoZG9jdW1lbnQucmVhZHlTdGF0ZSA9PT0gJ2xvYWRpbmcnKSBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCdET01Db250ZW50TG9hZGVkJywgaW5pdCk7XG4gIGVsc2UgaW5pdCgpO1xufSkoKTtcbiJdfQ==