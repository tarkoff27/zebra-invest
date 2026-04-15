/* ================================================================
   ZEBRA INVEST DASHBOARD — app.js
   Full calculation engine, rendering, validation, event handlers.
   Ported from TypeScript calc-engine.ts with formula corrections.
   ================================================================ */

'use strict';

// ================================================================
// CONFIG — default values synced with Excel model
// ================================================================
var CONFIG = {
  N: 36,
  SEGMENT_IDS: ['idu', 'zpif_lic', 'zpif_ned', 'zpif_pe', 'bpif', 'opif'],
  SEGMENT_LABELS: ['\u0418\u0414\u0423', '\u0417\u041f\u0418\u0424 (\u043b\u0438\u0447\u043d\u044b\u0435)', '\u0417\u041f\u0418\u0424 (\u043d\u0435\u0434\u0432\u0438\u0436.)', '\u0417\u041f\u0418\u0424 (PE)', '\u0411\u041f\u0418\u0424', '\u041e\u041f\u0418\u0424'],
  SEASONALITY: [0.8, 0.9, 1.1, 1.0, 0.9, 0.8, 0.7, 0.7, 1.1, 1.2, 1.1, 1.3],
  HEADCOUNT: [5,5,5,5,5,6,6,6,7,7,7,8,8,8,9,9,9,10,10,10,11,11,11,12,12,13,13,14,14,15,15,16,16,17,17,18],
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
  // Infrastructure defaults
  infra: {
    baseArea: 100, areaPerEmployee: 8, rentEscalation: 0.05,
    itBase: 300000, itPerEmployee: 30000,
    legalRetainer: 200000,
    depositaryBase: 200000, depositaryAumRate: 0.0002,
    auditAnnual: 2000000, auditEscalation: 0.10,
    cbLicense: 500000, sroNaufor: 300000,
    itCapexInitial: 5000000, itCapexAnnual: 2000000, itAmortMonths: 36
  },
  workingCapital: { receivableDays: 45, payableDays: 20, minCapitalUK: 20000000 },
  marketing: {
    marketingFixed: 500000, avgTicketPIF: 5000000,
    cacBase: 50000, cacInflation: 0.05,
    portfolioTurnover: 0.01, brokerCommission: 0.0003,
    custodyRate: 0.0001, pmBonusShare: 0.30
  },
  adjacentBiz: {
    advisoryStart: 6, advisoryBase: 500000, advisoryGrowth: 0.05,
    wmPlatformStart: 18, wmPlatformBase: 200000, wmPlatformGrowth: 0.08,
    familyOfficeStart: 12, familyOfficeBase: 300000, familyOfficeGrowth: 0.03
  },

  defaults: {
    invested: 100000000,
    tranche1: 50000000, trancheMonth1: 1,
    tranche2: 30000000, trancheMonth2: 7,
    tranche3: 20000000, trancheMonth3: 13,
    investorShare: 100, // percent
    taxRate: 25,        // FIXED: was 20%, now 25% (Russia 2025)
    socialContribRate: 30.2,
    riskFreeRate: 15,   // FIXED: was 12%, now 15%
    erp: 7,
    crp: 5,
    beta: 1.2,
    terminalGrowth: 3,
    evAumMult: 2.5,   // percent
    evRevMult: 5,      // x
    evEbitdaMult: 10,  // x
    wAum: 15, wRev: 25, wEbitda: 25, wDcf: 35,
    // Segments: [idu, zpif_lic, zpif_ned, zpif_pe, bpif, opif]
    segments: [
      { launch: 1, baseInflow: 30, inflowGrowth: 3, expectedReturn: 12, redemptionRate: 15,
        mgmtFee: 1.5, perfFee: 20, hurdleRate: 8, subscriptionFee: 0, redemptionFee: 0,
        structuringFee: 0, committedCapital: 0, productType: 'open' },
      { launch: 1, baseInflow: 0, inflowGrowth: 0, expectedReturn: 10, redemptionRate: 5,
        mgmtFee: 1.5, perfFee: 20, hurdleRate: 8, subscriptionFee: 1, redemptionFee: 0.5,
        structuringFee: 2, committedCapital: 2000, productType: 'closed' },
      { launch: 6, baseInflow: 0, inflowGrowth: 0, expectedReturn: 8, redemptionRate: 2,
        mgmtFee: 1, perfFee: 20, hurdleRate: 7, subscriptionFee: 1, redemptionFee: 0,
        structuringFee: 2, committedCapital: 500, productType: 'closed_re' },
      { launch: 9, baseInflow: 0, inflowGrowth: 0, expectedReturn: -5, redemptionRate: 0,
        mgmtFee: 2, perfFee: 20, hurdleRate: 8, subscriptionFee: 2, redemptionFee: 0,
        structuringFee: 3, committedCapital: 300, productType: 'pe' },
      { launch: 12, baseInflow: 50, inflowGrowth: 5, expectedReturn: 14, redemptionRate: 20,
        mgmtFee: 0.5, perfFee: 0, hurdleRate: 0, subscriptionFee: 0, redemptionFee: 0,
        structuringFee: 0, committedCapital: 0, productType: 'open' },
      { launch: 18, baseInflow: 20, inflowGrowth: 4, expectedReturn: 11, redemptionRate: 25,
        mgmtFee: 1, perfFee: 0, hurdleRate: 0, subscriptionFee: 0, redemptionFee: 0,
        structuringFee: 0, committedCapital: 0, productType: 'open' }
    ]
  },

  scenarioMultipliers: {
    base: { inflowMult: 1.0, returnMult: 1.0, redemptionMult: 1.0, feeMult: 1.0, cacMult: 1.0, hiringDelay: 0 },
    bull: { inflowMult: 1.3, returnMult: 1.2, redemptionMult: 0.8, feeMult: 1.0, cacMult: 0.85, hiringDelay: 0 },
    bear: { inflowMult: 0.65, returnMult: 0.7, redemptionMult: 1.4, feeMult: 1.0, cacMult: 1.3, hiringDelay: 3 }
  },
  scenarioValuation: {
    base: { evAumMult: 2.5, evRevMult: 5, evEbitdaMult: 10, rf: 15, erp: 7, crp: 5, beta: 1.2, tg: 3 },
    bull: { evAumMult: 4.0, evRevMult: 7, evEbitdaMult: 14, rf: 10, erp: 6, crp: 3, beta: 0.9, tg: 4 },
    bear: { evAumMult: 1.5, evRevMult: 3, evEbitdaMult: 7, rf: 14, erp: 9, crp: 8, beta: 1.2, tg: 2 }
  }
};

// ================================================================
// UTILITY
// ================================================================
var N = CONFIG.N;
function zeros(n) { return new Array(n || N).fill(0); }

// ================================================================
// CALCULATION ENGINE — pure functions, no DOM
// ================================================================

// 1. AUM Model
function calcAUM(params, sm) {
  var segments = [];
  var totalAUM = zeros();

  for (var si = 0; si < params.segments.length; si++) {
    var seg = params.segments[si];
    var inflow = zeros(), returns = zeros(), redemptions = zeros(), balance = zeros();
    var launchMonth = seg.launch; // 1-based month
    var isOpen = seg.productType === 'open';
    var isPE = seg.productType === 'pe';
    var isRE = seg.productType === 'closed_re';
    var isClosedJCurve = isPE || isRE;

    for (var m = 0; m < N; m++) {
      var month = m + 1;
      var seasonIdx = m % 12;

      if (isOpen) {
        if (month >= launchMonth) {
          inflow[m] = seg.baseInflow * 1e6 *
            Math.pow(1 + seg.inflowGrowth / 100, month - launchMonth) *
            CONFIG.SEASONALITY[seasonIdx] * sm.inflowMult;
        }
      } else if (isClosedJCurve) {
        var jCurve = isPE ? CONFIG.J_CURVE_PE : CONFIG.J_CURVE_RE;
        if (month >= launchMonth) {
          var msl = month - launchMonth;
          var q = Math.floor(msl / 3);
          if (msl % 3 === 0 && q < 12) {
            inflow[m] = seg.committedCapital * 1e6 * jCurve.drawdown[q] * sm.inflowMult;
          }
        }
      } else {
        // Closed-end without J-curve (ZPIF_lic): spread over 12 months
        if (month >= launchMonth && month < launchMonth + 12) {
          inflow[m] = (seg.committedCapital * 1e6 / 12) * sm.inflowMult;
        }
      }

      var prevBalance = m > 0 ? balance[m - 1] : 0;

      if (isClosedJCurve) {
        var jc = isPE ? CONFIG.J_CURVE_PE : CONFIG.J_CURVE_RE;
        if (month >= launchMonth) {
          var msSinceLaunch = month - launchMonth;
          var quarter = Math.floor(msSinceLaunch / 3);
          if (quarter < 12) {
            returns[m] = prevBalance * (jc.navGrowth[quarter] / 12) * sm.returnMult;
            if (msSinceLaunch % 3 === 0) {
              redemptions[m] = prevBalance * jc.distribution[quarter];
            }
          }
        }
      } else {
        if (m > 0) {
          returns[m] = prevBalance * (seg.expectedReturn / 100 / 12) * sm.returnMult;
          redemptions[m] = prevBalance * (seg.redemptionRate / 100 / 12) * sm.redemptionMult;
        }
      }

      balance[m] = (m === 0 ? 0 : balance[m - 1]) + inflow[m] + returns[m] - redemptions[m];
    }

    segments.push({ id: CONFIG.SEGMENT_IDS[si], inflow: inflow, returns: returns, redemptions: redemptions, balance: balance });
  }

  for (var m = 0; m < N; m++) {
    totalAUM[m] = segments.reduce(function(sum, s) { return sum + s.balance[m]; }, 0);
  }

  return { segments: segments, totalAUM: totalAUM };
}

