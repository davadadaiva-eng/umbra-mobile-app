// Track pending demo replies separately for each companion.
const focusedWork = (() => {
	const pending = new Map();
	const busy = new Set();
	let active;
	function paint() {
		const scene = document.querySelector("[data-work-scene]");
		if (!scene) return;
		scene.classList.toggle("is-working", Boolean(pending.get(active)?.size) || busy.has(active));
		const status = scene.querySelector("[role=\"status\"]");
		const label = scene.classList.contains("is-working") ? "Focused" : "";
		if (status && status.textContent !== label) status.textContent = label;
	}
	return {
		select(id) {
			active = id;
			paint();
		},
		reply(id, callback) {
			if (!pending.has(id)) pending.set(id, new Set());
			const timers = pending.get(id);
			const timer = setTimeout(() => {
				timers.delete(timer);
				if (!timers.size) pending.delete(id);
				paint();
				callback();
			}, 1800);
			timers.add(timer);
			paint();
		},
		// Real work (a backend turn) holds the scene until it finishes.
		begin(id) {
			busy.add(id);
			paint();
		},
		end(id) {
			busy.delete(id);
			paint();
		},
		reset(id) {
			pending.get(id)?.forEach((timer) => clearTimeout(timer));
			pending.delete(id);
			busy.delete(id);
			paint();
		}
	};
})();

