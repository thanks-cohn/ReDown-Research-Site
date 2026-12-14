import { byId, categories, prepare, search } from './search.js?v=photo-v2';
import { experimentPage } from './experiments.js?v=photo-v2';
import { initImporter } from './imports.js?v=photo-v2';
import { loading } from './loading.js?v=photo-v2';
import { addPhotoOutline, adjacentPhotograph, canUsePhotoArrow, initMachineVision } from './machine-vision.mjs?v=photo-v2';

const $ = id => document.getElementById(id);
const results = $('results');
const grid = $('grid');
const preview = $('preview');
const query = $('query');
const suggestions = $('suggestions');
const filters = {
  All: ['All formats','JPEG','PNG','WEBP','Portrait','Failure'],
  Images: ['All formats','JPEG','PNG','WEBP','Portrait'],
  Videos: ['All formats','MP4','Portrait'],
  Audio: ['All formats','WAV'],
  Documents: ['All formats','PDF','TXT','CSV','JSON','ZIP','Failure']
};
let category = 'Images';
let filter = 'All formats';
let index = new Map();
let fallbackIndex = [];
let workerFailed = false;
let ready = false;
let hits = [];
let photoHits = [];
let shown = 0;
let searchTimer;
let searchKey = 0;
let currentId = null;
let currentRequest;
let returnCard;
let sectionCleanup;
let measureFrame;
let lastRange;
let extendOnScroll = false;
const detailCache = new Map();
const nodeCache = new Map();
const missingThumbs = new Set();
const worker = window.Worker ? new Worker('search-worker.js?v=photo-v2',{type:'module'}) : null;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}
function button(label, className, action) {
  const node = element('button',className,label);
  node.type = 'button';
  node.addEventListener('click',action);
  return node;
}
function resourceLink(row, label = 'Open direct resource') {
  const link = element('a','outline',label);
  link.href = row.url;
  link.target = '_blank';
  link.rel = 'noopener';
  return link;
}
async function data(url, signal) {
  const response = await fetch(url,{ signal });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response;
}
function showChips() {
  $('chips').replaceChildren(...filters[category].map(label => {
    const chip = button(label,'',() => {
      filter = label;
      showChips();
      scheduleSearch(true);
    });
    chip.setAttribute('aria-pressed',String(label === filter));
    return chip;
  }));
  for (const tab of $('categories').querySelectorAll('button')) {
    tab.setAttribute('aria-pressed',String(tab.dataset.category === category));
  }
}
function hideSuggestions() {
  suggestions.hidden = true;
  query.setAttribute('aria-expanded','false');
}
function showSuggestions() {
  if (document.activeElement !== query || !query.value.trim() || !hits.length) return hideSuggestions();
  suggestions.replaceChildren(...hits.slice(0,5).map(row => button(row.title + ' · ' + row.id,'',() => {
    query.value = row.id;
    hideSuggestions();
    scheduleSearch(true);
    openPreview(row);
  })));
  suggestions.hidden = false;
  query.setAttribute('aria-expanded','true');
}
function columnsForViewport(rows) {
  const widths = rows.slice(0,loading.maxInitial).filter(row => row.width && row.height);
  const averageRatio = widths.length ? widths.reduce((total,row) => total + Math.min(2,row.width / row.height),0) / widths.length : 1.25;
  const compact = innerWidth <= 660;
  const base = compact ? loading.compactCardMinWidth : loading.standardCardMinWidth;
  const tilt = compact ? 10 : 18;
  const minimum = base + Math.round((averageRatio - 1.25) * tilt);
  return Math.max(1,Math.min(loading.maxColumns,Math.floor((grid.clientWidth + 12) / minimum)));
}
function initialCount() {
  const rowHeight = parseFloat(getComputedStyle(grid).getPropertyValue('--row'));
  const room = results.clientHeight - results.querySelector('.result-head').offsetHeight;
  const rows = Math.max(1,Math.ceil(room / rowHeight)) + loading.initialBufferRows;
  return Math.min(hits.length,Math.max(loading.minInitial,Math.min(loading.maxInitial,rows * columnsForViewport(hits))));
}
function commitSearch(key, ids) {
  if (key !== searchKey) return;
  hits = ids.map(id => index.get(id)).filter(Boolean);
  photoHits = hits.filter(row => row.category === 'Images');
  updateWindowTitle();
  shown = initialCount();
  extendOnScroll = false;
  results.scrollTop = 0;
  unobserveThumbnails(grid);
  nodeCache.clear();
  lastRange = null;
  $('empty').hidden = hits.length > 0;
  $('empty').textContent = 'No matching resources. Clear the search or try a different format or fixture ID.';
  renderWindow();
  showSuggestions();
}
worker?.addEventListener('message',({data: payload}) => commitSearch(payload.key,payload.ids));
worker?.addEventListener('error',() => {
  workerFailed = true;
  fallbackIndex = [...index.values()].map(prepare);
  scheduleSearch(true);
},{once:true});
function scheduleSearch(immediate = false) {
  clearTimeout(searchTimer);
  $('clear').hidden = !query.value;
  if (!ready) return;
  const key = ++searchKey;
  const request = { key, query: query.value, category, filter };
  const run = () => {
    if (worker && !workerFailed) worker.postMessage({request});
    else commitSearch(key,search(fallbackIndex,request.query,request.category,request.filter).map(row => row.id));
  };
  if (immediate) run();
  else {
    hideSuggestions();
    searchTimer = setTimeout(run,65);
  }
}