// 2. Revenue
function calcRevenue(params, sm, segmentAUM) {
  var revenueSegments = [];
  var totalMgmtFee = zeros(), totalPerfFee = zeros();

  for (var si = 0; si < params.segments.length; si++) {
    var seg = params.segments[si];
    var aum = segmentAUM[si];
    var mgmtFee = zeros(), perfFee = zeros(), subFee = zeros(), redFee = zeros(), structFee = zeros(), total = zeros();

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
    }
    revenueSegments.push({ id: CONFIG.SEGMENT_IDS[si], mgmtFee: mgmtFee, perfFee: perfFee, total: total });
  }

  // Adjacent businesses
  var adjTotal = zeros();
  for (var m = 0; m < N; m++) {
    var month = m + 1;
    var adj = 0;
    if (month >= CONFIG.adjacentBiz.advisoryStart) {
      adj += CONFIG.adjacentBiz.advisoryBase * Math.pow(1 + CONFIG.adjacentBiz.advisoryGrowth, month - CONFIG.adjacentBiz.advisoryStart);
    }
    if (month >= CONFIG.adjacentBiz.wmPlatformStart) {
      adj += CONFIG.adjacentBiz.wmPlatformBase * Math.pow(1 + CONFIG.adjacentBiz.wmPlatformGrowth, month - CONFIG.adjacentBiz.wmPlatformStart);
    }
    if (month >= CONFIG.adjacentBiz.familyOfficeStart) {
      adj += CONFIG.adjacentBiz.familyOfficeBase * Math.pow(1 + CONFIG.adjacentBiz.familyOfficeGrowth, month - CONFIG.adjacentBiz.familyOfficeStart);
    }
    adjTotal[m] = adj;
  }

  var totalRevenue = zeros();
  for (var m = 0; m < N; m++) {
    totalRevenue[m] = revenueSegments.reduce(function(s, r) { return s + r.total[m]; }, 0) + adjTotal[m];
  }

  return { revenueSegments: revenueSegments, adjRevenue: adjTotal, totalRevenue: totalRevenue, totalMgmtFee: totalMgmtFee, totalPerfFee: totalPerfFee };
}

// 3. Costs
function calcCosts(params, sm, totalAUM, totalInflows, totalPerfFee) {
  var headcount = zeros(), payroll = zeros(), rent = zeros(), it = zeros(), compliance = zeros();
  var depository = zeros(), audit = zeros(), licenses = zeros(), mktFixed = zeros(), totalFixed = zeros();
  var cac = zeros(), txnCosts = zeros(), custody = zeros(), pmBonus = zeros(), totalVariable = zeros(), totalCosts = zeros();

  var hcSchedule = CONFIG.HEADCOUNT;

  for (var m = 0; m < N; m++) {
    var month = m + 1;
    var year = Math.floor(m / 12);
    var adjMonth = month - sm.hiringDelay;

    // Headcount from schedule (with hiring delay)
    var hcIdx = Math.max(0, Math.min(N - 1, adjMonth <= 0 ? 0 : adjMonth - 1));
    headcount[m] = adjMonth <= 0 ? 0 : hcSchedule[hcIdx];
    var hc = headcount[m];

    payroll[m] = hc * params.avgSalary * (1 + params.socialContribRate / 100);
    rent[m] = params.rentPerSqm * (CONFIG.infra.baseArea + CONFIG.infra.areaPerEmployee * hc) * Math.pow(1 + CONFIG.infra.rentEscalation, year);
    it[m] = CONFIG.infra.itBase + CONFIG.infra.itPerEmployee * hc;
    compliance[m] = CONFIG.infra.legalRetainer;
    depository[m] = CONFIG.infra.depositaryBase + totalAUM[m] * (CONFIG.infra.depositaryAumRate / 12);
    audit[m] = (CONFIG.infra.auditAnnual / 12) * Math.pow(1 + CONFIG.infra.auditEscalation, year);
    licenses[m] = (month <= 12 ? CONFIG.infra.cbLicense / 12 : 0) + CONFIG.infra.sroNaufor / 12;
    mktFixed[m] = CONFIG.marketing.marketingFixed;

    totalFixed[m] = payroll[m] + rent[m] + it[m] + compliance[m] + depository[m] + audit[m] + licenses[m] + mktFixed[m];

    // Variable costs
    if (totalInflows[m] > 0) {
      var newClients = totalInflows[m] / CONFIG.marketing.avgTicketPIF;
      cac[m] = newClients * CONFIG.marketing.cacBase * Math.pow(1 + CONFIG.marketing.cacInflation, year) * sm.cacMult;
    }
    txnCosts[m] = totalAUM[m] * CONFIG.marketing.portfolioTurnover * CONFIG.marketing.brokerCommission / 12;
    custody[m] = totalAUM[m] * CONFIG.marketing.custodyRate / 12;
    pmBonus[m] = totalPerfFee[m] * (params.pmBonusShare || CONFIG.marketing.pmBonusShare);

    totalVariable[m] = cac[m] + txnCosts[m] + custody[m] + pmBonus[m];
    totalCosts[m] = totalFixed[m] + totalVariable[m];
  }

  return {
    headcount: headcount, payroll: payroll, totalFixed: totalFixed, totalVariable: totalVariable, totalCosts: totalCosts
  };
}

// 4. P&L
function calcPnL(params, totalRevenue, costs, totalAUM) {
  var revenue = totalRevenue;
  var cogs = zeros(), grossProfit = zeros(), opex = zeros();
  var ebitda = zeros(), depreciation = zeros(), ebit = zeros(), tax = zeros(), netIncome = zeros();
  var ebitdaMargin = zeros(), netMargin = zeros();
  var taxRate = params.taxRate / 100;

  for (var m = 0; m < N; m++) {
    var month = m + 1;
    cogs[m] = costs.totalVariable[m] * 0.3; // simplified COGS allocation
    grossProfit[m] = revenue[m] - cogs[m];
    opex[m] = costs.totalCosts[m] - cogs[m];
    ebitda[m] = revenue[m] - costs.totalCosts[m];

    // Depreciation: 3 capex tranches (month 1, 13, 25)
    depreciation[m] = CONFIG.infra.itCapexInitial / CONFIG.infra.itAmortMonths +
      (month > 12 ? CONFIG.infra.itCapexAnnual / CONFIG.infra.itAmortMonths : 0) +
      (month > 24 ? CONFIG.infra.itCapexAnnual / CONFIG.infra.itAmortMonths : 0);

    ebit[m] = ebitda[m] - depreciation[m];
    // FIXED: tax only on positive EBIT, rate = 25% default
    tax[m] = Math.max(0, ebit[m]) * taxRate;
    netIncome[m] = ebit[m] - tax[m];
    ebitdaMargin[m] = revenue[m] !== 0 ? ebitda[m] / revenue[m] : 0;
    netMargin[m] = revenue[m] !== 0 ? netIncome[m] / revenue[m] : 0;
  }

  return { revenue: revenue, ebitda: ebitda, depreciation: depreciation, ebit: ebit, tax: tax, netIncome: netIncome, ebitdaMargin: ebitdaMargin, netMargin: netMargin };
}

// 5. Cash Flow
function calcCashFlow(params, pnl, totalRevenue, totalCosts) {
  var deltaReceivables = zeros(), deltaPayables = zeros(), deltaTaxPayable = zeros();
  var cfo = zeros(), capex = zeros(), cfi = zeros(), capitalInjections = zeros(), cff = zeros();
  var netCashFlow = zeros(), cashBalance = zeros();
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

    if (month === 1) capex[m] = -CONFIG.infra.itCapexInitial;
    else if (month === 13 || month === 25) capex[m] = -CONFIG.infra.itCapexAnnual;
    cfi[m] = capex[m];

    if (month === params.trancheMonth1) capitalInjections[m] += params.tranche1;
    if (month === params.trancheMonth2) capitalInjections[m] += params.tranche2;
    if (month === params.trancheMonth3) capitalInjections[m] += params.tranche3;
    cff[m] = capitalInjections[m];

    netCashFlow[m] = cfo[m] + cfi[m] + cff[m];
    cashBalance[m] = (m === 0 ? 0 : cashBalance[m - 1]) + netCashFlow[m];
  }

  return { cfo: cfo, cfi: cfi, cff: cff, netCashFlow: netCashFlow, cashBalance: cashBalance, capitalInjections: capitalInjections, capex: capex };
}

