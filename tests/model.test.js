'use strict';

var assert = require('assert');
var app = require('../app.js');

var CONFIG = app.CONFIG;
var recalculate = app.recalculate;
var calcRegulatoryCapital = app.calcRegulatoryCapital;
var zeros = app.zeros;

// Helper: default params from CONFIG
function defaultParams() {
  var d = CONFIG.defaults;
  return {
    horizon: d.horizon,
    invested: d.invested,
    tranche1: d.tranche1, trancheMonth1: d.trancheMonth1,
    tranche2: d.tranche2, trancheMonth2: d.trancheMonth2,
    tranche3: d.tranche3, trancheMonth3: d.trancheMonth3,
    investorShare: d.investorShare,
    taxRate: d.taxRate,
    socialContribRate: d.socialContribRate,
    avgSalary: 250000,
    rentPerSqm: 2500,
    pmBonusShare: 0.30,
    riskFreeRate: d.riskFreeRate,
    erp: d.erp, crp: d.crp,
    terminalGrowth: d.terminalGrowth,
    evAumMult: d.evAumMult,
    evRevMult: d.evRevMult,
    evEbitdaMult: d.evEbitdaMult,
    wAum: d.wAum, wRev: d.wRev, wEbitda: d.wEbitda, wDcf: d.wDcf,
    transactionCosts: d.transactionCosts,
    optionPool: d.optionPool,
    liquidationPref: d.liquidationPref,
    followOnDilution: d.followOnDilution,
    dividendPayout: d.dividendPayout,
    segments: d.segments.map(function(s) { return Object.assign({}, s); })
  };
}

var passed = 0;
var failed = 0;
var errors = [];

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('  PASS: ' + name);
  } catch (e) {
    failed++;
    errors.push({ name: name, error: e });
    console.log('  FAIL: ' + name);
    console.log('        ' + e.message);
  }
}

console.log('\nZebra Dashboard v2.0 — Model Tests\n');

// ────────────────────────────────────────────
// Test 1: Equity Value = EV - Net Debt = EV + Cash
// ────────────────────────────────────────────
test('Equity Value = EV + Cash (no debt)', function() {
  var params = defaultParams();
  var model = recalculate(params, 'base');
  var v = model.valuation;
  var N = params.horizon;
  var cashLast = model.cashFlow.cashBalance[N - 1];

  var expectedEquity = v.evBlended + cashLast;
  var delta = Math.abs(v.equityValue - expectedEquity);
  assert.ok(delta < 1, 'Equity Value should equal EV + Cash. Got delta=' + delta.toFixed(2));
  assert.ok(v.equityValue > v.evBlended, 'Equity Value must be > EV when cash is positive');
});

// ────────────────────────────────────────────
// Test 2: Investor Waterfall — effective ownership with dilution
// ────────────────────────────────────────────
test('Investor Waterfall: effective ownership with dilution', function() {
  var params = defaultParams();
  params.investorShare = 100;
  params.optionPool = 10;
  params.followOnDilution = 0;
  params.transactionCosts = 0;
  params.dividendPayout = 0;
  var model = recalculate(params, 'base');
  var v = model.valuation;

  // Effective ownership = 100% * (1 - 10%) * (1 - 0%) = 90%
  var expectedOwnership = 1.0 * 0.90;
  var delta = Math.abs(v.effectiveOwnership - expectedOwnership);
  assert.ok(delta < 0.001, 'Effective ownership should be 90% with 10% option pool. Got ' + (v.effectiveOwnership * 100).toFixed(1) + '%');

  // With follow-on dilution too
  var params2 = defaultParams();
  params2.investorShare = 80;
  params2.optionPool = 10;
  params2.followOnDilution = 20;
  params2.transactionCosts = 0;
  params2.dividendPayout = 0;
  var model2 = recalculate(params2, 'base');
  var v2 = model2.valuation;

  // Effective ownership = 80% * (1 - 10%) * (1 - 20%) = 80% * 0.9 * 0.8 = 57.6%
  var expected2 = 0.80 * 0.90 * 0.80;
  var delta2 = Math.abs(v2.effectiveOwnership - expected2);
  assert.ok(delta2 < 0.001, 'Effective ownership should be 57.6%. Got ' + (v2.effectiveOwnership * 100).toFixed(1) + '%');
});

