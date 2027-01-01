// Spur filled with trips, for trying everything out: the address ends with ?try. Nothing in here touches what somebody
// keeps in Spur: it has a database of its own, which starts afresh with every visit, and forgets its notes.
export const TRYOUT = !globalThis.claude?.use && new URLSearchParams(globalThis.location?.search).has('try');
/** What stays in the address while moving around. */
export const QUERY = TRYOUT ? '?try' : '';

// This module comes before all others, so that none of them has looked anything up yet.
if (TRYOUT) {
  const language = (() => {
    try {
      return localStorage.getItem('spur-lang');
    } catch {
      return null;
    }
  })();
  const notes = new Map([
    ['spur-seen', '1'],
    ['spur-demo', '0'],
  ]);
  if (language) notes.set('spur-lang', language);
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (key) => notes.get(key) ?? null,
      setItem: (key, value) => notes.set(key, String(value)),
      removeItem: (key) => notes.delete(key),
    },
  });
}