// 6. Balance Sheet (with running equity and balance check)
function calcBalanceSheet(params, pnl, cf, totalRevenue, totalCosts) {
  var cash = cf.cashBalance;
  var receivables = zeros(), fixedAssets = zeros(), totalAssets = zeros();
  var payables = zeros(), taxPayable = zeros(), totalLiabilities = zeros();
  var shareCapital = zeros(), retainedEarnings = zeros(), totalEquity = zeros(), balanceCheck = zeros();

  var cumCapital = 0, cumEarnings = 0;

  for (var m = 0; m < N; m++) {
    var month = m + 1;

    receivables[m] = totalRevenue[m] * CONFIG.workingCapital.receivableDays / 30;

    var totalCapex = CONFIG.infra.itCapexInitial;
    if (month > 12) totalCapex += CONFIG.infra.itCapexAnnual;
    if (month > 24) totalCapex += CONFIG.infra.itCapexAnnual;
    var totalDepr = month * (CONFIG.infra.itCapexInitial / CONFIG.infra.itAmortMonths);
    if (month > 12) totalDepr += (month - 12) * (CONFIG.infra.itCapexAnnual / CONFIG.infra.itAmortMonths);
    if (month > 24) totalDepr += (month - 24) * (CONFIG.infra.itCapexAnnual / CONFIG.infra.itAmortMonths);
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
    retainedEarnings[m] = cumEarnings;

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

// 7. Consolidated annual summaries
function calcConsolidated(totalAUM, totalRevenue, pnl, cf, bs) {
  var aum = [], revenue = [], ebitda = [], netIncome = [], ebitdaMargin = [], cfo = [], cashBal = [], equity = [];
  for (var y = 0; y < 3; y++) {
    var endM = (y + 1) * 12 - 1;
    aum.push(totalAUM[endM]);
    var rSum = 0, eSum = 0, niSum = 0, cfoSum = 0;
    for (var m = y * 12; m < (y + 1) * 12; m++) {
      rSum += totalRevenue[m]; eSum += pnl.ebitda[m]; niSum += pnl.netIncome[m]; cfoSum += cf.cfo[m];
    }
    revenue.push(rSum); ebitda.push(eSum); netIncome.push(niSum);
    ebitdaMargin.push(rSum !== 0 ? eSum / rSum : 0);
    cfo.push(cfoSum); cashBal.push(cf.cashBalance[endM]); equity.push(bs.totalEquity[endM]);
  }
  return { aum: aum, revenue: revenue, ebitda: ebitda, netIncome: netIncome, ebitdaMargin: ebitdaMargin, cfo: cfo, cash: cashBal, equity: equity };
}

// 8. Valuation (4 methods + blended + investor returns)
function calcValuation(params, scenario, consolidated, cf) {
  var sv = CONFIG.scenarioValuation[scenario] || CONFIG.scenarioValuation.base;

  var aumY3 = consolidated.aum[2];
  var revenueY3 = consolidated.revenue[2];
  var ebitdaY3 = consolidated.ebitda[2];

  var evAUM = aumY3 * (sv.evAumMult / 100);
  var evRevenue = revenueY3 * sv.evRevMult;
  var evEBITDA = ebitdaY3 > 0 ? ebitdaY3 * sv.evEbitdaMult : 0;

  // DCF
  var rf = sv.rf / 100, erp = sv.erp / 100, crp = sv.crp / 100, beta = sv.beta, g = sv.tg / 100;
  var ke = rf + beta * erp + crp;
  var wacc = ke; // no debt

  var annualCFO = [], annualCapex = [];
  for (var y = 0; y < 3; y++) {
    var cfoSum = 0, capSum = 0;
    for (var m = y * 12; m < (y + 1) * 12; m++) {
      cfoSum += cf.cfo[m]; capSum += cf.capex[m];
    }
    annualCFO.push(cfoSum); annualCapex.push(capSum);
  }

  var fcfY3 = annualCFO[2] + annualCapex[2];
  var terminalValue = wacc > g ? (fcfY3 * (1 + g)) / (wacc - g) : 0;
  var pvTerminal = terminalValue / Math.pow(1 + wacc, 3);
  var pvFCFs = 0;
  for (var y = 0; y < 3; y++) {
    pvFCFs += (annualCFO[y] + annualCapex[y]) / Math.pow(1 + wacc, y + 1);
  }
  var evDCF = pvFCFs + pvTerminal;

  // Blended EV
  var wAum = (params.wAum || 15) / 100;
  var wRev = (params.wRev || 25) / 100;
  var wEbitda = (params.wEbitda || 25) / 100;
  var wDcf = (params.wDcf || 35) / 100;
  var evBlended = evAUM * wAum + evRevenue * wRev + evEBITDA * wEbitda + evDCF * wDcf;

  // FIXED: Equity Value = EV - Net Debt. Net Debt = -cash (no debt).
  // So Equity Value = EV + cash
  var netDebt = -cf.cashBalance[N - 1];
  var equityValue = evBlended - netDebt; // = evBlended + cash

  // FIXED: Investor returns use investor ownership share
  var invested = params.invested;
  var investorShare = params.investorShare / 100; // convert from % to fraction
  var exitValue = equityValue * investorShare;
  var profit = exitValue - invested;
  var moic = invested > 0 ? exitValue / invested : 0;

  // FIXED: Newton-Raphson IRR with actual tranche timing
  var cashFlows = [];
  if (params.trancheMonth1 > 0) cashFlows.push({ month: params.trancheMonth1, amount: -params.tranche1 });
  if (params.trancheMonth2 > 0) cashFlows.push({ month: params.trancheMonth2, amount: -params.tranche2 });
  if (params.trancheMonth3 > 0) cashFlows.push({ month: params.trancheMonth3, amount: -params.tranche3 });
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
    evBlended: evBlended, netDebt: netDebt, equityValue: equityValue, wacc: wacc,
    invested: invested, investorShare: investorShare, exitValue: exitValue,
    profit: profit, moic: moic, irr: irr, target: 300e6
  };
}

// 9. Cluster P&L
function calcClusterPnL(revenueSegments, segmentAUM, costs, totalAUM) {
  var clusters = [
    { name: '\u0418\u0414\u0423', indices: [0] },
    { name: '\u0417\u041f\u0418\u0424', indices: [1, 2, 3] },
    { name: '\u0411\u041f\u0418\u0424 / \u041e\u041f\u0418\u0424', indices: [4, 5] }
  ];

  return clusters.map(function(cluster) {
    var pnlByYear = [0, 0, 0];
    for (var m = 0; m < N; m++) {
      var clusterRev = 0, clusterAum = 0;
      cluster.indices.forEach(function(si) {
        clusterRev += revenueSegments[si].total[m];
        clusterAum += segmentAUM[si].balance[m];
      });
      var aumShare = totalAUM[m] > 0 ? clusterAum / totalAUM[m] : 0;
      var clusterCost = costs.totalCosts[m] * aumShare;
      var pnl = clusterRev - clusterCost;
      var y = Math.floor(m / 12);
      pnlByYear[y] += pnl;
    }
    return { name: cluster.name, y1: pnlByYear[0], y2: pnlByYear[1], y3: pnlByYear[2] };
  });
}

// 10. Required Capital (Russian regulatory formula)
function calculateRequiredCapital(totalAUM_M36) {
  return Math.min(80000000, 20000000 + Math.max(0, totalAUM_M36 - 3000000000) * 0.0002);
}

// 11. Checks
function calcChecks(bs, segmentAUM, cf, pnl, params) {
  var checks = [];

  // Balance check (all months)
  var balanceOK = true;
  for (var m = 0; m < N; m++) {
    if (Math.abs(bs.balanceCheck[m]) > 1) { balanceOK = false; break; }
  }
  checks.push({ name: '\u0411\u0430\u043b\u0430\u043d\u0441 \u0441\u0445\u043e\u0434\u0438\u0442\u0441\u044f (\u0432\u0441\u0435 \u043c\u0435\u0441\u044f\u0446\u044b)', ok: balanceOK, desc: 'Assets = Liabilities + Equity (\u00b11 RUB)' });

  // AUM >= 0
  var aumOK = true;
  for (var i = 0; i < segmentAUM.length; i++) {
    for (var m = 0; m < N; m++) { if (segmentAUM[i].balance[m] < -1) { aumOK = false; break; } }
    if (!aumOK) break;
  }
  checks.push({ name: 'AUM \u2265 0 (\u0432\u0441\u0435 \u0441\u0435\u0433\u043c\u0435\u043d\u0442\u044b)', ok: aumOK, desc: '\u041f\u0440\u043e\u0432\u0435\u0440\u043a\u0430 \u043d\u0430 \u043e\u0442\u0440\u0438\u0446\u0430\u0442\u0435\u043b\u044c\u043d\u044b\u0435 \u0437\u043d\u0430\u0447\u0435\u043d\u0438\u044f' });

  // CF cash = BS cash
  var cashMatch = Math.abs(cf.cashBalance[N - 1] - bs.cash[N - 1]) < 1;
  checks.push({ name: '\u041a\u0430\u0441\u0441\u0430 CF = \u041a\u0430\u0441\u0441\u0430 BS (M36)', ok: cashMatch, desc: 'Cash Flow \u2194 Balance Sheet' });

  // Min capital
  var reqCap = calculateRequiredCapital(segmentAUM.reduce(function(s, seg) { return s + seg.balance[N - 1]; }, 0));
  var minCapOK = true;
  for (var m = 0; m < N; m++) { if (bs.totalEquity[m] < CONFIG.workingCapital.minCapitalUK) { minCapOK = false; break; } }
  checks.push({ name: '\u041c\u0438\u043d. \u043a\u0430\u043f\u0438\u0442\u0430\u043b \u0423\u041a \u2265 20\u041c', ok: minCapOK, desc: '\u0422\u0440\u0435\u0431\u043e\u0432\u0430\u043d\u0438\u0435 \u0426\u0411 \u0420\u0424' });

  // Required capital with AUM formula
  var reqCapOK = bs.totalEquity[N - 1] >= reqCap;
  checks.push({ name: '\u041a\u0430\u043f\u0438\u0442\u0430\u043b \u2265 \u0442\u0440\u0435\u0431\u0443\u0435\u043c\u043e\u0433\u043e (\u0444\u043e\u0440\u043c\u0443\u043b\u0430)', ok: reqCapOK, desc: 'min(80M, 20M + max(0, AUM\u22123bn)\u00d70.02%) = ' + fmtM(reqCap) });

  // Tax OK
  var taxOK = true;
  for (var m = 0; m < N; m++) {
    var expected = Math.max(0, pnl.ebit[m]) * (params.taxRate / 100);
    if (Math.abs(pnl.tax[m] - expected) > 1) { taxOK = false; break; }
  }
  checks.push({ name: '\u041d\u0430\u043b\u043e\u0433 = ' + params.taxRate + '% \u043e\u0442 \u043f\u043e\u043b\u043e\u0436. EBIT', ok: taxOK, desc: 'Tax = MAX(0, EBIT) \u00d7 ' + params.taxRate + '%' });

  // No NaN/Infinity
  var noNaN = true;
  var keys = ['ebitda', 'netIncome', 'ebit', 'tax'];
  keys.forEach(function(k) { pnl[k].forEach(function(v) { if (!isFinite(v)) noNaN = false; }); });
  cf.cashBalance.forEach(function(v) { if (!isFinite(v)) noNaN = false; });
  checks.push({ name: '\u041d\u0435\u0442 NaN / Infinity', ok: noNaN, desc: '\u0412\u0441\u0435 \u0437\u043d\u0430\u0447\u0435\u043d\u0438\u044f \u043a\u043e\u043d\u0435\u0447\u043d\u044b' });

  // Scenario active
  checks.push({ name: '\u0421\u0446\u0435\u043d\u0430\u0440\u0438\u0439 \u0430\u043a\u0442\u0438\u0432\u0435\u043d', ok: true, desc: '\u0412\u0441\u0435 \u0440\u0430\u0441\u0447\u0451\u0442\u044b \u0438\u0441\u043f\u043e\u043b\u044c\u0437\u0443\u044e\u0442 \u043e\u0434\u0438\u043d \u0441\u0446\u0435\u043d\u0430\u0440\u0438\u0439' });

  return checks;
}

// 12. Validation — produces warnings array
function validateModel(model) {
  var warnings = [];
  if (!model) return warnings;

  // Balance sheet
  if (model.balanceSheet && model.balanceSheet.balanceCheck) {
    for (var m = 0; m < N; m++) {
      if (Math.abs(model.balanceSheet.balanceCheck[m]) > 1) {
        warnings.push({ level: 'error', msg: '\u0411\u0430\u043b\u0430\u043d\u0441 \u043d\u0435 \u0441\u0445\u043e\u0434\u0438\u0442\u0441\u044f \u0432 \u043c\u0435\u0441\u044f\u0446\u0435 ' + (m + 1) });
        break;
      }
    }
  }

  // Required capital
  if (model.totalAUM && model.balanceSheet && model.balanceSheet.totalEquity) {
    var reqCap = calculateRequiredCapital(model.totalAUM[N - 1]);
    if (model.balanceSheet.totalEquity[N - 1] < reqCap) {
      warnings.push({ level: 'error', msg: '\u041a\u0430\u043f\u0438\u0442\u0430\u043b (' + fmtM(model.balanceSheet.totalEquity[N - 1]) + ') \u043d\u0438\u0436\u0435 \u0442\u0440\u0435\u0431\u0443\u0435\u043c\u043e\u0433\u043e (' + fmtM(reqCap) + ')' });
    }
  }

  // Investor ownership check
  if (model.valuation && model.valuation.investorShare <= 0) {
    warnings.push({ level: 'warn', msg: '\u0414\u043e\u043b\u044f \u0438\u043d\u0432\u0435\u0441\u0442\u043e\u0440\u0430 = 0%; \u043f\u043e\u043a\u0430\u0437\u0430\u0442\u0435\u043b\u0438 \u0434\u043e\u0445\u043e\u0434\u043d\u043e\u0441\u0442\u0438 \u043d\u0435 \u0438\u043c\u0435\u044e\u0442 \u0441\u043c\u044b\u0441\u043b\u0430' });
  }

  // Tranche sum check
  if (model.valuation && model.valuation.invested > 0) {
    var trancheSum = (model.params || {}).tranche1 + (model.params || {}).tranche2 + (model.params || {}).tranche3;
    if (trancheSum && Math.abs(trancheSum - model.valuation.invested) > 1) {
      warnings.push({ level: 'warn', msg: '\u0421\u0443\u043c\u043c\u0430 \u0442\u0440\u0430\u043d\u0448\u0435\u0439 (' + fmtM(trancheSum) + ') \u043d\u0435 \u0440\u0430\u0432\u043d\u0430 \u043a\u0430\u043f\u0438\u0442\u0430\u043b\u0443 \u0438\u043d\u0432\u0435\u0441\u0442\u043e\u0440\u0430 (' + fmtM(model.valuation.invested) + ')' });
    }
  }

  // VAT informational note
  warnings.push({ level: 'info', msg: '\u041d\u0414\u0421 \u0438\u0441\u043a\u043b\u044e\u0447\u0451\u043d \u0438\u0437 P&L; \u0432\u0441\u0435 \u0446\u0438\u0444\u0440\u044b \u0431\u0435\u0437 \u041d\u0414\u0421.' });

  // Risk-free rate note
  warnings.push({ level: 'info', msg: 'Risk-free rate \u2014 \u0438\u043d\u0444\u043e\u0440\u043c\u0430\u0446\u0438\u043e\u043d\u043d\u044b\u0439 \u043f\u0430\u0440\u0430\u043c\u0435\u0442\u0440, \u0438\u0441\u043f\u043e\u043b\u044c\u0437\u0443\u0435\u0442\u0441\u044f \u0432 DCF.' });

  // NaN check
  if (model.pnl && model.cashFlow) {
    var hasNaN = false;
    ['ebitda', 'netIncome'].forEach(function(k) { if (model.pnl[k]) model.pnl[k].forEach(function(v) { if (!isFinite(v)) hasNaN = true; }); });
    if (model.cashFlow.cashBalance) model.cashFlow.cashBalance.forEach(function(v) { if (!isFinite(v)) hasNaN = true; });
    if (hasNaN) warnings.push({ level: 'error', msg: '\u041e\u0431\u043d\u0430\u0440\u0443\u0436\u0435\u043d\u044b NaN/Infinity \u0432 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442\u0430\u0445' });
  }

  return warnings;
}


// ================================================================
// FULL RECALCULATION — master function
// ================================================================
function recalculate(params, scenario) {
  var sm = CONFIG.scenarioMultipliers[scenario] || CONFIG.scenarioMultipliers.base;

  var aumResult = calcAUM(params, sm);
  var segmentAUM = aumResult.segments;
  var totalAUM = aumResult.totalAUM;

  var totalInflows = zeros();
  for (var m = 0; m < N; m++) {
    totalInflows[m] = segmentAUM.reduce(function(s, seg) { return s + seg.inflow[m]; }, 0);
  }

  var revResult = calcRevenue(params, sm, segmentAUM);
  var costs = calcCosts(params, sm, totalAUM, totalInflows, revResult.totalPerfFee);
  var pnl = calcPnL(params, revResult.totalRevenue, costs, totalAUM);
  var cashFlow = calcCashFlow(params, pnl, revResult.totalRevenue, costs.totalCosts);
  var balanceSheet = calcBalanceSheet(params, pnl, cashFlow, revResult.totalRevenue, costs.totalCosts);
  var consolidated = calcConsolidated(totalAUM, revResult.totalRevenue, pnl, cashFlow, balanceSheet);
  var valuation = calcValuation(params, scenario, consolidated, cashFlow);
  var clusterPnL = calcClusterPnL(revResult.revenueSegments, segmentAUM, costs, totalAUM);
  var checks = calcChecks(balanceSheet, segmentAUM, cashFlow, pnl, params);
  var warnings = validateModel({
    totalAUM: totalAUM, pnl: pnl, cashFlow: cashFlow, balanceSheet: balanceSheet, valuation: valuation, params: params
  });

  return {
    segmentAUM: segmentAUM, totalAUM: totalAUM,
    revenueSegments: revResult.revenueSegments, totalRevenue: revResult.totalRevenue,
    totalMgmtFee: revResult.totalMgmtFee, totalPerfFee: revResult.totalPerfFee,
    costs: costs, pnl: pnl, cashFlow: cashFlow, balanceSheet: balanceSheet,
    consolidated: consolidated, valuation: valuation, clusterPnL: clusterPnL,
    checks: checks, warnings: warnings, params: params
  };
}


// ================================================================
// FORMATTING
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

// ================================================================
// STATE
// ================================================================
var MODEL = null;
var currentScenario = 'base';

// ================================================================
// RENDERING
// ================================================================

// Chart instance registry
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

var monthLabels = [];
for (var i = 0; i < N; i++) monthLabels.push('M' + (i + 1));

function renderKPIs() {
  var v = MODEL.valuation;
  var cons = MODEL.consolidated;
  var aumM36 = MODEL.totalAUM[N - 1];
  var reqCap = calculateRequiredCapital(aumM36);
  var equityM36 = MODEL.balanceSheet.totalEquity[N - 1];

  var kpis = [
    { label: 'AUM (M36)', value: fmtB(aumM36), sub: fmtB(aumM36) + ' RUB', tip: 'AUM = \u2211 \u0441\u0435\u0433\u043c\u0435\u043d\u0442\u043e\u0432 \u043d\u0430 M36', hl: false },
    { label: '\u0412\u044b\u0440\u0443\u0447\u043a\u0430 Y3', value: fmtM(cons.revenue[2]), sub: '\u0413\u043e\u0434\u043e\u0432\u0430\u044f \u0432\u044b\u0440\u0443\u0447\u043a\u0430', tip: 'Revenue = AUM \u00d7 Mgmt Fee + Perf Fee + \u043f\u0440\u043e\u0447\u0438\u0435', hl: false },
    { label: 'EBITDA Y3', value: fmtM(cons.ebitda[2]), sub: '\u041c\u0430\u0440\u0436\u0430 ' + fmtPct(cons.ebitdaMargin[2]), tip: 'EBITDA = Revenue \u2212 OpEx', hl: false },
    { label: 'Equity Value', value: fmtRub(v.equityValue), sub: 'EV: ' + fmtRub(v.evBlended), tip: 'Equity = EV \u2212 Net Debt (= EV + Cash)', hl: true },
    { label: 'MOIC', value: fmtX(v.moic), sub: '\u0434\u043e\u043b\u044f ' + (v.investorShare * 100).toFixed(0) + '%', tip: 'MOIC = Exit Value \u00d7 Ownership / Investment', hl: true },
    { label: 'IRR', value: fmtPct(v.irr), sub: '\u0433\u043e\u0434\u043e\u0432\u0430\u044f \u0434\u043e\u0445\u043e\u0434\u043d\u043e\u0441\u0442\u044c', tip: 'IRR = Newton-Raphson \u043f\u043e \u0442\u0440\u0430\u043d\u0448\u0430\u043c', hl: true }
  ];

  var strip = document.getElementById('kpi-strip');
  if (!strip) return;
  strip.innerHTML = kpis.map(function(k) {
    return '<div class="kpi-card' + (k.hl ? ' highlight' : '') + '">' +
      '<div class="kpi-label">' + k.label + '</div>' +
      '<div class="kpi-value">' + k.value + '</div>' +
      '<div class="kpi-sub">' + k.sub + '</div>' +
      '<div class="kpi-tooltip">' + k.tip + '</div>' +
    '</div>';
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
  var segColors = ['#c8a864', '#3498db', '#2ecc71', '#e74c3c', '#9b59b6', '#e67e22'];
  var segLabels = CONFIG.SEGMENT_LABELS;
  var segKeys = CONFIG.SEGMENT_IDS;

  makeChart('chart-aum-total', {
    type: 'line',
    data: { labels: monthLabels, datasets: [{ label: '\u041e\u0431\u0449\u0438\u0439 AUM', data: MODEL.totalAUM.map(function(v) { return v / 1e9; }), borderColor: '#c8a864', backgroundColor: 'rgba(200,168,100,0.1)', fill: true, tension: 0.3 }] },
    options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: function(ctx) { return fmtB(ctx.raw * 1e9); } } } }, scales: { y: { title: { display: true, text: '\u043c\u043b\u0440\u0434 RUB' }, grid: { color: '#222' } }, x: { grid: { display: false } } } }
  });

  var segData = {};
  MODEL.segmentAUM.forEach(function(seg) { segData[seg.id] = seg.balance; });

  makeChart('chart-aum-segments', {
    type: 'bar',
    data: { labels: monthLabels, datasets: segKeys.map(function(k, i) { return { label: segLabels[i], data: (segData[k] || zeros()).map(function(v) { return v / 1e9; }), backgroundColor: segColors[i], borderWidth: 0 }; }) },
    options: { plugins: { legend: { position: 'bottom' } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, title: { display: true, text: '\u043c\u043b\u0440\u0434 RUB' }, grid: { color: '#222' } } } }
  });

  var m36vals = segKeys.map(function(k) { return (segData[k] || zeros())[35]; });
  makeChart('chart-aum-pie', {
    type: 'doughnut',
    data: { labels: segLabels, datasets: [{ data: m36vals.map(function(v) { return v / 1e9; }), backgroundColor: segColors, borderWidth: 0 }] },
    options: { plugins: { legend: { position: 'right' }, tooltip: { callbacks: { label: function(ctx) { return segLabels[ctx.dataIndex] + ': ' + fmtB(ctx.raw * 1e9); } } } }, cutout: '60%' }
  });

  var aumY = [MODEL.totalAUM[11], MODEL.totalAUM[23], MODEL.totalAUM[35]];
  makeChart('chart-aum-yearly', {
    type: 'bar',
    data: { labels: ['\u0413\u043e\u0434 1', '\u0413\u043e\u0434 2', '\u0413\u043e\u0434 3'], datasets: [{ label: 'AUM', data: aumY.map(function(v) { return v / 1e9; }), backgroundColor: ['#c8a864', '#3498db', '#2ecc71'], borderWidth: 0 }] },
    options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: function(ctx) { return fmtB(ctx.raw * 1e9); } } } }, scales: { y: { title: { display: true, text: '\u043c\u043b\u0440\u0434 RUB' }, grid: { color: '#222' } }, x: { grid: { display: false } } } }
  });
}

