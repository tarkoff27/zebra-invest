/* ================================================================
   ZEBRA INVEST DASHBOARD v2.0 — app.js
   Complete financial model: bottom-up AUM, 9 cost drivers,
   6 valuation methods, investor waterfall, sensitivity analysis,
   audit trail, scenario comparison, PDF/CSV export.
   ================================================================ */
'use strict';

// ================================================================
// 1. CONFIG
// ================================================================
var CONFIG = {
  MAX_MONTHS: 60,
  SEGMENT_IDS: ['idu', 'zpif_lic', 'zpif_ned', 'zpif_pe', 'bpif', 'opif'],
  SEGMENT_LABELS: ['\u0418\u0414\u0423', '\u0417\u041f\u0418\u0424 (\u043b\u0438\u0447\u043d\u044b\u0435)', '\u0417\u041f\u0418\u0424 (\u043d\u0435\u0434\u0432\u0438\u0436.)', '\u0417\u041f\u0418\u0424 (PE)', '\u0411\u041f\u0418\u0424', '\u041e\u041f\u0418\u0424'],
  SEASONALITY: [0.8, 0.9, 1.1, 1.0, 0.9, 0.8, 0.7, 0.7, 1.1, 1.2, 1.1, 1.3],
  J_CURVE_PE: {
    drawdown:     [0.30, 0.30, 0.20, 0.10, 0.05, 0.05, 0, 0, 0, 0, 0, 0],
    navGrowth:    [-0.05, -0.03, 0, 0.05, 0.10, 0.15, 0.20, 0.25, 0.25, 0.25, 0.25, 0.25],
    distribution: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0.05, 0.10, 0.15]
  },
  J_CURVE_RE: {
    drawdown:     [0.40, 0.30, 0.20, 0.10, 0, 0, 0, 0, 0, 0, 0, 0],
    navGrowth:    [-0.02, 0, 0.03, 0.05, 0.06, 0.07, 0.08, 0.08, 0.08, 0.08, 0.08, 0.08],
    distribution: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0.03, 0.05, 0.08]
  },
  infra: {
    baseArea: 100, areaPerEmployee: 8, rentEscalation: 0.05,
    itBase: 300000, itPerEmployee: 30000,
    legalRetainer: 200000, regulatoryConsultants: 100000,
    depositaryBase: 200000, depositaryAumRate: 0.0002,
    auditAnnual: 2000000, auditEscalation: 0.10,
    cbLicense: 500000, sroNaufor: 300000,
    itCapexInitial: 5000000, itCapexAnnual: 2000000, itAmortMonths: 36,
    custodyRate: 0.0001,
    adminPerFund: 50000
  },
  workingCapital: { receivableDays: 45, payableDays: 20, minCapitalUK: 20000000 },
  marketing: {
    marketingFixed: 500000, avgTicketPIF: 5000000,
    cacBase: 50000, cacInflation: 0.05,
    portfolioTurnover: 0.01, brokerCommission: 0.0003,
    pmBonusShare: 0.30
  },
  adjacentBiz: {
    advisoryStart: 6, advisoryBase: 500000, advisoryGrowth: 0.05,
    wmPlatformStart: 18, wmPlatformBase: 200000, wmPlatformGrowth: 0.08,
    familyOfficeStart: 12, familyOfficeBase: 300000, familyOfficeGrowth: 0.03
  },
  // Headcount by department: [management, PM, operations, sales, compliance, IT, support]
  headcountBase: {
    management: 2, pm: 1, operations: 1, sales: 1, compliance: 1, it: 0, support: 0
  },
  // Headcount scaling rules: addPer = add 1 when AUM crosses this threshold (in billions)
  headcountScaling: {
    pm: { addPerAumBn: 1.5, max: 8 },
    operations: { addPerAumBn: 2, max: 5 },
    sales: { addPerAumBn: 2, max: 4 },
    compliance: { addPerAumBn: 3, max: 3 },
    it: { addPerAumBn: 3, startMonth: 6, max: 3 },
    support: { addPerAumBn: 4, startMonth: 12, max: 3 }
  },

  defaults: {
    horizon: 36,
    invested: 100000000,
    tranche1: 50000000, trancheMonth1: 1,
    tranche2: 30000000, trancheMonth2: 7,
    tranche3: 20000000, trancheMonth3: 13,
    investorShare: 100,
    taxRate: 25,
    socialContribRate: 30.2,
    riskFreeRate: 15,
    erp: 7, crp: 5, beta: 1.2,
    terminalGrowth: 3,
    evAumMult: 2.5, evRevMult: 5, evEbitdaMult: 10,
    wAum: 15, wRev: 25, wEbitda: 25, wDcf: 35,
    // Investor waterfall
    transactionCosts: 2,
    optionPool: 10,
    liquidationPref: 1.0,
    followOnDilution: 0,
    dividendPayout: 0,
    // Precedent & Comps multiples
    precedentEvAum: 3.0,
    compsEvRev: 4.0,
    // Segments with bottom-up client fields
    segments: [
      { launch: 1, productType: 'open',
        newClientsBase: 5, newClientsGrowth: 3, avgTicket: 6000000,
        monthlyChurnRate: 1, topUpRate: 0.5,
        expectedReturn: 12, mgmtFee: 1.5, perfFee: 20, hurdleRate: 8,
        subscriptionFee: 0, redemptionFee: 0, structuringFee: 0, committedCapital: 0 },
      { launch: 1, productType: 'closed',
        newClientsBase: 0, newClientsGrowth: 0, avgTicket: 0,
        monthlyChurnRate: 0, topUpRate: 0,
        expectedReturn: 10, mgmtFee: 1.5, perfFee: 20, hurdleRate: 8,
        subscriptionFee: 1, redemptionFee: 0.5, structuringFee: 2, committedCapital: 2000 },
      { launch: 6, productType: 'closed_re',
        newClientsBase: 0, newClientsGrowth: 0, avgTicket: 0,
        monthlyChurnRate: 0, topUpRate: 0,
        expectedReturn: 8, mgmtFee: 1, perfFee: 20, hurdleRate: 7,
        subscriptionFee: 1, redemptionFee: 0, structuringFee: 2, committedCapital: 500 },
      { launch: 9, productType: 'pe',
        newClientsBase: 0, newClientsGrowth: 0, avgTicket: 0,
        monthlyChurnRate: 0, topUpRate: 0,
        expectedReturn: -5, mgmtFee: 2, perfFee: 20, hurdleRate: 8,
        subscriptionFee: 2, redemptionFee: 0, structuringFee: 3, committedCapital: 300 },
      { launch: 12, productType: 'open',
        newClientsBase: 50, newClientsGrowth: 5, avgTicket: 500000,
        monthlyChurnRate: 2, topUpRate: 0.3,
        expectedReturn: 14, mgmtFee: 0.5, perfFee: 0, hurdleRate: 0,
        subscriptionFee: 0, redemptionFee: 0, structuringFee: 0, committedCapital: 0 },
      { launch: 18, productType: 'open',
        newClientsBase: 20, newClientsGrowth: 4, avgTicket: 1000000,
        monthlyChurnRate: 2, topUpRate: 0.3,
        expectedReturn: 11, mgmtFee: 1, perfFee: 0, hurdleRate: 0,
        subscriptionFee: 0, redemptionFee: 0, structuringFee: 0, committedCapital: 0 }
    ]
  },
  scenarioMultipliers: {
    base: { inflowMult: 1.0, returnMult: 1.0, redemptionMult: 1.0, feeMult: 1.0, cacMult: 1.0, hiringDelay: 0 },
    bull: { inflowMult: 1.3, returnMult: 1.2, redemptionMult: 0.8, feeMult: 1.0, cacMult: 0.85, hiringDelay: 0 },
    bear: { inflowMult: 0.65, returnMult: 0.7, redemptionMult: 1.4, feeMult: 1.0, cacMult: 1.3, hiringDelay: 3 }
  },
  scenarioValuation: {
    base: { evAumMult: 2.5, evRevMult: 5, evEbitdaMult: 10, rf: 15, erp: 7, crp: 5, beta: 1.2, tg: 3, precedentEvAum: 3.0, compsEvRev: 4.0 },
    bull: { evAumMult: 4.0, evRevMult: 7, evEbitdaMult: 14, rf: 10, erp: 6, crp: 3, beta: 0.9, tg: 4, precedentEvAum: 5.0, compsEvRev: 6.0 },
    bear: { evAumMult: 1.5, evRevMult: 3, evEbitdaMult: 7, rf: 14, erp: 9, crp: 8, beta: 1.2, tg: 2, precedentEvAum: 1.5, compsEvRev: 2.5 }
  }
};

// ================================================================
// 2. ASSUMPTIONS METADATA (Source / Formula / Owner)
// ================================================================
var ASSUMPTIONS_META = [
  { param: '\u041d\u0430\u043b\u043e\u0433 \u043d\u0430 \u043f\u0440\u0438\u0431\u044b\u043b\u044c', value: '25%', source: '\u0424\u0417 \u2116176-\u0424\u0417 \u043e\u0442 12.07.2024, \u041d\u041a \u0420\u0424 \u0441\u0442.284', formula: 'Tax = max(0, EBIT) \u00d7 25%', owner: 'CFO' },
  { param: '\u041d\u0414\u0421', value: '\u0418\u0441\u043a\u043b\u044e\u0447\u0451\u043d \u0438\u0437 P&L', source: '\u041d\u041a \u0420\u0424 \u0441\u0442.149 \u043f.2 \u043f\u043f.12.2', formula: '\u0412\u0441\u0435 \u043f\u043e\u043a\u0430\u0437\u0430\u0442\u0435\u043b\u0438 \u0431\u0435\u0437 \u041d\u0414\u0421', owner: 'CFO' },
  { param: 'Risk-Free Rate', value: '15%', source: '\u041a\u043b\u044e\u0447\u0435\u0432\u0430\u044f \u0441\u0442\u0430\u0432\u043a\u0430 \u0426\u0411 \u0420\u0424 (proxy)', formula: 'WACC = Rf + \u03b2\u00d7ERP + CRP', owner: '\u0414\u0438\u0440\u0435\u043a\u0442\u043e\u0440' },
  { param: '\u0421\u0442\u0440\u0430\u0445\u043e\u0432\u044b\u0435 \u0432\u0437\u043d\u043e\u0441\u044b', value: '30.2%', source: '\u041d\u041a \u0420\u0424 (\u041f\u0424\u0420+\u0424\u0421\u0421+\u0424\u041e\u041c\u0421)', formula: 'Payroll \u00d7 (1 + 30.2%)', owner: 'HR' },
  { param: '\u0420\u0435\u0433\u0443\u043b\u044f\u0442\u043e\u0440\u043d\u044b\u0439 \u043a\u0430\u043f\u0438\u0442\u0430\u043b', value: 'min(80\u041c, 20\u041c + ...)', source: '\u0423\u043a\u0430\u0437\u0430\u043d\u0438\u0435 \u0411\u0430\u043d\u043a\u0430 \u0420\u043e\u0441\u0441\u0438\u0438 \u21164075-\u0423', formula: 'min(80M, 20M + max(0,AUM-3bn)\u00d70.02%)', owner: 'Compliance' },
  { param: '\u0410\u043c\u043e\u0440\u0442\u0438\u0437\u0430\u0446\u0438\u044f', value: '\u041b\u0438\u043d\u0435\u0439\u043d\u0430\u044f, 36 \u043c\u0435\u0441.', source: '\u0423\u0447\u0451\u0442\u043d\u0430\u044f \u043f\u043e\u043b\u0438\u0442\u0438\u043a\u0430', formula: 'CapEx / 36 months', owner: 'CFO' },
  { param: 'ERP', value: '7%', source: 'Damodaran Emerging Markets 2024', formula: 'WACC component', owner: '\u0414\u0438\u0440\u0435\u043a\u0442\u043e\u0440' },
  { param: 'CRP', value: '5%', source: 'Damodaran Russia CRP 2024', formula: 'WACC component', owner: '\u0414\u0438\u0440\u0435\u043a\u0442\u043e\u0440' },
  { param: 'Beta', value: '1.2', source: '\u041c\u0435\u0434\u0438\u0430\u043d\u0430 \u043f\u043e EM asset managers', formula: 'CAPM: Ke = Rf + \u03b2\u00d7ERP + CRP', owner: '\u0414\u0438\u0440\u0435\u043a\u0442\u043e\u0440' },
  { param: 'J-curve PE', value: '\u0421\u0442\u0430\u043d\u0434\u0430\u0440\u0442\u043d\u044b\u0439 \u043f\u0440\u043e\u0444\u0438\u043b\u044c', source: 'Preqin / Cambridge Associates', formula: 'Drawdown \u2192 NAV growth \u2192 Distribution', owner: 'PM' },
  { param: '\u0421\u0435\u0437\u043e\u043d\u043d\u043e\u0441\u0442\u044c', value: '\u0418\u043b\u043b\u044e\u0441\u0442\u0440\u0430\u0442\u0438\u0432\u043d\u0430\u044f', source: '\u0418\u0441\u0442\u043e\u0440\u0438\u0447\u0435\u0441\u043a\u0438\u0435 \u0434\u0430\u043d\u043d\u044b\u0435 \u0440\u044b\u043d\u043a\u0430', formula: '\u041a\u043e\u044d\u0444\u0444. [0.7\u20131.3] \u043f\u043e \u043c\u0435\u0441\u044f\u0446\u0430\u043c', owner: 'Sales' }
];

// ================================================================
// 3. UTILITY
// ================================================================
function zeros(n) { return new Array(n).fill(0); }
function deepClone(obj) { return JSON.parse(JSON.stringify(obj)); }
function sumRange(arr, from, to) { var s = 0; for (var i = from; i < to; i++) s += (arr[i] || 0); return s; }

// ================================================================
// 4. CALCULATION ENGINE
// ================================================================

