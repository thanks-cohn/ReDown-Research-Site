import assert from 'node:assert/strict';
import { readFile,writeFile } from 'node:fs/promises';
import { prepare,search,parseQuery } from '../dist/search.js';

const root = new URL('../dist/',import.meta.url);
const {version,resources} = JSON.parse(await readFile(new URL('catalog.json',root),'utf8'));
const prepared = resources.map(prepare);
const photos = resources.filter(row => row.category === 'Images');
const sortedIDs = candidates => candidates.map(row=>row.id).sort();
const count = (row,key,n) => Object.hasOwn(row.verified_counts || {},key) && row.verified_counts[key] === n;
const normalize = input => String(input ?? '').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const operandLinks = item => [item.source_url,item.original_source_url,item.url,item.mapped_url,item.thumbnail].filter(link=>/^https?:/.test(link || ''));
const hasSite = (item,domain) => operandLinks(item).some(link => {
  const name = new URL(link).hostname;
  return name === domain || name.endsWith('.'+domain);
});
const textFields = item => [
  item.title,item.description,item.verified_reference_caption,item.original_source_title,...(item.tags || []),
  ...(item.expected_visible_objects || []),...(item.colors || []),...(item.scene_characteristics || []),
  ...(item.spatial_relationships || []).map(r=>r.subject+' '+r.relationship+' '+r.object),
  ...Object.entries(item.verified_counts || {}).map(([word,n])=>word+' '+n),
  ...(item.scenarios || []),item.id,item.subject,item.category,item.mime,item.format,item.source,item.availability
];
const tokens = values => new Set(values.flatMap(value=>normalize(value).split(' ')));
const hasWord = (values,word) => {
  const set=tokens(values);
  return set.has(word) || set.has(word+'s');
};
const hasPhrase = (values,phrase) => values.some(value=>(' '+normalize(value)+' ').includes(' '+phrase+' '));
const searchAnimal = ['dog','cat'];
function rankAnimals(row) {
  const semantics=[...(row.tags || []),...(row.expected_visible_objects || []),...(row.colors || []),...(row.scene_characteristics || [])];
  if (searchAnimal.some(word=>row.title.toLowerCase()===word || row.title.toLowerCase()===word+'s')) return 0;
  if (searchAnimal.some(word=>hasWord([row.title],word))) return 1;
  if (searchAnimal.some(word=>hasWord(semantics,word))) return 2;
  return 3;
}
const cases=[];
function register(query, expected_ids, category='All',filter='All formats') {
  const actual=search(prepared,query,category,filter).map(row=>row.id);
  assert.deepEqual(actual,expected_ids,query);
  const reverse=search([...prepared].reverse(),query,category,filter).map(row=>row.id);
  assert.deepEqual(reverse,expected_ids,'Input-order independence for '+query);
  cases.push({query,category,filter,expected_ids});
}
const sample=photos[0];
const titleExample=photos.find(row=>row.verified_counts?.dog===2) ?? photos[0];
const phrase='two dogs';
register('type:image sort:id',sortedIDs(photos));
register('type:video sort:id',sortedIDs(resources.filter(row=>row.category==='Videos')));
register('type:audio sort:id',sortedIDs(resources.filter(row=>row.category==='Audio')));
register('type:document sort:id',sortedIDs(resources.filter(row=>row.category==='Documents')));
register('id:'+sample.id,[sample.id]);
register(sample.id,[sample.id]);
register('id:IMG-001',[]);
register('filetype:jpeg sort:id',sortedIDs(photos.filter(row=>row.format==='jpeg')));
register('type:image filetype:jpg sort:id',sortedIDs(photos.filter(row=>row.format==='jpeg')));
register('type:image filetype:png sort:id',sortedIDs(photos.filter(row=>row.format==='png')));
register('type:image filetype:webp sort:id',sortedIDs(photos.filter(row=>row.format==='webp')));
register('site:flickr.com sort:id',sortedIDs(resources.filter(row=>hasSite(row,'flickr.com'))));
register('site:commons.wikimedia.org',[]);
register('site:amazonaws.com sort:id',sortedIDs(resources.filter(row=>hasSite(row,'amazonaws.com'))));
register('imagesize:'+sample.width+'x'+sample.height,sortedIDs(photos.filter(row=>row.width===sample.width && row.height===sample.height)));
register('type:image count:dog=2',sortedIDs(photos.filter(row=>count(row,'dog',2))));
register('type:image count:dog=1 count:person=2',sortedIDs(photos.filter(row=>count(row,'dog',1)&&count(row,'person',2))));
register('type:image count:apple=3',sortedIDs(photos.filter(row=>count(row,'apple',3))));
register('type:image count:cat=2 sort:id',sortedIDs(photos.filter(row=>count(row,'cat',2))));
register('type:image tag:animals sort:id',sortedIDs(photos.filter(row=>row.tags.includes('animals'))));
register('dogs sort:id',sortedIDs(resources.filter(row=>hasWord(textFields(row),'dog'))));
register('dogs -cats sort:id',sortedIDs(resources.filter(row=>hasWord(textFields(row),'dog')&&!hasWord(textFields(row),'cat'))));
register('dogs OR cats',resources.filter(row=>searchAnimal.some(word=>hasWord(textFields(row),word))).sort((a,b)=>rankAnimals(a)-rankAnimals(b)||(a.id>b.id?1:-1)).map(row=>row.id));
register('dogs OR cats filetype:jpeg sort:id',sortedIDs(photos.filter(row=>row.format==='jpeg'&&searchAnimal.some(word=>hasWord(textFields(row),word)))));
register('"'+phrase+'" sort:id',sortedIDs(resources.filter(row=>hasPhrase(textFields(row),phrase))));
register('type:image "red bicycle" filetype:jpeg sort:id',sortedIDs(photos.filter(row=>row.format==='jpeg'&&hasPhrase(textFields(row),'red bicycle'))));
register('type:image count:dog=0',[]);
register('type:image count:dog=-1',[]);
register('type:imagery',[]);
register('type: image',[]);
register('dogs OR',[]);
register('OR cats',[]);
register('type:video',[],'Images');
register('type:image sort:id',sortedIDs(photos.filter(row=>row.tags.includes('portrait'))),'Images','Portrait');
register('filetype:png',[],'Images','JPEG');
register('"'+titleExample.title.toLowerCase()+'" id:'+titleExample.id,[titleExample.id]);
assert.equal(parseQuery('dog or cat').groups.length,1);
assert.equal(parseQuery('dog OR cat').groups.length,2);

