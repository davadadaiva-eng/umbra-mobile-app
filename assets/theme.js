(() => {
	const key = "umbra.appearance.v1";
	const root = document.documentElement;
	const valid = (value) => value === "night" || value === "light";
	const preferred = () => matchMedia("(prefers-color-scheme: dark)").matches ? "night" : "light";
	function read() {
		try {
			const value = localStorage.getItem(key);
			if (valid(value)) return value;
		} catch {}
		return null;
	}
	function apply(theme) {
		root.dataset.theme = theme;
		document.querySelectorAll("input[name=\"appearance\"]").forEach((input) => {
			input.checked = input.value === theme;
		});
	}
	let choice = read();
	apply(choice || preferred());
	document.addEventListener("DOMContentLoaded", () => apply(choice || preferred()));
	document.addEventListener("change", (event) => {
		const input = event.target;
		if (input.name !== "appearance" || !valid(input.value)) return;
		choice = input.value;
		apply(choice);
		try {
			localStorage.setItem(key, choice);
		} catch {}
	});
	window.addEventListener("storage", (event) => {
		if (event.key !== key && event.key !== null) return;
		choice = read();
		apply(choice || preferred());
	});
	window.addEventListener("pageshow", () => {
		choice = read() || choice;
		apply(choice || preferred());
	});
	matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
		if (!choice) apply(preferred());
	});
	window.arriveCompanion = (image) => {
		if (root.dataset.chatMotion !== "off" && !matchMedia("(prefers-reduced-motion: reduce)").matches) image.animate([{
			opacity: .15,
			translate: "0 5px"
		}, {
			opacity: 1,
			translate: "0 0"
		}], {
			duration: 240,
			easing: "ease-out"
		});
	};
})();

