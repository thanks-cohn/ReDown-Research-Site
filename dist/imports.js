import { categories } from './search.js?v=photo-v2';

const $ = id => document.getElementById(id);
const mimeTypes = {
  jpeg:'image/jpeg', png:'image/png', webp:'image/webp', gif:'image/gif', svg:'image/svg+xml', avif:'image/avif',
  mp4:'video/mp4', webm:'video/webm', ogv:'video/ogg', mp3:'audio/mpeg', ogg:'audio/ogg', wav:'audio/wav',
  pdf:'application/pdf', txt:'text/plain', csv:'text/csv', json:'application/json', zip:'application/zip'
};
const prefixes = { Images:'IMG', Videos:'VID', Audio:'AUD', Documents:'DOC' };
function httpUrl(value) {
  const url = new URL(value,location.href);
  if (!['http:','https:'].includes(url.protocol) || url.username || url.password) throw new Error('Use an HTTP or HTTPS URL without credentials.');
  return url.href;
}
function openDatabase() {
  return new Promise((resolve,reject) => {
    const request = indexedDB.open('redown-lab',1);
    request.onupgradeneeded = () => request.result.createObjectStore('additions',{keyPath:'id'});
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
function readAdditions(db) {
  return new Promise((resolve,reject) => {
    const request = db.transaction('additions').objectStore('additions').getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
function writeAdditions(db, rows) {
  return new Promise((resolve,reject) => {
    const transaction = db.transaction('additions','readwrite');
    transaction.oncomplete = resolve;
    transaction.onabort = () => reject(transaction.error || new Error('Import transaction was cancelled.'));
    const records = transaction.objectStore('additions');
    for (const row of rows) records.add(row);
  });
}
export function parseCsv(text) {
  const lines = [];
  let columns = [];
  let value = '';
  let quoted = false;
  for (let i=0;i<text.length;i++) {
    const char = text[i];
    const next = text[i+1];
    if (char === '"') {
      if (quoted && next === '"') {
        value += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (char === ',' || char === '\r' || char === '\n')) {
      columns.push(value);
      value = '';
      if (char !== ',') {
        if (char === '\r' && next === '\n') i++;
        if (columns.some(Boolean)) lines.push(columns);
        columns = [];
      }
    } else value += char;
  }
  if (quoted) throw new Error('CSV has an unclosed quoted field.');
  if (columns.length || value) lines.push([...columns,value]);
  const names = lines.shift()?.map(name => name.trim());
  if (!names?.includes('url')) throw new Error('CSV needs a url column.');
  return lines.map((line,index) => {
    if (line.length !== names.length) throw new Error('CSV record '+(index+2)+' has the wrong number of fields.');
    return Object.fromEntries(names.map((name,index) => [name,line[index]]));
  });
}
const extractList = value => Array.isArray(value) ? value.map(String) : String(value || '').split('|').map(part => part.trim()).filter(Boolean);
function numeric(raw, field) {
  if (raw === '' || raw == null) return null;
  const number = Number(raw);
  if (!Number.isSafeInteger(number) || number < (field === 'size_bytes' ? 0 : 1)) throw new Error('Invalid '+field+'.');
  return number;
}
function normalizeRow(raw, taken, nextId) {
  if (!raw || typeof raw !== 'object' || !String(raw.url ?? '').trim()) throw new Error('Resource URL is required.');
  const url = httpUrl(String(raw.url).trim());
  const filename = raw.filename || new URL(url).pathname.split('/').at(-1) || 'resource';
  const format = String(raw.format || filename.split('.').at(-1) || 'file').toLowerCase().replace(/^jpg$/,'jpeg').replace(/[^a-z0-9]/g,'').slice(0,12) || 'file';
  const mime = String(raw.mime || mimeTypes[format] || 'application/octet-stream');
  const category = raw.category || ({image:'Images',video:'Videos',audio:'Audio'}[mime.split('/')[0]]) || 'Documents';
  if (!categories.slice(1).includes(category)) throw new Error('Unknown category '+category+'.');
  if (mime.startsWith('image/') && category !== 'Images') throw new Error('Image files must be submitted as Images for verification.');
  const id = String(raw.id || nextId(category)).trim().toUpperCase();
  if (!new RegExp('^'+prefixes[category]+'-[0-9]{3,}$').test(id)) throw new Error('Invalid fixture identifier '+id+'.');
  if (taken.has(id)) throw new Error('Fixture identifier already exists: '+id+'.');
  const sha = raw.sha256 ? String(raw.sha256).toLowerCase() : null;
  if (sha && !/^[a-f0-9]{64}$/.test(sha)) throw new Error('Invalid SHA-256 value.');
  taken.add(id);
  return {
    id, url, filename:String(filename), format, mime, category, title:String(raw.title || filename),
    subject:String(raw.subject || 'Imported'), source:String(raw.source || new URL(url).hostname),
    description:String(raw.description || 'Browser-imported resource.'), license:String(raw.license || 'Not supplied'),
    thumbnail: raw.thumbnail ? httpUrl(String(raw.thumbnail)) : null,
    width:numeric(raw.width,'width'), height:numeric(raw.height,'height'), size_bytes:numeric(raw.size_bytes,'size_bytes'),
    sha256:sha, availability:'unverified import', tags:extractList(raw.tags),
    scenarios:extractList(raw.scenarios), related_ids:extractList(raw.related_ids)
  };
}
export async function initImporter(seed, onChange) {
  let db;
  let additions = [];
  let failure = '';
  try {
    db = await openDatabase();
    additions = await readAdditions(db);
  } catch {
    failure = 'Browser storage is unavailable. Imports are disabled.';
    db = null;
  }
  const dialog = $('import-dialog');
  const status = $('import-status');
  const bulk = $('bulk-import');
  const form = $('import-form');
  const submit = form.querySelector('[type="submit"]');
  const exports = $('export-additions');
  let busy = false;
  $('open-import').addEventListener('click',() => {
    status.textContent = failure;
    dialog.showModal();
  });
  $('close-import').addEventListener('click',() => dialog.close());
  for (const control of [submit,bulk,exports]) control.disabled = !db;
  async function importRows(produce) {
    if (!db || busy) return;
    busy = true;
    submit.disabled = bulk.disabled = true;
    status.textContent = 'Checking records…';
    try {
      const rows = await produce();
      if (!Array.isArray(rows) || !rows.length) throw new Error('No resource rows found.');
      if (rows.length > 20000) throw new Error('Import up to 20,000 records per file.');
      const seen = new Set([...seed,...additions].map(row => row.id));
      const reserved = new Set(rows.filter(row => row?.id).map(row => String(row.id).trim().toUpperCase()));
      const counters = {};
      const nextId = category => {
        const prefix = prefixes[category];
        let serial = counters[prefix] ?? 100000;
        let id;
        do id = prefix+'-'+serial++;
        while (seen.has(id) || reserved.has(id));
        counters[prefix] = serial;
        return id;
      };
      const formatted = rows.map((row,i) => {
        try { return normalizeRow(row,seen,nextId); }
        catch (error) { throw new Error('Record '+(i+1)+': '+error.message); }
      });
      await writeAdditions(db,formatted);
      additions = [...additions,...formatted];
      onChange([...seed,...additions]);
      const photoCount = formatted.filter(row => row.category === 'Images').length;
      status.textContent = 'Saved '+formatted.length+' resource(s).'+(photoCount ? ' '+photoCount+' photo submission(s) await verification.' : '');
      form.reset();
    } catch(error) {
      status.textContent = error.message;
    } finally {
      submit.disabled = bulk.disabled = false;
      busy = false;
    }
  }
  form.addEventListener('submit',event => {
    event.preventDefault();
    void importRows(() => [{
      url:$('single-url').value, title:$('single-title').value, category:$('single-category').value, thumbnail:$('single-thumb').value
    }]);
  });
  bulk.addEventListener('click',() => importRows(async () => {
    const file = $('bulk-file').files[0];
    if (!file) throw new Error('Choose a JSON or CSV file.');
    if (file.size > 24*1024*1024) throw new Error('Choose a file under 24 MB.');
    const text = (await file.text()).replace(/^\uFEFF/,'');
    if (file.name.toLowerCase().endsWith('.csv')) return parseCsv(text);
    const json = JSON.parse(text);
    return Array.isArray(json) ? json : json.resources;
  }));
  exports.addEventListener('click',() => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({version:'2.0.0',resources:additions},null,2)],{type:'application/json'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'redown-browser-additions.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  });
  return {additions};
}
