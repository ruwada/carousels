// Общий плеер: нажал на комнату или день, и пошло видео
const D = window.PAGE, $ = s => document.querySelector(s), el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h) e.innerHTML = h; return e; };
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5S3.5 15.6 3.5 9.3A4.8 4.8 0 0 1 12 6.4a4.8 4.8 0 0 1 8.5 2.9c0 6.3-8.5 11.2-8.5 11.2z"/></svg>';
document.body.innerHTML = `<div id="back"></div>
<main id="stage"><div class="lay"><img alt=""><video muted playsinline preload="auto"></video></div><div class="lay"><img alt=""><video muted playsinline preload="auto"></video></div>
<div class="shade t"></div><div class="shade b"></div><div id="bars" aria-hidden="true"></div>
<div id="cap"><small></small><h2></h2><p></p></div><button id="like" aria-pressed="false">${HEART}</button>
<button id="next" hidden></button><button id="play" hidden aria-label="Включить видео"><svg viewBox="0 0 24 24"><path d="M5 3l16 9-16 9z"/></svg></button></main>
<header><div><h1></h1><p></p></div><button id="info"></button></header>
<nav></nav><a id="go" target="_blank" rel="noopener">Написать в WhatsApp</a><div id="veil"></div><section id="sheet" role="dialog" aria-modal="true" tabindex="-1"></section>`;
$('h1').textContent = D.title; $('header p').textContent = D.sub; $('#info').textContent = D.infoBtn;
const lays = [...document.querySelectorAll('.lay')], R = D.rooms, url = c => 'v/' + c.f + '.mp4', blobs = new Map();
let room = 0, clip = 0, cur = 0, seq = 0, held = false, likes = new Set();
try { likes = new Set(JSON.parse(localStorage.getItem(D.key) || '[]')); } catch {}

R.forEach((r, i) => {
  const b = el('button', '', `<span class="pic"><img alt="" src="v/${(r.clips[r.t || 0]).f}-t.jpg">${HEART}</span><span class="n">${r.name}</span>`);
  b.onclick = () => go(i, 0); $('nav').append(b);
});
const tabs = [...$('nav').children];
// заранее скачиваем следующий ролик, чтобы переход был без ожидания
const load = c => blobs.has(c.f) || (blobs.set(c.f, null), fetch(url(c)).then(r => r.ok ? r.blob() : Promise.reject()).then(b => blobs.set(c.f, URL.createObjectURL(b))).catch(() => blobs.delete(c.f)));
const after = () => clip + 1 < R[room].clips.length ? [room, clip + 1] : [(room + 1) % R.length, 0];

function go(r, c) {
  const my = ++seq; room = r; clip = c; const S = R[r], C = S.clips[c], L = lays[cur ^= 1], old = lays[cur ^ 1], v = L.querySelector('video'), im = L.querySelector('img');
  $('#next').hidden = $('#play').hidden = true; held = false;
  v.classList.remove('run'); im.src = 'v/' + C.f + '.jpg'; $('#back').style.backgroundImage = `url(v/${C.f}.jpg)`;
  v.src = blobs.get(C.f) || url(C); v.currentTime = 0;
  const show = () => { if (my !== seq) return; L.classList.add('on'); old.classList.remove('on'); setTimeout(() => { if (my === seq) old.querySelector('video').pause(); }, 460); };
  im.decode ? im.decode().then(show, show) : show();
  v.onplaying = () => { if (my !== seq) return; v.classList.add('run'); load(R[after()[0]].clips[after()[1]]); };
  v.onended = () => { if (my !== seq) return; const [nr, nc] = after(); if (nr === r) go(nr, nc); else { $('#next').textContent = (nr ? 'Дальше: ' : 'Сначала: ') + R[nr].name; $('#next').hidden = false; tabs[nr].classList.add('hint'); } };
  v.play().catch(e => { if (my === seq && e.name === 'NotAllowedError') $('#play').hidden = false; });
  $('#cap small').textContent = S.day || ''; $('#cap small').hidden = !S.day; $('#cap h2').textContent = C.h || S.name; $('#cap p').textContent = C.p || '';
  $('#bars').innerHTML = S.clips.map((_, k) => `<i><b style="width:${k < c ? 100 : 0}%"></b></i>`).join('');
  tabs.forEach((b, i) => { b.classList.remove('hint'); b.setAttribute('aria-current', i === r); });
  const n = $('nav'), t = tabs[r]; n.scrollTo({ left: t.offsetLeft - (n.clientWidth - t.offsetWidth) / 2, behavior: 'smooth' });
  heart();
}
const V = () => lays[cur].querySelector('video');
(function tick() { const v = V(), b = $('#bars').children[clip]; if (b && v.duration) b.firstChild.style.width = Math.min(100, v.currentTime / v.duration * 100) + '%'; requestAnimationFrame(tick); })();

function heart() {
  const n = R[room].name; $('#like').setAttribute('aria-pressed', likes.has(n)); $('#like').setAttribute('aria-label', 'Нравится: ' + n);
  tabs.forEach((b, i) => b.classList.toggle('liked', likes.has(R[i].name)));
  const l = R.map(r => r.name).filter(x => likes.has(x));
  $('#go').href = 'https://wa.me/?text=' + encodeURIComponent(D.hello + (l.length ? '\nБольше всего понравилось: ' + l.join(', ') + '.' : '') + '\nРасскажите, пожалуйста, подробнее.');
}
$('#like').onclick = () => { const n = R[room].name; likes.has(n) ? likes.delete(n) : likes.add(n); try { localStorage.setItem(D.key, JSON.stringify([...likes])); } catch {} heart(); };
$('#next').onclick = () => go(...after()); $('#play').onclick = () => { $('#play').hidden = true; V().play().catch(() => $('#play').hidden = false); };

// как в историях: справа дальше, слева назад, удержание ставит на паузу
let p = null; const st = $('#stage');
st.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; p = { x: e.clientX, y: e.clientY, t: setTimeout(() => { held = true; V().pause(); }, 260) }; });
const up = e => { if (!p) return; clearTimeout(p.t); const dx = e.clientX - p.x, dy = e.clientY - p.y; p = null;
  if (held) { held = false; if (!V().ended) V().play().catch(() => {}); return; }
  if (e.type !== 'pointerup' || Math.abs(dy) > 50) return;
  const b = st.getBoundingClientRect(), back = Math.abs(dx) > 40 ? dx > 0 : e.clientX - b.left < b.width * .3; back ? prev() : go(...after()); };
st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up); st.addEventListener('contextmenu', e => e.preventDefault());
const prev = () => clip ? go(room, clip - 1) : room ? go(room - 1, R[room - 1].clips.length - 1) : go(0, 0);

const sh = $('#sheet'); sh.innerHTML = `<div class="hd"><h3>${D.sheet.h}</h3><button class="x">Закрыть</button></div>` + D.sheet.html;
const open = on => { sh.classList.toggle('on', on); $('#veil').classList.toggle('on', on); on ? (V().pause(), sh.focus()) : (V().ended || V().play().catch(() => {}), $('#info').focus({ preventScroll: true })); };
$('#info').onclick = () => open(true); $('#veil').onclick = sh.querySelector('.x').onclick = () => open(false);
sh.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { open(false); go(+b.dataset.go, 0); }));
addEventListener('keydown', e => { const on = sh.classList.contains('on'); if (e.key === 'Escape') open(false); else if (!on && e.key === 'ArrowRight') go(...after()); else if (!on && e.key === 'ArrowLeft') prev(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && !V().ended && !sh.classList.contains('on')) V().play().catch(() => {}); });
go(0, 0);
