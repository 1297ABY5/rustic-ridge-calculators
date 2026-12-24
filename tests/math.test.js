/* Unit tests for core math in assets/common.js. Run: node tests/math.test.js */
"use strict";
const RR = require("../assets/common.js");
const C = RR.Calc;
let pass = 0, fail = 0;
function ok(name, cond, detail) { if (cond) { pass++; console.log("  PASS " + name); } else { fail++; console.log("  FAIL " + name + (detail !== undefined ? " -> " + JSON.stringify(detail) : "")); } }
function near(a, b, eps) { eps = eps || 1e-6; if (a === Infinity && b === Infinity) return true; return typeof a === "number" && Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)); }

console.log("SaaS runway, burn & unit economics");
{
  const o = C.saas({ cash: 500000, mrr: 20000, growth: 5, costs: 60000, grossMargin: 80, arpa: 100, churn: 3, cac: 900, horizon: 36 });
  ok("net burn = 60,000 - 20,000 = 40,000", near(o.netBurn, 40000), o.netBurn);
  ok("runway = 500,000 / 40,000 = 12.5 months", near(o.runway, 12.5), o.runway);
  ok("gross runway = 500,000 / 60,000", near(o.grossRunway, 500000 / 60000), o.grossRunway);
  ok("ARR = 240,000", near(o.arr, 240000));
  ok("gross profit = 16,000", near(o.grossProfit, 16000));
  ok("LTV = 100*0.8/0.03 = 2,666.67", near(o.ltv, 2666.666667, 1e-6), o.ltv);
  ok("LTV:CAC = 2.96296", near(o.ltvCac, 2666.666667 / 900), o.ltvCac);
  ok("CAC payback = 900/80 = 11.25", near(o.payback, 11.25), o.payback);
  // Independent projection: month m MRR = 20000*1.05^m ; cash_m = 500000 + sum_{k=1..m}(MRR_k - 60000)
  let cash = 500000, out = null;
  for (let m = 1; m <= 36; m++) { cash += 20000 * Math.pow(1.05, m) - 60000; if (out === null && cash <= 0) out = m; }
  ok("projected cash-out month matches independent loop", o.cashOutMonth === out, [o.cashOutMonth, out]);
  ok("ending cash matches independent loop", near(o.endingCash, cash, 1e-9), [o.endingCash, cash]);
  ok("growth extends runway beyond 12.5", out > 12.5, out);
  let be = null; for (let m = 1; m <= 36; m++) if (be === null && 20000 * Math.pow(1.05, m) >= 60000) be = m;
  ok("breakeven month matches", o.breakevenMonth === be, [o.breakevenMonth, be]);
  ok("burn multiple = (40000*12)/(1000*12) = 40", near(o.burnMultiple, 40), o.burnMultiple);

  const p = C.saas({ cash: 100000, mrr: 50000, costs: 40000, growth: 0, grossMargin: 70, arpa: 0, churn: 0, cac: 0 });
  ok("profitable => runway infinite", p.profitable && p.runway === Infinity);
  const z = C.saas({ cash: 100000, mrr: 10000, costs: 30000, growth: 0, horizon: 36 });
  ok("zero growth => cash out at ceil(100000/20000)=5", z.cashOutMonth === 5, z.cashOutMonth);
  const d = C.saas({ cash: 100000, mrr: 10000, costs: 30000, growth: -10, horizon: 36 });
  ok("negative growth => cash out no later than zero-growth case", d.cashOutMonth <= 5, d.cashOutMonth);
  const g = C.saas({ cash: 100000, mrr: 1000, costs: 2000, growth: 30, horizon: 36 });
  ok("high growth => survives horizon (projectedRunway null)", g.projectedRunway === null && g.cashOutMonth === null, [g.projectedRunway, g.cashOutMonth]);
  const ic = C.saas({ cash: 1, mrr: 0, costs: 1, arpa: 50, grossMargin: 80, churn: 0, cac: 100 });
  ok("0% churn with ARPA => LTV infinite", ic.ltv === Infinity);
  const neg = C.saas({ cash: -5, mrr: -1, costs: 100 });
  ok("negative inputs clamped to 0", neg.cash === 0 && neg.mrr === 0);
}

