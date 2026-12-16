/* Wiedergabe: skaliert die Bühne, nutzt die Tonspur als Taktgeber.
 * Fehlt die Tonspur, läuft die Präsentation stumm mit einer internen Uhr. */
(function () {
  const stage = document.getElementById("stage");
  function fit() {
    const s = Math.min(innerWidth / 1920, innerHeight / 1080);
    stage.style.transform = `translate(-50%, -50%) scale(${s})`;
    stage.style.transformOrigin = "center center";
  }
  addEventListener("resize", fit); fit();

  const params = new URLSearchParams(location.search);
  if (params.has("record")) { document.body.classList.add("record"); window.renderAt(0); return; }

  const audio = document.getElementById("audio");
  const ui = document.getElementById("ui");
  const seek = document.getElementById("seek");
  const timeEl = document.getElementById("time");
  const playBtn = document.getElementById("play");
  const total = window.TOTAL;
  seek.max = total;

  let useAudio = true, playing = false, t0 = 0, base = 0;
  audio.addEventListener("error", () => { useAudio = false; });

  const now = () => {
    if (useAudio) return audio.currentTime;
    return playing ? base + (performance.now() - t0) / 1000 : base;
  };
  function setTime(t) {
    t = Math.max(0, Math.min(total, t));
    if (useAudio) { try { audio.currentTime = t; } catch (e) {} }
    base = t; t0 = performance.now();
    window.renderAt(t);
  }
  function play() {
    playing = true; t0 = performance.now();
    if (useAudio) audio.play().catch(() => { useAudio = false; base = audio.currentTime || base; t0 = performance.now(); });
    playBtn.textContent = "⏸";
  }
  function pause() {
    base = now(); playing = false;
    if (useAudio) audio.pause();
    playBtn.textContent = "▶";
  }
  const toggle = () => (playing ? pause() : (now() >= total - 0.05 && setTime(0), play()));
  const mmss = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, "0")}`;
  const starts = window.slideStarts;
  const cur = () => { const t = now() + 0.3; let i = 0; starts.forEach((s, k) => { if (t >= s) i = k; }); return i; };

  document.getElementById("prev").onclick = () => setTime(starts[Math.max(0, cur() - 1)]);
  document.getElementById("next").onclick = () => setTime(starts[Math.min(starts.length - 1, cur() + 1)]);
  playBtn.onclick = toggle;
  document.getElementById("fs").onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());
  seek.oninput = () => setTime(parseFloat(seek.value));
  document.getElementById("start").onclick = (e) => { e.currentTarget.remove(); setTime(0); play(); };
  addEventListener("keydown", (e) => {
    if (e.code === "Space") { e.preventDefault(); document.getElementById("start")?.remove(); toggle(); }
    if (e.code === "ArrowRight") document.getElementById("next").click();
    if (e.code === "ArrowLeft") document.getElementById("prev").click();
    if (e.code === "KeyF") document.getElementById("fs").click();
  });
  let hideT;
  addEventListener("pointermove", () => { ui.classList.add("show"); clearTimeout(hideT); hideT = setTimeout(() => ui.classList.remove("show"), 2000); });

  function loop() {
    let t = now();
    if (!useAudio && playing && t >= total) { t = total; pause(); }
    if (useAudio && audio.ended) playBtn.textContent = "▶";
    window.renderAt(t);
    seek.value = t; timeEl.textContent = `${mmss(t)} / ${mmss(total)}`;
    requestAnimationFrame(loop);
  }
  setTime(0); loop();
})();
