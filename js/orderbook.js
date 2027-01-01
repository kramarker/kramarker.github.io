/* Illustrative order book: a small JavaScript re-implementation of lob-engine's
   matching rules (price-time priority, partial fills, cancels, MARKET, GTC/IOC/FOK)
   that prints the lob_gateway response format. It is NOT the C++ engine. */
(function () {
  'use strict';
  var root = document.getElementById('ob'); if (!root) return;
  var ladder = document.getElementById('ladder'), logEl = document.getElementById('ob-log'), form = document.getElementById('ob-form');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var book, used, nextId, flash;

  var SEED = [
    ['SELL', 103, 6], ['SELL', 102, 4], ['SELL', 101, 5], ['SELL', 101, 3],
    ['BUY', 99, 4], ['BUY', 99, 2], ['BUY', 98, 5], ['BUY', 97, 3]
  ];

  function reset(quiet) {
    book = { BUY: {}, SELL: {} }; used = {}; nextId = 1; flash = {};
    if (!quiet) logEl.innerHTML = '';
    SEED.forEach(function (s) { var id = nextId++; used[id] = true; rest(s[0], s[1], id, s[2]); });
    if (!quiet) line('# book reset: 8 resting orders (ids 1–8)', 'in');
    render();
  }
  function rest(side, px, id, qty) { (book[side][px] = book[side][px] || []).push({ id: id, qty: qty }); }
  function levels(side) {
    return Object.keys(book[side]).map(Number).filter(function (p) { return book[side][p].length; })
      .sort(function (a, b) { return side === 'BUY' ? b - a : a - b; });
  }
  function crosses(side, type, px, level) { return type === 'MARKET' || (side === 'BUY' ? level <= px : level >= px); }
  function available(side, type, px) {
    var opp = side === 'BUY' ? 'SELL' : 'BUY', tot = 0;
    levels(opp).forEach(function (l) { if (crosses(side, type, px, l)) book[opp][l].forEach(function (o) { tot += o.qty; }); });
    return tot;
  }
  function line(text, cls) {
    var li = document.createElement('li'); li.textContent = text; if (cls) li.className = cls;
    logEl.appendChild(li); logEl.scrollTop = logEl.scrollHeight;
    while (logEl.children.length > 80) logEl.removeChild(logEl.firstChild);
  }

  function submit(side, type, tif, px, qty) {
    var id = nextId;
    line('> NEW ' + id + ' ' + side + ' ' + type + ' ' + tif + ' ' + (type === 'MARKET' ? 0 : px) + ' ' + qty, 'in');
    if (!(qty >= 1 && qty <= 999999) || Math.floor(qty) !== qty) { line('REJECT ' + id + ' BAD_QUANTITY', 'rej'); return; }
    if (type === 'LIMIT' && !(px >= 1 && Math.floor(px) === px)) { line('REJECT ' + id + ' BAD_PRICE', 'rej'); return; }
    if (type === 'MARKET' && tif === 'GTC') { line('REJECT ' + id + ' MARKET_GTC', 'rej'); return; }
    nextId++; used[id] = true; flash = {};
    if (tif === 'FOK' && available(side, type, px) < qty) { line('ACK ' + id + ' KILLED ' + qty, 'ack'); render(); return; }
    var opp = side === 'BUY' ? 'SELL' : 'BUY', left = qty;
    var ls = levels(opp);
    for (var i = 0; i < ls.length && left > 0; i++) {
      var l = ls[i]; if (!crosses(side, type, px, l)) break;
      var q = book[opp][l];
      while (q.length && left > 0) {
        var mk = q[0], f = Math.min(left, mk.qty);
        mk.qty -= f; left -= f; flash[mk.id] = 'hit';
        line('FILL ' + id + ' ' + mk.id + ' ' + l + ' ' + f, 'fill');
        if (!mk.qty) q.shift();
      }
    }
    if (!left) line('ACK ' + id + ' FILLED', 'ack');
    else if (type === 'LIMIT' && tif === 'GTC') { rest(side, px, id, left); flash[id] = 'new'; line('ACK ' + id + ' RESTING ' + left, 'ack'); }
    else line('ACK ' + id + ' EXPIRED ' + left, 'ack');
    render();
  }
  function cancel(id) {
    line('> CANCEL ' + id, 'in');
    for (var s in book) for (var p in book[s]) {
      var q = book[s][p];
      for (var i = 0; i < q.length; i++) if (q[i].id === id) { q.splice(i, 1); flash = {}; line('CANCELED ' + id, 'ack'); render(); return true; }
    }
    line('REJECT ' + id + ' UNKNOWN_ID', 'rej'); return false;
  }
  function top() {
    var b = levels('BUY')[0], a = levels('SELL')[0], n = 0;
    ['BUY', 'SELL'].forEach(function (s) { levels(s).forEach(function (l) { n += book[s][l].length; }); });
    function sz(s, l) { return book[s][l].reduce(function (t, o) { return t + o.qty; }, 0); }
    return { bid: b, ask: a, txt: 'BOOK bid=' + (b != null ? b + 'x' + sz('BUY', b) : '-') + ' ask=' + (a != null ? a + 'x' + sz('SELL', a) : '-') + ' orders=' + n };
  }

  function render() {
    var asks = levels('SELL').slice(0, 5).reverse(), bids = levels('BUY').slice(0, 5), h = '';
    function row(side, l) {
      var cls = side === 'SELL' ? 'ask' : 'bid', word = side === 'SELL' ? 'sell' : 'buy';
      var chips = book[side][l].map(function (o) {
        return '<button type="button" class="ord' + (flash[o.id] ? ' ' + flash[o.id] : '') + '" data-id="' + o.id + '" aria-label="Cancel order ' + o.id + ': ' + word + ' ' + o.qty + ' at ' + l + '">#' + o.id + '\u00b7' + o.qty + '</button>';
      }).join('');
      return '<div class="lrow ' + cls + '"><span class="px">' + l + '</span><span class="q">' + chips + '</span></div>';
    }
    if (!asks.length) h += '<div class="lrow ask empty"><span class="px">–</span><span class="q">no asks</span></div>';
    asks.forEach(function (l) { h += row('SELL', l); });
    var t = top();
    h += '<div class="spread" role="status"><span>' + (t.bid != null && t.ask != null ? 'spread ' + (t.ask - t.bid) + ' tick' + (t.ask - t.bid === 1 ? '' : 's') : 'one side empty') + '</span><span>' + t.txt.replace('BOOK ', '') + '</span></div>';
    bids.forEach(function (l) { h += row('BUY', l); });
    if (!bids.length) h += '<div class="lrow bid empty"><span class="px">–</span><span class="q">no bids</span></div>';
    var hadFocus = ladder.contains(document.activeElement);
    ladder.innerHTML = h;
    if (hadFocus) { ladder.tabIndex = -1; ladder.focus(); }
    if (!reduce) setTimeout(function () { Array.prototype.forEach.call(ladder.querySelectorAll('.hit,.new'), function (e) { e.classList.remove('hit'); e.classList.remove('new'); }); }, 1400);
  }

  ladder.addEventListener('click', function (e) {
    var b = e.target.closest('.ord'); if (b) cancel(+b.getAttribute('data-id'));
  });

  var side = 'BUY';
  var segBtns = form.querySelectorAll('.seg button');
  Array.prototype.forEach.call(segBtns, function (b) {
    b.addEventListener('click', function () {
      side = b.getAttribute('data-side');
      Array.prototype.forEach.call(segBtns, function (o) { o.setAttribute('aria-pressed', String(o === b)); });
    });
  });
  var typeSel = document.getElementById('ob-type'), tifSel = document.getElementById('ob-tif'), pxIn = document.getElementById('ob-px'), qtyIn = document.getElementById('ob-qty');
  typeSel.addEventListener('change', function () {
    var mkt = typeSel.value === 'MARKET'; pxIn.disabled = mkt;
    if (mkt && tifSel.value === 'GTC') tifSel.value = 'IOC';
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    submit(side, typeSel.value, tifSel.value, Number(pxIn.value), Number(qtyIn.value));
  });

  var PRESETS = {
    fifo: { note: '# time priority: #3 and #4 both rest at 101; #3 arrived first, so it fills first', steps: [['BUY', 'LIMIT', 'GTC', 101, 6]] },
    sweep: { note: '# a buy for 14 at 102 sweeps 101 and 102, then rests its remainder', steps: [['BUY', 'LIMIT', 'GTC', 102, 14]] },
    fok: { note: '# 12 are offered at or below 102: FOK for 20 kills, IOC for 20 fills 12 and expires 8', steps: [['BUY', 'LIMIT', 'FOK', 102, 20], ['BUY', 'LIMIT', 'IOC', 102, 20]] }
  };
  var busy = false;
  Array.prototype.forEach.call(root.querySelectorAll('[data-preset]'), function (b) {
    b.addEventListener('click', function () {
      if (busy) return;
      var p = b.getAttribute('data-preset');
      reset(false);
      if (p === 'reset') return;
      var P = PRESETS[p]; line(P.note, 'in');
      var i = 0; busy = true;
      (function next() {
        if (i >= P.steps.length) { busy = false; line(top().txt, 'ack'); return; }
        var s = P.steps[i++]; submit(s[0], s[1], s[2], s[3], s[4]);
        setTimeout(next, reduce ? 0 : 700);
      })();
    });
  });

  reset(false);
  line('# choose an example, submit an order, or select a resting order to cancel it', 'in');
})();