// 4a. Bottom-Up AUM Model
function calcAUM(params, sm) {
  var N = params.horizon;
  var segments = [];
  var totalAUM = zeros(N);

  for (var si = 0; si < params.segments.length; si++) {
    var seg = params.segments[si];
    var inflow = zeros(N), returns = zeros(N), redemptions = zeros(N), balance = zeros(N);
    var clients = zeros(N), newClients = zeros(N), churnClients = zeros(N);
    var launchMonth = seg.launch;
    var isOpen = seg.productType === 'open';
    var isPE = seg.productType === 'pe';
    var isRE = seg.productType === 'closed_re';
    var isClosedJCurve = isPE || isRE;

    for (var m = 0; m < N; m++) {
      var month = m + 1;
      var seasonIdx = m % 12;
      var prevBalance = m > 0 ? balance[m - 1] : 0;
      var prevClients = m > 0 ? clients[m - 1] : 0;

      if (isOpen && month >= launchMonth) {
        // Bottom-up: clients drive inflows
        var monthsSinceLaunch = month - launchMonth;
        newClients[m] = seg.newClientsBase *
          Math.pow(1 + seg.newClientsGrowth / 100, monthsSinceLaunch) *
          CONFIG.SEASONALITY[seasonIdx] * sm.inflowMult;
        churnClients[m] = prevClients * (seg.monthlyChurnRate / 100);
        clients[m] = Math.max(0, prevClients + newClients[m] - churnClients[m]);

        // Inflows from new clients + top-ups from existing
        inflow[m] = newClients[m] * seg.avgTicket +
          prevBalance * (seg.topUpRate / 100 / 12);
        returns[m] = prevBalance * (seg.expectedReturn / 100 / 12) * sm.returnMult;
        redemptions[m] = prevBalance * (seg.monthlyChurnRate / 100) * sm.redemptionMult;

      } else if (isClosedJCurve && month >= launchMonth) {
        var jCurve = isPE ? CONFIG.J_CURVE_PE : CONFIG.J_CURVE_RE;
        var msl = month - launchMonth;
        var q = Math.floor(msl / 3);
        if (msl % 3 === 0 && q < 12) {
          inflow[m] = seg.committedCapital * 1e6 * jCurve.drawdown[q] * sm.inflowMult;
        }
        if (q < 12) {
          returns[m] = prevBalance * (jCurve.navGrowth[q] / 12) * sm.returnMult;
          if (msl % 3 === 0) {
            redemptions[m] = prevBalance * jCurve.distribution[q];
          }
        }
        clients[m] = seg.committedCapital > 0 ? 1 : 0; // closed = 1 fund

      } else if (!isOpen && !isClosedJCurve && month >= launchMonth) {
        // Closed-end without J-curve: spread over 12 months
        if (month < launchMonth + 12) {
          inflow[m] = (seg.committedCapital * 1e6 / 12) * sm.inflowMult;
        }
        if (m > 0) {
          returns[m] = prevBalance * (seg.expectedReturn / 100 / 12) * sm.returnMult;
          redemptions[m] = prevBalance * (seg.monthlyChurnRate / 100) * sm.redemptionMult;
        }
        clients[m] = seg.committedCapital > 0 ? Math.ceil(seg.committedCapital / 100) : 0;
      }

      balance[m] = prevBalance + inflow[m] + returns[m] - redemptions[m];
    }

    segments.push({
      id: CONFIG.SEGMENT_IDS[si], inflow: inflow, returns: returns,
      redemptions: redemptions, balance: balance,
      clients: clients, newClients: newClients, churnClients: churnClients
    });
  }

  for (var m = 0; m < N; m++) {
    totalAUM[m] = segments.reduce(function(sum, s) { return sum + s.balance[m]; }, 0);
  }
  return { segments: segments, totalAUM: totalAUM };
}

// 4b. Revenue by Product
function calcRevenue(params, sm, segmentAUM) {
  var N = params.horizon;
  var revenueSegments = [];
  var totalMgmtFee = zeros(N), totalPerfFee = zeros(N), totalSubFee = zeros(N);
  var totalRedFee = zeros(N), totalStructFee = zeros(N);

  for (var si = 0; si < params.segments.length; si++) {
    var seg = params.segments[si];
    var aum = segmentAUM[si];
    var mgmtFee = zeros(N), perfFee = zeros(N), subFee = zeros(N);
    var redFee = zeros(N), structFee = zeros(N), total = zeros(N);

    for (var m = 0; m < N; m++) {
      mgmtFee[m] = aum.balance[m] * (seg.mgmtFee / 100 / 12) * sm.feeMult;
      if (seg.perfFee > 0 && m > 0) {
        var hurdleReturn = aum.balance[m - 1] * (seg.hurdleRate / 100 / 12);
        var excessReturn = Math.max(0, aum.returns[m] - hurdleReturn);
        perfFee[m] = excessReturn * (seg.perfFee / 100);
      }
      subFee[m] = aum.inflow[m] * (seg.subscriptionFee / 100);
      redFee[m] = aum.redemptions[m] * (seg.redemptionFee / 100);
      if ((m + 1) === seg.launch) {
        structFee[m] = seg.committedCapital * 1e6 * (seg.structuringFee / 100);
      }
      total[m] = mgmtFee[m] + perfFee[m] + subFee[m] + redFee[m] + structFee[m];
      totalMgmtFee[m] += mgmtFee[m];
      totalPerfFee[m] += perfFee[m];
      totalSubFee[m] += subFee[m];
      totalRedFee[m] += redFee[m];
      totalStructFee[m] += structFee[m];
    }
    revenueSegments.push({
      id: CONFIG.SEGMENT_IDS[si], mgmtFee: mgmtFee, perfFee: perfFee,
      subFee: subFee, redFee: redFee, structFee: structFee, total: total
    });
  }

  // Adjacent businesses
  var adjTotal = zeros(N);
  for (var m = 0; m < N; m++) {
    var month = m + 1;
    var adj = 0;
    if (month >= CONFIG.adjacentBiz.advisoryStart)
      adj += CONFIG.adjacentBiz.advisoryBase * Math.pow(1 + CONFIG.adjacentBiz.advisoryGrowth, month - CONFIG.adjacentBiz.advisoryStart);
    if (month >= CONFIG.adjacentBiz.wmPlatformStart)
      adj += CONFIG.adjacentBiz.wmPlatformBase * Math.pow(1 + CONFIG.adjacentBiz.wmPlatformGrowth, month - CONFIG.adjacentBiz.wmPlatformStart);
    if (month >= CONFIG.adjacentBiz.familyOfficeStart)
      adj += CONFIG.adjacentBiz.familyOfficeBase * Math.pow(1 + CONFIG.adjacentBiz.familyOfficeGrowth, month - CONFIG.adjacentBiz.familyOfficeStart);
    adjTotal[m] = adj;
  }

  var totalRevenue = zeros(N);
  for (var m = 0; m < N; m++) {
    totalRevenue[m] = revenueSegments.reduce(function(s, r) { return s + r.total[m]; }, 0) + adjTotal[m];
  }

  return {
    revenueSegments: revenueSegments, adjRevenue: adjTotal, totalRevenue: totalRevenue,
    totalMgmtFee: totalMgmtFee, totalPerfFee: totalPerfFee,
    totalSubFee: totalSubFee, totalRedFee: totalRedFee, totalStructFee: totalStructFee
  };
}

// 4c. Headcount Model (formula-driven by department)
function calcHeadcount(params, totalAUM, sm) {
  var N = params.horizon;
  var hc = { management: zeros(N), pm: zeros(N), operations: zeros(N), sales: zeros(N),
             compliance: zeros(N), it: zeros(N), support: zeros(N), total: zeros(N) };
  var base = CONFIG.headcountBase;
  var scale = CONFIG.headcountScaling;

  for (var m = 0; m < N; m++) {
    var month = m + 1 - sm.hiringDelay;
    if (month <= 0) { hc.total[m] = 0; continue; }
    var aumBn = totalAUM[m] / 1e9;

    hc.management[m] = base.management;
    hc.pm[m] = Math.min(scale.pm.max, base.pm + Math.floor(aumBn / scale.pm.addPerAumBn));
    hc.operations[m] = Math.min(scale.operations.max, base.operations + Math.floor(aumBn / scale.operations.addPerAumBn));
    hc.sales[m] = Math.min(scale.sales.max, base.sales + Math.floor(aumBn / scale.sales.addPerAumBn));
    hc.compliance[m] = Math.min(scale.compliance.max, base.compliance + Math.floor(aumBn / scale.compliance.addPerAumBn));
    hc.it[m] = month >= (scale.it.startMonth || 1) ? Math.min(scale.it.max, (base.it || 0) + Math.floor(aumBn / scale.it.addPerAumBn)) : 0;
    hc.support[m] = month >= (scale.support.startMonth || 1) ? Math.min(scale.support.max, (base.support || 0) + Math.floor(aumBn / scale.support.addPerAumBn)) : 0;

    hc.total[m] = hc.management[m] + hc.pm[m] + hc.operations[m] + hc.sales[m] +
                  hc.compliance[m] + hc.it[m] + hc.support[m];
  }
  return hc;
}

// 4d. Costs by 9 Drivers
function calcCosts(params, sm, totalAUM, totalInflows, totalPerfFee, headcount, segmentAUM) {
  var N = params.horizon;
  var team = zeros(N), marketing = zeros(N), itCost = zeros(N);
  var depository = zeros(N), audit = zeros(N), compliance = zeros(N);
  var licensing = zeros(N), brokers = zeros(N), fundAdmin = zeros(N);
  var totalCosts = zeros(N);
  var totalFixed = zeros(N), totalVariable = zeros(N);

  var activeFunds = 0;
  for (var si = 0; si < params.segments.length; si++) {
    if (params.segments[si].launch <= N) activeFunds++;
  }

  for (var m = 0; m < N; m++) {
    var month = m + 1;
    var year = Math.floor(m / 12);
    var hc = headcount.total[m];

    // 1. Team (payroll + social)
    team[m] = hc * params.avgSalary * (1 + params.socialContribRate / 100);

    // 2. Marketing (fixed + CAC)
    var newClients = 0;
    if (totalInflows[m] > 0) {
      newClients = totalInflows[m] / CONFIG.marketing.avgTicketPIF;
    }
    var cacCost = newClients * CONFIG.marketing.cacBase *
      Math.pow(1 + CONFIG.marketing.cacInflation, year) * sm.cacMult;
    marketing[m] = CONFIG.marketing.marketingFixed + cacCost;

    // 3. IT
    itCost[m] = CONFIG.infra.itBase + CONFIG.infra.itPerEmployee * hc;

    // 4. Depository
    depository[m] = CONFIG.infra.depositaryBase + totalAUM[m] * (CONFIG.infra.depositaryAumRate / 12);

    // 5. Audit
    audit[m] = (CONFIG.infra.auditAnnual / 12) * Math.pow(1 + CONFIG.infra.auditEscalation, year);

    // 6. Compliance (legal + regulatory)
    compliance[m] = CONFIG.infra.legalRetainer + CONFIG.infra.regulatoryConsultants;

    // 7. Licensing (CB + SRO)
    licensing[m] = (month <= 12 ? CONFIG.infra.cbLicense / 12 : 0) + CONFIG.infra.sroNaufor / 12;

    // 8. Brokers (transaction costs)
    brokers[m] = totalAUM[m] * CONFIG.marketing.portfolioTurnover * CONFIG.marketing.brokerCommission / 12;

    // 9. Fund administration (custody + PM bonus + admin per fund)
    var pmBonus = totalPerfFee[m] * (params.pmBonusShare || CONFIG.marketing.pmBonusShare);
    var custody = totalAUM[m] * CONFIG.infra.custodyRate / 12;
    fundAdmin[m] = custody + pmBonus + CONFIG.infra.adminPerFund * activeFunds;

    // Rent (included in team bucket for simplicity, or separate)
    var rent = params.rentPerSqm * (CONFIG.infra.baseArea + CONFIG.infra.areaPerEmployee * hc) *
      Math.pow(1 + CONFIG.infra.rentEscalation, year);
    team[m] += rent; // rent bundled with team/office

    totalFixed[m] = team[m] + itCost[m] + depository[m] + audit[m] + compliance[m] + licensing[m];
    totalVariable[m] = marketing[m] + brokers[m] + fundAdmin[m];
    totalCosts[m] = totalFixed[m] + totalVariable[m];
  }

  return {
    team: team, marketing: marketing, it: itCost, depository: depository,
    audit: audit, compliance: compliance, licensing: licensing,
    brokers: brokers, fundAdmin: fundAdmin,
    totalFixed: totalFixed, totalVariable: totalVariable,
    totalCosts: totalCosts, headcount: headcount
  };
}

// 4e. P&L
function calcPnL(params, totalRevenue, costs) {
  var N = params.horizon;
  var ebitda = zeros(N), depreciation = zeros(N), ebit = zeros(N);
  var tax = zeros(N), netIncome = zeros(N);
  var ebitdaMargin = zeros(N), netMargin = zeros(N);
  var taxRate = params.taxRate / 100;

  for (var m = 0; m < N; m++) {
    var month = m + 1;
    ebitda[m] = totalRevenue[m] - costs.totalCosts[m];

    depreciation[m] = CONFIG.infra.itCapexInitial / CONFIG.infra.itAmortMonths;
    if (month > 12) depreciation[m] += CONFIG.infra.itCapexAnnual / CONFIG.infra.itAmortMonths;
    if (month > 24) depreciation[m] += CONFIG.infra.itCapexAnnual / CONFIG.infra.itAmortMonths;
    if (month > 36) depreciation[m] += CONFIG.infra.itCapexAnnual / CONFIG.infra.itAmortMonths;
    if (month > 48) depreciation[m] += CONFIG.infra.itCapexAnnual / CONFIG.infra.itAmortMonths;

    ebit[m] = ebitda[m] - depreciation[m];
    tax[m] = Math.max(0, ebit[m]) * taxRate;
    netIncome[m] = ebit[m] - tax[m];
    ebitdaMargin[m] = totalRevenue[m] !== 0 ? ebitda[m] / totalRevenue[m] : 0;
    netMargin[m] = totalRevenue[m] !== 0 ? netIncome[m] / totalRevenue[m] : 0;
  }

  return {
    revenue: totalRevenue, ebitda: ebitda, depreciation: depreciation,
    ebit: ebit, tax: tax, netIncome: netIncome,
    ebitdaMargin: ebitdaMargin, netMargin: netMargin
  };
}

// 4f. Cash Flow (with cash runway)
function calcCashFlow(params, pnl, totalRevenue, totalCosts) {
  var N = params.horizon;
  var deltaReceivables = zeros(N), deltaPayables = zeros(N), deltaTaxPayable = zeros(N);
  var cfo = zeros(N), capex = zeros(N), cfi = zeros(N);
  var capitalInjections = zeros(N), dividends = zeros(N), cff = zeros(N);
  var netCashFlow = zeros(N), cashBalance = zeros(N);
  var cashRunway = zeros(N);
  var rcvDays = CONFIG.workingCapital.receivableDays;
  var payDays = CONFIG.workingCapital.payableDays;

  for (var m = 0; m < N; m++) {
    var month = m + 1;
    if (m === 0) {
      deltaReceivables[m] = -(totalRevenue[m] * rcvDays / 30);
      deltaPayables[m] = totalCosts[m] * payDays / 30;
      deltaTaxPayable[m] = pnl.tax[m];
    } else {
      deltaReceivables[m] = -((totalRevenue[m] - totalRevenue[m - 1]) * rcvDays / 30);
      deltaPayables[m] = (totalCosts[m] - totalCosts[m - 1]) * payDays / 30;
      deltaTaxPayable[m] = pnl.tax[m] - pnl.tax[m - 1];
    }
    cfo[m] = pnl.netIncome[m] + pnl.depreciation[m] + deltaReceivables[m] + deltaPayables[m] + deltaTaxPayable[m];

    // CapEx: initial + annual
    if (month === 1) capex[m] = -CONFIG.infra.itCapexInitial;
    else if (month % 12 === 1 && month > 1) capex[m] = -CONFIG.infra.itCapexAnnual;
    cfi[m] = capex[m];

    // Capital injections
    if (month === params.trancheMonth1) capitalInjections[m] += params.tranche1;
    if (month === params.trancheMonth2) capitalInjections[m] += params.tranche2;
    if (month === params.trancheMonth3) capitalInjections[m] += params.tranche3;

    // Dividends
    if (params.dividendPayout > 0 && pnl.netIncome[m] > 0) {
      dividends[m] = pnl.netIncome[m] * (params.dividendPayout / 100);
    }

    cff[m] = capitalInjections[m] - dividends[m];
    netCashFlow[m] = cfo[m] + cfi[m] + cff[m];
    cashBalance[m] = (m === 0 ? 0 : cashBalance[m - 1]) + netCashFlow[m];

    // Cash runway: months of expenses covered by current cash
    var monthlyBurn = totalCosts[m] - totalRevenue[m];
    cashRunway[m] = monthlyBurn > 0 ? cashBalance[m] / monthlyBurn : 999;
  }

  return {
    cfo: cfo, cfi: cfi, cff: cff, netCashFlow: netCashFlow, cashBalance: cashBalance,
    capitalInjections: capitalInjections, capex: capex, dividends: dividends,
    cashRunway: cashRunway
  };
}