const thumbnailObserver = new IntersectionObserver(entries => {
  for (const {target, isIntersecting} of entries) {
    if (!isIntersecting) continue;
    thumbnailObserver.unobserve(target);
    if (target.dataset.src) {
      target.src = target.dataset.src;
      delete target.dataset.src;
    }
  }
},{rootMargin:loading.thumbnailDistancePx+'px 0px'});

function card(row, related = false) {
  const wrapper = element('article','card');
  wrapper.dataset.fixtureId = row.id;
  const control = button('', '', () => openPreview(row,related ? null : row.id));
  control.setAttribute('aria-label',row.title + ', ' + row.id);
  control.setAttribute('aria-current',String(currentId === row.id));
  const tile = element('span','tile placeholder');
  const thumbnailRegion = element('span','photo-thumbnail');
  thumbnailRegion.append(tile);
  const thumbnail = row.thumbnail;
  if (thumbnail && !missingThumbs.has(thumbnail)) {
    const thumb = element('img');
    thumb.alt = row.title;
    thumb.decoding = 'async';
    thumb.dataset.src = thumbnail;
    if (row.width && row.height) {
      thumb.width = row.width;
      thumb.height = row.height;
      if (row.height >= row.width || row.tags.includes('transparent')) thumb.dataset.fit = 'contain';
    }
    thumb.addEventListener('error',() => {
      missingThumbs.add(thumbnail);
      tile.classList.add('missing');
      tile.replaceChildren(element('span','file-art','Thumbnail unavailable'));
    },{once:true});
    tile.append(thumb);
    if (row.category === 'Images') addPhotoOutline(thumbnailRegion,thumb,'thumbnail',thumb.dataset.fit || 'cover');
  } else {
    if (thumbnail || row.availability === 'missing') tile.classList.add('missing');
    tile.append(element('span','file-art',thumbnail ? 'Thumbnail unavailable' : row.format.toUpperCase()));
  }
  const label = element('span',row.category === 'Images' ? 'photo-label' : '');
  label.append(element('span','card-title',row.title),element('span','card-meta',row.id + ' · ' + row.format.toUpperCase() + ' · ' + row.source));
  if (row.category === 'Images') control.append(thumbnailRegion,label);
  else control.append(tile,...label.children);
  if (row.tags.length) {
    const tags = element('span','card-tags',row.tags.slice(0,6).join(' · '));
    tags.title = tags.textContent;
    control.append(tags);
  }
  wrapper.append(control);
  return wrapper;
}
function observeThumbnails(container) {
  container.querySelectorAll('img[data-src]').forEach(img => thumbnailObserver.observe(img));
}
function unobserveThumbnails(container) {
  container.querySelectorAll('img[data-src]').forEach(img => thumbnailObserver.unobserve(img));
}
function updateCount() {
  const noun = hits.length === 1 ? ' resource' : ' resources';
  $('count').textContent = hits.length.toLocaleString('en-US') + noun + (shown < hits.length ? ' · ' + shown + ' shown' : '');
  $('load').hidden = shown >= hits.length;
}
function renderWindow() {
  if ($('library').hidden) return;
  const columns = columnsForViewport(hits);
  const rowHeight = parseFloat(getComputedStyle(grid).getPropertyValue('--row'));
  const gridY = results.getBoundingClientRect().top - $('before-grid').getBoundingClientRect().top;
  const start = shown <= loading.windowThreshold ? 0 : Math.max(0,Math.floor(gridY / rowHeight) - loading.overscanRows) * columns;
  const end = shown <= loading.windowThreshold ? shown : Math.min(shown,(Math.ceil((gridY + results.clientHeight) / rowHeight) + loading.overscanRows) * columns);
  const range = [columns,start,end,shown].join(':');
  updateCount();
  if (range === lastRange) return;
  lastRange = range;
  grid.style.setProperty('--columns',columns);
  $('before-grid').style.height = (start / columns) * rowHeight + 'px';
  $('after-grid').style.height = Math.max(0,Math.ceil(shown / columns) - Math.ceil(end / columns)) * rowHeight + 'px';
  const keep = new Set();
  const visible = [];
  for (const row of hits.slice(start,end)) {
    keep.add(row.id);
    const node = nodeCache.get(row.id) || card(row);
    nodeCache.set(row.id,node);
    visible.push(node);
  }
  for (const [id,node] of nodeCache) {
    if (!keep.has(id)) {
      unobserveThumbnails(node);
      nodeCache.delete(id);
    }
  }
  const focused = document.activeElement.closest('[data-fixture-id]');
  let cursor = grid.firstElementChild;
  for (const node of visible) {
    if (cursor === node) cursor = cursor.nextElementSibling;
    else grid.insertBefore(node,cursor);
  }
  while (cursor) {
    const next = cursor.nextElementSibling;
    cursor.remove();
    cursor = next;
  }
  if (focused && !focused.isConnected && document.activeElement === document.body) results.focus({preventScroll:true});
  observeThumbnails(grid);
}
function requestRender() {
  cancelAnimationFrame(measureFrame);
  measureFrame = requestAnimationFrame(renderWindow);
}
function extend() {
  if (shown >= hits.length) return;
  shown = Math.min(shown + loading.batchSize,hits.length);
  renderWindow();
}
const endObserver = new IntersectionObserver(([entry]) => {
  if (extendOnScroll && entry.isIntersecting) extend();
},{root:results,rootMargin:'0px 0px '+loading.nextBatchDistancePx+'px 0px'});
endObserver.observe($('sentinel'));
results.addEventListener('scroll',() => {
  extendOnScroll = true;
  requestRender();
  if (results.scrollHeight - results.scrollTop - results.clientHeight < loading.nextBatchDistancePx) extend();
},{passive:true});
new ResizeObserver(requestRender).observe(results);
$('load').addEventListener('click',extend);

