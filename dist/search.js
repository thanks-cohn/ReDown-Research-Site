export const categories = ['All', 'Images', 'Videos', 'Audio', 'Documents'];

const categoryNames = {image:'Images', video:'Videos', audio:'Audio', document:'Documents'};
const operators = new Set(['filetype','site','imagesize','type','id','tag','count','sort']);
const specialFilters = new Set(['All formats','Portrait','Transparent','Animated','Failure']);

export const normalize = (value = '') => String(value ?? '').normalize('NFKD')
  .replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export const byId = (left,right) => left.id < right.id ? -1 : left.id > right.id ? 1 : 0;

function words(value) {
  const normalized = normalize(value);
  return normalized ? normalized.split(' ') : [];
}

function aliases(term) {
  const irregular = {
    people:'person', men:'man', women:'woman', children:'child', horses:'horse',
    buses:'bus', tomatoes:'tomato', sandwiches:'sandwich', benches:'bench'
  };
  if (irregular[term]) return [term,irregular[term]];
  if (/^[a-z]{3,}s$/.test(term) && !term.endsWith('ss')) return [term,term.slice(0,-1)];
  return [term];
}

function makeWords(values) {
  return new Set(values.flatMap(words).flatMap(aliases));
}

function domains(item) {
  return [item.source_url,item.original_source_url,item.mapped_url,item.url,item.thumbnail]
    .flatMap(value => {
      if (!value) return [];
      try { return [new URL(value).hostname.toLowerCase()]; }
      catch { return []; }
    });
}

export function prepare(item) {
  const semantic = [
    ...(item.expected_visible_objects || []),...(item.colors || []),...(item.tags || []),
    ...(item.scene_characteristics || []),...(item.spatial_relationships || []),
    ...Object.entries(item.verified_counts || {}).map(([label,count]) => label+' '+count)
  ].map(value => typeof value === 'string' ? value : [value.subject,value.relationship,value.object].join(' '));
  const basic = [item.id,item.category,item.format,item.mime,item.subject,...(item.scenarios || [])];
  const phrases = [item.title,item.description,item.verified_reference_caption,item.original_source_title,...semantic]
    .map(normalize).filter(Boolean);
  const title = normalize(item.title);
  return {
    ...item,
    search:{
      title,
      id:normalize(item.id),
      titles:makeWords([title]),
      semantics:makeWords(semantic),
      words:makeWords([...phrases,...basic,item.source,item.availability,
        item.width && item.height ? item.width+'x'+item.height : '']),
      phrases,
      domains:domains(item)
    }
  };
}

