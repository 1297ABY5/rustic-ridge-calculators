/* Rustic Ridge free calculators — per-page UI, shareable state, charts, copy/export. */
(function () {
  "use strict";
  var RR = window.RR, Calc = RR.Calc;
  var COLORS = { ridge: "#1e4a38", copper: "#b86a32", sand: "#d9c3a3", ink: "#1b1814", muted: "#8a8175", bad: "#9b2c1f", good: "#1f6b45", light: "#a9c3b4" };
  var app = document.querySelector("[data-calc]");
  if (!app) return;
  var kind = app.getAttribute("data-calc");
  var form = app.querySelector("form");
  var $ = function (sel, el) { return (el || app).querySelector(sel); };
  var $$ = function (sel, el) { return Array.prototype.slice.call((el || app).querySelectorAll(sel)); };
  var cur = "USD";
  var M = function (n, o) { return RR.money(n, cur, o); };
  var lastResult = null, lastInputs = null;

  /* ---------- Generic field helpers ---------- */
  function fields() { return $$("[data-key]", form).filter(function (el) { return el.tagName !== "TBODY"; }); }
  function getState() {
    var s = {};
    fields().forEach(function (el) { s[el.getAttribute("data-key")] = el.value; });
    var curSel = $("#currency"); if (curSel) s.cur = curSel.value;
    if (kind === "boq") s.rows = readRows().map(function (r) { return [r.desc, r.unit, r.qty, r.mat, r.lab, r.sub, r.plant].join("~"); }).join("|");
    return s;
  }
  var defaults = null;
  function applyState(p) {
    fields().forEach(function (el) {
      var k = el.getAttribute("data-key");
      if (p[k] !== undefined) {
        if (el.tagName === "SELECT") { if ($$("option", el).some(function (o) { return o.value === p[k]; })) el.value = p[k]; }
        else if (p[k] === "" || isFinite(parseFloat(p[k]))) el.value = p[k];
      }
    });
    var curSel = $("#currency");
    if (curSel && p.cur && RR.CURRENCIES[p.cur]) curSel.value = p.cur;
    if (kind === "boq" && p.rows) {
      var rows = p.rows.split("|").filter(Boolean).map(function (s) { var a = s.split("~"); return { desc: a[0] || "", unit: a[1] || "", qty: a[2] || "", mat: a[3] || "", lab: a[4] || "", sub: a[5] || "", plant: a[6] || "" }; });
      if (rows.length) { clearRows(); rows.slice(0, 200).forEach(addRow); }
    }
  }
  function readInputs() {
    var i = {};
    fields().forEach(function (el) { i[el.getAttribute("data-key")] = el.value; });
    if (kind === "boq") i.rows = readRows();
    return i;
  }
  function validate() {
    var bad = false;
    $$(".field", form).forEach(function (f) {
      var inp = f.querySelector("input[type=number]");
      if (!inp) return;
      var v = inp.value;
      var invalid = v !== "" && (!isFinite(parseFloat(v)) || (inp.min !== "" && parseFloat(v) < parseFloat(inp.min)) || (inp.max !== "" && parseFloat(v) > parseFloat(inp.max)));
      f.classList.toggle("has-error", invalid); inp.classList.toggle("invalid", invalid);
      if (invalid) bad = true;
    });
    return !bad;
  }
  function syncUrl() {
    if (!window.history || !history.replaceState) return;
    var q = RR.buildQuery(getState(), defaults);
    try { history.replaceState(null, "", location.pathname + q + location.hash); } catch (e) { /* file:// or sandboxed */ }
  }
  function shareUrl() {
    var base = location.origin && location.origin !== "null" ? location.origin + location.pathname : location.href.split("?")[0];
    var canon = document.querySelector('link[rel="canonical"]');
    if (location.protocol === "file:" && canon) base = canon.href;
    return base + RR.buildQuery(getState(), null);
  }
  function toast(msg) { var t = $("#toast"); if (t) { t.textContent = msg; clearTimeout(toast._t); toast._t = setTimeout(function () { t.textContent = ""; }, 3500); } }

  function setText(id, text) { var el = document.getElementById(id); if (el) el.textContent = text; }
  function setBadge(id, text, tone) { var el = document.getElementById(id); if (!el) return; el.textContent = text || ""; el.className = "badge" + (tone ? " " + tone : ""); el.hidden = !text; }
  function setInsights(list) {
    var ul = $("#insights"); if (!ul) return;
    ul.innerHTML = list.map(function (x) { return '<li class="' + (x.tone || "") + '">' + RR.esc(x.text) + "</li>"; }).join("");
  }
  function rowsHtml(rows) {
    return rows.map(function (r) { return '<tr' + (r.total ? ' class="total"' : "") + '><td>' + RR.esc(r[0]) + '</td><td class="num">' + RR.esc(r[1]) + "</td></tr>"; }).join("");
  }

  /* ---------- BOQ rows ---------- */
  var BOQ_SAMPLE = [
    { desc: "Site preparation & protection", unit: "lot", qty: 1, mat: 800, lab: 1200, sub: 0, plant: 300 },
    { desc: "Partition walls", unit: "m²", qty: 120, mat: 38, lab: 22, sub: 0, plant: 0 },
    { desc: "Floor finishes", unit: "m²", qty: 180, mat: 55, lab: 18, sub: 0, plant: 0 },
    { desc: "Electrical works", unit: "lot", qty: 1, mat: 0, lab: 0, sub: 9500, plant: 0 },
    { desc: "Painting & decoration", unit: "m²", qty: 420, mat: 6, lab: 7, sub: 0, plant: 0 }
  ];
  function tbody() { return $("#boq-rows"); }
  function clearRows() { if (tbody()) tbody().innerHTML = ""; }
  function addRow(r) {
    r = r || { desc: "", unit: "", qty: 1, mat: 0, lab: 0, sub: 0, plant: 0 };
    var tr = document.createElement("tr");
    var cell = function (k, type, val, label) { return '<td' + (type === "number" ? ' class="num"' : "") + '><input type="' + type + '" data-col="' + k + '" value="' + RR.esc(val === undefined || val === null ? "" : val) + '" aria-label="' + label + '"' + (type === "number" ? ' min="0" step="any" inputmode="decimal"' : ' maxlength="80"') + "></td>"; };
    tr.innerHTML = cell("desc", "text", r.desc, "Item description") + cell("unit", "text", r.unit, "Unit") + cell("qty", "number", r.qty, "Quantity") +
      cell("mat", "number", r.mat, "Materials cost per unit") + cell("lab", "number", r.lab, "Labour cost per unit") + cell("sub", "number", r.sub, "Subcontract cost per unit") +
      cell("plant", "number", r.plant, "Plant and equipment cost per unit") + '<td class="amt" data-amt>—</td><td><button type="button" class="rm" aria-label="Remove row" title="Remove row">×</button></td>';
    tbody().appendChild(tr);
  }
  function readRows() {
    if (!tbody()) return [];
    return $$("tr", tbody()).map(function (tr) {
      var g = function (c) { var el = tr.querySelector('[data-col="' + c + '"]'); return el ? el.value : ""; };
      return { desc: g("desc"), unit: g("unit"), qty: g("qty"), mat: g("mat"), lab: g("lab"), sub: g("sub"), plant: g("plant") };
    });
  }

  /* ---------- Renderers ---------- */
  var render = {};

  render.saas = function (i) {
    var o = Calc.saas(i); lastResult = o;
    var runwayText = o.profitable ? "Cash-flow positive" : RR.months(o.runway);
    setText("k-runway", runwayText);
    setText("k-runway-sub", o.profitable ? "Revenue covers monthly costs" : "At current net burn, with no growth");
    var tone = o.profitable ? "good" : o.runway >= 18 ? "good" : o.runway >= 12 ? "warn" : "bad";
    setBadge("k-runway-badge", o.profitable ? "Profitable" : o.runway >= 18 ? "Healthy (18+ mo)" : o.runway >= 12 ? "Plan ahead (12–18 mo)" : o.runway >= 6 ? "Tight (6–12 mo)" : "Critical (<6 mo)", tone);
    setText("k-burn", o.profitable ? M(-o.netBurn) + " / mo net profit" : M(o.netBurn) + " / mo");
    setText("k-burn-sub", "Gross burn " + M(o.grossBurn) + " / mo");
    setText("k-ltvcac", o.ltvCac === null ? "—" : o.ltvCac === Infinity ? "∞" : RR.mult(o.ltvCac));
    setBadge("k-ltvcac-badge", o.ltvCac === null ? "" : o.ltvCac >= 3 ? "≥ 3× target" : "Below 3× guide", o.ltvCac === null ? "" : o.ltvCac >= 3 ? "good" : "warn");
    setText("k-payback", o.payback === null ? "—" : RR.months(o.payback));
    setBadge("k-payback-badge", o.payback === null ? "" : o.payback <= 12 ? "≤ 12 mo" : "Over 12 mo", o.payback === null ? "" : o.payback <= 12 ? "good" : "warn");

    var pr = o.projectedRunway;
    var projText = o.profitable ? "Cash-flow positive today" : pr === null ? "Beyond " + o.horizon + " months (growth offsets burn)" : RR.months(pr);
    $("#chart-bars").innerHTML = RR.barChart([
      { label: "Monthly revenue (MRR)", segments: [{ value: o.mrr, color: COLORS.ridge, name: "MRR" }], valueText: M(o.mrr) },
      { label: "Monthly costs (gross burn)", segments: [{ value: o.cogs, color: COLORS.sand, name: "Cost of revenue" }, { value: o.costs - o.cogs, color: COLORS.copper, name: "Other operating costs" }], valueText: M(o.costs) },
      { label: "Gross profit", segments: [{ value: o.grossProfit, color: COLORS.light, name: "Gross profit" }], valueText: M(o.grossProfit) }
    ], { label: "Monthly revenue, costs and gross profit" });
    $("#chart-line").innerHTML = RR.lineChart([{ name: "Cash balance", color: COLORS.ridge, points: o.series.map(function (p) { return p.cash; }) }],
      { label: "Projected cash balance by month", fmtY: function (v) { return M(v, { compact: true, digits: 0 }); }, fmtX: function (m) { return "M" + m; }, marker: o.cashOutMonth, markerLabel: o.cashOutMonth ? "Cash out" : "" });
    $("#breakdown").innerHTML = rowsHtml([
      ["Cash balance", M(o.cash)], ["MRR / ARR", M(o.mrr) + " / " + M(o.arr)],
      ["Cost of revenue (" + RR.pct(100 - o.grossMargin) + " of MRR)", M(o.cogs)], ["Gross profit", M(o.grossProfit)],
      ["Net burn (costs − revenue)", o.profitable ? "−" + M(-o.netBurn) + " (net profit)" : M(o.netBurn)],
      ["Runway at zero growth (cash ÷ net burn)", o.profitable ? "Infinite" : RR.months(o.runway)],
      ["Gross runway (cash ÷ gross burn)", o.grossRunway === Infinity ? "—" : RR.months(o.grossRunway)],
      ["Projected runway with " + RR.pct(RR.num(i.growth)) + " monthly growth", projText],
      ["Month revenue reaches costs", o.breakevenMonth === null ? "Not within " + o.horizon + " months" : o.breakevenMonth === 0 ? "Already" : "Month " + o.breakevenMonth],
      ["Cash at month " + o.horizon, M(o.endingCash)],
      ["LTV (ARPA × gross margin ÷ churn)", o.ltv === null ? "—" : o.ltv === Infinity ? "∞ (0% churn)" : M(o.ltv)],
      ["LTV : CAC", o.ltvCac === null ? "—" : RR.mult(o.ltvCac)],
      ["CAC payback", o.payback === null ? "—" : RR.months(o.payback)],
      ["Burn multiple (net burn ÷ net new ARR, annualised)", o.burnMultiple === null ? "—" : RR.mult(o.burnMultiple)],
      { 0: "Net burn per month", 1: o.profitable ? "Profitable" : M(o.netBurn), total: true }
    ]);
    var ins = [];
    if (o.profitable) ins.push({ tone: "good", text: "Revenue covers monthly costs, so there is no net burn and runway is not limited by cash at this run-rate." });
    else if (o.runway < 6) ins.push({ tone: "bad", text: "Under 6 months of runway at the current burn. Many founders start cutting costs or fundraising well before this point, since raising typically takes several months." });
    else if (o.runway < 12) ins.push({ tone: "warn", text: "Between 6 and 12 months of runway. Commonly treated as the window to plan cost reductions or a funding round." });
    else if (o.runway < 18) ins.push({ tone: "warn", text: "12–18 months of runway is workable, but leaves less buffer if growth or fundraising takes longer than planned." });
    else ins.push({ tone: "good", text: "18+ months of runway is widely seen as a comfortable buffer for planning." });
    if (!o.profitable && pr === null) ins.push({ tone: "good", text: "With " + RR.pct(RR.num(i.growth)) + " monthly growth and flat costs, cash does not run out within " + o.horizon + " months." });
    else if (!o.profitable && pr !== null && isFinite(o.runway) && pr > o.runway + 0.5) ins.push({ tone: "good", text: "Growth extends projected runway from " + RR.months(o.runway) + " to about " + RR.months(pr) + "." });
    else if (!o.profitable && pr !== null && RR.num(i.growth) < 0) ins.push({ tone: "bad", text: "Negative growth shortens projected runway to about " + RR.months(pr) + "." });
    if (o.ltvCac !== null) ins.push(o.ltvCac >= 3 ? { tone: "good", text: "LTV:CAC of " + RR.mult(o.ltvCac) + " meets the common 3× rule of thumb." } : { tone: "warn", text: "LTV:CAC of " + RR.mult(o.ltvCac) + " is below the common 3× rule of thumb: acquisition may be expensive relative to customer value." });
    if (o.payback !== null && o.payback > 12) ins.push({ tone: "warn", text: "CAC payback of " + RR.months(o.payback) + " ties up cash for over a year per customer." });
    setInsights(ins);
    return [
      "SaaS Runway, Burn & Unit Economics — Rustic Ridge",
      "Currency: " + cur,
      "Cash balance: " + M(o.cash), "MRR: " + M(o.mrr) + " (ARR " + M(o.arr) + ")", "Monthly costs: " + M(o.costs),
      "Net burn: " + (o.profitable ? "none (profitable)" : M(o.netBurn) + "/mo"),
      "Runway (zero growth): " + (o.profitable ? "cash-flow positive" : RR.months(o.runway)),
      "Projected runway with growth: " + projText,
      "LTV: " + (o.ltv === null ? "—" : o.ltv === Infinity ? "∞" : M(o.ltv)), "LTV:CAC: " + (o.ltvCac === null ? "—" : RR.mult(o.ltvCac)),
      "CAC payback: " + (o.payback === null ? "—" : RR.months(o.payback)),
      "Link: " + shareUrl()
    ].join("\n");
  };

  render.str = function (i) {
    var o = Calc.str(i); lastResult = o;
    setText("k-coc", RR.pct(o.cashOnCash));
    setText("k-coc-sub", "Annual pre-tax cash flow ÷ cash invested");
    var c = o.cashOnCash;
    setBadge("k-coc-badge", c === null ? "" : c < 0 ? "Negative cash flow" : c < 5 ? "Low" : c < 10 ? "Moderate" : "Strong", c === null ? "" : c < 0 ? "bad" : c < 5 ? "warn" : "good");
    setText("k-cf", M(o.cashFlow) + " / yr");
    setText("k-cf-sub", M(o.monthlyCashFlow) + " per month");
    setText("k-net", RR.pct(o.netYield));
    setText("k-net-sub", "NOI ÷ total project cost");
    setText("k-gross", RR.pct(o.grossYield));
    setText("k-gross-sub", "Gross income ÷ total project cost");
    $("#chart-bars").innerHTML = RR.barChart([
      { label: "Gross annual income", segments: [{ value: o.grossRent, color: COLORS.ridge, name: "Rental revenue" }, { value: o.otherIncome, color: COLORS.light, name: "Other income" }], valueText: M(o.grossIncome) },
      { label: "Operating expenses & fees", segments: [{ value: o.platformFees, color: COLORS.copper, name: "Platform fees" }, { value: o.mgmtFees, color: "#cf9a68", name: "Management fees" }, { value: o.opex, color: COLORS.sand, name: "Monthly operating costs" }, { value: o.fixedAnnual, color: COLORS.muted, name: "Fixed annual costs" }], valueText: M(o.operatingExpenses) },
      { label: "Net operating income (NOI)", segments: [{ value: o.noi, color: COLORS.good, name: "NOI" }], valueText: M(o.noi) },
      { label: "Annual debt service", segments: [{ value: o.debtService, color: COLORS.bad, name: "Mortgage payments" }], valueText: M(o.debtService) },
      { label: "Pre-tax cash flow", segments: [{ value: o.cashFlow, color: o.cashFlow >= 0 ? COLORS.ridge : COLORS.bad, name: "Cash flow" }], valueText: M(o.cashFlow) }
    ], { label: "Annual income, costs, debt service and cash flow" });
    $("#breakdown").innerHTML = rowsHtml([
      ["Purchase price", M(o.price)], ["Closing / acquisition costs", M(o.closingCosts)], ["Furnishing & setup", M(o.furnishing)],
      ["Total project cost", M(o.totalProjectCost)], ["Down payment", M(o.downPayment)], ["Loan amount", M(o.loan)],
      ["Total cash invested", M(o.cashInvested)],
      ["Booked nights per year", RR.plain(o.nights, 0)], ["Rental revenue (ADR × nights)", M(o.grossRent)], ["Other income", M(o.otherIncome)],
      ["Platform / channel fees", "−" + M(o.platformFees)], ["Management fees", "−" + M(o.mgmtFees)],
      ["Operating costs (monthly × 12)", "−" + M(o.opex)], ["Fixed annual costs", "−" + M(o.fixedAnnual)],
      ["Net operating income (NOI)", M(o.noi)],
      ["Mortgage payment", M(o.monthlyPayment) + " / mo (" + M(o.debtService) + " / yr)"],
      ["Gross yield", RR.pct(o.grossYield)], ["Net yield (on total project cost)", RR.pct(o.netYield)], ["Cap rate (NOI ÷ price)", RR.pct(o.capRateOnPrice)],
      ["DSCR (NOI ÷ debt service)", o.dscr === null ? "No debt" : RR.mult(o.dscr, 2)],
      ["Break-even occupancy", o.breakEvenOccupancy === null ? "—" : o.breakEvenOccupancy > 100 ? "> 100% (not reachable)" : RR.pct(o.breakEvenOccupancy)],
      { 0: "Cash-on-cash return", 1: RR.pct(o.cashOnCash), total: true }
    ]);
    var ins = [];
    if (c !== null) ins.push(c < 0 ? { tone: "bad", text: "The property does not cover its costs and debt payments at these assumptions; cash flow is negative." } : { tone: c < 5 ? "warn" : "good", text: "Each unit of cash invested returns " + RR.pct(c) + " per year in pre-tax cash flow (before income tax, depreciation and appreciation)." });
    if (o.breakEvenOccupancy !== null) ins.push(o.breakEvenOccupancy > 100 ? { tone: "bad", text: "Break-even occupancy is above 100%, so the deal cannot break even at this ADR even if booked every night." } : { tone: o.breakEvenOccupancy < RR.num(i.occ) ? "good" : "warn", text: "Break-even occupancy is " + RR.pct(o.breakEvenOccupancy) + " versus " + RR.pct(RR.num(i.occ)) + " assumed." });
    if (o.dscr !== null) ins.push(o.dscr >= 1.25 ? { tone: "good", text: "DSCR of " + RR.mult(o.dscr, 2) + " is above the 1.25× level many lenders look for." } : { tone: "warn", text: "DSCR of " + RR.mult(o.dscr, 2) + " is below 1.25×; lenders may view debt coverage as thin." });
    ins.push({ tone: "", text: "Compare net yield with a long-term rental scenario for the same property before deciding; results exclude income tax, depreciation and exit value." });
    setInsights(ins);
    return [
      "Short-Term Rental Cash-on-Cash ROI & Yield — Rustic Ridge", "Currency: " + cur,
      "Purchase price: " + M(o.price), "Total cash invested: " + M(o.cashInvested),
      "Gross annual income: " + M(o.grossIncome), "NOI: " + M(o.noi), "Annual debt service: " + M(o.debtService),
      "Pre-tax cash flow: " + M(o.cashFlow) + "/yr", "Cash-on-cash return: " + RR.pct(o.cashOnCash),
      "Gross yield: " + RR.pct(o.grossYield), "Net yield: " + RR.pct(o.netYield),
      "Break-even occupancy: " + (o.breakEvenOccupancy === null ? "—" : RR.pct(o.breakEvenOccupancy)),
      "Link: " + shareUrl()
    ].join("\n");
  };

  render.boq = function (i) {
    var o = Calc.boq(i); lastResult = o;
    var trs = $$("tr", tbody());
    o.lines.forEach(function (l, idx) { var c = trs[idx] && trs[idx].querySelector("[data-amt]"); if (c) c.textContent = M(l.amount); });
    setText("k-total", M(o.totalPrice));
    setText("k-total-sub", RR.num(i.tax) > 0 ? "Including " + RR.pct(RR.num(i.tax)) + " tax" : "No tax applied");
    setText("k-price", M(o.priceExTax));
    setText("k-price-sub", "Selling price before tax");
    setText("k-profit", M(o.profitAmount));
    setText("k-profit-sub", "Achieved margin " + RR.pct(o.achievedMargin) + " of price");
    setBadge("k-profit-badge", o.profitAmount < 0 ? "Below cost" : "", "bad");
    setText("k-direct", M(o.direct));
    setText("k-direct-sub", o.lines.length + " BOQ item" + (o.lines.length === 1 ? "" : "s") + " · total cost " + M(o.totalCost));
    var cats = o.categories;
    $("#chart-bars").innerHTML = RR.barChart([
      { label: "Direct cost by category", segments: [{ value: cats.materials, color: COLORS.ridge, name: "Materials" }, { value: cats.labour, color: COLORS.copper, name: "Labour" }, { value: cats.subcontract, color: COLORS.sand, name: "Subcontract" }, { value: cats.plant, color: COLORS.muted, name: "Plant" }], valueText: M(o.direct) },
      { label: "Total cost (direct + contingency + overhead)", segments: [{ value: o.direct, color: COLORS.ridge }, { value: o.contingency, color: COLORS.copper }, { value: o.overhead, color: COLORS.sand }], valueText: M(o.totalCost) },
      { label: "Selling price before tax", segments: [{ value: o.totalCost, color: COLORS.ridge, name: "Cost" }, { value: Math.max(0, o.profitAmount), color: COLORS.good, name: "Profit" }], valueText: M(o.priceExTax) },
      { label: "Price including tax", segments: [{ value: o.priceExTax, color: COLORS.ridge, name: "Price ex tax" }, { value: o.tax, color: COLORS.light, name: "Tax" }], valueText: M(o.totalPrice) }
    ], { label: "BOQ cost build-up to selling price" });
    $("#breakdown").innerHTML = rowsHtml([
      ["Direct cost (Σ quantity × unit cost)", M(o.direct)],
      ["Contingency (" + RR.pct(RR.num(i.contingency)) + ")", M(o.contingency)],
      ["Overheads (" + RR.pct(RR.num(i.overhead)) + " of cost incl. contingency)", M(o.overhead)],
      ["Total cost", M(o.totalCost)],
      [(o.profitMode === "margin" ? "Target margin " : "Markup ") + RR.pct(RR.num(i.profit)) + (o.profitMode === "margin" ? " of price" : " on cost"), M(o.priceBeforeDiscount - o.totalCost)],
      ["Discount (" + RR.pct(RR.num(i.discount)) + ")", "−" + M(o.discount)],
      ["Selling price before tax", M(o.priceExTax)],
      ["Profit", M(o.profitAmount)],
      ["Achieved margin / markup on cost", RR.pct(o.achievedMargin) + " / " + RR.pct(o.markupOnCost)],
      ["Overall uplift on direct cost", RR.pct(o.markupOnDirect)],
      ["Tax (" + RR.pct(RR.num(i.tax)) + ")", M(o.tax)],
      { 0: "Total price to client", 1: M(o.totalPrice), total: true }
    ]);
    var ins = [];
    if (!isFinite(o.priceExTax)) ins.push({ tone: "bad", text: "A target margin of 100% or more is not achievable; price would be infinite." });
    if (o.profitAmount < 0) ins.push({ tone: "bad", text: "The discount pushes the price below total cost." });
    var mk = o.markupOnCost;
    if (o.profitMode === "markup" && RR.num(i.discount) === 0) ins.push({ tone: "", text: "A " + RR.pct(RR.num(i.profit)) + " markup on cost equals a " + RR.pct(o.achievedMargin) + " margin on the selling price." });
    if (o.profitMode === "margin" && RR.num(i.discount) === 0 && isFinite(mk)) ins.push({ tone: "", text: "A " + RR.pct(RR.num(i.profit)) + " margin on price requires a " + RR.pct(mk) + " markup on cost." });
    ins.push({ tone: "", text: "Contingency covers unknowns in your own estimate; it is separate from client-facing provisional sums and from profit." });
    if (o.direct > 0) {
      var top = o.lines.map(function (l, idx) { return { l: l, idx: idx }; }).sort(function (a, b) { return b.l.amount - a.l.amount; })[0];
      var name = (i.rows[top.idx] && i.rows[top.idx].desc) || ("Item " + (top.idx + 1));
      ins.push({ tone: "", text: "Largest cost item: " + name + " at " + M(top.l.amount) + " (" + RR.pct(top.l.amount / o.direct * 100) + " of direct cost)." });
    }
    setInsights(ins);
    return [
      "Construction BOQ Markup & Contingency — Rustic Ridge", "Currency: " + cur,
      "Direct cost: " + M(o.direct), "Contingency: " + M(o.contingency), "Overheads: " + M(o.overhead), "Total cost: " + M(o.totalCost),
      "Selling price before tax: " + M(o.priceExTax), "Profit: " + M(o.profitAmount) + " (margin " + RR.pct(o.achievedMargin) + ")",
      "Tax: " + M(o.tax), "Total price to client: " + M(o.totalPrice), "Link: " + shareUrl()
    ].join("\n");
  };

  render.agency = function (i) {
    var o = Calc.agency(i); lastResult = o;
    setText("k-price", M(o.price) + " / mo");
    setText("k-price-sub", o.quoted !== null ? "Your quoted fee" + (RR.num(i.discount) ? " after discount" : "") : "Recommended fee for target " + (o.mode === "markup" ? "markup" : "margin"));
    setText("k-rec", M(o.recommended) + " / mo");
    setText("k-rec-sub", (o.mode === "markup" ? "Cost × (1 + " : "Cost ÷ (1 − ") + RR.pct(o.targetMarginPct) + ")");
    setText("k-margin", RR.pct(o.margin));
    var m = o.margin;
    setBadge("k-margin-badge", m === null ? "" : m < 0 ? "Loss-making" : m + 0.05 < (o.mode === "margin" ? o.targetMarginPct : 0) ? "Below target" : m < 30 ? "Thin" : "Healthy", m === null ? "" : m < 0 ? "bad" : m < 30 ? "warn" : "good");
    setText("k-rate", o.effectiveRate === null ? "—" : M(o.effectiveRate) + " / h");
    setText("k-rate-sub", "Fully loaded cost " + (o.costPerHour === null ? "—" : M(o.costPerHour) + " / h"));
    $("#chart-bars").innerHTML = RR.barChart([
      { label: "Monthly cost to deliver", segments: [{ value: o.delivery, color: COLORS.ridge, name: "Delivery labour" }, { value: o.bufferCost, color: COLORS.light, name: "Scope buffer" }, { value: o.overheadMonthly, color: COLORS.copper, name: "Overhead allocation" }, { value: o.tools, color: COLORS.sand, name: "Tools & software" }], valueText: M(o.totalCost) },
      { label: "Recommended monthly fee", segments: [{ value: o.totalCost, color: COLORS.ridge, name: "Cost" }, { value: Math.max(0, o.recommended - o.totalCost), color: COLORS.good, name: "Profit" }], valueText: M(o.recommended) },
      { label: o.quoted !== null ? "Quoted monthly fee" : "Monthly fee used", segments: [{ value: Math.min(o.price, o.totalCost), color: COLORS.ridge, name: "Cost covered" }, { value: Math.max(0, o.price - o.totalCost), color: COLORS.good, name: "Profit" }], valueText: M(o.price) }
    ], { label: "Retainer cost build-up and fee" });
    $("#breakdown").innerHTML = rowsHtml([
      ["Delivery labour (" + RR.plain(o.hours) + " h × cost rate)", M(o.delivery)],
      ["Scope / revision buffer (" + RR.pct(RR.num(i.buffer)) + ")", M(o.bufferCost)],
      ["Overhead allocation", M(o.overheadMonthly)], ["Tools & software", M(o.tools)],
      ["Total monthly cost", M(o.totalCost)],
      ["Break-even fee (0% margin)", M(o.breakEvenPrice)],
      ["Recommended fee", M(o.recommended)],
      ["Profit per month", M(o.profit)],
      ["Tax (" + RR.pct(RR.num(i.tax)) + ")", M(o.tax)],
      ["Client pays per month incl. tax", M(o.priceIncTax)],
      ["Annual value (12 months)", M(o.annualValue)],
      { 0: "Contract value (" + o.term + " months)", 1: M(o.contractValue), total: true }
    ]);
    var ins = [];
    if (m !== null) ins.push(m < 0 ? { tone: "bad", text: "The fee is below the fully loaded cost, so this retainer loses money every month." } : m < 30 ? { tone: "warn", text: "A " + RR.pct(m) + " margin leaves little room for scope creep, rework or late payments." } : { tone: "good", text: "A " + RR.pct(m) + " margin gives headroom for scope changes and overhead." });
    if (o.quoted !== null && isFinite(o.recommended) && o.price < o.recommended - 0.5) ins.push({ tone: "warn", text: "Your quoted fee is " + M(o.recommended - o.price) + " per month below the fee needed for your target." });
    if (o.effectiveRate !== null && o.costPerHour !== null) ins.push({ tone: "", text: "Effective billing rate " + M(o.effectiveRate) + "/h versus fully loaded cost " + M(o.costPerHour) + "/h." });
    ins.push({ tone: "", text: "Define included hours, revision limits and out-of-scope rates in the retainer agreement to protect the margin." });
    setInsights(ins);
    return [
      "Agency Retainer & Margin Pricing — Rustic Ridge", "Currency: " + cur,
      "Total monthly cost: " + M(o.totalCost), "Recommended monthly fee: " + M(o.recommended),
      "Monthly fee used: " + M(o.price), "Profit per month: " + M(o.profit), "Margin: " + RR.pct(o.margin),
      "Effective hourly rate: " + (o.effectiveRate === null ? "—" : M(o.effectiveRate)),
      "Contract value (" + o.term + " months): " + M(o.contractValue), "Link: " + shareUrl()
    ].join("\n");
  };

  /* ---------- Engine ---------- */
  var summaryText = "";
  function update(pushUrl) {
    var curSel = $("#currency"); cur = curSel && RR.CURRENCIES[curSel.value] ? curSel.value : "USD";
    $$("[data-cur]").forEach(function (el) { el.textContent = RR.CURRENCIES[cur].symbol.trim(); });
    validate();
    lastInputs = readInputs();
    summaryText = render[kind](lastInputs);
    if (pushUrl !== false) syncUrl();
  }

  // Initial state: defaults, then URL params
  if (kind === "boq" && tbody() && !tbody().children.length) BOQ_SAMPLE.forEach(addRow);
  defaults = getState();
  if (kind === "boq") defaults.rows = undefined; // sample rows always encoded? keep URL short by omitting only when unchanged
  var boqDefaultRows = kind === "boq" ? getState().rows : null;
  if (kind === "boq") defaults.rows = boqDefaultRows;
  applyState(RR.readParams());
  update();

  form.addEventListener("input", function () { update(); });
  form.addEventListener("change", function () { update(); });
  form.addEventListener("submit", function (e) { e.preventDefault(); });
  form.addEventListener("click", function (e) {
    var rm = e.target.closest && e.target.closest(".rm");
    if (rm) { var tr = rm.closest("tr"); if (tr) tr.remove(); update(); }
  });
  var addBtn = $("#add-row"); if (addBtn) addBtn.addEventListener("click", function () { addRow(); update(); var ins = $$("input", tbody().lastElementChild); if (ins[0]) ins[0].focus(); });
  var resetBtn = $("#reset"); if (resetBtn) resetBtn.addEventListener("click", function () {
    form.reset();
    if (kind === "boq") { clearRows(); BOQ_SAMPLE.forEach(addRow); }
    applyState({});
    update(); toast("Reset to defaults.");
  });
  var shareBtn = $("#share"); if (shareBtn) shareBtn.addEventListener("click", function () {
    RR.copyText(shareUrl()).then(function () { toast("Shareable link copied."); }, function () { toast("Copy failed — copy the URL from the address bar."); });
  });
  var sumBtn = $("#copy-summary"); if (sumBtn) sumBtn.addEventListener("click", function () {
    RR.copyText(summaryText).then(function () { toast("Summary copied."); }, function () { toast("Copy failed."); });
  });
  var csvBtn = $("#csv"); if (csvBtn) csvBtn.addEventListener("click", function () {
    var o = lastResult, rows = readRows(), inp = lastInputs;
    var out = [["Item", "Description", "Unit", "Quantity", "Materials / unit", "Labour / unit", "Subcontract / unit", "Plant / unit", "Unit cost", "Direct cost", "Selling rate / unit", "Selling amount"]];
    o.lines.forEach(function (l, idx) {
      var p = o.priced[idx], r = rows[idx] || {};
      out.push([idx + 1, r.desc || "", r.unit || "", l.qty, l.mat, l.lab, l.sub, l.plant, round(l.unitCost), round(l.amount), p.sellRate === null ? "" : round(p.sellRate), p.sellAmount === null ? "" : round(p.sellAmount)]);
    });
    out.push([]);
    out.push(["", "Currency", cur]);
    out.push(["", "Direct cost", round(o.direct)]);
    out.push(["", "Contingency (" + RR.num(inp.contingency) + "%)", round(o.contingency)]);
    out.push(["", "Overheads (" + RR.num(inp.overhead) + "%)", round(o.overhead)]);
    out.push(["", "Total cost", round(o.totalCost)]);
    out.push(["", (o.profitMode === "margin" ? "Target margin " : "Markup ") + RR.num(inp.profit) + "%", round(o.priceBeforeDiscount - o.totalCost)]);
    out.push(["", "Discount (" + RR.num(inp.discount) + "%)", round(o.discount)]);
    out.push(["", "Selling price before tax", round(o.priceExTax)]);
    out.push(["", "Profit", round(o.profitAmount)]);
    out.push(["", "Tax (" + RR.num(inp.tax) + "%)", round(o.tax)]);
    out.push(["", "Total price to client", round(o.totalPrice)]);
    RR.download("construction-boq-markup-contingency.csv", "\ufeff" + RR.toCsv(out), "text/csv;charset=utf-8");
    toast("CSV downloaded.");
  });
  function round(n) { return isFinite(n) ? Math.round(n * 100) / 100 : ""; }
})();
