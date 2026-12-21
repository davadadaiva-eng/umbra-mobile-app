/* Umbra companions — cloud avatars drawn as SVG.
 * A look is {shape, color, eyes, glasses, acc}. Every surface draws from it,
 * so the same companion has the same face in the feed, chat and customizer. */

export const SHAPES = [
  { id: "cloud", label: "Cloud" },
  { id: "blob", label: "Blob" },
  { id: "dome", label: "Dome" },
  { id: "sphere", label: "Sphere" },
  { id: "pill", label: "Pill" },
  { id: "cube", label: "Cube" }
];
export const COLORS = [
  { id: "#dfe3f2", label: "Frost" },
  { id: "#9fe8d3", label: "Mint" },
  { id: "#9ad6ff", label: "Sky" },
  { id: "#c6b7ff", label: "Lilac" },
  { id: "#ffc2de", label: "Rose" },
  { id: "#ffd39a", label: "Sand" }
];
export const EYES = [
  { id: "dot", label: "Calm" },
  { id: "wide", label: "Wide" },
  { id: "sleepy", label: "Sleepy" },
  { id: "sparkle", label: "Sparkle" },
  { id: "happy", label: "Happy" },
  { id: "wink", label: "Wink" },
  { id: "star", label: "Star" },
  { id: "googly", label: "Googly" }
];
export const GLASSES = [
  { id: "none", label: "None" },
  { id: "round", label: "Round" },
  { id: "shades", label: "Shades" },
  { id: "cateye", label: "Cat eye" },
  { id: "monocle", label: "Monocle" },
  { id: "visor", label: "Visor" }
];
export const ACCS = [
  { id: "none", label: "None" },
  { id: "headphones", label: "Headphones" },
  { id: "bowtie", label: "Bow tie" },
  { id: "cap", label: "Cap" },
  { id: "beret", label: "Beret" },
  { id: "party", label: "Party" },
  { id: "antenna", label: "Antenna" },
  { id: "crown", label: "Crown" }
];

export const DEFAULT_LOOK = { shape: "cloud", color: "#dfe3f2", eyes: "dot", glasses: "none", acc: "none" };

const INK = "#15161b";

function mid(a, b) {
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
}
function puff(cx, cy, radius, lobes, inner, wobble) {
  const steps = lobes * 2;
  const pts = [];
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2 - Math.PI / 2;
    let r = i % 2 === 0 ? radius : radius * inner;
    if (wobble) r += wobble[i % wobble.length];
    pts.push([cx + Math.cos(angle) * r, cy + Math.sin(angle) * r]);
  }
  let d = "M" + mid(pts[steps - 1], pts[0]).map((n) => n.toFixed(1)).join(" ");
  for (let i = 0; i < steps; i++) {
    const p = pts[i];
    const m = mid(p, pts[(i + 1) % steps]);
    d += "Q" + p[0].toFixed(1) + " " + p[1].toFixed(1) + " " + m[0].toFixed(1) + " " + m[1].toFixed(1);
  }
  return d + "Z";
}

function bodyPath(shape) {
  switch (shape) {
    case "blob":
      return puff(50, 50, 34, 5, 0.72, [3, -2, 4, -1, 2]);
    case "dome":
      return "M16 72a34 34 0 0 1 68 0z";
    case "sphere":
      return "M50 16a34 34 0 1 1 0 68a34 34 0 1 1 0-68z";
    case "pill":
      return "M50 15a27 27 0 0 1 27 27v16a27 27 0 0 1-54 0V42a27 27 0 0 1 27-27z";
    case "cube":
      return "M30 20h40a12 12 0 0 1 12 12v36a12 12 0 0 1-12 12H30a12 12 0 0 1-12-12V32a12 12 0 0 1 12-12z";
    default:
      return puff(50, 50, 33, 7, 0.8);
  }
}

