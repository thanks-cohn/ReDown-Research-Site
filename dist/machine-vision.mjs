const preferenceKey = 'redown-lab-machine-vision';

export function addPhotoOutline(region, image, variant, fit) {
  const outline = document.createElement('span');
  outline.className = 'vision-outline vision-' + variant;
  outline.dataset.fit = fit;
  outline.setAttribute('aria-hidden','true');
  image.addEventListener('load',() => {
    if (!image.naturalWidth || !image.naturalHeight) return;
    outline.style.setProperty('--photo-ratio',image.naturalWidth / image.naturalHeight);
    outline.dataset.ready = 'true';
  },{once:true});
  region.append(outline);
}

export function initMachineVision(control, refreshTitle) {
  let enabled = false;
  try { enabled = localStorage.getItem(preferenceKey) === 'on'; } catch {}
  function render() {
    control.setAttribute('aria-checked',String(enabled));
    document.documentElement.classList.toggle('machine-vision',enabled);
    refreshTitle();
  }
  control.addEventListener('click',() => {
    enabled = !enabled;
    try { localStorage.setItem(preferenceKey,enabled ? 'on' : 'off'); } catch {}
    render();
  });
  render();
}

export function adjacentPhotograph(photos, currentId, delta) {
  if (!photos.length) return;
  const current = photos.findIndex(photo => photo.id === currentId);
  const next = current < 0 ? (delta > 0 ? 0 : photos.length - 1) :
    (current + delta + photos.length) % photos.length;
  if (photos[next].id !== currentId) return photos[next];
}

export function canUsePhotoArrow(event) {
  if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return false;
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return false;
  const target = event.target;
  return !target?.isContentEditable && !target?.closest?.('input, textarea, select, [role="textbox"], [role="combobox"], dialog');
}
