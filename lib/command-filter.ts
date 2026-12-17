/**
 * Search filter for cmdk `<Command filter={...}>` pickers whose items are
 * keyed by an id but shown by a label.
 *
 * cmdk scores the typed query against each item's `value` by default. Our
 * options use a Mongo ObjectId as the value, so the search box ended up
 * matching hex ids instead of names: "C" matched ids containing the digit
 * "c", and "Cr" matched nothing because "r" is not hex. Give each
 * `<CommandItem>` its label via `keywords={[o.label]}` and pass this as the
 * Command's `filter`: it ignores the value and does a plain case-insensitive
 * substring match on the keywords, so "cr" and "ela" both find "Crela".
 */
export function labelFilter(
  _value: string,
  search: string,
  keywords?: string[]
): number {
  const query = search.trim().toLowerCase()
  if (!query) return 1
  return (keywords ?? []).join(" ").toLowerCase().includes(query) ? 1 : 0
}