function eyeMarkup(kind) {
  const y = 48;
  switch (kind) {
    case "sleepy":
      return `<path d="M35 48q5 5 10 0" stroke="${INK}" stroke-width="4.2" fill="none" stroke-linecap="round"/>
              <path d="M55 48q5 5 10 0" stroke="${INK}" stroke-width="4.2" fill="none" stroke-linecap="round"/>`;
    case "wide":
      return `<ellipse cx="40" cy="${y}" rx="5.4" ry="8.4" fill="${INK}"/><ellipse cx="60" cy="${y}" rx="5.4" ry="8.4" fill="${INK}"/>
              <circle cx="41.6" cy="${y - 3}" r="1.6" fill="#fff"/><circle cx="61.6" cy="${y - 3}" r="1.6" fill="#fff"/>`;
    case "sparkle":
      return `<path d="M40 40l2.6 6.4L49 49l-6.4 2.6L40 58l-2.6-6.4L31 49l6.4-2.6z" fill="${INK}"/>
              <path d="M61 40l2.6 6.4L70 49l-6.4 2.6L61 58l-2.6-6.4L52 49l6.4-2.6z" fill="${INK}"/>`;
    case "happy":
      return `<path d="M34 50q6-9 12 0" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/>
              <path d="M54 50q6-9 12 0" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    case "wink":
      return `<ellipse cx="40" cy="${y}" rx="4.6" ry="6.6" fill="${INK}"/>
              <path d="M55 50q5-6 10 0" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    case "star":
      return `<path d="M40 41l3.4 6.6 7.3 .8-5.4 5 1.5 7.2L40 57l-6.8 3.6 1.5-7.2-5.4-5 7.3-.8z" fill="${INK}"/>
              <path d="M60 41l3.4 6.6 7.3 .8-5.4 5 1.5 7.2L60 57l-6.8 3.6 1.5-7.2-5.4-5 7.3-.8z" fill="${INK}"/>`;
    case "googly":
      return `<circle cx="40" cy="${y}" r="6.6" fill="#fff" stroke="${INK}" stroke-width="2"/>
              <circle cx="60" cy="${y}" r="6.6" fill="#fff" stroke="${INK}" stroke-width="2"/>
              <circle cx="42" cy="${y + 1.4}" r="2.6" fill="${INK}"/><circle cx="58" cy="${y + 1.4}" r="2.6" fill="${INK}"/>`;
    default:
      return `<ellipse cx="40" cy="${y}" rx="4.6" ry="6.6" fill="${INK}"/><ellipse cx="60" cy="${y}" rx="4.6" ry="6.6" fill="${INK}"/>`;
  }
}

function glassesMarkup(kind) {
  const stroke = `stroke="${INK}" stroke-width="3.2" fill="none" stroke-linecap="round"`;
  switch (kind) {
    case "round":
      return `<circle cx="40" cy="48" r="9.5" ${stroke}/><circle cx="60" cy="48" r="9.5" ${stroke}/>
              <path d="M49.5 48h1" ${stroke}/><path d="M30.5 44l-4 -2" ${stroke}/><path d="M69.5 44l4 -2" ${stroke}/>`;
    case "shades":
      return `<rect x="29" y="42" width="19" height="12" rx="5" fill="${INK}"/><rect x="52" y="42" width="19" height="12" rx="5" fill="${INK}"/>
              <path d="M48 46h4" stroke="${INK}" stroke-width="3"/>`;
    case "cateye":
      return `<path d="M29 44l17 2q3 7-5 8q-9 0-12-4z" fill="${INK}"/>
              <path d="M71 44l-17 2q-3 7 5 8q9 0 12-4z" fill="${INK}"/>`;
    case "monocle":
      return `<circle cx="59" cy="48" r="10.5" ${stroke}/><path d="M68 56q4 8 2 14" ${stroke}/>`;
    case "visor":
      return `<rect x="27" y="41" width="46" height="13" rx="6.5" fill="${INK}" opacity=".92"/>
              <rect x="34" y="43.5" width="10" height="3" rx="1.5" fill="#fff" opacity=".45"/>`;
    default:
      return "";
  }
}

