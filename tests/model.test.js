'use strict';

var assert = require('assert');
var app = require('../app.js');

var CONFIG = app.CONFIG;
var recalculate = app.recalculate;
var calcValuation = app.calcValuation;
var calculateRequiredCapital = app.calculateRequiredCapital;
var validateModel = app.validateModel;
var zeros = app.zeros;

// Helper: default params from CONFIG
function defaultParams() {
  var d = CONFIG.defaults;
  return {
    invested: d.invested,
    tranche1: d.tranche1, trancheMonth1: d.trancheMonth1,
    tranche2: d.tranche2, trancheMonth2: d.trancheMonth2,
    tranche3: d.tranche3, trancheMonth3: d.trancheMonth3,
    investorShare: d.investorShare,
    taxRate: d.taxRate,
    socialContribRate: d.socialContribRate,
    avgSalary: 250000,
    rentPerSqm: 2500,
    riskFreeRate: d.riskFreeRate,
    erp: d.erp,
    crp: d.crp,
    terminalGrowth: d.terminalGrowth,
    evAumMult: d.evAumMult,
    evRevMult: d.evRevMult,
    evEbitdaMult: d.evEbitdaMult,
    wAum: d.wAum, wRev: d.wRev, wEbitda: d.wEbitda, wDcf: d.wDcf,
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

console.log('\nZebra Dashboard — Model Tests\n');

// ────────────────────────────────────────────
// Test 1: Equity Value = EV - Net Debt = EV + Cash
// ────────────────────────────────────────────
test('Equity Value = EV + Cash (no debt)', function() {
  var params = defaultParams();
  var model = recalculate(params, 'base');
  var v = model.valuation;
  var cashM36 = model.cashFlow.cashBalance[35];

  // netDebt = -cash (no debt), so equityValue = EV - netDebt = EV + cash
  var expectedEquity = v.evBlended + cashM36;
  var delta = Math.abs(v.equityValue - expectedEquity);
  assert.ok(delta < 1, 'Equity Value should equal EV + Cash. Got delta=' + delta.toFixed(2));
  assert.ok(v.equityValue > v.evBlended, 'Equity Value must be > EV when cash is positive');
});

// ────────────────────────────────────────────
// Test 2: Investor Proceeds = Equity Value * Ownership%
// ────────────────────────────────────────────
test('Investor Proceeds = Equity Value * Ownership%', function() {
  // Test with 100% share
  var params100 = defaultParams();
  params100.investorShare = 100;
  var model100 = recalculate(params100, 'base');

  var expected100 = model100.valuation.equityValue;
  var delta100 = Math.abs(model100.valuation.exitValue - expected100);
  assert.ok(delta100 < 1, '100% share: exitValue should equal equityValue. Delta=' + delta100.toFixed(2));

  // Test with 60% share
  var params60 = defaultParams();
  params60.investorShare = 60;
  var model60 = recalculate(params60, 'base');

  var expected60 = model60.valuation.equityValue * 0.60;
  var delta60 = Math.abs(model60.valuation.exitValue - expected60);
  assert.ok(delta60 < 1, '60% share: exitValue should equal equityValue * 0.60. Delta=' + delta60.toFixed(2));

  // Exit value at 60% should be less than at 100%
  assert.ok(model60.valuation.exitValue < model100.valuation.exitValue,
    'Exit value at 60% should be less than at 100%');
});

// ────────────────────────────────────────────
// Test 3: MOIC = Exit Value / Invested Capital
// ────────────────────────────────────────────
test('MOIC = Exit Value / Invested', function() {
  var params = defaultParams();
  var model = recalculate(params, 'base');
  var v = model.valuation;

  var expectedMoic = v.exitValue / params.invested;
  var delta = Math.abs(v.moic - expectedMoic);
  assert.ok(delta < 0.001, 'MOIC should equal exitValue/invested. Delta=' + delta.toFixed(6));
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

  // IRR should be a valid number
  assert.ok(isFinite(irr), 'IRR should be finite, got: ' + irr);
  // For a 3-year growth business, IRR should be between -50% and +500%
  assert.ok(irr > -0.5, 'IRR should be > -50%, got: ' + (irr * 100).toFixed(1) + '%');
  assert.ok(irr < 5.0, 'IRR should be < 500%, got: ' + (irr * 100).toFixed(1) + '%');

  // IRR should be consistent with MOIC direction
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

  for (var m = 0; m < 36; m++) {
    if (pnl.ebit[m] < -0.01) {
      assert.ok(Math.abs(pnl.tax[m]) < 0.01,
        'Tax should be 0 when EBIT is negative at month ' + (m + 1) +
        '. EBIT=' + pnl.ebit[m].toFixed(0) + ', Tax=' + pnl.tax[m].toFixed(0));
    }
  }

  // Also verify tax is positive when EBIT is positive
  var anyPositiveTax = false;
  for (var m2 = 0; m2 < 36; m2++) {
    if (pnl.ebit[m2] > 1000 && pnl.tax[m2] > 0) {
      anyPositiveTax = true;
      var expectedTax = pnl.ebit[m2] * (params.taxRate / 100);
      var delta = Math.abs(pnl.tax[m2] - expectedTax);
      assert.ok(delta < 1, 'Tax at month ' + (m2 + 1) + ' should be EBIT * 25%. Delta=' + delta.toFixed(0));
    }
  }
  // There should be at least some months with positive EBIT
  assert.ok(anyPositiveTax, 'Model should have at least one month with positive EBIT and tax');
});

// ────────────────────────────────────────────
// Test 6: Required Capital formula (3 cases)
// ────────────────────────────────────────────
test('Required Capital: 3 cases', function() {
  // Case 1: AUM < 3 billion => required = 20M
  var req1 = calculateRequiredCapital(2000000000);
  assert.strictEqual(req1, 20000000, 'AUM 2bn: required should be 20M, got ' + req1);

  // Case 2: AUM = 3 billion => still 20M (max(0, AUM-3bn) = 0)
  var req2 = calculateRequiredCapital(3000000000);
  assert.strictEqual(req2, 20000000, 'AUM 3bn: required should be 20M, got ' + req2);

  // Case 3: AUM = 10 billion => 20M + (10bn-3bn)*0.0002 = 20M + 1.4M = 21.4M
  var req3 = calculateRequiredCapital(10000000000);
  var expected3 = 20000000 + (10000000000 - 3000000000) * 0.0002;
  assert.ok(Math.abs(req3 - expected3) < 1, 'AUM 10bn: required should be ' + expected3 + ', got ' + req3);

  // Case 4: AUM = 500 billion => should cap at 80M
  var req4 = calculateRequiredCapital(500000000000);
  assert.strictEqual(req4, 80000000, 'AUM 500bn: required should cap at 80M, got ' + req4);

  // Case 5: AUM = 0 => still 20M minimum
  var req5 = calculateRequiredCapital(0);
  assert.strictEqual(req5, 20000000, 'AUM 0: required should be 20M, got ' + req5);
});

// ────────────────────────────────────────────
// Test 7: Balance sheet check ~ 0 for all 36 months
// ────────────────────────────────────────────
test('Balance sheet balances for all 36 months', function() {
  var params = defaultParams();
  var model = recalculate(params, 'base');
  var bs = model.balanceSheet;

  for (var m = 0; m < 36; m++) {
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

    // Check all numeric arrays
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
    checkArray('balanceSheet.balanceCheck', model.balanceSheet.balanceCheck);

    // Check scalar valuation outputs
    var v = model.valuation;
    assert.ok(isFinite(v.evBlended), sc + ': evBlended is not finite');
    assert.ok(isFinite(v.equityValue), sc + ': equityValue is not finite');
    assert.ok(isFinite(v.moic), sc + ': moic is not finite');
    assert.ok(isFinite(v.irr), sc + ': irr is not finite');
    assert.ok(isFinite(v.exitValue), sc + ': exitValue is not finite');
  });
});

// ────────────────────────────────────────────
// Test 9: Scenarios produce different results
// ────────────────────────────────────────────
test('Scenarios produce different AUM and valuation', function() {
  var params = defaultParams();
  var base = recalculate(params, 'base');
  var bull = recalculate(params, 'bull');
  var bear = recalculate(params, 'bear');

  // Bull should have higher AUM than base, bear should have lower
  var aumBase = base.totalAUM[35];
  var aumBull = bull.totalAUM[35];
  var aumBear = bear.totalAUM[35];

  assert.ok(aumBull > aumBase, 'Bull AUM (' + (aumBull / 1e9).toFixed(1) + 'B) should > Base (' + (aumBase / 1e9).toFixed(1) + 'B)');
  assert.ok(aumBear < aumBase, 'Bear AUM (' + (aumBear / 1e9).toFixed(1) + 'B) should < Base (' + (aumBase / 1e9).toFixed(1) + 'B)');

  // Bull MOIC should be higher than base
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
