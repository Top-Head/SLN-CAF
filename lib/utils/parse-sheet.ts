export function parseSheet(text: string) {
  return text
    .trim()
    .split(/\r?\n/)
    .map((line) => line.split("\t"));
}

export const isSheetText = (text: string) => /[\t\n]/.test(text.trim());