// ────────────────────────────────────────────
// Test 3: MOIC = Total Proceeds / Invested
// ────────────────────────────────────────────
test('MOIC = Total Proceeds / Invested', function() {
  var params = defaultParams();
  var model = recalculate(params, 'base');
  var v = model.valuation;

  var expectedMoic = v.totalProceeds / params.invested;
  var delta = Math.abs(v.moic - expectedMoic);
  assert.ok(delta < 0.001, 'MOIC should equal totalProceeds/invested. Delta=' + delta.toFixed(6));
  assert.ok(v.moic > 0, 'MOIC should be positive');

  // MOIC should change with investor share
  var params50 = defaultParams();
  params50.investorShare = 50;
  var model50 = recalculate(params50, 'base');
  assert.ok(model50.valuation.moic < v.moic,
    'MOIC at 50% share (' + model50.valuation.moic.toFixed(2) + ') should be < MOIC at 100% (' + v.moic.toFixed(2) + ')');
});

// ────────────────────────────────────────────
// Test 4: IRR is reasonable and annualized
// ────────────────────────────────────────────
test('IRR is reasonable and annualized', function() {
  var params = defaultParams();
  var model = recalculate(params, 'base');
  var irr = model.valuation.irr;

  assert.ok(isFinite(irr), 'IRR should be finite, got: ' + irr);
  assert.ok(irr > -0.5, 'IRR should be > -50%, got: ' + (irr * 100).toFixed(1) + '%');
  assert.ok(irr < 5.0, 'IRR should be < 500%, got: ' + (irr * 100).toFixed(1) + '%');

  if (model.valuation.moic > 1) {
    assert.ok(irr > 0, 'Positive MOIC should yield positive IRR');
  }
});

// ────────────────────────────────────────────
// Test 5: Tax = 0 when pre-tax income is negative
// ────────────────────────────────────────────
test('Tax = 0 when EBIT is negative', function() {
  var params = defaultParams();
  var model = recalculate(params, 'base');
  var pnl = model.pnl;
  var N = params.horizon;

  for (var m = 0; m < N; m++) {
    if (pnl.ebit[m] < -0.01) {
      assert.ok(Math.abs(pnl.tax[m]) < 0.01,
        'Tax should be 0 when EBIT is negative at month ' + (m + 1) +
        '. EBIT=' + pnl.ebit[m].toFixed(0) + ', Tax=' + pnl.tax[m].toFixed(0));
    }
  }

  var anyPositiveTax = false;
  for (var m2 = 0; m2 < N; m2++) {
    if (pnl.ebit[m2] > 1000 && pnl.tax[m2] > 0) {
      anyPositiveTax = true;
      var expectedTax = pnl.ebit[m2] * (params.taxRate / 100);
      var delta = Math.abs(pnl.tax[m2] - expectedTax);
      assert.ok(delta < 1, 'Tax at month ' + (m2 + 1) + ' should be EBIT * 25%. Delta=' + delta.toFixed(0));
    }
  }
  assert.ok(anyPositiveTax, 'Model should have at least one month with positive EBIT and tax');
});

// ────────────────────────────────────────────
// Test 6: Required Capital formula via calcRegulatoryCapital
// ────────────────────────────────────────────
test('Required Capital: formula correctness', function() {
  var N = 5;
  // Simulate totalAUM at different levels
  var totalAUM = [2e9, 3e9, 10e9, 50e9, 500e9];
  var mockBS = { totalEquity: [100e6, 100e6, 100e6, 100e6, 100e6] };
  var rc = calcRegulatoryCapital(totalAUM, mockBS, N);

  // AUM 2bn: required = 20M
  assert.strictEqual(rc.required[0], 20000000, 'AUM 2bn: required should be 20M, got ' + rc.required[0]);
  // AUM 3bn: required = 20M (boundary)
  assert.strictEqual(rc.required[1], 20000000, 'AUM 3bn: required should be 20M, got ' + rc.required[1]);
  // AUM 10bn: 20M + (10bn-3bn)*0.0002 = 21.4M
  var expected3 = 20000000 + 7000000000 * 0.0002;
  assert.ok(Math.abs(rc.required[2] - expected3) < 1, 'AUM 10bn: required should be ' + expected3 + ', got ' + rc.required[2]);
  // AUM 50bn: 20M + (50bn-3bn)*0.0002 = 29.4M
  var expected4 = 20000000 + 47000000000 * 0.0002;
  assert.ok(Math.abs(rc.required[3] - expected4) < 1, 'AUM 50bn: required should be ' + expected4 + ', got ' + rc.required[3]);
  // AUM 500bn: should cap at 80M
  assert.strictEqual(rc.required[4], 80000000, 'AUM 500bn: required should cap at 80M, got ' + rc.required[4]);

  // Buffer = actual / required
  assert.ok(Math.abs(rc.buffer[0] - 100e6 / 20e6) < 0.01, 'Buffer at AUM 2bn should be 5x');
  // All compliant (equity 100M > all required)
  for (var i = 0; i < N; i++) {
    assert.strictEqual(rc.compliant[i], 1, 'Should be compliant at index ' + i);
  }
});

