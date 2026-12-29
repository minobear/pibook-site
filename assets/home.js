/* 首頁的互動：可以滑的手機、相似照片、搜尋示範、風格切換、前後對比、影片。
   沒有 JavaScript 時頁面一樣讀得完，只是畫面不會動。
   使用者要求減少動態效果時，不自動播放任何東西；點了、滑了才動。 */
(function (d, w) {
  var P = w.PibookLang;
  var $ = function (s, r) { return (r || d).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };
  var calm = w.matchMedia('(prefers-reduced-motion: reduce)');
  var lang = function () { return d.documentElement.getAttribute('data-lang') || 'en'; };
  var onLang = [];
  new MutationObserver(function () { onLang.forEach(function (f) { f(); }); })
    .observe(d.documentElement, { attributes: true, attributeFilter: ['data-lang'] });

  /* 只在看得到的時候做事。 */
  function seen(el, ratio, cb) {
    if (!('IntersectionObserver' in w)) { cb(true); return; }
    new IntersectionObserver(function (es) { cb(es[es.length - 1].isIntersecting); }, { threshold: ratio }).observe(el);
  }

  /* 圖片與滑桿的說明文字跟著語言換。 */
  function alts() {
    $$('[data-alts]').forEach(function (el) {
      var t = JSON.parse(el.getAttribute('data-alts'))[lang()];
      el.setAttribute(el.tagName === 'INPUT' ? 'aria-label' : 'alt', t);
    });
  }
  alts(); onLang.push(alts);

  /* ── 影片：進畫面才下載、離開就停；換語言就換那一份錄影 ── */
  var thrifty = navigator.connection && navigator.connection.saveData;
  $$('.phone[data-clip]').forEach(function (box) {
    var name = box.getAttribute('data-clip'), v = $('video', box), img = $('img', box), vis = false;
    function url(ext) { return '/assets/home/v/' + name + '_' + lang() + ext; }
    function run() {
      if (!vis || calm.matches || thrifty) { v.pause(); return; }
      if (v.getAttribute('src') !== url('.mp4')) { v.classList.remove('on'); v.src = url('.mp4'); }
      var p = v.play(); if (p && p.catch) p.catch(function () { /* 不准自動播就停在海報 */ });
    }
    v.muted = true;
    v.addEventListener('playing', function () { v.classList.add('on'); });
    function swap() { img.src = url('.webp'); v.classList.remove('on'); run(); }
    if (lang() !== 'zh-Hant') img.src = url('.webp');
    onLang.push(swap);
    seen(box, .35, function (on) { vis = on; run(); });
  });

  /* ── 可以滑的手機 ─────────────────────────────────────────────
     左滑留著、下滑丟掉、點相簿就收進去，跟 App 一樣。沒人碰的時候自己示範一遍；
     手指或滑鼠碰過一次，就完全交給他，不再自動播。 */
  (function deck() {
    var root = $('#deck'); if (!root) return;
    var stage = $('#deck-cards'), strip = $('#deck-strip'), end = $('#deck-end');
    var keepMark = $('.deck-stamp--keep'), binMark = $('.deck-stamp--bin'), bin = $('#deck-bin');
    var CARDS = [['sunset', 'mountain'], ['selfie', 'l'], ['blur', 'd'], ['latte', 'food'], ['pug', 'cat'], ['finger', 'd'], ['taipei', 'l'], ['kids', 'family']];
    var LABEL = {
      'zh-Hant': '可以滑的示範：按左方向鍵留著，按下方向鍵丟掉',
      'zh-Hans': '可以滑的示范：按左方向键留着，按下方向键丢掉',
      'en': 'Interactive demo: press the left arrow to keep, the down arrow to discard',
      'ja': '操作できるデモ。左矢印キーで残す、下矢印キーで削除予定へ',
      'ko': '직접 해 보는 데모. 왼쪽 화살표는 남기기, 아래 화살표는 삭제 예정'
    };
    var i = 0, kept = 0, gone = 0, busy = false, touched = false, vis = false, timer = 0, cards = [];
    function label() { root.setAttribute('aria-label', LABEL[lang()]); }
    label(); onLang.push(label);
    var src = function (n) { return '/assets/home/deck/' + CARDS[n][0] + '.webp'; };

    CARDS.forEach(function (_, n) {
      var t = d.createElement('i'); t.style.backgroundImage = 'url(' + src(n) + ')'; strip.appendChild(t);
    });

    function pose() {
      cards.forEach(function (c, k) {
        var n = k - i;
        if (n < 0) return;
        c.classList.toggle('top', n === 0);
        c.style.zIndex = String(5 - n);
        c.style.opacity = n > 2 ? 0 : 1;
        c.style.transform = 'translateY(' + (-n * 19) + 'px) scale(' + (1 - n * .05) + ')';
      });
      $$('i', strip).forEach(function (t, k) { t.classList.toggle('now', k === i); });
      $('#deck-n').textContent = Math.min(i + 1, CARDS.length) + ' / ' + CARDS.length;
      bin.hidden = !gone; bin.textContent = gone;
      keepMark.style.opacity = binMark.style.opacity = 0;
    }
    function start() {
      cards.forEach(function (c) { c.remove(); });
      cards = CARDS.map(function (_, n) {
        var c = new Image(); c.alt = ''; c.draggable = false; c.decoding = 'async'; c.src = src(n);
        stage.appendChild(c); return c;
      });
      i = kept = gone = 0; busy = false; end.hidden = true;
      $$('i', strip).forEach(function (t) { t.className = ''; });
      pose();
    }
    function finish() {
      $('#deck-kept').textContent = kept; $('#deck-gone').textContent = gone;
      end.hidden = false;
      if (!touched) queue(4200);
    }
    /* 記號跟著卡片走，才看得出來說的是手上這一張 */
    function marks(dx, dy) {
      keepMark.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      binMark.style.transform = 'translate(-50%,' + dy + 'px)';
      var left = Math.max(0, -dx), down = Math.max(0, dy);
      keepMark.style.opacity = left > down ? Math.min(1, left / 90) : 0;
      binMark.style.opacity = down >= left ? Math.min(1, down / 90) : 0;
    }
    /* how: 'l' 留著、'd' 丟掉、其他＝收進哪一本相簿 */
    function decide(how) {
      if (busy || i >= CARDS.length) return;
      busy = true;
      var c = cards[i], t = strip.children[i], to, ms = 300;
      if (how === 'd') { to = 'translate(0,' + 560 + 'px) rotate(3deg)'; gone++; t.classList.add('d'); marks(0, 200); }
      else if (how === 'l') { to = 'translate(-420px,20px) rotate(-14deg)'; kept++; t.classList.add('k'); marks(-200, 0); }
      else {
        var b = $('.alb[data-alb="' + how + '"]'), a = $('img', b).getBoundingClientRect(), s = stage.getBoundingClientRect();
        to = 'translate(' + (a.left + a.width / 2 - s.left - s.width / 2) + 'px,' + (a.top + a.height / 2 - s.top - s.height / 2) + 'px) scale(.08)';
        kept++; ms = 420; t.classList.add('k');
        setTimeout(function () { b.classList.add('hit'); setTimeout(function () { b.classList.remove('hit'); }, 260); }, calm.matches ? 0 : 330);
      }
      function done() {
        c.remove(); i++; busy = false; pose();
        if (i >= CARDS.length) finish(); else if (!touched) queue(900);
      }
      if (calm.matches || !c.animate) { done(); return; }
      c.style.transition = 'none';
      var album = how !== 'l' && how !== 'd';
      c.animate([{ transform: getComputedStyle(c).transform, opacity: 1 }, { transform: to, opacity: album ? .4 : 1 }],
        { duration: ms, easing: album ? 'cubic-bezier(.5,0,.3,1)' : 'cubic-bezier(.4,0,.9,.6)', fill: 'forwards' }).onfinish = done;
      if (!album) setTimeout(function () { keepMark.style.opacity = binMark.style.opacity = 0; }, ms - 90);
    }

    /* 自動示範：先慢慢拖一段讓人看懂方向，再放手 */
    function queue(ms) { clearTimeout(timer); timer = setTimeout(auto, ms); }
    function auto() {
      if (touched || !vis || calm.matches || d.hidden) return;
      if (i >= CARDS.length) { start(); queue(1300); return; }
      if (busy) return;
      var how = CARDS[i][1], c = cards[i];
      if (how !== 'l' && how !== 'd') { decide(how); return; }
      var t0 = 0, D = 620;
      requestAnimationFrame(function step(t) {
        if (touched) { pose(); return; }
        t0 = t0 || t;
        var k = Math.min(1, (t - t0) / D), e = k * k * (3 - 2 * k), dx = how === 'l' ? -112 * e : 0, dy = how === 'd' ? 104 * e : 0;
        c.style.transition = 'none';
        c.style.transform = 'translate(' + dx + 'px,' + dy + 'px) rotate(' + dx * .035 + 'deg)';
        marks(dx, dy);
        if (k < 1) requestAnimationFrame(step); else decide(how);
      });
    }
    function mine() { touched = true; clearTimeout(timer); }

    /* 手勢。觸控時往上、往右一律還給頁面捲動，只接往左與往下。 */
    var drag = null;
    function begin(x, y) { if (busy || i >= CARDS.length) return; drag = { x: x, y: y, dx: 0, dy: 0, on: false, t: Date.now() }; }
    function move(x, y, touch, ev) {
      if (!drag) return;
      var dx = x - drag.x, dy = y - drag.y;
      if (!drag.on) {
        if (Math.abs(dx) < 7 && Math.abs(dy) < 7) return;
        if (touch && dy < 0 && Math.abs(dy) > Math.abs(dx)) { drag = null; return; }
        drag.on = true; mine(); stage.classList.add('drag');
      }
      if (touch && ev.cancelable) ev.preventDefault();
      drag.dx = dx > 0 ? dx * .25 : dx; drag.dy = dy < 0 ? dy * .25 : dy;
      var c = cards[i]; c.style.transition = '';
      c.style.transform = 'translate(' + drag.dx + 'px,' + drag.dy + 'px) rotate(' + drag.dx * .035 + 'deg)';
      marks(drag.dx, drag.dy);
    }
    function finishDrag() {
      if (!drag) return;
      var g = drag; drag = null; stage.classList.remove('drag');
      if (!g.on) return;
      var fast = Date.now() - g.t < 260 ? 34 : 84;
      if (-g.dx > fast && -g.dx > g.dy) decide('l');
      else if (g.dy > fast) decide('d');
      else pose();
    }
    stage.addEventListener('touchstart', function (e) { if (e.touches.length === 1) begin(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
    stage.addEventListener('touchmove', function (e) { move(e.touches[0].clientX, e.touches[0].clientY, true, e); }, { passive: false });
    stage.addEventListener('touchend', finishDrag);
    stage.addEventListener('touchcancel', function () { drag = null; stage.classList.remove('drag'); if (!busy) pose(); });
    stage.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch' || e.button) return;
      begin(e.clientX, e.clientY); try { stage.setPointerCapture(e.pointerId); } catch (x) { /* 沒有也能拖 */ }
    });
    stage.addEventListener('pointermove', function (e) { if (e.pointerType !== 'touch') move(e.clientX, e.clientY, false, e); });
    stage.addEventListener('pointerup', function (e) { if (e.pointerType !== 'touch') finishDrag(); });
    stage.addEventListener('pointercancel', function (e) { if (e.pointerType !== 'touch') finishDrag(); });
    $$('.alb', root).forEach(function (b) {
      b.addEventListener('click', function () { mine(); decide(b.getAttribute('data-alb')); });
    });
    $('#deck-again').addEventListener('click', function () { mine(); start(); });
    root.addEventListener('keydown', function (e) {
      if (e.target !== root || !root.matches(':focus-visible')) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); mine(); decide('l'); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); mine(); decide('d'); }
    });
    start();
    seen(root, .45, function (on) { vis = on; if (on && !touched) queue(1800); else clearTimeout(timer); });
    d.addEventListener('visibilitychange', function () { if (!d.hidden && vis && !touched) queue(1200); });
  })();

  /* ── 相似照片 ── */
  (function sim() {
    var row = $('#sim'); if (!row) return;
    var go = $('#sim-do'), msg = $('#sim-done');
    go.addEventListener('click', function () { row.classList.add('done'); go.hidden = true; msg.hidden = false; $('#sim-undo').focus({ preventScroll: true }); });
    $('#sim-undo').addEventListener('click', function () { row.classList.remove('done'); go.hidden = false; msg.hidden = true; go.focus({ preventScroll: true }); });
  })();

  /* ── 搜尋示範 ─────────────────────────────────────────────────
     a＝最相關、b＝可能相關，是 App 在示範圖庫裡實際搜出來的順序。
     要改句子，請先在 App 裡搜過再寫進來。 */
  (function search() {
    var grid = $('#sgrid'); if (!grid) return;
    var ALL = '16705978 13232354 7336946 6412836 5571768 38867600 7669136 34360871 19720556 31139336 6747870 6324292 16705970 36627096 5119589 12940112 7478010 19044497 27068360 8297668 5709521 12032890 7669128 34345889 16705974 37796899 14267667 4617316 9578720 8535889 949592 20424752 11720365 39537967 30194647 4127427 132263 35995973 16705977 7972660 32058400 36713424 7780653 35689607 5506093 16652400 14651120 16642634 7669177 34533758 5865690 36787345 4881147 8794812 6147640 8298457 34470228 7114420 23495684 3693769'.split(' ');
    var Q = [
      { q: { 'zh-Hant': '台北的夜景', 'zh-Hans': '台北的夜景', en: 'Taipei at night', ja: '台北の夜景', ko: '타이베이 야경' }, a: '16705978 16705970 16705974 16705977 7478010 38867600 11720365', b: '16642634' },
      { q: { 'zh-Hant': '珍珠奶茶', 'zh-Hans': '珍珠奶茶', en: 'bubble tea', ja: 'タピオカミルクティー', ko: '버블티' }, a: '6412836 12940112 14267667', b: '' },
      { q: { 'zh-Hant': '十月的煙火', 'zh-Hans': '十月的烟花', en: 'fireworks in October', ja: '10月の花火', ko: '10월 불꽃놀이' }, a: '19720556 27068360 949592', b: '' },
      { q: { 'zh-Hant': '野餐', 'zh-Hans': '野餐', en: 'picnic', ja: 'ピクニック', ko: '피크닉' }, a: '7669136 7669128 4127427 5119589 7669177 9578720', b: '36713424 5506093' },
      { q: { 'zh-Hant': '上個月在台北喝咖啡', 'zh-Hans': '上个月在台北喝咖啡', en: 'coffee in Taipei last month', ja: '先月、台北で飲んだコーヒー', ko: '지난달 타이베이에서 마신 커피' }, a: '6747870 39537967', b: '7780653 5709521' }
    ];
    var text = $('#sq'), caret = $('.sbox .caret'), chips = $('#schips');
    var best = $('#slab-best'), maybe = $('#slab-maybe');
    var cur = -1, shown = false, typing = 0, tour = 0, vis = false, touched = false, tiles = {}, G = 6;

    ALL.forEach(function (id) {
      var im = new Image(); im.alt = ''; im.loading = 'lazy'; im.decoding = 'async';
      im.src = '/assets/home/p/' + id + '.webp'; grid.appendChild(im); tiles[id] = im;
    });
    var buttons = Q.map(function (item, n) {
      var b = d.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', function () { touched = true; clearTimeout(tour); run(n); });
      chips.appendChild(b); return b;
    });
    function words() { buttons.forEach(function (b, n) { b.textContent = Q[n].q[lang()]; }); }

    /* 格子一律用 transform 擺：平常是一整面圖庫，搜到了就把符合的移到上面放大。
       高度固定，換句子時底下的內容不會跳。結果少就放大一點，版面才不會空一大塊。 */
    function layout() {
      var W = grid.clientWidth; if (!W) return;
      var wide = W >= 760, cols = wide ? 12 : 6, rows = wide ? 5 : 8, lab = 36;
      var u = (W - G * (cols - 1)) / cols, p = u + G, base = u * 2 + G;
      grid.style.height = Math.round(rows * p - G + lab) + 'px';
      function put(id, x, y, span, op) {
        var im = tiles[id], s = u * span + G * (span - 1), k = s / base;
        im.style.width = im.style.height = base + 'px';
        im.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + k + ')';
        im.style.borderRadius = (span > 1 ? 14 : 8) / k + 'px';
        im.style.opacity = op;
      }
      function home(id, n, op, dy) { put(id, (n % cols) * p, Math.floor(n / cols) * p + (dy || 0), 1, n < cols * rows ? op : 0); }
      if (!shown) {
        ALL.forEach(function (id, n) { home(id, n, 1, lab / 2); });
        best.classList.remove('on'); maybe.classList.remove('on');
        return;
      }
      var a = Q[cur].a.split(' '), b = Q[cur].b ? Q[cur].b.split(' ') : [];
      ALL.forEach(function (id, n) { if (a.indexOf(id) < 0 && b.indexOf(id) < 0) home(id, n, 0, 40); });
      var sa = a.length <= 3 ? (wide ? 4 : 3) : 2, per = cols / sa, ra = Math.ceil(a.length / per), left = a.length % per;
      a.forEach(function (id, n) { put(id, (n % per) * sa * p, lab + Math.floor(n / per) * sa * p, sa, 1); });
      var x = 0, y = lab + ra * sa * p + 4, sb = wide ? 2 : 1;
      if (wide && left) { x = left * sa * p + (sa === 2 ? 2 * p : 0); y = (ra - 1) * sa * p + (ra > 1 ? lab : 0); }
      b.forEach(function (id, n) { put(id, x + n * sb * p, y + lab, sb, 1); });
      maybe.style.transform = 'translate(' + x + 'px,' + y + 'px)';
      $('b', best).textContent = a.length; best.classList.add('on');
      $('b', maybe).textContent = b.length; maybe.classList.toggle('on', b.length > 0);
    }
    function run(n) {
      clearTimeout(typing); cur = n;
      buttons.forEach(function (b, k) { b.setAttribute('aria-pressed', String(k === n)); });
      var s = Array.from(Q[n].q[lang()]);
      if (calm.matches) { text.textContent = s.join(''); caret.classList.add('off'); shown = true; layout(); return; }
      shown = false; layout(); caret.classList.remove('off'); text.textContent = '';
      var k = 0, gap = Math.max(38, Math.min(120, 900 / s.length));
      typing = setTimeout(function type() {
        text.textContent = s.slice(0, ++k).join('');
        if (k < s.length) { typing = setTimeout(type, gap); return; }
        typing = setTimeout(function () { shown = true; caret.classList.add('off'); layout(); if (!touched) next(5200); }, 420);
      }, 260);
    }
    function next(ms) { clearTimeout(tour); tour = setTimeout(function () { if (vis && !touched && !d.hidden) run((cur + 1) % Q.length); }, ms); }
    words(); layout();
    onLang.push(function () { words(); if (cur >= 0) { clearTimeout(typing); text.textContent = Q[cur].q[lang()]; shown = true; layout(); } });
    if ('ResizeObserver' in w) new ResizeObserver(layout).observe(grid); else w.addEventListener('resize', layout);
    seen($('.sbox'), .9, function (on) {
      vis = on || grid.getBoundingClientRect().top < w.innerHeight && grid.getBoundingClientRect().bottom > 0;
      if (on && !touched) { if (cur < 0) { if (calm.matches) run(0); else next(500); } else next(3000); }
    });
  })();

  /* ── 風格：九張照片一起換 ── */
  (function styles() {
    var box = $('#styles'), wall = $('#ed-wall'); if (!box) return;
    var tabs = $$('button', box), base = $('img', wall), at = 0, touched = false, timer = 0, vis = false;
    function img(n) {
      var im = $('img[data-style="' + n + '"]', wall);
      if (!im) { im = base.cloneNode(); im.className = ''; im.loading = 'eager'; im.setAttribute('data-style', n); im.src = '/assets/home/style/' + n + '.webp'; wall.appendChild(im); }
      return im;
    }
    function pick(k) {
      at = k;
      tabs.forEach(function (t, n) { t.setAttribute('aria-selected', String(n === k)); t.tabIndex = n === k ? 0 : -1; });
      var im = img(tabs[k].getAttribute('data-style'));
      var show = function () { if (at !== k) return; $$('img', wall).forEach(function (o) { o.classList.toggle('on', o === im); }); };
      if (im.decode) im.decode().then(show, show); else show();
      if (box.scrollWidth > box.clientWidth) box.scrollTo({ left: tabs[k].offsetLeft - 60, behavior: calm.matches ? 'auto' : 'smooth' });
    }
    tabs.forEach(function (t, k) {
      t.tabIndex = k ? -1 : 0;
      t.addEventListener('click', function () { touched = true; clearTimeout(timer); pick(k); });
    });
    box.addEventListener('keydown', function (e) {
      var step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!step) return;
      e.preventDefault(); touched = true; clearTimeout(timer);
      pick((at + step + tabs.length) % tabs.length); tabs[at].focus();
    });
    function tour(ms) { clearTimeout(timer); timer = setTimeout(function () { if (vis && !touched && !calm.matches) { pick((at + 1) % tabs.length); tour(2600); } }, ms); }
    seen(wall, .5, function (on) { vis = on; if (on) { tabs.forEach(function (t) { img(t.getAttribute('data-style')); }); if (!touched) tour(1600); } else clearTimeout(timer); });
  })();

  /* ── 前後對比 ── */
  $$('.cmp input').forEach(function (r) {
    r.addEventListener('input', function () { r.parentNode.style.setProperty('--x', r.value + '%'); });
  });

  /* ── 省空間：進畫面時那條縮下去一次 ── */
  (function bars() {
    var b = $('#bars'), done = false; if (!b) return;
    seen(b, .6, function (on) { if (on && !done) { done = true; b.classList.add('go'); } });
  })();

  /* 頁首的「下載」：手機上直接開那支手機的商店，電腦上捲到頁尾的兩顆徽章。 */
  (function store() {
    var ua = navigator.userAgent, a = $('.site-get'); if (!a) return;
    if (/iPhone|iPod/.test(ua)) a.href = 'https://apps.apple.com/app/id6806170678';
    else if (/Android/.test(ua)) a.href = 'https://play.google.com/store/apps/details?id=com.minobear.pibook';
  })();
})(document, window);