function accMarkup(kind) {
  switch (kind) {
    case "headphones":
      return `<path d="M26 46a24 24 0 0 1 48 0" stroke="${INK}" stroke-width="4.6" fill="none" stroke-linecap="round"/>
              <rect x="19" y="42" width="11" height="19" rx="5" fill="${INK}"/><rect x="70" y="42" width="11" height="19" rx="5" fill="${INK}"/>`;
    case "bowtie":
      return `<path d="M50 80l-11-5v10z" fill="${INK}"/><path d="M50 80l11-5v10z" fill="${INK}"/><circle cx="50" cy="80" r="3" fill="${INK}"/>`;
    case "cap":
      return `<path d="M30 34h40a8 8 0 0 1 8 8v3H22v-3a8 8 0 0 1 8-8z" fill="${INK}"/>
              <path d="M22 43h56a4 4 0 0 1 0 8H22a4 4 0 0 1 0-8z" fill="${INK}"/>`;
    case "beret":
      return `<ellipse cx="48" cy="33" rx="21" ry="11" fill="${INK}" transform="rotate(-12 48 33)"/>
              <circle cx="62" cy="24" r="3.4" fill="${INK}"/>`;
    case "party":
      return `<path d="M50 12l13 26H37z" fill="${INK}"/><circle cx="50" cy="9" r="4" fill="${INK}"/>`;
    case "antenna":
      return `<path d="M50 26v-8" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"/><circle cx="50" cy="15" r="4.4" fill="${INK}"/>`;
    case "crown":
      return `<path d="M36 26l4 9 10-13 10 13 4-9 3 17H33z" fill="${INK}"/>`;
    default:
      return "";
  }
}

export function avatarSVG(look, opts = {}) {
  const l = Object.assign({}, DEFAULT_LOOK, look || {});
  const color = l.color || DEFAULT_LOOK.color;
  const id = "g" + Math.random().toString(36).slice(2, 8);
  const eyes = opts.plain ? "" : eyeMarkup(l.eyes);
  const glasses = opts.plain ? "" : glassesMarkup(l.glasses);
  const acc = opts.plain ? "" : accMarkup(l.acc);
  /* Parts are grouped so CSS can move them on their own: the body breathes,
   * the eyes blink, the accessory sways, and the shadow stays on the floor. */
  return `<svg class="ava3d" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <radialGradient id="${id}" cx="34%" cy="24%" r="88%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity=".95"/>
        <stop offset="40%" stop-color="${color}" stop-opacity=".98"/>
        <stop offset="80%" stop-color="${color}"/>
        <stop offset="100%" stop-color="#0b1226" stop-opacity=".24"/>
      </radialGradient>
      <radialGradient id="${id}s" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#0b1226" stop-opacity=".26"/>
        <stop offset="100%" stop-color="#0b1226" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <ellipse class="ava-shadow" cx="50" cy="94" rx="25" ry="4.6" fill="url(#${id}s)"/>
    <g class="ava-body">
      <path d="${bodyPath(l.shape)}" fill="url(#${id})" stroke="#ffffff" stroke-opacity=".65" stroke-width="1.4"/>
      <ellipse cx="37" cy="30" rx="11" ry="6.5" fill="#ffffff" opacity=".38" transform="rotate(-20 37 30)"/>
    </g>
    <g class="ava-eyes">${eyes}</g>
    <g class="ava-glasses">${glasses}</g>
    <g class="ava-acc">${acc}</g>
  </svg>`;
}

export function lookOf(raw) {
  return Object.assign({}, DEFAULT_LOOK, raw || {});
}

/* Ready-made agent looks. Each one is a picture, so picking it replaces the
 * drawn avatar. Saving a drawn look again replaces the picture. */
export const PRESETS = [
  { id: "mask", name: "Mask", src: "assets/presets/preset-mask.png" },
  { id: "crystal", name: "Crystal", src: "assets/presets/preset-crystal.png" },
  { id: "shades", name: "Shades", src: "assets/presets/preset-shades.png" },
  { id: "glasses", name: "Round glasses", src: "assets/presets/preset-glasses.png" },
  { id: "headphones", name: "Headphones", src: "assets/presets/preset-headphones.png" }
];
