# Zebra Invest Dashboard v2.0

36–60 month financial projection dashboard for a Russian asset management company. Bottom-up AUM model (clients x ticket), 6 fund segments, 9 cost drivers, formula-driven headcount, 6 valuation methods, full investor waterfall with dilution and liquidation preference.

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

Runs 13 automated tests covering equity value, investor waterfall, MOIC, IRR, tax logic, regulatory capital, balance sheet integrity, bottom-up AUM clients, headcount scaling, 9 cost drivers, and NaN/Infinity checks across all 3 scenarios.

## File structure

| File | Purpose |
|------|---------|
| `index.html` | HTML structure, params sidebar, 13 tabs |
| `styles.css` | Dark theme, responsive layout, print styles |
| `app.js` | Calculation engine + rendering + events + export (~1800 lines) |
| `tests/model.test.js` | 13 model integrity tests |

## Key formulas

| Metric | Formula |
|--------|---------|
| **AUM (open-end)** | NewClients × AvgTicket + TopUps + Returns - ChurnOutflows |
| **AUM (closed)** | Committed Capital × Drawdown schedule, J-curve NAV growth |
| **Revenue** | MgmtFee + PerfFee + SubscriptionFee + StructuringFee + Adjacent |
| **Headcount** | Base per department + scaling rules per AUM threshold |
| **Costs** | 9 drivers: team, marketing, IT, depository, audit, compliance, licensing, brokers, fund admin |
| **EBITDA** | Revenue - Total Costs |
| **Net Income** | EBIT - max(0, EBIT) × TaxRate |
| **Cash Runway** | Cash Balance / avg(last 3 months OpEx) |
| **EV (blended)** | 15% EV/AUM + 25% EV/Revenue + 25% EV/EBITDA + 35% DCF |
| **EV (reference)** | Precedent Transactions (EV/AUM) + Public Comps (EV/Revenue) |
| **Equity Value** | EV - Net Debt (= EV + Cash, since no debt) |
| **Effective Ownership** | InvestorShare × (1 - OptionPool) × (1 - FollowOnDilution) |
| **Exit Value** | max(LiqPref, EquityValue × EffectiveOwnership) - TxnCosts |
| **MOIC** | (Exit Value + Cum. Dividends) / Invested Capital |
| **IRR** | Newton-Raphson solver with tranche timing + dividend cash flows |
| **Required Capital** | min(80M, 20M + max(0, AUM - 3bn) × 0.02%) |
| **WACC** | Ke = Rf + beta × ERP + CRP (CAPM, no debt) |

## Dashboard tabs

1. **AUM** — Total AUM, segments stacked, pie chart, client count
2. **Выручка** — Monthly revenue, split by fee type
3. **Расходы** — 9 cost drivers stacked, fixed vs variable, headcount by department
4. **P&L** — EBITDA, margins, consolidated table with balance check, cluster P&L
5. **Денежный поток** — Cash balance with runway overlay, CFO/CFI/CFF
6. **Оценка** — 6 valuation methods (4 weighted + 2 reference), equity bridge
7. **Инвестор** — Metrics, waterfall table, balance sheet pie charts, insights
8. **Проверки** — Automated model integrity checks
9. **Чувствительность** — 4 two-way sensitivity tables (lazy-loaded)
10. **Сценарии** — Bear / Base / Bull comparison in one table
11. **Аудит** — Parameter change log with delta EV impact
12. **Допущения** — Source / Formula / Owner for each key assumption
13. **Методология** — All formulas, scenario multipliers, sources, disclaimer

## Key assumptions

- **Tax rate**: 25% (Russia, effective 01.01.2025, Federal Law N 176-FZ)
- **VAT**: excluded from P&L (asset management exempt per Tax Code art. 149)
- **Risk-free rate**: 15% default (CBR key rate proxy, editable)
- **Social contributions**: 30.2%
- **Scenarios**: Base / Bull / Bear with multipliers on inflows, returns, churn, fees, valuation multiples

## Known limitations

- Simplified working capital (receivable/payable days model)
- No debt modeling (WACC = cost of equity)
- Depreciation uses straight-line with 36-month amortization
- J-curve profiles are standardized, not fund-specific
- No currency risk or FX modeling
- Seasonal factors are illustrative
- Regulatory capital uses accounting equity as proxy

## Disclaimer

This is a simplified projection model, not investment advice. All calculations are based on assumptions that may differ materially from actual results. Use as a starting point for analysis.