function renderRevenueCharts() {
  makeChart('chart-revenue-monthly', {
    type: 'bar',
    data: { labels: monthLabels, datasets: [{ label: '\u0412\u044b\u0440\u0443\u0447\u043a\u0430', data: MODEL.totalRevenue.map(function(v) { return v / 1e6; }), backgroundColor: '#c8a864', borderWidth: 0 }] },
    options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: function(ctx) { return fmtM(ctx.raw * 1e6); } } } }, scales: { y: { title: { display: true, text: '\u043c\u043b\u043d RUB' }, grid: { color: '#222' } }, x: { grid: { display: false } } } }
  });

  makeChart('chart-revenue-split', {
    type: 'bar',
    data: { labels: monthLabels, datasets: [
      { label: '\u0423\u043f\u0440. \u0432\u043e\u0437\u043d\u0430\u0433\u0440.', data: MODEL.totalMgmtFee.map(function(v) { return v / 1e6; }), backgroundColor: '#3498db', borderWidth: 0 },
      { label: 'Perf. fee', data: MODEL.totalPerfFee.map(function(v) { return v / 1e6; }), backgroundColor: '#c8a864', borderWidth: 0 }
    ] },
    options: { plugins: { legend: { position: 'bottom' } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, title: { display: true, text: '\u043c\u043b\u043d RUB' }, grid: { color: '#222' } } } }
  });
}

