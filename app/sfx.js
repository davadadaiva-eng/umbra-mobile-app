/* Umbra system sounds — small synthesized tones with Web Audio.
 * No audio files: every sound is a few sine/triangle notes, so the app
 * stays one small download and works offline in the APK. */

let ctx = null;
let ringTimer = null;

function ac() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

export function soundsOn() {
  try {
    return localStorage.getItem("umbra.mobile.sounds") !== "off";
  } catch {
    return true;
  }
}

export function vibrate(pattern) {
  if (!soundsOn()) return;
  try {
    if (navigator.vibrate) navigator.vibrate(pattern);
  } catch {}
}

function tone(freq, start, dur, opts = {}) {
  const c = ac();
  if (!c) return;
  try {
    const t0 = c.currentTime + start;
    const osc = c.createOscillator();
    const gain = c.createGain();
    const vol = opts.gain == null ? 0.09 : opts.gain;
    osc.type = opts.type || "sine";
    osc.frequency.setValueAtTime(freq, t0);
    if (opts.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.to), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + Math.min(0.018, dur * 0.3));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node = osc;
    if (opts.filter) {
      const f = c.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = opts.filter;
      osc.connect(f);
      node = f;
    }
    node.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  } catch {}
}

function ringOnce() {
  /* Two soft pulses, then a pause. Classic phone ring shape. */
  for (const at of [0, 0.62]) {
    tone(440, at, 0.36, { gain: 0.085, type: "sine" });
    tone(480, at, 0.36, { gain: 0.055, type: "sine" });
    tone(880, at, 0.3, { gain: 0.018, type: "triangle" });
  }
  vibrate([320, 180, 320]);
}

export function stopRing() {
  if (ringTimer) {
    clearInterval(ringTimer);
    ringTimer = null;
  }
}

export function startRing() {
  if (!soundsOn()) return;
  stopRing();
  ringOnce();
  ringTimer = setInterval(() => {
    if (typeof document !== "undefined" && document.hidden) return;
    ringOnce();
  }, 2300);
}

const SOUNDS = {
  /* UI clicks */
  tap: () => tone(1180, 0, 0.045, { to: 840, gain: 0.04, type: "triangle" }),
  toggle: () => tone(920, 0, 0.05, { to: 1220, gain: 0.05, type: "triangle" }),
  nav: () => { tone(540, 0, 0.08, { to: 900, gain: 0.055, type: "sine" }); tone(900, 0.05, 0.08, { to: 1180, gain: 0.03, type: "sine" }); },
  page: () => tone(640, 0, 0.07, { to: 980, gain: 0.035, type: "sine" }),
  open: () => { tone(460, 0, 0.08, { to: 760, gain: 0.065, type: "sine" }); tone(760, 0.055, 0.09, { to: 1060, gain: 0.045, type: "sine" }); },
  close: () => { tone(780, 0, 0.08, { to: 440, gain: 0.06, type: "sine" }); },
  toast: () => tone(720, 0, 0.055, { gain: 0.045, type: "sine" }),

  /* Chat and social */
  send: () => { tone(760, 0, 0.07, { to: 1020, gain: 0.075, type: "triangle" }); tone(1120, 0.055, 0.11, { gain: 0.055, type: "sine" }); },
  receive: () => { tone(880, 0, 0.08, { gain: 0.075, type: "sine" }); tone(1174.7, 0.085, 0.14, { gain: 0.065, type: "sine" }); },
  agent: () => { tone(659.25, 0, 0.09, { gain: 0.07, type: "sine" }); tone(880, 0.075, 0.11, { gain: 0.065, type: "sine" }); tone(1318.5, 0.155, 0.18, { gain: 0.05, type: "sine" }); },
  like: () => { tone(880, 0, 0.06, { to: 1320, gain: 0.065, type: "triangle" }); tone(1568, 0.055, 0.12, { gain: 0.045, type: "sine" }); },
  save: () => { tone(620, 0, 0.07, { to: 930, gain: 0.055, type: "sine" }); },
  notify: () => { tone(1046.5, 0, 0.12, { gain: 0.08, type: "sine" }); tone(1318.5, 0.1, 0.14, { gain: 0.075, type: "sine" }); tone(1568, 0.2, 0.24, { gain: 0.06, type: "sine" }); },
  success: () => { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.07, 0.18, { gain: 0.065, type: "triangle" })); vibrate(25); },
  unlock: () => { [587.33, 880, 1174.7].forEach((f, i) => tone(f, i * 0.08, 0.2, { gain: 0.065, type: "triangle" })); vibrate(30); },
  error: () => { tone(220, 0, 0.16, { gain: 0.055, type: "sawtooth", filter: 700 }); tone(165, 0.13, 0.22, { gain: 0.055, type: "sawtooth", filter: 560 }); vibrate([40, 60, 40]); },

  /* Calls */
  ring: () => ringOnce(),
  connect: () => { tone(440, 0, 0.16, { gain: 0.07, type: "sine" }); tone(554.37, 0.07, 0.18, { gain: 0.06, type: "sine" }); tone(659.25, 0.14, 0.3, { gain: 0.065, type: "sine" }); tone(880, 0.22, 0.26, { gain: 0.035, type: "triangle" }); },
  callEnd: () => { tone(659.25, 0, 0.16, { gain: 0.095, type: "sine" }); tone(493.88, 0.13, 0.2, { gain: 0.095, type: "sine" }); tone(329.63, 0.29, 0.34, { gain: 0.085, type: "sine" }); tone(150, 0, 0.22, { gain: 0.07, type: "triangle" }); }
};

export function sfx(name) {
  if (!soundsOn()) return;
  const fn = SOUNDS[name];
  if (!fn) return;
  try { fn(); } catch {}
}

export function setSounds(on) {
  try {
    localStorage.setItem("umbra.mobile.sounds", on ? "on" : "off");
  } catch {}
  if (on) {
    ac();
    sfx("success");
  } else {
    stopRing();
  }
}