console.log("Short-term rental cash-on-cash ROI & yield");
{
  const o = C.str({ price: 300000, closingPct: 0, closingFixed: 0, furnishing: 15000, downPct: 25, rate: 6, termYears: 25, adr: 150, occ: 65, otherMonthly: 0, platformPct: 3, mgmtPct: 20, opexMonthly: 900, fixedAnnual: 4000 });
  const gross = 150 * 365 * 0.65;
  ok("nights = 237.25", near(o.nights, 237.25), o.nights);
  ok("gross rent = 35,587.50", near(o.grossRent, gross), o.grossRent);
  const fees = gross * 0.03 + gross * 0.20, opx = 900 * 12 + 4000;
  const noi = gross - fees - opx;
  ok("NOI", near(o.noi, noi), [o.noi, noi]);
  const r = 0.06 / 12, n = 300, loan = 225000;
  const pmt = loan * r / (1 - Math.pow(1 + r, -n));
  ok("monthly mortgage payment (amortising)", near(o.monthlyPayment, pmt), [o.monthlyPayment, pmt]);
  ok("known payment check: 225,000 @6% 25y ≈ 1,449.60", near(pmt, 1449.60, 1e-4), pmt);
  const cf = noi - pmt * 12;
  ok("cash flow", near(o.cashFlow, cf), [o.cashFlow, cf]);
  ok("cash invested = 75,000 + 15,000 = 90,000", near(o.cashInvested, 90000), o.cashInvested);
  ok("cash-on-cash %", near(o.cashOnCash, cf / 90000 * 100), o.cashOnCash);
  ok("net yield = NOI / 315,000", near(o.netYield, noi / 315000 * 100), o.netYield);
  ok("gross yield = gross / 315,000", near(o.grossYield, gross / 315000 * 100), o.grossYield);
  ok("cap rate = NOI / 300,000", near(o.capRateOnPrice, noi / 300000 * 100));
  ok("DSCR = NOI / debt", near(o.dscr, noi / (pmt * 12)));
  const be = (opx + pmt * 12) / (150 * 365 * 0.77) * 100;
  ok("break-even occupancy", near(o.breakEvenOccupancy, be), [o.breakEvenOccupancy, be]);

  const cash = C.str({ price: 200000, furnishing: 0, downPct: 100, rate: 5, termYears: 30, adr: 100, occ: 50 });
  ok("all-cash: no loan, no payment, DSCR null", cash.loan === 0 && cash.monthlyPayment === 0 && cash.dscr === null);
  ok("all-cash: cash-on-cash = NOI / price", near(cash.cashOnCash, cash.noi / 200000 * 100));
  const z = C.str({ price: 100000, downPct: 20, rate: 0, termYears: 10, adr: 0, occ: 0 });
  ok("0% interest => principal / months", near(z.monthlyPayment, 80000 / 120), z.monthlyPayment);
  const io = C.str({ price: 100000, downPct: 0, rate: 6, termYears: 0 });
  ok("loan with 0-year term => interest-only", near(io.monthlyPayment, 100000 * 0.06 / 12), io.monthlyPayment);
  const cl = C.str({ price: 100000, closingPct: 4, closingFixed: 1000, furnishing: 5000, downPct: 50 });
  ok("closing costs = 4% + 1,000; cash invested = 50,000 + 5,000 + 5,000", near(cl.closingCosts, 5000) && near(cl.cashInvested, 60000), [cl.closingCosts, cl.cashInvested]);
  const oc = C.str({ price: 1, adr: 1, occ: 150 });
  ok("occupancy capped at 100%", near(oc.nights, 365));
}

console.log("Construction BOQ markup & contingency");
{
  const rows = [
    { qty: 1, mat: 800, lab: 1200, sub: 0, plant: 300 },
    { qty: 120, mat: 38, lab: 22, sub: 0, plant: 0 },
    { qty: 180, mat: 55, lab: 18, sub: 0, plant: 0 },
    { qty: 1, mat: 0, lab: 0, sub: 9500, plant: 0 },
    { qty: 420, mat: 6, lab: 7, sub: 0, plant: 0 }
  ];
  const direct = 2300 + 7200 + 13140 + 9500 + 5460; // 37,600
  const o = C.boq({ rows, contingency: 5, overhead: 10, profit: 15, profitMode: "markup", tax: 0, discount: 0 });
  ok("direct cost = 37,600", near(o.direct, direct), o.direct);
  ok("contingency 5% = 1,880", near(o.contingency, 1880));
  ok("overhead 10% of 39,480 = 3,948", near(o.overhead, 3948));
  ok("total cost = 43,428", near(o.totalCost, 43428), o.totalCost);
  ok("markup 15% => price 49,942.20", near(o.priceExTax, 49942.2), o.priceExTax);
  ok("profit = 6,514.20", near(o.profitAmount, 6514.2), o.profitAmount);
  ok("achieved margin = 15/115 = 13.0435%", near(o.achievedMargin, 15 / 115 * 100), o.achievedMargin);
  ok("category totals sum to direct", near(o.categories.materials + o.categories.labour + o.categories.subcontract + o.categories.plant, direct));
  ok("selling amounts sum to price", near(o.priced.reduce((s, p) => s + p.sellAmount, 0), o.priceExTax));

  const m = C.boq({ rows, contingency: 5, overhead: 10, profit: 20, profitMode: "margin", tax: 5, discount: 0 });
  ok("margin 20% => price = 43,428 / 0.8 = 54,285", near(m.priceExTax, 54285), m.priceExTax);
  ok("achieved margin = 20%", near(m.achievedMargin, 20));
  ok("markup on cost = 25%", near(m.markupOnCost, 25), m.markupOnCost);
  ok("tax 5% = 2,714.25; total 56,999.25", near(m.tax, 2714.25) && near(m.totalPrice, 56999.25), [m.tax, m.totalPrice]);
  const dsc = C.boq({ rows, contingency: 5, overhead: 10, profit: 15, profitMode: "markup", discount: 10 });
  ok("10% discount => 44,947.98", near(dsc.priceExTax, 44947.98), dsc.priceExTax);
  const bad = C.boq({ rows, profit: 100, profitMode: "margin" });
  ok("100% margin => infinite price handled (no NaN)", bad.priceExTax === Infinity && bad.totalPrice === Infinity, [bad.priceExTax, bad.totalPrice]);
  const empty = C.boq({ rows: [], profit: 10 });
  ok("empty BOQ => zeros, no NaN", empty.direct === 0 && empty.totalPrice === 0 && empty.achievedMargin === null);
  const str = C.boq({ rows: [{ qty: "2", mat: "10.5", lab: "", sub: "x", plant: null }], profit: 0 });
  ok("string/blank/invalid cells parsed safely", near(str.direct, 21), str.direct);
}

