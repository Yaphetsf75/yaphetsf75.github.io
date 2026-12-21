/* Tiny SVG chart helpers. No dependencies. */
(function () {
  const NS = "http://www.w3.org/2000/svg";

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs || {}) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  function text(parent, x, y, str, attrs) {
    const t = el("text", Object.assign({ x, y }, attrs || {}), parent);
    t.textContent = str;
    return t;
  }

  function linear(d0, d1, r0, r1) {
    const f = (v) => r0 + ((v - d0) / (d1 - d0 || 1)) * (r1 - r0);
    f.invert = (p) => d0 + ((p - r0) / (r1 - r0 || 1)) * (d1 - d0);
    f.domain = [d0, d1];
    return f;
  }

  function ticks(lo, hi, n) {
    const span = hi - lo;
    const step0 = span / Math.max(1, n);
    const mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const err = step0 / mag;
    const step = (err >= 7.5 ? 10 : err >= 3.5 ? 5 : err >= 1.5 ? 2 : 1) * mag;
    const out = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(10));
    return out;
  }

  // Root svg sized to the container width; redraws on resize.
  function responsive(container, draw) {
    let last = 0;
    const render = () => {
      const w = Math.round(container.clientWidth);
      if (!w || w === last) return;
      last = w;
      container.querySelectorAll("svg").forEach((s) => s.remove());
      draw(w);
    };
    const redraw = () => { last = 0; render(); };
    new ResizeObserver(render).observe(container);
    render();
    return redraw;
  }

  function svg(container, w, h) {
    return el("svg", { viewBox: `0 0 ${w} ${h}`, width: w, height: h, role: "img" }, container);
  }

  // One tooltip per chart container.
  function tooltip(container) {
    let t = container.querySelector(".tip");
    if (!t) { t = document.createElement("div"); t.className = "tip"; container.appendChild(t); }
    return {
      show(html, x, y) {
        t.innerHTML = html;
        t.style.opacity = 1;
        const cw = container.clientWidth, tw = t.offsetWidth, th = t.offsetHeight;
        let left = x + 14;
        if (left + tw > cw) left = x - tw - 14;
        t.style.left = Math.max(0, left) + "px";
        t.style.top = Math.max(0, y - th - 10) + "px";
      },
      hide() { t.style.opacity = 0; },
    };
  }

  // Pointer position in svg user units (svg is drawn 1:1 with its viewBox).
  function pointer(evt, svgEl) {
    const r = svgEl.getBoundingClientRect();
    return [evt.clientX - r.left, evt.clientY - r.top];
  }

  const pct = (v, d = 0) => (v * 100).toFixed(d) + "%";
  const fmtDate = (s) => new Date(s + "T12:00:00").toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" });
  const fmtMonth = (s) => new Date(s + "T12:00:00").toLocaleDateString("en-CA", { month: "short" });

  window.Charts = { el, text, linear, ticks, responsive, svg, tooltip, pointer, pct, fmtDate, fmtMonth };
})();