const established_google_conventions = {
 ordinary_words:'Whole normalized tokens, with common singular/plural aliases.',
 quotes:'Exact normalized phrase inside one searchable field. Case, punctuation and accents normalize before matching.',
 minus:'A leading minus excludes matching words, quoted phrases or recognized filters.',
 OR:'Uppercase OR separates alternatives. Words within each alternative use AND.',
 filetype:'Exact case-insensitive file extension. jpg aliases jpeg.',
 site:'Exact hostname or its subdomains. Checks original-media, dataset and attribution URLs when absolute.',
 imagesize:'Exact width x height in pixels. Applies only to images.'
};
const laboratory_extensions = {
 type:'image, video, audio, document, matched to the resource category.',
 id:'Exact fixture ID, case-insensitive. Retired IDs have no active match.',
 tag:'Exact normalized semantic tag. Use hyphens or underscores for multiword tags.',
 count:'Object label equals a verified integer. Missing counts are unknown and never treated as zero.',
 sort:'sort:id forces ascending fixture ID order.'
};
const parsing = [
  'Operators have no space after the colon. Trailing or leading OR and invalid recognized filters return no results.',
  'Filters and exclusions apply across all OR alternatives. Category tabs and chips further narrow the results.',
  'An unfinished opening quote searches the phrase typed so far. Unsupported operator names are searched as ordinary words.',
  'Multiple count clauses are ANDed. Identical queries against the same version have the same ordered IDs.',
  'Operator-only results are sorted by fixture ID. Counts use structured evidence rather than titles.',
  'Quoted phrases are matched within a single field and never across field boundaries.'
];
const ranking = ['Exact title or ID','All terms in title','All terms in semantic fields','Matches across indexed fields','Fixture ID breaks ties'];
await writeFile(new URL('search-contract.json',root),JSON.stringify({version,established_google_conventions,laboratory_extensions,parsing,ranking,cases},null,2)+'\n');
await writeFile(new URL('search-tests.json',root),JSON.stringify({version,assertions:'Each query also passes with reversed inventory order.',cases},null,2)+'\n');
console.log(cases.length+' exact search vectors passed, including reverse-order checks.');
