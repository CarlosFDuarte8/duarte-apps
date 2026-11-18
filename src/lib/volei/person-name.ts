const particles = new Set(["da", "das", "de", "do", "dos", "e"]);

export function formatPersonName(name: string) {
  return name.normalize("NFC").trim().split(/\s+/).map((part, index) => {
    const lower = part.toLocaleLowerCase("pt-BR");
    if (index > 0 && particles.has(lower)) return lower;
    return lower.replace(/(^|[-'’])\p{L}/gu, letter => letter.toLocaleUpperCase("pt-BR"));
  }).join(" ");
}

/** First and last meaningful names: Abigail de Jesus → AJ. */
export function personInitials(name: string) {
  const all = name.normalize("NFC").trim().split(/\s+/).filter(Boolean);
  const meaningful = all.filter(part => !particles.has(part.toLocaleLowerCase("pt-BR")));
  const parts = meaningful.length ? meaningful : all;
  const selected = parts.length > 1 ? [parts[0], parts[parts.length - 1]] : parts;
  return selected.map(part => Array.from(part)[0]).join("").toLocaleUpperCase("pt-BR");
}
