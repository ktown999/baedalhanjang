/* 배달한장 — 화면(app.js) v1.0
   engine.js의 순수 함수만 호출합니다. */
(function () {
  'use strict';

  var B = window.Baedal;
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var STORE = 'baedal.v1';
  var THEME = 'baedal.theme';
  var state = { tab: 'item', detail: 'baemin', report: null, saved: {} };

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function v(id) { var el = $('#' + id); return el ? el.value : ''; }
  function n(id) { return B.num(v(id)); }
  function won(x) { return B.fmt(x) + '원'; }
  function pct(x) { return (isFinite(x) ? x : 0).toFixed(1) + '%'; }
  function checked(id) { var el = $('#' + id); return el ? el.checked : false; }
  function setText(id, text) { var el = $('#' + id); if (el) el.textContent = text; }

  /* ── 테마 ─────────────────────────────────────────── */
  function applyTheme(mode) {
    if (mode) document.documentElement.setAttribute('data-theme', mode);
    else document.documentElement.removeAttribute('data-theme');
    try { if (mode) localStorage.setItem(THEME, mode); else localStorage.removeItem(THEME); } catch (e) {}
  }
  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem(THEME); } catch (e) {}
    if (saved) { applyTheme(saved); return; }
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      document.documentElement.setAttribute('data-theme', 'dark');
    }
  }
  function toggleTheme() {
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    applyTheme(dark ? 'light' : 'dark');
  }

  /* ── 탭 ───────────────────────────────────────────── */
  function showTab(tab) {
    state.tab = tab;
    $$('.tabs button').forEach(function (b) {
      var on = b.getAttribute('data-tab') === tab;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('.panel').forEach(function (p) {
      p.hidden = p.id !== 'panel-' + tab;
    });
    if (tab === 'item') renderItem();
    if (tab === 'compare') renderCompare();
    if (tab === 'monthly') renderMonthly();
  }

  /* ── 저장/복원 ────────────────────────────────────── */
  function collectInputs() {
    var out = {};
    $$('input, select, textarea').forEach(function (el) {
      if (!el.id || el.id === 'reportText') return;
      out[el.id] = el.type === 'checkbox' ? el.checked : el.value;
    });
    return out;
  }
  function applyInputs(data) {
    if (!data) return;
    Object.keys(data).forEach(function (id) {
      var el = $('#' + id);
      if (!el) return;
      if (el.type === 'checkbox') el.checked = !!data[id];
      else el.value = data[id];
    });
  }
  function saveSettings() {
    try {
      localStorage.setItem(STORE, JSON.stringify(collectInputs()));
      toast('이 브라우저에 저장했습니다');
    } catch (e) { toast('저장할 수 없습니다(브라우저 저장소 차단)'); }
  }
  function restoreSettings() {
    try {
      var raw = localStorage.getItem(STORE);
      if (raw) applyInputs(JSON.parse(raw));
    } catch (e) {}
  }

  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  /* ── 탭 1 ─────────────────────────────────────────── */
  function readItem() {
    return {
      name: v('mName') || '메뉴',
      shopPrice: n('mShopPrice'),
      price: n('mPrice'),
      cost: n('mCost'),
      pack: n('mPack'),
      discount: n('mDiscount'),
      marginRate: n('mGoal'),
      step: n('mStep') || 100,
      segment: n('mSegment'),
      yogiyoTier: n('mYogiyoTier'),
      pgRate: n('mPgRate'),
      cardRate: n('mCardRate'),
      vatOn: checked('mVat'),
      vatMode: v('mVatMode'),
      baeminBase: v('mBaeminBase'),
      baeminDelivery: n('mBaeminDelivery'),
      coupangDelivery: n('mCoupangDelivery'),
      yogiyoDelivery: n('mYogiyoDelivery'),
      baeminBroker: v('mBaeminBroker') === '' ? null : n('mBaeminBroker'),
      coupangBroker: v('mCoupangBroker') === '' ? null : n('mCoupangBroker'),
      yogiyoBroker: v('mYogiyoBroker') === '' ? null : n('mYogiyoBroker')
    };
  }

  function shopOrder(it) {
    return B.order({
      price: it.shopPrice, discount: 0, cost: it.cost, pack: it.pack, agency: 0,
      delivery: 0, brokerRate: 0, pgRate: it.cardRate, vatOn: it.vatOn, vatMode: it.vatMode
    });
  }

  function renderItem() {
    var it = readItem();
    var shop = shopOrder(it);
    var rows = B.compare({
      price: it.price, discount: it.discount, cost: it.cost, pack: it.pack,
      marginRate: it.marginRate, step: it.step, segment: it.segment, yogiyoTier: it.yogiyoTier,
      pgRate: it.pgRate, vatOn: it.vatOn, vatMode: it.vatMode,
      baeminBase: it.baeminBase, baeminDelivery: it.baeminDelivery,
      coupangDelivery: it.coupangDelivery, yogiyoDelivery: it.yogiyoDelivery,
      baeminBroker: it.baeminBroker, coupangBroker: it.coupangBroker, yogiyoBroker: it.yogiyoBroker,
      shopProfit: shop.contribution
    });

    var best = rows.reduce(function (a, b) { return b.order.contribution > a.order.contribution ? b : a; }, rows[0]);
    var byKey = {};
    rows.forEach(function (r) { byKey[r.key] = r; });

    rows.forEach(function (r) {
      var o = r.order;
      setText(r.key + 'Profit', won(o.contribution));
      setText(r.key + 'Sub', '통장 ' + won(o.payout) + ' · 마진 ' + pct(o.marginRate));
      setText(r.key + 'Price', '적정가 ' + (r.marginPrice.feasible ? won(r.marginPrice.price) : '계산 불가'));
      var card = $('.app-card[data-app="' + r.key + '"]');
      if (card) {
        card.classList.toggle('is-best', r.key === best.key && rows.length > 1);
        card.classList.toggle('is-selected', r.key === state.detail);
        card.setAttribute('aria-pressed', r.key === state.detail ? 'true' : 'false');
      }
    });

    var segLabel = B.SEGMENTS[Math.min(3, Math.max(0, Math.round(it.segment) - 1))].short;
    setText('itemSegmentLabel', segLabel + ' · 요기요 ' + pct(B.YOGIYO_TIERS[Math.min(3, Math.max(0, Math.round(it.yogiyoTier) - 1))].broker));
    setText('reverseGoalLabel', pct(it.marginRate));

    /* 상세 내역 */
    var sel = byKey[state.detail] || best;
    state.detail = sel.key;
    setText('detailTitle', sel.name + ' · ' + segLabel);
    var o = sel.order;
    var lines = [
      ['배달앱 판매가', won(o.price), ''],
      ['사장님 부담 할인', (o.discount ? '−' + won(o.discount) : '0원'), 'neg'],
      ['중개이용료 (' + pct(o.brokerRate) + (o.brokerBase === 'before' ? ' · 할인 전 기준' : ' · 할인 후 기준') + ')',
        '−' + won(o.brokerEx + o.brokerVat), 'neg'],
      ['결제수수료 (' + pct(o.pgRate) + ')', '−' + won(o.pgEx + o.pgVat), 'neg'],
      ['배달비 (사장님 부담)', (o.deliveryEx ? '−' + won(o.deliveryEx + o.deliveryVat) : '0원'), 'neg'],
      ['통장 입금(정산금)', won(o.payout), 'sum'],
      ['부가세 예수금', (o.vatDue ? '−' + won(o.vatDue) : '0원'), 'neg'],
      ['실수령(세후)', won(o.netCash), 'sum'],
      ['재료 원가', '−' + won(o.cost), 'neg'],
      ['포장비', '−' + won(o.pack), 'neg'],
      ['남는 돈', won(o.contribution), 'total']
    ];
    $('#detailBody').innerHTML = lines.map(function (l) {
      var cls = l[2] === 'total' ? 'style="font-weight:800;border-top:1.5px solid var(--line-strong)"' : '';
      var col = l[2] === 'neg' ? ' class="num neg"' : (l[2] === 'sum' ? ' class="num"' : ' class="num"');
      return '<tr ' + cls + '><td>' + esc(l[0]) + '</td><td' + col + '>' + esc(l[1]) + '</td></tr>';
    }).join('') +
      '<tr><td style="color:var(--ink-3);font-size:.8rem">참고: 매장 판매 ' + won(it.shopPrice) + ' 기준 남는 돈</td>' +
      '<td class="num" style="color:var(--ink-3);font-size:.8rem">' + won(shop.contribution) + '</td></tr>';

    /* 역산 표 */
    $('#reverseBody').innerHTML = rows.map(function (r) {
      var mp = r.marginPrice, match = r.matchPrice;
      var diff = mp.feasible ? mp.price - it.shopPrice : null;
      var diffTxt = diff === null ? '—' : (diff === 0 ? '같음' : (diff > 0 ? '+' + won(diff) : '−' + won(-diff)));
      var diffCls = diff === null ? '' : (diff > 0 ? 'pos' : (diff < 0 ? 'neg' : ''));
      return '<tr' + (r.key === best.key ? ' class="is-best"' : '') + '>' +
        '<td><strong>' + esc(r.short) + '</strong><br><small style="color:var(--ink-3)">' + esc(r.plan) + '</small></td>' +
        '<td class="num" style="font-weight:800">' + (mp.feasible ? won(mp.price) : '계산 불가') + '</td>' +
        '<td class="num hide-sm">' + (match && match.feasible ? won(match.price) : '—') + '</td>' +
        '<td class="num ' + diffCls + '">' + diffTxt + '</td>' +
        '<td class="num hide-sm">' + (mp.feasible ? won(mp.contribution) + ' (' + pct(mp.marginRate) + ')' : '—') + '</td>' +
        '</tr>';
    }).join('');

    /* 인사이트 */
    var sorted = rows.slice().sort(function (a, b) { return b.order.contribution - a.order.contribution; });
    var top = sorted[0], last = sorted[sorted.length - 1];
    var gap = top.order.contribution - last.order.contribution;
    var msg = '지금 ' + won(it.price) + '에 팔면 <strong>' + esc(top.short) + '</strong>가 ' + won(top.order.contribution) +
      '(마진 ' + pct(top.order.marginRate) + ')으로 가장 많이 남습니다. ' +
      esc(last.short) + '는 ' + won(last.order.contribution) + '으로 ' + won(gap) + ' 차이입니다. ';
    if (top.marginPrice.feasible) {
      msg += '목표 마진 ' + pct(it.marginRate) + '를 맞추려면 ' + esc(top.short) + ' 기준 <strong>' + won(top.marginPrice.price) + '</strong> 이상이어야 합니다.';
    } else {
      msg += '목표 마진 ' + pct(it.marginRate) + '는 현재 요율로는 맞출 수 없습니다.';
    }
    $('#itemInsight').innerHTML = msg;

    state.lastItem = { it: it, rows: rows, shop: shop, best: top };
  }

  /* ── 탭 2 ─────────────────────────────────────────── */
  function readCompare() {
    return {
      shopName: v('cShopName') || '우리 가게',
      menu: v('cMenu') || '메뉴',
      shopPrice: n('cShopPrice'),
      price: n('cPrice'),
      cost: n('cCost'),
      pack: n('cPack'),
      agency: n('cAgency'),
      discount: n('cDiscount'),
      cardRate: n('cCardRate'),
      pgRate: n('cPgRate'),
      segment: n('cSegment'),
      yogiyoTier: n('cYogiyoTier'),
      vatOn: checked('cVat'),
      vatMode: v('mVatMode')
    };
  }

  function renderCompare() {
    var it = readCompare();
    var res = B.compareChannels(it);
    var rows = res.rows;
    var best = res.best;
    $('#cmpBody').innerHTML = rows.map(function (r) {
      var o = r.order;
      var cls = (r.key === 'hall' ? 'is-hall ' : '') + (r.key === best.key ? 'is-best' : '');
      var delta = r.key === 'hall' ? '—' : (r.delta > 0 ? '+' + won(r.delta) : (r.delta < 0 ? '−' + won(-r.delta) : '0원'));
      var deltaCls = r.key === 'hall' ? '' : (r.delta > 0 ? 'pos' : (r.delta < 0 ? 'neg' : ''));
      return '<tr class="' + cls + '">' +
        '<td><strong>' + esc(r.name) + '</strong><br><small style="color:var(--ink-3)">' + esc(r.note) + '</small></td>' +
        '<td class="num">' + won(o.price) + '</td>' +
        '<td class="num">' + won(o.feeTotal) + '</td>' +
        '<td class="num hide-sm">' + won(o.payout) + '</td>' +
        '<td class="num hide-sm">' + won(o.vatDue) + '</td>' +
        '<td class="num" style="font-weight:800">' + won(o.contribution) + '</td>' +
        '<td class="num">' + pct(o.marginRate) + '</td>' +
        '<td class="num hide-sm ' + deltaCls + '">' + delta + '</td>' +
        '</tr>';
    }).join('');

    var hall = res.hall;
    var deliveryRows = rows.filter(function (r) { return r.channel === 'delivery'; });
    var bestDelivery = deliveryRows.reduce(function (a, b) { return b.order.contribution > a.order.contribution ? b : a; }, deliveryRows[0]);
    var msg = '홀에서 ' + won(it.shopPrice) + '에 팔면 ' + won(hall.contribution) + '(마진 ' + pct(hall.marginRate) + ')이 남습니다. ';
    msg += '배달 3사 중에서는 <strong>' + esc(bestDelivery.name) + '</strong>이 ' + won(bestDelivery.order.contribution) + '으로 가장 낫고, 홀과 비교하면 ' +
      (bestDelivery.order.contribution >= hall.contribution ? '+' : '−') + won(Math.abs(bestDelivery.order.contribution - hall.contribution)) + '입니다. ';
    if (bestDelivery.order.contribution < hall.contribution) {
      msg += '배달은 홀·포장보다 손님이 그만큼 늘어날 때만 이득이라는 뜻입니다. ';
    }
    msg += '표의 ‘남는 돈’은 재료비·포장비·부가세까지 뺀 금액입니다.';
    $('#cmpInsight').innerHTML = msg;

    state.lastCompare = res;
    if (state.report) buildReport();
  }

  function matchPrices(it, res) {
    var hall = res.hall;
    var out = {};
    res.rows.forEach(function (r) {
      if (r.channel !== 'delivery') return;
      var segRow = B.SEGMENTS[Math.min(3, Math.max(0, Math.round(it.segment) - 1))];
      var spec = {
        baemin: { rate: segRow.broker, del: segRow.delivery, base: 'after' },
        coupang: { rate: segRow.broker, del: segRow.delivery, base: 'before' },
        yogiyo: { rate: B.YOGIYO_TIERS[Math.min(3, Math.max(0, Math.round(it.yogiyoTier) - 1))].broker, del: 2900, base: 'after' }
      }[r.key];
      var mp = B.requiredPrice({
        targetProfit: hall.contribution, step: 100, discount: it.discount, cost: it.cost,
        pack: it.pack, agency: 0, delivery: spec.del, brokerRate: spec.rate, pgRate: it.pgRate,
        vatOn: it.vatOn, vatMode: it.vatMode, brokerBase: spec.base
      });
      out[r.key] = mp;
    });
    return out;
  }

  function buildReport() {
    var it = readCompare(), res = state.lastCompare;
    if (!res) return;
    var rows = res.rows;
    var best = res.best;
    var hall = res.hall;
    var target = matchPrices(it, res);
    var today = new Date();
    var dateStr = today.getFullYear() + '-' + ('0' + (today.getMonth() + 1)).slice(-2) + '-' + ('0' + today.getDate()).slice(-2);

    setText('reportTitle', it.shopName + ' · ' + it.menu + ' 배달 한 건 리포트');
    setText('reportMeta', '작성 ' + dateStr + ' · 판매가 ' + won(it.price) + '(매장 ' + won(it.shopPrice) + ') · 요율 기준 2026-12-16');

    $('#reportBody').innerHTML = rows.map(function (r) {
      var o = r.order;
      return '<tr' + (r.key === best.key ? ' class="is-best"' : '') + '><td>' + esc(r.name) + '</td>' +
        '<td class="num">' + won(o.price) + '</td>' +
        '<td class="num">' + won(o.feeTotal) + '</td>' +
        '<td class="num">' + won(o.contribution) + '</td>' +
        '<td class="num">' + pct(o.marginRate) + '</td></tr>';
    }).join('');

    var deliveryBest = rows.filter(function (r) { return r.channel === 'delivery'; })
      .reduce(function (a, b) { return b.order.contribution > a.order.contribution ? b : a; });
    var conclusions = [];
    conclusions.push('가장 많이 남는 채널은 ' + best.name + ' — 한 건에 ' + won(best.order.contribution) + '(마진 ' + pct(best.order.marginRate) + ').');
    conclusions.push('배달 3사 중에서는 ' + deliveryBest.name + '이 ' + won(deliveryBest.order.contribution) + '으로 가장 낫고, 홀(' + won(hall.contribution) + ')과 비교하면 ' +
      (deliveryBest.order.contribution >= hall.contribution ? '+' : '−') + won(Math.abs(deliveryBest.order.contribution - hall.contribution)) + '입니다.');
    var line = [];
    Object.keys(target).forEach(function (k) {
      var name = { baemin: '배민배달', coupang: '쿠팡이츠', yogiyo: '요기요' }[k];
      if (target[k] && target[k].feasible) line.push(name + ' ' + won(target[k].price));
    });
    if (line.length) conclusions.push('홀과 같은 금액을 남기려면 배달 판매가를 ' + line.join(' · ') + ' 이상으로 잡으세요.');
    conclusions.push('이 가격은 재료비 ' + won(it.cost) + ', 포장비 ' + won(it.pack) + ' 기준입니다. 배달팁·광고비는 포함하지 않았습니다.');
    $('#reportConclusion').innerHTML = conclusions.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('');
    setText('reportFoot', '요율: 배민배달·쿠팡이츠 상생요금제 ' + it.segment + '구간, 요기요 ' + B.YOGIYO_TIERS[it.yogiyoTier - 1].broker + '%, 결제수수료 ' + it.pgRate + '%. ' +
      '수수료·배달비 부가세 포함 계산, 일반과세 기준. 실제 정산서·계약이 최종 기준입니다. · 배달한장(ktown999.github.io/baedalhanjang)');

    $('#reportCard').hidden = false;
    $('#btnPrint').disabled = false;
    $('#btnCopy').disabled = false;
    state.report = { it: it, res: res, target: target, dateStr: dateStr, conclusions: conclusions, best: best, deliveryBest: deliveryBest, hall: hall };
    buildReportText();
  }

  function buildReportText() {
    var r = state.report;
    if (!r) return '';
    var lines = [];
    lines.push('[배달한장] ' + r.it.shopName + ' · ' + r.it.menu + ' 배달 한 건 리포트 (' + r.dateStr + ')');
    lines.push('판매가 ' + won(r.it.price) + ' / 매장 ' + won(r.it.shopPrice) + ' / 재료비 ' + won(r.it.cost) + ' / 포장비 ' + won(r.it.pack));
    lines.push('');
    r.res.rows.forEach(function (row) {
      lines.push('· ' + row.name + ': 남는 돈 ' + won(row.order.contribution) + ' (마진 ' + pct(row.order.marginRate) + ', 앱 비용 ' + won(row.order.feeTotal) + ')');
    });
    lines.push('');
    r.conclusions.forEach(function (c) { lines.push('✔ ' + c); });
    lines.push('');
    lines.push('요율 기준 2026-12-16 · 실제 정산서가 최종 기준 · 배달한장');
    var text = lines.join('\n');
    var ta = $('#reportText');
    if (ta) ta.value = text;
    return text;
  }

  function printReport() {
    if (!state.report) return;
    document.body.classList.add('print-report');
    window.print();
    setTimeout(function () { document.body.classList.remove('print-report'); }, 500);
  }

  function copyReport() {
    var text = buildReportText();
    if (!text) return;
    if (navigator.share) {
      navigator.share({ title: '배달 한 건 리포트', text: text }).catch(function () { copyFallback(text); });
    } else {
      copyFallback(text);
    }
  }
  function copyFallback(text) {
    function done() { toast('복사했습니다. 카카오톡에 붙여넣으세요'); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { legacyCopy(text); });
    } else {
      legacyCopy(text);
    }
  }
  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast('복사했습니다. 카카오톡에 붙여넣으세요'); }
    catch (e) { toast('복사가 막혔습니다. 인쇄로 저장하세요'); }
    document.body.removeChild(ta);
  }

  /* ── 탭 3 ─────────────────────────────────────────── */
  function readMonthly() {
    return {
      orders: { baemin: n('wOrdersB'), coupang: n('wOrdersC'), yogiyo: n('wOrdersY') },
      avgPrice: n('wAvg'),
      costRate: n('wCostRate'),
      pack: n('wPack'),
      fixed: n('wFixed'),
      ad: n('wAd'),
      segment: n('wSegment'),
      yogiyoTier: n('wYogiyoTier'),
      pgRate: n('wPgRate'),
      vatOn: checked('wVat'),
      vatMode: v('wVatMode')
    };
  }

  function renderMonthly() {
    var it = readMonthly();
    var m = B.monthly(it);
    var t = m.total;

    setText('wRevenue', won(t.revenue));
    setText('wRevenueSub', '주문 ' + B.fmt(t.orders) + '건 · 객단가 ' + won(m.avgPrice));
    setText('wFeeTotal', won(t.feeTotal));
    setText('wFeeSub', '매출의 ' + pct(t.feeRate) + ' (중개 ' + won(t.broker) + ' · 결제 ' + won(t.pg) + ' · 배달비 ' + won(t.delivery) + ')');
    setText('wProfit', won(t.profit));
    setText('wProfitSub', '영업이익률 ' + pct(t.marginRate) + ' · 부가세 예수금 ' + won(t.vatDue));

    var totalOrders = t.orders || 0;
    $('#wBody').innerHTML = m.apps.map(function (a) {
      var share = totalOrders > 0 ? (a.orders / totalOrders * 100) : 0;
      return '<tr><td><strong>' + esc(a.short) + '</strong></td>' +
        '<td class="num">' + B.fmt(a.orders) + '</td>' +
        '<td class="num hide-sm">' + share.toFixed(0) + '%</td>' +
        '<td class="num">' + won(a.revenue) + '</td>' +
        '<td class="num">' + won(a.broker + a.pg) + '</td>' +
        '<td class="num hide-sm">' + won(a.delivery) + '</td>' +
        '<td class="num hide-sm">' + won(a.vatDue) + '</td>' +
        '<td class="num" style="font-weight:800">' + won(a.contribution) + '</td></tr>';
    }).join('');
    $('#wFoot').innerHTML = '<tr><td>합계</td><td class="num">' + B.fmt(t.orders) + '</td><td class="num hide-sm">100%</td><td class="num">' + won(t.revenue) +
      '</td><td class="num">' + won(t.broker + t.pg) + '</td><td class="num hide-sm">' + won(t.delivery) +
      '</td><td class="num hide-sm">' + won(t.vatDue) + '</td><td class="num">' + won(t.contribution) + '</td></tr>';

    setText('wPerOrder', won(t.perOrder));
    if (m.bep.orders === null) {
      setText('wBepOrders', '계산 불가');
      setText('wBepSub', '건당 남는 돈이 0원 이하입니다');
      setText('wBepRevenue', '계산 불가');
    } else {
      setText('wBepOrders', B.fmt(m.bep.orders) + '건');
      setText('wBepSub', '하루 ' + Math.ceil(m.bep.orders / 30) + '건 · 고정비+광고비 ÷ 건당 남는 돈');
      setText('wBepRevenue', won(m.bep.revenue));
    }

    /* 매출 100원 구성 */
    var rev = t.revenue || 1;
    var parts = [
      ['원가', t.cost, 'rev-c'],
      ['포장비', t.pack, 'pack-c'],
      ['중개이용료', t.broker, 'broker-c'],
      ['결제수수료', t.pg, 'pg-c'],
      ['배달비', t.delivery, 'deliv-c'],
      ['부가세', t.vatDue, 'vat-c'],
      ['고정비', t.fixed, 'fixed-c'],
      ['광고비', t.ad, 'ad-c'],
      ['영업이익', t.profit, 'profit-c']
    ].filter(function (p) { return p[1] > 0; });
    var sum = parts.reduce(function (s, p) { return s + p[1]; }, 0) || 1;
    $('#wStack').innerHTML = parts.map(function (p) {
      var w = p[1] / sum * 100;
      return '<span class="' + p[2] + '" style="width:' + w.toFixed(2) + '%" title="' + esc(p[0]) + ' ' + won(p[1]) + '"></span>';
    }).join('');
    $('#wLegend').innerHTML = parts.map(function (p) {
      return '<span><i class="' + p[2] + '"></i>' + esc(p[0]) + ' ' + pct(p[1] / rev * 100) + '</span>';
    }).join('');

    var msg = '월 주문 ' + B.fmt(t.orders) + '건, 매출 ' + won(t.revenue) + '에서 플랫폼 비용 ' + won(t.feeTotal) +
      '(' + pct(t.feeRate) + ')과 부가세 ' + won(t.vatDue) + ', 원가·포장 ' + won(t.cost + t.pack) + '을 빼면 ';
    msg += (t.profit >= 0 ? '<strong>영업이익 ' + won(t.profit) + '</strong>' : '<strong style="color:var(--danger)">영업손실 ' + won(-t.profit) + '</strong>') + '입니다. ';
    if (m.bep.orders !== null) {
      msg += '고정비·광고비를 건당 남는 돈(' + won(t.perOrder) + ')으로 나누면 손익분기 ' + B.fmt(m.bep.orders) + '건입니다. ';
    }
    var heavy = m.apps.slice().sort(function (a, b) { return b.feeTotal / (b.revenue || 1) - a.feeTotal / (a.revenue || 1); })[0];
    if (heavy && heavy.orders > 0) {
      msg += '플랫폼 비용 비중이 가장 큰 앱은 ' + esc(heavy.short) + '(' + pct(heavy.feeTotal / (heavy.revenue || 1) * 100) + ')입니다.';
    }
    $('#wInsight').innerHTML = msg;

    state.lastMonthly = { it: it, m: m };
  }

  /* ── 초기화 ───────────────────────────────────────── */
  var DEFAULTS = null;

  function init() {
    initTheme();
    DEFAULTS = collectInputs();
    restoreSettings();

    $('#themeToggle').addEventListener('click', toggleTheme);

    $$('.tabs button').forEach(function (b) {
      b.addEventListener('click', function () { showTab(b.getAttribute('data-tab')); });
    });

    $$('.app-card').forEach(function (c) {
      c.addEventListener('click', function () {
        state.detail = c.getAttribute('data-app');
        renderItem();
      });
    });

    var render = function () {
      if (state.tab === 'item') renderItem();
      else if (state.tab === 'compare') renderCompare();
      else renderMonthly();
    };
    ['formItem', 'formCompare', 'formMonthly'].forEach(function (id) {
      var f = $('#' + id);
      if (f) f.addEventListener('input', render);
    });

    var segSel = $('#mSegment');
    if (segSel) {
      segSel.addEventListener('change', function () {
        var s = B.SEGMENTS[Math.max(0, Math.min(3, Math.round(n('mSegment')) - 1))];
        var bd = $('#mBaeminDelivery'), cd = $('#mCoupangDelivery');
        if (bd) bd.value = s.delivery;
        if (cd) cd.value = s.delivery;
        renderItem();
      });
    }

    $('#btnSave').addEventListener('click', saveSettings);
    $('#btnReset').addEventListener('click', function () {
      applyInputs(DEFAULTS);
      renderItem();
      toast('기본값으로 되돌렸습니다');
    });
    $('#btnMonthlyReset').addEventListener('click', function () {
      applyInputs(DEFAULTS);
      renderMonthly();
      toast('기본값으로 되돌렸습니다');
    });
    $('#btnReport').addEventListener('click', function () {
      buildReport();
      toast('리포트를 만들었습니다');
      var card = $('#reportCard');
      if (card && card.scrollIntoView) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    $('#btnPrint').addEventListener('click', printReport);
    $('#btnCopy').addEventListener('click', copyReport);

    showTab('item');
    renderCompare();
    renderMonthly();
    showTab('item');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
