/* Anonymous visit statistics. One record per page view: page, referrer,
   active reading time (also per homepage section and paper), scroll depth, and link clicks.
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

  /* active time: page visible and some activity in the last 30 s.
     Each active slice is also credited to the section (and paper) at the reading line. */
  var active = 0, last = Date.now(), lastAct = Date.now(), IDLE = 30000, bySec = {};
  var secs = [].slice.call(document.querySelectorAll('section[id]'));
  var PUBKEY = { 'pub-chrononauts': 'chrononauts', 'pub-pixel': 'pixel', 'pub-scitarc': 'scitarc', 'pub-citation': 'citation' };
  function where() {
    var y = innerHeight * 0.4, k = null;
    for (var i = 0; i < secs.length; i++) {
      var r = secs[i].getBoundingClientRect();
      if (r.top <= y && r.bottom > y) { k = secs[i].id; break; }
    }
    if (k === 'publications') {
      var pubs = secs[i].querySelectorAll('li.pub[id]');
      for (var j = 0; j < pubs.length; j++) {
        var b = pubs[j].getBoundingClientRect();
        if (b.top <= y && b.bottom > y) { k += ':' + (PUBKEY[pubs[j].id] || pubs[j].id.replace(/^pub-/, '')); break; }
      }
    }
    return k;
  }
  function tick() {
    var now = Date.now();
    if (document.visibilityState === 'visible' && now - lastAct < IDLE) {
      var d = Math.min(now - last, IDLE);
      active += d;
      var k = secs.length ? where() : null;
      if (k) bySec[k] = (bySec[k] || 0) + d;
    }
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
    if (/^#/.test(h)) return 'nav';
    return 'link';
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('a[href], .peek-trigger, .more-btn');
    if (!t) return;
    if (t.classList.contains('peek-trigger')) { send('/ev', { k: 'peek', t: t.textContent.trim() }); return; }
    if (t.classList.contains('more-btn')) { send('/ev', { k: 'news-more', t: t.textContent.trim() }); return; }
    var h = t.getAttribute('href'), txt = (t.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    send('/ev', { k: kind(h), t: (h + (txt ? ' | ' + txt : '')).slice(0, 300) });
  }, true);

  /* send totals whenever the page is hidden or left (the server keeps the latest, largest snapshot) */
  function end() { tick(); send('/end', { a: active, s: maxScroll, sec: seen, t: bySec }); }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') end(); });
  addEventListener('pagehide', end);
})();
