(() => {
	const defaults = {
		name: "Umbra OS",
		motion: true,
		prompts: true,
		enter: true
	};
	const key = "umbra.workspace.v1";
	let settings = { ...defaults };
	try {
		const stored = JSON.parse(localStorage.getItem(key));
		if (stored && typeof stored === "object") {
			for (const pref of [
				"motion",
				"prompts",
				"enter"
			]) if (typeof stored[pref] === "boolean") settings[pref] = stored[pref];
			if (typeof stored.name === "string") settings.name = stored.name.trim().slice(0, 36) || defaults.name;
		}
	} catch {}
	const field = document.querySelector("#workspace-name");
	function apply() {
		document.querySelector("#workspace-brand").textContent = settings.name;
		document.documentElement.dataset.chatMotion = settings.motion ? "on" : "off";
		document.documentElement.dataset.prompts = settings.prompts ? "on" : "off";
	}
	function save() {
		apply();
		try {
			localStorage.setItem(key, JSON.stringify(settings));
			document.querySelector("#prefs-status").textContent = "Preferences saved on this device.";
		} catch {
			document.querySelector("#prefs-status").textContent = "Preferences applied for this session.";
		}
	}
	field.value = settings.name;
	field.addEventListener("input", () => {
		settings.name = field.value.trim() || defaults.name;
		save();
	});
	field.addEventListener("blur", () => {
		field.value = settings.name;
	});
	for (const [id, pref] of [
		["agent-motion", "motion"],
		["show-prompts", "prompts"],
		["enter-send", "enter"]
	]) {
		const control = document.getElementById(id);
		control.checked = settings[pref];
		control.addEventListener("change", () => {
			settings[pref] = control.checked;
			save();
		});
	}
	document.querySelector("#user-prompt-input").addEventListener("keydown", (event) => {
		if (settings.enter && event.key === "Enter" && !event.isComposing) {
			event.preventDefault();
			submitUserPrompt();
		}
	});
	apply();
})();
(() => {
	const sidebar = document.getElementById("workspace-sidebar");
	const toggle = document.getElementById("sidebar-toggle");
	const toolbar = document.getElementById("sidebar-tools");
	const header = document.getElementById("workspace-header-start");
	toggle.addEventListener("click", () => {
		const open = sidebar.hidden;
		if (open) toolbar.append(toggle);
		else header.prepend(toggle);
		sidebar.hidden = !open;
		const label = open ? "Hide sidebar" : "Show sidebar";
		toggle.setAttribute("aria-expanded", String(open));
		toggle.setAttribute("aria-label", label);
		toggle.title = label;
		toggle.focus({ preventScroll: true });
	});
})();