// 4g. Balance Sheet
function calcBalanceSheet(params, pnl, cf, totalRevenue, totalCosts) {
  var N = params.horizon;
  var cash = cf.cashBalance;
  var receivables = zeros(N), fixedAssets = zeros(N), totalAssets = zeros(N);
  var payables = zeros(N), taxPayable = zeros(N), totalLiabilities = zeros(N);
  var shareCapital = zeros(N), retainedEarnings = zeros(N), totalEquity = zeros(N), balanceCheck = zeros(N);

  var cumCapital = 0, cumEarnings = 0, cumDividends = 0;

  for (var m = 0; m < N; m++) {
    var month = m + 1;
    receivables[m] = totalRevenue[m] * CONFIG.workingCapital.receivableDays / 30;

    // Fixed assets: cumulative capex - cumulative depreciation
    var totalCapex = CONFIG.infra.itCapexInitial;
    var yearsOfCapex = Math.floor((month - 1) / 12);
    for (var y = 1; y <= yearsOfCapex; y++) totalCapex += CONFIG.infra.itCapexAnnual;

    var totalDepr = month * (CONFIG.infra.itCapexInitial / CONFIG.infra.itAmortMonths);
    if (month > 12) totalDepr += (month - 12) * (CONFIG.infra.itCapexAnnual / CONFIG.infra.itAmortMonths);
    if (month > 24) totalDepr += (month - 24) * (CONFIG.infra.itCapexAnnual / CONFIG.infra.itAmortMonths);
    if (month > 36) totalDepr += (month - 36) * (CONFIG.infra.itCapexAnnual / CONFIG.infra.itAmortMonths);
    if (month > 48) totalDepr += (month - 48) * (CONFIG.infra.itCapexAnnual / CONFIG.infra.itAmortMonths);
    fixedAssets[m] = Math.max(0, totalCapex - totalDepr);

    totalAssets[m] = cash[m] + receivables[m] + fixedAssets[m];

    payables[m] = totalCosts[m] * CONFIG.workingCapital.payableDays / 30;
    taxPayable[m] = pnl.tax[m];
    totalLiabilities[m] = payables[m] + taxPayable[m];

    if (month === params.trancheMonth1) cumCapital += params.tranche1;
    if (month === params.trancheMonth2) cumCapital += params.tranche2;
    if (month === params.trancheMonth3) cumCapital += params.tranche3;
    shareCapital[m] = cumCapital;

    cumEarnings += pnl.netIncome[m];
    cumDividends += cf.dividends[m];
    retainedEarnings[m] = cumEarnings - cumDividends;

    totalEquity[m] = shareCapital[m] + retainedEarnings[m];
    balanceCheck[m] = totalAssets[m] - totalLiabilities[m] - totalEquity[m];
  }

  return {
    cash: cash, receivables: receivables, fixedAssets: fixedAssets, totalAssets: totalAssets,
    payables: payables, taxPayable: taxPayable, totalLiabilities: totalLiabilities,
    shareCapital: shareCapital, retainedEarnings: retainedEarnings, totalEquity: totalEquity,
    balanceCheck: balanceCheck
  };
}

// 4h. Regulatory Capital (separate from accounting equity)
function calcRegulatoryCapital(totalAUM, bs, N) {
  var required = zeros(N), actual = zeros(N), buffer = zeros(N), compliant = zeros(N);
  for (var m = 0; m < N; m++) {
    required[m] = Math.min(80000000, 20000000 + Math.max(0, totalAUM[m] - 3000000000) * 0.0002);
    actual[m] = bs.totalEquity[m]; // accounting equity as proxy for regulatory capital
    buffer[m] = actual[m] > 0 ? actual[m] / required[m] : 0;
    compliant[m] = actual[m] >= required[m] ? 1 : 0;
  }
  return { required: required, actual: actual, buffer: buffer, compliant: compliant };
}

// 4i. Consolidated Annual Summaries
function calcConsolidated(N, totalAUM, totalRevenue, pnl, cf, bs) {
  var years = Math.ceil(N / 12);
  var aum = [], revenue = [], ebitda = [], netIncome = [], ebitdaMargin = [];
  var cfo = [], cashBal = [], equity = [];
  for (var y = 0; y < years; y++) {
    var endM = Math.min((y + 1) * 12 - 1, N - 1);
    aum.push(totalAUM[endM]);
    var rSum = 0, eSum = 0, niSum = 0, cfoSum = 0;
    for (var m = y * 12; m <= endM; m++) {
      rSum += totalRevenue[m]; eSum += pnl.ebitda[m]; niSum += pnl.netIncome[m]; cfoSum += cf.cfo[m];
    }
    revenue.push(rSum); ebitda.push(eSum); netIncome.push(niSum);
    ebitdaMargin.push(rSum !== 0 ? eSum / rSum : 0);
    cfo.push(cfoSum); cashBal.push(cf.cashBalance[endM]); equity.push(bs.totalEquity[endM]);
  }
  return { aum: aum, revenue: revenue, ebitda: ebitda, netIncome: netIncome, ebitdaMargin: ebitdaMargin, cfo: cfo, cash: cashBal, equity: equity, years: years };
}

// 4j. Valuation (6 methods + blended + investor waterfall)
function calcValuation(params, scenario, consolidated, cf, N) {
  var sv = CONFIG.scenarioValuation[scenario] || CONFIG.scenarioValuation.base;
  var lastYear = consolidated.years - 1;
  var aumLast = consolidated.aum[lastYear];
  var revenueLast = consolidated.revenue[lastYear];
  var ebitdaLast = consolidated.ebitda[lastYear];

  // 1. EV/AUM
  var evAUM = aumLast * (sv.evAumMult / 100);
  // 2. EV/Revenue
  var evRevenue = revenueLast * sv.evRevMult;
  // 3. EV/EBITDA
  var evEBITDA = ebitdaLast > 0 ? ebitdaLast * sv.evEbitdaMult : 0;

  // 4. DCF
  var rf = sv.rf / 100, erp = sv.erp / 100, crp = sv.crp / 100, beta = sv.beta, g = sv.tg / 100;
  var ke = rf + beta * erp + crp;
  var wacc = ke;

  var years = consolidated.years;
  var annualCFO = [], annualCapex = [];
  for (var y = 0; y < years; y++) {
    var cfoSum = 0, capSum = 0;
    var startM = y * 12, endM = Math.min((y + 1) * 12, N);
    for (var m = startM; m < endM; m++) {
      cfoSum += cf.cfo[m]; capSum += cf.capex[m];
    }
    annualCFO.push(cfoSum); annualCapex.push(capSum);
  }
  var fcfLast = annualCFO[lastYear] + annualCapex[lastYear];
  var terminalValue = wacc > g ? (fcfLast * (1 + g)) / (wacc - g) : 0;
  var pvTerminal = terminalValue / Math.pow(1 + wacc, years);
  var pvFCFs = 0;
  for (var y = 0; y < years; y++) {
    pvFCFs += (annualCFO[y] + annualCapex[y]) / Math.pow(1 + wacc, y + 1);
  }
  var evDCF = pvFCFs + pvTerminal;

  // 5. Precedent Transactions (EV/AUM multiple from comparable deals)
  var evPrecedent = aumLast * ((sv.precedentEvAum || 3.0) / 100);

  // 6. Public Comps (EV/Revenue multiple from comparable publics)
  var evComps = revenueLast * (sv.compsEvRev || 4.0);

  // Blended EV (6 methods: original 4 weighted + 2 informational)
  var wAum = (params.wAum || 15) / 100;
  var wRev = (params.wRev || 25) / 100;
  var wEbitda = (params.wEbitda || 25) / 100;
  var wDcf = (params.wDcf || 35) / 100;
  var evBlended = evAUM * wAum + evRevenue * wRev + evEBITDA * wEbitda + evDCF * wDcf;

  // Equity Value
  var netDebt = -cf.cashBalance[N - 1];
  var equityValue = evBlended - netDebt;

  // Investor Waterfall
  var invested = params.invested;
  var investorShare = params.investorShare / 100;
  var txnCosts = equityValue * (params.transactionCosts || 0) / 100;
  var netEquity = equityValue - txnCosts;
  var optionPoolDilution = (params.optionPool || 0) / 100;
  var followOnDilution = (params.followOnDilution || 0) / 100;
  var effectiveOwnership = investorShare * (1 - optionPoolDilution) * (1 - followOnDilution);

  // Liquidation preference
  var liqPref = invested * (params.liquidationPref || 1.0);
  var liqPrefProceeds = Math.min(liqPref, netEquity * investorShare);
  var remainingAfterLiqPref = netEquity - liqPrefProceeds / investorShare * investorShare;
  // Non-participating: investor gets max(liq pref, pro-rata)
  var proRata = netEquity * effectiveOwnership;
  var exitValue = Math.max(liqPrefProceeds, proRata);

  // Cumulative dividends
  var cumDividends = 0;
  for (var m = 0; m < N; m++) cumDividends += cf.dividends[m] * investorShare;

  var totalProceeds = exitValue + cumDividends;
  var profit = totalProceeds - invested;
  var moic = invested > 0 ? totalProceeds / invested : 0;

  // Newton-Raphson IRR with actual tranche timing + dividends
  var cashFlows = [];
  if (params.trancheMonth1 > 0) cashFlows.push({ month: params.trancheMonth1, amount: -params.tranche1 });
  if (params.trancheMonth2 > 0) cashFlows.push({ month: params.trancheMonth2, amount: -params.tranche2 });
  if (params.trancheMonth3 > 0) cashFlows.push({ month: params.trancheMonth3, amount: -params.tranche3 });
  // Add dividend cash flows
  for (var m = 0; m < N; m++) {
    if (cf.dividends[m] * investorShare > 0) {
      cashFlows.push({ month: m + 1, amount: cf.dividends[m] * investorShare });
    }
  }
  cashFlows.push({ month: N, amount: exitValue });

  var irr = 0;
  if (exitValue > 0 && invested > 0) {
    var monthlyRate = 0.01;
    for (var iter = 0; iter < 200; iter++) {
      var npv = 0, dNpv = 0;
      for (var i = 0; i < cashFlows.length; i++) {
        var t = cashFlows[i].month;
        var amt = cashFlows[i].amount;
        npv += amt / Math.pow(1 + monthlyRate, t);
        dNpv += (-t * amt) / Math.pow(1 + monthlyRate, t + 1);
      }
      if (Math.abs(dNpv) < 1e-12) break;
      var newRate = monthlyRate - npv / dNpv;
      if (Math.abs(newRate - monthlyRate) < 1e-10) { monthlyRate = newRate; break; }
      monthlyRate = newRate;
    }
    irr = Math.pow(1 + monthlyRate, 12) - 1;
    if (!isFinite(irr) || isNaN(irr)) irr = 0;
  } else if (moic > 0 && moic < 1) {
    irr = Math.pow(moic, 12 / N) - 1;
  }

  return {
    evAUM: evAUM, evRevenue: evRevenue, evEBITDA: evEBITDA, evDCF: evDCF,
    evPrecedent: evPrecedent, evComps: evComps,
    evBlended: evBlended, netDebt: netDebt, equityValue: equityValue, wacc: wacc,
    invested: invested, investorShare: investorShare,
    effectiveOwnership: effectiveOwnership,
    txnCosts: txnCosts, optionPoolDilution: optionPoolDilution,
    liqPrefProceeds: liqPrefProceeds, cumDividends: cumDividends,
    exitValue: exitValue, totalProceeds: totalProceeds,
    profit: profit, moic: moic, irr: irr
  };
}

// 4k. Sensitivity Analysis (4 two-way tables)
function calcSensitivity(baseParams, scenario) {
  var tables = [];

  // Table 1: AUM growth x Fee rate -> Equity Value
  var growthRates = [0, 1, 2, 3, 5, 7];
  var feeRates = [0.5, 1.0, 1.5, 2.0, 2.5];
  var t1 = { name: 'AUM Growth \u00d7 Fee Rate \u2192 Equity Value (\u043c\u043b\u043d)', rows: growthRates, cols: feeRates,
    rowLabel: 'Inflow Growth %', colLabel: 'Mgmt Fee %', data: [], baseRow: 3, baseCol: 2 };
  for (var r = 0; r < growthRates.length; r++) {
    t1.data[r] = [];
    for (var c = 0; c < feeRates.length; c++) {
      var p = deepClone(baseParams);
      p.segments.forEach(function(s) { if (s.productType === 'open') { s.newClientsGrowth = growthRates[r]; s.mgmtFee = feeRates[c]; } });
      var res = recalculate(p, scenario, true);
      t1.data[r][c] = res.valuation.equityValue / 1e6;
    }
  }
  tables.push(t1);

  // Table 2: Exit Multiple x EBITDA Margin -> Exit Value
  var exitMults = [5, 7, 10, 12, 14];
  var marginTargets = [-10, 0, 5, 10, 15, 20]; // these are informational
  var t2 = { name: 'EBITDA Multiple \u00d7 EBITDA (\u043c\u043b\u043d) \u2192 EV/EBITDA', rows: exitMults, cols: marginTargets,
    rowLabel: 'EV/EBITDA x', colLabel: 'EBITDA \u043c\u043b\u043d', data: [], baseRow: 2, baseCol: 3 };
  for (var r = 0; r < exitMults.length; r++) {
    t2.data[r] = [];
    for (var c = 0; c < marginTargets.length; c++) {
      var ebitdaVal = marginTargets[c] * 1e6;
      t2.data[r][c] = (ebitdaVal > 0 ? ebitdaVal * exitMults[r] : 0) / 1e6;
    }
  }
  tables.push(t2);

  // Table 3: WACC x Terminal Growth -> DCF Value
  var waccRates = [15, 20, 25, 30, 35];
  var tgRates = [1, 2, 3, 4, 5];
  var t3 = { name: 'WACC \u00d7 Terminal Growth \u2192 DCF (\u043c\u043b\u043d)', rows: waccRates, cols: tgRates,
    rowLabel: 'WACC %', colLabel: 'Terminal Growth %', data: [], baseRow: 2, baseCol: 2 };
  for (var r = 0; r < waccRates.length; r++) {
    t3.data[r] = [];
    for (var c = 0; c < tgRates.length; c++) {
      var p = deepClone(baseParams);
      p.riskFreeRate = waccRates[r] - 12; // adjust Rf to hit target WACC approx
      p.terminalGrowth = tgRates[c];
      var res = recalculate(p, scenario, true);
      t3.data[r][c] = res.valuation.evDCF / 1e6;
    }
  }
  tables.push(t3);

  // Table 4: Investor Ownership x Entry Valuation -> MOIC
  var ownerships = [20, 30, 40, 50, 60, 80, 100];
  var investments = [50, 75, 100, 125, 150];
  var t4 = { name: '\u0414\u043e\u043b\u044f \u00d7 \u0418\u043d\u0432\u0435\u0441\u0442\u0438\u0446\u0438\u044f \u2192 MOIC', rows: ownerships, cols: investments,
    rowLabel: '\u0414\u043e\u043b\u044f %', colLabel: '\u0418\u043d\u0432\u0435\u0441\u0442\u0438\u0446\u0438\u044f \u043c\u043b\u043d', data: [], baseRow: 4, baseCol: 2 };
  // Use base model equity value to calculate MOIC variations
  var baseResult = recalculate(baseParams, scenario, true);
  var baseEquity = baseResult.valuation.equityValue;
  for (var r = 0; r < ownerships.length; r++) {
    t4.data[r] = [];
    for (var c = 0; c < investments.length; c++) {
      var exitVal = baseEquity * (ownerships[r] / 100);
      var moicVal = investments[c] * 1e6 > 0 ? exitVal / (investments[c] * 1e6) : 0;
      t4.data[r][c] = moicVal;
    }
  }
  tables.push(t4);

  return tables;
}

