/* Anonymous visit statistics (see footer). One record per page view: page, referrer,
   active reading time, scroll depth, sections seen, and clicks on CV / paper / code links.
   No cookies. Skipped when the browser sends Do Not Track or Global Privacy Control.
   Owner opt-out: open any page with ?notrack=1 (undo with ?notrack=0). */
(function () {
  var E = 'https://site-visits.mattwang123.workers.dev';
  if (location.hostname !== 'mattwang123.github.io' || !navigator.sendBeacon) return;
  try {
    var q = new URLSearchParams(location.search).get('notrack');
    if (q === '1') localStorage.setItem('notrack', '1');
    if (q === '0') localStorage.removeItem('notrack');
    if (localStorage.getItem('notrack') === '1') return;
  } catch (e) {}
  if (navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl) return;

  var id = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
  function send(path, data) { data.v = id; try { navigator.sendBeacon(E + path, JSON.stringify(data)); } catch (e) {} }

  send('/hit', { p: location.pathname + location.search, r: document.referrer, w: screen.width });

  /* active time: page visible and some activity in the last 30 s */
  var active = 0, last = Date.now(), lastAct = Date.now(), IDLE = 30000;
  function tick() {
    var now = Date.now();
    if (document.visibilityState === 'visible' && now - lastAct < IDLE) active += Math.min(now - last, IDLE);
    last = now;
  }
  ['mousemove', 'keydown', 'scroll', 'touchstart', 'click', 'wheel'].forEach(function (ev) {
    addEventListener(ev, function () { tick(); lastAct = Date.now(); }, { passive: true });
  });
  setInterval(tick, 5000);

  /* scroll depth and sections seen */
  var maxScroll = 0, seen = [];
  function sc() {
    var h = document.documentElement.scrollHeight - innerHeight;
    var p = h > 0 ? Math.round(100 * scrollY / h) : 100;
    if (p > maxScroll) maxScroll = Math.min(p, 100);
  }
  addEventListener('scroll', sc, { passive: true }); sc();
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting && e.target.id && seen.indexOf(e.target.id) < 0) seen.push(e.target.id); });
    }, { threshold: 0.35 });
    document.querySelectorAll('section[id], li.pub[id]').forEach(function (el) { io.observe(el); });
  }

  /* clicks worth knowing about */
  function kind(h) {
    if (/Hexuan_Wang_CV\.pdf/i.test(h)) return 'cv';
    if (/arxiv\.org/.test(h)) return 'paper';
    if (/render-attribution\.github\.io/.test(h)) return 'project';
    if (/huggingface\.co/.test(h)) return 'models';
    if (/github\.com/.test(h)) return 'code';
    if (/scholar\.google/.test(h)) return 'scholar';
    if (/^mailto:/.test(h)) return 'email';
    if (/publications\//.test(h)) return 'overview';
    return null;
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('a[href], .peek-trigger');
    if (!t) return;
    if (t.classList.contains('peek-trigger')) { send('/ev', { k: 'peek', t: t.textContent.trim() }); return; }
    var h = t.getAttribute('href'), k = kind(h);
    if (k) send('/ev', { k: k, t: h.slice(0, 300) });
  }, true);

  /* send totals whenever the page is hidden or left (the server keeps the maximum) */
  function end() { tick(); send('/end', { a: active, s: maxScroll, sec: seen }); }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') end(); });
  addEventListener('pagehide', end);
})();