console.log("Agency retainer & margin pricing");
{
  const o = C.agency({ hours: 40, costRate: 45, buffer: 10, overheadMonthly: 400, toolsMonthly: 150, mode: "margin", targetMargin: 50, quoted: "", discount: 0, tax: 0, term: 12 });
  ok("delivery = 1,800", near(o.delivery, 1800));
  ok("buffer = 180", near(o.bufferCost, 180));
  ok("total cost = 2,530", near(o.totalCost, 2530), o.totalCost);
  ok("recommended fee at 50% margin = 5,060", near(o.recommended, 5060), o.recommended);
  ok("price = recommended when no quote", near(o.price, 5060));
  ok("margin = 50%", near(o.margin, 50), o.margin);
  ok("effective rate = 126.50", near(o.effectiveRate, 126.5), o.effectiveRate);
  ok("contract value = 60,720", near(o.contractValue, 60720));

  const q = C.agency({ hours: 40, costRate: 45, buffer: 10, overheadMonthly: 400, toolsMonthly: 150, mode: "margin", targetMargin: 50, quoted: 4000, discount: 10, tax: 5, term: 6 });
  ok("quoted 4,000 less 10% = 3,600", near(q.price, 3600), q.price);
  ok("margin = (3600-2530)/3600 = 29.72%", near(q.margin, (3600 - 2530) / 3600 * 100), q.margin);
  ok("price incl. tax 5% = 3,780", near(q.priceIncTax, 3780));
  ok("contract 6 months = 21,600", near(q.contractValue, 21600));
  const mk = C.agency({ hours: 10, costRate: 100, buffer: 0, overheadMonthly: 0, toolsMonthly: 0, mode: "markup", targetMargin: 100 });
  ok("100% markup => fee 2,000, margin 50%", near(mk.recommended, 2000) && near(mk.margin, 50), [mk.recommended, mk.margin]);
  const loss = C.agency({ hours: 40, costRate: 45, quoted: 1500 }); // cost = 1,800
  ok("quoted below cost => negative margin", loss.margin < 0, loss.margin);
  const zh = C.agency({ hours: 0, costRate: 45, overheadMonthly: 100, targetMargin: 50 });
  ok("zero hours => effective rate null", zh.effectiveRate === null);
  const inf = C.agency({ hours: 1, costRate: 1, targetMargin: 100, mode: "margin" });
  ok("100% target margin => infinite fee handled", inf.recommended === Infinity);
}

console.log("Helpers: URL state & CSV");
{
  const q = RR.buildQuery({ a: 1, b: "x y", c: "p|q~r" }, { a: 1 });
  ok("buildQuery skips defaults and encodes", q === "?b=x%20y&c=p%7Cq~r" || q === "?b=x%20y&c=p%7Cq%7Er", q);
  const csv = RR.toCsv([["a,b", 'say "hi"'], [1, 2]]);
  ok("CSV quoting", csv === '"a,b","say ""hi"""\r\n1,2\r\n', csv);
  ok("currency formatting USD", RR.money(1234.5, "USD") === "$1,235", RR.money(1234.5, "USD"));
  ok("currency formatting JPY has no decimals", !/\.\d/.test(RR.money(1234.5, "JPY")), RR.money(1234.5, "JPY"));
}

console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);