/** Operators and exclusions apply to every OR alternative. Bare terms in an alternative are ANDed. */
export function parseQuery(query) {
  const groups = [[]];
  const filters = [];
  const excludes = [];
  let invalid = false;
  let sorted = false;
  let separator = false;
  for (const match of query.matchAll(/(-)?\"([^\"]*)\"|(-)?([^\s\"]+)|\"([^\"]*)$/g)) {
    const [,phraseNot,quoted,bareNot,bare,open] = match;
    if (open !== undefined) {
      const term = normalize(open);
      if (term) groups.at(-1).push({value:term,quoted:true});
      continue;
    }
    if (bare === 'OR' && !bareNot) {
      if (!groups.at(-1).length) invalid = true;
      groups.push([]);
      separator = true;
      continue;
    }
    const negated = Boolean(phraseNot || bareNot);
    if (bare && /^\w+:/.test(bare)) {
      const colon = bare.indexOf(':');
      const op = bare.slice(0,colon).toLowerCase();
      const value = bare.slice(colon+1).toLowerCase();
      if (operators.has(op)) {
        let rule = null;
        if (op === 'filetype' && /^[a-z0-9]+$/.test(value)) rule = {op,value:value==='jpg'?'jpeg':value};
        if (op === 'site' && /^(?:[a-z0-9-]+\.)+[a-z0-9-]+$/.test(value)) rule = {op,value};
        if (op === 'imagesize' && /^[1-9]\d{0,5}x[1-9]\d{0,5}$/.test(value)) rule = {op,value};
        if (op === 'type' && Object.hasOwn(categoryNames,value)) rule = {op,value:categoryNames[value]};
        if (op === 'id' && /^(img|vid|aud|doc)-[a-z0-9-]+$/.test(value)) rule = {op,value:value.toUpperCase()};
        if (op === 'tag' && normalize(value)) rule = {op,value:normalize(value)};
        if (op === 'count' && /^[a-z][a-z0-9_-]*=(0|[1-9]\d{0,4})$/.test(value)) {
          const [label,number] = value.split('=');
          rule = {op,value:normalize(label),count:Number(number)};
        }
        if (op === 'sort' && value === 'id' && !negated) {
          sorted = true;
          continue;
        }
        if (rule) filters.push({...rule,negated});
        else invalid = true;
        continue;
      }
    }
    const value = normalize(quoted ?? bare);
    if (!value) continue;
    const terms = quoted === undefined ? value.split(' ').map(word => ({value:word,quoted:false})) : [{value,quoted:true}];
    (negated ? excludes : groups.at(-1)).push(...terms);
  }
  if (separator && !groups.at(-1).length) invalid = true;
  return {groups,filters,excludes,invalid,sorted};
}

function matchesTerm(term,item) {
  if (!term.quoted) return aliases(term.value).some(word => item.search.words.has(word));
  return item.search.phrases.some(phrase => (' '+phrase+' ').includes(' '+term.value+' '));
}

function matchesRule({op,value,count},item) {
  switch (op) {
    case 'filetype': return item.format.toLowerCase() === value;
    case 'site': return item.search.domains.some(domain => domain === value || domain.endsWith('.'+value));
    case 'imagesize': return item.category === 'Images' && item.width+'x'+item.height === value;
    case 'type': return item.category === value;
    case 'id': return item.id === value;
    case 'tag': return item.tags.some(tag => normalize(tag) === value);
    case 'count': return item.category === 'Images' && item.verified_counts?.[value] === count;
    default: return false;
  }
}

function matchesChip(item,filter) {
  if (filter === 'All formats') return true;
  if (filter === 'Failure') return item.scenarios.includes('failure');
  if (specialFilters.has(filter)) return item.tags.includes(filter.toLowerCase());
  return item.format.toUpperCase() === filter;
}

function score(group,item) {
  if (!group.length) return 4;
  const phrase = group.map(term => term.value).join(' ');
  if (phrase === item.search.title || phrase === item.search.id) return 0;
  if (group.every(term => term.quoted
    ? (' '+item.search.title+' ').includes(' '+term.value+' ')
    : aliases(term.value).some(word => item.search.titles.has(word)))) return 1;
  if (group.every(term => term.quoted
    ? words(term.value).every(word => item.search.semantics.has(word))
    : aliases(term.value).some(word => item.search.semantics.has(word)))) return 2;
  return 3;
}

export function search(items,query,category='All',filter='All formats') {
  const parsed = parseQuery(query);
  if (parsed.invalid) return [];
  const hits = [];
  for (const item of items) {
    if (category !== 'All' && item.category !== category) continue;
    if (!matchesChip(item,filter)) continue;
    if (parsed.filters.some(rule => matchesRule(rule,item) === rule.negated)) continue;
    if (parsed.excludes.some(term => matchesTerm(term,item))) continue;
    const matching = parsed.groups.filter(group => group.every(term => matchesTerm(term,item)));
    if (matching.length) hits.push({item,rank:parsed.sorted ? 0 : Math.min(...matching.map(group => score(group,item)))});
  }
  hits.sort((a,b) => a.rank-b.rank || byId(a.item,b.item));
  return hits.map(hit => hit.item);
}