async function detail(row, signal) {
  if (!row.detail) return row;
  let shard = detailCache.get(row.detail);
  if (!shard) {
    const response = await data(row.detail,signal);
    shard = new Map((await response.json()).map(item => [item.id,item]));
    if (detailCache.size >= 12) detailCache.delete(detailCache.keys().next().value);
    detailCache.set(row.detail,shard);
  }
  return shard.get(row.id) || row;
}
function fallbackRelated(row) {
  const ids = [];
  for (const item of index.values()) {
    if (item.category === row.category && item.id !== row.id) ids.push(item.id);
    if (ids.length === 16) break;
  }
  return ids;
}
function markSelection() {
  for (const [id,node] of nodeCache) {
    node.firstElementChild.setAttribute('aria-current',String(id === currentId));
  }
}
function metadata(row) {
  const details = element('details','details');
  details.append(element('summary','','Fixture metadata'));
  const list = element('dl');
  const entries = [
    ['Filename',row.filename],['MIME',row.mime],['Dimensions',row.width && row.height ? row.width+' × '+row.height : null],
    ['Bytes',row.size_bytes],['SHA-256',row.sha256],['Source',row.source],['License',row.license],
    ['Availability',row.availability],['Tags',row.tags?.join(', ')],['Scenarios',row.scenarios?.join(', ')],
    ...(row.semantic_verification_status ? [
      ['Verification',row.semantic_verification_status],['Collection split',row.split],
      ['Reference caption',row.verified_reference_caption],['Visible objects',row.expected_visible_objects?.join(', ')],
      ['Verified counts',Object.entries(row.verified_counts || {}).map(([key,value]) => key+'='+value).join(', ') || 'No exact counts established'],
      ['Color evidence',row.colors?.join(', ') || 'No color established'],
      ['Visible relations',row.spatial_relationships?.map(r => r.subject+' '+r.relationship+' '+r.object).join(', ') || 'No relation established'],
      ['Visual complexity',row.visual_complexity],['Source title',row.original_source_title]
    ] : [])
  ];
  for (const [label,value] of entries) {
    list.append(element('dt','',label),element('dd','',String(value ?? 'Not recorded')));
  }
  details.append(list);
  return details;
}
function updateWindowTitle() {
  const state = preview.dataset.photoState;
  const position = state ? photoHits.findIndex(row => row.id === currentId) + 1 : 0;
  let title = state ? 'Bungle Research Lab | EXPANDED | '+currentId+' | '+position+'/'+photoHits.length+' | '+state
    : 'Bungle Research Lab | CATALOG';
  if (document.documentElement.classList.contains('machine-vision')) title += ' | MACHINE VISION';
  document.title = title;
}

