/* 배달한장 — 계산 엔진 v1.0
   순수 함수만 둡니다(DOM 접근 없음). 화면(app.js)과 테스트(qa/test_engine.py)가 같이 씁니다.
   요율 출처·기준일: research/baedal-rates-2026.md */
(function (global) {
  'use strict';

  var AS_OF = '2026-12-16';

  /* ── 매출 구간(배민배달·쿠팡이츠 공통) ─────────────────────────────
     중개이용료·배달비 모두 부가세 별도. 배달비 기본값은 서울·경기 주요 시 기준. */
  var SEGMENTS = [
    { id: 1, label: '1구간 · 상위 35% 이내(신규 포함)', short: '1구간', broker: 7.8, delivery: 3400 },
    { id: 2, label: '2구간 · 35% 초과 ~ 50%', short: '2구간', broker: 6.8, delivery: 3100 },
    { id: 3, label: '3구간 · 50% 초과 ~ 80%', short: '3구간', broker: 6.8, delivery: 2900 },
    { id: 4, label: '4구간 · 80% 초과 ~ 100%(하위 20%)', short: '4구간', broker: 2.0, delivery: 2900 }
  ];

  /* 요기요 성과 구간: 주문수 기준이라 가게별 값만 셀프서비스에서 확인 가능 → 선택지로 제공 */
  var YOGIYO_TIERS = [
    { id: 1, label: '기본 9.7%(성과 인하 전)', broker: 9.7 },
    { id: 2, label: '성과 2구간 8.7%', broker: 8.7 },
    { id: 3, label: '성과 3구간 7.7%', broker: 7.7 },
    { id: 4, label: '성과 4구간 4.7%(주문 많음)', broker: 4.7 }
  ];

  var RATES = {
    asOf: AS_OF,
    baemin: { broker: [7.8, 6.8, 6.8, 2.0], delivery: [3400, 3100, 2900, 2900], pg: 3.0, pickup: 6.8, storeDelivery: 6.8 },
    coupang: { broker: [7.8, 6.8, 6.8, 2.0], delivery: [3400, 3100, 2900, 2900], pg: 3.0, pickup: 6.8 },
    yogiyo: { broker: [9.7, 8.7, 7.7, 4.7], delivery: 2900, pickup: 7.7 },
    cardHint: { zero: 1.4, small1: 2.0, small2: 2.15, small3: 2.4, normal: 3.0 }
  };

  /* ── 작은 도우미 ─────────────────────────────────────────────── */
  function num(v, dflt) {
    if (v === null || v === undefined || v === '') return dflt === undefined ? 0 : dflt;
    var s = String(v).replace(/[^0-9.\-]/g, '');
    var x = parseFloat(s);
    return isFinite(x) ? x : (dflt === undefined ? 0 : dflt);
  }
  function won(x) {
    if (!isFinite(x)) return 0;
    return x >= 0 ? Math.floor(x + 0.5) : Math.ceil(x - 0.5);
  }
  function rate(v) {
    var r = num(v);
    if (r < 0) r = 0;
    if (r > 100) r = 100;
    return r;
  }
  function atLeast0(v) {
    var x = num(v);
    return x > 0 ? x : 0;
  }
  function rateLabel(r) {
    var x = Math.round(num(r) * 10) / 10;
    return String(x).replace(/\.0$/, '') + '%';
  }
  function fmt(n) {
    return won(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  /* ── 한 건 계산 ──────────────────────────────────────────────── */
  /* input: {price, discount, cost, pack, agency, delivery, brokerRate, pgRate,
             vatOn(bool), vatMode('general'|'none'), brokerBase('before'|'after')} */
  function order(input) {
    input = input || {};
    var price = atLeast0(input.price);
    var discount = Math.min(atLeast0(input.discount), price);
    var cost = atLeast0(input.cost);
    var pack = atLeast0(input.pack);
    var agency = atLeast0(input.agency);

    var brokerRate = rate(input.brokerRate);
    var pgRate = rate(input.pgRate);
    var vatMul = input.vatOn === false ? 1 : 1.1;

    var revenue = price - discount;                       // 과세 매출(부가세 포함)
    var brokerBaseAmount = input.brokerBase === 'before' ? price : revenue;
    var brokerEx = won(brokerBaseAmount * brokerRate / 100);
    var brokerVat = won(brokerEx * (vatMul - 1));
    var pgEx = won(revenue * pgRate / 100);
    var pgVat = won(pgEx * (vatMul - 1));
    var deliveryEx = won(atLeast0(input.delivery));
    var deliveryVat = won(deliveryEx * (vatMul - 1));

    var feeTotal = brokerEx + brokerVat + pgEx + pgVat + deliveryEx + deliveryVat;
    var payout = revenue - feeTotal;                       // 통장 입금액

    var salesVat = 0, purchaseVat = 0, vatDue = 0;
    if (input.vatMode !== 'none') {
      salesVat = won(revenue / 11);
      purchaseVat = brokerVat + pgVat + deliveryVat;       // 차감 항목에 붙은 부가세
      vatDue = Math.max(0, salesVat - purchaseVat);
    }
    var netCash = payout - vatDue;                         // 부가세 떼어 둔 실수령
    var contribution = netCash - cost - pack - agency;     // 남는 돈

    return {
      price: price,
      discount: discount,
      revenue: revenue,
      brokerRate: brokerRate,
      brokerBase: input.brokerBase || 'after',
      brokerAmount: brokerBaseAmount,
      brokerEx: brokerEx,
      brokerVat: brokerVat,
      pgRate: pgRate,
      pgEx: pgEx,
      pgVat: pgVat,
      deliveryEx: deliveryEx,
      deliveryVat: deliveryVat,
      feeTotal: feeTotal,
      payout: payout,
      salesVat: salesVat,
      purchaseVat: purchaseVat,
      vatDue: vatDue,
      netCash: netCash,
      cost: cost,
      pack: pack,
      agency: agency,
      contribution: contribution,
      marginRate: price > 0 ? contribution / price * 100 : 0,
      revenueMarginRate: revenue > 0 ? contribution / revenue * 100 : 0,
      platformRate: price > 0 ? feeTotal / price * 100 : 0
    };
  }

  /* ── 역산: 목표 마진(또는 목표 이익)을 남기는 배달앱 판매가 ──────── */
  /* opt: order() 입력 + {marginRate(%) | targetProfit(원), step(올림 단위)} */
  function requiredPrice(opt) {
    opt = opt || {};
    var step = Math.max(1, won(num(opt.step, 100)));
    var discount = atLeast0(opt.discount);
    var cost = atLeast0(opt.cost);
    var pack = atLeast0(opt.pack);
    var agency = atLeast0(opt.agency);
    var delivery = atLeast0(opt.delivery);
    var vatMul = opt.vatOn === false ? 1 : 1.1;
    var uv = opt.vatMode === 'none' ? 1 : 1 / 1.1;
    var r = rate(opt.brokerRate) / 100 * vatMul;
    var g = rate(opt.pgRate) / 100 * vatMul;
    var bVat = delivery * vatMul;
    var k = opt.brokerBase === 'before' ? g : (r + g);   // 할인액 D에 곱해지는 계수
    var base = cost + pack + agency + uv * (bVat - discount * k);
    var coef = uv * (1 - r - g);

    var useMargin = opt.marginRate !== null && opt.marginRate !== undefined && opt.marginRate !== '';
    var margin = 0;
    if (useMargin) {
      margin = num(opt.marginRate) / 100;
      if (margin < 0) margin = 0;
    }
    var denom = useMargin ? coef - margin : coef;
    if (denom <= 0.000001) {
      return {
        feasible: false,
        price: null,
        reason: useMargin
          ? '수수료와 목표 마진을 더하면 100%를 넘어 어떤 가격으로도 맞출 수 없습니다. 목표 마진을 낮추거나 요율을 확인하세요.'
          : '수수료 합계가 100%를 넘어 가격을 계산할 수 없습니다.'
      };
    }
    var numerator = useMargin ? base : (num(opt.targetProfit) + base);
    var raw = numerator / denom;
    if (raw < 0) raw = 0;

    function targetAt(p) { return useMargin ? margin * p : num(opt.targetProfit); }
    function contributionAt(p) {
      return order({
        price: p, discount: discount, cost: cost, pack: pack, agency: agency,
        delivery: delivery, brokerRate: opt.brokerRate, pgRate: opt.pgRate,
        vatOn: opt.vatOn, vatMode: opt.vatMode, brokerBase: opt.brokerBase
      }).contribution;
    }

    var p = Math.ceil(raw / step) * step;
    if (p < step) p = step;
    var guard = 0;
    while (contributionAt(p) < targetAt(p) - 0.5 && guard < 2000) { p += step; guard++; }
    guard = 0;
    while (p - step >= step && contributionAt(p - step) >= targetAt(p - step) - 0.5 && guard < 2000) { p -= step; guard++; }

    var res = order({
      price: p, discount: discount, cost: cost, pack: pack, agency: agency,
      delivery: delivery, brokerRate: opt.brokerRate, pgRate: opt.pgRate,
      vatOn: opt.vatOn, vatMode: opt.vatMode, brokerBase: opt.brokerBase
    });
    return {
      feasible: true,
      price: p,
      contribution: res.contribution,
      marginRate: res.marginRate,
      payout: res.payout,
      vatDue: res.vatDue,
      raw: raw
    };
  }

  /* ── 3사 비교용 앱 정의 ──────────────────────────────────────── */
  function appSpecs(input) {
    var seg = Math.min(4, Math.max(1, won(num(input.segment, 1))));
    var segRow = SEGMENTS[seg - 1];
    var yogi = YOGIYO_TIERS[Math.min(3, Math.max(0, won(num(input.yogiyoTier, 1)) - 1))];
    return {
      baemin: {
        key: 'baemin', name: '배민배달', short: '배민', plan: '배민배달 · 상생요금제 ' + segRow.short,
        brokerRate: num(input.baeminBroker, segRow.broker),
        delivery: num(input.baeminDelivery, segRow.delivery),
        pgRate: num(input.pgRate, 3.0),
        brokerBase: input.baeminBase === 'before' ? 'before' : 'after'
      },
      coupang: {
        key: 'coupang', name: '쿠팡이츠 배달', short: '쿠팡이츠', plan: '쿠팡이츠 · 상생요금제 ' + segRow.short,
        brokerRate: num(input.coupangBroker, segRow.broker),
        delivery: num(input.coupangDelivery, segRow.delivery),
        pgRate: num(input.pgRate, 3.0),
        brokerBase: 'before'
      },
      yogiyo: {
        key: 'yogiyo', name: '요기배달', short: '요기요', plan: '요기요라이트 · ' + yogi.label,
        brokerRate: num(input.yogiyoBroker, yogi.broker),
        delivery: num(input.yogiyoDelivery, 2900),
        pgRate: num(input.pgRate, 3.0),
        brokerBase: input.yogiyoBase === 'before' ? 'before' : 'after'
      }
    };
  }

  /* ── 3사 실수령·남는 돈·적정가 한 번에 ───────────────────────── */
  function compare(input) {
    input = input || {};
    var specs = appSpecs(input);
    var keys = ['baemin', 'coupang', 'yogiyo'];
    var rows = [];
    for (var i = 0; i < keys.length; i++) {
      var spec = specs[keys[i]];
      var base = {
        price: input.price, discount: input.discount, cost: input.cost, pack: input.pack,
        agency: 0, delivery: spec.delivery, brokerRate: spec.brokerRate, pgRate: spec.pgRate,
        vatOn: input.vatOn, vatMode: input.vatMode, brokerBase: spec.brokerBase
      };
      var res = order(base);
      var marginTarget = requiredPrice({
        marginRate: input.marginRate, step: input.step, discount: input.discount,
        cost: input.cost, pack: input.pack, agency: 0, delivery: spec.delivery,
        brokerRate: spec.brokerRate, pgRate: spec.pgRate, vatOn: input.vatOn,
        vatMode: input.vatMode, brokerBase: spec.brokerBase
      });
      var shopTarget = null;
      if (input.shopProfit !== null && input.shopProfit !== undefined && input.shopProfit !== '') {
        shopTarget = requiredPrice({
          targetProfit: input.shopProfit, step: input.step, discount: input.discount,
          cost: input.cost, pack: input.pack, agency: 0, delivery: spec.delivery,
          brokerRate: spec.brokerRate, pgRate: spec.pgRate, vatOn: input.vatOn,
          vatMode: input.vatMode, brokerBase: spec.brokerBase
        });
      }
      rows.push({
        key: spec.key, name: spec.name, short: spec.short, plan: spec.plan,
        brokerRate: spec.brokerRate, delivery: spec.delivery, pgRate: spec.pgRate,
        order: res,
        marginPrice: marginTarget,
        matchPrice: shopTarget
      });
    }
    return rows;
  }

  /* ── 홀·포장·배달 3사 비교표 ─────────────────────────────────── */
  /* input: {shopPrice, price, discount, cost, pack, agency, cardRate, segment, yogiyoTier,
             pgRate, vatOn, vatMode, baeminBroker... } */
  function compareChannels(input) {
    input = input || {};
    var specs = appSpecs(input);
    var shopPrice = atLeast0(input.shopPrice);
    var card = num(input.cardRate, 1.3);
    var vatArgs = { vatOn: input.vatOn, vatMode: input.vatMode };
    var rows = [];

    var hall = order({
      price: shopPrice, discount: 0, cost: input.cost, pack: input.pack, agency: 0,
      delivery: 0, brokerRate: 0, pgRate: card, brokerBase: 'after',
      vatOn: vatArgs.vatOn, vatMode: vatArgs.vatMode
    });
    rows.push({ key: 'hall', name: '홀(매장)', note: '카드 수수료 ' + rateLabel(card) + ' · 배달비 없음', channel: 'hall', order: hall });

    var pickup = order({
      price: input.price, discount: input.discount, cost: input.cost, pack: input.pack, agency: 0,
      delivery: 0, brokerRate: RATES.baemin.pickup, pgRate: num(input.pgRate, 3.0),
      brokerBase: 'after', vatOn: vatArgs.vatOn, vatMode: vatArgs.vatMode
    });
    rows.push({ key: 'pickup', name: '배민 픽업(포장)', note: '중개 6.8% · 배달비 없음', channel: 'pickup', order: pickup });

    var storeDelivery = order({
      price: input.price, discount: input.discount, cost: input.cost, pack: input.pack,
      agency: input.agency, delivery: 0, brokerRate: RATES.baemin.storeDelivery,
      pgRate: num(input.pgRate, 3.0), brokerBase: 'after',
      vatOn: vatArgs.vatOn, vatMode: vatArgs.vatMode
    });
    rows.push({ key: 'storeDelivery', name: '배민 가게배달', note: '중개 6.8% + 배달대행료', channel: 'storeDelivery', order: storeDelivery });

    ['baemin', 'coupang', 'yogiyo'].forEach(function (k) {
      var s = specs[k];
      var res = order({
        price: input.price, discount: input.discount, cost: input.cost, pack: input.pack,
        agency: 0, delivery: s.delivery, brokerRate: s.brokerRate, pgRate: s.pgRate,
        brokerBase: s.brokerBase, vatOn: vatArgs.vatOn, vatMode: vatArgs.vatMode
      });
      rows.push({
        key: s.key, name: s.name, note: '중개 ' + rateLabel(s.brokerRate) + ' · 배달비 ' + fmt(s.delivery) + '원',
        channel: 'delivery', order: res
      });
    });

    var best = null;
    rows.forEach(function (r) {
      r.delta = r.order.contribution - hall.contribution;
      if (!best || r.order.contribution > best.order.contribution) best = r;
    });
    return { rows: rows, hall: hall, best: best };
  }

  /* ── 월 매출 손익 시뮬레이터 ─────────────────────────────────── */
  /* input: {orders:{baemin,coupang,yogiyo}, avgPrice, costRate(%), pack, fixed, ad,
             segment, yogiyoTier, pgRate, vatOn, vatMode, deliveryB, deliveryC, deliveryY} */
  function monthly(input) {
    input = input || {};
    var avg = atLeast0(input.avgPrice);
    var costRate = Math.max(0, num(input.costRate));
    var perCost = won(avg * costRate / 100);
    var pack = atLeast0(input.pack);
    var fixed = atLeast0(input.fixed);
    var ad = atLeast0(input.ad);
    var specs = appSpecs({
      segment: input.segment, yogiyoTier: input.yogiyoTier,
      pgRate: input.pgRate, baeminDelivery: input.deliveryB, coupangDelivery: input.deliveryC,
      yogiyoDelivery: input.deliveryY
    });
    var orders = input.orders || {};
    var keys = ['baemin', 'coupang', 'yogiyo'];
    var apps = [];
    var total = {
      orders: 0, revenue: 0, broker: 0, pg: 0, delivery: 0, feeTotal: 0,
      vatDue: 0, cost: 0, pack: 0, contribution: 0, payout: 0
    };

    keys.forEach(function (k) {
      var s = specs[k];
      var n = Math.max(0, won(num(orders[k])));
      var one = order({
        price: avg, discount: 0, cost: perCost, pack: pack, agency: 0,
        delivery: s.delivery, brokerRate: s.brokerRate, pgRate: s.pgRate,
        brokerBase: s.brokerBase, vatOn: input.vatOn, vatMode: input.vatMode
      });
      var row = {
        key: k, name: s.name, short: s.short, orders: n,
        revenue: one.revenue * n,
        broker: one.brokerEx * n,
        pg: one.pgEx * n,
        delivery: one.deliveryEx * n,
        feeTotal: one.feeTotal * n,
        vatDue: one.vatDue * n,
        cost: one.cost * n,
        pack: one.pack * n,
        payout: one.payout * n,
        contribution: one.contribution * n,
        perOrder: one.contribution,
        marginRate: one.marginRate
      };
      apps.push(row);
      total.orders += row.orders;
      total.revenue += row.revenue;
      total.broker += row.broker;
      total.pg += row.pg;
      total.delivery += row.delivery;
      total.feeTotal += row.feeTotal;
      total.vatDue += row.vatDue;
      total.cost += row.cost;
      total.pack += row.pack;
      total.payout += row.payout;
      total.contribution += row.contribution;
    });

    total.fixed = fixed;
    total.ad = ad;
    total.profit = total.contribution - fixed - ad;
    total.marginRate = total.revenue > 0 ? total.profit / total.revenue * 100 : 0;
    total.feeRate = total.revenue > 0 ? total.feeTotal / total.revenue * 100 : 0;
    total.perOrder = total.orders > 0 ? total.contribution / total.orders : 0;

    var bepOrders = null, bepRevenue = null;
    if (total.perOrder > 0) {
      bepOrders = Math.ceil((fixed + ad) / total.perOrder);
      bepRevenue = bepOrders * avg;
    }

    return {
      apps: apps,
      total: total,
      bep: { orders: bepOrders, revenue: bepRevenue },
      perOrderCost: perCost,
      avgPrice: avg
    };
  }

  var api = {
    AS_OF: AS_OF,
    SEGMENTS: SEGMENTS,
    YOGIYO_TIERS: YOGIYO_TIERS,
    RATES: RATES,
    num: num,
    won: won,
    fmt: fmt,
    rateLabel: rateLabel,
    order: order,
    requiredPrice: requiredPrice,
    appSpecs: appSpecs,
    compare: compare,
    compareChannels: compareChannels,
    monthly: monthly
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.Baedal = api;
})(typeof window !== 'undefined' ? window : globalThis);