// 4l. Scenario Comparison
function calcScenarioComparison(baseParams) {
  var scenarios = ['base', 'bull', 'bear'];
  var results = {};
  scenarios.forEach(function(s) {
    results[s] = recalculate(baseParams, s, true);
  });
  return results;
}

// 4m. Cluster P&L
function calcClusterPnL(revenueSegments, segmentAUM, costs, totalAUM, N) {
  var clusters = [
    { name: '\u0418\u0414\u0423', indices: [0] },
    { name: '\u0417\u041f\u0418\u0424', indices: [1, 2, 3] },
    { name: '\u0411\u041f\u0418\u0424 / \u041e\u041f\u0418\u0424', indices: [4, 5] }
  ];
  var years = Math.ceil(N / 12);
  return clusters.map(function(cluster) {
    var pnlByYear = zeros(years);
    for (var m = 0; m < N; m++) {
      var clusterRev = 0, clusterAum = 0;
      cluster.indices.forEach(function(si) {
        clusterRev += revenueSegments[si].total[m];
        clusterAum += segmentAUM[si].balance[m];
      });
      var aumShare = totalAUM[m] > 0 ? clusterAum / totalAUM[m] : 0;
      var y = Math.floor(m / 12);
      pnlByYear[y] += clusterRev - costs.totalCosts[m] * aumShare;
    }
    return { name: cluster.name, years: pnlByYear };
  });
}

// 4n. Checks
function calcChecks(bs, segmentAUM, cf, pnl, params, regCap) {
  var N = params.horizon;
  var checks = [];

  var balanceOK = true;
  for (var m = 0; m < N; m++) {
    if (Math.abs(bs.balanceCheck[m]) > 1) { balanceOK = false; break; }
  }
  checks.push({ name: '\u0411\u0430\u043b\u0430\u043d\u0441 \u0441\u0445\u043e\u0434\u0438\u0442\u0441\u044f (\u0432\u0441\u0435 \u043c\u0435\u0441\u044f\u0446\u044b)', ok: balanceOK, desc: 'Assets = Liabilities + Equity (\u00b11 RUB)' });

  var aumOK = true;
  for (var i = 0; i < segmentAUM.length; i++) {
    for (var m = 0; m < N; m++) { if (segmentAUM[i].balance[m] < -1) { aumOK = false; break; } }
    if (!aumOK) break;
  }
  checks.push({ name: 'AUM \u2265 0 (\u0432\u0441\u0435 \u0441\u0435\u0433\u043c\u0435\u043d\u0442\u044b)', ok: aumOK });

  var cashMatch = Math.abs(cf.cashBalance[N - 1] - bs.cash[N - 1]) < 1;
  checks.push({ name: '\u041a\u0430\u0441\u0441\u0430 CF = \u041a\u0430\u0441\u0441\u0430 BS (M' + N + ')', ok: cashMatch });

  var cashNonNeg = true;
  for (var m = 0; m < N; m++) { if (cf.cashBalance[m] < -1) { cashNonNeg = false; break; } }
  checks.push({ name: '\u041e\u0441\u0442\u0430\u0442\u043e\u043a \u0414\u0421 \u2265 0', ok: cashNonNeg });

  // Regulatory capital
  var regCapOK = true;
  for (var m = 0; m < N; m++) {
    if (regCap.compliant[m] === 0) { regCapOK = false; break; }
  }
  checks.push({ name: '\u0420\u0435\u0433\u0443\u043b\u044f\u0442\u043e\u0440\u043d\u044b\u0439 \u043a\u0430\u043f\u0438\u0442\u0430\u043b', ok: regCapOK,
    desc: '\u0411\u0443\u0444\u0435\u0440 M' + N + ': ' + (regCap.buffer[N - 1]).toFixed(1) + 'x' });

  var taxOK = true;
  for (var m = 0; m < N; m++) {
    var expected = Math.max(0, pnl.ebit[m]) * (params.taxRate / 100);
    if (Math.abs(pnl.tax[m] - expected) > 1) { taxOK = false; break; }
  }
  checks.push({ name: '\u041d\u0430\u043b\u043e\u0433 = ' + params.taxRate + '% \u043e\u0442 \u043f\u043e\u043b\u043e\u0436. EBIT', ok: taxOK });

  var noNaN = true;
  ['ebitda', 'netIncome', 'ebit', 'tax'].forEach(function(k) { pnl[k].forEach(function(v) { if (!isFinite(v)) noNaN = false; }); });
  cf.cashBalance.forEach(function(v) { if (!isFinite(v)) noNaN = false; });
  checks.push({ name: '\u041d\u0435\u0442 NaN / Infinity', ok: noNaN });

  checks.push({ name: '\u0421\u0446\u0435\u043d\u0430\u0440\u0438\u0439 \u0430\u043a\u0442\u0438\u0432\u0435\u043d', ok: true });
  return checks;
}

// 4o. Validation warnings
function validateModel(model) {
  var warnings = [];
  if (!model) return warnings;

  if (model.balanceSheet && model.balanceSheet.balanceCheck) {
    for (var m = 0; m < model.params.horizon; m++) {
      if (Math.abs(model.balanceSheet.balanceCheck[m]) > 1) {
        warnings.push({ level: 'error', msg: '\u0411\u0430\u043b\u0430\u043d\u0441 \u043d\u0435 \u0441\u0445\u043e\u0434\u0438\u0442\u0441\u044f \u0432 \u043c\u0435\u0441\u044f\u0446\u0435 ' + (m + 1) + ' (\u0434\u0435\u043b\u044c\u0442\u0430: ' + model.balanceSheet.balanceCheck[m].toFixed(0) + ')' });
        break;
      }
    }
  }

  if (model.regCap) {
    var N = model.params.horizon;
    for (var m = 0; m < N; m++) {
      if (model.regCap.compliant[m] === 0) {
        warnings.push({ level: 'error', msg: '\u041a\u0430\u043f\u0438\u0442\u0430\u043b \u043d\u0438\u0436\u0435 \u0442\u0440\u0435\u0431\u0443\u0435\u043c\u043e\u0433\u043e \u0432 M' + (m + 1) });
        break;
      }
    }
  }

  if (model.cashFlow) {
    for (var m = 0; m < model.params.horizon; m++) {
      if (model.cashFlow.cashBalance[m] < -1) {
        warnings.push({ level: 'error', msg: '\u041e\u0442\u0440\u0438\u0446\u0430\u0442\u0435\u043b\u044c\u043d\u044b\u0439 \u043e\u0441\u0442\u0430\u0442\u043e\u043a \u0414\u0421 \u0432 M' + (m + 1) });
        break;
      }
    }
  }

  if (model.valuation && model.valuation.investorShare <= 0) {
    warnings.push({ level: 'warn', msg: '\u0414\u043e\u043b\u044f \u0438\u043d\u0432\u0435\u0441\u0442\u043e\u0440\u0430 = 0%' });
  }

  if (model.valuation && model.valuation.invested > 0 && model.params) {
    var trancheSum = (model.params.tranche1 || 0) + (model.params.tranche2 || 0) + (model.params.tranche3 || 0);
    if (Math.abs(trancheSum - model.valuation.invested) > 1) {
      warnings.push({ level: 'warn', msg: '\u0421\u0443\u043c\u043c\u0430 \u0442\u0440\u0430\u043d\u0448\u0435\u0439 (' + fmtM(trancheSum) + ') \u2260 \u043a\u0430\u043f\u0438\u0442\u0430\u043b\u0443 \u0438\u043d\u0432\u0435\u0441\u0442\u043e\u0440\u0430 (' + fmtM(model.valuation.invested) + ')' });
    }
  }

  if (model.pnl && model.cashFlow) {
    var hasNaN = false;
    ['ebitda', 'netIncome'].forEach(function(k) { if (model.pnl[k]) model.pnl[k].forEach(function(v) { if (!isFinite(v)) hasNaN = true; }); });
    if (model.cashFlow.cashBalance) model.cashFlow.cashBalance.forEach(function(v) { if (!isFinite(v)) hasNaN = true; });
    if (hasNaN) warnings.push({ level: 'error', msg: 'NaN/Infinity \u0432 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442\u0430\u0445' });
  }

  return warnings;
}


// ================================================================
// 5. MASTER RECALCULATE
// ================================================================
function recalculate(params, scenario, skipSensitivity) {
  var N = params.horizon;
  var sm = CONFIG.scenarioMultipliers[scenario] || CONFIG.scenarioMultipliers.base;

  var aumResult = calcAUM(params, sm);
  var segmentAUM = aumResult.segments;
  var totalAUM = aumResult.totalAUM;

  var totalInflows = zeros(N);
  for (var m = 0; m < N; m++) {
    totalInflows[m] = segmentAUM.reduce(function(s, seg) { return s + seg.inflow[m]; }, 0);
  }

  var revResult = calcRevenue(params, sm, segmentAUM);
  var headcount = calcHeadcount(params, totalAUM, sm);
  var costs = calcCosts(params, sm, totalAUM, totalInflows, revResult.totalPerfFee, headcount, segmentAUM);
  var pnl = calcPnL(params, revResult.totalRevenue, costs);
  var cashFlow = calcCashFlow(params, pnl, revResult.totalRevenue, costs.totalCosts);
  var balanceSheet = calcBalanceSheet(params, pnl, cashFlow, revResult.totalRevenue, costs.totalCosts);
  var regCap = calcRegulatoryCapital(totalAUM, balanceSheet, N);
  var consolidated = calcConsolidated(N, totalAUM, revResult.totalRevenue, pnl, cashFlow, balanceSheet);
  var valuation = calcValuation(params, scenario, consolidated, cashFlow, N);
  var clusterPnL = calcClusterPnL(revResult.revenueSegments, segmentAUM, costs, totalAUM, N);
  var checks = calcChecks(balanceSheet, segmentAUM, cashFlow, pnl, params, regCap);
  var warnings = validateModel({
    totalAUM: totalAUM, pnl: pnl, cashFlow: cashFlow, balanceSheet: balanceSheet,
    valuation: valuation, params: params, regCap: regCap
  });

  var result = {
    segmentAUM: segmentAUM, totalAUM: totalAUM,
    revenueSegments: revResult.revenueSegments, totalRevenue: revResult.totalRevenue,
    totalMgmtFee: revResult.totalMgmtFee, totalPerfFee: revResult.totalPerfFee,
    totalSubFee: revResult.totalSubFee, totalRedFee: revResult.totalRedFee,
    totalStructFee: revResult.totalStructFee,
    costs: costs, headcount: headcount, pnl: pnl, cashFlow: cashFlow,
    balanceSheet: balanceSheet, regCap: regCap,
    consolidated: consolidated, valuation: valuation, clusterPnL: clusterPnL,
    checks: checks, warnings: warnings, params: params
  };

  return result;
}


// ================================================================
// 6. FORMATTING
// ================================================================
function fmtB(v) { if (!isFinite(v)) return 'N/A'; return (v / 1e9).toFixed(1) + ' \u043c\u043b\u0440\u0434'; }
function fmtM(v) { if (!isFinite(v)) return 'N/A'; return (v / 1e6).toFixed(1) + ' \u043c\u043b\u043d'; }
function fmtMshort(v) { if (!isFinite(v)) return 'N/A'; return (v / 1e6).toFixed(0); }
function fmtPct(v) { if (!isFinite(v)) return 'N/A'; return (v * 100).toFixed(1) + '%'; }
function fmtX(v) { if (!isFinite(v)) return 'N/A'; return v.toFixed(2) + 'x'; }
function fmtRub(v) {
  if (!isFinite(v)) return 'N/A';
  if (Math.abs(v) >= 1e9) return fmtB(v);
  if (Math.abs(v) >= 1e6) return fmtM(v);
  if (Math.abs(v) >= 1e3) return (v / 1e3).toFixed(0) + ' \u0442\u044b\u0441';
  return v.toFixed(0);
}
function fmtNum(v) { if (!isFinite(v)) return 'N/A'; return v.toFixed(1); }


// ================================================================
// 7. STATE & AUDIT TRAIL
// ================================================================
var MODEL = null;
var currentScenario = 'base';
var AUDIT_LOG = [];
var previousParams = null;

function recordAuditEntry(field, oldVal, newVal, oldValuation, newValuation) {
  AUDIT_LOG.push({
    time: new Date().toLocaleTimeString(),
    field: field,
    oldVal: oldVal,
    newVal: newVal,
    deltaEV: newValuation - oldValuation
  });
  if (AUDIT_LOG.length > 50) AUDIT_LOG.shift();
}

function diffParams(oldP, newP) {
  if (!oldP || !newP) return [];
  var diffs = [];
  var keys = ['investorShare', 'taxRate', 'riskFreeRate', 'erp', 'crp', 'terminalGrowth',
    'evAumMult', 'evRevMult', 'evEbitdaMult', 'avgSalary', 'rentPerSqm', 'horizon',
    'transactionCosts', 'optionPool', 'liquidationPref', 'followOnDilution', 'dividendPayout'];
  keys.forEach(function(k) {
    if (oldP[k] !== undefined && newP[k] !== undefined && oldP[k] !== newP[k]) {
      diffs.push({ field: k, oldVal: oldP[k], newVal: newP[k] });
    }
  });
  return diffs;
}