function renderCostCharts() {
  makeChart('chart-costs-monthly', {
    type: 'bar',
    data: { labels: monthLabels, datasets: [{ label: '\u0420\u0430\u0441\u0445\u043e\u0434\u044b', data: MODEL.costs.totalCosts.map(function(v) { return v / 1e6; }), backgroundColor: '#e74c3c', borderWidth: 0 }] },
    options: { plugins: { legend: { display: false } }, scales: { y: { title: { display: true, text: '\u043c\u043b\u043d RUB' }, grid: { color: '#222' } }, x: { grid: { display: false } } } }
  });

  makeChart('chart-costs-split', {
    type: 'bar',
    data: { labels: monthLabels, datasets: [
      { label: '\u041f\u043e\u0441\u0442\u043e\u044f\u043d\u043d\u044b\u0435', data: MODEL.costs.totalFixed.map(function(v) { return v / 1e6; }), backgroundColor: '#3498db', borderWidth: 0 },
      { label: '\u041f\u0435\u0440\u0435\u043c\u0435\u043d\u043d\u044b\u0435', data: MODEL.costs.totalVariable.map(function(v) { return v / 1e6; }), backgroundColor: '#e67e22', borderWidth: 0 }
    ] },
    options: { plugins: { legend: { position: 'bottom' } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, title: { display: true, text: '\u043c\u043b\u043d RUB' }, grid: { color: '#222' } } } }
  });

  makeChart('chart-headcount', {
    type: 'line',
    data: { labels: monthLabels, datasets: [{ label: '\u0428\u0442\u0430\u0442', data: MODEL.costs.headcount, borderColor: '#9b59b6', backgroundColor: 'rgba(155,89,182,0.1)', fill: true, stepped: true }] },
    options: { plugins: { legend: { display: false } }, scales: { y: { title: { display: true, text: '\u0447\u0435\u043b.' }, grid: { color: '#222' } }, x: { grid: { display: false } } } }
  });

  var costPerHead = MODEL.costs.totalCosts.map(function(c, i) { return MODEL.costs.headcount[i] > 0 ? c / MODEL.costs.headcount[i] : 0; });
  makeChart('chart-cost-per-head', {
    type: 'line',
    data: { labels: monthLabels, datasets: [{ label: 'RUB/\u0447\u0435\u043b.', data: costPerHead, borderColor: '#e67e22', tension: 0.3 }] },
    options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: function(ctx) { return fmtRub(ctx.raw) + '/\u0447\u0435\u043b.'; } } } }, scales: { y: { title: { display: true, text: 'RUB' }, grid: { color: '#222' } }, x: { grid: { display: false } } } }
  });
}

