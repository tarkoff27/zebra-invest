# Zebra Invest Dashboard

36-month financial projection dashboard for a Russian asset management company. Models 6 fund segments (open-end, closed-end, J-curve PE/RE), calculates revenue, P&L, cash flow, balance sheet, and company valuation with investor returns.

## How to run

Open `index.html` in a browser, or serve locally:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## How to test

```bash
npm test
```

Runs 10 automated tests covering equity value, investor proceeds, MOIC, IRR, tax logic, required capital, balance sheet integrity, and NaN/Infinity checks across all 3 scenarios.

## File structure

| File | Purpose |
|------|---------|
| `index.html` | HTML structure, params sidebar, all tabs |
| `styles.css` | Dark theme, responsive layout |
| `app.js` | Calculation engine (pure functions) + rendering + events |
| `tests/model.test.js` | 10 model integrity tests |

## Key formulas

| Metric | Formula |
|--------|---------|
| **Revenue** | MgmtFee + PerfFee + SubscriptionFee + StructuringFee + Adjacent |
| **EBITDA** | Revenue - Total Costs |
| **Net Income** | EBIT - max(0, EBIT) * TaxRate |
| **EV (blended)** | 15% EV/AUM + 25% EV/Revenue + 25% EV/EBITDA + 35% DCF |
| **Equity Value** | EV - Net Debt (= EV + Cash, since no debt) |
| **MOIC** | (Equity Value * Investor Share) / Invested Capital |
| **IRR** | Newton-Raphson solver with actual tranche timing |
| **Required Capital** | min(80M, 20M + max(0, AUM - 3bn) * 0.02%) |
| **WACC** | Ke = Rf + beta * ERP + CRP (CAPM, no debt) |

## Key assumptions

- **Tax rate**: 25% (Russia, effective 01.01.2025, Federal Law N 176-FZ)
- **VAT**: excluded from P&L (asset management exempt per Tax Code art. 149)
- **Risk-free rate**: 15% default (CBR key rate proxy, editable)
- **Social contributions**: 30.2%
- **Scenarios**: Base / Bull / Bear with multipliers on inflows, returns, redemptions, fees

## Known limitations

- Simplified working capital (receivable/payable days model)
- No debt modeling (WACC = cost of equity)
- Depreciation uses straight-line with 36-month amortization
- J-curve profiles are standardized, not fund-specific
- No currency risk or FX modeling
- Seasonal factors are illustrative

## Disclaimer

This is a simplified projection model, not investment advice. All calculations are based on assumptions that may differ materially from actual results. Use as a starting point for analysis.