// ================================================================
// 8. RENDERING
// ================================================================
var chartInstances = {};
function makeChart(id, config) {
  if (chartInstances[id]) { chartInstances[id].destroy(); }
  var el = document.getElementById(id);
  if (!el) return null;
  chartInstances[id] = new Chart(el, config);
  return chartInstances[id];
}
function destroyAllCharts() {
  Object.keys(chartInstances).forEach(function(id) { chartInstances[id].destroy(); delete chartInstances[id]; });
}

function getMonthLabels() {
  var labels = [];
  for (var i = 0; i < MODEL.params.horizon; i++) labels.push('M' + (i + 1));
  return labels;
}

function renderKPIs() {
  var v = MODEL.valuation;
  var cons = MODEL.consolidated;
  var N = MODEL.params.horizon;
  var lastYear = cons.years - 1;
  var aumLast = MODEL.totalAUM[N - 1];
  var reqCap = MODEL.regCap.required[N - 1];
  var equityLast = MODEL.balanceSheet.totalEquity[N - 1];
  var cashRunway = MODEL.cashFlow.cashRunway[N - 1];

  var kpis = [
    { label: 'AUM (M' + N + ')', value: fmtB(aumLast), sub: '\u0412\u0441\u0435\u0433\u043e \u043a\u043b\u0438\u0435\u043d\u0442\u043e\u0432: ' + Math.round(MODEL.segmentAUM.reduce(function(s, seg) { return s + seg.clients[N - 1]; }, 0)), tip: '\u0421\u043d\u0438\u0437\u0443 \u0432\u0432\u0435\u0440\u0445: \u043a\u043b\u0438\u0435\u043d\u0442\u044b \u00d7 \u0441\u0440.\u0447\u0435\u043a', hl: false },
    { label: '\u0412\u044b\u0440\u0443\u0447\u043a\u0430 Y' + cons.years, value: fmtM(cons.revenue[lastYear]), sub: '\u0413\u043e\u0434\u043e\u0432\u0430\u044f', tip: 'MgmtFee + PerfFee + Sub + Red + Struct + Adj', hl: false },
    { label: 'EBITDA Y' + cons.years, value: fmtM(cons.ebitda[lastYear]), sub: '\u041c\u0430\u0440\u0436\u0430 ' + fmtPct(cons.ebitdaMargin[lastYear]), tip: 'Revenue \u2212 9 \u043a\u0430\u0442\u0435\u0433\u043e\u0440\u0438\u0439 \u0440\u0430\u0441\u0445\u043e\u0434\u043e\u0432', hl: false },
    { label: 'Equity Value', value: fmtRub(v.equityValue), sub: 'EV: ' + fmtRub(v.evBlended), tip: 'Blended 6 \u043c\u0435\u0442\u043e\u0434\u043e\u0432 + Cash', hl: true },
    { label: 'MOIC', value: fmtX(v.moic), sub: '\u0434\u043e\u043b\u044f ' + (v.effectiveOwnership * 100).toFixed(0) + '%', tip: '\u0421 \u0443\u0447\u0451\u0442\u043e\u043c dilution + liq pref', hl: true },
    { label: 'IRR', value: fmtPct(v.irr), sub: 'Cash runway: ' + (cashRunway > 100 ? '\u221e' : cashRunway.toFixed(0) + ' \u043c\u0435\u0441.'), tip: 'Newton-Raphson \u0441 \u0434\u0438\u0432\u0438\u0434\u0435\u043d\u0434\u0430\u043c\u0438', hl: true }
  ];

  var strip = document.getElementById('kpi-strip');
  if (!strip) return;
  strip.innerHTML = kpis.map(function(k) {
    return '<div class="kpi-card' + (k.hl ? ' highlight' : '') + '">' +
      '<div class="kpi-label">' + k.label + '</div>' +
      '<div class="kpi-value">' + k.value + '</div>' +
      '<div class="kpi-sub">' + k.sub + '</div>' +
      '<div class="kpi-tooltip">' + k.tip + '</div></div>';
  }).join('');
}

function renderWarnings() {
  var panel = document.getElementById('model-warnings');
  if (!panel) return;
  var warnings = MODEL.warnings.filter(function(w) { return w.level !== 'info'; });
  if (warnings.length === 0) { panel.classList.add('hidden'); panel.innerHTML = ''; return; }
  panel.classList.remove('hidden');
  panel.innerHTML = '<div class="warnings-title">\u041f\u0440\u0435\u0434\u0443\u043f\u0440\u0435\u0436\u0434\u0435\u043d\u0438\u044f \u043c\u043e\u0434\u0435\u043b\u0438</div>' +
    warnings.map(function(w) {
      return '<div class="warning-item' + (w.level === 'error' ? ' error' : '') + '">' + w.msg + '</div>';
    }).join('');
}

function renderAUMCharts() {
  var ml = getMonthLabels();
  var segColors = ['#c8a864', '#3498db', '#2ecc71', '#e74c3c', '#9b59b6', '#e67e22'];
  var segLabels = CONFIG.SEGMENT_LABELS;
  var N = MODEL.params.horizon;

  makeChart('chart-aum-total', {
    type: 'line',
    data: { labels: ml, datasets: [{ label: '\u041e\u0431\u0449\u0438\u0439 AUM', data: MODEL.totalAUM.map(function(v) { return v / 1e9; }), borderColor: '#c8a864', backgroundColor: 'rgba(200,168,100,0.1)', fill: true, tension: 0.3 }] },
    options: { plugins: { legend: { display: false } }, scales: { y: { title: { display: true, text: '\u043c\u043b\u0440\u0434 RUB' }, grid: { color: '#222' } }, x: { grid: { display: false } } } }
  });

  var segData = {};
  MODEL.segmentAUM.forEach(function(seg) { segData[seg.id] = seg.balance; });
  makeChart('chart-aum-segments', {
    type: 'bar',
    data: { labels: ml, datasets: CONFIG.SEGMENT_IDS.map(function(k, i) { return { label: segLabels[i], data: (segData[k] || zeros(N)).map(function(v) { return v / 1e9; }), backgroundColor: segColors[i], borderWidth: 0 }; }) },
    options: { plugins: { legend: { position: 'bottom' } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, title: { display: true, text: '\u043c\u043b\u0440\u0434 RUB' }, grid: { color: '#222' } } } }
  });

  var m35vals = CONFIG.SEGMENT_IDS.map(function(k) { return (segData[k] || zeros(N))[N - 1]; });
  makeChart('chart-aum-pie', {
    type: 'doughnut',
    data: { labels: segLabels, datasets: [{ data: m35vals.map(function(v) { return v / 1e9; }), backgroundColor: segColors, borderWidth: 0 }] },
    options: { plugins: { legend: { position: 'right' } }, cutout: '60%' }
  });

  // Client count chart
  var clientData = MODEL.segmentAUM.map(function(seg, i) {
    return { label: segLabels[i], data: seg.clients, backgroundColor: segColors[i], borderWidth: 0 };
  }).filter(function(d) { return d.data.some(function(v) { return v > 0; }); });
  makeChart('chart-clients', {
    type: 'bar',
    data: { labels: ml, datasets: clientData },
    options: { plugins: { legend: { position: 'bottom' } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, title: { display: true, text: '\u043a\u043b\u0438\u0435\u043d\u0442\u043e\u0432' }, grid: { color: '#222' } } } }
  });
}

function renderRevenueCharts() {
  var ml = getMonthLabels();
  makeChart('chart-revenue-monthly', {
    type: 'bar',
    data: { labels: ml, datasets: [{ label: '\u0412\u044b\u0440\u0443\u0447\u043a\u0430', data: MODEL.totalRevenue.map(function(v) { return v / 1e6; }), backgroundColor: '#c8a864', borderWidth: 0 }] },
    options: { plugins: { legend: { display: false } }, scales: { y: { title: { display: true, text: '\u043c\u043b\u043d RUB' }, grid: { color: '#222' } }, x: { grid: { display: false } } } }
  });
  // Revenue by type
  makeChart('chart-revenue-split', {
    type: 'bar',
    data: { labels: ml, datasets: [
      { label: '\u0423\u043f\u0440. \u0432\u043e\u0437\u043d\u0430\u0433\u0440.', data: MODEL.totalMgmtFee.map(function(v) { return v / 1e6; }), backgroundColor: '#3498db' },
      { label: 'Perf. fee', data: MODEL.totalPerfFee.map(function(v) { return v / 1e6; }), backgroundColor: '#c8a864' },
      { label: 'Sub + Red + Struct', data: MODEL.totalRevenue.map(function(v, i) { return (MODEL.totalSubFee[i] + MODEL.totalRedFee[i] + MODEL.totalStructFee[i]) / 1e6; }), backgroundColor: '#2ecc71' }
    ] },
    options: { plugins: { legend: { position: 'bottom' } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, title: { display: true, text: '\u043c\u043b\u043d RUB' }, grid: { color: '#222' } } } }
  });
}

function renderCostCharts() {
  var ml = getMonthLabels();
  // Cost by 9 drivers stacked
  makeChart('chart-costs-drivers', {
    type: 'bar',
    data: { labels: ml, datasets: [
      { label: '\u041a\u043e\u043c\u0430\u043d\u0434\u0430', data: MODEL.costs.team.map(function(v) { return v / 1e6; }), backgroundColor: '#c8a864' },
      { label: '\u041c\u0430\u0440\u043a\u0435\u0442\u0438\u043d\u0433', data: MODEL.costs.marketing.map(function(v) { return v / 1e6; }), backgroundColor: '#3498db' },
      { label: 'IT', data: MODEL.costs.it.map(function(v) { return v / 1e6; }), backgroundColor: '#2ecc71' },
      { label: '\u0414\u0435\u043f\u043e\u0437\u0438\u0442\u0430\u0440\u0438\u0439', data: MODEL.costs.depository.map(function(v) { return v / 1e6; }), backgroundColor: '#e74c3c' },
      { label: '\u0410\u0443\u0434\u0438\u0442', data: MODEL.costs.audit.map(function(v) { return v / 1e6; }), backgroundColor: '#9b59b6' },
      { label: 'Compliance', data: MODEL.costs.compliance.map(function(v) { return v / 1e6; }), backgroundColor: '#e67e22' },
      { label: '\u041b\u0438\u0446\u0435\u043d\u0437\u0438\u0438', data: MODEL.costs.licensing.map(function(v) { return v / 1e6; }), backgroundColor: '#1abc9c' },
      { label: '\u0411\u0440\u043e\u043a\u0435\u0440\u044b', data: MODEL.costs.brokers.map(function(v) { return v / 1e6; }), backgroundColor: '#34495e' },
      { label: '\u0410\u0434\u043c\u0438\u043d. \u0444\u043e\u043d\u0434\u043e\u0432', data: MODEL.costs.fundAdmin.map(function(v) { return v / 1e6; }), backgroundColor: '#f39c12' }
    ] },
    options: { plugins: { legend: { position: 'bottom' } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, title: { display: true, text: '\u043c\u043b\u043d RUB' }, grid: { color: '#222' } } } }
  });

  // Fixed vs Variable
  makeChart('chart-costs-split', {
    type: 'bar',
    data: { labels: ml, datasets: [
      { label: '\u041f\u043e\u0441\u0442\u043e\u044f\u043d\u043d\u044b\u0435', data: MODEL.costs.totalFixed.map(function(v) { return v / 1e6; }), backgroundColor: '#3498db' },
      { label: '\u041f\u0435\u0440\u0435\u043c\u0435\u043d\u043d\u044b\u0435', data: MODEL.costs.totalVariable.map(function(v) { return v / 1e6; }), backgroundColor: '#e67e22' }
    ] },
    options: { plugins: { legend: { position: 'bottom' } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, title: { display: true, text: '\u043c\u043b\u043d RUB' }, grid: { color: '#222' } } } }
  });

  // Headcount by department
  var hc = MODEL.headcount;
  makeChart('chart-headcount', {
    type: 'bar',
    data: { labels: ml, datasets: [
      { label: '\u0423\u043f\u0440\u0430\u0432\u043b\u0435\u043d\u0438\u0435', data: hc.management, backgroundColor: '#c8a864' },
      { label: 'PM', data: hc.pm, backgroundColor: '#3498db' },
      { label: 'Operations', data: hc.operations, backgroundColor: '#2ecc71' },
      { label: 'Sales', data: hc.sales, backgroundColor: '#e74c3c' },
      { label: 'Compliance', data: hc.compliance, backgroundColor: '#9b59b6' },
      { label: 'IT', data: hc.it, backgroundColor: '#e67e22' },
      { label: 'Support', data: hc.support, backgroundColor: '#1abc9c' }
    ] },
    options: { plugins: { legend: { position: 'bottom' } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, title: { display: true, text: '\u0447\u0435\u043b.' }, grid: { color: '#222' } } } }
  });
}