function setPhotoState(state) {
  if (state) preview.dataset.photoState = state;
  else delete preview.dataset.photoState;
  updateWindowTitle();
}

async function media(row, box, signal) {
  const failed = () => {
    if (signal.aborted) return;
    box.replaceChildren(element('p','','Resource preview unavailable.'));
    if (row.category === 'Images') setPhotoState('UNAVAILABLE');
  };
  if (row.availability === 'missing') {
    box.replaceChildren(element('p','','Expected to be unavailable.'));
    if (row.category === 'Images') setPhotoState('UNAVAILABLE');
    return;
  }
  let node;
  if (row.category === 'Images') {
    node = element('img');
    node.alt = row.title;
    if (row.width && row.height) {
      node.width = row.width;
      node.height = row.height;
    }
    const link = resourceLink(row,'');
    link.className = 'photo-original';
    link.setAttribute('aria-label','Open original image in a new tab');
    link.style.width = '100%';
    link.append(node);
    addPhotoOutline(link,node,'original','contain');
    node.addEventListener('load',() => {
      if (!signal.aborted && currentId === row.id && node.naturalWidth > 0) setPhotoState('READY');
    },{once:true,signal});
    box.replaceChildren(link);
  } else if (row.category === 'Videos' || row.category === 'Audio') {
    node = element(row.category === 'Videos' ? 'video' : 'audio');
    node.controls = true;
    node.preload = 'metadata';
    if (row.thumbnail && row.category === 'Videos') node.poster = row.thumbnail;
    box.replaceChildren(node);
  } else if (row.format === 'pdf') {
    node = element('iframe');
    node.title = row.title + ' PDF preview';
    box.replaceChildren(node);
  } else if (['txt','csv','json'].includes(row.format)) {
    const pre = element('pre','','Loading text…');
    pre.tabIndex = 0;
    box.replaceChildren(pre);
    const request = new AbortController();
    signal.addEventListener('abort',() => request.abort(),{once:true});
    const timeout = setTimeout(() => request.abort(),12000);
    try {
      const response = await data(row.url,request.signal);
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      const limit = 65536;
      let length = 0;
      let contents = '';
      while (length < limit) {
        const {done,value} = await reader.read();
        if (done) break;
        contents += decoder.decode(value.subarray(0,limit-length),{stream:true});
        length += value.byteLength;
      }
      contents += decoder.decode();
      if (length >= limit) await reader.cancel();
      pre.textContent = contents + (length >= limit ? '\n[Preview limit reached. Open the direct resource for the complete file.]' : '') || '(Empty file)';
    } catch {
      if (!signal.aborted) box.replaceChildren(element('p','','Text preview unavailable.'),button('Retry preview','outline',() => media(row,box,signal)));
    } finally {
      clearTimeout(timeout);
    }
    return;
  } else {
    box.replaceChildren(element('p','',row.availability === 'invalid' ? 'Intentionally invalid archive. Open the direct file to test it.' : 'Open the direct file to inspect its contents.'));
    return;
  }
  node.addEventListener('error',failed,{once:true});
  node.src = row.url;
}
async function openPreview(row, origin) {
  if (origin) returnCard = origin;
  currentId = row.id;
  currentRequest?.abort();
  currentRequest = new AbortController();
  const {signal} = currentRequest;
  unobserveThumbnails($('preview-body'));
  $('workspace').classList.add('open');
  preview.hidden = false;
  setPhotoState(row.category === 'Images' ? 'LOADING' : null);
  preview.scrollTop = 0;
  $('preview-source').textContent = row.source;
  const mediaBox = element('div','preview-media');
  const info = element('div','preview-info');
  info.append(element('span','preview-id',row.id),element('h1','',row.title),element('p','',row.description));
  const direct = resourceLink(row);
  info.append(direct);
  if (row.source_url) info.append(resourceLink({url:row.source_url},'Source and attribution'));
  if (row.license_url) info.append(resourceLink({url:row.license_url},'License'));
  if (row.hosted_original_url && row.hosted_original_url !== row.url) info.append(resourceLink({url:row.hosted_original_url},'Original dataset JPEG'));
  if (row.availability !== 'missing' && !/^https?:/.test(row.url)) {
    const download = element('a','text-button','Download');
    download.href = row.url;
    download.download = row.filename || '';
    info.append(download);
  }
  const related = element('section','preview-related');
  const relatedGrid = element('div','related-grid');
  const relatedStatus = element('p','','Loading related resources…');
  relatedStatus.setAttribute('role','status');
  const more = button('More','outline',() => showMore());
  more.hidden = true;
  related.append(element('h2','','Related resources'),relatedStatus,relatedGrid,more);
  $('preview-body').replaceChildren(mediaBox,info,related);
  preview.focus({preventScroll:true});
  markSelection();
  requestRender();
  void media(row,mediaBox,signal);
  let ids = [];
  let offset = 0;
  let busy = false;
  async function showMore() {
    if (busy || signal.aborted) return;
    busy = true;
    more.disabled = true;
    await new Promise(resolve => requestAnimationFrame(resolve));
    if (signal.aborted) return;
    const next = ids.slice(offset,offset+4);
    relatedGrid.append(...next.map(item => card(item,true)));
    observeThumbnails(relatedGrid);
    offset += next.length;
    more.hidden = offset >= ids.length;
    more.disabled = false;
    relatedStatus.textContent = ids.length ? '' : 'No related resources.';
    relatedStatus.hidden = Boolean(ids.length);
    busy = false;
  }
  let complete = row;
  try {
    complete = await detail(row,signal);
  } catch {
    if (signal.aborted) return;
    info.append(element('p','','Full fixture metadata could not load.'));
  }
  if (signal.aborted) return;
  info.append(metadata(complete));
  const listed = complete.related_ids || [];
  const uniqueIds = [...new Set([...listed,...fallbackRelated(row)])];
  ids = uniqueIds.map(id => index.get(id)).filter(item => item && item.id !== row.id).slice(0,16);
  void showMore();
}
function closePreview(restoreFocus = true) {
  if (!currentId) return;
  const focusId = returnCard;
  currentRequest?.abort();
  currentId = null;
  returnCard = null;
  unobserveThumbnails($('preview-body'));
  $('preview-body').replaceChildren();
  preview.hidden = true;
  setPhotoState(null);
  $('workspace').classList.remove('open');
  markSelection();
  requestRender();
  if (restoreFocus) (nodeCache.get(focusId)?.firstElementChild || results).focus({preventScroll:true});
}
$('close').addEventListener('click',() => closePreview());
initMachineVision($('machine-vision'),updateWindowTitle);
document.addEventListener('keydown',event => {
  if (!preview.dataset.photoState || preview.hidden || $('import-dialog').open || !canUsePhotoArrow(event)) return;
  const next = adjacentPhotograph(photoHits,currentId,event.key === 'ArrowRight' ? 1 : -1);
  if (!next) return;
  event.preventDefault();
  void openPreview(next);
});
document.addEventListener('keydown',event => {
  if (event.key !== 'Escape' || $('import-dialog').open) return;
  if (!suggestions.hidden) hideSuggestions();
  else closePreview();
});