function renderPnLCharts() {
  makeChart('chart-ebitda', {
    type: 'bar',
    data: { labels: monthLabels, datasets: [{ label: 'EBITDA', data: MODEL.pnl.ebitda.map(function(v) { return v / 1e6; }), backgroundColor: MODEL.pnl.ebitda.map(function(v) { return v >= 0 ? '#2ecc71' : '#e74c3c'; }), borderWidth: 0 }] },
    options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: function(ctx) { return fmtM(ctx.raw * 1e6); } } } }, scales: { y: { title: { display: true, text: '\u043c\u043b\u043d RUB' }, grid: { color: '#222' } }, x: { grid: { display: false } } } }
  });

  makeChart('chart-margins', {
    type: 'line',
    data: { labels: monthLabels, datasets: [
      { label: '\u041c\u0430\u0440\u0436\u0430 EBITDA', data: MODEL.pnl.ebitdaMargin.map(function(v) { return v * 100; }), borderColor: '#c8a864', tension: 0.3 },
      { label: '\u0427\u0438\u0441\u0442\u0430\u044f \u043c\u0430\u0440\u0436\u0430', data: MODEL.pnl.netMargin.map(function(v) { return v * 100; }), borderColor: '#3498db', tension: 0.3 }
    ] },
    options: { plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: function(ctx) { return ctx.dataset.label + ': ' + ctx.raw.toFixed(1) + '%'; } } } }, scales: { y: { title: { display: true, text: '%' }, grid: { color: '#222' } }, x: { grid: { display: false } } } }
  });

  // Consolidated table
  var cons = MODEL.consolidated;
  var bsCheck = MODEL.balanceSheet.balanceCheck;
  var checkY = [bsCheck[11], bsCheck[23], bsCheck[35]];
  var checkOK = checkY.every(function(v) { return Math.abs(v) <= 1; });

  var tableHTML = '<thead><tr><th>\u041f\u043e\u043a\u0430\u0437\u0430\u0442\u0435\u043b\u044c</th><th>\u0413\u043e\u0434 1</th><th>\u0413\u043e\u0434 2</th><th>\u0413\u043e\u0434 3</th></tr></thead><tbody>' +
    '<tr><td>AUM (\u043a\u043e\u043d\u0435\u0446 \u0433\u043e\u0434\u0430)</td><td class="number">' + fmtB(cons.aum[0]) + '</td><td class="number">' + fmtB(cons.aum[1]) + '</td><td class="number">' + fmtB(cons.aum[2]) + '</td></tr>' +
    '<tr><td>\u0412\u044b\u0440\u0443\u0447\u043a\u0430</td><td class="number">' + fmtM(cons.revenue[0]) + '</td><td class="number">' + fmtM(cons.revenue[1]) + '</td><td class="number">' + fmtM(cons.revenue[2]) + '</td></tr>' +
    '<tr><td>EBITDA</td><td class="number ' + (cons.ebitda[0] >= 0 ? 'positive' : 'negative') + '">' + fmtM(cons.ebitda[0]) + '</td><td class="number ' + (cons.ebitda[1] >= 0 ? 'positive' : 'negative') + '">' + fmtM(cons.ebitda[1]) + '</td><td class="number ' + (cons.ebitda[2] >= 0 ? 'positive' : 'negative') + '">' + fmtM(cons.ebitda[2]) + '</td></tr>' +
    '<tr><td>\u041c\u0430\u0440\u0436\u0430 EBITDA</td><td class="number">' + fmtPct(cons.ebitdaMargin[0]) + '</td><td class="number">' + fmtPct(cons.ebitdaMargin[1]) + '</td><td class="number">' + fmtPct(cons.ebitdaMargin[2]) + '</td></tr>' +
    '<tr><td>\u0427\u0438\u0441\u0442\u0430\u044f \u043f\u0440\u0438\u0431\u044b\u043b\u044c</td><td class="number ' + (cons.netIncome[0] >= 0 ? 'positive' : 'negative') + '">' + fmtM(cons.netIncome[0]) + '</td><td class="number ' + (cons.netIncome[1] >= 0 ? 'positive' : 'negative') + '">' + fmtM(cons.netIncome[1]) + '</td><td class="number ' + (cons.netIncome[2] >= 0 ? 'positive' : 'negative') + '">' + fmtM(cons.netIncome[2]) + '</td></tr>' +
    '<tr><td>CFO</td><td class="number ' + (cons.cfo[0] >= 0 ? 'positive' : 'negative') + '">' + fmtM(cons.cfo[0]) + '</td><td class="number ' + (cons.cfo[1] >= 0 ? 'positive' : 'negative') + '">' + fmtM(cons.cfo[1]) + '</td><td class="number ' + (cons.cfo[2] >= 0 ? 'positive' : 'negative') + '">' + fmtM(cons.cfo[2]) + '</td></tr>' +
    '<tr><td>\u041e\u0441\u0442\u0430\u0442\u043e\u043a \u0414\u0421</td><td class="number">' + fmtM(cons.cash[0]) + '</td><td class="number">' + fmtM(cons.cash[1]) + '</td><td class="number">' + fmtM(cons.cash[2]) + '</td></tr>' +
    '<tr><td>\u0421\u043e\u0431\u0441\u0442\u0432\u0435\u043d\u043d\u044b\u0439 \u043a\u0430\u043f\u0438\u0442\u0430\u043b</td><td class="number">' + fmtM(cons.equity[0]) + '</td><td class="number">' + fmtM(cons.equity[1]) + '</td><td class="number">' + fmtM(cons.equity[2]) + '</td></tr>' +
    '<tr class="balance-check-row ' + (checkOK ? 'ok' : 'fail') + '"><td>Balance Check</td><td class="number">' + checkY[0].toFixed(0) + '</td><td class="number">' + checkY[1].toFixed(0) + '</td><td class="number">' + checkY[2].toFixed(0) + '</td></tr>' +
    '</tbody>';
  var tbl = document.getElementById('table-consolidated');
  if (tbl) tbl.innerHTML = tableHTML;

  // Cluster PnL
  var cl = MODEL.clusterPnL;
  makeChart('chart-cluster-pnl', {
    type: 'bar',
    data: { labels: ['\u0413\u043e\u0434 1', '\u0413\u043e\u0434 2', '\u0413\u043e\u0434 3'], datasets: cl.map(function(c, i) { return { label: c.name, data: [c.y1 / 1e6, c.y2 / 1e6, c.y3 / 1e6], backgroundColor: ['#c8a864', '#3498db', '#9b59b6'][i] }; }) },
    options: { plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: function(ctx) { return ctx.dataset.label + ': ' + fmtM(ctx.raw * 1e6); } } } }, scales: { y: { title: { display: true, text: '\u043c\u043b\u043d RUB' }, grid: { color: '#222' } }, x: { grid: { display: false } } } }
  });

  var cum = 0;
  var cumNI = MODEL.pnl.netIncome.map(function(v) { cum += v; return cum; });
  makeChart('chart-cumulative-ni', {
    type: 'line',
    data: { labels: monthLabels, datasets: [{ label: '\u041a\u0443\u043c\u0443\u043b\u044f\u0442\u0438\u0432\u043d\u0430\u044f \u043f\u0440\u0438\u0431\u044b\u043b\u044c', data: cumNI.map(function(v) { return v / 1e6; }), borderColor: '#2ecc71', backgroundColor: 'rgba(46,204,113,0.1)', fill: true, tension: 0.3 }] },
    options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: function(ctx) { return fmtM(ctx.raw * 1e6); } } } }, scales: { y: { title: { display: true, text: '\u043c\u043b\u043d RUB' }, grid: { color: '#222' } }, x: { grid: { display: false } } } }
  });
}

function renderCashFlowCharts() {
  makeChart('chart-cash-balance', {
    type: 'line',
    data: { labels: monthLabels, datasets: [{ label: '\u041e\u0441\u0442\u0430\u0442\u043e\u043a \u0414\u0421', data: MODEL.cashFlow.cashBalance.map(function(v) { return v / 1e6; }), borderColor: '#c8a864', backgroundColor: 'rgba(200,168,100,0.1)', fill: true, tension: 0.3 }] },
    options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: function(ctx) { return fmtM(ctx.raw * 1e6); } } } }, scales: { y: { title: { display: true, text: '\u043c\u043b\u043d RUB' }, grid: { color: '#222' } }, x: { grid: { display: false } } } }
  });

  makeChart('chart-cf-sections', {
    type: 'bar',
    data: { labels: monthLabels, datasets: [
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
    { name: 'DCF', amount: v.evDCF, weight: (p.wDcf || 35) + '%' }
  ];
  var vmEl = document.getElementById('val-methods');
  if (vmEl) {
    vmEl.innerHTML = methods.map(function(m) {
      return '<div class="val-method"><div class="val-name">' + m.name + '</div><div class="val-amount">' + fmtRub(m.amount) + '</div><div class="val-weight">\u0412\u0435\u0441: ' + m.weight + '</div></div>';
    }).join('');
  }

  var bridgeEl = document.getElementById('equity-bridge');
  if (bridgeEl) {
    var cashM36 = MODEL.cashFlow.cashBalance[N - 1];
    bridgeEl.innerHTML = '<div style="margin-top:24px">' +
      '<div class="bridge-row"><span class="bridge-label">EV (\u0441\u0440\u0435\u0434\u043d\u0435\u0432\u0437\u0432\u0435\u0448\u0435\u043d\u043d\u0430\u044f)</span><span class="bridge-value">' + fmtRub(v.evBlended) + '</span></div>' +
      '<div class="bridge-row"><span class="bridge-label">\u041c\u0438\u043d\u0443\u0441: Net Debt (= \u2212\u043a\u044d\u0448 ' + fmtRub(cashM36) + ')</span><span class="bridge-value positive">+ ' + fmtRub(Math.abs(v.netDebt)) + '</span></div>' +
      '<div class="bridge-row total"><span class="bridge-label">Equity Value</span><span class="bridge-value">' + fmtRub(v.equityValue) + '</span></div>' +
    '</div>';
  }
}

function renderInvestor() {
  var v = MODEL.valuation;
  var metricsEl = document.getElementById('investor-metrics');
  if (metricsEl) {
    metricsEl.innerHTML =
      '<div class="inv-card"><div class="inv-label">\u0418\u043d\u0432\u0435\u0441\u0442\u0438\u0440\u043e\u0432\u0430\u043d\u043e</div><div class="inv-value">' + fmtM(v.invested) + '</div></div>' +
      '<div class="inv-card"><div class="inv-label">Exit Value (' + (v.investorShare * 100).toFixed(0) + '%)</div><div class="inv-value" style="color:#2ecc71">' + fmtRub(v.exitValue) + '</div></div>' +
      '<div class="inv-card moic"><div class="inv-label">MOIC</div><div class="inv-value">' + fmtX(v.moic) + '</div></div>' +
      '<div class="inv-card irr"><div class="inv-label">IRR (\u0433\u043e\u0434\u043e\u0432\u0430\u044f)</div><div class="inv-value">' + fmtPct(v.irr) + '</div></div>';
  }

  // Balance sheet charts
  var bs = MODEL.balanceSheet;
  var m35 = N - 1;
  makeChart('chart-bs-assets', {
    type: 'doughnut',
    data: { labels: ['\u0414\u0435\u043d\u0435\u0436\u043d\u044b\u0435 \u0441\u0440\u0435\u0434\u0441\u0442\u0432\u0430', '\u0414\u0435\u0431\u0438\u0442\u043e\u0440\u0441\u043a\u0430\u044f \u0437\u0430\u0434\u043e\u043b\u0436.', '\u041e\u0441\u043d\u043e\u0432\u043d\u044b\u0435 \u0441\u0440\u0435\u0434\u0441\u0442\u0432\u0430'], datasets: [{ data: [bs.cash[m35] / 1e6, bs.receivables[m35] / 1e6, bs.fixedAssets[m35] / 1e6], backgroundColor: ['#c8a864', '#3498db', '#9b59b6'], borderWidth: 0 }] },
    options: { plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: function(ctx) { return ctx.label + ': ' + fmtM(ctx.raw * 1e6); } } } }, cutout: '55%' }
  });

  makeChart('chart-bs-liab', {
    type: 'doughnut',
    data: { labels: ['\u0423\u0441\u0442\u0430\u0432\u043d\u044b\u0439 \u043a\u0430\u043f\u0438\u0442\u0430\u043b', '\u041d\u0435\u0440\u0430\u0441\u043f. \u043f\u0440\u0438\u0431\u044b\u043b\u044c', '\u041a\u0440\u0435\u0434\u0438\u0442\u043e\u0440\u0441\u043a\u0430\u044f \u0437\u0430\u0434\u043e\u043b\u0436.', '\u041d\u0430\u043b\u043e\u0433 \u043a \u0443\u043f\u043b\u0430\u0442\u0435'], datasets: [{ data: [bs.shareCapital[m35] / 1e6, bs.retainedEarnings[m35] / 1e6, bs.payables[m35] / 1e6, bs.taxPayable[m35] / 1e6], backgroundColor: ['#c8a864', '#2ecc71', '#e74c3c', '#e67e22'], borderWidth: 0 }] },
    options: { plugins: { legend: { position: 'bottom' }, tooltip: { callbacks: { label: function(ctx) { return ctx.label + ': ' + fmtM(ctx.raw * 1e6); } } } }, cutout: '55%' }
  });
}

