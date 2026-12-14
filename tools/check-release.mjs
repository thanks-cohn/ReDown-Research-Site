/** Prevent stale photographic material from reaching a published Pages build. */
import assert from 'node:assert/strict';
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';

const root = new URL('../dist/',import.meta.url);
const at = path => new URL(path,root);
const readJson = async path => JSON.parse(await readFile(at(path),'utf8'));
const hash = data => createHash('sha256').update(data).digest('hex');
const canonical = await readFile(new URL('../data/canonical-photos.json.gz',import.meta.url));
const expected = JSON.parse(gunzipSync(canonical));
const byId = new Map(expected.map(row=>[row.id,row]));
const inventory = await readJson('inventory.json');
const photos = inventory.resources.filter(row=>row.category==='Images');
assert(photos.length >= 1000);
assert.equal(photos.length,byId.size);
assert.equal(new Set(photos.map(row=>row.source_mirror_sha256)).size,photos.length);
for(const row of photos) {
  const pinned = byId.get(row.id);
  assert(pinned);
  for(const key of ['title','thumbnail','sha256','license','verified_reference_caption','source_image_id']) assert.equal(row[key],pinned[key],row.id+' '+key);
  assert.match(row.mapped_url,/^https:\/\/open-images-dataset\.s3\.amazonaws\.com\/validation\/[a-f0-9]{16}\.jpg$/);
  assert.equal(hash(await readFile(at(row.thumbnail))),row.thumbnail_sha256,row.id+' thumbnail');
  const original=`photo-originals/${row.source_image_id}.jpg`;
  assert.equal(row.hosted_original_url,original);
  assert.equal(row.url,row.format==='jpeg'?original:pinned.url);
  const bytes=await readFile(at(original));
  assert.equal(bytes.length,row.source_mirror_size_bytes);
  assert.equal(hash(bytes),row.source_mirror_sha256,row.id+' original');
  assert.equal(hash(await readFile(at(row.url))),row.sha256,row.id+' display');
}
for(const folder of ['fixtures','thumbs']) {
  assert((await readdir(at(folder))).every(name=>!/^(img|nasa)-/i.test(name)),folder+' contains retired photo bytes');
}
const activeIds = photos.map(row=>row.id).sort();
for(const path of ['catalog.json','semantic-ground-truth.json','verification-input.json','checksums.json']) {
  const {resources} = await readJson(path);
  const ids = resources.filter(row=>row.id.startsWith('IMG-')).map(row=>row.id).sort();
  assert.deepEqual(ids,activeIds,path+' coverage');
}
const outputs=['inventory.json','catalog.json','semantic-ground-truth.json','search-contract.json','search-tests.json','navigation.json',
  'scenarios.json','verification-input.json','checksums.json','retired-fixtures.json','VERIFICATION.md','machine-vision-checksums.json'];
const artifacts=await Promise.all(outputs.map(async path=>{
  const bytes=await readFile(at(path));
  return {path,size_bytes:bytes.length,sha256:hash(bytes)};
}));
await writeFile(at('release-checksums.json'),JSON.stringify({
  algorithm:'SHA-256',
  inventory_version:inventory.version,
  canonical_photo_manifest_sha256:hash(canonical),
  photographs:photos.length,
  technical_resources:inventory.resources.length-photos.length,
  artifacts
},null,2)+'\n');
console.log('Verified '+photos.length+' canonical photos and every published thumbnail, photo variant and catalog index.');