// ────────────────────────────────────────────
// Test 7: Balance sheet check ~ 0 for all months
// ────────────────────────────────────────────
test('Balance sheet balances for all months', function() {
  var params = defaultParams();
  var model = recalculate(params, 'base');
  var bs = model.balanceSheet;
  var N = params.horizon;

  for (var m = 0; m < N; m++) {
    var check = bs.balanceCheck[m];
    assert.ok(Math.abs(check) < 100,
      'Balance check at month ' + (m + 1) + ' should be ~0, got ' + check.toFixed(2));
  }
});

// ────────────────────────────────────────────
// Test 8: No NaN or Infinity in any scenario
// ────────────────────────────────────────────
test('No NaN/Infinity across all 3 scenarios', function() {
  var scenarios = ['base', 'bull', 'bear'];
  var params = defaultParams();

  scenarios.forEach(function(sc) {
    var model = recalculate(params, sc);

    function checkArray(name, arr) {
      if (!Array.isArray(arr)) return;
      for (var i = 0; i < arr.length; i++) {
        if (typeof arr[i] === 'number') {
          assert.ok(isFinite(arr[i]),
            sc + '/' + name + '[' + i + '] is not finite: ' + arr[i]);
        }
      }
    }

    checkArray('totalAUM', model.totalAUM);
    checkArray('totalRevenue', model.totalRevenue);
    checkArray('pnl.ebitda', model.pnl.ebitda);
    checkArray('pnl.netIncome', model.pnl.netIncome);
    checkArray('pnl.tax', model.pnl.tax);
    checkArray('cashFlow.cashBalance', model.cashFlow.cashBalance);
    checkArray('cashFlow.cashRunway', model.cashFlow.cashRunway);
    checkArray('balanceSheet.balanceCheck', model.balanceSheet.balanceCheck);
    checkArray('regCap.required', model.regCap.required);
    checkArray('regCap.buffer', model.regCap.buffer);
    checkArray('headcount.total', model.headcount.total);

    // Check 9 cost driver arrays
    checkArray('costs.team', model.costs.team);
    checkArray('costs.marketing', model.costs.marketing);
    checkArray('costs.depository', model.costs.depository);

    var v = model.valuation;
    assert.ok(isFinite(v.evBlended), sc + ': evBlended is not finite');
    assert.ok(isFinite(v.equityValue), sc + ': equityValue is not finite');
    assert.ok(isFinite(v.moic), sc + ': moic is not finite');
    assert.ok(isFinite(v.irr), sc + ': irr is not finite');
    assert.ok(isFinite(v.exitValue), sc + ': exitValue is not finite');
    assert.ok(isFinite(v.totalProceeds), sc + ': totalProceeds is not finite');
    assert.ok(isFinite(v.effectiveOwnership), sc + ': effectiveOwnership is not finite');
  });
});

