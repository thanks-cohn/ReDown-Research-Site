/**
 * Compare blind observations submitted as {resources:[{id,caption,objects,
 * counts,colors,relations,image_text_similarity,perceptual_hash,sha256}]}.
 * Observations must be created using verification-input.json alone.
 */
import { readFile } from 'node:fs/promises';

const [referencesPath,observationsPath] = process.argv.slice(2);
if (!referencesPath || !observationsPath) throw new Error('Provide ground truth and blind observation JSON paths.');
const references = JSON.parse(await readFile(referencesPath,'utf8'));
const {resources} = JSON.parse(await readFile(observationsPath,'utf8'));
const observed = new Map(resources.map(row => [row.id,row]));
if (observed.size !== resources.length) throw new Error('Duplicate blind observation IDs.');
const normalize = input => String(input || '').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const relation = row => normalize([row.subject,row.relationship,row.object].join(' '));
function agreement(expected,seen) {
  const a = new Set(expected.map(normalize).filter(Boolean));
  if (!a.size) return null;
  if (!Array.isArray(seen)) return {recall:null,jaccard:null,missing:[...a]};
  const b = new Set(seen.map(normalize).filter(Boolean));
  const overlap = [...a].filter(value=>b.has(value)).length;
  return {recall:overlap/a.size,jaccard:overlap/new Set([...a,...b]).size,missing:[...a].filter(value=>!b.has(value))};
}
const lexical = (expected,seen) => agreement(normalize(expected).split(' '),normalize(seen).split(' '))?.jaccard ?? null;
function hamming(expected,seen) {
  if (!/^[a-f0-9]{16}$/i.test(expected || '') || !/^[a-f0-9]{16}$/i.test(seen || '')) return null;
  return (BigInt('0x'+expected)^BigInt('0x'+seen)).toString(2).replaceAll('0','').length;
}
const checked = references.resources.map(ref => {
  const result = observed.get(ref.id);
  if (!result) return {id:ref.id,status:'not assessed',flags:['no independent observation']};
  const flags=[];
  const scores={
    visible_objects:agreement(ref.expected_visible_objects,result.objects),
    colors:agreement(ref.colors,result.colors),
    relationships:agreement(ref.spatial_relationships.map(relation),result.relations?.map(relation)),
    caption_lexical_similarity:result.caption ? lexical(ref.verified_reference_caption,result.caption) : null,
    supplied_image_text_similarity:Number.isFinite(result.image_text_similarity)?result.image_text_similarity:null,
    perceptual_hamming:hamming(ref.perceptual_hash,result.perceptual_hash),
    sha256_match:result.sha256 ? ref.sha256===result.sha256 : null
  };
  for (const key of ['visible_objects','colors','relationships']) {
    if (scores[key]?.missing.length) flags.push(key+': '+scores[key].missing.join(', '));
  }
  for (const [label,count] of Object.entries(ref.verified_counts)) {
    const actual=result.counts?.[label];
    if (count!==actual) flags.push(label+': expected '+count+', observed '+(actual ?? 'unknown'));
  }
  if (scores.sha256_match===false) flags.push('byte digest differs');
  if (scores.perceptual_hamming!==null && scores.perceptual_hamming>10) flags.push('perceptual hash differs');
  if (!result.caption) flags.push('independent caption missing');
  for (const note of result.uncertainties || []) flags.push(String(note));
  return {id:ref.id,status:flags.length?'review':'observations agree on checked fields',scores,flags};
});
console.log(JSON.stringify({version:references.version,checked,unrecognized_ids:[...observed.keys()].filter(id=>!checked.some(row=>row.id===id))},null,2));