function renderPnLCharts() {
  var ml = getMonthLabels();
  var N = MODEL.params.horizon;
  makeChart('chart-ebitda', {
    type: 'bar',
    data: { labels: ml, datasets: [{ label: 'EBITDA', data: MODEL.pnl.ebitda.map(function(v) { return v / 1e6; }), backgroundColor: MODEL.pnl.ebitda.map(function(v) { return v >= 0 ? '#2ecc71' : '#e74c3c'; }), borderWidth: 0 }] },
    options: { plugins: { legend: { display: false } }, scales: { y: { title: { display: true, text: '\u043c\u043b\u043d RUB' }, grid: { color: '#222' } }, x: { grid: { display: false } } } }
  });

  makeChart('chart-margins', {
    type: 'line',
    data: { labels: ml, datasets: [
      { label: '\u041c\u0430\u0440\u0436\u0430 EBITDA', data: MODEL.pnl.ebitdaMargin.map(function(v) { return v * 100; }), borderColor: '#c8a864', tension: 0.3 },
      { label: '\u0427\u0438\u0441\u0442\u0430\u044f \u043c\u0430\u0440\u0436\u0430', data: MODEL.pnl.netMargin.map(function(v) { return v * 100; }), borderColor: '#3498db', tension: 0.3 }
    ] },
    options: { plugins: { legend: { position: 'bottom' } }, scales: { y: { title: { display: true, text: '%' }, grid: { color: '#222' } }, x: { grid: { display: false } } } }
  });

  // Consolidated table
  var cons = MODEL.consolidated;
  var yearLabels = [];
  for (var y = 0; y < cons.years; y++) yearLabels.push('\u0413\u043e\u0434 ' + (y + 1));
  var bsCheck = MODEL.balanceSheet.balanceCheck;
  var checkVals = [];
  for (var y = 0; y < cons.years; y++) {
    var endM = Math.min((y + 1) * 12 - 1, N - 1);
    checkVals.push(bsCheck[endM]);
  }
  var checkOK = checkVals.every(function(v) { return Math.abs(v) <= 1; });

  var th = '<th>\u041f\u043e\u043a\u0430\u0437\u0430\u0442\u0435\u043b\u044c</th>' + yearLabels.map(function(l) { return '<th>' + l + '</th>'; }).join('');
  function row(label, vals, fmt, cls) {
    return '<tr><td>' + label + '</td>' + vals.map(function(v) {
      var c = cls || (v >= 0 ? 'positive' : 'negative');
      return '<td class="number ' + c + '">' + fmt(v) + '</td>';
    }).join('') + '</tr>';
  }

  var html = '<thead><tr>' + th + '</tr></thead><tbody>' +
    row('AUM', cons.aum, fmtB, '') +
    row('\u0412\u044b\u0440\u0443\u0447\u043a\u0430', cons.revenue, fmtM, '') +
    row('EBITDA', cons.ebitda, fmtM) +
    row('\u041c\u0430\u0440\u0436\u0430 EBITDA', cons.ebitdaMargin, fmtPct, '') +
    row('\u0427\u0438\u0441\u0442\u0430\u044f \u043f\u0440\u0438\u0431\u044b\u043b\u044c', cons.netIncome, fmtM) +
    row('CFO', cons.cfo, fmtM) +
    row('\u041e\u0441\u0442\u0430\u0442\u043e\u043a \u0414\u0421', cons.cash, fmtM, '') +
    row('\u0421\u043e\u0431\u0441\u0442\u0432. \u043a\u0430\u043f\u0438\u0442\u0430\u043b', cons.equity, fmtM, '') +
    '<tr class="balance-check-row ' + (checkOK ? 'ok' : 'fail') + '"><td>Balance Check</td>' +
    checkVals.map(function(v) { return '<td class="number">' + v.toFixed(0) + '</td>'; }).join('') +
    '</tr></tbody>';
  var tbl = document.getElementById('table-consolidated');
  if (tbl) tbl.innerHTML = html;

  // Cluster P&L
  var cl = MODEL.clusterPnL;
  var yl = yearLabels;
  makeChart('chart-cluster-pnl', {
    type: 'bar',
    data: { labels: yl, datasets: cl.map(function(c, i) { return { label: c.name, data: c.years.map(function(v) { return v / 1e6; }), backgroundColor: ['#c8a864', '#3498db', '#9b59b6'][i] }; }) },
    options: { plugins: { legend: { position: 'bottom' } }, scales: { y: { title: { display: true, text: '\u043c\u043b\u043d RUB' }, grid: { color: '#222' } }, x: { grid: { display: false } } } }
  });

  var cum = 0;
  var cumNI = MODEL.pnl.netIncome.map(function(v) { cum += v; return cum; });
  makeChart('chart-cumulative-ni', {
    type: 'line',
    data: { labels: ml, datasets: [{ label: '\u041a\u0443\u043c\u0443\u043b\u044f\u0442\u0438\u0432\u043d\u0430\u044f \u043f\u0440\u0438\u0431\u044b\u043b\u044c', data: cumNI.map(function(v) { return v / 1e6; }), borderColor: '#2ecc71', backgroundColor: 'rgba(46,204,113,0.1)', fill: true, tension: 0.3 }] },
    options: { plugins: { legend: { display: false } }, scales: { y: { title: { display: true, text: '\u043c\u043b\u043d RUB' }, grid: { color: '#222' } }, x: { grid: { display: false } } } }
  });
}

function renderCashFlowCharts() {
  var ml = getMonthLabels();
  makeChart('chart-cash-balance', {
    type: 'line',
    data: { labels: ml, datasets: [
      { label: '\u041e\u0441\u0442\u0430\u0442\u043e\u043a \u0414\u0421', data: MODEL.cashFlow.cashBalance.map(function(v) { return v / 1e6; }), borderColor: '#c8a864', backgroundColor: 'rgba(200,168,100,0.1)', fill: true, tension: 0.3 },
      { label: 'Cash Runway (\u043c\u0435\u0441.)', data: MODEL.cashFlow.cashRunway.map(function(v) { return Math.min(v, 24); }), borderColor: '#e74c3c', borderDash: [5, 5], yAxisID: 'y1', tension: 0.3 }
    ] },
    options: { plugins: { legend: { position: 'bottom' } }, scales: { y: { title: { display: true, text: '\u043c\u043b\u043d RUB' }, grid: { color: '#222' } }, y1: { position: 'right', title: { display: true, text: '\u043c\u0435\u0441\u044f\u0446\u0435\u0432' }, grid: { display: false } }, x: { grid: { display: false } } } }
  });

  makeChart('chart-cf-sections', {
    type: 'bar',
    data: { labels: ml, datasets: [
      { label: 'CFO', data: MODEL.cashFlow.cfo.map(function(v) { return v / 1e6; }), backgroundColor: '#2ecc71' },
      { label: 'CFI', data: MODEL.cashFlow.cfi.map(function(v) { return v / 1e6; }), backgroundColor: '#e74c3c' },
      { label: 'CFF', data: MODEL.cashFlow.cff.map(function(v) { return v / 1e6; }), backgroundColor: '#3498db' }
    ] },
    options: { plugins: { legend: { position: 'bottom' } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, title: { display: true, text: '\u043c\u043b\u043d RUB' }, grid: { color: '#222' } } } }
  });
}

function renderValuation() {
  var v = MODEL.valuation;
  var p = MODEL.params;
  var methods = [
    { name: 'EV / AUM', amount: v.evAUM, weight: (p.wAum || 15) + '%' },
    { name: 'EV / Revenue', amount: v.evRevenue, weight: (p.wRev || 25) + '%' },
    { name: 'EV / EBITDA', amount: v.evEBITDA, weight: (p.wEbitda || 25) + '%' },
    { name: 'DCF', amount: v.evDCF, weight: (p.wDcf || 35) + '%' },
    { name: 'Precedent Txns', amount: v.evPrecedent, weight: '\u0441\u043f\u0440\u0430\u0432\u043e\u0447\u043d\u043e' },
    { name: 'Public Comps', amount: v.evComps, weight: '\u0441\u043f\u0440\u0430\u0432\u043e\u0447\u043d\u043e' }
  ];
  var vmEl = document.getElementById('val-methods');
  if (vmEl) {
    vmEl.innerHTML = methods.map(function(m) {
      var isRef = m.weight === '\u0441\u043f\u0440\u0430\u0432\u043e\u0447\u043d\u043e';
      return '<div class="val-method' + (isRef ? ' reference' : '') + '">' +
        '<div class="val-name">' + m.name + (isRef ? ' *' : '') + '</div>' +
        '<div class="val-amount">' + fmtRub(m.amount) + '</div>' +
        '<div class="val-weight">' + (isRef ? '\u0421\u043f\u0440\u0430\u0432\u043e\u0447\u043d\u043e' : '\u0412\u0435\u0441: ' + m.weight) + '</div></div>';
    }).join('');
  }

  var bridgeEl = document.getElementById('equity-bridge');
  if (bridgeEl) {
    var cashLast = MODEL.cashFlow.cashBalance[MODEL.params.horizon - 1];
    bridgeEl.innerHTML = '<div style="margin-top:24px">' +
      '<div class="bridge-row"><span class="bridge-label">EV (\u0441\u0440\u0435\u0434\u043d\u0435\u0432\u0437\u0432\u0435\u0448\u0435\u043d\u043d\u0430\u044f)</span><span class="bridge-value">' + fmtRub(v.evBlended) + '</span></div>' +
      '<div class="bridge-row"><span class="bridge-label">\u041c\u0438\u043d\u0443\u0441: Net Debt (= \u2212cash ' + fmtRub(cashLast) + ')</span><span class="bridge-value positive">+ ' + fmtRub(Math.abs(v.netDebt)) + '</span></div>' +
      '<div class="bridge-row total"><span class="bridge-label">Equity Value</span><span class="bridge-value">' + fmtRub(v.equityValue) + '</span></div></div>';
  }
}

function renderInvestor() {
  var v = MODEL.valuation;
  var N = MODEL.params.horizon;
  var metricsEl = document.getElementById('investor-metrics');
  if (metricsEl) {
    metricsEl.innerHTML =
      '<div class="inv-card"><div class="inv-label">\u0418\u043d\u0432\u0435\u0441\u0442\u0438\u0440\u043e\u0432\u0430\u043d\u043e</div><div class="inv-value">' + fmtM(v.invested) + '</div></div>' +
      '<div class="inv-card"><div class="inv-label">Exit Value (' + (v.effectiveOwnership * 100).toFixed(0) + '%)</div><div class="inv-value" style="color:#2ecc71">' + fmtRub(v.exitValue) + '</div></div>' +
      '<div class="inv-card moic"><div class="inv-label">MOIC</div><div class="inv-value">' + fmtX(v.moic) + '</div></div>' +
      '<div class="inv-card irr"><div class="inv-label">IRR</div><div class="inv-value">' + fmtPct(v.irr) + '</div></div>';
  }

  // Waterfall table
  var wfEl = document.getElementById('investor-waterfall');
  if (wfEl) {
    wfEl.innerHTML = '<table class="data-table"><thead><tr><th>Waterfall Step</th><th>\u0417\u043d\u0430\u0447\u0435\u043d\u0438\u0435</th></tr></thead><tbody>' +
      '<tr><td>Equity Value</td><td class="number">' + fmtRub(v.equityValue) + '</td></tr>' +
      '<tr><td>(-) Transaction Costs (' + (MODEL.params.transactionCosts || 0) + '%)</td><td class="number negative">' + fmtRub(-v.txnCosts) + '</td></tr>' +
      '<tr><td>(-) Option Pool (' + (MODEL.params.optionPool || 0) + '%)</td><td class="number">' + fmtPct(v.optionPoolDilution) + '</td></tr>' +
      '<tr><td>(-) Follow-on Dilution (' + (MODEL.params.followOnDilution || 0) + '%)</td><td class="number">' + fmtPct(v.effectiveOwnership - v.investorShare) + '</td></tr>' +
      '<tr><td>\u042d\u0444\u0444\u0435\u043a\u0442\u0438\u0432\u043d\u0430\u044f \u0434\u043e\u043b\u044f</td><td class="number">' + fmtPct(v.effectiveOwnership) + '</td></tr>' +
      '<tr><td>Liq Pref (' + (MODEL.params.liquidationPref || 1) + 'x)</td><td class="number">' + fmtRub(v.liqPrefProceeds) + '</td></tr>' +
      '<tr><td>\u041a\u0443\u043c. \u0434\u0438\u0432\u0438\u0434\u0435\u043d\u0434\u044b</td><td class="number">' + fmtRub(v.cumDividends) + '</td></tr>' +
      '<tr style="font-weight:bold;border-top:2px solid var(--accent)"><td>Exit Value \u0438\u043d\u0432\u0435\u0441\u0442\u043e\u0440\u0430</td><td class="number" style="color:var(--accent)">' + fmtRub(v.exitValue) + '</td></tr>' +
      '<tr style="font-weight:bold"><td>\u0418\u0442\u043e\u0433\u043e (+ \u0434\u0438\u0432\u0438\u0434\u0435\u043d\u0434\u044b)</td><td class="number" style="color:var(--green)">' + fmtRub(v.totalProceeds) + '</td></tr>' +
      '</tbody></table>';
  }

  // Balance sheet charts
  var bs = MODEL.balanceSheet;
  var m35 = N - 1;
  makeChart('chart-bs-assets', {
    type: 'doughnut',
    data: { labels: ['\u0414\u0435\u043d\u0435\u0436\u043d\u044b\u0435 \u0441\u0440\u0435\u0434\u0441\u0442\u0432\u0430', '\u0414\u0435\u0431\u0438\u0442\u043e\u0440\u0441\u043a\u0430\u044f \u0437\u0430\u0434\u043e\u043b\u0436.', '\u041e\u0441\u043d\u043e\u0432\u043d\u044b\u0435 \u0441\u0440\u0435\u0434\u0441\u0442\u0432\u0430'], datasets: [{ data: [bs.cash[m35] / 1e6, bs.receivables[m35] / 1e6, bs.fixedAssets[m35] / 1e6], backgroundColor: ['#c8a864', '#3498db', '#9b59b6'], borderWidth: 0 }] },
    options: { plugins: { legend: { position: 'bottom' } }, cutout: '55%' }
  });

  makeChart('chart-bs-liab', {
    type: 'doughnut',
    data: { labels: ['\u0423\u0441\u0442\u0430\u0432\u043d\u044b\u0439 \u043a\u0430\u043f\u0438\u0442\u0430\u043b', '\u041d\u0435\u0440\u0430\u0441\u043f. \u043f\u0440\u0438\u0431\u044b\u043b\u044c', '\u041a\u0440\u0435\u0434\u0438\u0442\u043e\u0440\u043a\u0430', '\u041d\u0430\u043b\u043e\u0433'], datasets: [{ data: [bs.shareCapital[m35] / 1e6, bs.retainedEarnings[m35] / 1e6, bs.payables[m35] / 1e6, bs.taxPayable[m35] / 1e6], backgroundColor: ['#c8a864', '#2ecc71', '#e74c3c', '#e67e22'], borderWidth: 0 }] },
    options: { plugins: { legend: { position: 'bottom' } }, cutout: '55%' }
  });
}