// ────────────────────────────────────────────
// Test 9: Scenarios produce different results
// ────────────────────────────────────────────
test('Scenarios produce different AUM and valuation', function() {
  var params = defaultParams();
  var N = params.horizon;
  var base = recalculate(params, 'base');
  var bull = recalculate(params, 'bull');
  var bear = recalculate(params, 'bear');

  var aumBase = base.totalAUM[N - 1];
  var aumBull = bull.totalAUM[N - 1];
  var aumBear = bear.totalAUM[N - 1];

  assert.ok(aumBull > aumBase, 'Bull AUM (' + (aumBull / 1e9).toFixed(1) + 'B) should > Base (' + (aumBase / 1e9).toFixed(1) + 'B)');
  assert.ok(aumBear < aumBase, 'Bear AUM (' + (aumBear / 1e9).toFixed(1) + 'B) should < Base (' + (aumBase / 1e9).toFixed(1) + 'B)');

  assert.ok(bull.valuation.moic > base.valuation.moic,
    'Bull MOIC (' + bull.valuation.moic.toFixed(2) + ') should > Base MOIC (' + base.valuation.moic.toFixed(2) + ')');
});

// ────────────────────────────────────────────
// Test 10: Tax rate defaults to 25%
// ────────────────────────────────────────────
test('Tax rate defaults to 25%', function() {
  assert.strictEqual(CONFIG.defaults.taxRate, 25, 'Default tax rate should be 25, got ' + CONFIG.defaults.taxRate);
});

// ────────────────────────────────────────────
// Test 11: Bottom-up AUM — client count > 0 for open-end segments
// ────────────────────────────────────────────
test('Bottom-up AUM: open-end segments have clients', function() {
  var params = defaultParams();
  var model = recalculate(params, 'base');
  var N = params.horizon;

  // ИДУ (segment 0) is open-end, launched at month 1
  var idu = model.segmentAUM[0];
  assert.ok(idu.clients[N - 1] > 0, 'ИДУ should have clients at end of horizon, got ' + idu.clients[N - 1]);
  assert.ok(idu.balance[N - 1] > 0, 'ИДУ should have positive AUM, got ' + idu.balance[N - 1]);

  // Total clients across all segments
  var totalClients = model.segmentAUM.reduce(function(s, seg) { return s + seg.clients[N - 1]; }, 0);
  assert.ok(totalClients > 0, 'Total clients should be positive, got ' + totalClients);
});

// ────────────────────────────────────────────
// Test 12: Headcount scales with AUM
// ────────────────────────────────────────────
test('Headcount: formula-driven scaling', function() {
  var params = defaultParams();
  var model = recalculate(params, 'base');
  var hc = model.headcount;

  // Management should be constant (base=2)
  assert.strictEqual(hc.management[0], CONFIG.headcountBase.management,
    'Management headcount should start at base=' + CONFIG.headcountBase.management);

  // Total headcount at end should be >= start (AUM growing)
  assert.ok(hc.total[params.horizon - 1] >= hc.total[0],
    'Total headcount should grow: start=' + hc.total[0] + ', end=' + hc.total[params.horizon - 1]);
});

// ────────────────────────────────────────────
// Test 13: 9 cost drivers present and non-negative
// ────────────────────────────────────────────
test('9 cost drivers: all present and non-negative', function() {
  var params = defaultParams();
  var model = recalculate(params, 'base');
  var c = model.costs;
  var drivers = ['team', 'marketing', 'it', 'depository', 'audit', 'compliance', 'licensing', 'brokers', 'fundAdmin'];

  drivers.forEach(function(d) {
    assert.ok(Array.isArray(c[d]), 'Cost driver ' + d + ' should be an array');
    assert.strictEqual(c[d].length, params.horizon, d + ' length should match horizon');
    for (var m = 0; m < params.horizon; m++) {
      assert.ok(c[d][m] >= 0, d + '[' + m + '] should be >= 0, got ' + c[d][m]);
    }
  });

  // Total costs should equal sum of drivers
  for (var m = 0; m < params.horizon; m++) {
    var sum = drivers.reduce(function(s, d) { return s + c[d][m]; }, 0);
    var delta = Math.abs(c.totalCosts[m] - sum);
    assert.ok(delta < 1, 'totalCosts[' + m + '] should equal sum of 9 drivers. Delta=' + delta.toFixed(0));
  }
});

// ────────────────────────────────────────────
// Summary
// ────────────────────────────────────────────
console.log('\n' + (passed + failed) + ' tests: ' + passed + ' passed, ' + failed + ' failed\n');

if (failed > 0) {
  errors.forEach(function(e) {
    console.log('FAILED: ' + e.name);
    console.log('  ' + e.error.message);
    if (e.error.stack) console.log('  ' + e.error.stack.split('\n')[1]);
  });
  process.exit(1);
}
