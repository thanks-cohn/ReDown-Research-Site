const experiments = [
  ['test-screenshot','Screenshot targets','Three fixed compositions with stable identifiers and numbered markers.'],
  ['test-burst','Burst testing','Run numbered, timestamped frames at an adjustable interval and duration.'],
  ['test-navigation','Navigation testing','Follow nested routes, jump to numbered markers, or open a fixture by ID.'],
  ['test-manifest','Manifest testing','Download neutral JSON samples for parser and import experiments.'],
  ['test-failure','Failure testing','Inspect unavailable, malformed and empty fixtures.']
];
const exports = [
  ['release-checksums.json','SHA-256 hashes for the canonical catalog and release exports.'],
  ['MACHINE-VISION.md','Keyboard controls, recognition colors, window states and verification.'],
  ['machine-vision-checksums.json','SHA-256 hashes of the updated deployment files.'],
  ['semantic-ground-truth.json','Reference captions, verified annotations, visual evidence and split assignments.'],
  ['search-contract.json','Operators, ranking, edge cases and exact expected result order.'],
  ['verification-input.json','Blind audit list containing fixture IDs and image URLs.'],
  ['VERIFICATION.md','Photographic coverage, integrity checks and known limits.'],
  ['retired-fixtures.json','Retired synthetic fixture IDs and previous image paths.'],
  ['inventory.json','Canonically seeded fixture records and direct resource paths.'],
  ['navigation.json','Site routes, nested destinations and anchors.'],
  ['search-tests.json','Deterministic searches with complete expected ID sequences.'],
  ['scenarios.json','Test cases, fixture IDs and expected outcomes.'],
  ['checksums.json','Byte integrity data for photograph URLs, thumbnails and retained fixtures.'],
  ['GUIDE.md','Operating guide for humans and Codex.'],
  ['EXPANSION.md','Import, deployment and performance tuning.'],
  ['LIMITATIONS.md','Known limits and outstanding server-side work.']
];

