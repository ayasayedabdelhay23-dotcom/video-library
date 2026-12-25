/* مكتبة الفيديوهات — تعليم برمجة */
const OWNER = 'ayasayedabdelhay23-dotcom';
const REPO  = 'video-library';
const ROOT  = ''; // مسارات نسبية: تشتغل على GitHub Pages وعلى أي استضافة

const SERIES = [
  { slug:'frontend', name:'الفرونت إند من الصفر', ico:'ف', desc:'HTML و CSS من الأول، حلقة ورا حلقة', accent:'#5C3268' },
  { slug:'backend',  name:'الباك إند',              ico:'ب', desc:'السيرفر وقواعد البيانات لما نبدأ', accent:'#7C5A86' },
  { slug:'university', name:'الجامعة', ico:'ج', desc:'ملازم ومحاضرات الجامعة، جزء ورا جزء', accent:'#8A6E9E' },
  { slug:'reels',    name:'ريلزات الصفحة',          ico:'ر', desc:'ريلز قصيرة للصفحة، فكرة واحدة في كل ريل', accent:'#BCD1C7' },
  { slug:'english',  name:'مسار الإنجليزي',         ico:'E', desc:'دروس الإنجليزي على قناة English Path', accent:'#9DBFB2' },
  { slug:'tiktok',   name:'شورتس تيك توك',          ico:'T', desc:'شورتس رأسية جاهزة للنشر', accent:'#E8DEDE' },
  { slug:'kdp',      name:'أغلفة الكتب',            ico:'K', desc:'أغلفة ومصادر الكتب على أمازون', accent:'#D8C7D9' }
];

/* لقطة احتياطية: تُستخدم بس لو GitHub API وقع أول مرة على الجهاز */
const SEED = {
  frontend: [
    { file:'الحلقة-٣-أساسيات-CSS.mp4', size:16819828, kind:'long', dur:'10:11' }
  ],
  reels: [
    { file:'ريل-الحلقة-٣-أساسيات-CSS.mp4', size:1594260, kind:'reel', dur:'0:46' },
    { file:'مقدمة-سلسلة-الفرونت-إند-٤٥-ثانية.mp4', size:7107575, kind:'reel', dur:'0:45' }
  ]
};

const KIND_BY_SERIES = { reels:'reel', tiktok:'reel', english:'reel' };

const TTL = 90 * 1000;
const $ = (s, r) => (r || document).querySelector(s);
const app = $('#app');
const state = { cache:{}, videos:{}, series:null, q:'' };

const fmtSize = b => b > 1073741824 ? (b/1073741824).toFixed(1)+' جيجا'
                   : b > 1048576 ? (b/1048576).toFixed(1)+' ميجا'
                   : Math.max(1, Math.round(b/1024))+' كيلو';
const pretty = f => f.replace(/\.(mp4|webm|mov)$/i,'').replace(/[-_]+/g,' ').replace(/\s+/g,' ').trim();
const enc = p => p.split('/').map(encodeURIComponent).join('/');
const norm = s => (s||'').toLowerCase().replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[ًٌٍَُِّْ]/g,'');

function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} }
function load(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch(e){ return null; } }

function seedFor(slug) { return (SEED[slug] || []).slice(); }

function titleFor(slug, file) {
  const t = load('vl:titles') || {};
  if (t[slug + '/' + file]) return t[slug + '/' + file];
  const s = seedFor(slug).find(v => v.file === file);
  return (s && s.title) ? s.title : pretty(file);
}

function kindFor(slug, file) {
  const s = seedFor(slug).find(v => v.file === file);
  if (s && s.kind) return s.kind;
  const n = file.toLowerCase();
  if (/(short|reel|vert|9x16|tiktok|ريل|شورت)/.test(n)) return 'reel';
  return KIND_BY_SERIES[slug] || 'long';
}

let MANIFEST = null, manifestTried = false;

async function loadManifest() {
  if (MANIFEST || manifestTried) return MANIFEST;
  manifestTried = true;
  try {
    const r = await fetch('data/library.json?b=' + Math.floor(Date.now() / 600000), { cache: 'no-cache' });
    if (r.ok) MANIFEST = await r.json();
  } catch (e) {}
  return MANIFEST;
}

function merge(base, extra) {
  const byFile = new Map();
  (base || []).forEach(v => byFile.set(v.file, { file: v.file, size: v.size || 0, drive: v.drive }));
  (extra || []).forEach(v => {
    const prev = byFile.get(v.file) || {};
    byFile.set(v.file, { file: v.file, size: v.size || prev.size || 0, drive: prev.drive || v.drive });
  });
  return [...byFile.values()];
}

