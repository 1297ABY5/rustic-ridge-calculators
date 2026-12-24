# Rustic Ridge Free Calculators

Free, global, browser-based business calculators from [Rustic Ridge](https://rusticridge.gumroad.com). 100% static, zero dependencies, no tracking, no sign-up.

Planned home: https://1297aby5.github.io/rustic-ridge-calculators/

## Pages

| Page | Path | Matching paid toolkit (primary CTA) |
| --- | --- | --- |
| Hub | `/` | [Rustic Ridge store](https://rusticridge.gumroad.com) |
| SaaS Runway, Burn & Unit Economics Calculator | `/saas-runway/` | [SaaS & Startup Financial Model, Runway & Investor Pitch Kit](https://rusticridge.gumroad.com/l/saas-financial-model-kit/LAUNCH25?utm_source=calculators&utm_medium=web&utm_campaign=saas-runway) |
| Short-Term Rental Cash-on-Cash ROI & Yield Calculator | `/str-roi/` | [Short-Term Rental & Property Yield ROI Toolkit](https://rusticridge.gumroad.com/l/real-estate-str-roi-toolkit/LAUNCH25?utm_source=calculators&utm_medium=web&utm_campaign=str-roi) |
| Construction & Project BOQ Markup & Contingency Calculator | `/construction-boq/` | [Construction & Interiors BOQ, Costing & Project Control Toolkit](https://rusticridge.gumroad.com/l/construction-boq-toolkit/LAUNCH25?utm_source=calculators&utm_medium=web&utm_campaign=construction-boq) |
| Agency Retainer & Margin Pricing Calculator | `/agency-retainer/` | [AI Automation & Consultancy Client Operating System](https://rusticridge.gumroad.com/l/ai-agency-os/LAUNCH25?utm_source=calculators&utm_medium=web&utm_campaign=agency-retainer) (secondary: [B2B Consultant & Agency Client-Closing Pack](https://rusticridge.gumroad.com/l/b2b-client-closing-pack/LAUNCH25?utm_source=calculators&utm_medium=web&utm_campaign=agency-retainer)) |

Gumroad links apply code `LAUNCH25` (25% off). Each calculator also links to the matching product on [Payhip](https://payhip.com/rusticridge) and to the [Ko-fi shop](https://ko-fi.com/rusticridge/shop).

## Features

- Multi-currency display: USD (default), EUR, GBP, CAD, AUD, CHF, SGD, JPY. No currency conversion; tax/VAT defaults to 0%.
- Real-time results, inline SVG charts, line-by-line breakdown, and rule-of-thumb interpretations.
- Shareable links (inputs encoded in the query string), Copy summary, and CSV export on the BOQ calculator.
- SEO: titles, descriptions, canonical URLs, Open Graph/Twitter cards, JSON-LD `WebApplication` (+ `FAQPage`, `BreadcrumbList`), `sitemap.xml`, `robots.txt`, `404.html`.
- Branding matches the Rustic Ridge site (`1297ABY5/rustic-ridge`): paper `#f4efe6`, ridge green `#1e4a38`, copper `#b86a32`; Fraunces/Source Sans 3 with system fallbacks (no external font requests).

## Structure

```
index.html              hub
saas-runway/            str-roi/        construction-boq/       agency-retainer/
assets/styles.css       shared styles
assets/common.js        formatters, pure math (RR.Calc), SVG charts, URL state, clipboard/CSV
assets/calculators.js   page UI and rendering
assets/og-image.png     1200x630 social image
assets/favicon.svg
sitemap.xml  robots.txt  404.html  .nojekyll
tests/math.test.js      unit tests for the core formulas (run: node tests/math.test.js)
```

## Local preview

```bash
python3 -m http.server 8080
# open http://localhost:8080/
```

## Formulas

- **SaaS**: net burn = monthly costs − MRR; runway = cash ÷ net burn; projection compounds monthly MRR growth with flat costs; LTV = ARPA × gross margin ÷ monthly churn; LTV:CAC = LTV ÷ CAC; CAC payback = CAC ÷ (ARPA × gross margin).
- **STR**: revenue = ADR × 365 × occupancy; NOI = gross income − fees − operating − fixed costs; cash flow = NOI − annual mortgage payments (amortising formula); cash invested = down payment + closing costs + furnishing; cash-on-cash = cash flow ÷ cash invested; net yield = NOI ÷ total project cost.
- **BOQ**: direct = Σ qty × (materials + labour + subcontract + plant); total cost = direct × (1 + contingency) × (1 + overhead); price = cost × (1 + markup) or cost ÷ (1 − margin); then discount and tax.
- **Agency**: cost = hours × cost rate × (1 + buffer) + overhead + tools; recommended fee = cost ÷ (1 − target margin) or cost × (1 + markup); margin = (fee − cost) ÷ fee.

## Deploying to GitHub Pages

Push the contents of this folder to the repository root on `main`, then enable Pages (Settings → Pages → Deploy from branch → `main` / root). `.nojekyll` is included so folders are served as-is.

Results are estimates for planning only, not financial, tax or investment advice.