//# sourceMappingURL=data:application/json;base64,eyJtYXBwaW5ncyI6IjtBQUNBLE1BQU0scUJBQXFCO0NBQ3pCLE1BQU0sVUFBVSxJQUFJLElBQUk7Q0FDeEIsTUFBTSxPQUFPLElBQUksSUFBSTtDQUNyQixJQUFJO0NBQ0osU0FBUyxRQUFRO0VBQ2YsTUFBTSxRQUFRLFNBQVMsY0FBYyxtQkFBbUI7RUFDeEQsSUFBSSxDQUFDLE9BQU87RUFDWixNQUFNLFVBQVUsT0FBTyxjQUFjLFFBQVEsUUFBUSxJQUFJLE1BQU0sQ0FBQyxFQUFFLElBQUksS0FBSyxLQUFLLElBQUksTUFBTSxDQUFDO0VBQzNGLE1BQU0sU0FBUyxNQUFNLGNBQWMsbUJBQWlCO0VBQ3BELE1BQU0sUUFBUSxNQUFNLFVBQVUsU0FBUyxZQUFZLElBQUksWUFBWTtFQUNuRSxJQUFJLFVBQVUsT0FBTyxnQkFBZ0IsT0FBTyxPQUFPLGNBQWM7Q0FDbkU7Q0FDQSxPQUFPO0VBQ0wsT0FBTyxJQUFJO0dBQUUsU0FBUztHQUFJLE1BQU07RUFBRztFQUNuQyxNQUFNLElBQUksVUFBVTtHQUNsQixJQUFJLENBQUMsUUFBUSxJQUFJLEVBQUUsR0FBRyxRQUFRLElBQUksSUFBSSxJQUFJLElBQUksQ0FBQztHQUMvQyxNQUFNLFNBQVMsUUFBUSxJQUFJLEVBQUU7R0FDN0IsTUFBTSxRQUFRLGlCQUFpQjtJQUM3QixPQUFPLE9BQU8sS0FBSztJQUNuQixJQUFJLENBQUMsT0FBTyxNQUFNLFFBQVEsT0FBTyxFQUFFO0lBQ25DLE1BQU07SUFDTixTQUFTO0dBQ1gsR0FBRyxJQUFJO0dBQ1AsT0FBTyxJQUFJLEtBQUs7R0FDaEIsTUFBTTtFQUNSOztFQUVBLE1BQU0sSUFBSTtHQUFFLEtBQUssSUFBSSxFQUFFO0dBQUcsTUFBTTtFQUFHO0VBQ25DLElBQUksSUFBSTtHQUFFLEtBQUssT0FBTyxFQUFFO0dBQUcsTUFBTTtFQUFHO0VBQ3BDLE1BQU0sSUFBSTtHQUNSLFFBQVEsSUFBSSxFQUFFLENBQUMsRUFBRSxTQUFRLFVBQVMsYUFBYSxLQUFLLENBQUM7R0FDckQsUUFBUSxPQUFPLEVBQUU7R0FDakIsS0FBSyxPQUFPLEVBQUU7R0FDZCxNQUFNO0VBQ1I7Q0FDRjtBQUNGLEVBQUMsQ0FBRSIsIm5hbWVzIjpbXSwic291cmNlcyI6WyJmb2N1c2VkLXdvcmsuanMiXSwidmVyc2lvbiI6Mywic291cmNlc0NvbnRlbnQiOlsiLy8gVHJhY2sgcGVuZGluZyBkZW1vIHJlcGxpZXMgc2VwYXJhdGVseSBmb3IgZWFjaCBjb21wYW5pb24uXG5jb25zdCBmb2N1c2VkV29yayA9ICgoKSA9PiB7XG4gIGNvbnN0IHBlbmRpbmcgPSBuZXcgTWFwKCk7XG4gIGNvbnN0IGJ1c3kgPSBuZXcgU2V0KCk7XG4gIGxldCBhY3RpdmU7XG4gIGZ1bmN0aW9uIHBhaW50KCkge1xuICAgIGNvbnN0IHNjZW5lID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvcignW2RhdGEtd29yay1zY2VuZV0nKTtcbiAgICBpZiAoIXNjZW5lKSByZXR1cm47XG4gICAgc2NlbmUuY2xhc3NMaXN0LnRvZ2dsZSgnaXMtd29ya2luZycsIEJvb2xlYW4ocGVuZGluZy5nZXQoYWN0aXZlKT8uc2l6ZSkgfHwgYnVzeS5oYXMoYWN0aXZlKSk7XG4gICAgY29uc3Qgc3RhdHVzID0gc2NlbmUucXVlcnlTZWxlY3RvcignW3JvbGU9XCJzdGF0dXNcIl0nKTtcbiAgICBjb25zdCBsYWJlbCA9IHNjZW5lLmNsYXNzTGlzdC5jb250YWlucygnaXMtd29ya2luZycpID8gJ0ZvY3VzZWQnIDogJyc7XG4gICAgaWYgKHN0YXR1cyAmJiBzdGF0dXMudGV4dENvbnRlbnQgIT09IGxhYmVsKSBzdGF0dXMudGV4dENvbnRlbnQgPSBsYWJlbDtcbiAgfVxuICByZXR1cm4ge1xuICAgIHNlbGVjdChpZCkgeyBhY3RpdmUgPSBpZDsgcGFpbnQoKTsgfSxcbiAgICByZXBseShpZCwgY2FsbGJhY2spIHtcbiAgICAgIGlmICghcGVuZGluZy5oYXMoaWQpKSBwZW5kaW5nLnNldChpZCwgbmV3IFNldCgpKTtcbiAgICAgIGNvbnN0IHRpbWVycyA9IHBlbmRpbmcuZ2V0KGlkKTtcbiAgICAgIGNvbnN0IHRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICAgIHRpbWVycy5kZWxldGUodGltZXIpO1xuICAgICAgICBpZiAoIXRpbWVycy5zaXplKSBwZW5kaW5nLmRlbGV0ZShpZCk7XG4gICAgICAgIHBhaW50KCk7XG4gICAgICAgIGNhbGxiYWNrKCk7XG4gICAgICB9LCAxODAwKTtcbiAgICAgIHRpbWVycy5hZGQodGltZXIpO1xuICAgICAgcGFpbnQoKTtcbiAgICB9LFxuICAgIC8vIFJlYWwgd29yayAoYSBiYWNrZW5kIHR1cm4pIGhvbGRzIHRoZSBzY2VuZSB1bnRpbCBpdCBmaW5pc2hlcy5cbiAgICBiZWdpbihpZCkgeyBidXN5LmFkZChpZCk7IHBhaW50KCk7IH0sXG4gICAgZW5kKGlkKSB7IGJ1c3kuZGVsZXRlKGlkKTsgcGFpbnQoKTsgfSxcbiAgICByZXNldChpZCkge1xuICAgICAgcGVuZGluZy5nZXQoaWQpPy5mb3JFYWNoKHRpbWVyID0+IGNsZWFyVGltZW91dCh0aW1lcikpO1xuICAgICAgcGVuZGluZy5kZWxldGUoaWQpO1xuICAgICAgYnVzeS5kZWxldGUoaWQpO1xuICAgICAgcGFpbnQoKTtcbiAgICB9XG4gIH07XG59KSgpO1xuIl19