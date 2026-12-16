const MONTHS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

const DAY_MS = 24 * 60 * 60 * 1000;

export function day(year: number, month: number, date: number) {
  return new Date(year, month - 1, date);
}

export function formatShortDate(value: Date) {
  return `${String(value.getDate()).padStart(2, "0")} ${MONTHS[value.getMonth()]}`;
}

export function formatNumericDate(value: Date) {
  return value.toLocaleDateString("pt-PT");
}

export function daysBetween(from: Date, to: Date) {
  return Math.round((to.getTime() - from.getTime()) / DAY_MS);
}

export function addDays(value: Date, days: number) {
  return new Date(value.getTime() + days * DAY_MS);
}

export const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

export function formatDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-PT", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}
