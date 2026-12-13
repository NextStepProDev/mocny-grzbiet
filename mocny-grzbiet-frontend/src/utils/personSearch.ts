/**
 * Lower case without Polish diacritics, so "zolkiewska" finds "Żółkiewska" and "lukasz" finds
 * "Łukasz". `ł` needs its own line: it is a letter of its own in Unicode, not `l` plus a mark, so
 * NFD leaves it untouched.
 */
export function normalizeForSearch(text: string): string {
  return text
    .toLocaleLowerCase('pl')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/ł/g, 'l')
}

/**
 * Every word typed has to start some word of the name, in any order: "kow" finds Ola Kowalska by
 * her surname, "ola k" narrows to her among several Olas, and "an" does not drag in every Joanna.
 */
export function matchesName(name: string, query: string): boolean {
  const words = normalizeForSearch(name).split(/\s+/).filter(Boolean)
  const typed = normalizeForSearch(query).split(/\s+/).filter(Boolean)
  return typed.every(part => words.some(word => word.startsWith(part)))
}

/**
 * The coach's search over people: by name as above, or by any fragment of the e-mail address —
 * the same three fields the users table searches on the server.
 */
export function matchesPerson(person: { firstName: string; lastName: string; email: string }, query: string): boolean {
  const typed = normalizeForSearch(query).trim()
  if (!typed) return true
  return matchesName(`${person.firstName} ${person.lastName}`, query)
    || normalizeForSearch(person.email).includes(typed)
}