//# sourceMappingURL=data:application/json;base64,eyJtYXBwaW5ncyI6Ik9BQU87Q0FDTCxNQUFNLFdBQVM7RUFBQyxNQUFLO0VBQVcsUUFBTztFQUFLLFNBQVE7RUFBSyxPQUFNO0NBQUk7Q0FDbkUsTUFBTSxNQUFJO0NBQ1YsSUFBSSxXQUFTLEVBQUMsR0FBRyxTQUFRO0NBQ3pCLElBQUc7RUFDRCxNQUFNLFNBQU8sS0FBSyxNQUFNLGFBQWEsUUFBUSxHQUFHLENBQUM7RUFDakQsSUFBRyxVQUFVLE9BQU8sV0FBUyxVQUFTO0dBQ3BDLEtBQUksTUFBTSxRQUFRO0lBQUM7SUFBUztJQUFVO0dBQU8sR0FBRyxJQUFHLE9BQU8sT0FBTyxVQUFRLFdBQVcsU0FBUyxRQUFNLE9BQU87R0FDMUcsSUFBRyxPQUFPLE9BQU8sU0FBTyxVQUFTLFNBQVMsT0FBSyxPQUFPLEtBQUssS0FBSyxDQUFDLENBQUMsTUFBTSxHQUFFLEVBQUUsS0FBRyxTQUFTO0VBQzFGO0NBQ0YsUUFBTSxDQUFDO0NBQ1AsTUFBTSxRQUFNLFNBQVMsY0FBYyxpQkFBaUI7Q0FDcEQsU0FBUyxRQUFPO0VBQ2QsU0FBUyxjQUFjLGtCQUFrQixDQUFDLENBQUMsY0FBWSxTQUFTO0VBQ2hFLFNBQVMsZ0JBQWdCLFFBQVEsYUFBVyxTQUFTLFNBQU8sT0FBSztFQUNqRSxTQUFTLGdCQUFnQixRQUFRLFVBQVEsU0FBUyxVQUFRLE9BQUs7Q0FDakU7Q0FDQSxTQUFTLE9BQU07RUFDYixNQUFNO0VBQ04sSUFBRztHQUFDLGFBQWEsUUFBUSxLQUFJLEtBQUssVUFBVSxRQUFRLENBQUM7R0FBRSxTQUFTLGNBQWMsZUFBZSxDQUFDLENBQUMsY0FBWTtFQUFtQyxRQUN6STtHQUFDLFNBQVMsY0FBYyxlQUFlLENBQUMsQ0FBQyxjQUFZO0VBQXVDO0NBQ25HO0NBQ0EsTUFBTSxRQUFNLFNBQVM7Q0FDckIsTUFBTSxpQkFBaUIsZUFBWTtFQUFDLFNBQVMsT0FBSyxNQUFNLE1BQU0sS0FBSyxLQUFHLFNBQVM7RUFBSyxLQUFLO0NBQUMsQ0FBQztDQUMzRixNQUFNLGlCQUFpQixjQUFXO0VBQUMsTUFBTSxRQUFNLFNBQVM7Q0FBSSxDQUFDO0NBQzdELEtBQUksTUFBTSxDQUFDLElBQUcsU0FBUztFQUFDLENBQUMsZ0JBQWUsUUFBUTtFQUFFLENBQUMsZ0JBQWUsU0FBUztFQUFFLENBQUMsY0FBYSxPQUFPO0NBQUMsR0FBRTtFQUNuRyxNQUFNLFVBQVEsU0FBUyxlQUFlLEVBQUU7RUFBRSxRQUFRLFVBQVEsU0FBUztFQUNuRSxRQUFRLGlCQUFpQixnQkFBYTtHQUFDLFNBQVMsUUFBTSxRQUFRO0dBQVEsS0FBSztFQUFDLENBQUM7Q0FDL0U7Q0FDQSxTQUFTLGNBQWMsb0JBQW9CLENBQUMsQ0FBQyxpQkFBaUIsWUFBVSxVQUFPO0VBQzdFLElBQUcsU0FBUyxTQUFTLE1BQU0sUUFBTSxXQUFXLENBQUMsTUFBTSxhQUFZO0dBQUMsTUFBTSxlQUFlO0dBQUUsaUJBQWlCO0VBQUM7Q0FDM0csQ0FBQztDQUNELE1BQU07QUFDUixFQUFDLENBQUU7T0FDSTtDQUNMLE1BQU0sVUFBUSxTQUFTLGVBQWUsbUJBQW1CO0NBQ3pELE1BQU0sU0FBTyxTQUFTLGVBQWUsZ0JBQWdCO0NBQ3JELE1BQU0sVUFBUSxTQUFTLGVBQWUsZUFBZTtDQUNyRCxNQUFNLFNBQU8sU0FBUyxlQUFlLHdCQUF3QjtDQUM3RCxPQUFPLGlCQUFpQixlQUFZO0VBQ2xDLE1BQU0sT0FBSyxRQUFRO0VBQ25CLElBQUcsTUFBTSxRQUFRLE9BQU8sTUFBTTtPQUFRLE9BQU8sUUFBUSxNQUFNO0VBQzNELFFBQVEsU0FBTyxDQUFDO0VBQ2hCLE1BQU0sUUFBTSxPQUFLLGlCQUFlO0VBQ2hDLE9BQU8sYUFBYSxpQkFBZ0IsT0FBTyxJQUFJLENBQUM7RUFDaEQsT0FBTyxhQUFhLGNBQWEsS0FBSztFQUN0QyxPQUFPLFFBQU07RUFDYixPQUFPLE1BQU0sRUFBQyxlQUFjLEtBQUksQ0FBQztDQUNuQyxDQUFDO0FBQ0gsRUFBQyxDQUFFIiwibmFtZXMiOltdLCJzb3VyY2VzIjpbInByZWZlcmVuY2VzLmpzIl0sInZlcnNpb24iOjMsInNvdXJjZXNDb250ZW50IjpbIigoKSA9PiB7XG4gIGNvbnN0IGRlZmF1bHRzPXtuYW1lOidVbWJyYSBPUycsbW90aW9uOnRydWUscHJvbXB0czp0cnVlLGVudGVyOnRydWV9O1xuICBjb25zdCBrZXk9J3VtYnJhLndvcmtzcGFjZS52MSc7XG4gIGxldCBzZXR0aW5ncz17Li4uZGVmYXVsdHN9O1xuICB0cnl7XG4gICAgY29uc3Qgc3RvcmVkPUpTT04ucGFyc2UobG9jYWxTdG9yYWdlLmdldEl0ZW0oa2V5KSk7XG4gICAgaWYoc3RvcmVkICYmIHR5cGVvZiBzdG9yZWQ9PT0nb2JqZWN0Jyl7XG4gICAgICBmb3IoY29uc3QgcHJlZiBvZiBbJ21vdGlvbicsJ3Byb21wdHMnLCdlbnRlciddKSBpZih0eXBlb2Ygc3RvcmVkW3ByZWZdPT09J2Jvb2xlYW4nKSBzZXR0aW5nc1twcmVmXT1zdG9yZWRbcHJlZl07XG4gICAgICBpZih0eXBlb2Ygc3RvcmVkLm5hbWU9PT0nc3RyaW5nJylzZXR0aW5ncy5uYW1lPXN0b3JlZC5uYW1lLnRyaW0oKS5zbGljZSgwLDM2KXx8ZGVmYXVsdHMubmFtZTtcbiAgICB9XG4gIH1jYXRjaHt9XG4gIGNvbnN0IGZpZWxkPWRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJyN3b3Jrc3BhY2UtbmFtZScpO1xuICBmdW5jdGlvbiBhcHBseSgpe1xuICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJyN3b3Jrc3BhY2UtYnJhbmQnKS50ZXh0Q29udGVudD1zZXR0aW5ncy5uYW1lO1xuICAgIGRvY3VtZW50LmRvY3VtZW50RWxlbWVudC5kYXRhc2V0LmNoYXRNb3Rpb249c2V0dGluZ3MubW90aW9uPydvbic6J29mZic7XG4gICAgZG9jdW1lbnQuZG9jdW1lbnRFbGVtZW50LmRhdGFzZXQucHJvbXB0cz1zZXR0aW5ncy5wcm9tcHRzPydvbic6J29mZic7XG4gIH1cbiAgZnVuY3Rpb24gc2F2ZSgpe1xuICAgIGFwcGx5KCk7XG4gICAgdHJ5e2xvY2FsU3RvcmFnZS5zZXRJdGVtKGtleSxKU09OLnN0cmluZ2lmeShzZXR0aW5ncykpO2RvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJyNwcmVmcy1zdGF0dXMnKS50ZXh0Q29udGVudD0nUHJlZmVyZW5jZXMgc2F2ZWQgb24gdGhpcyBkZXZpY2UuJ31cbiAgICBjYXRjaHtkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCcjcHJlZnMtc3RhdHVzJykudGV4dENvbnRlbnQ9J1ByZWZlcmVuY2VzIGFwcGxpZWQgZm9yIHRoaXMgc2Vzc2lvbi4nfVxuICB9XG4gIGZpZWxkLnZhbHVlPXNldHRpbmdzLm5hbWU7XG4gIGZpZWxkLmFkZEV2ZW50TGlzdGVuZXIoJ2lucHV0JywoKT0+e3NldHRpbmdzLm5hbWU9ZmllbGQudmFsdWUudHJpbSgpfHxkZWZhdWx0cy5uYW1lO3NhdmUoKX0pO1xuICBmaWVsZC5hZGRFdmVudExpc3RlbmVyKCdibHVyJywoKT0+e2ZpZWxkLnZhbHVlPXNldHRpbmdzLm5hbWV9KTtcbiAgZm9yKGNvbnN0IFtpZCxwcmVmXSBvZiBbWydhZ2VudC1tb3Rpb24nLCdtb3Rpb24nXSxbJ3Nob3ctcHJvbXB0cycsJ3Byb21wdHMnXSxbJ2VudGVyLXNlbmQnLCdlbnRlciddXSl7XG4gICAgY29uc3QgY29udHJvbD1kb2N1bWVudC5nZXRFbGVtZW50QnlJZChpZCk7Y29udHJvbC5jaGVja2VkPXNldHRpbmdzW3ByZWZdO1xuICAgIGNvbnRyb2wuYWRkRXZlbnRMaXN0ZW5lcignY2hhbmdlJywoKT0+e3NldHRpbmdzW3ByZWZdPWNvbnRyb2wuY2hlY2tlZDtzYXZlKCl9KTtcbiAgfVxuICBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCcjdXNlci1wcm9tcHQtaW5wdXQnKS5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJyxldmVudD0+e1xuICAgIGlmKHNldHRpbmdzLmVudGVyICYmIGV2ZW50LmtleT09PSdFbnRlcicgJiYgIWV2ZW50LmlzQ29tcG9zaW5nKXtldmVudC5wcmV2ZW50RGVmYXVsdCgpO3N1Ym1pdFVzZXJQcm9tcHQoKX1cbiAgfSk7XG4gIGFwcGx5KCk7XG59KSgpO1xuKCgpID0+IHtcbiAgY29uc3Qgc2lkZWJhcj1kb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnd29ya3NwYWNlLXNpZGViYXInKTtcbiAgY29uc3QgdG9nZ2xlPWRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzaWRlYmFyLXRvZ2dsZScpO1xuICBjb25zdCB0b29sYmFyPWRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzaWRlYmFyLXRvb2xzJyk7XG4gIGNvbnN0IGhlYWRlcj1kb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnd29ya3NwYWNlLWhlYWRlci1zdGFydCcpO1xuICB0b2dnbGUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCgpPT57XG4gICAgY29uc3Qgb3Blbj1zaWRlYmFyLmhpZGRlbjtcbiAgICBpZihvcGVuKSB0b29sYmFyLmFwcGVuZCh0b2dnbGUpOyBlbHNlIGhlYWRlci5wcmVwZW5kKHRvZ2dsZSk7XG4gICAgc2lkZWJhci5oaWRkZW49IW9wZW47XG4gICAgY29uc3QgbGFiZWw9b3Blbj8nSGlkZSBzaWRlYmFyJzonU2hvdyBzaWRlYmFyJztcbiAgICB0b2dnbGUuc2V0QXR0cmlidXRlKCdhcmlhLWV4cGFuZGVkJyxTdHJpbmcob3BlbikpO1xuICAgIHRvZ2dsZS5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnLGxhYmVsKTtcbiAgICB0b2dnbGUudGl0bGU9bGFiZWw7XG4gICAgdG9nZ2xlLmZvY3VzKHtwcmV2ZW50U2Nyb2xsOnRydWV9KTtcbiAgfSk7XG59KSgpO1xuIl19