/* Field Reports web demo. Reads window.FR (exported by scripts/export_web_demo.py). */
(function () {
  const D = window.FR;
  const { el, text, linear, ticks, responsive, svg, tooltip, pointer, pct, fmtDate, fmtMonth } = window.Charts;
  const $ = (id) => document.getElementById(id);
  const sigmoid = (z) => 1 / (1 + Math.exp(-z));
  const STAGE_NAMES = ["Started talking", "Got a reply", "Real conversation", "Swapped numbers", "Went on a date"];
  const NICE = {
    opener: { direct: "Direct", indirect: "Indirect", situational: "Situational" },
    group: { solo: "Alone", two: "With one friend", group: "Group of 3+" },
    type: { night: "Night out", day: "Daytime", social: "Social event" },
  };
  const FEATURE = {
    opener_direct: "Direct opener (vs indirect)",
    opener_situational: "Situational opener (vs indirect)",
    group_solo: "Alone (vs with one friend)",
    group_group: "Group of 3+ (vs with one friend)",
    type_day: "Daytime (vs night out)",
    type_social: "Social event (vs night out)",
    position: "Each later conversation that night",
    state_10: "+10 points of starting state",
    months_in: "Each month of practice",
  };

  /* ---------- stat tiles ---------- */
  const S = D.summary;
  const tiles = [
    ["Outings logged", S.sessions, `${fmtDate(S.first)} to ${fmtDate(S.last)}`],
    ["Hours out", Math.round(S.hours), `${S.approaches} people approached`],
    ["Conversations analysed", S.sets, `${S.number_rate}% ended in swapped numbers`],
    ["Effort score", `${Math.round(S.effort_early)} → ${Math.round(S.effort_recent)}`, `+${S.effort_per_30_days} points a month`],
  ];
  $("stats").innerHTML = tiles.map(([k, v, d]) => `<div class="card stat"><div class="k">${k}</div><div class="v">${v}</div><div class="d">${d}</div></div>`).join("");

  /* ---------- trend ---------- */
  const METRICS = {
    effort: { title: "Effort score per outing", unit: "", sub: "Only what you control, 0–100" },
    ratio: { title: "Chances taken per outing", unit: "%", sub: "Approaches ÷ (approaches + times you froze)" },
    anxiety_start: { title: "Anxiety before going out", unit: "", sub: "Self-rated, 0–100. Lower is better" },
  };
  let metric = "effort";
  const trendBox = $("trend");
  const trendTip = tooltip(trendBox);
  const t0 = new Date(D.sessions[0].date + "T12:00:00");
  const dayOf = (s) => (new Date(s + "T12:00:00") - t0) / 864e5;

  function series(m) {
    const pts = D.sessions.filter((s) => s[m] !== null && s[m] !== undefined).map((s) => ({ s, x: dayOf(s.date), y: s[m] }));
    pts.forEach((p, i) => {
      const w = pts.slice(Math.max(0, i - 4), i + 1);
      p.roll = w.reduce((a, b) => a + b.y, 0) / w.length;
    });
    const n = pts.length, mx = pts.reduce((a, p) => a + p.x, 0) / n, my = pts.reduce((a, p) => a + p.y, 0) / n;
    let sxy = 0, sxx = 0;
    pts.forEach((p) => { sxy += (p.x - mx) * (p.y - my); sxx += (p.x - mx) ** 2; });
    const b = sxy / sxx, a = my - b * mx;
    return { pts, fit: (x) => a + b * x, perMonth: b * 30 };
  }

  const redrawTrend = responsive(trendBox, (W) => {
    const H = W < 560 ? 260 : 320, m = { l: 36, r: 12, t: 12, b: 28 };
    const { pts, fit, perMonth } = series(metric);
    const spec = METRICS[metric];
    $("trend-title").textContent = spec.title;
    const sign = perMonth >= 0 ? "+" : "";
    $("trend-sub").textContent = `${spec.sub}. Trend: ${sign}${perMonth.toFixed(1)} points a month.`;
    const xMax = pts[pts.length - 1].x;
    const x = linear(0, xMax, m.l, W - m.r), y = linear(0, 100, H - m.b, m.t);
    const s = svg(trendBox, W, H);
    s.setAttribute("aria-label", `${spec.title}, ${pts.length} outings`);
    ticks(0, 100, 4).forEach((v) => {
      el("line", { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), class: "gridline" }, s);
      text(s, m.l - 8, y(v) + 4, v, { class: "lbl", "text-anchor": "end" });
    });
    // month ticks
    const d = new Date(t0); d.setDate(1); d.setMonth(d.getMonth() + 1);
    const step = W < 560 ? 2 : 1;
    let k = 0;
    while ((d - t0) / 864e5 <= xMax) {
      if (k++ % step === 0) text(s, x((d - t0) / 864e5), H - 8, d.toLocaleDateString("en-CA", { month: "short" }), { class: "lbl", "text-anchor": "middle" });
      d.setMonth(d.getMonth() + 1);
    }
    el("line", { x1: x(0), x2: x(xMax), y1: y(fit(0)), y2: y(fit(xMax)), stroke: "var(--text-muted)", "stroke-width": 1.5, "stroke-dasharray": "5 4" }, s);
    pts.forEach((p) => el("circle", { cx: x(p.x), cy: y(p.y), r: 4, fill: "var(--series-1)", "fill-opacity": 0.35 }, s));
    el("path", { d: pts.map((p, i) => `${i ? "L" : "M"}${x(p.x).toFixed(1)},${y(p.roll).toFixed(1)}`).join(""), fill: "none", stroke: "var(--series-1)", "stroke-width": 2, "stroke-linejoin": "round" }, s);
    const hl = el("circle", { r: 6, fill: "var(--series-1)", stroke: "var(--surface-1)", "stroke-width": 2, opacity: 0 }, s);
    const cross = el("line", { y1: m.t, y2: H - m.b, stroke: "var(--text-muted)", "stroke-width": 1, opacity: 0 }, s);
    s.addEventListener("pointermove", (e) => {
      const [px] = pointer(e, s);
      const dx = x.invert(px);
      let best = pts[0];
      pts.forEach((p) => { if (Math.abs(p.x - dx) < Math.abs(best.x - dx)) best = p; });
      hl.setAttribute("cx", x(best.x)); hl.setAttribute("cy", y(best.y)); hl.setAttribute("opacity", 1);
      cross.setAttribute("x1", x(best.x)); cross.setAttribute("x2", x(best.x)); cross.setAttribute("opacity", 0.6);
      const o = best.s;
      trendTip.show(`<b>${fmtDate(o.date)}</b> · ${NICE.type[o.type]}<br>${spec.title.split(" per")[0].split(" before")[0]}: <b>${best.y}${spec.unit}</b> <span class="m">(avg ${best.roll.toFixed(0)})</span><br><span class="m">${o.approaches} approaches, froze ${o.freezes}×, ${o.hours} h</span>${o.archetype ? `<br><span class="m">Night type: ${o.archetype}</span>` : ""}`, x(best.x), y(best.y));
    });
    s.addEventListener("pointerleave", () => { trendTip.hide(); hl.setAttribute("opacity", 0); cross.setAttribute("opacity", 0); });
  });
  $("trend-seg").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    metric = b.dataset.m;
    $("trend-seg").querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b));
    redrawTrend();
  });

  /* ---------- funnel ---------- */
  const funBox = $("funnel");
  const funTip = tooltip(funBox);
  responsive(funBox, (W) => {
    const rows = D.funnel, rh = 40, H = rows.length * rh + 4, lw = Math.min(150, W * 0.36), m = { l: lw, r: 70 };
    const x = linear(0, 1, m.l, W - m.r);
    const s = svg(funBox, W, H);
    s.setAttribute("aria-label", "Funnel of how far conversations get");
    rows.forEach((r, i) => {
      const yy = i * rh + 8;
      text(s, 0, yy + 17, STAGE_NAMES[i], { class: "lbl" });
      el("rect", { x: m.l, y: yy, width: W - m.r - m.l, height: 24, rx: 4, fill: "var(--surface-2)" }, s);
      const bar = el("rect", { x: m.l, y: yy, width: Math.max(4, x(r.share) - m.l), height: 24, rx: 4, fill: "var(--series-1)" }, s);
      text(s, x(r.share) + 8, yy + 17, pct(r.share), { class: "vlbl" });
      const hit = el("rect", { x: 0, y: yy - 6, width: W, height: rh, fill: "transparent" }, s);
      hit.addEventListener("pointermove", (e) => { const [px, py] = pointer(e, s); funTip.show(`<b>${STAGE_NAMES[i]}</b><br>${r.sets} of ${rows[0].sets} conversations (${pct(r.share, 1)})${i ? `<br><span class="m">${pct(r.sets / rows[i - 1].sets)} of the previous stage</span>` : ""}`, px, py); bar.setAttribute("fill-opacity", 0.8); });
      hit.addEventListener("pointerleave", () => { funTip.hide(); bar.setAttribute("fill-opacity", 1); });
    });
  });

  /* ---------- interval dot plot (shared) ---------- */
  function dotPlot(box, rows, opts) {
    const tip = tooltip(box);
    return responsive(box, (W) => {
      const narrow = W < 520;
      const rh = (opts.rowH || 40) + (narrow ? 16 : 0), lw = narrow ? 8 : Math.min(opts.labelW || 170, W * 0.42), m = { l: lw, r: 16, t: 6, b: 26 };
      const R = typeof rows === "function" ? rows() : rows;
      const H = R.length * rh + m.t + m.b;
      const x = opts.log ? ((sc) => { const f = (v) => sc(Math.log(v)); f.inv = (p) => Math.exp(sc.invert(p)); return f; })(linear(Math.log(opts.lo), Math.log(opts.hi), m.l, W - m.r)) : linear(opts.lo, opts.hi, m.l, W - m.r);
      const s = svg(box, W, H);
      s.setAttribute("aria-label", opts.aria);
      (opts.ticks || ticks(opts.lo, opts.hi, 5)).forEach((v) => {
        el("line", { x1: x(v), x2: x(v), y1: m.t, y2: H - m.b, class: v === opts.ref ? "zero" : "gridline" }, s);
        text(s, x(v), H - 8, opts.tickFmt ? opts.tickFmt(v) : v, { class: "lbl", "text-anchor": "middle" });
      });
      R.forEach((r, i) => {
        const yy = m.t + i * rh + rh / 2 + (narrow ? 8 : 0);
        text(s, 0, narrow ? yy - 14 : yy + 4, r.label, { class: "lbl", style: r.dim ? "opacity:.75" : null });
        const lo = Math.max(opts.lo, r.lo), hi = Math.min(opts.hi, r.hi);
        el("line", { x1: x(lo), x2: x(hi), y1: yy, y2: yy, stroke: r.color || "var(--series-1)", "stroke-width": 2, "stroke-linecap": "round", "stroke-opacity": r.dim ? 0.45 : 1 }, s);
        const dot = el("circle", { cx: x(r.v), cy: yy, r: 6, fill: r.dim ? "var(--surface-1)" : (r.color || "var(--series-1)"), stroke: r.color || "var(--series-1)", "stroke-width": 2 }, s);
        const hit = el("rect", { x: 0, y: yy - rh / 2, width: W, height: rh, fill: "transparent" }, s);
        hit.addEventListener("pointermove", (e) => { const [px, py] = pointer(e, s); tip.show(r.tip, px, py); dot.setAttribute("r", 7.5); });
        hit.addEventListener("pointerleave", () => { tip.hide(); dot.setAttribute("r", 6); });
      });
    });
  }

  /* ---------- conversion ---------- */
  let convBy = "opener";
  const convRows = () => D.conversion[convBy].map((r) => ({
    label: NICE[convBy][r.value], v: r.rate, lo: r.ci_low, hi: r.ci_high,
    tip: `<b>${NICE[convBy][r.value]}</b><br>${pct(r.rate)} swapped numbers<br><span class="m">95% interval ${pct(r.ci_low)}–${pct(r.ci_high)} · ${r.sets} conversations</span>`,
  }));
  const redrawConv = dotPlot($("conv"), convRows, { lo: 0, hi: 0.5, labelW: 130, aria: "Conversion rate by category with intervals", tickFmt: (v) => pct(v), ticks: [0, 0.1, 0.2, 0.3, 0.4, 0.5] });
  $("conv-seg").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    convBy = b.dataset.c;
    $("conv-seg").querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b));
    redrawConv();
  });

  /* ---------- fear ---------- */
  const F = D.fear;
  $("fear").innerHTML = `
    <div class="stat" style="padding:0"><div class="k">How likely the fear felt</div><div class="v">${F.predicted}%</div><div class="d">average guess before going out</div></div>
    <div class="stat" style="padding:0"><div class="k">How often it happened</div><div class="v" style="color:var(--series-3)">${F.actual}%</div><div class="d">across ${F.n} logged fears</div></div>`;
  $("fear-brier").innerHTML = `Brier score (0 is perfect, 0.25 is a coin flip) went from <b>${F.brier_first_half.toFixed(2)}</b> in the first half of the log to <b>${F.brier_second_half.toFixed(2)}</b> in the second. The gut gets better calibrated with reps.`;

  /* ---------- prep habits ---------- */
  const prepRows = D.prep.map((p) => {
    const clear = p.ci_low > 0 || p.ci_high < 0;
    return {
      label: p.habit, v: p.gap, lo: p.ci_low, hi: p.ci_high, dim: !clear,
      tip: `<b>${p.habit}</b> (${p.nights} nights)<br>Starting state ${p.with.toFixed(0)} with vs ${p.without.toFixed(0)} without<br><span class="m">Gap ${p.gap > 0 ? "+" : ""}${p.gap.toFixed(1)}, 90% interval ${p.ci_low.toFixed(1)} to ${p.ci_high.toFixed(1)}</span>`,
    };
  });
  dotPlot($("prep"), prepRows, { lo: -20, hi: 20, ref: 0, labelW: 110, rowH: 34, aria: "Starting state gap by habit", ticks: [-20, -10, 0, 10, 20] });
  $("prep-note").innerHTML = "Filled dots: interval clears zero. The simulator planted effects for meditation, breathwork and warm-up chats only. Cold shower looks bad here by chance: test six habits at 90% and one false alarm is expected.";

  /* ---------- model forest ---------- */
  const M = D.model;
  $("model-sub").textContent = `${M.n_sets} conversations · cross-validated AUC ${M.cv_auc.toFixed(2)} · base rate ${pct(M.base_rate)}`;
  const forestRows = M.effects.map((r) => {
    const clear = r.ci_low > 1 || r.ci_high < 1;
    return {
      label: FEATURE[r.feature], v: r.odds_ratio, lo: r.ci_low, hi: r.ci_high, dim: !clear,
      tip: `<b>${FEATURE[r.feature]}</b><br>${r.odds_ratio.toFixed(2)}× the odds${clear ? "" : " <span class='m'>(not clear yet)</span>"}<br><span class="m">90% interval ${r.ci_low.toFixed(2)}–${r.ci_high.toFixed(2)}</span>`,
    };
  });
  dotPlot($("forest"), forestRows, { log: true, lo: 0.25, hi: 4, ref: 1, labelW: 210, rowH: 34, aria: "Odds ratios with intervals", ticks: [0.25, 0.5, 1, 2, 4], tickFmt: (v) => v + "×" });

  /* ---------- what-if ---------- */
  const form = $("whatif-form");
  const sel = (id, label, opts) => `<div class="field"><label for="${id}">${label}</label><select id="${id}" class="btn" style="width:100%">${Object.entries(opts).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></div>`;
  const rng = (id, label, min, max, step, val) => `<div class="field"><label for="${id}">${label} <output id="${id}-o"></output></label><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"></div>`;
  form.innerHTML =
    sel("wi-opener", "Opener", NICE.opener) +
    sel("wi-group", "Who they're with", NICE.group) +
    sel("wi-type", "Setting", NICE.type) +
    rng("wi-pos", "Conversation # that night", 0, 4, 1, 1) +
    rng("wi-state", "Starting state", 0, 100, 5, 50) +
    rng("wi-months", "Months of practice", 0, 9, 1, 4);
  $("wi-group").value = "two";
  $("wi-opener").value = "indirect";
  const base = M.base_rate;
  $("wi-base").style.left = `calc(${(base * 100).toFixed(1)}% - 1px)`;
  $("wi-base-cap").textContent = `Line marks the average (${pct(base)})`;
  function predict() {
    const c = M.coef, g = (id) => $(id).value;
    const pos = +g("wi-pos"), state = +g("wi-state"), months = +g("wi-months");
    $("wi-pos-o").textContent = pos === 4 ? "5th or later" : ["1st", "2nd", "3rd", "4th"][pos];
    $("wi-state-o").textContent = state;
    $("wi-months-o").textContent = months;
    const z = M.intercept
      + (g("wi-opener") === "direct" ? c.opener_direct : 0) + (g("wi-opener") === "situational" ? c.opener_situational : 0)
      + (g("wi-group") === "solo" ? c.group_solo : 0) + (g("wi-group") === "group" ? c.group_group : 0)
      + (g("wi-type") === "day" ? c.type_day : 0) + (g("wi-type") === "social" ? c.type_social : 0)
      + c.position * pos + c.state_10 * (state - 50) / 10 + c.months_in * months;
    const p = sigmoid(z);
    $("wi-p").textContent = pct(p);
    $("wi-bar").style.width = (p * 100).toFixed(1) + "%";
  }
  form.addEventListener("input", predict);
  predict();

  /* ---------- themes stacked area ---------- */
  const T = Object.assign({}, D.themes);
  // ~8 lessons a month is noisy, so show a centred 3-month rolling share.
  T.share = D.themes.share.map((_, i, all) => {
    const w = all.slice(Math.max(0, i - 1), i + 2);
    const avg = w[0].map((_, j) => w.reduce((a, r) => a + (r[j] || 0), 0) / w.length);
    const tot = avg.reduce((a, b) => a + b, 0) || 1;
    return avg.map((v) => v / tot);
  });
  const COLORS = ["var(--series-1)", "var(--series-2)", "var(--series-3)", "var(--series-4)", "var(--series-5)"];
  // Order layers by when they peak: early themes at the bottom.
  const peak = T.labels.map((_, j) => T.share.reduce((best, row, i) => (row[j] > T.share[best][j] ? i : best), 0));
  const order = T.labels.map((_, j) => j).sort((a, b) => peak[b] - peak[a]);
  $("themes-legend").innerHTML = order.map((j, k) => `<span><i style="background:${COLORS[k]}"></i>${T.terms[j].slice(0, 3).join(" · ")}</span>`).join("");
  // Smooth path through points (cardinal spline, tension 0.5), returned without the leading "M".
  function smooth(P) {
    let d = `${P[0][0].toFixed(1)},${P[0][1].toFixed(1)}`;
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += `C${c1.map((v) => v.toFixed(1))} ${c2.map((v) => v.toFixed(1))} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    return "M" + d;
  }
  const thBox = $("themes-chart");
  const thTip = tooltip(thBox);
  responsive(thBox, (W) => {
    const H = W < 560 ? 240 : 300, m = { l: 36, r: 12, t: 8, b: 28 };
    const n = T.months.length;
    const x = linear(0, n - 1, m.l, W - m.r), y = linear(0, 1, H - m.b, m.t);
    const s = svg(thBox, W, H);
    s.setAttribute("aria-label", "Lesson themes by month, stacked shares");
    [0, 0.25, 0.5, 0.75, 1].forEach((v) => { el("line", { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), class: "gridline" }, s); text(s, m.l - 8, y(v) + 4, pct(v), { class: "lbl", "text-anchor": "end" }); });
    T.months.forEach((mo, i) => { if (W >= 560 || i % 2 === 0) text(s, x(i), H - 8, fmtMonth(mo), { class: "lbl", "text-anchor": "middle" }); });
    const cum = T.months.map(() => 0);
    order.forEach((j, k) => {
      const lo = cum.slice();
      T.share.forEach((row, i) => (cum[i] += row[j] || 0));
      const top = smooth(cum.map((v, i) => [x(i), y(v)]));
      const bot = smooth(lo.map((v, i) => [x(i), y(v)]).reverse());
      el("path", { d: `${top}L${bot.slice(1)}Z`, fill: COLORS[k], "fill-opacity": 0.85, stroke: "var(--surface-1)", "stroke-width": 2, "stroke-linejoin": "round" }, s);
    });
    const cross = el("line", { y1: m.t, y2: H - m.b, stroke: "var(--text-primary)", "stroke-width": 1, opacity: 0 }, s);
    s.addEventListener("pointermove", (e) => {
      const [px, py] = pointer(e, s);
      const i = Math.max(0, Math.min(n - 1, Math.round(x.invert(px))));
      cross.setAttribute("x1", x(i)); cross.setAttribute("x2", x(i)); cross.setAttribute("opacity", 0.5);
      const lines = order.slice().reverse().map((j) => `<span class="m">${T.terms[j].slice(0, 3).join(" · ")}</span> <b>${pct(T.share[i][j] || 0)}</b>`);
      thTip.show(`<b>${new Date(T.months[i] + "T12:00:00").toLocaleDateString("en-CA", { month: "long", year: "numeric" })}</b><br>${lines.join("<br>")}`, x(i), py);
    });
    s.addEventListener("pointerleave", () => { thTip.hide(); cross.setAttribute("opacity", 0); });
  });

  /* ---------- ground truth recovery ---------- */
  const R = D.recovery;
  const feats = Object.keys(R.planted);
  let pick = R.runs.findIndex((r) => r.seed === D.seed);
  if (pick < 0) pick = 0;
  const stats = feats.map((f) => {
    const vals = R.runs.map((r) => r.coef[f]);
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    const sd = Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / (vals.length - 1));
    const truth = R.planted[f];
    const right = truth ? vals.filter((v) => Math.sign(v) === Math.sign(truth)).length / vals.length : vals.filter((v) => Math.abs(v) < 0.4).length / vals.length;
    return { f, truth, mean, sd, right };
  });
  const aucMean = R.runs.reduce((a, r) => a + r.auc, 0) / R.runs.length;
  $("rec-table").innerHTML = `<table><thead><tr><th>Effect</th><th>Planted</th><th>Mean estimate</th><th>Spread (sd)</th><th>Right direction</th></tr></thead><tbody>${stats.map((r) => `<tr><td>${FEATURE[r.f]}</td><td>${r.truth.toFixed(2)}</td><td>${r.mean.toFixed(2)}</td><td>${r.sd.toFixed(2)}</td><td>${r.truth ? pct(r.right) : pct(r.right) + " near zero"}</td></tr>`).join("")}</tbody></table>`;
  const recBox = $("recovery");
  const recTip = tooltip(recBox);
  function recSub() {
    const run = R.runs[pick];
    const ok = feats.filter((f) => R.planted[f] && Math.sign(run.coef[f]) === Math.sign(R.planted[f])).length;
    const total = feats.filter((f) => R.planted[f]).length;
    $("rec-sub").textContent = `Person #${pick + 1} of ${R.runs.length}: ${ok} of ${total} planted effects point the right way, AUC ${run.auc.toFixed(2)}. Average AUC over all 40: ${aucMean.toFixed(2)}.`;
  }
  const redrawRec = responsive(recBox, (W) => {
    const narrow = W < 560;
    const rh = narrow ? 56 : 38, lw = narrow ? 8 : Math.min(230, W * 0.42), m = { l: lw, r: 52, t: 6, b: 26 };
    const H = feats.length * rh + m.t + m.b;
    const x = linear(-1.5, 2, m.l, W - m.r);
    const s = svg(recBox, W, H);
    s.setAttribute("aria-label", "Planted versus recovered effects across 40 simulated people");
    (narrow ? [-1, 0, 1, 2] : [-1, -0.5, 0, 0.5, 1, 1.5, 2]).forEach((v) => { el("line", { x1: x(v), x2: x(v), y1: m.t, y2: H - m.b, class: v === 0 ? "zero" : "gridline" }, s); text(s, x(v), H - 8, v, { class: "lbl", "text-anchor": "middle" }); });
    text(s, W - m.r + 8, m.t + 10, "right way", { class: "lbl" });
    stats.forEach((st, i) => {
      const yy = m.t + i * rh + rh / 2 + (narrow ? 12 : 4);
      text(s, 0, narrow ? yy - 20 : yy + 4, FEATURE[st.f], { class: "lbl" });
      R.runs.forEach((run, k) => {
        const v = Math.max(-1.5, Math.min(2, run.coef[st.f]));
        const jit = ((k * 37) % 11 - 5) * 1.3;
        el("circle", { cx: x(v), cy: yy + jit, r: 3.5, fill: "var(--series-1)", "fill-opacity": 0.35 }, s);
      });
      el("line", { x1: x(st.truth), x2: x(st.truth), y1: yy - 13, y2: yy + 13, stroke: "var(--planted)", "stroke-width": 3, "stroke-linecap": "round" }, s);
      const cur = R.runs[pick].coef[st.f];
      el("circle", { cx: x(Math.max(-1.5, Math.min(2, cur))), cy: yy, r: 6.5, fill: "var(--series-2)", stroke: "var(--surface-1)", "stroke-width": 2 }, s);
      text(s, W - m.r + 8, yy + 4, st.truth ? pct(st.right) : "–", { class: "vlbl" });
      const hit = el("rect", { x: 0, y: yy - rh / 2, width: W, height: rh, fill: "transparent" }, s);
      hit.addEventListener("pointermove", (e) => {
        const [px, py] = pointer(e, s);
        recTip.show(`<b>${FEATURE[st.f]}</b><br>Planted: <b>${st.truth.toFixed(2)}</b>${st.truth ? "" : " (no effect)"}<br>This person: <b>${cur.toFixed(2)}</b><br><span class="m">All 40: mean ${st.mean.toFixed(2)}, sd ${st.sd.toFixed(2)}${st.truth ? `, right way ${pct(st.right)}` : ""}</span>`, px, py);
      });
      hit.addEventListener("pointerleave", () => recTip.hide());
    });
  });
  recSub();
  $("rec-next").addEventListener("click", () => { pick = (pick + 1 + Math.floor(Math.random() * (R.runs.length - 1))) % R.runs.length; recSub(); redrawRec(); });
})();