//# sourceMappingURL=data:application/json;base64,eyJtYXBwaW5ncyI6Ik9BQU87Q0FDTCxNQUFNLE1BQU07Q0FDWixNQUFNLE9BQU8sU0FBUztDQUN0QixNQUFNLFNBQVEsVUFBUyxVQUFVLFdBQVcsVUFBVTtDQUN0RCxNQUFNLGtCQUFrQixXQUFXLDhCQUE4QixDQUFDLENBQUMsVUFBVSxVQUFVO0NBQ3ZGLFNBQVMsT0FBTztFQUNkLElBQUk7R0FBRSxNQUFNLFFBQVEsYUFBYSxRQUFRLEdBQUc7R0FBRyxJQUFJLE1BQU0sS0FBSyxHQUFHLE9BQU87RUFBTyxRQUFRLENBQUM7RUFDeEYsT0FBTztDQUNUO0NBQ0EsU0FBUyxNQUFNLE9BQU87RUFDcEIsS0FBSyxRQUFRLFFBQVE7RUFDckIsU0FBUyxpQkFBaUIsNEJBQTBCLENBQUMsQ0FBQyxTQUFRLFVBQVM7R0FBQyxNQUFNLFVBQVUsTUFBTSxVQUFVO0VBQUssQ0FBQztDQUNoSDtDQUNBLElBQUksU0FBUyxLQUFLO0NBQ2xCLE1BQU0sVUFBVSxVQUFVLENBQUM7Q0FDM0IsU0FBUyxpQkFBaUIsMEJBQTBCLE1BQU0sVUFBVSxVQUFVLENBQUMsQ0FBQztDQUNoRixTQUFTLGlCQUFpQixXQUFVLFVBQVM7RUFDM0MsTUFBTSxRQUFRLE1BQU07RUFDcEIsSUFBSSxNQUFNLFNBQVMsZ0JBQWdCLENBQUMsTUFBTSxNQUFNLEtBQUssR0FBRztFQUN4RCxTQUFTLE1BQU07RUFBTyxNQUFNLE1BQU07RUFDbEMsSUFBSTtHQUFDLGFBQWEsUUFBUSxLQUFLLE1BQU07RUFBQyxRQUFRLENBQUM7Q0FDakQsQ0FBQztDQUNELE9BQU8saUJBQWlCLFlBQVcsVUFBUztFQUMxQyxJQUFJLE1BQU0sUUFBUSxPQUFPLE1BQU0sUUFBUSxNQUFNO0VBQzdDLFNBQVMsS0FBSztFQUFHLE1BQU0sVUFBVSxVQUFVLENBQUM7Q0FDOUMsQ0FBQztDQUNELE9BQU8saUJBQWlCLGtCQUFrQjtFQUFDLFNBQVMsS0FBSyxLQUFLO0VBQVEsTUFBTSxVQUFVLFVBQVUsQ0FBQztDQUFDLENBQUM7Q0FDbkcsV0FBVyw4QkFBOEIsQ0FBQyxDQUFDLGlCQUFpQixnQkFBZ0I7RUFBQyxJQUFJLENBQUMsUUFBUSxNQUFNLFVBQVUsQ0FBQztDQUFDLENBQUM7Q0FDN0csT0FBTyxtQkFBa0IsVUFBUztFQUNoQyxJQUFJLEtBQUssUUFBUSxlQUFhLFNBQVMsQ0FBQyxXQUFXLGtDQUFrQyxDQUFDLENBQUMsU0FDckYsTUFBTSxRQUFRLENBQUM7R0FBQyxTQUFRO0dBQUksV0FBVTtFQUFPLEdBQUU7R0FBQyxTQUFRO0dBQUUsV0FBVTtFQUFLLENBQUMsR0FBRTtHQUFDLFVBQVM7R0FBSSxRQUFPO0VBQVUsQ0FBQztDQUNoSDtBQUNGLEVBQUMsQ0FBRSIsIm5hbWVzIjpbXSwic291cmNlcyI6WyJ0aGVtZS5qcyJdLCJ2ZXJzaW9uIjozLCJzb3VyY2VzQ29udGVudCI6WyIoKCkgPT4ge1xuICBjb25zdCBrZXkgPSAndW1icmEuYXBwZWFyYW5jZS52MSc7XG4gIGNvbnN0IHJvb3QgPSBkb2N1bWVudC5kb2N1bWVudEVsZW1lbnQ7XG4gIGNvbnN0IHZhbGlkID0gdmFsdWUgPT4gdmFsdWUgPT09ICduaWdodCcgfHwgdmFsdWUgPT09ICdsaWdodCc7XG4gIGNvbnN0IHByZWZlcnJlZCA9ICgpID0+IG1hdGNoTWVkaWEoJyhwcmVmZXJzLWNvbG9yLXNjaGVtZTogZGFyayknKS5tYXRjaGVzID8gJ25pZ2h0JyA6ICdsaWdodCc7XG4gIGZ1bmN0aW9uIHJlYWQoKSB7XG4gICAgdHJ5IHsgY29uc3QgdmFsdWUgPSBsb2NhbFN0b3JhZ2UuZ2V0SXRlbShrZXkpOyBpZiAodmFsaWQodmFsdWUpKSByZXR1cm4gdmFsdWU7IH0gY2F0Y2gge31cbiAgICByZXR1cm4gbnVsbDtcbiAgfVxuICBmdW5jdGlvbiBhcHBseSh0aGVtZSkge1xuICAgIHJvb3QuZGF0YXNldC50aGVtZSA9IHRoZW1lO1xuICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJ2lucHV0W25hbWU9XCJhcHBlYXJhbmNlXCJdJykuZm9yRWFjaChpbnB1dCA9PiB7aW5wdXQuY2hlY2tlZCA9IGlucHV0LnZhbHVlID09PSB0aGVtZX0pO1xuICB9XG4gIGxldCBjaG9pY2UgPSByZWFkKCk7XG4gIGFwcGx5KGNob2ljZSB8fCBwcmVmZXJyZWQoKSk7XG4gIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ0RPTUNvbnRlbnRMb2FkZWQnLCAoKSA9PiBhcHBseShjaG9pY2UgfHwgcHJlZmVycmVkKCkpKTtcbiAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcignY2hhbmdlJywgZXZlbnQgPT4ge1xuICAgIGNvbnN0IGlucHV0ID0gZXZlbnQudGFyZ2V0O1xuICAgIGlmIChpbnB1dC5uYW1lICE9PSAnYXBwZWFyYW5jZScgfHwgIXZhbGlkKGlucHV0LnZhbHVlKSkgcmV0dXJuO1xuICAgIGNob2ljZSA9IGlucHV0LnZhbHVlOyBhcHBseShjaG9pY2UpO1xuICAgIHRyeSB7bG9jYWxTdG9yYWdlLnNldEl0ZW0oa2V5LCBjaG9pY2UpfSBjYXRjaCB7fVxuICB9KTtcbiAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3N0b3JhZ2UnLCBldmVudCA9PiB7XG4gICAgaWYgKGV2ZW50LmtleSAhPT0ga2V5ICYmIGV2ZW50LmtleSAhPT0gbnVsbCkgcmV0dXJuO1xuICAgIGNob2ljZSA9IHJlYWQoKTsgYXBwbHkoY2hvaWNlIHx8IHByZWZlcnJlZCgpKTtcbiAgfSk7XG4gIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdwYWdlc2hvdycsICgpID0+IHtjaG9pY2UgPSByZWFkKCkgfHwgY2hvaWNlOyBhcHBseShjaG9pY2UgfHwgcHJlZmVycmVkKCkpfSk7XG4gIG1hdGNoTWVkaWEoJyhwcmVmZXJzLWNvbG9yLXNjaGVtZTogZGFyayknKS5hZGRFdmVudExpc3RlbmVyKCdjaGFuZ2UnLCAoKSA9PiB7aWYgKCFjaG9pY2UpIGFwcGx5KHByZWZlcnJlZCgpKX0pO1xuICB3aW5kb3cuYXJyaXZlQ29tcGFuaW9uID0gaW1hZ2UgPT4ge1xuICAgIGlmIChyb290LmRhdGFzZXQuY2hhdE1vdGlvbiE9PSdvZmYnICYmICFtYXRjaE1lZGlhKCcocHJlZmVycy1yZWR1Y2VkLW1vdGlvbjogcmVkdWNlKScpLm1hdGNoZXMpXG4gICAgICBpbWFnZS5hbmltYXRlKFt7b3BhY2l0eTouMTUsdHJhbnNsYXRlOicwIDVweCd9LHtvcGFjaXR5OjEsdHJhbnNsYXRlOicwIDAnfV0se2R1cmF0aW9uOjI0MCxlYXNpbmc6J2Vhc2Utb3V0J30pO1xuICB9O1xufSkoKTtcbiJdfQ==