function setCategory(next) {
  category = next;
  filter = 'All formats';
  closePreview(false);
  showChips();
  scheduleSearch(true);
}
$('categories').addEventListener('click',event => {
  const tab = event.target.closest('[data-category]');
  if (tab) setCategory(tab.dataset.category);
});
function switchToLibrary() {
  if ($('library').hidden) location.hash = 'library';
}
query.addEventListener('input',() => {
  switchToLibrary();
  scheduleSearch();
});
// Stable non-editable focus anchor for manual and accessible research input.
// Do not change query, filters, route, preview, scroll, or fixture selection.
$('focus-page').addEventListener('click',() => {
  hideSuggestions();
  $('focus-page').focus({preventScroll:true});
});
query.addEventListener('focus',showSuggestions);
query.addEventListener('keydown',event => {
  if (event.key === 'ArrowDown' && !suggestions.hidden) {
    event.preventDefault();
    suggestions.querySelector('button')?.focus();
  }
});
$('search-form').addEventListener('focusout',event => {
  if (!$('search-form').contains(event.relatedTarget)) hideSuggestions();
});
$('search-form').addEventListener('submit',event => {
  event.preventDefault();
  switchToLibrary();
  hideSuggestions();
  query.blur();
  scheduleSearch(true);
  results.focus({preventScroll:true});
});
$('clear').addEventListener('click',() => {
  query.value = '';
  switchToLibrary();
  query.focus();
  scheduleSearch(true);
});
function route() {
  sectionCleanup?.();
  sectionCleanup = null;
  const [path, argument] = (location.hash.slice(1) || 'library').split('/');
  const browsing = path === 'library';
  $('library').hidden = !browsing;
  $('browse-controls').hidden = !browsing;
  $('section').hidden = browsing;
  for (const link of document.querySelectorAll('.site-nav a')) {
    const active = link.hash === '#'+path || (path.startsWith('test-') && link.hash === '#experiments');
    if (active) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  if (browsing) {
    if (argument && ready) {
      const id = argument.toUpperCase();
      const row = index.get(id);
      if (row) {
        query.value = id;
        setCategory('All');
        openPreview(row);
      }
    }
    requestRender();
  } else {
    closePreview(false);
    sectionCleanup = experimentPage($('section'),path,argument);
    $('section').scrollTop = 0;
    $('section').tabIndex = -1;
    $('section').focus({preventScroll:true});
  }
}
window.addEventListener('hashchange',route);

function refreshIndex(rows) {
  const sorted = rows.filter(row => row.category !== 'Images' || row.semantic_verification_status).sort(byId);
  index = new Map(sorted.map(row => [row.id,row]));
  if (worker && !workerFailed) worker.postMessage({items:sorted});
  else fallbackIndex = sorted.map(prepare);
  ready = true;
  scheduleSearch(true);
}
showChips();
route();
try {
  const response = await data('catalog.json?v=photo-v2',AbortSignal.timeout(15000));
  const {resources} = await response.json();
  const importer = await initImporter(resources,refreshIndex);
  refreshIndex([...resources,...importer.additions]);
  route();
} catch {
  $('count').textContent = 'Inventory unavailable. Reload to retry.';
}
