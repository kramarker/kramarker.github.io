/* Signal Path: progressive enhancement for the portfolio.
   Everything here is optional; the page is complete without it. */
(function () {
  'use strict';
  var doc = document;
  var reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function $(s, r) { return (r || doc).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); }
  function safe(name, fn) { try { fn(); } catch (e) { if (window.console) console.error('[site] ' + name, e); } }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var MINUS = '\u2212';
  function pct(v, d) { d = d == null ? 1 : d; var k = Math.pow(10, d), s = (Math.round(Math.abs(v) * k + 1e-9) / k).toFixed(d) + '%'; return v < 0 ? MINUS + s : s; }
  function num(v) { return Math.round(v).toLocaleString('en-US'); }

  /* ---------------------------------------------------------- reveal */
  safe('reveal', function () {
    var els = $$('.reveal');
    if (!('IntersectionObserver' in window) || reduceMotion) { els.forEach(function (e) { e.classList.add('in'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.04 });
    els.forEach(function (e) { io.observe(e); });
    // Safety net: never leave content invisible.
    setTimeout(function () { els.forEach(function (e) { e.classList.add('in'); }); }, 4000);
  });

  /* ---------------------------------------------------------- hero probe */
  safe('hero', function () {
    var out = $('#readout-text'); if (!out) return;
    var coarse = matchMedia('(pointer: coarse)').matches;
    var idle = coarse ? 'Tap a component to jump to its project.' : 'Hover or tab to a component to probe it; select it to open the project.';
    out.textContent = idle;
    var nodes = $$('.schematic .node');
    function show(n) {
      nodes.forEach(function (m) { m.classList.toggle('on', m === n); });
      var parts = n.getAttribute('data-readout').split('|');
      out.innerHTML = '<b>' + esc(parts[0]) + '</b> &nbsp;' + esc(parts[1]);
    }
    function clear() { nodes.forEach(function (m) { m.classList.remove('on'); }); out.textContent = idle; }
    nodes.forEach(function (n) {
      n.addEventListener('mouseenter', function () { show(n); });
      n.addEventListener('focus', function () { show(n); });
      n.addEventListener('mouseleave', clear);
      n.addEventListener('blur', clear);
    });
    if (reduceMotion) $$('.sch-pulse').forEach(function (p) { p.parentNode.removeChild(p); });
  });

  /* ---------------------------------------------------------- filters */
  var status = doc.createElement('p');
  status.className = 'sr-only'; status.setAttribute('aria-live', 'polite');
  doc.body.appendChild(status);
  function setFilter(f) {
    $$('.filters .chip').forEach(function (c) { c.setAttribute('aria-pressed', String(c.getAttribute('data-filter') === f)); });
    var shown = 0;
    $$('.chapter').forEach(function (ch) { var on = f === 'all' || ch.getAttribute('data-domain') === f; ch.hidden = !on; if (on) { shown++; ch.classList.add('in'); } });
    $$('.index tbody tr').forEach(function (tr) { tr.hidden = !(f === 'all' || tr.getAttribute('data-domain') === f); });
    status.textContent = f === 'all' ? 'Showing all projects' : 'Showing ' + f + ' projects';
    doc.dispatchEvent(new Event('layoutchange'));
  }
  safe('filters', function () {
    $$('.filters .chip').forEach(function (c) { c.addEventListener('click', function () { setFilter(c.getAttribute('data-filter')); }); });
    $$('.index tbody tr').forEach(function (tr) {
      tr.addEventListener('click', function (e) {
        if (e.target.closest('a')) return;
        var a = tr.querySelector('a'); if (a) a.click();
      });
    });
    // Any in-page link to a filtered-out chapter resets the filter first.
    doc.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a) return;
      var t = doc.getElementById(a.getAttribute('href').slice(1)); if (!t) return;
      var ch = t.closest('.chapter'); if (ch && ch.hidden) setFilter('all');
    }, true);
  });

  /* ---------------------------------------------------------- rail */
  safe('rail', function () {
    var rail = $('.rail'); if (!rail) return;
    var links = $$('a', rail), fill = $('.fill', rail);
    var secs = links.map(function (a) { return doc.getElementById(a.getAttribute('data-rail')); });
    var ticking = false;
    function update() {
      ticking = false;
      if (getComputedStyle(rail).display === 'none') return;
      var probe = innerHeight * 0.4, idx = -1, t = 0;
      for (var i = 0; i < secs.length; i++) {
        if (!secs[i] || secs[i].offsetParent === null) continue;
        var top = secs[i].getBoundingClientRect().top;
        if (top <= probe) { idx = i; }
      }
      var rt = rail.getBoundingClientRect().top;
      var dots = links.map(function (a) { var r = a.firstElementChild.getBoundingClientRect(); return r.top - rt + r.height / 2; });
      var base = 10;
      if (idx >= 0 && idx < secs.length - 1 && secs[idx + 1]) {
        var a0 = secs[idx].getBoundingClientRect().top, a1 = secs[idx + 1].getBoundingClientRect().top;
        t = Math.max(0, Math.min(1, (probe - a0) / Math.max(1, a1 - a0)));
      }
      var h = idx < 0 ? 0 : (dots[idx] - base) + t * ((dots[Math.min(idx + 1, dots.length - 1)]) - dots[idx]);
      fill.style.height = Math.max(0, h) + 'px';
      links.forEach(function (a, i) { a.classList.toggle('on', i === idx); if (i === idx) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    }
    function req() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
    addEventListener('scroll', req, { passive: true });
    addEventListener('resize', req);
    doc.addEventListener('layoutchange', req);
    update();
  });

  /* ---------------------------------------------------------- tabs (ARIA tablist) */
  safe('tabs', function () {
    $$('[role="tablist"]').forEach(function (list) {
      var tabs = $$('[role="tab"]', list);
      function select(tab, focus) {
        tabs.forEach(function (t) {
          var on = t === tab;
          t.setAttribute('aria-selected', String(on));
          t.tabIndex = on ? 0 : -1;
          var p = doc.getElementById(t.getAttribute('aria-controls')); if (p) p.hidden = !on;
        });
        if (focus) tab.focus();
        doc.dispatchEvent(new Event('layoutchange'));
      }
      tabs.forEach(function (t, i) {
        t.addEventListener('click', function () { select(t, false); });
        t.addEventListener('keydown', function (e) {
          var k = e.key, j = null;
          if (k === 'ArrowRight') j = (i + 1) % tabs.length;
          else if (k === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
          else if (k === 'Home') j = 0; else if (k === 'End') j = tabs.length - 1;
          if (j !== null) { e.preventDefault(); select(tabs[j], true); }
        });
      });
    });
  });

  /* toggle groups (aria-pressed) */
  function toggleGroup(btns, attr, cb) {
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        btns.forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
        cb(b.getAttribute(attr));
      });
    });
  }

  /* ---------------------------------------------------------- FPGA signal path */
  var BLK = {
    usb: ['USB keyboard · MAX3421E', 'Course-provided driver (Lab 6.2) · integrated by me',
      '<p>Keyboard input comes in through the MAX3421E USB host chip and the course\u2019s driver. I wired it into the game loop and debugged it on the board; I didn\u2019t write the driver.</p>'],
    cpu: ['MicroBlaze · game.c', 'My first playable version · later extended (AI-assisted) · Xilinx MicroBlaze IP',
      '<p>A soft processor at 100 MHz runs the whole game in C. The main loop polls the renderer\u2019s frame counter, runs one <code>game_step()</code> per video frame, packs the state into registers and writes them with <code>Xil_Out32</code>.</p><p><code>game.c</code> includes only the register header, so the same file compiles on a PC for the 168 host-side checks.</p>'],
    axi: ['AXI4-Lite register file', 'My interface design · 48-register layout formalized with AI assistance · built on the course Lab 7.2 AXI template',
      '<p>One address range at <code>0x44A00000</code> holds the text VRAM, the palette and 48 game registers: player, bullets, the 64-bit alien mask, bosses, effects, score and theme.</p><p>Extending my Lab 7.2 text-controller IP reused a working AXI slave instead of adding a new peripheral.</p>',
      '111-check AXI register testbench in xsim'],
    commit: ['COMMIT + shadow registers', 'My design',
      '<p>The CPU writes COMMIT last. At the start of vertical blank the pixel domain copies all 48 registers at once, so each frame is drawn from one consistent state and never from a half-written update.</p><p>The 25 MHz pixel clock is derived from the 100 MHz AXI clock, so the copy is a timed path between related clocks, not an asynchronous crossing.</p>',
      '100 MHz → 25 MHz · one copy per frame'],
    render: ['Sprite renderer', 'My original si_sprite_renderer.sv · larger renderer later AI-assisted',
      '<p>Races the beam: for every pixel it decides what is there (an alien from the formation mask, the player, bullets, bosses or effects) and overlays the text layer. It works at 25 MHz with no framebuffer, one pixel every 40 ns.</p><p>Simulation caught a 10-bit overflow that drew stray diagonals in the warp-ring effect before it reached the board.</p>',
      '640 × 480 @ 60 Hz · ≈18.4 M pixels/s'],
    bg: ['Procedural backdrops + audio', 'AI-assisted · gameplay sound design mine',
      '<p>13 procedural backgrounds are computed per pixel from the beam position and the frame counter, so they cost no memory.</p><p>A hardware synthesizer drives a sigma-delta DAC for the sound effects. Audio leaves through its own output, not HDMI.</p>',
      'Audio testbench: 9 checks'],
    hdmi: ['HDMI transmitter', 'Third-party: RealDigital hdmi_tx (BSD-3) · course VGA timing',
      '<p>The course VGA controller generates 640 × 480 @ 60 Hz timing at 25 MHz, and RealDigital\u2019s <code>hdmi_tx</code> IP encodes it for the Urbana board\u2019s HDMI port.</p><p>The frame counter driven by vertical sync is also the game\u2019s clock.</p>']
  };
  safe('fpga', function () {
    var det = $('#blk-detail'); if (!det) return;
    var blks = $$('.path .blk');
    function sel(b) {
      blks.forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
      var d = BLK[b.getAttribute('data-blk')];
      det.innerHTML = '<h4>' + esc(d[0]) + '</h4><p class="prov">' + esc(d[1]) + '</p>' + d[2] + (d[3] ? '<p class="clk">' + esc(d[3]) + '</p>' : '');
    }
    blks.forEach(function (b, i) {
      b.addEventListener('click', function () { sel(b); });
      b.addEventListener('keydown', function (e) {
        var j = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = Math.min(blks.length - 1, i + 1);
        if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = Math.max(0, i - 1);
        if (j !== null) { e.preventDefault(); blks[j].focus(); sel(blks[j]); }
      });
    });
  });

  /* ---------------------------------------------------------- frame viewer */
  var FRAMES = [
    ['sim_title', 'Title screen', 'Simulated frame: the title screen'],
    ['sim_wave3_battle', 'Wave 3 battle', 'Simulated frame: wave 3 battle with the alien formation and the player ship'],
    ['sim_boss2_beam', 'Boss 2 beam attack', 'Simulated frame: the second boss firing its beam'],
    ['sim_wave7', 'Wave 7', 'Simulated frame: wave 7 with a different formation and background'],
    ['sim_boss3', 'Final boss', 'Simulated frame: the final boss encounter'],
    ['sim_pause', 'Pause menu', 'Simulated frame: the pause menu']
  ];
  safe('frames', function () {
    var img = $('#frame-img'); if (!img) return;
    var cap = $('#frame-cap'), n = $('#frame-n'), thumbs = $$('.thumbs button'), cur = 1;
    function go(i) {
      cur = (i + FRAMES.length) % FRAMES.length;
      var f = FRAMES[cur];
      img.src = 'img/frames/' + f[0] + '.png'; img.alt = f[2];
      cap.innerHTML = '<b>' + esc(f[1]) + '</b>: a real game state from <code>game.c</code>, rendered by the RTL.';
      n.textContent = (cur + 1) + ' / ' + FRAMES.length;
      thumbs.forEach(function (t, k) { if (k === cur) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current'); });
    }
    $('.screen .prev').addEventListener('click', function () { go(cur - 1); });
    $('.screen .next').addEventListener('click', function () { go(cur + 1); });
    thumbs.forEach(function (t) { t.addEventListener('click', function () { go(+t.getAttribute('data-i')); }); });
    var scr = $('.screen'); scr.tabIndex = 0; scr.setAttribute('aria-label', 'Frame viewer; use the left and right arrow keys');
    scr.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); }
    });
    var x0 = null;
    scr.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    scr.addEventListener('touchend', function (e) {
      if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) go(cur + (dx < 0 ? 1 : -1));
    });
  });

  /* ---------------------------------------------------------- charts */
  var SVGNS = 'http://www.w3.org/2000/svg';
  function tipFor(box) {
    var t = box.querySelector('.tip');
    if (!t) { t = doc.createElement('div'); t.className = 'tip'; t.setAttribute('aria-hidden', 'true'); box.appendChild(t); }
    return t;
  }
  function showTip(box, html, x, y) { var t = tipFor(box); t.innerHTML = html; t.style.left = x + 'px'; t.style.top = y + 'px'; t.classList.add('on');
    // keep inside the box
    var bw = box.clientWidth, tw = t.offsetWidth, l = Math.max(tw / 2 + 2, Math.min(bw - tw / 2 - 2, x)); t.style.left = l + 'px'; }
  function hideTip(box) { var t = box.querySelector('.tip'); if (t) t.classList.remove('on'); }
  function niceStep(range, target) {
    var raw = range / target, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
    return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p;
  }
  // Bar with a rounded data end, anchored square to the baseline.
  function barPath(x, w, y0, y1, r) {
    var h = Math.abs(y1 - y0); r = Math.min(r, w / 2, h);
    if (h < 0.5) return '';
    if (y1 < y0) { // grows up
      return 'M' + x + ',' + y0 + 'V' + (y1 + r) + 'Q' + x + ',' + y1 + ' ' + (x + r) + ',' + y1 + 'H' + (x + w - r) + 'Q' + (x + w) + ',' + y1 + ' ' + (x + w) + ',' + (y1 + r) + 'V' + y0 + 'Z';
    }
    return 'M' + x + ',' + y0 + 'V' + (y1 - r) + 'Q' + x + ',' + y1 + ' ' + (x + r) + ',' + y1 + 'H' + (x + w - r) + 'Q' + (x + w) + ',' + y1 + ' ' + (x + w) + ',' + (y1 - r) + 'V' + y0 + 'Z';
  }
  function mount(box, w, h, inner) {
    box.innerHTML = '<svg xmlns="' + SVGNS + '" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" aria-hidden="true">' + inner + '</svg>';
  }
  function bindBands(box, cb) {
    var bands = $$('.band', box);
    function on(e) {
      var b = e.currentTarget, i = +b.getAttribute('data-i');
      bands.forEach(function (o) { o.classList.toggle('on', o === b); });
      var r = box.getBoundingClientRect(), br = b.getBoundingClientRect();
      var html = cb(i);
      showTip(box, html, br.left - r.left + br.width / 2, Math.max(28, (e.clientY || br.top + 20) - r.top));
    }
    function off() { bands.forEach(function (o) { o.classList.remove('on'); }); hideTip(box); }
    bands.forEach(function (b) { b.addEventListener('mousemove', on); b.addEventListener('mouseenter', on); b.addEventListener('mouseleave', off); b.addEventListener('touchstart', on, { passive: true }); });
  }
  var charts = [];
  function chart(el, render) { if (!el) return null; var c = { el: el, render: render, w: 0 }; charts.push(c); return c; }
  function drawAll(force) {
    charts.forEach(function (c) {
      if (c.el.offsetParent === null) return; // hidden
      var w = Math.round(c.el.clientWidth);
      if (!force && w === c.w) return;
      c.w = w; if (w > 0) c.render(w);
    });
  }

  /* --- walk-forward folds --- */
  var Q = ["Q2'23", "Q3'23", "Q4'23", "Q1'24", "Q2'24", "Q3'24", "Q4'24", "Q1'25", "Q2'25", "Q3'25", "Q4'25"];
  var FOLDS = {
    SPY: { s: [7.49, -3.09, 0.92, 10.09, 5.34, 4.72, 3.69, -4.16, 8.2, 8.01, 2.29], b: [9.56, -1.84, 11.69, 9.88, 4.78, 5.53, 2.87, -3.74, 11.1, 7.31, 2.39],
      wd: ['10/50', '30/150', '30/150', '30/200', '30/200', '15/200', '15/200', '30/100', '20/200', '20/200', '20/200'],
      sum: { sh: 1.3758, bsh: 1.4336, dd: -10.22, bdd: -18.76, tr: 51.67, btr: 76.4, ahead: 4, pairs: 6 } },
    QQQ: { s: [15.29, -3.05, 14.98, 8.68, 9.32, 0.27, 7.2, -6.44, 6.0, 9.75, 1.68], b: [16.5, -1.45, 15.18, 8.32, 8.48, 1.42, 5.81, -7.52, 16.95, 9.03, 1.35],
      wd: ['10/50', '15/200', '15/200', '15/200', '20/200', '20/200', '20/200', '20/200', '30/150', '15/200', '15/200'],
      sum: { sh: 1.4096, bsh: 1.3698, dd: -13.56, bdd: -22.77, tr: 81.63, btr: 99.29, ahead: 6, pairs: 4 } },
    AAPL: { s: [16.82, -8.43, 4.65, -3.63, 18.65, 0.43, 7.01, -8.03, -0.82, 22.98, 5.03], b: [18.09, -9.85, 13.56, -12.05, 27.65, 7.62, 8.36, -11.13, -4.49, 20.54, 5.5],
      wd: ['10/50', '10/50', '15/50', '15/50', '15/50', '15/50', '15/50', '30/50', '30/50', '30/50', '30/50'],
      sum: { sh: 1.1257, bsh: 0.8843, dd: -14.13, bdd: -33.36, tr: 62.07, btr: 70.85, ahead: 5, pairs: 3 } }
  };
  var tk = 'SPY';
  safe('folds', function () {
    var el = $('#chart-folds'); if (!el) return;
    var c = chart(el, function (W) {
      var d = FOLDS[tk], H = W < 480 ? 230 : 260, m = { l: 40, r: 6, t: 14, b: 26 };
      var all = d.s.concat(d.b, [0]);
      var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all);
      var step = niceStep(hi - lo, 5); lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
      var y = function (v) { return m.t + (hi - v) / (hi - lo) * (H - m.t - m.b); };
      var pw = W - m.l - m.r, band = pw / 11, bw = Math.max(3, Math.min(16, (band - 8) / 2 - 1));
      var g = '';
      for (var v = lo; v <= hi + 1e-9; v += step) {
        g += '<line class="' + (Math.abs(v) < 1e-9 ? 'zero' : 'grid') + '" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + y(v).toFixed(1) + '" y2="' + y(v).toFixed(1) + '"/>';
        g += '<text class="tick" x="' + (m.l - 6) + '" y="' + (y(v) + 3.5).toFixed(1) + '" text-anchor="end">' + (v < 0 ? MINUS : '') + Math.abs(v) + '%</text>';
      }
      var bars = '', labs = '', hits = '', every = band < 34 ? 2 : 1;
      for (var i = 0; i < 11; i++) {
        var cx = m.l + band * i + band / 2, y0 = y(0);
        bars += '<path class="s1" d="' + barPath(cx - bw - 1, bw, y0, y(d.s[i]), 4) + '"/>';
        bars += '<path class="s2" d="' + barPath(cx + 1, bw, y0, y(d.b[i]), 4) + '"/>';
        if (i % every === 0) labs += '<text class="tick" x="' + cx.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + Q[i] + '</text>';
        hits += '<rect class="band" data-i="' + i + '" x="' + (m.l + band * i).toFixed(1) + '" y="' + m.t + '" width="' + band.toFixed(1) + '" height="' + (H - m.t - m.b) + '"/>';
      }
      mount(el, W, H, g + hits + bars + labs);
      // bars must not swallow hover: put bands on top but transparent
      var svg = el.querySelector('svg'); $$('.band', svg).forEach(function (b) { svg.appendChild(b); });
      bindBands(el, function (i) {
        return '<b>' + Q[i] + '</b> · ' + tk + ' · windows ' + d.wd[i] + '<br><span class="sw" style="background:var(--s1)"></span>Strategy ' + pct(d.s[i], 2) +
          '<br><span class="sw" style="background:var(--s2)"></span>Buy-and-hold ' + pct(d.b[i], 2);
      });
    });
    function tiles() {
      var s = FOLDS[tk].sum, t = $$('#folds-tiles .tile');
      t[0].querySelector('.n').textContent = s.sh.toFixed(2); t[0].querySelector('.c').textContent = 'vs ' + s.bsh.toFixed(2) + ' buy-and-hold';
      t[1].querySelector('.n').textContent = pct(s.dd); t[1].querySelector('.c').textContent = 'vs ' + pct(s.bdd);
      t[2].querySelector('.n').textContent = s.ahead + ' / 11'; t[2].querySelector('.c').textContent = s.pairs + ' different window pairs';
      var d = FOLDS[tk], rows = '';
      for (var i = 0; i < 11; i++) rows += '<tr><td>' + Q[i] + '</td><td>' + d.wd[i] + '</td><td>' + pct(d.s[i], 2) + '</td><td>' + pct(d.b[i], 2) + '</td></tr>';
      $('#folds-tbody').innerHTML = rows; $('#folds-table-l').textContent = 'Data table (' + tk + ')';
      $('#folds-total').textContent = tk + ' total out-of-sample return: ' + pct(s.tr) + ' vs ' + pct(s.btr) + ' buy-and-hold, 11 quarters from Mar 2023 to Jan 2026.';
    }
    toggleGroup($$('[data-tk]'), 'data-tk', function (v) { tk = v; tiles(); c.render(el.clientWidth); });
    tiles();
  });

  /* --- risk dot plot --- */
  var RISK = [
    { n: 'Gaussian', v5: -12.93, c5: -17.95, v1: -20.89, c1: -24.54 },
    { n: 'Student-t (df 5)', v5: -13.06, c5: -18.06, v1: -20.65, c1: -25.25 },
    { n: 'Block bootstrap', v5: -13.69, c5: -19.54, v1: -23.65, c1: -28.33 },
    { n: 'Stressed vol.', v5: -34.91, c5: -41.82, v1: -46.34, c1: -51.12 }
  ];
  var lvl = '1';
  safe('risk', function () {
    var el = $('#chart-risk'); if (!el) return;
    var c = chart(el, function (W) {
      var lw = W < 420 ? 96 : 122, m = { l: lw, r: 14, t: 8, b: 26 }, rh = 46, H = m.t + m.b + rh * RISK.length;
      var lo = -60, hi = 0, x = function (v) { return m.l + (v - lo) / (hi - lo) * (W - m.l - m.r); };
      var g = '';
      for (var v = lo; v <= hi; v += (W < 420 ? 20 : 10)) {
        g += '<line class="' + (v === 0 ? 'zero' : 'grid') + '" y1="' + m.t + '" y2="' + (H - m.b) + '" x1="' + x(v).toFixed(1) + '" x2="' + x(v).toFixed(1) + '"/>';
        g += '<text class="tick" y="' + (H - 8) + '" x="' + x(v).toFixed(1) + '" text-anchor="middle">' + (v < 0 ? MINUS : '') + Math.abs(v) + '%</text>';
      }
      var marks = '', hits = '';
      RISK.forEach(function (r, i) {
        var cy = m.t + rh * i + rh / 2, va = lvl === '1' ? r.v1 : r.v5, cv = lvl === '1' ? r.c1 : r.c5;
        marks += '<text class="lab" x="0" y="' + (cy + 4) + '">' + esc(r.n) + '</text>';
        marks += '<line class="conn" x1="' + x(cv).toFixed(1) + '" x2="' + x(va).toFixed(1) + '" y1="' + cy + '" y2="' + cy + '"/>';
        marks += '<circle class="s2" cx="' + x(cv).toFixed(1) + '" cy="' + cy + '" r="6" stroke="var(--card)" stroke-width="2"/>';
        marks += '<circle class="s1" cx="' + x(va).toFixed(1) + '" cy="' + cy + '" r="6" stroke="var(--card)" stroke-width="2"/>';
        marks += '<text class="tick" x="' + (x(cv) - 10).toFixed(1) + '" y="' + (cy + 4) + '" text-anchor="end">' + pct(cv) + '</text>';
        marks += '<text class="tick" x="' + (x(va) + 10).toFixed(1) + '" y="' + (cy + 4) + '">' + pct(va) + '</text>';
        hits += '<rect class="band" data-i="' + i + '" x="0" y="' + (m.t + rh * i) + '" width="' + W + '" height="' + rh + '"/>';
      });
      mount(el, W, H, g + marks + hits);
      bindBands(el, function (i) {
        var r = RISK[i], va = lvl === '1' ? r.v1 : r.v5, cv = lvl === '1' ? r.c1 : r.c5;
        return '<b>' + esc(r.n) + '</b> · ' + lvl + '% tail, 1 year<br><span class="sw" style="background:var(--s1)"></span>VaR ' + pct(va, 2) + '<br><span class="sw" style="background:var(--s2)"></span>CVaR ' + pct(cv, 2);
      });
    });
    toggleGroup($$('[data-lvl]'), 'data-lvl', function (v) { lvl = v; c.render(el.clientWidth); });
  });

  /* --- temperature bands --- */
  var TEMP = [
    { b: 'Below 0 °C', s: '< 0 °C', d: 11, r: 2262, c: 17.8 }, { b: '0–10 °C', s: '0–10', d: 67, r: 6683, c: 20.8 },
    { b: '10–20 °C', s: '10–20', d: 74, r: 12931, c: 30.1 }, { b: '20–28 °C', s: '20–28', d: 109, r: 20968, c: 38.6 },
    { b: '28 °C and up', s: '≥ 28 °C', d: 74, r: 24747, c: 42.3 }];
  var metric = 'rides';
  safe('temp', function () {
    var el = $('#chart-temp'); if (!el) return;
    var c = chart(el, function (W) {
      var H = W < 480 ? 230 : 250, m = { l: 46, r: 6, t: 22, b: 40 };
      var hi = metric === 'rides' ? 25000 : 50, step = metric === 'rides' ? 5000 : 10;
      var y = function (v) { return m.t + (hi - v) / hi * (H - m.t - m.b); };
      var band = (W - m.l - m.r) / TEMP.length, bw = Math.min(64, band * 0.58), g = '', bars = '', hits = '';
      for (var v = 0; v <= hi; v += step) {
        g += '<line class="' + (v === 0 ? 'zero' : 'grid') + '" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + y(v) + '" y2="' + y(v) + '"/>';
        g += '<text class="tick" x="' + (m.l - 6) + '" y="' + (y(v) + 3.5) + '" text-anchor="end">' + (metric === 'rides' ? (v ? (v / 1000) + 'k' : '0') : v + '%') + '</text>';
      }
      TEMP.forEach(function (t, i) {
        var val = metric === 'rides' ? t.r : t.c, cx = m.l + band * i + band / 2;
        bars += '<path class="s1" d="' + barPath(cx - bw / 2, bw, y(0), y(val), 4) + '"/>';
        bars += '<text class="lab" x="' + cx + '" y="' + (y(val) - 6) + '" text-anchor="middle">' + (metric === 'rides' ? num(val) : val.toFixed(1) + '%') + '</text>';
        bars += '<text class="tick" x="' + cx + '" y="' + (H - 22) + '" text-anchor="middle" style="fill:var(--ink-2)">' + t.s + '</text>';
        bars += '<text class="tick" x="' + cx + '" y="' + (H - 8) + '" text-anchor="middle">' + t.d + ' days</text>';
        hits += '<rect class="band" data-i="' + i + '" x="' + (m.l + band * i) + '" y="' + m.t + '" width="' + band + '" height="' + (H - m.t - m.b) + '"/>';
      });
      mount(el, W, H, g + hits + bars);
      var svg = el.querySelector('svg'); $$('.band', svg).forEach(function (b) { svg.appendChild(b); });
      bindBands(el, function (i) {
        var t = TEMP[i];
        return '<b>Daily high ' + t.b + '</b> · ' + t.d + ' days<br>' + num(t.r) + ' rides/day on average<br>Casual riders: ' + t.c.toFixed(1) + '%';
      });
    });
    toggleGroup($$('[data-metric]'), 'data-metric', function (v) {
      metric = v; $('#temp-metric-l').textContent = v === 'rides' ? 'Average rides per day' : 'Share of rides by casual (non-member) riders';
      el.setAttribute('aria-label', v === 'rides' ? 'Bar chart of average daily rides by daily high temperature band' : 'Bar chart of casual-rider share by daily high temperature band');
      c.render(el.clientWidth);
    });
  });

  safe('charts', function () {
    drawAll(true);
    var rt; addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { drawAll(false); }, 120); });
    doc.addEventListener('layoutchange', function () { drawAll(false); });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { drawAll(true); });
  });
})();
