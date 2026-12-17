export const DEFAULT_COLOR = "#1B7A34";
export const THEME_CSS_KEY = "sln-caf.brand-css";

function rgb(hex: string) {
  const value = Number.parseInt(hex.replace("#", ""), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function mix(color: string, other: string, amountOfColor: number) {
  const a = rgb(color);
  const b = rgb(other);
  const channel = (i: number) => Math.round(a[i] * amountOfColor + b[i] * (1 - amountOfColor));
  return `#${[0, 1, 2].map((i) => channel(i).toString(16).padStart(2, "0")).join("")}`;
}

export function isHexColor(value: string) {
  return /^#[0-9a-f]{6}$/i.test(value);
}

/** Variáveis do tema derivadas da cor principal. A cor por omissão usa os valores do globals.css. */
export function themeCss(color: string) {
  if (!isHexColor(color) || color.toUpperCase() === DEFAULT_COLOR) return "";
  const c = color.toLowerCase();
  return [
    ":root{",
    `--primary:${c};--ring:${c};--accent-foreground:${c};--accent:${mix(c, "#ffffff", 0.12)};`,
    `--sidebar:${mix(c, "#0d1110", 0.18)};--sidebar-primary:${c};`,
    `--sidebar-accent:${mix(c, "#0d1110", 0.36)};--sidebar-border:${mix(c, "#0d1110", 0.36)};`,
    `--sidebar-ring:${mix(c, "#ffffff", 0.7)};`,
    "}",
    `.dark{--accent:${mix(c, "#111a14", 0.3)};--accent-foreground:${mix(c, "#ffffff", 0.25)};}`,
  ].join("");
}

export function applyTheme(color: string) {
  if (typeof document === "undefined") return;
  const css = themeCss(color);
  let style = document.getElementById("brand-theme") as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement("style");
    style.id = "brand-theme";
    document.head.appendChild(style);
  }
  style.textContent = css;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", isHexColor(color) ? color : DEFAULT_COLOR);
  try {
    if (css) localStorage.setItem(THEME_CSS_KEY, css);
    else localStorage.removeItem(THEME_CSS_KEY);
  } catch {}
}

export const THEME_BOOT_SCRIPT = `try{var c=localStorage.getItem(${JSON.stringify(THEME_CSS_KEY)});if(c){var s=document.createElement("style");s.id="brand-theme";s.textContent=c;document.head.appendChild(s)}}catch(e){}`;
