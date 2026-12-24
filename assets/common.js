/* Rustic Ridge free calculators — shared helpers, pure math and page engine. No dependencies. */
(function (root) {
  "use strict";

  var CURRENCIES = {
    USD: { symbol: "$", locale: "en-US", digits: 2 },
    EUR: { symbol: "€", locale: "en-IE", digits: 2 },
    GBP: { symbol: "£", locale: "en-GB", digits: 2 },
    CAD: { symbol: "CA$", locale: "en-CA", digits: 2 },
    AUD: { symbol: "A$", locale: "en-AU", digits: 2 },
    CHF: { symbol: "CHF ", locale: "de-CH", digits: 2 },
    SGD: { symbol: "S$", locale: "en-SG", digits: 2 },
    JPY: { symbol: "¥", locale: "ja-JP", digits: 0 }
  };

  function num(v, d) {
    if (v === null || v === undefined || v === "") return d || 0;
    var n = typeof v === "number" ? v : parseFloat(String(v).replace(/,/g, ""));
    return isFinite(n) ? n : (d || 0);
  }
  function clampMin(v, min) { return v < min ? min : v; }
  function safeDiv(a, b) { return b === 0 || !isFinite(b) ? null : a / b; }
  function isNum(x) { return typeof x === "number" && isFinite(x); }

  /* ---------------- Formatters ---------------- */
  var fmtCache = {};
  function moneyFmt(cur, digits) {
    var c = CURRENCIES[cur] || CURRENCIES.USD;
    var d = digits === undefined ? c.digits : digits;
    var key = cur + ":" + d;
    if (!fmtCache[key]) {
      try {
        fmtCache[key] = new Intl.NumberFormat("en-US", { style: "currency", currency: CURRENCIES[cur] ? cur : "USD", minimumFractionDigits: d, maximumFractionDigits: d });
      } catch (e) {
        fmtCache[key] = { format: function (n) { return c.symbol + n.toFixed(d); } };
      }
    }
    return fmtCache[key];
  }
  function money(n, cur, opts) {
    if (!isNum(n)) return "—";
    opts = opts || {};
    var c = CURRENCIES[cur] || CURRENCIES.USD;
    var abs = Math.abs(n);
    if (opts.compact && abs >= 1000000) {
      var m = n / 1000000;
      return moneyFmt(cur, 0).format(0).replace(/0([.,]0+)?$/, "") + (Math.round(m * 100) / 100) + "M";
    }
    var digits = opts.digits !== undefined ? opts.digits : (abs >= 1000 ? 0 : c.digits);
    return moneyFmt(cur, digits).format(n);
  }
  function pct(n, d) {
    if (n === Infinity) return "∞";
    if (!isNum(n)) return "—";
    return (Math.round(n * Math.pow(10, d === undefined ? 1 : d)) / Math.pow(10, d === undefined ? 1 : d)).toLocaleString("en-US", { maximumFractionDigits: d === undefined ? 1 : d }) + "%";
  }
  function mult(n, d) { return isNum(n) ? (Math.round(n * Math.pow(10, d || 1)) / Math.pow(10, d || 1)).toFixed(d === undefined ? 1 : d) + "×" : "—"; }
  function months(n) { return isNum(n) ? (Math.round(n * 10) / 10).toLocaleString("en-US") + " mo" : "—"; }
  function plain(n, d) { return isNum(n) ? n.toLocaleString("en-US", { maximumFractionDigits: d === undefined ? 2 : d }) : "—"; }

  /* ================================================================
     CORE MATH — pure functions, unit tested in tests/math.test.js
     ================================================================ */
  var Calc = {};

  /* 1) SaaS runway, burn & unit economics */
  Calc.saas = function (i) {
    var cash = clampMin(num(i.cash), 0);
    var mrr = clampMin(num(i.mrr), 0);
    var growth = num(i.growth) / 100;           // monthly MRR growth, can be negative
    var costs = clampMin(num(i.costs), 0);        // total monthly operating costs
    var gm = clampMin(num(i.grossMargin), 0) / 100;
    var arpa = clampMin(num(i.arpa), 0);
    var churn = clampMin(num(i.churn), 0) / 100;  // monthly revenue churn
    var cac = clampMin(num(i.cac), 0);
    var horizon = Math.min(120, Math.max(1, Math.round(num(i.horizon, 36)) || 36));

    var cogs = mrr * (1 - gm);
    var grossProfit = mrr * gm;
    var netBurn = costs - mrr;                   // positive = losing cash
    var profitable = netBurn <= 0;
    var runway = profitable ? Infinity : cash / netBurn;
    var grossRunway = costs > 0 ? cash / costs : Infinity;

    // Month-by-month projection with constant growth and constant costs
    var series = [{ month: 0, mrr: mrr, cash: cash }];
    var balance = cash, rev = mrr, breakevenMonth = profitable ? 0 : null, cashOutMonth = null;
    for (var m = 1; m <= horizon; m++) {
      rev = rev * (1 + growth);
      if (rev < 0) rev = 0;
      balance = balance + rev - costs;
      if (breakevenMonth === null && rev >= costs) breakevenMonth = m;
      if (cashOutMonth === null && balance <= 0) cashOutMonth = m;
      series.push({ month: m, mrr: rev, cash: balance });
    }
    var projectedRunway;
    if (profitable) projectedRunway = Infinity;
    else if (cashOutMonth !== null) projectedRunway = cashOutMonth;
    else projectedRunway = null; // survives beyond horizon (growth carries it)

    var ltv = churn > 0 ? (arpa * gm) / churn : (arpa > 0 && gm > 0 ? Infinity : null);
    var ltvCac = ltv === null || cac <= 0 ? null : ltv / cac;
    var payback = arpa * gm > 0 && cac > 0 ? cac / (arpa * gm) : null;
    var arr = mrr * 12;
    var burnMultiple = null;
    var netNewArrAnnual = (mrr * (1 + growth) - mrr) * 12;
    if (netBurn > 0) burnMultiple = netNewArrAnnual > 0 ? (netBurn * 12) / netNewArrAnnual : null;

    return {
      cash: cash, mrr: mrr, arr: arr, costs: costs, cogs: cogs, grossProfit: grossProfit,
      grossMargin: gm * 100, netBurn: netBurn, grossBurn: costs, profitable: profitable,
      runway: runway, grossRunway: grossRunway, series: series, horizon: horizon,
      breakevenMonth: breakevenMonth, cashOutMonth: cashOutMonth, projectedRunway: projectedRunway,
      endingCash: balance, ltv: ltv, ltvCac: ltvCac, payback: payback, burnMultiple: burnMultiple,
      ruleOf40: null
    };
  };

  /* 2) Short-term rental cash-on-cash ROI & yield */
  Calc.str = function (i) {
    var price = clampMin(num(i.price), 0);
    var closingPct = clampMin(num(i.closingPct), 0) / 100;
    var closingFixed = clampMin(num(i.closingFixed), 0);
    var furnishing = clampMin(num(i.furnishing), 0);
    var downPct = Math.min(100, clampMin(num(i.downPct, 100), 0)) / 100;
    var rate = clampMin(num(i.rate), 0) / 100;
    var termYears = clampMin(num(i.termYears), 0);
    var adr = clampMin(num(i.adr), 0);
    var occ = Math.min(100, clampMin(num(i.occ), 0)) / 100;
    var otherMonthly = clampMin(num(i.otherMonthly), 0);
    var platformPct = clampMin(num(i.platformPct), 0) / 100;
    var mgmtPct = clampMin(num(i.mgmtPct), 0) / 100;
    var opexMonthly = clampMin(num(i.opexMonthly), 0);
    var fixedAnnual = clampMin(num(i.fixedAnnual), 0);

    var closingCosts = price * closingPct + closingFixed;
    var totalProjectCost = price + closingCosts + furnishing;
    var downPayment = price * downPct;
    var loan = price - downPayment;
    var cashInvested = downPayment + closingCosts + furnishing;

    var nights = 365 * occ;
    var grossRent = adr * nights;
    var otherIncome = otherMonthly * 12;
    var grossIncome = grossRent + otherIncome;
    var platformFees = grossRent * platformPct;
    var mgmtFees = grossRent * mgmtPct;
    var opex = opexMonthly * 12;
    var operatingExpenses = platformFees + mgmtFees + opex + fixedAnnual;
    var noi = grossIncome - operatingExpenses;

    var monthlyPayment = 0;
    if (loan > 0 && termYears > 0) {
      var r = rate / 12, n = termYears * 12;
      monthlyPayment = r === 0 ? loan / n : loan * r / (1 - Math.pow(1 + r, -n));
    } else if (loan > 0 && termYears === 0) {
      monthlyPayment = loan * rate / 12; // interest-only if no term given
    }
    var debtService = monthlyPayment * 12;
    var cashFlow = noi - debtService;

    return {
      price: price, closingCosts: closingCosts, furnishing: furnishing, totalProjectCost: totalProjectCost,
      downPayment: downPayment, loan: loan, cashInvested: cashInvested, nights: nights,
      grossRent: grossRent, otherIncome: otherIncome, grossIncome: grossIncome,
      platformFees: platformFees, mgmtFees: mgmtFees, opex: opex, fixedAnnual: fixedAnnual,
      operatingExpenses: operatingExpenses, noi: noi, monthlyPayment: monthlyPayment, debtService: debtService,
      cashFlow: cashFlow, monthlyCashFlow: cashFlow / 12,
      grossYield: pctOf(grossIncome, totalProjectCost),
      netYield: pctOf(noi, totalProjectCost),
      capRateOnPrice: pctOf(noi, price),
      cashOnCash: pctOf(cashFlow, cashInvested),
      dscr: debtService > 0 ? noi / debtService : null,
      breakEvenOccupancy: breakEvenOcc(adr, platformPct + mgmtPct, otherIncome, opex, fixedAnnual, debtService),
      revpar: adr * occ
    };
  };
  function pctOf(a, b) { return b > 0 ? (a / b) * 100 : null; }
  function breakEvenOcc(adr, feeShare, otherIncome, opex, fixedAnnual, debt) {
    var perOccPoint = adr * 365 * (1 - feeShare); // annual net revenue per 100% occupancy
    if (perOccPoint <= 0) return null;
    var needed = opex + fixedAnnual + debt - otherIncome;
    if (needed <= 0) return 0;
    return (needed / perOccPoint) * 100;
  }

  /* 3) Construction BOQ markup & contingency */
  Calc.boqLine = function (row) {
    var qty = clampMin(num(row.qty), 0);
    var mat = clampMin(num(row.mat), 0), lab = clampMin(num(row.lab), 0);
    var sub = clampMin(num(row.sub), 0), plant = clampMin(num(row.plant), 0);
    var unitCost = mat + lab + sub + plant;
    return { qty: qty, mat: mat, lab: lab, sub: sub, plant: plant, unitCost: unitCost, amount: qty * unitCost,
      cat: { materials: qty * mat, labour: qty * lab, subcontract: qty * sub, plant: qty * plant } };
  };
  Calc.boq = function (i) {
    var rows = Array.isArray(i.rows) ? i.rows : [];
    var lines = rows.map(Calc.boqLine);
    var direct = lines.reduce(function (s, l) { return s + l.amount; }, 0);
    var cat = { materials: 0, labour: 0, subcontract: 0, plant: 0 };
    lines.forEach(function (l) { Object.keys(cat).forEach(function (k) { cat[k] += l.cat[k]; }); });
    var contPct = clampMin(num(i.contingency), 0) / 100;
    var ohPct = clampMin(num(i.overhead), 0) / 100;
    var profitPct = clampMin(num(i.profit), 0) / 100;
    var mode = i.profitMode === "margin" ? "margin" : "markup";
    var taxPct = clampMin(num(i.tax), 0) / 100;
    var discountPct = Math.min(100, clampMin(num(i.discount), 0)) / 100;

    var contingency = direct * contPct;
    var costWithCont = direct + contingency;
    var overhead = costWithCont * ohPct;
    var totalCost = costWithCont + overhead;
    var priceBeforeDiscount;
    if (mode === "margin") priceBeforeDiscount = profitPct < 1 ? totalCost / (1 - profitPct) : Infinity;
    else priceBeforeDiscount = totalCost * (1 + profitPct);
    var discount = isFinite(priceBeforeDiscount) ? priceBeforeDiscount * discountPct : 0;
    var priceExTax = isFinite(priceBeforeDiscount) ? priceBeforeDiscount - discount : Infinity;
    var profitAmount = priceExTax - totalCost;
    var tax = isFinite(priceExTax) ? priceExTax * taxPct : Infinity;
    var totalPrice = isFinite(priceExTax) ? priceExTax + tax : Infinity;
    var achievedMargin = priceExTax > 0 ? (profitAmount / priceExTax) * 100 : null;
    var markupOnCost = totalCost > 0 ? (profitAmount / totalCost) * 100 : null;
    var markupOnDirect = direct > 0 ? ((priceExTax - direct) / direct) * 100 : null;

    // Selling value allocated per line, proportional to its share of direct cost
    var factor = direct > 0 && isFinite(priceExTax) ? priceExTax / direct : null;
    var priced = lines.map(function (l, idx) {
      var sell = factor === null ? null : l.amount * factor;
      return { index: idx, qty: l.qty, unitCost: l.unitCost, amount: l.amount, sellAmount: sell,
        sellRate: sell === null || l.qty === 0 ? null : sell / l.qty };
    });

    return {
      lines: lines, priced: priced, direct: direct, categories: cat, contingency: contingency, overhead: overhead,
      totalCost: totalCost, profitMode: mode, priceBeforeDiscount: priceBeforeDiscount, discount: discount,
      priceExTax: priceExTax, profitAmount: profitAmount, tax: tax, totalPrice: totalPrice,
      achievedMargin: achievedMargin, markupOnCost: markupOnCost, markupOnDirect: markupOnDirect
    };
  };

  /* 4) Agency retainer & margin pricing */
  Calc.agency = function (i) {
    var hours = clampMin(num(i.hours), 0);
    var costRate = clampMin(num(i.costRate), 0);
    var overheadMonthly = clampMin(num(i.overheadMonthly), 0);
    var tools = clampMin(num(i.toolsMonthly), 0);
    var bufferPct = clampMin(num(i.buffer), 0) / 100;
    var target = clampMin(num(i.targetMargin), 0) / 100;
    var mode = i.mode === "markup" ? "markup" : "margin";
    var quoted = i.quoted === "" || i.quoted === null || i.quoted === undefined ? null : clampMin(num(i.quoted), 0);
    var taxPct = clampMin(num(i.tax), 0) / 100;
    var discountPct = Math.min(100, clampMin(num(i.discount), 0)) / 100;
    var term = Math.max(1, Math.round(num(i.term, 12)) || 12);

    var delivery = hours * costRate;
    var bufferCost = delivery * bufferPct;
    var totalCost = delivery + bufferCost + overheadMonthly + tools;
    var recommended;
    if (mode === "margin") recommended = target < 1 ? totalCost / (1 - target) : Infinity;
    else recommended = totalCost * (1 + target);
    var price = quoted !== null ? quoted * (1 - discountPct) : recommended;
    var profit = price - totalCost;
    var margin = price > 0 ? (profit / price) * 100 : null;
    var tax = isFinite(price) ? price * taxPct : Infinity;
    return {
      hours: hours, delivery: delivery, bufferCost: bufferCost, overheadMonthly: overheadMonthly, tools: tools,
      totalCost: totalCost, mode: mode, recommended: recommended, price: price, quoted: quoted, profit: profit,
      margin: margin, tax: tax, priceIncTax: price + tax,
      effectiveRate: hours > 0 ? price / hours : null,
      costPerHour: hours > 0 ? totalCost / hours : null,
      breakEvenPrice: totalCost,
      annualValue: price * 12, contractValue: price * term, term: term,
      targetMarginPct: target * 100
    };
  };

  /* ---------------- URL state ---------------- */
  function readParams() {
    var out = {};
    var q = (root.location && root.location.search || "").replace(/^\?/, "");
    if (!q) return out;
    q.split("&").forEach(function (pair) {
      if (!pair) return;
      var eq = pair.indexOf("=");
      var k = decodeURIComponent(eq < 0 ? pair : pair.slice(0, eq));
      var v = eq < 0 ? "" : decodeURIComponent(pair.slice(eq + 1).replace(/\+/g, " "));
      out[k] = v;
    });
    return out;
  }
  function buildQuery(state, defaults) {
    var parts = [];
    Object.keys(state).forEach(function (k) {
      var v = state[k];
      if (v === undefined || v === null) return;
      if (defaults && String(defaults[k]) === String(v)) return;
      parts.push(encodeURIComponent(k) + "=" + encodeURIComponent(String(v)));
    });
    return parts.length ? "?" + parts.join("&") : "";
  }

  /* ---------------- SVG charts ---------------- */
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  /* Horizontal stacked / grouped bars: items [{label, segments:[{value,color,name}], total}] */
  function barChart(items, opts) {
    opts = opts || {};
    var W = 560, rowH = 44, padL = 4, padR = 4, top = 6;
    var H = top + items.length * rowH + 4;
    var max = 0;
    items.forEach(function (it) { var t = it.segments.reduce(function (s, g) { return s + Math.max(0, g.value || 0); }, 0); it._t = t; if (t > max) max = t; });
    if (max <= 0) max = 1;
    var barW = W - padL - padR;
    var svg = ['<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opts.label || "Breakdown chart") + '" xmlns="http://www.w3.org/2000/svg" font-family="inherit">'];
    items.forEach(function (it, idx) {
      var y = top + idx * rowH;
      svg.push('<text x="' + padL + '" y="' + (y + 13) + '" font-size="13" fill="#5c564c">' + esc(it.label) + '</text>');
      svg.push('<text x="' + (W - padR) + '" y="' + (y + 13) + '" font-size="13" text-anchor="end" font-weight="600" fill="#1b1814">' + esc(it.valueText || "") + '</text>');
      svg.push('<rect x="' + padL + '" y="' + (y + 20) + '" width="' + barW + '" height="16" rx="4" fill="#ece4d6"/>');
      var x = padL;
      it.segments.forEach(function (g) {
        var v = Math.max(0, g.value || 0);
        if (v <= 0) return;
        var w = (v / max) * barW;
        svg.push('<rect x="' + x.toFixed(2) + '" y="' + (y + 20) + '" width="' + Math.max(0.5, w).toFixed(2) + '" height="16" fill="' + g.color + '"><title>' + esc((g.name ? g.name + ": " : "") + (g.text || "")) + '</title></rect>');
        x += w;
      });
    });
    svg.push("</svg>");
    return svg.join("");
  }

  /* Line chart for projections: series [{name,color,points:[y...]}], x labels by index */
  function lineChart(series, opts) {
    opts = opts || {};
    var W = 560, H = 240, L = 64, R = 12, T = 12, B = 30;
    var n = Math.max.apply(null, series.map(function (s) { return s.points.length; }));
    var minY = 0, maxY = 0;
    series.forEach(function (s) { s.points.forEach(function (p) { if (!isNum(p)) return; if (p < minY) minY = p; if (p > maxY) maxY = p; }); });
    if (opts.zeroLine !== false && minY > 0) minY = 0;
    if (maxY === minY) maxY = minY + 1;
    var span = maxY - minY; maxY += span * 0.06; if (minY < 0) minY -= span * 0.06;
    var x = function (i) { return L + (n <= 1 ? 0 : (i / (n - 1)) * (W - L - R)); };
    var y = function (v) { return T + (1 - (v - minY) / (maxY - minY)) * (H - T - B); };
    var fmtY = opts.fmtY || function (v) { return plain(v, 0); };
    var svg = ['<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opts.label || "Projection chart") + '" xmlns="http://www.w3.org/2000/svg" font-family="inherit">'];
    for (var g = 0; g <= 4; g++) {
      var val = minY + (g / 4) * (maxY - minY), yy = y(val);
      svg.push('<line x1="' + L + '" x2="' + (W - R) + '" y1="' + yy.toFixed(1) + '" y2="' + yy.toFixed(1) + '" stroke="#e3d9c9"/>');
      svg.push('<text x="' + (L - 6) + '" y="' + (yy + 4).toFixed(1) + '" font-size="11" text-anchor="end" fill="#5c564c">' + esc(fmtY(val)) + '</text>');
    }
    if (minY < 0 && maxY > 0) svg.push('<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(0).toFixed(1) + '" y2="' + y(0).toFixed(1) + '" stroke="#9b2c1f" stroke-dasharray="4 3"/>');
    var ticks = Math.min(6, n - 1);
    for (var t = 0; t <= ticks; t++) {
      var i = Math.round((t / ticks) * (n - 1));
      svg.push('<text x="' + x(i).toFixed(1) + '" y="' + (H - 8) + '" font-size="11" text-anchor="middle" fill="#5c564c">' + esc(opts.fmtX ? opts.fmtX(i) : String(i)) + '</text>');
    }
    series.forEach(function (s) {
      var d = s.points.map(function (p, i) { return (i ? "L" : "M") + x(i).toFixed(1) + " " + y(p).toFixed(1); }).join(" ");
      svg.push('<path d="' + d + '" fill="none" stroke="' + s.color + '" stroke-width="2.5" stroke-linejoin="round"/>');
    });
    if (opts.marker !== undefined && opts.marker !== null && opts.marker >= 0 && opts.marker < n) {
      svg.push('<line x1="' + x(opts.marker).toFixed(1) + '" x2="' + x(opts.marker).toFixed(1) + '" y1="' + T + '" y2="' + (H - B) + '" stroke="#b86a32" stroke-dasharray="3 3"/>');
      svg.push('<text x="' + (x(opts.marker) + 4).toFixed(1) + '" y="' + (T + 12) + '" font-size="11" fill="#8d4e22">' + esc(opts.markerLabel || "") + '</text>');
    }
    svg.push("</svg>");
    return svg.join("");
  }

  /* ---------------- Clipboard / download ---------------- */
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText && root.isSecureContext !== false) {
      return navigator.clipboard.writeText(text).catch(function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    if (!ok) throw new Error("copy failed");
  }
  function download(filename, text, mime) {
    var blob = new Blob([text], { type: mime || "text/plain;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = filename; document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 0);
  }
  function csvCell(v) { v = v === null || v === undefined ? "" : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function toCsv(rows) { return rows.map(function (r) { return r.map(csvCell).join(","); }).join("\r\n") + "\r\n"; }

  root.RR = {
    CURRENCIES: CURRENCIES, Calc: Calc, num: num, money: money, pct: pct, mult: mult, months: months, plain: plain,
    readParams: readParams, buildQuery: buildQuery, barChart: barChart, lineChart: lineChart, esc: esc,
    copyText: copyText, download: download, toCsv: toCsv, isNum: isNum
  };
  if (typeof module !== "undefined" && module.exports) module.exports = root.RR;
})(typeof window !== "undefined" ? window : globalThis);
