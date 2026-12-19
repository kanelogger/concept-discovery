export function formatDate(value) {
  if (!value) return "";
  const compact = String(value).match(/^(\d{4})(\d{2})(\d{2})/);
  const date = compact ? new Date(`${compact[1]}-${compact[2]}-${compact[3]}T12:00:00`) : new Date(value);
  return Number.isNaN(date.valueOf()) ? "" : new Intl.DateTimeFormat("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export function tagTone(tag) {
  let hash = 0;
  for (const character of tag.normalize("NFC")) {
    hash = (Math.imul(31, hash) + character.codePointAt(0)) >>> 0;
  }
  return hash % 8;
}
