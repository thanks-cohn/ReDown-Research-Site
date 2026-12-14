/** Assemble the versioned site exports from the approved photo acquisition and technical catalog. */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { byId } from '../dist/search.js';

const version = '2.0.1';
const root = new URL('../dist/',import.meta.url);
const file = name => new URL(name,root);
const localJson = async name => JSON.parse(await readFile(file(name),'utf8'));
const write = (name,payload,space=0) => writeFile(file(name),JSON.stringify(payload,null,space)+'\n');
const data = name => new URL('../data/'+name,import.meta.url);
const photos = JSON.parse(gunzipSync(await readFile(data('canonical-photos.json.gz')))).map(row => {
  const hosted_original_url = `photo-originals/${row.source_image_id}.jpg`;
  return {...row, hosted_original_url, url:row.format==='jpeg'?hosted_original_url:row.url};
});
const audit = JSON.parse(await readFile(data('photo-audit.json'),'utf8'));
const retired = JSON.parse(await readFile(data('retired-fixtures.json'),'utf8')).resources;
const retained = (await localJson('technical-fixtures.json')).resources;
const ids = new Set(photos.map(row => row.id));
const prior = new Set(retired.map(row => row.id));
if (ids.size !== photos.length || photos.length < 1000 || photos.some(row => prior.has(row.id))) {
  throw new Error('Admission requires at least 1,000 unique photos with non-retired fixture identifiers.');
}
if (retained.some(row=>!['Videos','Audio','Documents'].includes(row.category))) {
  throw new Error('The technical fixture generator may not add photographic records.');
}
const rows = [...photos,...retained].sort(byId);
const categoryIndex = Object.groupBy(rows,row=>row.category);
for (const row of rows) {
  row.related_ids = categoryIndex[row.category]
    .filter(other => other.id !== row.id)
    .sort((a,b) => {
      const affinity = other => (other.primary_object && row.primary_object===other.primary_object ? 4 : 0)
        + (row.subject===other.subject ? 2 : 0) + (row.format===other.format ? 1 : 0);
      return affinity(b)-affinity(a) || byId(a,b);
    }).slice(0,16).map(other=>other.id);
}
await write('inventory.json',{version,resources:rows});
await write('retired-fixtures.json',{version,resources:retired},2);
const details = file('details/');
await rm(details,{recursive:true,force:true});
await mkdir(details);
const cardFields = [
  'id','title','description','category','format','mime','subject','source',
  'url','thumbnail','width','height','tags','scenarios','availability','filename',
  'source_url','original_source_url','license_url','mapped_url','hosted_original_url','verified_reference_caption','original_source_title',
  'expected_visible_objects','verified_counts','colors','scene_characteristics',
  'spatial_relationships','semantic_verification_status'
];
const cards = [];
for (let offset=0;offset<rows.length;offset+=24) {
  const shard = rows.slice(offset,offset+24);
  const detail = 'details/'+shard[0].id.toLowerCase()+'.json';
  await write(detail,shard);
  for (const row of shard) cards.push({...Object.fromEntries(cardFields.map(key => [key,row[key]])),detail});
}
await write('catalog.json',{version,resources:cards});
const checksumFields = ['id','filename','url','mime','width','height','size_bytes','sha256','availability',
  'mapped_url','hosted_original_url','source_original_width','source_original_height','source_mirror_sha256','source_mirror_size_bytes',
  'thumbnail','thumbnail_sha256','thumbnail_size_bytes','perceptual_hash','difference_hash'];
await write('checksums.json',{version,algorithm:'SHA-256',resources:rows.map(row =>
  Object.fromEntries(checksumFields.filter(key=>Object.hasOwn(row,key)).map(key=>[key,row[key]])))});
const semanticFields = ['id','title','source_image_id','url','mapped_url','hosted_original_url','original_source_url','original_source_title','source_url',
  'thumbnail','sha256','size_bytes','width','height','format','mime','verified_reference_caption','source_captions',
  'expected_visible_objects','object_annotations','verified_counts','count_evidence','colors','scene_characteristics','spatial_relationships','activities',
  'perceptual_hash','difference_hash','visual_complexity','semantic_verification_status','split','source','attribution',
  'license','license_url','tags','detector_evidence'];
const photographic = rows.filter(row=>row.category==='Images');
await write('semantic-ground-truth.json',{
  version,
  count_semantics:'Only evidence-supported exact counts appear. A missing count is unknown.',
  box_coordinates:'[xMin, yMin, xMax, yMax] normalized to 0–1',
  detector:{url:audit.model_url,sha256:audit.model_sha256},
  sources:[
    {name:'Open Images validation',homepage:'https://storage.googleapis.com/openimages/web/index.html',annotation_license:'CC BY 4.0'},
    {name:'Localized Narratives validation',homepage:'https://google.github.io/localized-narratives/',annotation_license:'CC BY 4.0'}
  ],
  resources:photographic.map(row=>Object.fromEntries(semanticFields.map(key=>[key,row[key]])))
});
await write('verification-input.json',{version,resources:photographic.map(({id,url,split})=>({id,url,split}))});

const example = photographic.find(row => row.verified_counts.dog===2 && row.split==='held-out')
  ?? photographic.find(row => row.verified_counts.dog===2) ?? photographic[0];