function renderInsights() {
  var v = MODEL.valuation;
  var c = MODEL.consolidated;
  var N = MODEL.params.horizon;
  var lastYear = c.years - 1;
  var moic = v.moic, irr = v.irr;
  var aumLast = MODEL.totalAUM[N - 1];
  var ebitdaM = c.ebitdaMargin[lastYear];
  var niLast = c.netIncome[lastYear];
  var insights = [];

  if (moic >= 3) {
    insights.push({ type: 'positive', icon: '+', title: '\u0414\u043e\u0445\u043e\u0434\u043d\u043e\u0441\u0442\u044c \u0438\u043d\u0432\u0435\u0441\u0442\u0438\u0446\u0438\u0438',
      body: 'MOIC <span class="insight-metric">' + fmtX(moic) + '</span> \u0438 IRR <span class="insight-metric">' + fmtPct(irr) + '</span> \u043f\u0440\u0435\u0432\u044b\u0448\u0430\u044e\u0442 PE/VC \u043f\u043e\u0440\u043e\u0433 (2.0x / 25%).' });
  } else if (moic >= 1.5) {
    insights.push({ type: 'neutral', icon: '~', title: '\u0414\u043e\u0445\u043e\u0434\u043d\u043e\u0441\u0442\u044c', body: 'MOIC <span class="insight-metric">' + fmtX(moic) + '</span> \u2014 \u0443\u043c\u0435\u0440\u0435\u043d\u043d\u0430\u044f.' });
  } else {
    insights.push({ type: 'negative', icon: '!', title: '\u0414\u043e\u0445\u043e\u0434\u043d\u043e\u0441\u0442\u044c', body: 'MOIC <span class="insight-metric">' + fmtX(moic) + '</span> \u2014 ' + (moic < 1 ? '\u0443\u0431\u044b\u0442\u043e\u043a' : '\u043d\u0430 \u0433\u0440\u0430\u043d\u0438') + '.' });
  }

  if (ebitdaM >= 0.15) {
    insights.push({ type: 'positive', icon: '+', title: '\u041e\u043f\u0435\u0440\u0430\u0446. \u044d\u0444\u0444\u0435\u043a\u0442\u0438\u0432\u043d\u043e\u0441\u0442\u044c', body: '\u041c\u0430\u0440\u0436\u0430 EBITDA <span class="insight-metric">' + fmtPct(ebitdaM) + '</span>. \u0427\u041f Y' + c.years + ': ' + fmtM(niLast) });
  } else if (ebitdaM >= 0) {
    insights.push({ type: 'warning', icon: '~', title: '\u041e\u043f\u0435\u0440\u0430\u0446. \u044d\u0444\u0444\u0435\u043a\u0442\u0438\u0432\u043d\u043e\u0441\u0442\u044c', body: '\u041c\u0430\u0440\u0436\u0430 EBITDA <span class="insight-metric">' + fmtPct(ebitdaM) + '</span> \u2014 \u0433\u0440\u0430\u043d\u044c \u0431\u0435\u0437\u0443\u0431\u044b\u0442\u043e\u0447\u043d\u043e\u0441\u0442\u0438.' });
  } else {
    insights.push({ type: 'negative', icon: '!', title: '\u041e\u043f\u0435\u0440\u0430\u0446. \u044d\u0444\u0444\u0435\u043a\u0442\u0438\u0432\u043d\u043e\u0441\u0442\u044c', body: 'EBITDA <span class="insight-metric">' + fmtPct(ebitdaM) + '</span> \u2014 \u0443\u0431\u044b\u0442\u043e\u043a.' });
  }

  var regBuf = MODEL.regCap.buffer[N - 1];
  if (regBuf >= 2) {
    insights.push({ type: 'positive', icon: '+', title: '\u0420\u0435\u0433. \u043a\u0430\u043f\u0438\u0442\u0430\u043b', body: '\u0411\u0443\u0444\u0435\u0440 <span class="insight-metric">' + regBuf.toFixed(1) + 'x</span> (' + fmtM(MODEL.regCap.actual[N - 1]) + ' vs ' + fmtM(MODEL.regCap.required[N - 1]) + ')' });
  } else {
    insights.push({ type: 'negative', icon: '!', title: '\u0420\u0435\u0433. \u043a\u0430\u043f\u0438\u0442\u0430\u043b', body: '\u0411\u0443\u0444\u0435\u0440 <span class="insight-metric">' + regBuf.toFixed(1) + 'x</span> \u2014 \u0440\u0438\u0441\u043a \u043d\u0430\u0440\u0443\u0448\u0435\u043d\u0438\u044f.' });
  }

  // Total clients
  var totalClients = MODEL.segmentAUM.reduce(function(s, seg) { return s + seg.clients[N - 1]; }, 0);
  insights.push({ type: 'neutral', icon: '#', title: '\u041a\u043b\u0438\u0435\u043d\u0442\u0441\u043a\u0430\u044f \u0431\u0430\u0437\u0430', body: '\u0412\u0441\u0435\u0433\u043e <span class="insight-metric">' + Math.round(totalClients) + '</span> \u043a\u043b\u0438\u0435\u043d\u0442\u043e\u0432, AUM/\u043a\u043b\u0438\u0435\u043d\u0442 <span class="insight-metric">' + fmtRub(totalClients > 0 ? aumLast / totalClients : 0) + '</span>' });

  var insEl = document.getElementById('investor-insights');
  if (insEl) {
    insEl.innerHTML = insights.map(function(ins) {
      return '<div class="insight-card ' + ins.type + '"><div class="insight-header"><div class="insight-icon">' + ins.icon + '</div><div class="insight-title">' + ins.title + '</div></div><div class="insight-body">' + ins.body + '</div></div>';
    }).join('');
  }
}

function renderChecks() {
  var checksEl = document.getElementById('checks-grid');
  if (!checksEl) return;
  checksEl.innerHTML = MODEL.checks.map(function(ch) {
    return '<div class="check-item"><div class="check-dot ' + (ch.ok ? 'ok' : 'fail') + '"></div><div class="check-label">' + ch.name + (ch.desc ? ' <span style="color:var(--text-muted);font-size:11px">(' + ch.desc + ')</span>' : '') + '</div></div>';
  }).join('');
}

function renderSensitivity() {
  var container = document.getElementById('sensitivity-tables');
  if (!container) return;
  if (!MODEL.sensitivity) {
    container.innerHTML = '<p style="color:var(--text-muted)">\u0417\u0430\u0433\u0440\u0443\u0437\u043a\u0430...</p>';
    // Run sensitivity async to not block UI
    setTimeout(function() {
      MODEL.sensitivity = calcSensitivity(MODEL.params, currentScenario);
      renderSensitivity();
    }, 50);
    return;
  }

  container.innerHTML = MODEL.sensitivity.map(function(table) {
    var html = '<div class="methodology-section"><h3>' + table.name + '</h3>';
    html += '<div style="overflow-x:auto"><table class="data-table"><thead><tr><th>' + table.rowLabel + ' \\ ' + table.colLabel + '</th>';
    table.cols.forEach(function(c) { html += '<th>' + c + '</th>'; });
    html += '</tr></thead><tbody>';
    table.rows.forEach(function(r, ri) {
      html += '<tr><td style="font-weight:600">' + r + '</td>';
      table.cols.forEach(function(c, ci) {
        var val = table.data[ri][ci];
        var isBase = ri === table.baseRow && ci === table.baseCol;
        var fmt = table.name.indexOf('MOIC') >= 0 ? fmtX(val) : fmtNum(val);
        html += '<td class="number' + (isBase ? '" style="background:var(--accent);color:#000;font-weight:700' : '') + '">' + fmt + '</td>';
      });
      html += '</tr>';
    });
    html += '</tbody></table></div></div>';
    return html;
  }).join('');
}

function renderScenarioComparison() {
  var container = document.getElementById('scenario-comparison');
  if (!container) return;
  if (!MODEL.scenarioComparison) {
    container.innerHTML = '<p style="color:var(--text-muted)">\u0417\u0430\u0433\u0440\u0443\u0437\u043a\u0430...</p>';
    setTimeout(function() {
      MODEL.scenarioComparison = calcScenarioComparison(MODEL.params);
      renderScenarioComparison();
    }, 50);
    return;
  }

  var sc = MODEL.scenarioComparison;
  var N = MODEL.params.horizon;
  function v(s, fn) { return fn(s); }

  var rows = [
    { label: 'AUM (M' + N + ')', fn: function(r) { return fmtB(r.totalAUM[N - 1]); } },
    { label: '\u0412\u044b\u0440\u0443\u0447\u043a\u0430 Y' + Math.ceil(N / 12), fn: function(r) { return fmtM(r.consolidated.revenue[r.consolidated.years - 1]); } },
    { label: 'EBITDA Y' + Math.ceil(N / 12), fn: function(r) { return fmtM(r.consolidated.ebitda[r.consolidated.years - 1]); } },
    { label: '\u041c\u0430\u0440\u0436\u0430 EBITDA', fn: function(r) { return fmtPct(r.consolidated.ebitdaMargin[r.consolidated.years - 1]); } },
    { label: 'Equity Value', fn: function(r) { return fmtRub(r.valuation.equityValue); } },
    { label: 'MOIC', fn: function(r) { return fmtX(r.valuation.moic); } },
    { label: 'IRR', fn: function(r) { return fmtPct(r.valuation.irr); } },
    { label: '\u041e\u0441\u0442\u0430\u0442\u043e\u043a \u0414\u0421', fn: function(r) { return fmtM(r.cashFlow.cashBalance[N - 1]); } },
    { label: '\u0411\u0443\u0444\u0435\u0440 \u0440\u0435\u0433. \u043a\u0430\u043f\u0438\u0442\u0430\u043b\u0430', fn: function(r) { return r.regCap.buffer[N - 1].toFixed(1) + 'x'; } },
    { label: '\u041a\u043b\u0438\u0435\u043d\u0442\u043e\u0432', fn: function(r) { return Math.round(r.segmentAUM.reduce(function(s, seg) { return s + seg.clients[N - 1]; }, 0)); } }
  ];

  var html = '<table class="data-table"><thead><tr><th>\u041f\u043e\u043a\u0430\u0437\u0430\u0442\u0435\u043b\u044c</th><th>Bear</th><th>Base</th><th>Bull</th></tr></thead><tbody>';
  rows.forEach(function(row) {
    html += '<tr><td>' + row.label + '</td>';
    ['bear', 'base', 'bull'].forEach(function(s) {
      html += '<td class="number">' + row.fn(sc[s]) + '</td>';
    });
    html += '</tr>';
  });
  html += '</tbody></table>';
  container.innerHTML = html;
}

function renderAuditTrail() {
  var container = document.getElementById('audit-log');
  if (!container) return;
  if (AUDIT_LOG.length === 0) {
    container.innerHTML = '<p style="color:var(--text-muted)">\u0418\u0437\u043c\u0435\u043d\u0435\u043d\u0438\u044f \u043f\u0430\u0440\u0430\u043c\u0435\u0442\u0440\u043e\u0432 \u0431\u0443\u0434\u0443\u0442 \u043e\u0442\u043e\u0431\u0440\u0430\u0436\u0430\u0442\u044c\u0441\u044f \u0437\u0434\u0435\u0441\u044c.</p>';
    return;
  }
  var html = '<table class="data-table"><thead><tr><th>\u0412\u0440\u0435\u043c\u044f</th><th>\u041f\u0430\u0440\u0430\u043c\u0435\u0442\u0440</th><th>\u0421\u0442\u0430\u0440\u043e\u0435</th><th>\u041d\u043e\u0432\u043e\u0435</th><th>\u0394 EV</th></tr></thead><tbody>';
  AUDIT_LOG.slice().reverse().forEach(function(e) {
    html += '<tr><td>' + e.time + '</td><td>' + e.field + '</td><td class="number">' + e.oldVal + '</td><td class="number">' + e.newVal + '</td><td class="number ' + (e.deltaEV >= 0 ? 'positive' : 'negative') + '">' + fmtM(e.deltaEV) + '</td></tr>';
  });
  html += '</tbody></table>';
  container.innerHTML = html;
}

function renderAssumptions() {
  var container = document.getElementById('assumptions-table');
  if (!container) return;
  var html = '<table class="data-table"><thead><tr><th>\u041f\u0430\u0440\u0430\u043c\u0435\u0442\u0440</th><th>\u0417\u043d\u0430\u0447\u0435\u043d\u0438\u0435</th><th>\u0418\u0441\u0442\u043e\u0447\u043d\u0438\u043a</th><th>\u0424\u043e\u0440\u043c\u0443\u043b\u0430</th><th>\u041e\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0435\u043d\u043d\u044b\u0439</th></tr></thead><tbody>';
  ASSUMPTIONS_META.forEach(function(a) {
    html += '<tr><td>' + a.param + '</td><td class="number">' + a.value + '</td><td>' + a.source + '</td><td style="font-family:monospace;font-size:11px">' + a.formula + '</td><td>' + a.owner + '</td></tr>';
  });
  html += '</tbody></table>';
  container.innerHTML = html;
}

function renderAll() {
  renderKPIs();
  renderWarnings();
  renderAUMCharts();
  renderRevenueCharts();
  renderCostCharts();
  renderPnLCharts();
  renderCashFlowCharts();
  renderValuation();
  renderInvestor();
  renderInsights();
  renderChecks();
  renderAssumptions();
  renderAuditTrail();
  // Sensitivity and Scenario Comparison are lazy-loaded on tab switch
  MODEL.sensitivity = null;
  MODEL.scenarioComparison = null;
}


// ================================================================
// 9. EXPORT
// ================================================================
function exportCSV() {
  var N = MODEL.params.horizon;
  var lines = [];
  var headers = ['Month'];
  for (var m = 0; m < N; m++) headers.push('M' + (m + 1));
  lines.push(headers.join(','));

  function addRow(label, arr) {
    var row = [label];
    for (var m = 0; m < N; m++) row.push((arr[m] || 0).toFixed(2));
    lines.push(row.join(','));
  }

  addRow('Total AUM', MODEL.totalAUM);
  MODEL.segmentAUM.forEach(function(seg, i) { addRow('AUM ' + CONFIG.SEGMENT_LABELS[i], seg.balance); });
  MODEL.segmentAUM.forEach(function(seg, i) { addRow('Clients ' + CONFIG.SEGMENT_LABELS[i], seg.clients); });
  addRow('Total Revenue', MODEL.totalRevenue);
  addRow('Mgmt Fee', MODEL.totalMgmtFee);
  addRow('Perf Fee', MODEL.totalPerfFee);
  addRow('Team Cost', MODEL.costs.team);
  addRow('Marketing', MODEL.costs.marketing);
  addRow('IT', MODEL.costs.it);
  addRow('Depository', MODEL.costs.depository);
  addRow('Audit', MODEL.costs.audit);
  addRow('Compliance', MODEL.costs.compliance);
  addRow('Licensing', MODEL.costs.licensing);
  addRow('Brokers', MODEL.costs.brokers);
  addRow('Fund Admin', MODEL.costs.fundAdmin);
  addRow('Total Costs', MODEL.costs.totalCosts);
  addRow('EBITDA', MODEL.pnl.ebitda);
  addRow('Net Income', MODEL.pnl.netIncome);
  addRow('CFO', MODEL.cashFlow.cfo);
  addRow('Cash Balance', MODEL.cashFlow.cashBalance);
  addRow('Cash Runway', MODEL.cashFlow.cashRunway);
  addRow('Total Assets', MODEL.balanceSheet.totalAssets);
  addRow('Total Equity', MODEL.balanceSheet.totalEquity);
  addRow('Balance Check', MODEL.balanceSheet.balanceCheck);
  addRow('Reg Cap Required', MODEL.regCap.required);
  addRow('Reg Cap Actual', MODEL.regCap.actual);
  addRow('Headcount', MODEL.headcount.total);

  var blob = new Blob([lines.join('\n')], { type: 'text/csv' });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url; a.download = 'zebra_model_' + currentScenario + '.csv';
  a.click();
  URL.revokeObjectURL(url);
}

function exportPDF() {
  window.print();
}


// ================================================================
// 10. EVENT HANDLERS
// ================================================================
function toggleParams() {
  var panel = document.getElementById('params-panel');
  var overlay = document.getElementById('params-overlay');
  if (!panel) return;
  panel.classList.toggle('open');
  overlay.classList.toggle('open');
}