async function listSeries(slug) {
  const key = 'vl:list:' + slug;
  const c = load(key);
  const man = await loadManifest();
  const base = (man && man.series && man.series[slug]) ? man.series[slug] : [];
  if (c && Date.now() - c.t < TTL) return merge(base, c.v);
  try {
    const r = await fetch('https://api.github.com/repos/' + OWNER + '/' + REPO + '/contents/videos/' + slug, { headers:{ 'Accept':'application/vnd.github+json' } });
    if (!r.ok) throw new Error('http ' + r.status);
    const arr = await r.json();
    const v = (Array.isArray(arr) ? arr : []).filter(f => f.type === 'file' && /\.(mp4|webm|mov)$/i.test(f.name))
      .map(f => ({ file:f.name, size:f.size || 0 }));
    store(key, { t:Date.now(), v });
    return merge(base, v);
  } catch (e) {
    if (c && c.v) return merge(base, c.v);
    return base.length ? base : seedFor(slug);
  }
}

function durOf(slug, file) {
  const d = load('vl:dur') || {};
  return d[slug + '/' + file] || (seedFor(slug).find(v => v.file === file) || {}).dur || '';
}

function rememberDur(slug, file, secs) {
  if (!secs || !isFinite(secs)) return;
  const d = load('vl:dur') || {};
  const total = Math.round(secs), m = Math.floor(total / 60), s = total % 60;
  d[slug + '/' + file] = m + ':' + String(s).padStart(2,'0');
  store('vl:dur', d);
}

function videoCard(slug, v) {
  const title = titleFor(slug, v.file);
  const url = 'videos/' + slug + '/' + enc(v.file);
  const src = v.drive
    ? 'https://drive.usercontent.google.com/download?id=' + encodeURIComponent(v.drive) + '&export=download&confirm=t'
    : url;
  const poster = 'posters/' + slug + '/' + enc(v.file.replace(/\.[^.]+$/, '.jpg'));
  const kind = kindFor(slug, v.file);
  const dur = durOf(slug, v.file);
  const el = document.createElement('article');
  el.className = 'vcard';
  el.innerHTML =
    '<div class="thumb' + (kind === 'reel' ? ' vertical' : '') + '" data-play="1">' +
      '<div class="frame">' +
        (kind === 'reel' ? '<div class="blur" style="background-image:url(\'' + poster + '\')"></div>' : '') +
        '<img class="poster" loading="lazy" alt="" src="' + poster + '">' +
        '<div class="play"><span><svg width="20" height="22" viewBox="0 0 20 22" fill="#5C3268"><path d="M0 0l20 11L0 22z"/></svg></span></div>' +
        '<div class="badge">' + (kind === 'reel' ? 'ريل' : 'حلقة') + '</div>' +
      '</div>' +
    '</div>' +
    '<div class="vbody">' +
      '<h3 class="vtitle">' + title + '</h3>' +
      '<div class="vmeta"><span class="js-dur">' + (dur || '') + '</span><span>' + fmtSize(v.size) + '</span></div>' +
      '<div class="actions">' +
        '<button class="btn primary" data-play="1">▶ تشغيل</button>' +
        '<a class="btn ghost" download="' + title.replace(/"/g,'') + '.mp4" href="' + src + '">⬇ تنزيل</a>' +
      '</div>' +
    '</div>';
  el.querySelectorAll('[data-play]').forEach(n => n.addEventListener('click', e => { e.preventDefault(); play(title, src); }));
  const meta = el.querySelector('.js-dur');
  const probe = document.createElement('video');
  probe.preload = 'metadata'; probe.muted = true; probe.src = src;
  probe.addEventListener('loadedmetadata', () => {
    if (isFinite(probe.duration) && probe.duration > 0) {
      rememberDur(slug, v.file, probe.duration);
      if (meta) meta.textContent = durOf(slug, v.file);
      probe.removeAttribute('src'); probe.load();
    }
  }, { once: true });
  const img = el.querySelector('.poster');
  img.addEventListener('error', () => { img.style.display = 'none'; el.querySelector('.frame').style.background = 'linear-gradient(135deg,#5C3268,#9a7aa4)'; });
  return el;
}

function play(title, url) {
  const sheet = $('#sheet'), player = $('#player'), dl = $('#dlBtn');
  player.src = url;
  dl.href = url; dl.setAttribute('download', title + '.mp4');
  sheet.classList.add('on');
  player.play().catch(() => {});
  history.pushState({ sheet:1 }, '');
}

function closeSheet() {
  const sheet = $('#sheet'), player = $('#player');
  player.pause(); player.removeAttribute('src'); player.load();
  sheet.classList.remove('on');
}

$('#closeBtn').addEventListener('click', closeSheet);
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });
window.addEventListener('popstate', () => { if ($('#sheet').classList.contains('on')) closeSheet(); });

