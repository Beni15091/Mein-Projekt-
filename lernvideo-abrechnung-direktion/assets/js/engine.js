/* Zeitgesteuerte Animations-Engine.
 * Alles, was man sieht, ist eine reine Funktion der Zeit: renderAt(t).
 * Dadurch laufen Live-Wiedergabe (Ton als Taktgeber) und Video-Export bildgenau gleich.
 *
 * Attribute an Elementen innerhalb einer .slide:
 *   data-cue="2"     erscheint, wenn Sprechabschnitt 2 der Folie beginnt
 *   data-at="0.3"    alternativ: feste Zeit (s) ab Folienbeginn
 *   data-d="0.4"     zusätzliche Verzögerung
 *   data-fx="up|down|left|right|fade|pop|zoom|drawx|drawy|none"
 *   data-dur="0.6"   Dauer der Einblendung
 *   data-out="3"     blendet bei Cue 3 wieder aus (data-outd = Verzögerung)
 *   data-pulse       kurzes „Aufpulsen“ nach dem Erscheinen
 *   data-count="1200" Zahl zählt von 0 hoch (Format 1.200)
 *   data-on="2"      setzt Klasse .on ab Cue 2 (für Hervorhebungen)
 */
(function () {
  const T = window.TIMING;
  const FADE = 0.5;
  const fmt = new Intl.NumberFormat("de-DE");
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const easeOut = (p) => 1 - Math.pow(1 - p, 3);
  const easeBack = (p) => { const c = 1.6; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); };
  const easeInOut = (p) => (p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

  const slides = [...document.querySelectorAll(".slide")];
  const progress = document.querySelectorAll(".footer .bar b");

  function cueTime(si, el, attr, dAttr) {
    const v = el.getAttribute(attr);
    const cues = T.slides[si].cues;
    let t = 0;
    if (attr === "data-cue" && el.hasAttribute("data-at")) t = parseFloat(el.dataset.at);
    else if (v !== null) t = cues[Math.min(cues.length - 1, parseInt(v, 10))];
    return t + parseFloat(el.getAttribute(dAttr) || 0);
  }

  // Elemente vorbereiten
  const items = slides.map((s, si) => {
    const list = [];
    s.querySelectorAll("[data-cue],[data-at]").forEach((el) => {
      list.push({
        el, fx: el.dataset.fx || "up", dur: parseFloat(el.dataset.dur || (el.dataset.fx && el.dataset.fx.startsWith("draw") ? 0.7 : 0.6)),
        t: cueTime(si, el, "data-cue", "data-d"),
        out: el.hasAttribute("data-out") ? cueTime(si, el, "data-out", "data-outd") : null,
        pulse: el.hasAttribute("data-pulse"),
      });
    });
    const counts = [...s.querySelectorAll("[data-count]")].map((el) => {
      const host = el.closest("[data-cue],[data-at]");
      const own = el.hasAttribute("data-cue") || el.hasAttribute("data-at");
      return { el, v: parseFloat(el.dataset.count), t: (own || !host ? cueTime(si, el, "data-cue", "data-d") : cueTime(si, host, "data-cue", "data-d")) + parseFloat(el.dataset.cd || 0.1), dur: parseFloat(el.dataset.cdur || 0.9) };
    });
    const ons = [...s.querySelectorAll("[data-on]")].map((el) => ({ el, t: cueTime(si, el, "data-on", "data-ond") }));
    return { list, counts, ons };
  });

  function styleFor(it, local) {
    let p = clamp((local - it.t) / it.dur);
    let o = 1, tr = "";
    const e = easeOut(p);
    switch (it.fx) {
      case "up": o = e; tr = `translateY(${(1 - e) * 40}px)`; break;
      case "down": o = e; tr = `translateY(${(e - 1) * 40}px)`; break;
      case "left": o = e; tr = `translateX(${(e - 1) * 60}px)`; break;
      case "right": o = e; tr = `translateX(${(1 - e) * 60}px)`; break;
      case "fade": o = e; break;
      case "pop": o = clamp(p * 2.5); tr = `scale(${0.6 + 0.4 * easeBack(p)})`; break;
      case "zoom": o = e; tr = `scale(${0.9 + 0.1 * e})`; break;
      case "drawx": o = p > 0 ? 1 : 0; tr = `scaleX(${easeInOut(p)})`; break;
      case "drawy": o = p > 0 ? 1 : 0; tr = `scaleY(${easeInOut(p)})`; break;
      case "none": o = p > 0 ? 1 : 0; break;
    }
    if (it.pulse) {
      const q = clamp((local - it.t - it.dur) / 0.7);
      if (q > 0 && q < 1) tr += ` scale(${1 + 0.07 * Math.sin(Math.PI * q)})`;
    }
    if (it.out !== null) {
      const po = easeOut(clamp((local - it.out) / 0.45));
      o *= 1 - po;
      if (po > 0) tr += ` translateY(${-24 * po}px)`;
    }
    const rot = it.el.dataset.rot; // Grunddrehung beibehalten (z. B. Durchstreichen)
    if (rot) tr = `rotate(${rot}deg) ` + tr;
    return [o, tr];
  }

  // Hintergrund
  const blobs = [...document.querySelectorAll(".bg-blob")];

  function renderAt(t) {
    t = clamp(t, 0, T.total);
    blobs.forEach((b, i) => {
      const k = i + 1;
      b.style.transform = `translate(${Math.sin(t * 0.11 * k + k) * 90}px, ${Math.cos(t * 0.08 * k + 2 * k) * 70}px)`;
    });
    progress.forEach((b) => (b.style.width = (t / T.total) * 100 + "%"));

    slides.forEach((s, si) => {
      const st = T.slides[si];
      const local = t - st.start;
      const end = st.dur;
      let o;
      if (local < 0) o = 0;
      else if (local < FADE && si > 0) o = easeOut(local / FADE);
      else if (local < end || si === slides.length - 1) o = 1;
      else o = 1 - clamp((local - end) / FADE);
      if (o <= 0) { if (s.style.display !== "none") s.style.display = "none"; return; }
      s.style.display = "";
      s.style.opacity = o;
      const scale = local < FADE && si > 0 ? 0.985 + 0.015 * easeOut(local / FADE) : 1;
      s.style.transform = scale !== 1 ? `scale(${scale})` : "";
      const lt = Math.min(local, end + FADE);
      const I = items[si];
      I.list.forEach((it) => { const [oo, tr] = styleFor(it, lt); it.el.style.opacity = oo; it.el.style.transform = tr; });
      I.counts.forEach((c) => {
        const p = easeOut(clamp((lt - c.t) / c.dur));
        c.el.textContent = fmt.format(Math.round(c.v * p));
      });
      I.ons.forEach((c) => c.el.classList.toggle("on", lt >= c.t));
    });
  }

  window.renderAt = renderAt;
  window.TOTAL = T.total;
  window.slideStarts = T.slides.map((s) => s.start);
})();
