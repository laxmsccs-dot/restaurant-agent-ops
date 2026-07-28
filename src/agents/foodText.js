/** Normalize common food spellings + whitespace for matching. */
export function normalizeFoodText(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/briyani/g, 'biryani')
    .replace(/biriyani/g, 'biryani')
    .replace(/masala\s*dosai?/g, 'masala dosa')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** True if every word in dishName appears in haystack (handles typos after normalize). */
export function dishNameMatches(haystack, dishName) {
  const h = normalizeFoodText(haystack);
  const n = normalizeFoodText(dishName);
  if (!n) return false;
  if (h.includes(n)) return true;
  const words = n.split(' ').filter(Boolean);
  return words.length > 0 && words.every((w) => h.includes(w));
}