function emptyBox(title, text) {
  const d = document.createElement('div');
  d.className = 'empty';
  d.innerHTML = '<b>' + title + '</b>' + text;
  return d;
}

function headerStats(all) {
  const total = all.reduce((n, v) => n + 1, 0);
  const bytes = all.reduce((n, v) => n + (v.size || 0), 0);
  $('#stats').innerHTML = '<span class="stat">' + total + ' فيديو</span><span class="stat">' + fmtSize(bytes) + '</span>';
}

async function renderHome() {
  state.series = null;
  app.innerHTML = '';
  const grid = document.createElement('div');
  grid.className = 'grid';
  app.appendChild(grid);
  let all = [];

  for (const s of SERIES) {
    const vids = await listSeries(s.slug);
    state.videos[s.slug] = vids;
    all = all.concat(vids.map(v => ({ ...v, slug:s.slug })));
    const card = document.createElement('a');
    card.className = 'series';
    card.href = '#/s/' + s.slug;
    card.style.setProperty('--accent', s.accent);
    const bytes = vids.reduce((n, v) => n + (v.size || 0), 0);
    card.innerHTML =
      '<div class="cap"></div><div class="body">' +
        '<div class="ico">' + s.ico + '</div>' +
        '<h2>' + s.name + '</h2>' +
        '<p>' + s.desc + '</p>' +
        '<div class="meta">' + (vids.length
          ? '<span class="pill">' + vids.length + ' فيديو</span><span>' + fmtSize(bytes) + '</span>'
          : '<span class="pill soon">قريبًا</span>') +
        '</div>' +
      '</div>';
    grid.appendChild(card);
  }
  headerStats(all);
}

async function renderSeries(slug) {
  const s = SERIES.find(x => x.slug === slug);
  if (!s) return renderHome();
  app.innerHTML = '';
  const bar = document.createElement('div');
  bar.className = 'bar';
  bar.innerHTML = '<a class="back" href="#/">→ كل السلاسل</a>';
  app.appendChild(bar);
  const h = document.createElement('h2');
  h.className = 'sect';
  h.textContent = s.name;
  app.appendChild(h);
  const vids = state.videos[slug] || await listSeries(slug);
  state.videos[slug] = vids;
  const list = document.createElement('div');
  list.className = 'cards';
  list.style.marginTop = '12px';
  if (!vids.length) {
    list.appendChild(emptyBox('لسه مفيش فيديوهات هنا', 'أول ما ينزل فيديو في السلسلة دي هتلاقيه هنا لوحده.'));
  } else {
    vids.slice().sort((a,b) => a.file.localeCompare(b.file, 'ar')).forEach(v => list.appendChild(videoCard(slug, v)));
  }
  app.appendChild(list);
}

function renderSearch(q) {
  app.innerHTML = '';
  const h = document.createElement('h2');
  h.className = 'sect';
  h.textContent = 'نتيجة البحث';
  app.appendChild(h);
  const list = document.createElement('div');
  list.className = 'cards';
  list.style.marginTop = '12px';
  const nq = norm(q);
  let hits = 0;
  for (const s of SERIES) {
    (state.videos[s.slug] || []).forEach(v => {
      if (norm(titleFor(s.slug, v.file)).includes(nq)) {
        hits++;
        list.appendChild(videoCard(s.slug, v));
      }
    });
  }
  if (!hits) list.appendChild(emptyBox('مفيش نتيجة', 'جرّب كلمة تانية من اسم الحلقة.'));
  app.appendChild(list);
}

async function route() {
  const hash = location.hash || '#/';
  const m = hash.match(/^#\/s\/([a-z0-9-]+)/i);
  if (m) { await renderSeries(m[1]); }
  else if (state.q) { renderSearch(state.q); }
  else { await renderHome(); }
  window.scrollTo(0, 0);
}

const searchBox = document.createElement('div');
searchBox.className = 'search';
searchBox.innerHTML = '<span>🔍</span><input type="search" inputmode="search" placeholder="دوّر على حلقة أو كلمة" aria-label="بحث">';
const input = searchBox.querySelector('input');
input.addEventListener('input', () => {
  state.q = input.value.trim();
  if (state.q) renderSearch(state.q); else route();
});
document.querySelector('.wrap').insertBefore(searchBox, app);

window.addEventListener('hashchange', route);
let lastRoute = 0;
async function boot() { lastRoute = Date.now(); await route(); }
boot();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && Date.now() - lastRoute > TTL && !$('#sheet').classList.contains('on')) boot();
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