function sectionCard(href,title,description,download = false) {
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.className = 'section-card';
  if (download) anchor.download = '';
  const label = document.createElement('strong');
  label.textContent = title;
  const text = document.createElement('p');
  text.textContent = description;
  anchor.append(label,text);
  return anchor;
}
function heading(target,title,description) {
  const label = document.createElement('h1');
  label.textContent = title;
  const text = document.createElement('p');
  text.className = 'section-lead';
  text.textContent = description;
  target.append(label,text);
}
function back(target) {
  const nav = document.createElement('nav');
  nav.className = 'section-nav';
  nav.innerHTML = '<a class="outline" href="#experiments">All experiments</a><a class="outline" href="#library">Resources</a>';
  target.append(nav);
}
function cards(target,rows) {
  const layout = document.createElement('div');
  layout.className = 'section-grid';
  layout.append(...rows.map(row => sectionCard(...row)));
  target.append(layout);
}
function screenshot(target) {
  heading(target,'Screenshot targets','Capture one of these fixed compositions. Each has a stable identifier and four numbered markers.');
  const screens = [
    ['SCR-001','Harbor Signal','#15394f','Deep blue, amber and mint'],
    ['SCR-002','Copper Passage','#703c32','Copper, amber and mint'],
    ['SCR-003','Night Orchard','#284b31','Forest green, amber and mint']
  ];
  for (const [id,title,color,description] of screens) {
    const panel = document.createElement('section');
    panel.className = 'target';
    panel.id = id;
    panel.style.backgroundColor = color;
    panel.innerHTML = '<div>'+id+'</div><strong>'+title+'</strong><p>'+description+'</p><div class="target-grid"><span>01</span><span>02</span><span>03</span><span>04</span></div>';
    target.append(panel);
  }
}
function burst(target) {
  heading(target,'Burst testing','Set a frame interval and run duration. Start changes the target. Stop freezes the current frame.');
  const form = document.createElement('form');
  form.className = 'burst-controls';
  form.innerHTML = '<label>Interval (ms)<input id="interval" type="number" min="50" max="10000" step="1" value="400" required></label><label>Duration (s)<input id="duration" type="number" min="1" max="300" step="1" value="10" required></label><button class="outline" type="submit">Start</button><button class="outline" id="burst-stop" type="button">Stop</button><button class="outline" id="burst-reset" type="button">Reset</button><span id="burst-status" role="status">Stopped</span>';
  const panel = document.createElement('section');
  panel.className = 'target';
  panel.id = 'BURST-001';
  panel.innerHTML = '<div>BURST-001</div><strong id="frame-label"></strong><p id="frame-time"></p><div class="target-grid"><span>01</span><span>02</span><span>03</span><span>04</span></div>';
  target.append(form,panel);
  let timer;
  let lastFrame = 0;
  const colors = ['#15394f','#684132','#2a553a','#4c3973','#27646c','#84412c'];
  function draw(frame,stamp) {
    panel.dataset.frame = frame;
    panel.style.backgroundColor = colors[frame % colors.length];
    panel.querySelector('#frame-label').textContent = 'Frame '+String(frame).padStart(4,'0');
    panel.querySelector('#frame-time').textContent = stamp || 'Ready';
  }
  function stop(message) {
    clearInterval(timer);
    form.querySelector('#burst-status').textContent = message;
  }
  form.addEventListener('submit',event => {
    event.preventDefault();
    const interval = Number(form.querySelector('#interval').value);
    const duration = Number(form.querySelector('#duration').value) * 1000;
    stop('Running');
    lastFrame = 0;
    const start = performance.now();
    draw(0,new Date().toISOString());
    timer = setInterval(() => {
      const elapsed = performance.now() - start;
      if (elapsed >= duration) return stop('Complete');
      const frame = Math.max(lastFrame + 1,Math.round(elapsed / interval));
      lastFrame = frame;
      draw(frame,new Date().toISOString());
    },interval);
  });
  form.querySelector('#burst-stop').addEventListener('click',() => stop('Stopped'));
  form.querySelector('#burst-reset').addEventListener('click',() => {stop('Stopped');draw(0);});
  draw(0);
  return () => clearInterval(timer);
}
function navigation(target,argument) {
  if (argument === 'gallery') {
    heading(target,'Navigation gallery','Nested route NAV-002. Each marker is reachable via a stable URL fragment.');
    const nav = document.createElement('nav');
    nav.className = 'section-nav';
    nav.innerHTML = '<a class="outline" href="#test-navigation">Navigation testing</a><a class="outline" href="#test-navigation/marker-01">Marker 01</a><a class="outline" href="#test-navigation/marker-04">Marker 04</a><a class="outline" href="#test-navigation/marker-08">Marker 08</a>';
    target.append(nav);
    for (let i=1;i<=8;i++) {
      const number = String(i).padStart(2,'0');
      const panel = document.createElement('div');
      panel.className = 'section-card route-marker';
      panel.id = 'marker-'+number;
      panel.innerHTML = '<h2>NAV-002 / Marker '+number+'</h2>';
      target.append(panel);
    }
    return;
  }
  if (argument?.startsWith('marker-')) {
    navigation(target,'gallery');
    requestAnimationFrame(() => document.getElementById(argument)?.scrollIntoView({block:'start'}));
    return;
  }
  heading(target,'Navigation testing','Follow the gallery route or open a fixture directly in the results and preview.');
  cards(target,[
    ['#test-navigation/gallery','Nested gallery','NAV-002 · Eight numbered scroll markers.'],
    ['#library/IMG-1CBD7A58A2','Photographic fixture','Open a verified photograph and select a related card in its preview.'],
    ['#library/VID-002','Portrait Bars','Open VID-002 in search and inspect playback.']
  ]);
}
export function experimentPage(target,path,argument) {
  target.replaceChildren();
  if (path === 'experiments') {
    heading(target,'Experiments','Repeatable targets for capture, navigation, parsing and failure testing.');
    cards(target,experiments.map(([route,...rest]) => ['#'+route,...rest]));
    return;
  }
  if (path === 'exports') {
    heading(target,'Exports','Version 2.0.0. Download the photographic baseline and operating guides.');
    cards(target,exports.map(([name,description]) => [name,name,description,true]));
    return;
  }
  back(target);
  if (path === 'test-screenshot') return screenshot(target);
  if (path === 'test-burst') return burst(target);
  if (path === 'test-navigation') return navigation(target,argument);
  if (path === 'test-manifest') {
    heading(target,'Manifest testing','These neutral lab manifests exercise JSON parsing. ReDown compatibility has not been validated.');
    cards(target,[
      ['fixtures/doc-004.json','DOC-004 · Neutral sample','One item with nested values.',true],
      ['fixtures/doc-008.json','DOC-008 · Nested sample','Nested values with a separate fixture ID.',true],
      ['fixtures/doc-014.json','DOC-014 · Empty manifest','An empty items array.',true],
      ['fixtures/doc-010.json','DOC-010 · Malformed manifest','Intentionally incomplete JSON.',true]
    ]);
    return;
  }
  if (path === 'test-failure') {
    heading(target,'Failure testing','These fixtures reproduce missing, malformed or empty resource states.');
    cards(target,[
      ['#library/DOC-012','DOC-012 · Missing PDF','Open the direct URL to observe the hosting response.'],
      ['#library/DOC-010','DOC-010 · Invalid JSON','Text preview works. A JSON parser should reject the bytes.'],
      ['#library/DOC-011','DOC-011 · Invalid ZIP','The file downloads. Archive readers should reject it.'],
      ['#library/DOC-013','DOC-013 · Empty text','Available, zero-byte text response.']
    ]);
    return;
  }
  heading(target,'Section unavailable','Use the site navigation to return to the resources or experiments.');
}