function readAllInputs() {
  function pv(id, def) {
    var el = document.getElementById(id);
    if (!el) return def;
    var v = parseFloat(el.value.replace(/\s/g, ''));
    return (v !== v) ? def : v;
  }
  var d = CONFIG.defaults;
  return {
    horizon: Math.min(CONFIG.MAX_MONTHS, Math.max(12, pv('p-horizon', d.horizon))),
    invested: pv('p-capital', d.invested),
    tranche1: pv('p-tr1', d.tranche1), trancheMonth1: pv('p-tr1m', d.trancheMonth1),
    tranche2: pv('p-tr2', d.tranche2), trancheMonth2: pv('p-tr2m', d.trancheMonth2),
    tranche3: pv('p-tr3', d.tranche3), trancheMonth3: pv('p-tr3m', d.trancheMonth3),
    investorShare: pv('p-share', d.investorShare),
    taxRate: pv('p-tax', d.taxRate),
    socialContribRate: pv('p-social', d.socialContribRate),
    avgSalary: pv('p-salary', 250000),
    rentPerSqm: pv('p-rent', 2500),
    pmBonusShare: pv('p-pm-bonus', 30) / 100,
    riskFreeRate: pv('p-rf', d.riskFreeRate),
    erp: pv('p-erp', d.erp), crp: pv('p-crp', d.crp),
    terminalGrowth: pv('p-tg', d.terminalGrowth),
    evAumMult: pv('p-ev-aum', d.evAumMult),
    evRevMult: pv('p-ev-rev', d.evRevMult),
    evEbitdaMult: pv('p-ev-ebitda', d.evEbitdaMult),
    wAum: d.wAum, wRev: d.wRev, wEbitda: d.wEbitda, wDcf: d.wDcf,
    // Investor waterfall
    transactionCosts: pv('p-txn-costs', d.transactionCosts),
    optionPool: pv('p-option-pool', d.optionPool),
    liquidationPref: pv('p-liq-pref', d.liquidationPref),
    followOnDilution: pv('p-followon', d.followOnDilution),
    dividendPayout: pv('p-div-payout', d.dividendPayout),
    // Segments
    segments: [
      { launch: pv('p-idu-launch', 1), productType: 'open',
        newClientsBase: pv('p-idu-clients', 5), newClientsGrowth: pv('p-idu-growth', 3),
        avgTicket: pv('p-idu-ticket', 6000000), monthlyChurnRate: pv('p-idu-churn', 1),
        topUpRate: pv('p-idu-topup', 0.5),
        expectedReturn: pv('p-idu-return', 12), mgmtFee: pv('p-idu-mgmt', 1.5),
        perfFee: pv('p-idu-perf', 20), hurdleRate: pv('p-idu-hurdle', 8),
        subscriptionFee: 0, redemptionFee: 0, structuringFee: 0, committedCapital: 0 },
      { launch: pv('p-zpif-launch', 1), productType: 'closed',
        newClientsBase: 0, newClientsGrowth: 0, avgTicket: 0, monthlyChurnRate: pv('p-zpif-churn', 0), topUpRate: 0,
        expectedReturn: pv('p-zpif-return', 10), mgmtFee: pv('p-zpif-mgmt', 1.5),
        perfFee: pv('p-zpif-perf', 20), hurdleRate: pv('p-zpif-hurdle', 8),
        subscriptionFee: pv('p-zpif-sub', 1), redemptionFee: 0.5,
        structuringFee: pv('p-zpif-struct', 2), committedCapital: pv('p-zpif-cc', 2000) },
      { launch: pv('p-ned-launch', 6), productType: 'closed_re',
        newClientsBase: 0, newClientsGrowth: 0, avgTicket: 0, monthlyChurnRate: 0, topUpRate: 0,
        expectedReturn: pv('p-ned-return', 8), mgmtFee: pv('p-ned-mgmt', 1),
        perfFee: pv('p-ned-perf', 20), hurdleRate: pv('p-ned-hurdle', 7),
        subscriptionFee: pv('p-ned-sub', 1), redemptionFee: 0,
        structuringFee: pv('p-ned-struct', 2), committedCapital: pv('p-ned-cc', 500) },
      { launch: pv('p-pe-launch', 9), productType: 'pe',
        newClientsBase: 0, newClientsGrowth: 0, avgTicket: 0, monthlyChurnRate: 0, topUpRate: 0,
        expectedReturn: pv('p-pe-return', -5), mgmtFee: pv('p-pe-mgmt', 2),
        perfFee: pv('p-pe-perf', 20), hurdleRate: pv('p-pe-hurdle', 8),
        subscriptionFee: pv('p-pe-sub', 2), redemptionFee: 0,
        structuringFee: pv('p-pe-struct', 3), committedCapital: pv('p-pe-cc', 300) },
      { launch: pv('p-bpif-launch', 12), productType: 'open',
        newClientsBase: pv('p-bpif-clients', 50), newClientsGrowth: pv('p-bpif-growth', 5),
        avgTicket: pv('p-bpif-ticket', 500000), monthlyChurnRate: pv('p-bpif-churn', 2),
        topUpRate: pv('p-bpif-topup', 0.3),
        expectedReturn: pv('p-bpif-return', 14), mgmtFee: pv('p-bpif-mgmt', 0.5),
        perfFee: 0, hurdleRate: 0, subscriptionFee: 0, redemptionFee: 0, structuringFee: 0, committedCapital: 0 },
      { launch: pv('p-opif-launch', 18), productType: 'open',
        newClientsBase: pv('p-opif-clients', 20), newClientsGrowth: pv('p-opif-growth', 4),
        avgTicket: pv('p-opif-ticket', 1000000), monthlyChurnRate: pv('p-opif-churn', 2),
        topUpRate: pv('p-opif-topup', 0.3),
        expectedReturn: pv('p-opif-return', 11), mgmtFee: pv('p-opif-mgmt', 1),
        perfFee: 0, hurdleRate: 0, subscriptionFee: 0, redemptionFee: 0, structuringFee: 0, committedCapital: 0 }
    ]
  };
}

function applyParams() {
  document.getElementById('params-panel').classList.remove('open');
  document.getElementById('params-overlay').classList.remove('open');
  var oldEV = MODEL ? MODEL.valuation.equityValue : 0;
  var oldParams = MODEL ? deepClone(MODEL.params) : null;
  var params = readAllInputs();
  MODEL = recalculate(params, currentScenario);
  destroyAllCharts();
  renderAll();

  // Audit trail
  if (oldParams) {
    var diffs = diffParams(oldParams, params);
    diffs.forEach(function(d) {
      recordAuditEntry(d.field, d.oldVal, d.newVal, oldEV, MODEL.valuation.equityValue);
    });
  }

  var banner = document.createElement('div');
  banner.style.cssText = 'position:fixed;top:80px;left:50%;transform:translateX(-50%);background:#c8a864;color:#000;padding:12px 32px;font-size:14px;font-weight:600;z-index:300;';
  banner.textContent = '\u041c\u043e\u0434\u0435\u043b\u044c \u043f\u0435\u0440\u0435\u0441\u0447\u0438\u0442\u0430\u043d\u0430.';
  document.body.appendChild(banner);
  setTimeout(function() { banner.remove(); }, 2500);
}

function resetToDefaults() {
  var d = CONFIG.defaults;
  function sv(id, val) { var el = document.getElementById(id); if (el) el.value = val; }
  sv('p-horizon', d.horizon);
  sv('p-capital', '100 000 000'); sv('p-tr1', '50 000 000'); sv('p-tr1m', '1');
  sv('p-tr2', '30 000 000'); sv('p-tr2m', '7'); sv('p-tr3', '20 000 000'); sv('p-tr3m', '13');
  sv('p-share', d.investorShare); sv('p-tax', d.taxRate); sv('p-social', d.socialContribRate);
  sv('p-salary', '250 000'); sv('p-rent', '2 500');
  sv('p-pm-bonus', '30');
  sv('p-ev-aum', d.evAumMult); sv('p-ev-rev', d.evRevMult); sv('p-ev-ebitda', d.evEbitdaMult);
  sv('p-rf', d.riskFreeRate); sv('p-erp', d.erp); sv('p-crp', d.crp); sv('p-tg', d.terminalGrowth);
  sv('p-txn-costs', d.transactionCosts); sv('p-option-pool', d.optionPool);
  sv('p-liq-pref', d.liquidationPref); sv('p-followon', d.followOnDilution);
  sv('p-div-payout', d.dividendPayout);

  // Segment defaults for open-end
  sv('p-idu-clients', '5'); sv('p-idu-growth', '3'); sv('p-idu-ticket', '6 000 000');
  sv('p-idu-churn', '1'); sv('p-idu-topup', '0.5');
  sv('p-bpif-clients', '50'); sv('p-bpif-growth', '5'); sv('p-bpif-ticket', '500 000');
  sv('p-bpif-churn', '2'); sv('p-bpif-topup', '0.3');
  sv('p-opif-clients', '20'); sv('p-opif-growth', '4'); sv('p-opif-ticket', '1 000 000');
  sv('p-opif-churn', '2'); sv('p-opif-topup', '0.3');

  d.segments.forEach(function(seg, i) {
    var pfx = ['p-idu', 'p-zpif', 'p-ned', 'p-pe', 'p-bpif', 'p-opif'][i];
    sv(pfx + '-launch', seg.launch);
    if (seg.expectedReturn !== undefined) sv(pfx + '-return', seg.expectedReturn);
    sv(pfx + '-mgmt', seg.mgmtFee);
    if (seg.perfFee) sv(pfx + '-perf', seg.perfFee);
    if (seg.hurdleRate) sv(pfx + '-hurdle', seg.hurdleRate);
    if (seg.committedCapital) sv(pfx + '-cc', seg.committedCapital);
    if (seg.subscriptionFee) sv(pfx + '-sub', seg.subscriptionFee);
    if (seg.structuringFee) sv(pfx + '-struct', seg.structuringFee);
  });

  currentScenario = 'base';
  document.querySelectorAll('.scenario-btn[data-scenario]').forEach(function(b) { b.classList.remove('active'); });
  var baseBtn = document.querySelector('.scenario-btn[data-scenario="base"]');
  if (baseBtn) baseBtn.classList.add('active');

  var params = readAllInputs();
  MODEL = recalculate(params, 'base');
  destroyAllCharts();
  renderAll();
}

function switchScenario(scenario) {
  currentScenario = scenario;
  document.querySelectorAll('.scenario-btn[data-scenario]').forEach(function(b) { b.classList.remove('active'); });
  var activeBtn = document.querySelector('.scenario-btn[data-scenario="' + scenario + '"]');
  if (activeBtn) activeBtn.classList.add('active');
  var params = readAllInputs();
  var sv = CONFIG.scenarioValuation[scenario];
  if (sv) {
    var svEl = function(id, val) { var el = document.getElementById(id); if (el) el.value = val; };
    svEl('p-ev-aum', sv.evAumMult); svEl('p-ev-rev', sv.evRevMult); svEl('p-ev-ebitda', sv.evEbitdaMult);
    svEl('p-rf', sv.rf); svEl('p-erp', sv.erp); svEl('p-crp', sv.crp); svEl('p-tg', sv.tg);
    params = readAllInputs();
  }
  MODEL = recalculate(params, scenario);
  destroyAllCharts();
  renderAll();
}

function scrollToSection(id) {
  var map = { overview: 'tab-aum', financials: 'tab-pnl', valuation: 'tab-valuation' };
  var tabId = map[id];
  if (tabId) {
    document.querySelectorAll('.nav-tab').forEach(function(t) { t.classList.remove('active'); });
    document.querySelectorAll('.tab-panel').forEach(function(p) { p.classList.remove('active'); });
    var tabBtn = document.querySelector('[data-tab="' + tabId + '"]');
    if (tabBtn) tabBtn.classList.add('active');
    var panel = document.getElementById(tabId);
    if (panel) { panel.classList.add('active'); panel.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }
}


// ================================================================
// 11. INIT
// ================================================================
if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', function() {
  Chart.defaults.color = '#999';
  Chart.defaults.borderColor = '#2a2a2a';
  Chart.defaults.font.family = "'Segoe UI', sans-serif";
  Chart.defaults.font.size = 11;
  Chart.defaults.plugins.legend.labels.boxWidth = 12;
  Chart.defaults.plugins.legend.labels.padding = 16;
  Chart.defaults.plugins.tooltip.backgroundColor = '#1a1a1a';
  Chart.defaults.plugins.tooltip.borderColor = '#333';
  Chart.defaults.plugins.tooltip.borderWidth = 1;
  Chart.defaults.plugins.tooltip.titleColor = '#f5f5f5';
  Chart.defaults.plugins.tooltip.bodyColor = '#999';
  Chart.defaults.plugins.tooltip.padding = 12;
  Chart.defaults.elements.point.radius = 0;
  Chart.defaults.elements.point.hoverRadius = 5;
  Chart.defaults.elements.line.borderWidth = 2;

  // Tab switching
  document.querySelectorAll('.nav-tab').forEach(function(tab) {
    tab.addEventListener('click', function() {
      document.querySelectorAll('.nav-tab').forEach(function(t) { t.classList.remove('active'); });
      document.querySelectorAll('.tab-panel').forEach(function(p) { p.classList.remove('active'); });
      tab.classList.add('active');
      var panel = document.getElementById(tab.dataset.tab);
      if (panel) panel.classList.add('active');
      // Lazy load sensitivity/comparison on tab switch
      if (tab.dataset.tab === 'tab-sensitivity') renderSensitivity();
      if (tab.dataset.tab === 'tab-comparison') renderScenarioComparison();
    });
  });

  // Scenario buttons
  document.querySelectorAll('.scenario-btn[data-scenario]').forEach(function(btn) {
    btn.addEventListener('click', function() {
      document.querySelectorAll('.scenario-btn[data-scenario]').forEach(function(b) { b.classList.remove('active'); });
      btn.classList.add('active');
      switchScenario(btn.dataset.scenario);
    });
  });

  // Export buttons
  var csvBtn = document.getElementById('btn-export-csv');
  if (csvBtn) csvBtn.addEventListener('click', exportCSV);
  var pdfBtn = document.getElementById('btn-export-pdf');
  if (pdfBtn) pdfBtn.addEventListener('click', exportPDF);

  // Initial calculation
  var params = readAllInputs();
  MODEL = recalculate(params, 'base');
  renderAll();
});


// ================================================================
// 12. NODE.JS EXPORTS
// ================================================================
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    CONFIG: CONFIG, calcAUM: calcAUM, calcRevenue: calcRevenue, calcHeadcount: calcHeadcount,
    calcCosts: calcCosts, calcPnL: calcPnL, calcCashFlow: calcCashFlow,
    calcBalanceSheet: calcBalanceSheet, calcRegulatoryCapital: calcRegulatoryCapital,
    calcConsolidated: calcConsolidated, calcValuation: calcValuation,
    calcSensitivity: calcSensitivity, calcScenarioComparison: calcScenarioComparison,
    validateModel: validateModel, recalculate: recalculate,
    fmtB: fmtB, fmtM: fmtM, fmtPct: fmtPct, fmtX: fmtX, zeros: zeros
  };
}