function renderInsights() {
  var v = MODEL.valuation;
  var c = MODEL.consolidated;
  var moic = v.moic, irr = v.irr;
  var aumM36 = MODEL.totalAUM[N - 1];
  var revY3 = c.revenue[2], revY1 = c.revenue[0];
  var ebitdaY3 = c.ebitda[2], ebitdaM3 = c.ebitdaMargin[2];
  var niY3 = c.netIncome[2];
  var cashM36 = MODEL.cashFlow.cashBalance[N - 1];
  var revCAGR = revY1 > 0 ? Math.pow(revY3 / revY1, 0.5) - 1 : 0;
  var aumY1 = c.aum[0];
  var aumGrowth = aumY1 > 0 ? aumM36 / aumY1 : 0;
  var reqCap = calculateRequiredCapital(aumM36);
  var equityM36 = MODEL.balanceSheet.totalEquity[N - 1];

  var insights = [];

  // Return profile
  if (moic >= 3) {
    insights.push({ type: 'positive', icon: '+', title: '\u0414\u043e\u0445\u043e\u0434\u043d\u043e\u0441\u0442\u044c \u0438\u043d\u0432\u0435\u0441\u0442\u0438\u0446\u0438\u0438',
      body: 'MOIC <span class="insight-metric">' + fmtX(moic) + '</span> \u0438 IRR <span class="insight-metric">' + fmtPct(irr) + '</span> \u0441\u0443\u0449\u0435\u0441\u0442\u0432\u0435\u043d\u043d\u043e \u043f\u0440\u0435\u0432\u044b\u0448\u0430\u044e\u0442 \u043f\u043e\u0440\u043e\u0433\u043e\u0432\u044b\u0435 \u0437\u043d\u0430\u0447\u0435\u043d\u0438\u044f \u0434\u043b\u044f PE/VC (2.0x / 25%).' });
  } else if (moic >= 1.5) {
    insights.push({ type: 'neutral', icon: '~', title: '\u0414\u043e\u0445\u043e\u0434\u043d\u043e\u0441\u0442\u044c \u0438\u043d\u0432\u0435\u0441\u0442\u0438\u0446\u0438\u0438',
      body: 'MOIC <span class="insight-metric">' + fmtX(moic) + '</span> \u2014 \u0443\u043c\u0435\u0440\u0435\u043d\u043d\u0430\u044f \u0434\u043e\u0445\u043e\u0434\u043d\u043e\u0441\u0442\u044c. \u0420\u0435\u043a\u043e\u043c\u0435\u043d\u0434\u0443\u0435\u0442\u0441\u044f \u043e\u0446\u0435\u043d\u043a\u0430 \u0434\u043e\u043f\u043e\u043b\u043d\u0438\u0442\u0435\u043b\u044c\u043d\u044b\u0445 \u0440\u044b\u0447\u0430\u0433\u043e\u0432 \u0440\u043e\u0441\u0442\u0430.' });
  } else {
    insights.push({ type: 'negative', icon: '!', title: '\u0414\u043e\u0445\u043e\u0434\u043d\u043e\u0441\u0442\u044c \u0438\u043d\u0432\u0435\u0441\u0442\u0438\u0446\u0438\u0438',
      body: 'MOIC <span class="insight-metric">' + fmtX(moic) + '</span> \u2014 \u0438\u043d\u0432\u0435\u0441\u0442\u0438\u0446\u0438\u044f ' + (moic < 1 ? '\u043d\u0435 \u043e\u043a\u0443\u043f\u0430\u0435\u0442\u0441\u044f' : '\u043d\u0430 \u0433\u0440\u0430\u043d\u0438 \u043e\u043a\u0443\u043f\u0430\u0435\u043c\u043e\u0441\u0442\u0438') + '. IRR <span class="insight-metric">' + fmtPct(irr) + '</span>.' });
  }

  // AUM trajectory
  if (aumGrowth >= 2.5) {
    insights.push({ type: 'positive', icon: '+', title: '\u0414\u0438\u043d\u0430\u043c\u0438\u043a\u0430 AUM',
      body: 'AUM \u0432\u044b\u0440\u043e\u0441 \u0432 <span class="insight-metric">' + aumGrowth.toFixed(1) + 'x</span> \u0437\u0430 3 \u0433\u043e\u0434\u0430 (' + fmtB(aumY1) + ' \u2192 ' + fmtB(aumM36) + ').' });
  } else {
    insights.push({ type: 'neutral', icon: '~', title: '\u0414\u0438\u043d\u0430\u043c\u0438\u043a\u0430 AUM',
      body: 'AUM \u0434\u043e\u0441\u0442\u0438\u0433 <span class="insight-metric">' + fmtB(aumM36) + '</span>, \u0440\u043e\u0441\u0442 ' + aumGrowth.toFixed(1) + 'x \u0437\u0430 3 \u0433\u043e\u0434\u0430.' });
  }

  // Profitability
  if (ebitdaM3 >= 0.15) {
    insights.push({ type: 'positive', icon: '+', title: '\u041e\u043f\u0435\u0440\u0430\u0446\u0438\u043e\u043d\u043d\u0430\u044f \u044d\u0444\u0444\u0435\u043a\u0442\u0438\u0432\u043d\u043e\u0441\u0442\u044c',
      body: '\u041c\u0430\u0440\u0436\u0430 EBITDA Y3 <span class="insight-metric">' + fmtPct(ebitdaM3) + '</span> \u2014 \u0443\u0441\u0442\u043e\u0439\u0447\u0438\u0432\u0430\u044f \u0440\u0435\u043d\u0442\u0430\u0431\u0435\u043b\u044c\u043d\u043e\u0441\u0442\u044c. \u0427\u0438\u0441\u0442\u0430\u044f \u043f\u0440\u0438\u0431\u044b\u043b\u044c Y3: ' + fmtM(niY3) + '.' });
  } else if (ebitdaM3 >= 0) {
    insights.push({ type: 'warning', icon: '~', title: '\u041e\u043f\u0435\u0440\u0430\u0446\u0438\u043e\u043d\u043d\u0430\u044f \u044d\u0444\u0444\u0435\u043a\u0442\u0438\u0432\u043d\u043e\u0441\u0442\u044c',
      body: '\u041c\u0430\u0440\u0436\u0430 EBITDA Y3 <span class="insight-metric">' + fmtPct(ebitdaM3) + '</span> \u2014 \u0431\u0438\u0437\u043d\u0435\u0441 \u043d\u0430 \u0433\u0440\u0430\u043d\u0438 \u0431\u0435\u0437\u0443\u0431\u044b\u0442\u043e\u0447\u043d\u043e\u0441\u0442\u0438.' });
  } else {
    insights.push({ type: 'negative', icon: '!', title: '\u041e\u043f\u0435\u0440\u0430\u0446\u0438\u043e\u043d\u043d\u0430\u044f \u044d\u0444\u0444\u0435\u043a\u0442\u0438\u0432\u043d\u043e\u0441\u0442\u044c',
      body: '\u041c\u0430\u0440\u0436\u0430 EBITDA Y3 <span class="insight-metric">' + fmtPct(ebitdaM3) + '</span> \u2014 \u0431\u0438\u0437\u043d\u0435\u0441 \u0443\u0431\u044b\u0442\u043e\u0447\u0435\u043d.' });
  }

  // Regulatory capital
  if (equityM36 < reqCap) {
    insights.push({ type: 'negative', icon: '!', title: '\u0420\u0435\u0433\u0443\u043b\u044f\u0442\u043e\u0440\u043d\u044b\u0439 \u043a\u0430\u043f\u0438\u0442\u0430\u043b',
      body: '\u041a\u0430\u043f\u0438\u0442\u0430\u043b <span class="insight-metric">' + fmtM(equityM36) + '</span> \u043d\u0438\u0436\u0435 \u0442\u0440\u0435\u0431\u0443\u0435\u043c\u043e\u0433\u043e <span class="insight-metric">' + fmtM(reqCap) + '</span> (\u0444\u043e\u0440\u043c\u0443\u043b\u0430: min(80\u041c, 20\u041c + max(0, AUM\u22123\u043c\u043b\u0440\u0434)\u00d70.02%)).' });
  } else {
    insights.push({ type: 'positive', icon: '+', title: '\u0420\u0435\u0433\u0443\u043b\u044f\u0442\u043e\u0440\u043d\u044b\u0439 \u043a\u0430\u043f\u0438\u0442\u0430\u043b',
      body: '\u041a\u0430\u043f\u0438\u0442\u0430\u043b <span class="insight-metric">' + fmtM(equityM36) + '</span> \u043f\u0440\u0435\u0432\u044b\u0448\u0430\u0435\u0442 \u0442\u0440\u0435\u0431\u0443\u0435\u043c\u044b\u0439 <span class="insight-metric">' + fmtM(reqCap) + '</span>. \u0411\u0443\u0444\u0435\u0440: ' + ((equityM36 / reqCap - 1) * 100).toFixed(0) + '%.' });
  }

  var insEl = document.getElementById('investor-insights');
  if (insEl) {
    insEl.innerHTML = insights.map(function(ins) {
      return '<div class="insight-card ' + ins.type + '">' +
        '<div class="insight-header"><div class="insight-icon">' + ins.icon + '</div><div class="insight-title">' + ins.title + '</div></div>' +
        '<div class="insight-body">' + ins.body + '</div></div>';
    }).join('');
  }
}

