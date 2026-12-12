import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { byId, prepare, search } from '../dist/search.js';

const dist = new URL('../dist/',import.meta.url);
const inventory = JSON.parse(await readFile(new URL('inventory.json',dist),'utf8'));
const sourceArchive = new URL('./nasa-images.json',import.meta.url);
let extra = [];
try { extra = JSON.parse(await readFile(sourceArchive,'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const byFixtureId = new Map([...inventory.resources,...extra].map(row => [row.id,row]));
const rows = [...byFixtureId.values()].sort(byId);
const version = inventory.version;
const write = (name,value,pretty = true) => writeFile(new URL(name,dist),JSON.stringify(value,null,pretty ? 2 : 0)+'\n');
const details = new URL('details/',dist);
await rm(details,{force:true,recursive:true});
await mkdir(details,{recursive:true});
const fields = ['featured','source_url','id','title','description','category','format','mime','subject','source','url','thumbnail','width','height','tags','scenarios','availability','filename'];
const catalog = [];
for (let start=0;start<rows.length;start+=32) {
  const shard = rows.slice(start,start+32);
  const detail = 'details/'+shard[0].id.toLowerCase()+'.json';
  await write(detail,shard,false);
  for (const row of shard) catalog.push({...Object.fromEntries(fields.map(field => [field,row[field]])),detail});
}
await write('inventory.json',{version,resources:rows});
await write('catalog.json',{version,resources:catalog},false);
await write('checksums.json',{version,algorithm:'SHA-256',resources:rows.map(row => Object.fromEntries(
  ['id','filename','url','mime','width','height','size_bytes','sha256','availability'].map(key => [key,row[key] ?? null])
))});
const indexed = rows.map(prepare);
const queries = [
  ['IMG-001','All','All formats'],['NASA','Images','All formats'],['IMG-505','Images','All formats'],['Alpine Lake','Images','JPEG'],
  ['portrait','Images','Portrait'],['animated','Images','GIF'],['transparent','Images','Transparent'],
  ['WAV','Audio','All formats'],['manifest','Documents','JSON'],['DOC-012','Documents','Failure'],
  ['Landscape','Videos','MP4'],['high resolution','Images','All formats'],['no such redown fixture','All','All formats']
];
await write('search-tests.json',{version,tie_break:'fixture identifier in ascending code-point order',cases:queries.map(([query,category,filter]) => ({
  query,category,filter,expected_ids:search(indexed,query,category,filter).map(row => row.id)
}))});