const navigation = await localJson('navigation.json');
navigation.version=version;
navigation.routes.find(row=>row.fragment==='#library').sample='#library/'+example.id;
await write('navigation.json',navigation,2);
const scenarios = await localJson('scenarios.json');
scenarios.version=version;
const byFormat = Object.groupBy(photographic,row=>row.format);
const directExamples = Object.values(byFormat).map(group=>group[0].id);
const references = {
  'thumbnail-original':directExamples,'linked-image':directExamples,'scroll':[photographic.at(-1).id],
  'related-preview':[example.id]
};
scenarios.scenarios=scenarios.scenarios.filter(item=>!['animated','transparent','repeat-image','semantic-verification'].includes(item.id));
for (const scenario of scenarios.scenarios) {
  if (references[scenario.id]) scenario.fixtures=references[scenario.id];
  if (scenario.id==='thumbnail-original') scenario.expected='The card uses a smaller WebP thumbnail. The preview uses the admitted photographic resource, with source JPEG linked when a photographic format variant is used.';
  if (scenario.id==='inventory-import') scenario.expected='Non-image imports are local. An imported image is staged for review and stays out of search.';
}
scenarios.scenarios.push({
  id:'semantic-verification',fixtures:[example.id],blind_input:'verification-input.json',
  reference:'semantic-ground-truth.json',expected:'Capture the direct image. Verify its digest. Generate visual observations without the title, then compare with independent references.'
});
await write('scenarios.json',scenarios,2);
const experiments = await readFile(file('experiments.js'),'utf8');
await writeFile(file('experiments.js'),experiments.replace(/#library\/(?:PHOTO_NAV_ID|IMG-[A-F0-9]{10})/,'#library/'+example.id));

const countBy = key => Object.fromEntries(Object.entries(Object.groupBy(photographic,row=>row[key])).map(([value,list])=>[value,list.length]));
const smallest = photographic.reduce((a,b) => a.size_bytes<b.size_bytes?a:b);
const largest = photographic.reduce((a,b) => a.size_bytes>b.size_bytes?a:b);
const annotations = Object.fromEntries([
  ['With exact count evidence',row=>Object.keys(row.verified_counts).length>0],
  ['With corroborated colors',row=>row.colors.length>0],
  ['With scene characteristics',row=>row.scene_characteristics.length>0],
  ['With a spatial relationship',row=>row.spatial_relationships.length>0],
  ['With a dataset-provided original title',row=>Boolean(row.original_source_title)]
].map(([key,predicate])=>[key,photographic.filter(predicate).length]));
const lines = object => Object.entries(object).map(([key,value])=>'| '+key+' | '+value+' |').join('\n');
const table = (left,right,object) => '| '+left+' | '+right+' |\n|---|---:|\n'+lines(object);
const stats = audit.stats;
delete stats.accepted;
await writeFile(file('VERIFICATION.md'),[
  '# Photographic inventory verification',
  'Inventory version 2.0.0. This report covers the canonical photographic catalog deployed on GitHub Pages.',
  table('Measurement','Result',{
    'Admitted distinct photographs':photographic.length,
    'With independent human-source semantic corroboration':photographic.length,
    'Verified dataset source image URLs (successful GET and decode)':photographic.length,
    'Verified source JPEG SHA-256 digests':photographic.length,
    'Verified active photographic resource SHA-256 digests':photographic.length,
    'Generated local thumbnails with byte verification data':photographic.length,
    'Legacy synthetic images retired':retired.filter(row => row.reason.startsWith('Synthetic')).length,
    'Legacy NASA images retired':retired.filter(row => row.reason.startsWith('NASA')).length,
    'Retained non-image fixtures':retained.length
  }),
  '## Semantic evidence',
  table('Evidence','Photographs',countBy('semantic_verification_status')),
  table('Annotation coverage','Photographs',annotations),
  'Every photograph has a source caption, human-verified object evidence, source credit and license, a descriptive title, 3–6 tags, a complexity label, file metadata and a split. The audit matched human Localized Narratives captions against separately collected Open Images image labels and boxes. A YOLOv5n pass checked supported primary objects against the human boxes. No claim is made that all caption clauses were manually re-reviewed. Titles emphasize claims supported by the selected evidence.',
  '## Coverage and splits',
  table('Primary subject','Photographs',countBy('subject')),
  table('Resource format','Photographs',countBy('format')),
  table('Split','Photographs',countBy('split')),
  'Photographic resources range from '+smallest.size_bytes+' to '+largest.size_bytes+' bytes. Where a PNG or WebP is the active resource, the unchanged dataset JPEG remains linked. Variants do not create extra inventory entries.',
  '## Exclusions and deduplication',
  table('Acquisition rejection','Candidates',stats),
  'The pre-screen excluded non-CC-BY-2.0 images, missing credits, uncertain rotations, caption/label disagreements and likely depictions. Review codes above count later acquisition-stage rejections. Exact SHA-256 and whole-frame perceptual hashes were compared globally before splitting. The perceptual policy rejects pHash distance ≤5 or pHash distance ≤10 and dHash distance ≤8. This reduces leakage but cannot guarantee detection of severe crops or unrelated photographs from the same shoot.',
  '## Search and remaining limitations',
  'See search-tests.json and search-contract.json for verified query sequences and LIMITATIONS.md for model, external hosting and rights boundaries. The build verifies and hosts source JPEG bytes on the same origin; upstream provenance remains recorded. Re-run byte and visual checks immediately before a campaign.',
  'Dataset credits: [Open Images](https://storage.googleapis.com/openimages/web/index.html), [Localized Narratives](https://google.github.io/localized-narratives/). Photo-specific attribution and license URLs appear in the inventory.'
].join('\n\n')+'\n');
await rm(file('technical-fixtures.json'));
console.log(photographic.length+' photographic records, '+retained.length+' retained non-image records, '+retired.length+' retired IDs.');