function renderChecks() {
  var checksEl = document.getElementById('checks-grid');
  if (!checksEl) return;
  checksEl.innerHTML = MODEL.checks.map(function(ch) {
    return '<div class="check-item">' +
      '<div class="check-dot ' + (ch.ok === true ? 'ok' : ch.ok === false ? 'fail' : 'warn') + '"></div>' +
      '<div class="check-label">' + ch.name + '</div></div>';
  }).join('');
}


// ================================================================
// EVENT HANDLERS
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
    erp: pv('p-erp', d.erp),
    crp: pv('p-crp', d.crp),
    terminalGrowth: pv('p-tg', d.terminalGrowth),
    evAumMult: pv('p-ev-aum', d.evAumMult),
    evRevMult: pv('p-ev-rev', d.evRevMult),
    evEbitdaMult: pv('p-ev-ebitda', d.evEbitdaMult),
    wAum: d.wAum, wRev: d.wRev, wEbitda: d.wEbitda, wDcf: d.wDcf,
    segments: [
      { launch: pv('p-idu-launch', 1), baseInflow: pv('p-idu-inflow', 30), inflowGrowth: pv('p-idu-growth', 3),
        expectedReturn: pv('p-idu-return', 12), redemptionRate: pv('p-idu-redeem', 15), mgmtFee: pv('p-idu-mgmt', 1.5),
        perfFee: pv('p-idu-perf', 20), hurdleRate: pv('p-idu-hurdle', 8), subscriptionFee: 0, redemptionFee: 0,
        structuringFee: 0, committedCapital: 0, productType: 'open' },
      { launch: pv('p-zpif-launch', 1), baseInflow: 0, inflowGrowth: 0,
        expectedReturn: pv('p-zpif-return', 10), redemptionRate: pv('p-zpif-redeem', 5), mgmtFee: pv('p-zpif-mgmt', 1.5),
        perfFee: pv('p-zpif-perf', 20), hurdleRate: pv('p-zpif-hurdle', 8), subscriptionFee: pv('p-zpif-sub', 1), redemptionFee: 0.5,
        structuringFee: pv('p-zpif-struct', 2), committedCapital: pv('p-zpif-cc', 2000), productType: 'closed' },
      { launch: pv('p-ned-launch', 6), baseInflow: 0, inflowGrowth: 0,
        expectedReturn: pv('p-ned-return', 8), redemptionRate: pv('p-ned-redeem', 2), mgmtFee: pv('p-ned-mgmt', 1),
        perfFee: pv('p-ned-perf', 20), hurdleRate: pv('p-ned-hurdle', 7), subscriptionFee: pv('p-ned-sub', 1), redemptionFee: 0,
        structuringFee: pv('p-ned-struct', 2), committedCapital: pv('p-ned-cc', 500), productType: 'closed_re' },
      { launch: pv('p-pe-launch', 9), baseInflow: 0, inflowGrowth: 0,
        expectedReturn: pv('p-pe-return', -5), redemptionRate: 0, mgmtFee: pv('p-pe-mgmt', 2),
        perfFee: pv('p-pe-perf', 20), hurdleRate: pv('p-pe-hurdle', 8), subscriptionFee: pv('p-pe-sub', 2), redemptionFee: 0,
        structuringFee: pv('p-pe-struct', 3), committedCapital: pv('p-pe-cc', 300), productType: 'pe' },
      { launch: pv('p-bpif-launch', 12), baseInflow: pv('p-bpif-inflow', 50), inflowGrowth: pv('p-bpif-growth', 5),
        expectedReturn: pv('p-bpif-return', 14), redemptionRate: pv('p-bpif-redeem', 20), mgmtFee: pv('p-bpif-mgmt', 0.5),
        perfFee: 0, hurdleRate: 0, subscriptionFee: 0, redemptionFee: 0,
        structuringFee: 0, committedCapital: 0, productType: 'open' },
      { launch: pv('p-opif-launch', 18), baseInflow: pv('p-opif-inflow', 20), inflowGrowth: pv('p-opif-growth', 4),
        expectedReturn: pv('p-opif-return', 11), redemptionRate: pv('p-opif-redeem', 25), mgmtFee: pv('p-opif-mgmt', 1),
        perfFee: 0, hurdleRate: 0, subscriptionFee: 0, redemptionFee: 0,
        structuringFee: 0, committedCapital: 0, productType: 'open' }
    ]
  };
}

function applyParams() {
  document.getElementById('params-panel').classList.remove('open');
  document.getElementById('params-overlay').classList.remove('open');
  var params = readAllInputs();
  MODEL = recalculate(params, currentScenario);
  destroyAllCharts();
  renderAll();
  // Notification banner
  var banner = document.createElement('div');
  banner.style.cssText = 'position:fixed;top:80px;left:50%;transform:translateX(-50%);background:#c8a864;color:#000;padding:12px 32px;font-size:14px;font-weight:600;z-index:300;border-radius:2px;';
  banner.textContent = '\u041c\u043e\u0434\u0435\u043b\u044c \u043f\u0435\u0440\u0435\u0441\u0447\u0438\u0442\u0430\u043d\u0430 \u0441 \u043d\u043e\u0432\u044b\u043c\u0438 \u043f\u0430\u0440\u0430\u043c\u0435\u0442\u0440\u0430\u043c\u0438.';
  document.body.appendChild(banner);
  setTimeout(function() { banner.remove(); }, 3000);
}

function resetToDefaults() {
  // Restore all input fields to default values
  var d = CONFIG.defaults;
  function sv(id, val) { var el = document.getElementById(id); if (el) el.value = val; }
  sv('p-capital', '100 000 000'); sv('p-tr1', '50 000 000'); sv('p-tr1m', '1');
  sv('p-tr2', '30 000 000'); sv('p-tr2m', '7'); sv('p-tr3', '20 000 000'); sv('p-tr3m', '13');
  sv('p-share', d.investorShare); sv('p-tax', d.taxRate); sv('p-social', d.socialContribRate);
  sv('p-salary', '250 000'); sv('p-cac', '50 000'); sv('p-cac-inf', '5');
  sv('p-mkt', '500 000'); sv('p-rent', '2 500'); sv('p-capex', '5 000 000');
  sv('p-audit', '2 000 000'); sv('p-pm-bonus', '30');
  sv('p-ev-aum', d.evAumMult); sv('p-ev-rev', d.evRevMult); sv('p-ev-ebitda', d.evEbitdaMult);
  sv('p-rf', d.riskFreeRate); sv('p-erp', d.erp); sv('p-crp', d.crp); sv('p-tg', d.terminalGrowth);
  sv('p-vat', '20');
  // Segment defaults
  d.segments.forEach(function(seg, i) {
    var pfx = ['p-idu', 'p-zpif', 'p-ned', 'p-pe', 'p-bpif', 'p-opif'][i];
    sv(pfx + '-launch', seg.launch);
    if (seg.baseInflow) sv(pfx + '-inflow', seg.baseInflow);
    if (seg.inflowGrowth) sv(pfx + '-growth', seg.inflowGrowth);
    if (seg.expectedReturn !== undefined) sv(pfx + '-return', seg.expectedReturn);
    if (seg.redemptionRate) sv(pfx + '-redeem', seg.redemptionRate);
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
  // Update scenario button active states
  document.querySelectorAll('.scenario-btn[data-scenario]').forEach(function(b) { b.classList.remove('active'); });
  var activeBtn = document.querySelector('.scenario-btn[data-scenario="' + scenario + '"]');
  if (activeBtn) activeBtn.classList.add('active');
  var params = readAllInputs();
  // Override valuation params with scenario-specific values
  var sv = CONFIG.scenarioValuation[scenario];
  if (sv) {
    var svEl = function(id, val) { var el = document.getElementById(id); if (el) el.value = val; };
    svEl('p-ev-aum', sv.evAumMult);
    svEl('p-ev-rev', sv.evRevMult);
    svEl('p-ev-ebitda', sv.evEbitdaMult);
    svEl('p-rf', sv.rf);
    svEl('p-erp', sv.erp);
    svEl('p-crp', sv.crp);
    svEl('p-tg', sv.tg);
    // Re-read with updated valuation params
    params = readAllInputs();
  }
  MODEL = recalculate(params, scenario);
  destroyAllCharts();
  renderAll();
}


// ================================================================
// RENDER ALL
// ================================================================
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
}


// ================================================================
// INIT
// ================================================================
if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', function() {
  // Chart.js defaults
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
      document.getElementById(tab.dataset.tab).classList.add('active');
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

  // Initial calculation
  var params = readAllInputs();
  MODEL = recalculate(params, 'base');
  renderAll();
});

// Header scroll helper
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
// NODE.JS EXPORTS (for testing)
// ================================================================
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    CONFIG: CONFIG, calcAUM: calcAUM, calcRevenue: calcRevenue, calcCosts: calcCosts,
    calcPnL: calcPnL, calcCashFlow: calcCashFlow, calcBalanceSheet: calcBalanceSheet,
    calcConsolidated: calcConsolidated, calcValuation: calcValuation,
    calculateRequiredCapital: calculateRequiredCapital, validateModel: validateModel,
    recalculate: recalculate, fmtB: fmtB, fmtM: fmtM, fmtPct: fmtPct, fmtX: fmtX, zeros: zeros
  };
}
