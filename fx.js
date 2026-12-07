/* Visual effects: particle globe, intelligence radar, scroll reveals, card glow. No dependencies. */
(function () {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const TAU = Math.PI * 2;

  /* ---------- reveals ---------- */
  const rv = document.querySelectorAll(".rv");
  if (reduce || !("IntersectionObserver" in window)) rv.forEach(e => e.classList.add("in"));
  else {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .12, rootMargin: "0px 0px -6% 0px" });
    rv.forEach(e => io.observe(e));
  }
  // philosophy lines light up as they cross the viewport centre
  const lines = [...document.querySelectorAll(".philo li")];
  if (lines.length && "IntersectionObserver" in window && !reduce) {
    const po = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle("lit", e.isIntersecting)), { rootMargin: "-42% 0px -42% 0px" });
    lines.forEach(l => po.observe(l));
  }
  // cursor-follow glow on cards
  document.querySelectorAll(".card").forEach(c => c.addEventListener("pointermove", e => {
    const r = c.getBoundingClientRect();
    c.style.setProperty("--mx", (e.clientX - r.left) + "px"); c.style.setProperty("--my", (e.clientY - r.top) + "px");
  }));

  /* ---------- helpers ---------- */
  function setup(canvas) {
    const ctx = canvas.getContext("2d");
    const st = { ctx, w: 0, h: 0 };
    const fit = () => { const r = canvas.getBoundingClientRect(); st.w = r.width; st.h = r.height; canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    fit(); addEventListener("resize", fit);
    st.visible = true;
    if ("IntersectionObserver" in window && !/[?&]shot/.test(location.search)) new IntersectionObserver(es => { st.visible = es[0].isIntersecting; }).observe(canvas);
    return st;
  }
  function loop(st, draw) {
    let t0 = performance.now();
    function f(t) { if (st.visible && !document.hidden) draw(st.ctx, st.w, st.h, (t - t0) / 1000); if (!reduce) requestAnimationFrame(f); }
    if (reduce) draw(st.ctx, st.w, st.h, 6); else requestAnimationFrame(f);
  }
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  /* ---------- particle globe ---------- */
  const gc = document.getElementById("globe");
  if (gc) {
    const g = setup(gc);
    const N = innerWidth < 760 ? 1100 : 2000, pts = [];
    const ga = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) { const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = ga * i; pts.push({ x: Math.cos(th) * r, y, z: Math.sin(th) * r, s: 1 + rnd() * 1.3 }); }
    // network nodes + links
    const nodes = []; for (let i = 0; i < 26; i++) nodes.push(pts[Math.floor(rnd() * N)]);
    const links = []; nodes.forEach((a, i) => { const d = nodes.map((b, j) => [j, (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2]).filter(x => x[0] !== i).sort((p, q) => p[1] - q[1]); links.push([i, d[0][0]], [i, d[1][0]]); });
    let mx = 0, my = 0; addEventListener("pointermove", e => { mx = (e.clientX / innerWidth - .5); my = (e.clientY / innerHeight - .5); });
    const tilt = .38;
    loop(g, (ctx, w, h, t) => {
      ctx.clearRect(0, 0, w, h);
      const R = Math.min(w, h) * .36, cx = w / 2, cy = h / 2, ry = t * .16 + mx * .5, rx = tilt + my * .25;
      const cyy = Math.cos(ry), syy = Math.sin(ry), cxx = Math.cos(rx), sxx = Math.sin(rx);
      const proj = p => { let x = p.x * cyy + p.z * syy, z = -p.x * syy + p.z * cyy, y = p.y * cxx - z * sxx; z = p.y * sxx + z * cxx; const k = 1 / (1 - z * .18); return { x: cx + x * R * k, y: cy + y * R * k, z, k }; };
      // glow
      const gr = ctx.createRadialGradient(cx, cy, R * .6, cx, cy, R * 1.35);
      gr.addColorStop(0, "rgba(99,102,241,.16)"); gr.addColorStop(.7, "rgba(34,211,238,.07)"); gr.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.strokeStyle = "rgba(167,139,250,.28)"; ctx.lineWidth = 1; ctx.stroke();
      // points
      for (const p of pts) {
        const q = proj(p), a = (q.z + 1) / 2;
        ctx.globalAlpha = .12 + a * .85;
        ctx.fillStyle = a > .55 ? "#a5f3fc" : "#a78bfa";
        const s = p.s * q.k * (.6 + a * .9); ctx.fillRect(q.x - s / 2, q.y - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
      // links as arcs lifted off the surface + travelling pulse
      ctx.lineWidth = 1;
      links.forEach(([i, j], n) => {
        const A = nodes[i], B = nodes[j], steps = 18; let prev = null; ctx.beginPath(); let vis = false;
        for (let s = 0; s <= steps; s++) {
          const u = s / steps; let x = A.x + (B.x - A.x) * u, y = A.y + (B.y - A.y) * u, z = A.z + (B.z - A.z) * u;
          const l = Math.hypot(x, y, z) || 1, lift = 1 + .22 * Math.sin(Math.PI * u); x = x / l * lift; y = y / l * lift; z = z / l * lift;
          const q = proj({ x, y, z }); if (q.z > -.1) vis = true; s ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y);
        }
        if (vis) { ctx.strokeStyle = "rgba(103,232,249,.38)"; ctx.stroke(); }
        const u = ((t * .22 + n * .137) % 1); let x = A.x + (B.x - A.x) * u, y = A.y + (B.y - A.y) * u, z = A.z + (B.z - A.z) * u;
        const l = Math.hypot(x, y, z) || 1, lift = 1 + .22 * Math.sin(Math.PI * u); const q = proj({ x: x / l * lift, y: y / l * lift, z: z / l * lift });
        if (q.z > -.1) { ctx.fillStyle = "#fff"; ctx.shadowColor = "#67e8f9"; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(q.x, q.y, 1.8, 0, TAU); ctx.fill(); ctx.shadowBlur = 0; }
      });
      // nodes
      nodes.forEach((p, i) => { const q = proj(p); if (q.z < -.05) return; const pulse = (Math.sin(t * 2 + i) + 1) / 2;
        ctx.fillStyle = "#fff"; ctx.shadowColor = "#a78bfa"; ctx.shadowBlur = 14; ctx.beginPath(); ctx.arc(q.x, q.y, 2.6, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
        ctx.strokeStyle = "rgba(167,139,250," + (.55 - pulse * .5) + ")"; ctx.beginPath(); ctx.arc(q.x, q.y, 4 + pulse * 12, 0, TAU); ctx.stroke(); });
    });
  }

  /* ---------- intelligence radar ---------- */
  const rc = document.getElementById("radar");
  if (rc) {
    const r = setup(rc), labels = [...document.querySelectorAll("#chips li")].filter(l => !l.classList.contains("plus"));
    const scan = document.getElementById("scan");
    const blips = labels.map((l, i) => ({ a: (i / labels.length) * TAU + (rnd() - .5) * .12, d: .22 + rnd() * .68, el: l, hit: -9, name: l.textContent.replace(/&amp;/g, "&") }));
    let lastLit = null;
    loop(r, (ctx, w, h, t) => {
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 8, sweep = reduce ? 4.1 : (t * .9) % TAU;
      // rings
      ctx.lineWidth = 1;
      for (let i = 1; i <= 4; i++) { ctx.beginPath(); ctx.arc(cx, cy, R * i / 4, 0, TAU); ctx.strokeStyle = "rgba(167,139,250," + (i === 4 ? .45 : .2) + ")"; ctx.stroke(); }
      ctx.strokeStyle = "rgba(103,232,249,.14)";
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.stroke(); }
      // tick marks
      ctx.strokeStyle = "rgba(255,255,255,.25)";
      for (let i = 0; i < 120; i++) { const a = i / 120 * TAU, l = i % 10 === 0 ? 10 : 4; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.lineTo(cx + Math.cos(a) * (R - l), cy + Math.sin(a) * (R - l)); ctx.stroke(); }
      // sweep wedge
      if (ctx.createConicGradient) {
        const cg = ctx.createConicGradient(sweep - 1.1, cx, cy);
        cg.addColorStop(0, "rgba(34,211,238,0)"); cg.addColorStop(.17, "rgba(34,211,238,.38)"); cg.addColorStop(.1745, "rgba(34,211,238,0)"); cg.addColorStop(1, "rgba(34,211,238,0)");
        ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
      }
      ctx.strokeStyle = "rgba(165,243,252,.95)"; ctx.lineWidth = 2; ctx.shadowColor = "#22d3ee"; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(sweep) * R, cy + Math.sin(sweep) * R); ctx.stroke(); ctx.shadowBlur = 0;
      // blips
      blips.forEach(b => {
        let diff = (sweep - b.a) % TAU; if (diff < 0) diff += TAU;
        if (diff < .08 && t - b.hit > 1) { b.hit = t; if (scan) scan.textContent = b.name; if (lastLit) lastLit.classList.remove("hot"); b.el.classList.add("hot"); lastLit = b.el; }
        const age = reduce ? .5 : Math.max(0, 1 - diff / 2.6), x = cx + Math.cos(b.a) * b.d * R, y = cy + Math.sin(b.a) * b.d * R;
        ctx.fillStyle = "rgba(255,255,255," + (.35 + age * .65) + ")"; ctx.shadowColor = "#a78bfa"; ctx.shadowBlur = 6 + age * 18;
        ctx.beginPath(); ctx.arc(x, y, 2.2 + age * 2.6, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
        if (age > .55) { ctx.strokeStyle = "rgba(103,232,249," + (age - .4) + ")"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 6 + (1 - age) * 26, 0, TAU); ctx.stroke(); }
      });
      // centre
      ctx.fillStyle = "#fff"; ctx.shadowColor = "#67e8f9"; ctx.shadowBlur = 20; ctx.beginPath(); ctx.arc(cx, cy, 3.5, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
    });
  }
})();
