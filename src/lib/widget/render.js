// README widget renderer: produces a self-contained, script-free SVG.
//
// Safety rules
// - No <script>, <foreignObject>, event handlers, external references or
//   links — only shapes, text and an inline <style>.
// - Every user-controlled string is XML-escaped and length-limited.
// - Colours and numbers come from whitelists / numeric coercion, never from
//   raw input.
// GitHub proxies README images through its "camo" service and renders SVGs
// inside <img>, where scripts never run but CSS animations do. The animation
// is decorative; the card is fully readable as a still image.

import { iconRects } from "../pet/icons.js";
import { buildSprite, rectsToSvg } from "../pet/sprites.js";

export const WIDGET_WIDTH = 480;
export const WIDGET_HEIGHT = 170;

const THEMES = {
  light: {
    bg: "#fffaf1",
    border: "#eadfcb",
    panel: "#e9f0e1",
    title: "#5b3a29",
    text: "#7a5a46",
    muted: "#a08672",
    accent: "#6f9a63",
    pill: "#fbe3d3",
    pillText: "#b05a3c",
  },
  dark: {
    bg: "#2a221d",
    border: "#4a3c33",
    panel: "#36443a",
    title: "#fbeedd",
    text: "#e3cfbb",
    muted: "#b39d8a",
    accent: "#a9c79c",
    pill: "#4a3329",
    pillText: "#f3b79a",
  },
};

export const WIDGET_THEMES = Object.keys(THEMES);

export function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function truncate(text, max) {
  const chars = [...String(text ?? "")];
  return chars.length > max ? `${chars.slice(0, max - 1).join("")}…` : chars.join("");
}

function wrapText(text, maxChars, maxLines) {
  const words = String(text ?? "").split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (candidate.length > maxChars && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) break;
    } else {
      line = candidate;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    lines[maxLines - 1] = truncate(lines[maxLines - 1], maxChars - 1).replace(/…?$/, "…");
  }
  return lines.map((l) => truncate(l, maxChars));
}

function icon(name, x, y, scale) {
  return iconRects(name)
    .map((r) => `<rect x="${x + r.x * scale}" y="${y + r.y * scale}" width="${r.w * scale}" height="${scale}" fill="${r.fill}"/>`)
    .join("");
}

function formatNumber(n) {
  return Math.max(0, Math.floor(Number(n) || 0)).toLocaleString("en-US");
}

const FONT = "font-family=\"'Segoe UI',Ubuntu,'Helvetica Neue',Arial,sans-serif\"";

function frame(theme, title, inner) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDGET_WIDTH}" height="${WIDGET_HEIGHT}" viewBox="0 0 ${WIDGET_WIDTH} ${WIDGET_HEIGHT}" role="img" aria-labelledby="gp-title"><title id="gp-title">${escapeXml(title)}</title><style>.bob{animation:bob 2.4s steps(2,end) infinite}.tw{animation:tw 1.8s steps(2,end) infinite}.tw2{animation-delay:.9s}@keyframes bob{50%{transform:translateY(-4px)}}@keyframes tw{50%{opacity:.25}}@media (prefers-reduced-motion:reduce){.bob,.tw{animation:none}}</style><rect x="0.5" y="0.5" width="${WIDGET_WIDTH - 1}" height="${WIDGET_HEIGHT - 1}" rx="16" fill="${theme.bg}" stroke="${theme.border}"/>${inner}</svg>`;
}

/**
 * @param {object} pet
 * @param {string} pet.login
 * @param {string} pet.petName
 * @param {string} pet.stageId
 * @param {string} pet.stageName
 * @param {string} pet.expression
 * @param {string} pet.accessory
 * @param {number} pet.level
 * @param {number|null} pet.currentStreak  null hides the streak
 * @param {number|null} pet.totalContributions null hides the total
 * @param {string} pet.message
 * @param {{ theme?: "light"|"dark" }} [options]
 */
