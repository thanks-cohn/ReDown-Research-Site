export const categories = ['All', 'Images', 'Videos', 'Audio', 'Documents'];
export const normalize = (value = '') => String(value).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export const byId = (left, right) => left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
export const prepare = (item) => {
  const title = normalize(item.title);
  const id = normalize(item.id);
  const keywords = normalize([item.category, item.format, item.mime, item.subject, ...(item.tags || []), ...(item.scenarios || [])].join(' '));
  return { ...item, search: { title, id, keywords, haystack: [title, id, keywords, normalize(item.description), normalize(item.source), normalize(item.availability), item.width, item.height].join(' ') } };
};
function rank(item, phrase, terms) {
  const { title, id, keywords, haystack } = item.search;
  if (title === phrase || id === phrase) return 0;
  if (terms.every(term => title.includes(term))) return 1;
  if (terms.every(term => keywords.includes(term))) return 2;
  if (terms.every(term => haystack.includes(term))) return 3;
  return -1;
}
export function search(items, query, category = 'All', filter = 'All formats') {
  const phrase = normalize(query);
  const terms = phrase.split(' ');
  const buckets = [[], [], [], []];
  for (const item of items) {
    if (category !== 'All' && item.category !== category) continue;
    if (filter === 'Portrait' && !item.tags.includes('portrait')) continue;
    if (filter === 'Transparent' && !item.tags.includes('transparent')) continue;
    if (filter === 'Animated' && !item.tags.includes('animated')) continue;
    if (filter === 'Failure' && !item.scenarios.includes('failure')) continue;
    if (!['All formats', 'Portrait', 'Transparent', 'Animated', 'Failure'].includes(filter) && item.format.toUpperCase() !== filter) continue;
    const score = phrase ? rank(item, phrase, terms) : 0;
    if (score >= 0) buckets[!phrase && !item.featured ? 1 : score].push(item);
  }
  return buckets.flat();
}