export function renderPetWidget(pet, { theme: themeName = "light" } = {}) {
  const theme = THEMES[themeName] ?? THEMES.light;
  const sprite = buildSprite({ stageId: pet.stageId, expression: pet.expression, accessory: pet.accessory });
  const scale = 4;
  const ox = 22;
  const oy = 21;
  const layers = ["back", "tail", "body", "accessory", "front", "face"]
    .map((name) => rectsToSvg(sprite.layers[name] ?? [], { offsetX: ox, offsetY: oy, scale }))
    .join("");
  const sparkles = sprite.sparkles
    .map(([x, y], i) => `<rect class="tw${i % 2 ? " tw2" : ""}" x="${ox + x * scale}" y="${oy + y * scale}" width="${scale}" height="${scale}" fill="#f4c552"/>`)
    .join("");

  const name = escapeXml(truncate(pet.petName || "Mochi", 24));
  const login = escapeXml(truncate(pet.login, 39));
  const stageLine = escapeXml(`${pet.stageName} · Level ${Math.max(1, Math.floor(Number(pet.level) || 1))}`);
  const tx = 178;

  let y = 50;
  let body = `<text x="${tx}" y="${y}" ${FONT} font-size="22" font-weight="700" fill="${theme.title}">${name}</text>`;
  y += 20;
  body += `<text x="${tx}" y="${y}" ${FONT} font-size="13" fill="${theme.muted}">${stageLine}</text>`;
  y += 14;

  const pills = [];
  if (pet.currentStreak !== null && pet.currentStreak !== undefined) {
    const n = Math.max(0, Math.floor(Number(pet.currentStreak) || 0));
    pills.push({ icon: "flame", label: `${formatNumber(n)}-day streak` });
  }
  if (pet.totalContributions !== null && pet.totalContributions !== undefined) {
    pills.push({ icon: "heart", label: `${formatNumber(pet.totalContributions)} contributions` });
  }
  let px = tx;
  for (const pill of pills) {
    const label = escapeXml(pill.label);
    const width = 34 + pill.label.length * 7.2;
    body += `<rect x="${px}" y="${y}" width="${width.toFixed(0)}" height="26" rx="13" fill="${theme.pill}"/>`;
    body += icon(pill.icon, px + 8, y + 5, 1.6);
    body += `<text x="${px + 28}" y="${y + 17.5}" ${FONT} font-size="12.5" font-weight="700" fill="${theme.pillText}">${label}</text>`;
    px += width + 8;
  }
  y += pills.length ? 48 : 18;

  for (const line of wrapText(pet.message, 42, 2)) {
    body += `<text x="${tx}" y="${y}" ${FONT} font-size="12.5" fill="${theme.text}">${escapeXml(line)}</text>`;
    y += 17;
  }

  body += `<text x="${WIDGET_WIDTH - 18}" y="${WIDGET_HEIGHT - 14}" text-anchor="end" ${FONT} font-size="11" fill="${theme.muted}">@${login} · <tspan font-weight="700" fill="${theme.accent}">GitPet</tspan></text>`;

  const panel = `<rect x="14" y="14" width="142" height="142" rx="12" fill="${theme.panel}"/><rect x="14" y="138" width="142" height="18" fill="${theme.accent}" opacity=".25"/>`;
  const art = `<g class="bob" shape-rendering="crispEdges">${layers}</g>${sparkles}`;
  return frame(theme, `${pet.petName || "Mochi"} the GitPet — ${pet.stageName}`, panel + art + body);
}

/** Shown for unknown users and private widgets alike (no account enumeration). */
export function renderUnavailableWidget({ theme: themeName = "light" } = {}) {
  const theme = THEMES[themeName] ?? THEMES.light;
  const sprite = buildSprite({ stageId: "egg" });
  const egg = rectsToSvg(sprite.layers.body, { offsetX: 22, offsetY: 21, scale: 4 });
  const body =
    `<text x="178" y="72" ${FONT} font-size="20" font-weight="700" fill="${theme.title}">This GitPet is hiding</text>` +
    `<text x="178" y="98" ${FONT} font-size="12.5" fill="${theme.text}">The owner hasn't made their pet public yet.</text>` +
    `<text x="${WIDGET_WIDTH - 18}" y="${WIDGET_HEIGHT - 14}" text-anchor="end" ${FONT} font-size="11" font-weight="700" fill="${theme.accent}">GitPet</text>`;
  const panel = `<rect x="14" y="14" width="142" height="142" rx="12" fill="${theme.panel}"/>`;
  return frame(theme, "GitPet widget unavailable", `${panel}<g opacity=".7" shape-rendering="crispEdges">${egg}</g>${body}`);
}
