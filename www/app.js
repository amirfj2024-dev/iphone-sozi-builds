/* ==========================================================
   Қуръон ва Табиат — мантиқи барнома
   ========================================================== */
(function () {
  "use strict";

  const { RECITERS, SURAHS, BOOKS } = window.QT;
  document.querySelectorAll(".tab-panel").forEach((p) => {
    const w = document.createElement("div");
    w.className = "panel-inner";
    while (p.firstChild) w.appendChild(p.firstChild);
    p.appendChild(w);
  });
  const IS_ANDROID = typeof window.AndroidApp !== "undefined";
  const IS_IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (IS_IOS) document.documentElement.classList.add("ios");
  // iPhone / web: install as an app and work offline
  if ("serviceWorker" in navigator && !IS_ANDROID && /^https?:$/.test(location.protocol)) {
    window.addEventListener("load", () => { navigator.serviceWorker.register("sw.js").catch(() => {}); });
  }
  const $ = (id) => document.getElementById(id);

  // ---------- Helpers ----------
  const storage = {
    get(k, fallback) {
      try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
    },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  function ico(name, cls) { return `<svg${cls ? ` class="${cls}"` : ""}><use href="#i-${name}"/></svg>`; }
  function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function showToast(msg) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => t.classList.remove("show"), 2600);
  }
  function fillRange(el) {
    const min = parseFloat(el.min) || 0, max = parseFloat(el.max) || 100;
    const v = ((parseFloat(el.value) - min) / (max - min)) * 100;
    el.style.setProperty("--p", (isFinite(v) ? v : 0) + "%");
  }
  document.addEventListener("input", (e) => { if (e.target.type === "range") fillRange(e.target); });

  // ---------- Scenes ----------
  const SCENES = [
    { id: "win", emo: "🌧", name: "Тиреза ва борон", sub: "Видеои шумо", local: "videos/bg1.mp4", bg: "linear-gradient(170deg, #1a2a33, #0a1014)", moon: false },
    { id: "masjid", emo: "🕌", name: "Масҷид — равшан", sub: "Видеои шумо", local: "videos/bg2.mp4", bg: "linear-gradient(170deg, #2a3442, #0d1218)", moon: false },
    { id: "masjid2", emo: "🌙", name: "Масҷид — шаб", sub: "Видеои шумо", local: "videos/bg3.mp4", bg: "linear-gradient(170deg, #1b2430, #080c10)", moon: false },
    { id: "sea", emo: "🌊", name: "Баҳр", sub: "Видеои зинда", video: "sea", bg: "linear-gradient(160deg, #0b4a6b 0%, #06263a 60%, #031420 100%)", moon: false },
    { id: "makkah", emo: "🕋", name: "Макка", sub: "Шаби боронӣ", bg: "radial-gradient(ellipse at 70% 8%, rgba(255,214,150,0.22), transparent 38%), radial-gradient(circle at 50% 30%, #1f3a44, #071216 72%)", moon: true },
    { id: "madinah", emo: "🕌", name: "Мадина", sub: "Ором ва сабз", bg: "radial-gradient(ellipse at 70% 8%, rgba(190,255,220,0.16), transparent 40%), radial-gradient(circle at 50% 30%, #0f4a3f, #04140f 72%)", moon: true },
    { id: "forest", emo: "🌲", name: "Ҷангали туман", sub: "Субҳи хунук", bg: "linear-gradient(170deg, #22403a 0%, #0d1d1a 55%, #060d0c 100%)", moon: false },
    { id: "river", emo: "🌊", name: "Дарёи ором", sub: "Оби кабуд", bg: "radial-gradient(ellipse at 30% 10%, rgba(140,210,255,0.16), transparent 45%), linear-gradient(165deg, #0c3f5c 0%, #071a29 70%)", moon: true },
    { id: "desert", emo: "🌙", name: "Биёбони шаб", sub: "Ситораҳо", bg: "radial-gradient(ellipse at 70% 8%, rgba(255,214,150,0.25), transparent 40%), linear-gradient(180deg, #1c1830 0%, #2d2140 45%, #4a3424 100%)", moon: true },
    { id: "ruby", emo: "🌹", name: "Ёқути шабона", sub: "Гарм ва нарм", bg: "linear-gradient(140deg, #4a0b1f 0%, #1f0a14 60%, #09060a 100%)", moon: false }
  ];
  const ACCENTS = [["#d9b26a", "#a8772c"], ["#34d399", "#0f766e"], ["#38bdf8", "#1d4ed8"], ["#fb7185", "#9f1239"], ["#a78bfa", "#5b21b6"]];

  // ---------- State ----------
  const state = {
    reciterId: storage.get("qt_reciter", "afasy"),
    surahNum: storage.get("qt_surah", 1),
    filter: "all",
    repeat: false,
    sleepTimer: null,
    customTracks: storage.get("qt_custom_tracks", []).filter((t) => t && (t.hasBlob || (t.url && !String(t.url).startsWith("blob:")))),
    savedKeys: storage.get("qt_saved_keys", []),
    stats: storage.get("qt_stats", { date: new Date().toDateString(), seconds: 0, surahs: 0, streak: 1 }),
    theme: storage.get("qt_theme", "dark"),
    scene: storage.get("qt_scene6", "masjid2"),
    vibe: storage.get("qt_vibe", true),
    btnShape: storage.get("qt_btnshape", "square"),
    anim: storage.get("qt_anim", true),
    accent: storage.get("qt_accent2", 0),
    rainCount: storage.get("qt_rain5", 0),
    photos: storage.get("qt_rphoto", {}),
    sleepEnd: 0,
    readerFont: storage.get("qt_rfont", 18),
    readerMode: storage.get("qt_rmode", "night"),
    ttsRate: storage.get("qt_rate", 0.9),
    ttsLang: storage.get("qt_tlang", "ru-RU"),
    bookProg: storage.get("qt_book_prog", {}),
    everPlayed: false
  };
  if (state.stats.date !== new Date().toDateString()) {
    state.stats = { date: new Date().toDateString(), seconds: 0, surahs: 0, streak: (state.stats.streak || 1) + 1 };
    storage.set("qt_stats", state.stats);
  }

  // ---------- IndexedDB (offline audio) ----------
  let dbPromise = null;
  function getDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve) => {
      try {
        const req = indexedDB.open("QuranTabiatDB", 1);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains("tracks")) db.createObjectStore("tracks");
        };
        req.onsuccess = (e) => resolve(e.target.result);
        req.onerror = () => resolve(null);
      } catch (e) { resolve(null); }
    });
    return dbPromise;
  }
  async function saveOfflineBlob(key, blob) {
    const db = await getDB();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction("tracks", "readwrite");
        tx.objectStore("tracks").put(blob, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
      } catch (e) { resolve(false); }
    });
  }
  async function loadOfflineBlob(key) {
    const db = await getDB();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const req = db.transaction("tracks", "readonly").objectStore("tracks").get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      } catch (e) { resolve(null); }
    });
  }
  async function deleteOfflineBlob(key) {
    const db = await getDB();
    if (!db) return;
    try { db.transaction("tracks", "readwrite").objectStore("tracks").delete(key); } catch (e) {}
  }

  // ---------- Player ----------
  const audio = $("quran-audio");
  const playBtn = $("btn-play");
  const miniPlayBtn = $("mini-play");
  const seekBar = $("seek-bar");
  const heroSphere = $("hero-sphere");
  const heroRing = document.querySelector(".hero-ring");
  let currentObjUrl = null;

  (function buildRingStars() {
    const g = $("hero-ring-stars");
    let html = "";
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI / 4) * i - Math.PI / 2;
      const x = 110 + 104 * Math.cos(a), y = 110 + 104 * Math.sin(a);
      html += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${i * 45})"><rect x="-3.5" y="-3.5" width="7" height="7" fill="#0b1517" stroke="url(#goldGrad)" stroke-width="1.2" transform="rotate(45)"/></g>`;
    }
    g.innerHTML = html;
  })();

  function pad3(n) { return String(n).padStart(3, "0"); }
  function fmtTime(s) {
    if (!isFinite(s) || s < 0) return "00:00";
    return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(Math.floor(s % 60)).padStart(2, "0");
  }
  function setHeroAvatar(src) { /* the centre shows the Quran; no picture behind it */ }
  function avatarOf(r) { return state.photos[r.id] || r.avatar; }
  function getCurrentReciter() { return RECITERS.find((r) => r.id === state.reciterId) || RECITERS[0]; }
  function getSurahUrl(reciter, num) { return reciter.base + pad3(num) + ".mp3"; }
  function setSrc(url, isObj) {
    if (currentObjUrl) { try { URL.revokeObjectURL(currentObjUrl); } catch (e) {} currentObjUrl = null; }
    if (isObj) currentObjUrl = url;
    audio.src = url;
  }
  function updateDlBtn() {
    const key = getCurrentReciter().id + "_" + pad3(state.surahNum);
    const b = $("btn-dl-cur");
    if (downloading.has(key)) { b.classList.add("busy"); b.innerHTML = ringHtml(downloading.get(key)); return; }
    b.classList.remove("busy");
    const saved = state.savedKeys.includes(key);
    b.classList.toggle("saved", saved);
    b.innerHTML = ico(saved ? "check" : "download");
  }

  async function loadAndPlay(num, autoPlay = true, customTrack = null) {
    const rec = getCurrentReciter();
    if (customTrack) {
      $("now-ar").textContent = "تلاوة خاصة";
      $("now-tg").textContent = customTrack.title;
      $("now-reciter").textContent = customTrack.reciter;
      $("mini-title").textContent = customTrack.title;
      $("mini-sub").textContent = customTrack.reciter;
      let url = customTrack.url;
      if (customTrack.hasBlob) {
        const blob = await loadOfflineBlob("custom_" + customTrack.id);
        if (!blob) { showToast("Файл ёфт нашуд — дубора илова кунед"); return; }
        url = URL.createObjectURL(blob);
        setSrc(url, true);
      } else setSrc(url, false);
      if (autoPlay) audio.play().catch(() => showToast("Барои оғози садо тугмаи ▶ пахш кунед"));
      return;
    }

    state.surahNum = num;
    storage.set("qt_surah", num);
    const s = SURAHS.find((x) => x[0] === num) || SURAHS[0];
    setHeroAvatar(avatarOf(rec));
    $("mini-av").src = avatarOf(rec);
    $("now-ar").textContent = "سورة " + s[2];
    $("now-tg").textContent = s[0] + ". " + s[1];
    $("now-reciter").textContent = rec.name + " • " + s[3] + " оят • Пораи " + s[4];
    $("mini-title").textContent = s[0] + ". " + s[1];
    $("mini-sub").textContent = rec.name;
    updateDlBtn();

    const key = rec.id + "_" + pad3(num);
    const cached = state.savedKeys.includes(key) ? await loadOfflineBlob(key) : null;
    if (cached) {
      setSrc(URL.createObjectURL(cached), true);
      $("status-line").textContent = "Офлайн аз хотираи барнома";
    } else {
      setSrc(getSurahUrl(rec, num), false);
      $("status-line").textContent = "Пахши онлайн • " + rec.name;
    }
    seekBar.value = 0; fillRange(seekBar);
    $("cur-time").textContent = "00:00"; $("dur-time").textContent = "00:00";

    renderSurahList();
    if (autoPlay) {
      audio.play().then(() => {
        state.stats.surahs += 1;
        storage.set("qt_stats", state.stats);
        updateStatsUI();
      }).catch(() => showToast("Пайвасти интернетро санҷед ё дубора ▶ пахш кунед"));
    }
  }

  function togglePlay() {
    if (!audio.src) { loadAndPlay(state.surahNum, true); return; }
    if (audio.paused) audio.play().catch(() => showToast("Садо оғоз нашуд — интернетро санҷед"));
    else audio.pause();
  }
  function setPlayIcons(playing) {
    playBtn.innerHTML = playing ? ico("pause") : ico("play", "play-ico");
    miniPlayBtn.innerHTML = playing ? ico("pause") : ico("play");
  }
  audio.addEventListener("play", () => {
    state.everPlayed = true;
    setPlayIcons(true);
    heroSphere.classList.add("playing-ring");
    heroRing.classList.add("spin");
    playBtn.classList.add("is-playing");
    updateMiniPlayerVisibility();
  });
  audio.addEventListener("pause", () => {
    setPlayIcons(false);
    heroSphere.classList.remove("playing-ring");
    heroRing.classList.remove("spin");
    playBtn.classList.remove("is-playing");
  });
  audio.addEventListener("ended", () => {
    if (state.repeat) { audio.currentTime = 0; audio.play(); }
    else loadAndPlay(state.surahNum < 114 ? state.surahNum + 1 : 1, true);
  });
  audio.addEventListener("timeupdate", () => {
    if (audio.duration && !seekBar._drag) {
      seekBar.value = (audio.currentTime / audio.duration) * 100;
      fillRange(seekBar);
      $("cur-time").textContent = fmtTime(audio.currentTime);
      $("dur-time").textContent = fmtTime(audio.duration);
    }
  });
  audio.addEventListener("waiting", () => { $("status-line").textContent = "Боргирӣ…"; });
  audio.addEventListener("loadedmetadata", () => { if (typeof mediaReport === "function" && !audio.paused) mediaReport(); });
  audio.addEventListener("playing", () => {
    const rec = getCurrentReciter();
    const key = rec.id + "_" + pad3(state.surahNum);
    $("status-line").textContent = state.savedKeys.includes(key) ? "Офлайн аз хотираи барнома" : "Пахши онлайн • " + rec.name;
  });
  function makeWave(canvas, input, isPlaying) {
    const ctx2 = canvas.getContext("2d");
    let amp = 0, phase = 0, raf = 0, W = 0, H = 0, dpr = 1;
    function size() {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = canvas.clientWidth; H = canvas.clientHeight;
      if (!W) return false;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      return true;
    }
    function draw() {
      if (!W && !size()) return;
      const c = ctx2;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, W, H);
      const min = parseFloat(input.min) || 0, max = parseFloat(input.max) || 100;
      const p = max > min ? (parseFloat(input.value) - min) / (max - min) : 0;
      const pad = 9, mid = H / 2, x1 = pad + (W - pad * 2) * Math.max(0, Math.min(1, p));
      const light = state.theme === "light";
      // rest of the track
      c.lineCap = "round";
      c.lineWidth = 4;
      c.strokeStyle = light ? "rgba(90,70,30,0.18)" : "rgba(255,245,225,0.2)";
      c.beginPath(); c.moveTo(x1, mid); c.lineTo(W - pad, mid); c.stroke();
      // played part as a soft wave
      const g = c.createLinearGradient(pad, 0, Math.max(pad + 1, x1), 0);
      g.addColorStop(0, "#a8772c"); g.addColorStop(0.6, "#e3c27d"); g.addColorStop(1, "#fff1c9");
      c.strokeStyle = g;
      c.beginPath();
      for (let x = pad; x <= x1; x += 2) {
        const fade = Math.min(1, (x - pad) / 24) * Math.min(1, (x1 - x) / 24 + 0.15);
        const y = mid + Math.sin((x / 26) * Math.PI * 2 - phase) * amp * fade;
        if (x === pad) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.stroke();
      // knob
      c.fillStyle = "#fff6dc";
      c.shadowColor = "rgba(227,194,125,0.9)"; c.shadowBlur = 10;
      c.beginPath(); c.arc(x1, mid, 7, 0, Math.PI * 2); c.fill();
      c.shadowBlur = 0;
      c.fillStyle = "#d9b26a";
      c.beginPath(); c.arc(x1, mid, 3, 0, Math.PI * 2); c.fill();
    }
    function loop() {
      raf = 0;
      const target = isPlaying() ? 4.2 : 0;
      amp += (target - amp) * 0.06;
      if (amp > 0.02) phase += 0.07;
      draw();
      const visible = canvas.offsetParent !== null && !document.hidden;
      if (visible && (target > 0 || amp > 0.02)) raf = requestAnimationFrame(loop);
    }
    function kick() { if (!raf) raf = requestAnimationFrame(loop); }
    window.addEventListener("resize", () => { W = 0; draw(); });
    document.addEventListener("visibilitychange", kick);
    input.addEventListener("input", draw);
    return { draw: () => { if (!raf) draw(); }, kick, resize: () => { W = 0; kick(); } };
  }
  const wave = makeWave($("wave-canvas"), seekBar, () => !audio.paused);
  audio.addEventListener("play", () => wave.kick());
  audio.addEventListener("pause", () => wave.kick());
  audio.addEventListener("timeupdate", () => wave.draw());
  requestAnimationFrame(() => wave.resize());
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => wave.resize());

  seekBar.addEventListener("input", () => {
    if (audio.duration) {
      audio.currentTime = (seekBar.value / 100) * audio.duration;
      $("cur-time").textContent = fmtTime(audio.currentTime);
    }
  });

  setInterval(() => {
    if (!audio.paused) {
      state.stats.seconds += 1;
      if (state.stats.seconds % 10 === 0) storage.set("qt_stats", state.stats);
      if (state.stats.seconds % 5 === 0) updateStatsUI();
    }
  }, 1000);
  function updateStatsUI() {
    $("stat-mins").textContent = Math.floor(state.stats.seconds / 60) + " дақ";
    $("stat-surahs").textContent = state.stats.surahs;
    $("stat-streak").textContent = state.stats.streak + " рӯз";
  }

  // ---------- Offline download ----------
  // fetch with a progress callback (0..1); falls back to the native proxy on Android
  async function fetchProgress(url, onProg) {
    async function run(u) {
      const res = await fetch(u);
      if (!res.ok) throw new Error("http " + res.status);
      const total = parseInt(res.headers.get("x-length") || res.headers.get("content-length") || "0", 10);
      if (!res.body || !res.body.getReader) { const b = await res.blob(); onProg && onProg(1); return b; }
      const reader = res.body.getReader();
      const chunks = []; let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value); got += value.length;
        if (onProg) onProg(total ? Math.min(0.99, got / total) : -got);
      }
      onProg && onProg(1);
      return new Blob(chunks, { type: res.headers.get("content-type") || "audio/mpeg" });
    }
    try {
      const b = await run(url);
      if (b.size < 5000) throw new Error("small");
      return b;
    } catch (e) {
      if (!IS_ANDROID) throw e;
      const b2 = await run("/__proxy?u=" + encodeURIComponent(url));
      if (b2.size < 5000) throw new Error("small");
      return b2;
    }
  }
  function ringHtml(p) {
    const pct = Math.max(0, Math.min(100, Math.round(p * 100)));
    const off = (94.25 * (1 - pct / 100)).toFixed(1);
    return `<svg class="ring" viewBox="0 0 36 36"><circle class="rb" cx="18" cy="18" r="15"/><circle class="rf" cx="18" cy="18" r="15" stroke-dasharray="94.25" stroke-dashoffset="${off}"/></svg><span class="pct">${pct}</span>`;
  }
  const downloading = new Map();
  function paintDl(key) {
    const p = downloading.get(key);
    document.querySelectorAll(`[data-dl="${key}"]`).forEach((b) => { b.classList.add("busy"); b.innerHTML = ringHtml(p || 0); });
    const cur = getCurrentReciter().id + "_" + pad3(state.surahNum);
    if (cur === key) { const b = $("btn-dl-cur"); b.classList.add("busy"); b.innerHTML = ringHtml(p || 0); }
  }
  async function downloadSurah(num) {
    const rec = getCurrentReciter();
    const key = rec.id + "_" + pad3(num);
    if (state.savedKeys.includes(key)) { showToast("Ин сура аллакай офлайн захира шудааст ✓"); return; }
    if (downloading.has(key)) { showToast("Зеркашӣ идома дорад…"); return; }
    const url = getSurahUrl(rec, num);
    downloading.set(key, 0);
    paintDl(key);
    let lastPaint = 0;
    try {
      const blob = await fetchProgress(url, (p) => {
        if (p < 0) return;
        downloading.set(key, p);
        const now = performance.now();
        if (now - lastPaint > 120 || p >= 1) { lastPaint = now; paintDl(key); }
      });
      if (blob.size < 10000) throw new Error("Small");
      const ok = await saveOfflineBlob(key, blob);
      if (ok && !state.savedKeys.includes(key)) {
        state.savedKeys.push(key);
        storage.set("qt_saved_keys", state.savedKeys);
      }
      if (!IS_ANDROID && !IS_IOS) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = rec.id + "_surah_" + pad3(num) + ".mp3";
        document.body.appendChild(a); a.click(); a.remove();
      }
      showToast("Сураи " + num + " барои офлайн захира шуд ✓");
      renderSurahList();
      updateDlBtn();
    } catch (e) {
      showToast("Зеркашӣ нашуд — интернетро санҷед");
    } finally {
      downloading.delete(key);
      document.querySelectorAll(`[data-dl="${key}"]`).forEach((b) => b.classList.remove("busy"));
      $("btn-dl-cur").classList.remove("busy");
      renderSurahList();
      updateDlBtn();
    }
  }

  // ---------- Reciters ----------
  function renderReciters(keepScroll) {
    const wrap = $("reciters-strip");
    const x = wrap.scrollLeft;
    wrap.innerHTML = "";
    RECITERS.forEach((r) => {
      const sel = r.id === state.reciterId;
      const has = !!state.photos[r.id];
      const card = document.createElement("div");
      card.className = "rc" + (sel ? " sel" : "");
      card.dataset.id = r.id;
      card.innerHTML = `
        <div class="rc-av">
          <span class="rc-ring"></span>
          <img src="${avatarOf(r)}" alt="" />
          <span class="rc-check">${ico("check")}</span>
        </div>
        <div class="rc-name">${esc(r.name)}</div>
        <div class="rc-tag">${esc(r.tag)}</div>
        <div class="rc-tools">
          <button class="rc-tool cam" title="Расм гузоштан">${ico("camera")}</button>
          ${has ? `<button class="rc-tool del" title="Пок кардани расм">${ico("close")}</button>` : ""}
        </div>`;
      card.onclick = (e) => {
        if (e.target.closest(".rc-tool.del")) {
          delete state.photos[r.id];
          storage.set("qt_rphoto", state.photos);
          renderReciters(true); refreshAvatars();
          showToast("Расм пок карда шуд");
          return;
        }
        if (e.target.closest(".rc-tool.cam")) { photoTarget = r.id; $("reciter-photo-input").click(); return; }
        if (r.id === state.reciterId) return;
        selectReciter(r.id);
      };
      wrap.appendChild(card);
    });
    if (keepScroll) wrap.scrollLeft = x;
    else requestAnimationFrame(() => centerReciter(false));
  }
  function centerReciter(smooth) {
    const wrap = $("reciters-strip");
    const c = wrap.querySelector(".rc.sel");
    if (!c) return;
    const left = c.offsetLeft - (wrap.clientWidth - c.offsetWidth) / 2;
    wrap.scrollTo({ left: Math.max(0, left), behavior: smooth ? "smooth" : "auto" });
  }
  function selectReciter(id) {
    const wasPlaying = !audio.paused;
    state.reciterId = id;
    storage.set("qt_reciter", id);
    document.querySelectorAll("#reciters-strip .rc").forEach((c) => c.classList.toggle("sel", c.dataset.id === id));
    centerReciter(true);
    buzz(10);
    loadAndPlay(state.surahNum, wasPlaying);
  }

  let photoTarget = null;
  function refreshAvatars() {
    const rec = getCurrentReciter();
    setHeroAvatar(avatarOf(rec));
    $("mini-av").src = avatarOf(rec);
    $("hero-avatar").classList.remove("fade");
  }
  $("reciter-photo-input").addEventListener("change", (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f || !photoTarget) return;
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      const S = 240, c = document.createElement("canvas");
      c.width = c.height = S;
      const k = Math.min(img.width, img.height);
      c.getContext("2d").drawImage(img, (img.width - k) / 2, (img.height - k) / 2, k, k, 0, 0, S, S);
      URL.revokeObjectURL(url);
      try {
        state.photos[photoTarget] = c.toDataURL("image/jpeg", 0.85);
        storage.set("qt_rphoto", state.photos);
      } catch (err) { showToast("Расм захира нашуд"); return; }
      renderReciters(); refreshAvatars();
      showToast("Расми қорӣ гузошта шуд ✓");
    };
    img.onerror = () => showToast("Ин расм кушода нашуд");
    img.src = url;
  });

  // ---------- Surah list ----------
  function renderSurahList() {
    const list = $("surah-list");
    const q = ($("surah-search").value || "").trim().toLowerCase();
    const rec = getCurrentReciter();
    list.innerHTML = "";

    if (state.filter === "custom") {
      if (!state.customTracks.length) {
        list.innerHTML = `<div class="glass empty-card">Ҳоло MP3-и иловашуда нест.<br/>Тугмаи <b>＋</b>-ро дар боло пахш кунед.</div>`;
        return;
      }
      state.customTracks.forEach((tr) => {
        const row = document.createElement("div");
        row.className = "glass surah-item";
        row.innerHTML = `
          <span class="surah-num">${ico("star8")}<span>${ico("music")}</span></span>
          <div class="surah-info"><div class="s-title">${esc(tr.title)}</div><div class="s-meta">${esc(tr.reciter)}</div></div>
          <button class="dl-btn del" title="Нест кардан">${ico("close")}</button>`;
        row.onclick = (e) => {
          if (e.target.closest(".del")) {
            e.stopPropagation();
            state.customTracks = state.customTracks.filter((x) => x !== tr);
            storage.set("qt_custom_tracks", state.customTracks);
            if (tr.hasBlob) deleteOfflineBlob("custom_" + tr.id);
            renderSurahList();
            showToast("Нест карда шуд");
            return;
          }
          loadAndPlay(1, true, tr);
        };
        list.appendChild(row);
      });
      return;
    }

    let items = SURAHS.filter((s) => {
      if (!q) return true;
      return s[1].toLowerCase().includes(q) || s[2].includes(q) || String(s[0]) === q || ("пораи " + s[4]).includes(q);
    });
    if (state.filter === "offline") {
      items = items.filter((s) => state.savedKeys.includes(rec.id + "_" + pad3(s[0])));
      if (!items.length) {
        list.innerHTML = `<div class="glass empty-card">Барои ин қорӣ ҳоло сураи офлайн нест.<br/>Тугмаи ${ico("download")} -ро пахш кунед.</div>`;
        list.querySelector("svg").style.cssText = "display:inline;width:1em;height:1em;vertical-align:-2px";
        return;
      }
    }

    const frag = document.createDocumentFragment();
    let lastJuz = 0;
    items.forEach((s) => {
      if (state.filter === "juz" && s[4] !== lastJuz) {
        lastJuz = s[4];
        const hdr = document.createElement("div");
        hdr.className = "juz-head";
        hdr.textContent = "✦ ПОРАИ " + lastJuz;
        frag.appendChild(hdr);
      }
      const isSaved = state.savedKeys.includes(rec.id + "_" + pad3(s[0]));
      const row = document.createElement("div");
      row.className = "glass surah-item" + (s[0] === state.surahNum ? " active" : "");
      row.innerHTML = `
        <span class="surah-num">${ico("star8")}<span>${s[0]}</span></span>
        <div class="surah-info"><div class="s-title">${s[1]}</div><div class="s-meta">${s[3]} оят • Пораи ${s[4]}</div></div>
        <div class="surah-ar-sm">${s[2]}</div>
        <button class="dl-btn ${isSaved ? "saved" : ""}${downloading.has(rec.id + "_" + pad3(s[0])) ? " busy" : ""}" data-dl="${rec.id + "_" + pad3(s[0])}" title="Зеркашӣ">${downloading.has(rec.id + "_" + pad3(s[0])) ? ringHtml(downloading.get(rec.id + "_" + pad3(s[0]))) : ico(isSaved ? "check" : "download")}</button>`;
      row.onclick = (e) => {
        if (e.target.closest(".dl-btn")) { e.stopPropagation(); downloadSurah(s[0]); }
        else loadAndPlay(s[0], true);
      };
      frag.appendChild(row);
    });
    list.appendChild(frag);
  }

  // ==========================================================
  //   МАНБАЪҲОИ ИҶОЗАТДОР (CC0 / OFL) — ҳама бо саҳифаи манбаъ
  // ==========================================================
  const OGA = "https://opengameart.org/sites/default/files/";
  const WM = "https://upload.wikimedia.org/wikipedia/commons/transcoded/8/8a/Ocean_surface_waves.ogv/Ocean_surface_waves.ogv.";
  const MEDIA = {
    sea: { kind: "video", name: "Видеои баҳр (мавҷҳо)", author: "Mostafameraji", license: "CC0 1.0 (Public Domain)", site: "Wikimedia Commons",
      page: "https://commons.wikimedia.org/wiki/File:Ocean_surface_waves.ogv",
      urls: [WM + "480p.vp9.webm", WM + "360p.vp9.webm", WM + "480p.webm", WM + "360p.webm", WM + "720p.vp9.webm"] },
    rain: { kind: "sound", name: "Борон (Rain on Window Loop)", author: "alxl", license: "CC0", site: "OpenGameArt.org",
      page: "https://opengameart.org/content/rain-on-window-loop", urls: [OGA + "rain_on_window_loop.wav"] },
    thunder: { kind: "sound", name: "Борон ва раъд (Rain + Long Thunder)", author: "WuxiaScrub", license: "CC0", site: "OpenGameArt.org",
      page: "https://opengameart.org/content/rain-long-thunder", urls: [OGA + "rain-thunder.ogg"] },
    wind: { kind: "sound", name: "Шамол (wind whoosh loop)", author: "SketchMan3", license: "CC0", site: "OpenGameArt.org",
      page: "https://opengameart.org/content/wind-whoosh-loop", urls: [OGA + "wind%20woosh%20loop.ogg"] },
    river: { kind: "sound", name: "Мавҷи дарё (Sea and river wave sounds)", author: "RandomMind", license: "CC0", site: "OpenGameArt.org",
      page: "https://opengameart.org/content/sea-and-river-wave-sounds", urls: [OGA + "VistulaShort.mp3"] },
    birds: { kind: "sound", name: "Парандаҳо (Ambient Bird Sounds)", author: "isaiah658", license: "CC0", site: "OpenGameArt.org",
      page: "https://opengameart.org/content/ambient-bird-sounds", urls: [OGA + "birds-isaiah658.ogg"] }
  };
  const OTHER_CREDITS = [
    { name: "Видеоҳои фон: тиреза ва борон, масҷид (3 видео)", author: "Аз худи шумо фиристода шуд", license: "Аз шумо", own: true, site: "", page: "" },
    { name: "Ҳарфҳои Amiri, Lora, Nunito", author: "Khaled Hosny; Cyreal; Vernon Adams", license: "SIL Open Font License 1.1", site: "Fontsource", page: "https://fontsource.org" },
    { name: "Тиловати Қуръон (114 сура)", author: "Қориёни mp3quran.net", license: "Хидмати ройгон", free: true, site: "mp3quran.net", page: "https://mp3quran.net" },
    { name: "Тафсири аудиоӣ (оят ба оят)", author: "EveryAyah; Тафсири Табарӣ — mp3quran.net", license: "Хидмати ройгон", free: true, site: "everyayah.com", page: "https://everyayah.com" },
    { name: "Нишонаҳо, муқоваҳои китоб, борони экран", author: "Сохтаи худи барнома", license: "Сохтаи худамон", own: true, site: "", page: "" }
  ];
  const mediaUrls = {};
  // videos shipped inside the app (no internet needed)
  const localUrls = {};
  async function localVideo(path) {
    if (localUrls[path]) return localUrls[path];
    const r = await fetch(path);
    if (!r.ok) throw new Error("missing " + path);
    localUrls[path] = URL.createObjectURL(await r.blob());
    return localUrls[path];
  }
  async function fetchBlob(url) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(r.status);
      const b = await r.blob();
      if (b.size < 5000) throw new Error("small");
      return b;
    } catch (e) {
      if (!IS_ANDROID) throw e;
      const r2 = await fetch("/__proxy?u=" + encodeURIComponent(url));
      if (!r2.ok) throw new Error("proxy " + r2.status);
      const b2 = await r2.blob();
      if (b2.size < 5000) throw new Error("small");
      return b2;
    }
  }
  // Returns an object URL for the media (cached in the phone after the first download)
  async function mediaUrl(id) {
    if (mediaUrls[id]) return mediaUrls[id];
    const m = MEDIA[id];
    let blob = await loadOfflineBlob("media_" + id);
    if (!blob) {
      for (const u of m.urls) {
        try { blob = await fetchBlob(u); break; } catch (e) { /* try next */ }
      }
      if (!blob) {
        if (!IS_ANDROID && m.kind === "sound") return m.urls[0];
        throw new Error("download failed");
      }
      await saveOfflineBlob("media_" + id, blob);
    }
    mediaUrls[id] = URL.createObjectURL(blob);
    return mediaUrls[id];
  }
  function renderLicenses() {
    const items = Object.values(MEDIA).concat(OTHER_CREDITS);
    $("licenses").innerHTML = items.map((m) => `
      <div class="lic">
        <div class="lic-top"><b>${esc(m.name)}</b><span class="lic-badge${m.free ? " free" : ""}${m.own ? " own" : ""}">${esc(m.license)}</span></div>
        <div class="lic-sub">${esc(m.author)}${m.site ? " • " + esc(m.site) : ""}</div>
        ${m.page ? `<a class="lic-link" href="${m.page}">${esc(m.page.replace("https://", ""))}</a>` : ""}
      </div>`).join("");
  }

  // ---------- Nature sounds: real CC0 recordings ----------
  const natureEls = {};
  const NATURE_SOUNDS = [
    { id: "rain", label: "Борони нарм", icon: "rain" },
    { id: "river", label: "Мавҷи дарё", icon: "wave" },
    { id: "wind", label: "Шамоли кӯҳистон", icon: "wind" },
    { id: "thunder", label: "Борон ва раъд", icon: "thunder" },
    { id: "birds", label: "Парандагони субҳ", icon: "bird" }
  ];
  let thunderIv = null;
  function natMaster() { return parseFloat($("master-nature").value); }
  async function setNatureVolume(sound, vol) {
    const card = document.querySelector(`.n-tile[data-n="${sound.id}"]`);
    let el = natureEls[sound.id];
    if (vol <= 0.01) {
      if (el) el.pause();
      if (sound.id === "thunder") { clearInterval(thunderIv); thunderIv = null; }
      return;
    }
    if (!el) {
      el = natureEls[sound.id] = new Audio();
      el.loop = true;
      el.addEventListener("play", () => { if (typeof mediaReport === "function") mediaReport(); });
      el.addEventListener("pause", () => { if (typeof mediaReport === "function") mediaReport(); });
      el.preload = "auto";
      el._loading = true;
      if (card) card.classList.add("loading");
      try {
        el.src = await mediaUrl(sound.id);
      } catch (e) {
        delete natureEls[sound.id];
        if (card) { card.classList.remove("loading"); const r = card.querySelector("input"); r.value = 0; fillRange(r); card.classList.remove("on"); $("nv-" + sound.id).textContent = "0%"; }
        showToast("Садо зеркашӣ нашуд — интернетро санҷед");
        return;
      }
      el._loading = false;
      if (card) card.classList.remove("loading");
    }
    el.volume = Math.min(1, vol * natMaster());
    el._vol = vol;
    if (el.paused) el.play().catch(() => {});
    if (sound.id === "thunder" && !thunderIv) {
      thunderIv = setInterval(() => {
        const flash = $("lightning-flash");
        flash.style.background = "rgba(220,238,255,0.22)";
        setTimeout(() => (flash.style.background = "rgba(220,238,255,0)"), 140);
      }, 9500);
    }
  }
  function renderNatureMixer() {
    const wrap = $("nature-controls");
    wrap.innerHTML = "";
    NATURE_SOUNDS.forEach((s, i) => {
      const card = document.createElement("div");
      card.className = "glass nature-card n-tile";
      card.dataset.n = s.id;
      if (i === NATURE_SOUNDS.length - 1 && NATURE_SOUNDS.length % 2 === 1) card.style.gridColumn = "1 / -1";
      card.innerHTML = `
        <div class="n-top"><span class="n-ico">${ico(s.icon)}</span><span class="n-val" id="nv-${s.id}">0%</span></div>
        <div class="n-name">${s.label}</div>
        <div class="n-src">${esc(MEDIA[s.id].license)} • ${esc(MEDIA[s.id].site)}</div>
        <input type="range" min="0" max="1" step="0.01" value="0" />`;
      const rng = card.querySelector("input");
      rng.addEventListener("input", () => {
        const v = parseFloat(rng.value);
        $("nv-" + s.id).textContent = Math.round(v * 100) + "%";
        card.classList.toggle("on", v > 0.01);
        setNatureVolume(s, v);
      });
      wrap.appendChild(card);
    });
  }

  // ==========================================================
  //   BOOKS — covers, shelf, reader
  // ==========================================================
  const COVER_ICONS = {
    fish: `<path d="M16 52c10-16 34-22 52-12 6-6 12-9 18-9-3 6-4 12-3 19 1 7 3 12 6 17-7 0-13-3-19-8-18 10-42 6-54-7z"/><circle cx="32" cy="48" r="2.6" fill="currentColor"/><path d="M44 42c4 4 4 12 0 16"/><path d="M12 80c6-4 10-4 16 0s10 4 16 0 10-4 16 0 10 4 16 0 10-4 16 0"/>`,
    stars: `<path d="M56 18a30 30 0 1 0 26 46 25 25 0 1 1-26-46z"/><path d="M74 20l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="currentColor"/><path d="M86 38l1.4 3.6 3.6 1.4-3.6 1.4L86 48l-1.4-3.6L81 43l3.6-1.4z" fill="currentColor"/><path d="M18 22l1.4 3.6 3.6 1.4-3.6 1.4L18 32l-1.4-3.6L13 27l3.6-1.4z" fill="currentColor"/><circle cx="84" cy="62" r="1.8" fill="currentColor"/><circle cx="64" cy="10" r="1.8" fill="currentColor"/><circle cx="30" cy="12" r="1.5" fill="currentColor"/><circle cx="90" cy="24" r="1.5" fill="currentColor"/>`,
    sea: `<path d="M8 88c0-26 8-46 28-62-5 13-2 25 7 33-9 6-11 17-9 29z"/><path d="M92 88c0-26-8-46-28-62 5 13 2 25-7 33 9 6 11 17 9 29z"/><path d="M50 90V28c0-7 9-9 11-3"/><path d="M40 92h20"/>`,
    flame: `<path d="M50 12c4 15 23 23 23 45a23 23 0 0 1-46 0c0-12 7-19 11-25 1 9 5 13 9 14-2-13 0-23 3-34z"/><path d="M50 50c2 7 10 10 10 19a10 10 0 0 1-20 0c0-6 4-9 6-12 1 3 2 5 4 6 0-5-1-9 0-13z"/><path d="M22 90c6-6 14-6 20 0M58 90c6-6 14-6 20 0"/>`,
    ark: `<path d="M12 58h76l-11 19H23z"/><path d="M32 58V44h36v14"/><path d="M28 44l22-13 22 13"/><path d="M50 31V20"/><path d="M50 20c5-2 9 0 12 3-4 1-8 0-12-3z" fill="currentColor"/><path d="M8 86c6-4 10-4 16 0s10 4 16 0 10-4 16 0 10 4 16 0 10-4 16 0"/>`,
    spring: `<path d="M50 12c11 17 23 29 23 44a23 23 0 0 1-46 0c0-15 12-27 23-44z"/><path d="M40 58a10 10 0 0 0 10 10"/><path d="M20 86c10 6 50 6 60 0"/><path d="M30 94c8 3 32 3 40 0"/>`,
    mosque: `<path d="M30 62c0-17 10-23 20-31 10 8 20 14 20 31z"/><path d="M50 31v-8"/><path d="M53 14a5 5 0 1 0 2 8 4 4 0 1 1-2-8z" fill="currentColor"/><path d="M24 62h52v26H24z"/><path d="M44 88V77a6 6 0 0 1 12 0v11"/><path d="M14 88V46M86 88V46"/><path d="M11 46l3-9 3 9M83 46l3-9 3 9"/><path d="M8 88h84"/>`
  };
  function starPoints(cx, cy, R, r) {
    const p = [];
    for (let i = 0; i < 16; i++) {
      const rad = i % 2 === 0 ? R : r, a = (Math.PI / 8) * i - Math.PI / 2;
      p.push((cx + rad * Math.cos(a)).toFixed(1) + "," + (cy + rad * Math.sin(a)).toFixed(1));
    }
    return p.join(" ");
  }
  let coverSeq = 0;
  function coverSVG(b) {
    const u = "cv" + b.id + (++coverSeq);
    const c = b.cover;
    const parts = b.short.split(" ");
    const line1 = parts[0], line2 = parts.slice(1).join(" ");
    const corner = (x, y, sx, sy) => `<path transform="translate(${x} ${y}) scale(${sx} ${sy})" d="M0 22V8a8 8 0 0 1 8-8h14M6 22V14a8 8 0 0 1 8-8h8" fill="none" stroke="url(#${u}g)" stroke-width="1.4"/><circle transform="translate(${x} ${y})" cx="${sx * 3}" cy="${sy * 3}" r="2" fill="url(#${u}g)"/>`;
    return `<svg viewBox="0 0 300 420" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="${u}bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c.c1}"/><stop offset="100%" stop-color="${c.c2}"/></linearGradient>
        <linearGradient id="${u}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fdf0c4"/><stop offset="50%" stop-color="#ddb56b"/><stop offset="100%" stop-color="#a87a30"/></linearGradient>
        <radialGradient id="${u}glow" cx="50%" cy="40%" r="45%"><stop offset="0%" stop-color="${c.glow}" stop-opacity="0.35"/><stop offset="100%" stop-color="${c.glow}" stop-opacity="0"/></radialGradient>
        <linearGradient id="${u}spine" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#000" stop-opacity="0.55"/><stop offset="40%" stop-color="#fff" stop-opacity="0.16"/><stop offset="70%" stop-color="#000" stop-opacity="0.25"/><stop offset="100%" stop-color="#000" stop-opacity="0"/></linearGradient>
        <linearGradient id="${u}gloss" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff" stop-opacity="0.16"/><stop offset="45%" stop-color="#fff" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity="0.2"/></linearGradient>
        <pattern id="${u}pt" width="36" height="36" patternUnits="userSpaceOnUse"><g fill="none" stroke="#fff" stroke-opacity="0.06" stroke-width="1"><rect x="11" y="11" width="14" height="14"/><rect x="11" y="11" width="14" height="14" transform="rotate(45 18 18)"/></g></pattern>
      </defs>
      <rect width="300" height="420" fill="url(#${u}bg)"/>
      <rect width="300" height="420" fill="url(#${u}pt)"/>
      <rect width="300" height="420" fill="url(#${u}glow)"/>
      <rect x="20" y="16" width="266" height="388" rx="6" fill="none" stroke="url(#${u}g)" stroke-width="2"/>
      <rect x="29" y="25" width="248" height="370" rx="4" fill="none" stroke="url(#${u}g)" stroke-width="0.8" opacity="0.7"/>
      ${corner(34, 30, 1, 1)}${corner(272, 30, -1, 1)}${corner(34, 390, 1, -1)}${corner(272, 390, -1, -1)}
      <text x="153" y="62" text-anchor="middle" fill="url(#${u}g)" font-family="Nunito, sans-serif" font-size="11.5" font-weight="800" letter-spacing="3">ҚИССАҲОИ ПАЁМБАРОН</text>
      <path d="M103 74h100" stroke="url(#${u}g)" stroke-width="0.8" opacity="0.7"/>
      <g transform="translate(153 172)">
        <polygon points="${starPoints(0, 0, 74, 60)}" fill="rgba(0,0,0,0.22)" stroke="url(#${u}g)" stroke-width="1.8"/>
        <circle r="52" fill="none" stroke="url(#${u}g)" stroke-width="0.8" opacity="0.75"/>
        <g transform="translate(-41 -41) scale(0.82)" fill="none" stroke="#f3d792" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" color="#f3d792">${COVER_ICONS[c.icon] || ""}</g>
      </g>
      <text x="153" y="292" text-anchor="middle" fill="url(#${u}g)" font-family="Lora, Georgia, serif" font-size="22" font-weight="600" font-style="italic">${esc(line1)}</text>
      <text x="153" y="328" text-anchor="middle" fill="url(#${u}g)" font-family="Lora, Georgia, serif" font-size="31" font-weight="700">${esc(line2)}</text>
      <path d="M118 350h70" stroke="url(#${u}g)" stroke-width="0.8" opacity="0.7"/>
      <path d="M153 344l6 6-6 6-6-6z" fill="url(#${u}g)"/>
      <text x="153" y="378" text-anchor="middle" fill="#f6e3b4" fill-opacity="0.8" font-family="Nunito, sans-serif" font-size="12" font-weight="700" letter-spacing="1">${esc(b.badge)}</text>
      <rect width="300" height="420" fill="url(#${u}gloss)"/>
      <rect width="22" height="420" fill="url(#${u}spine)"/>
      <path d="M13 0v420" stroke="#000" stroke-opacity="0.25" stroke-width="1"/>
    </svg>`;
  }
  function bookProgress(b) {
    const p = state.bookProg[b.id];
    if (!p) return { page: -1, pct: 0, done: [] };
    const done = p.done || [];
    return { page: p.page, pct: Math.round((done.length / b.chapters.length) * 100), done };
  }
  function renderBooks() {
    $("books-count").textContent = BOOKS.length;
    const grid = $("books-grid");
    grid.innerHTML = "";
    BOOKS.forEach((b) => {
      const pr = bookProgress(b);
      const item = document.createElement("div");
      item.className = "book-item";
      item.innerHTML = `
        <div class="book-cover">${coverSVG(b)}</div>
        <div class="book-meta">
          <div class="bm-title">${esc(b.short)}</div>
          <div class="bm-sub">${b.chapters.length} боб${pr.pct ? " • " + pr.pct + "%" : ""}</div>
          <div class="bm-prog"><i style="width:${pr.pct}%"></i></div>
        </div>`;
      item.onclick = () => openBook(b);
      grid.appendChild(item);
    });

    // Continue reading
    const wrap = $("continue-wrap");
    wrap.innerHTML = "";
    const lastId = storage.get("qt_last_book", null);
    const lb = BOOKS.find((x) => x.id === lastId);
    if (lb) {
      const pr = bookProgress(lb);
      if (pr.page >= 0 && pr.pct < 100) {
        const ch = lb.chapters[pr.page];
        const card = document.createElement("div");
        card.className = "glass continue-card";
        card.innerHTML = `
          <div class="cc-cover"><div class="book-cover" style="transform:none">${coverSVG(lb)}</div></div>
          <div style="min-width:0">
            <div class="cc-label">Идомаи хондан</div>
            <div class="cc-title">${esc(lb.short)}</div>
            <div class="cc-ch">Боби ${pr.page + 1}: ${esc(ch ? ch.t : "")}</div>
          </div>
          <div class="cc-go">${ico("chev")}</div>`;
        card.onclick = () => openBook(lb, pr.page);
        wrap.appendChild(card);
      }
    }
  }

  // ----- Reader -----
  const reader = { book: null, page: -1, listening: false };
  const R = $("reader");

  function applyReaderMode(m) {
    state.readerMode = m;
    storage.set("qt_rmode", m);
    R.classList.remove("mode-night", "mode-paper", "mode-light");
    R.classList.add("mode-" + m);
    document.querySelectorAll("[data-rmode]").forEach((b) => b.classList.toggle("active", b.dataset.rmode === m));
  }
  function applyReaderFont() {
    $("reader-body").style.fontSize = state.readerFont + "px";
    $("font-val").textContent = state.readerFont;
    storage.set("qt_rfont", state.readerFont);
  }
  function splitSentences(text) {
    const m = text.match(/[^.!?…]+(?:[.!?…]+[»”")]*|$)\s*/g);
    return (m || [text]).map((s) => s).filter((s) => s.trim());
  }
  function saveBookProg() {
    const b = reader.book;
    const p = state.bookProg[b.id] || { page: -1, done: [] };
    p.page = reader.page;
    if (reader.page >= 0 && !p.done.includes(reader.page)) p.done.push(reader.page);
    state.bookProg[b.id] = p;
    storage.set("qt_book_prog", state.bookProg);
    storage.set("qt_last_book", b.id);
  }
  const ORN = `<svg class="ch-orn" viewBox="0 0 150 18"><path d="M0 9h56M94 9h56" stroke="currentColor" stroke-width="0.9" opacity="0.7"/><path d="M75 2l7 7-7 7-7-7z" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M75 6l3 3-3 3-3-3z" fill="currentColor"/><circle cx="62" cy="9" r="1.8" fill="currentColor"/><circle cx="88" cy="9" r="1.8" fill="currentColor"/></svg>`;

  function renderPage(dir) {
    const b = reader.book, body = $("reader-body"), n = b.chapters.length;
    body.className = "reader-page" + (dir === 1 ? " turn-next" : dir === -1 ? " turn-prev" : "");
    void body.offsetWidth;
    $("reader-scroll").scrollTop = 0;

    if (reader.page < 0) {
      const done = bookProgress(b).done;
      body.innerHTML = `
        <div class="tp">
          <div class="tp-cover"><div class="book-cover">${coverSVG(b)}</div></div>
          <div class="tp-kicker">Қиссаҳои Паёмбарон</div>
          <div class="tp-title">${esc(b.title)}</div>
          <div class="tp-desc">${esc(b.desc)}</div>
          <button class="tp-start" id="tp-start">${ico("quran")}${done.length ? "Идома додан" : "Оғози хондан"}</button>
          <div class="tp-chapters">
            ${b.chapters.map((c, i) => `<button class="tp-ch" data-go="${i}"><span class="n">${i + 1}</span><span class="t">${esc(c.t)}</span>${done.includes(i) ? `<span class="done">${ico("check")}</span>` : ""}</button>`).join("")}
          </div>
        </div>`;
      $("tp-start").onclick = () => {
        const p = state.bookProg[b.id];
        goPage(p && p.page >= 0 && p.page < n ? p.page : 0, 1);
      };
      body.querySelectorAll("[data-go]").forEach((el) => (el.onclick = () => goPage(parseInt(el.dataset.go, 10), 1)));
      $("reader-sub").textContent = b.badge + " • " + n + " боб";
    } else {
      const ch = b.chapters[reader.page];
      const sents = splitSentences(ch.p);
      const first = sents[0] || "";
      const dropChar = first.trim().charAt(0);
      const sentHtml = sents.map((s, i) => {
        let t = esc(s);
        if (i === 0) t = `<span class="drop">${esc(dropChar)}</span>` + esc(s.trim().slice(1));
        return `<span class="sent" data-s="${i}">${t}</span>`;
      }).join(" ");
      let dua = "";
      if (b.dua && b.dua.after === reader.page) {
        dua = `<div class="dua-box"><div class="dua-label">Дуои наҷот</div><div class="dua-ar">${b.dua.ar}</div><div class="dua-tg">${esc(b.dua.tg)}</div>${b.dua.ref ? `<div class="dua-ref">${esc(b.dua.ref)}</div>` : ""}</div>`;
      }
      let tail;
      if (reader.page < n - 1) {
        const nx = b.chapters[reader.page + 1];
        tail = `<button class="next-hint" id="next-hint"><div><small>Боби ${reader.page + 2}</small><b>${esc(nx.t)}</b></div>${ico("chev")}</button>`;
      } else {
        tail = `<div class="ch-end">${ORN}<div class="fin">Анҷоми китоб</div><div class="fin-sub">Худованд ба шумо хайру баракат диҳад</div><button id="back-lib">Бозгашт ба китобхона</button></div>`;
      }
      body.innerHTML = `
        <div class="ch-kicker">Боби ${reader.page + 1}</div>
        <h2 class="ch-title">${esc(ch.t)}</h2>
        ${ORN}
        <p class="ch-text">${sentHtml}</p>
        ${dua}
        ${tail}`;
      const nh = $("next-hint");
      if (nh) nh.onclick = () => goPage(reader.page + 1, 1);
      const bl = $("back-lib");
      if (bl) bl.onclick = closeReader;
      $("reader-sub").textContent = "Боби " + (reader.page + 1) + " аз " + n;
      saveBookProg();
    }
    $("reader-title").textContent = b.title;
    $("reader-prog").style.width = ((reader.page + 1) / n) * 100 + "%";
    $("ch-prev").disabled = reader.page < 0;
    $("ch-next").disabled = reader.page >= n - 1;
    $("ch-dots").innerHTML = b.chapters.map((_, i) => `<i class="${i === reader.page ? "on" : ""}"></i>`).join("");
    renderToc();
  }
  function renderToc() {
    const b = reader.book;
    $("toc-list").innerHTML =
      `<button class="toc-item ${reader.page < 0 ? "cur" : ""}" data-toc="-1"><span class="n">✦</span><span class="t">Саҳифаи аввал</span></button>` +
      b.chapters.map((c, i) => `<button class="toc-item ${i === reader.page ? "cur" : ""}" data-toc="${i}"><span class="n">${i + 1}</span><span class="t">${esc(c.t)}</span></button>`).join("");
    $("toc-list").querySelectorAll("[data-toc]").forEach((el) => (el.onclick = () => {
      closeSheets();
      const p = parseInt(el.dataset.toc, 10);
      goPage(p, p > reader.page ? 1 : -1);
    }));
  }
  function goPage(p, dir, keepListening) {
    const n = reader.book.chapters.length;
    if (p < -1 || p > n - 1) return;
    if (!keepListening) stopBookTTS();
    reader.page = p;
    renderPage(dir);
  }
  function openBook(book, page) {
    reader.book = book;
    stopBookTTS();
    const p = state.bookProg[book.id];
    reader.page = typeof page === "number" ? page : -1;
    if (page === undefined && p && p.page >= 0) reader.page = -1; // аз саҳифаи аввал, бо тугмаи «Идома»
    applyReaderFont();
    R.classList.add("open");
    renderPage(0);
  }
  function closeReader() {
    stopBookTTS();
    closeSheets();
    R.classList.remove("open");
    renderBooks();
    startRain();
  }
  function openSheet(id) {
    closeSheets();
    $(id).classList.add("open");
    $("sheet-bg").classList.add("open");
  }
  function closeSheets() {
    document.querySelectorAll(".sheet.open").forEach((s) => s.classList.remove("open"));
    $("sheet-bg").classList.remove("open");
  }

  // ----- TTS (browser speechSynthesis or Android native) -----
  const TTS = {
    seq: 0, cbs: {},
    available() { return IS_ANDROID || "speechSynthesis" in window; },
    speak(text, cb) {
      if (IS_ANDROID) {
        const id = String(++this.seq);
        this.cbs[id] = cb;
        try { window.AndroidApp.speak(text, state.ttsLang, state.ttsRate, id); } catch (e) { delete this.cbs[id]; }
        return;
      }
      const utt = new SpeechSynthesisUtterance(text);
      utt.lang = state.ttsLang;
      utt.rate = state.ttsRate;
      utt.pitch = 0.95;
      utt.onend = cb;
      utt.onerror = () => {};
      try { window.speechSynthesis.speak(utt); } catch (e) {}
    },
    stop() {
      this.cbs = {};
      if (IS_ANDROID) { try { window.AndroidApp.stopSpeak(); } catch (e) {} return; }
      try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {}
    }
  };
  window.__ttsDone = function (id) {
    const cb = TTS.cbs[id];
    delete TTS.cbs[id];
    if (cb) cb();
  };

  window.__ttsUnavailable = function () {
    stopBookTTS();
    showToast(IS_IOS ? "Барои ин забон дар iPhone овози хониш нест — дар Танзимот забони дигар интихоб кунед"
      : "Овози хониш дар телефон ёфт нашуд — Google TTS-ро фаъол кунед ё MP3 илова кунед");
  };

  function setListenBtn(on) {
    const b = $("tts-play-btn");
    b.classList.toggle("on", on);
    b.innerHTML = on ? ico("stop") + "<span>Ист</span>" : ico("speaker") + "<span>Гӯш кардан</span>";
  }
  function stopBookTTS() {
    reader.listening = false;
    TTS.stop();
    document.querySelectorAll(".sent.speaking").forEach((el) => el.classList.remove("speaking"));
    setListenBtn(false);
    $("book-custom-audio").pause();
  }
  function speakBook() {
    if (!reader.book) return;
    if (reader.listening) { stopBookTTS(); return; }
    if (!TTS.available()) { showToast("Дастгоҳ хониши худкорро дастгирӣ намекунад — MP3 илова кунед"); return; }
    $("book-custom-audio").pause();
    if (reader.page < 0) goPage(0, 1);
    reader.listening = true;
    setListenBtn(true);
    readChapter();
  }
  function readChapter() {
    const b = reader.book, ch = b.chapters[reader.page];
    const sents = splitSentences(ch.p);
    let i = -1; // -1 = сарлавҳа
    const myPage = reader.page;
    function next() {
      if (!reader.listening || reader.page !== myPage) return;
      document.querySelectorAll(".sent.speaking").forEach((el) => el.classList.remove("speaking"));
      if (i >= sents.length) {
        if (reader.page < b.chapters.length - 1) {
          goPage(reader.page + 1, 1, true);
          setTimeout(() => { if (reader.listening) readChapter(); }, 700);
        } else stopBookTTS();
        return;
      }
      let text;
      if (i < 0) text = "Боби " + (reader.page + 1) + ". " + ch.t + ".";
      else {
        text = sents[i];
        const el = document.querySelector(`.sent[data-s="${i}"]`);
        if (el) { el.classList.add("speaking"); el.scrollIntoView({ behavior: "smooth", block: "center" }); }
      }
      i++;
      TTS.speak(text, next);
    }
    next();
  }

  // ---------- Rain canvas ----------
  const canvas = $("bg-canvas");
  const ctx = canvas.getContext("2d");
  let drops = [];
  function resizeCanvas() { canvas.width = window.innerWidth; canvas.height = window.innerHeight; }
  function initDrops() {
    drops = [];
    for (let i = 0; i < state.rainCount; i++) {
      drops.push({ x: Math.random() * canvas.width, y: Math.random() * canvas.height, len: 10 + Math.random() * 18, spd: 4 + Math.random() * 6 });
    }
  }
  let rainRaf = 0;
  function rainShouldRun() {
    return state.rainCount > 0 && !document.hidden && !R.classList.contains("open");
  }
  function startRain() {
    if (!rainRaf && rainShouldRun()) rainRaf = requestAnimationFrame(animateRain);
    if (!state.rainCount) ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  function animateRain() {
    rainRaf = 0;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!rainShouldRun()) return;
    ctx.strokeStyle = state.theme === "light" ? "rgba(120, 140, 160, 0.35)" : "rgba(210, 235, 255, 0.28)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const d of drops) {
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - 1.5, d.y + d.len);
      d.y += d.spd; d.x -= 0.6;
      if (d.y > canvas.height) { d.y = -20; d.x = Math.random() * canvas.width; }
    }
    ctx.stroke();
    rainRaf = requestAnimationFrame(animateRain);
  }
  document.addEventListener("visibilitychange", startRain);

  // ---------- Scenes & theme ----------
  let sceneToken = 0;
  async function applyScene(sceneId) {
    const token = ++sceneToken;
    state.scene = sceneId;
    storage.set("qt_scene6", sceneId);
    const sc = SCENES.find((x) => x.id === sceneId) || SCENES[0];
    const v = $("bg-video");
    $("bg-image").style.display = "none";
    $("bg-layer").style.background = sc.bg;
    $("bg-moon").style.display = sc.moon ? "block" : "none";
    renderScenes();
    if (!sc.video && !sc.local) { v.pause(); v.style.display = "none"; v.removeAttribute("src"); document.body.classList.remove("has-video"); return; }
    let url;
    try {
      if (sc.local) url = await localVideo(sc.local);
      else {
        const cached = await loadOfflineBlob("media_" + sc.video);
        if (!cached) showToast("Видеои баҳр зеркашӣ мешавад…");
        url = await mediaUrl(sc.video);
      }
    } catch (e) {
      if (token === sceneToken) showToast("Видео зеркашӣ нашуд — интернетро санҷед");
      return;
    }
    if (token !== sceneToken) return;
    v.src = url;
    v.style.display = "block";
    v.style.opacity = "0";
    document.body.classList.add("has-video");
    v.play().catch(() => {});
    v.onplaying = () => { v.style.opacity = "1"; };
  }
  document.addEventListener("visibilitychange", () => {
    const v = $("bg-video");
    if (!v.getAttribute("src")) return;
    if (document.hidden) v.pause(); else v.play().catch(() => {});
  });
  function renderScenes() {
    const grid = $("scene-grid");
    grid.innerHTML = "";
    SCENES.forEach((sc) => {
      const btn = document.createElement("button");
      btn.className = "scene-btn" + (sc.id === state.scene ? " active" : "");
      btn.style.background = sc.bg;
      btn.innerHTML = `<span class="sc-emo">${sc.emo}</span><b>${sc.name}</b><small>${sc.sub}</small>`;
      btn.onclick = () => applyScene(sc.id);
      grid.appendChild(btn);
    });
  }
  function applyTheme(t) {
    state.theme = t;
    storage.set("qt_theme", t);
    document.documentElement.setAttribute("data-theme", t);
    $("theme-toggle").innerHTML = ico(t === "dark" ? "moon" : "sun");
    $("set-dark").classList.toggle("on", t === "dark");
    try { if (IS_ANDROID) window.AndroidApp.setStatusBar(t === "dark" ? "#071114" : "#f6efdf", t !== "dark"); } catch (e) {}
  }
  function applyAccent(i) {
    const a = ACCENTS[i] || ACCENTS[0];
    state.accent = i;
    storage.set("qt_accent2", i);
    const rs = document.documentElement.style;
    rs.setProperty("--accent", a[0]);
    rs.setProperty("--accent-2", a[1]);
    const h = a[0].replace("#", "");
    const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), bl = parseInt(h.slice(4, 6), 16);
    rs.setProperty("--accent-soft", `rgba(${r},${g},${bl},0.16)`);
    document.querySelectorAll(".accent-dot").forEach((d, j) => d.classList.toggle("active", j === i));
  }
  function updateMiniPlayerVisibility() {
    const activeTab = document.querySelector(".tab-panel.active")?.id;
    $("mini-player").classList.toggle("visible", activeTab !== "tab-player" && state.everPlayed && !document.body.classList.contains("ta-mini-on"));
  }
  function moveNavInd() {
    const btn = document.querySelector(".nav-btn.active"), ind = $("nav-ind");
    if (!btn) return;
    ind.style.width = btn.offsetWidth + "px";
    ind.style.transform = "translate3d(" + btn.offsetLeft + "px,0,0)";
  }
  const TAB_SEQ = ["player", "surahs", "tafsir", "nature", "books", "theme"];
  function switchTab(name) {
    const next = $("tab-" + name);
    const prev = document.querySelector(".tab-panel.active");
    if (prev === next) return;
    const dir = prev && TAB_SEQ.indexOf(name) < TAB_SEQ.indexOf(prev.id.slice(4)) ? -1 : 1;
    document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
    if (prev) {
      prev.classList.remove("active", "from-right", "from-left");
      prev.classList.add("leaving", dir > 0 ? "out-left" : "out-right");
      clearTimeout(prev._lt);
      prev._lt = setTimeout(() => prev.classList.remove("leaving", "out-left", "out-right"), 560);
    }
    clearTimeout(next._lt);
    next.classList.remove("leaving", "out-left", "out-right", "from-right", "from-left");
    void next.offsetWidth;
    next.classList.add("active", dir > 0 ? "from-right" : "from-left");
    next._lt = setTimeout(() => next.classList.remove("from-right", "from-left"), 640);
    moveNavInd();
    updateMiniPlayerVisibility();
    if (name === "tafsir") renderJuzGrid();
  }

  // ---------- Event bindings ----------
  document.querySelectorAll(".nav-btn").forEach((btn) => (btn.onclick = () => switchTab(btn.dataset.tab)));
  $("mini-open").onclick = () => switchTab("player");
  playBtn.onclick = togglePlay;
  miniPlayBtn.onclick = togglePlay;
  $("btn-prev").onclick = () => loadAndPlay(state.surahNum > 1 ? state.surahNum - 1 : 114, true);
  $("btn-next").onclick = () => loadAndPlay(state.surahNum < 114 ? state.surahNum + 1 : 1, true);
  $("btn-dl-cur").onclick = () => downloadSurah(state.surahNum);
  $("btn-repeat").onclick = (e) => {
    state.repeat = !state.repeat;
    e.currentTarget.classList.toggle("active", state.repeat);
    showToast(state.repeat ? "Такрори сура фаъол шуд" : "Такрор хомӯш шуд");
  };
  let sleepVol = 1;
  function setSleepSeg(key) {
    document.querySelectorAll("[data-sleep]").forEach((b) => b.classList.toggle("active", b.dataset.sleep === String(key)));
    $("sleep-custom-btn").classList.toggle("active", key === "custom");
  }
  function startSleep(mins, segKey) {
    state.sleepEnd = Date.now() + mins * 60000;
    sleepVol = audio.volume || 1;
    setSleepSeg(segKey);
    updateSleepText();
    showToast("Таймери хоб: " + mins + " дақиқа");
  }
  function stopSleep(silent) {
    if (state.sleepEnd) audio.volume = sleepVol;
    state.sleepEnd = 0;
    setSleepSeg(0);
    updateSleepText();
    if (!silent) showToast("Таймери хоб хомӯш шуд");
  }
  function updateSleepText() {
    const el = $("sleep-text");
    const lab = el.parentElement;
    if (!state.sleepEnd) { el.textContent = "Таймери хоб"; lab.classList.remove("on"); return; }
    const left = Math.max(0, Math.round((state.sleepEnd - Date.now()) / 1000));
    el.textContent = "Боқӣ " + fmtTime(left);
    lab.classList.add("on");
  }
  setInterval(() => {
    if (!state.sleepEnd) return;
    const left = (state.sleepEnd - Date.now()) / 1000;
    if (left <= 0) {
      audio.pause();
      document.querySelectorAll("audio").forEach((a) => a.pause());
      stopSleep(true);
      showToast("Таймери хоб ба анҷом расид — шаби хуш");
      return;
    }
    if (left < 12) audio.volume = Math.max(0, sleepVol * (left / 12));
    updateSleepText();
  }, 1000);
  document.querySelectorAll("[data-sleep]").forEach((btn) => {
    btn.onclick = () => {
      const mins = parseInt(btn.dataset.sleep, 10);
      if (mins > 0) startSleep(mins, mins); else stopSleep();
    };
  });
  // custom timer modal
  const timerModal = $("timer-modal");
  let tMin = storage.get("qt_tmin", 20);
  function setTMin(v) {
    tMin = Math.max(1, Math.min(180, Math.round(v)));
    $("t-min").textContent = tMin;
    $("t-range").value = tMin;
    fillRange($("t-range"));
  }
  $("sleep-custom-btn").onclick = () => { setTMin(tMin); timerModal.classList.add("open"); };
  $("close-timer-modal").onclick = () => timerModal.classList.remove("open");
  timerModal.addEventListener("click", (e) => { if (e.target === timerModal) timerModal.classList.remove("open"); });
  document.querySelectorAll("[data-tstep]").forEach((b) => (b.onclick = () => setTMin(tMin + parseInt(b.dataset.tstep, 10))));
  document.querySelectorAll("[data-tquick]").forEach((b) => (b.onclick = () => setTMin(parseInt(b.dataset.tquick, 10))));
  $("t-range").addEventListener("input", (e) => setTMin(parseFloat(e.target.value)));
  $("t-apply").onclick = () => {
    storage.set("qt_tmin", tMin);
    timerModal.classList.remove("open");
    startSleep(tMin, "custom");
  };

  $("surah-search").addEventListener("input", renderSurahList);
  document.querySelectorAll("[data-filter]").forEach((btn) => {
    btn.onclick = () => {
      document.querySelectorAll("[data-filter]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.filter = btn.dataset.filter;
      renderSurahList();
    };
  });

  $("master-nature").addEventListener("input", (e) => {
    const v = parseFloat(e.target.value);
    $("master-nat-val").textContent = Math.round(v * 100) + "%";
    Object.values(natureEls).forEach((el) => { if (el._vol) el.volume = Math.min(1, el._vol * v); });
  });
  $("custom-nature-file").addEventListener("change", (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const ca = $("custom-nature-audio");
    ca.src = URL.createObjectURL(f);
    ca.volume = parseFloat($("custom-nature-vol").value);
    ca.play().catch(() => {});
    showToast("Садои табиати шумо оғоз шуд");
  });
  $("custom-nature-audio").addEventListener("play", () => mediaReport());
  $("custom-nature-audio").addEventListener("pause", () => mediaReport());
  $("custom-nature-vol").addEventListener("input", (e) => { $("custom-nature-audio").volume = parseFloat(e.target.value); });

  $("theme-toggle").onclick = () => applyTheme(state.theme === "dark" ? "light" : "dark");

  // Add custom MP3 modal
  const addModal = $("add-modal");
  $("open-add-modal").onclick = () => addModal.classList.add("open");
  $("btn-add-reciter-inline").onclick = () => addModal.classList.add("open");
  $("close-add-modal").onclick = () => addModal.classList.remove("open");
  addModal.addEventListener("click", (e) => { if (e.target === addModal) addModal.classList.remove("open"); });
  $("new-track-file").addEventListener("change", (e) => {
    const f = e.target.files[0];
    $("new-track-file-name").textContent = f ? f.name : "Интихоби файл…";
  });
  $("save-custom-track").onclick = async () => {
    const rName = $("new-reciter-name").value.trim() || "Қории ман";
    const tName = $("new-track-title").value.trim() || "Тиловати MP3";
    const file = $("new-track-file").files[0];
    const urlInput = $("new-track-url").value.trim();
    if (!file && !urlInput) { showToast("Файли MP3 ё линкро ворид кунед"); return; }
    const item = { id: Date.now().toString(36), reciter: rName, title: tName };
    if (file) {
      const ok = await saveOfflineBlob("custom_" + item.id, file);
      if (ok) item.hasBlob = true; else item.url = URL.createObjectURL(file);
    } else item.url = urlInput;
    state.customTracks.unshift(item);
    storage.set("qt_custom_tracks", state.customTracks.filter((t) => t.hasBlob || !String(t.url).startsWith("blob:")));
    addModal.classList.remove("open");
    $("new-track-file").value = ""; $("new-track-file-name").textContent = "Интихоби файл…";
    $("new-track-url").value = ""; $("new-track-title").value = "";
    loadAndPlay(1, true, item);
    if (state.filter === "custom") renderSurahList();
    showToast("Бо муваффақият илова шуд!");
  };

  // Reader controls
  $("reader-close").onclick = closeReader;
  $("reader-toc-btn").onclick = () => openSheet("reader-toc");
  $("reader-settings-btn").onclick = () => openSheet("reader-settings");
  $("sheet-bg").onclick = closeSheets;
  $("ch-prev").onclick = () => goPage(reader.page - 1, -1);
  $("ch-next").onclick = () => goPage(reader.page + 1, 1);
  $("tts-play-btn").onclick = speakBook;
  $("tts-stop-btn").onclick = () => { stopBookTTS(); closeSheets(); };
  $("font-dec").onclick = () => { state.readerFont = Math.max(14, state.readerFont - 1); applyReaderFont(); };
  $("font-inc").onclick = () => { state.readerFont = Math.min(28, state.readerFont + 1); applyReaderFont(); };
  document.querySelectorAll("[data-rmode]").forEach((btn) => (btn.onclick = () => applyReaderMode(btn.dataset.rmode)));
  $("tts-lang").value = state.ttsLang;
  $("tts-lang").onchange = (e) => { state.ttsLang = e.target.value; storage.set("qt_tlang", state.ttsLang); };
  document.querySelectorAll("[data-rate]").forEach((btn) => {
    btn.classList.toggle("active", parseFloat(btn.dataset.rate) === state.ttsRate);
    btn.onclick = () => {
      state.ttsRate = parseFloat(btn.dataset.rate);
      storage.set("qt_rate", state.ttsRate);
      document.querySelectorAll("[data-rate]").forEach((b) => b.classList.toggle("active", b === btn));
    };
  });
  $("book-mp3-upload").addEventListener("change", (e) => {
    const f = e.target.files[0];
    if (!f) return;
    stopBookTTS();
    const ba = $("book-custom-audio");
    ba.src = URL.createObjectURL(f);
    ba.play().catch(() => {});
    closeSheets();
    showToast("MP3-и китоб оғоз шуд");
  });
  // Swipe between chapters
  (function () {
    const sc = $("reader-scroll");
    let x0 = 0, y0 = 0, t0 = 0;
    sc.addEventListener("touchstart", (e) => { const t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); }, { passive: true });
    sc.addEventListener("touchend", (e) => {
      const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      if (Date.now() - t0 < 600 && Math.abs(dx) > 70 && Math.abs(dy) < 50) {
        if (dx < 0) goPage(reader.page + 1, 1); else goPage(reader.page - 1, -1);
      }
    }, { passive: true });
  })();

  // Background uploads & sliders
  $("bg-video-upload").addEventListener("change", (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const v = $("bg-video");
    $("bg-image").style.display = "none";
    $("bg-moon").style.display = "none";
    v.src = URL.createObjectURL(f);
    v.style.display = "block";
    v.play().catch(() => {});
    showToast("Видеои фон гузошта шуд");
  });
  $("bg-img-upload").addEventListener("change", (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const im = $("bg-image");
    $("bg-video").style.display = "none";
    $("bg-moon").style.display = "none";
    im.src = URL.createObjectURL(f);
    im.style.display = "block";
    showToast("Расми фон гузошта шуд");
  });
  $("bg-video-url-apply").onclick = () => {
    const u = $("bg-video-url").value.trim();
    if (!u) return;
    const v = $("bg-video");
    $("bg-image").style.display = "none";
    $("bg-moon").style.display = "none";
    v.src = u;
    v.style.display = "block";
    v.play().catch(() => {});
    showToast("Видео аз интернет гузошта шуд");
  };
  $("bg-reset").onclick = () => applyScene("sea");
  function applyDim(v) {
    document.documentElement.style.setProperty("--bg-dim", (0.05 + 0.7 * v / 100).toFixed(3));
    $("dim-val").textContent = Math.round(v) + "%";
  }
  const dim0 = storage.get("qt_dim5", 100);
  $("ctrl-dim").value = dim0;
  applyDim(dim0);
  $("ctrl-dim").addEventListener("input", (e) => { applyDim(+e.target.value); storage.set("qt_dim5", +e.target.value); });
  $("ctrl-rain").value = state.rainCount;
  $("ctrl-rain").addEventListener("input", (e) => {
    state.rainCount = parseInt(e.target.value, 10);
    storage.set("qt_rain5", state.rainCount);
    initDrops();
    startRain();
  });
  ACCENTS.forEach((c, i) => {
    const b = document.createElement("button");
    b.className = "accent-dot";
    b.style.background = `radial-gradient(circle at 35% 30%, #fff8, ${c[0]} 45%, ${c[1]})`;
    b.onclick = () => applyAccent(i);
    $("accent-picks").appendChild(b);
  });

  // ==========================================================
  //   ТАФСИРИ АУДИОӢ — 30 пора
  // ==========================================================
  const JUZ_START = [[1,1],[2,142],[2,253],[3,93],[4,24],[4,148],[5,82],[6,111],[7,88],[8,41],[9,93],[11,6],[12,53],[15,1],[17,1],[18,75],[21,1],[23,1],[25,21],[27,56],[29,46],[33,31],[36,28],[39,32],[41,47],[46,1],[51,31],[58,1],[67,1],[78,1]];
  const AR_BASE = "https://everyayah.com/data/Alafasy_64kbps/";
  const TA_SOURCES = [
    { id: "makarem", kind: "ayah", name: "Форсӣ • Макорими Шерозӣ", sub: "Оят ба оят • овози Кабирӣ", base: "https://everyayah.com/data/translations/Makarem_Kabiri_16Kbps/" },
    { id: "fooladvand", kind: "ayah", name: "Форсӣ • Фӯлодванд", sub: "Оят ба оят • овози Ҳидоятфар", base: "https://everyayah.com/data/translations/Fooladvand_Hedayatfar_40Kbps/" },
    { id: "tabari", kind: "tabari", name: "Арабӣ • Тафсири Табарӣ", sub: "Хулосаи тафсир, қисм ба қисм" },
    { id: "own", kind: "own", name: "Тоҷикӣ • MP3-и худам", sub: "Тафсири тоҷикиро аз телефон илова кунед" }
  ];
  const TFV = $("tab-tafsir");
  function inTafsir() { return TFV.classList.contains("active"); }
  const ta = $("tafsir-audio");
  const taState = {
    src: storage.get("qt_ta_src", "makarem"),
    ar: storage.get("qt_ta_ar", false),
    rate: storage.get("qt_ta_rate", 1),
    own: storage.get("qt_ta_own", {}),
    juz: 1, list: [], idx: 0, step: 0, objUrl: null, playing: false
  };
  function taSource() { return TA_SOURCES.find((x) => x.id === taState.src) || TA_SOURCES[0]; }
  function surahRow(n) { return SURAHS.find((x) => x[0] === n) || [n, "", "", 0, 0]; }

  function juzAyahs(j) {
    const out = [];
    let [s, a] = JUZ_START[j - 1];
    const end = j < 30 ? JUZ_START[j] : [115, 1];
    while (!(s === end[0] && a === end[1]) && s <= 114) {
      out.push([s, a]);
      a++;
      if (a > surahRow(s)[3]) { s++; a = 1; }
    }
    return out;
  }
  async function taJson(url) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(r.status);
      return await r.json();
    } catch (e) {
      if (!IS_ANDROID) throw e;
      const r2 = await fetch("/__proxy?u=" + encodeURIComponent(url));
      if (!r2.ok) throw new Error("proxy");
      return await r2.json();
    }
  }
  async function tabariList() {
    const c = storage.get("qt_tabari", null);
    if (c && c.length) return c;
    const j = await taJson("https://www.mp3quran.net/api/v3/tafsir?tafsir=1&language=ar");
    const soar = (j.tafasir && j.tafasir.soar) || [];
    const rows = soar.map((x) => [x.sura_id, x.url, x.name]);
    storage.set("qt_tabari", rows);
    return rows;
  }
  async function buildList(j) {
    const src = taSource();
    if (src.kind === "ayah") return juzAyahs(j).map(([s, a]) => ({ s, a }));
    if (src.kind === "own") return (taState.own[j] || []).map((f, i) => ({ own: f.k, label: f.name, i }));
    // tabari: sections of surahs that fall inside this juz
    const ay = juzAyahs(j);
    const range = {};
    ay.forEach(([s, a]) => { range[s] = range[s] || [a, a]; range[s][1] = a; });
    const rows = await tabariList();
    return rows.filter(([sid, , name]) => {
      if (!range[sid]) return false;
      const m = String(name).match(/(\d+)\D+(\d+)/);
      if (!m) return true;
      const from = +m[1], to = +m[2];
      return to >= range[sid][0] && from <= range[sid][1];
    }).map(([s, url, name]) => ({ s, url, label: name }));
  }
  function pad3t(n) { return String(n).padStart(3, "0"); }
  function taKey(it, step) {
    if (it.url) { let h = 0; for (const ch of it.url) h = (h * 31 + ch.charCodeAt(0)) | 0; return "ta_tb_" + (h >>> 0).toString(36); }
    const f = pad3t(it.s) + pad3t(it.a);
    return (step === 0 && taState.ar ? "ta_ar_" : "ta_" + taState.src + "_") + f;
  }
  function taRemote(it, step) {
    if (it.url) return it.url;
    const file = pad3t(it.s) + pad3t(it.a) + ".mp3";
    return (step === 0 && taState.ar ? AR_BASE : taSource().base) + file;
  }
  let taDlCache = storage.get("qt_ta_dl", {});
  function taDlId(j) { return taState.src + (taSource().kind === "ayah" && taState.ar ? "+ar" : "") + "_" + j; }
  function taIsDl(j) { return !!taDlCache[taDlId(j)]; }
  async function itemUrl(it, step) {
    const src = taSource();
    if (!it.own) {
      const cached = await loadOfflineBlob(taKey(it, step));
      if (cached) {
        if (taState.objUrl) URL.revokeObjectURL(taState.objUrl);
        taState.objUrl = URL.createObjectURL(cached);
        return taState.objUrl;
      }
    }
    if (it.own) {
      const blob = await loadOfflineBlob(it.own);
      if (!blob) return null;
      if (taState.objUrl) URL.revokeObjectURL(taState.objUrl);
      taState.objUrl = URL.createObjectURL(blob);
      return taState.objUrl;
    }
    if (it.url) return it.url;
    const file = pad3t(it.s) + pad3t(it.a) + ".mp3";
    return (step === 0 && taState.ar ? AR_BASE : src.base) + file;
  }
  function stepsOf(it) { return it.a && taState.ar ? 2 : 1; }

  async function taPlayCurrent() {
    const it = taState.list[taState.idx];
    if (!it) { taStop(); return; }
    const url = await itemUrl(it, taState.step);
    if (!url) { showToast("Файл ёфт нашуд"); taStop(); return; }
    if (!audio.paused) audio.pause();
    ta.src = url;
    ta.playbackRate = taState.rate;
    ta.play().catch(() => {});
    taState.playing = true;
    renderTaNow();
    // pre-load the next ayah so it starts without a gap
    const nx = taState.list[taState.idx + 1];
    if (nx && nx.a && !taIsDl(taState.juz)) { const pre = new Audio(); pre.preload = "auto"; pre.src = taRemote(nx, 0); }
    saveTaPos();
  }
  function taStop() {
    ta.pause();
    taState.playing = false;
    renderTaNow();
  }
  function taNext() {
    const it = taState.list[taState.idx];
    if (it && taState.step + 1 < stepsOf(it)) { taState.step++; taPlayCurrent(); return; }
    if (taState.idx + 1 < taState.list.length) { taState.idx++; taState.step = 0; taPlayCurrent(); return; }
    if (taState.juz < 30 && taSource().kind !== "own") {
      showToast("Пораи " + (taState.juz + 1));
      openJuz(taState.juz + 1, 0, true);
      return;
    }
    taStop();
  }
  ta.addEventListener("ended", taNext);
  ta.addEventListener("error", () => {
    if (!ta.getAttribute("src")) return;
    taStop();
    showToast("Садо боргирӣ нашуд — интернетро санҷед");
  });
  ta.addEventListener("play", () => { taState.playing = true; setTaIcons(); $("ta-disc").classList.add("on"); gridIfChanged(); paintTaMini(); });
  ta.addEventListener("pause", () => { taState.playing = false; setTaIcons(); $("ta-disc").classList.remove("on"); gridIfChanged(); paintTaMini(); });
  audio.addEventListener("play", () => { if (!ta.paused) ta.pause(); });

  const taWave = makeWave($("ta-wave"), $("ta-seek"), () => !ta.paused);
  ta.addEventListener("play", () => taWave.kick());
  ta.addEventListener("pause", () => taWave.kick());
  function setTaIcons() {
    $("ta-play").innerHTML = taState.playing ? ico("pause") : ico("play", "play-ico");
    $("ta-play").classList.toggle("is-playing", taState.playing);
  }
  function renderTaNow() {
    const it = taState.list[taState.idx];
    const n = taState.list.length;
    setTaIcons();
    $("ta-seek").max = Math.max(0, n - 1);
    $("ta-seek").value = taState.idx;
    fillRange($("ta-seek"));
    taWave.draw();
    $("ta-idx").textContent = n ? taState.idx + 1 : 0;
    $("ta-total").textContent = n;
    paintTaMini();
    if (!it) {
      $("ta-sar").textContent = "";
      $("ta-stg").textContent = taSource().kind === "own" ? "Ҳоло MP3 нест" : "";
      $("ta-pos").textContent = taSource().kind === "own" ? "Файлҳои тафсирро барои ин пора илова кунед" : "";
      return;
    }
    if (it.own) {
      $("ta-sar").textContent = "تفسير";
      $("ta-stg").textContent = it.label;
      $("ta-pos").textContent = "Файли " + (it.i + 1) + " аз " + n;
    } else {
      const sr = surahRow(it.s);
      $("ta-sar").textContent = "سورة " + sr[2];
      $("ta-stg").textContent = it.s + ". " + sr[1];
      $("ta-pos").textContent = it.a
        ? "Ояти " + it.a + (taState.ar ? (taState.step === 0 ? " • арабӣ" : " • тарҷума") : "")
        : "Қисми " + (taState.idx + 1) + " аз " + n;
    }
    document.querySelectorAll(".ta-chip").forEach((c) => c.classList.toggle("on", it.s && +c.dataset.s === it.s));
  }
  function renderChips() {
    const wrap = $("ta-chips");
    const src = taSource();
    $("ta-sec-title").style.display = src.kind === "own" ? "none" : "";
    if (src.kind === "own") { wrap.innerHTML = ""; return; }
    const seen = [];
    taState.list.forEach((it, i) => { if (!seen.find((x) => x.s === it.s)) seen.push({ s: it.s, i }); });
    wrap.innerHTML = seen.map((x) => `<button class="ta-chip" data-s="${x.s}" data-i="${x.i}">${x.s}. ${esc(surahRow(x.s)[1])}</button>`).join("");
    wrap.querySelectorAll(".ta-chip").forEach((c) => (c.onclick = () => { taState.idx = +c.dataset.i; taState.step = 0; taPlayCurrent(); }));
  }
  function renderOwn() {
    const box = $("ta-own");
    if (taSource().kind !== "own") { box.innerHTML = ""; return; }
    const files = taState.own[taState.juz] || [];
    box.innerHTML = `<div class="glass ta-own-card">
      <div class="ta-own-head"><b>MP3-ҳои пораи ${taState.juz}</b><label class="pill active">${ico("plus")}Илова<input type="file" accept="audio/*" multiple hidden id="ta-own-pick"/></label></div>
      ${files.length ? files.map((f, i) => `<div class="ta-file${i === taState.idx ? " cur" : ""}" data-i="${i}"><span class="n">${i + 1}</span><span class="t">${esc(f.name)}</span><button class="dl-btn" data-del="${i}">${ico("close")}</button></div>`).join("") : `<div class="ta-empty">Тафсири тоҷикии ин пораро (MP3) аз телефон интихоб кунед — барнома онро нигоҳ медорад ва бе интернет мехонад.</div>`}
    </div>`;
    $("ta-own-pick").addEventListener("change", addOwnFiles);
    box.querySelectorAll(".ta-file").forEach((el) => (el.onclick = async (e) => {
      const del = e.target.closest("[data-del]");
      if (del) {
        e.stopPropagation();
        const i = +del.dataset.del, f = files[i];
        files.splice(i, 1);
        taState.own[taState.juz] = files;
        storage.set("qt_ta_own", taState.own);
        deleteOfflineBlob(f.k);
        taStop();
        taState.list = await buildList(taState.juz);
        taState.idx = 0;
        renderOwn(); renderTaNow();
        return;
      }
      taState.idx = +el.dataset.i; taState.step = 0; taPlayCurrent(); renderOwn();
    }));
  }
  async function addOwnFiles(e) {
    const fs = Array.from(e.target.files || []);
    if (!fs.length) return;
    fs.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    const arr = taState.own[taState.juz] || [];
    showToast("Илова мешавад…");
    for (const f of fs) {
      const k = "own_" + taState.juz + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      if (await saveOfflineBlob(k, f)) arr.push({ k, name: f.name.replace(/\.[^.]+$/, "") });
    }
    taState.own[taState.juz] = arr;
    storage.set("qt_ta_own", taState.own);
    taState.list = await buildList(taState.juz);
    renderOwn(); renderTaNow(); renderJuzGrid();
    showToast(fs.length + " файл илова шуд ✓");
  }

  let taDlBusy = false;
  function paintTaDl() {
    const own = taSource().kind === "own";
    $("ta-dl").style.display = own || !taState.list.length ? "none" : "";
    const p = juzDl.get(taState.juz);
    const done = taIsDl(taState.juz);
    $("ta-dl").classList.toggle("busy", p !== undefined);
    $("ta-dl").classList.toggle("done", done);
    if (p !== undefined) {
      $("ta-dl-title").textContent = "Зеркашӣ… " + Math.round(p * 100) + "%";
      $("ta-dl-sub").textContent = "Пораи " + taState.juz + " • гӯш карданро давом диҳед";
    } else {
      $("ta-dl-title").textContent = done ? "Ин пора дар телефон ҳаст" : "Зеркашии ин пора";
      $("ta-dl-sub").textContent = done ? "Бе интернет гӯш кардан мумкин" : "Барои гӯш кардан бе интернет";
    }
    $("ta-dl-fill").style.width = (p !== undefined ? Math.round(p * 100) : done ? 100 : 0) + "%";
  }
  $("ta-dl").onclick = () => downloadJuz(taState.juz);

  function renderSources() {
    const wrap = $("ta-sources");
    wrap.innerHTML = TA_SOURCES.map((x) => `<button class="src-card${x.id === taState.src ? " on" : ""}" data-src="${x.id}"><span class="src-dot"></span><span class="src-txt"><b>${esc(x.name)}</b><small>${esc(x.sub)}</small></span></button>`).join("");
    wrap.querySelectorAll("[data-src]").forEach((b) => (b.onclick = () => {
      if (taState.src === b.dataset.src) return;
      taStop();
      taState.src = b.dataset.src;
      taState.list = []; taState.idx = 0; taState.step = 0;
      storage.set("qt_ta_src", taState.src);
      renderSources(); renderJuzGrid();
    }));
    $("ta-ar-row").style.display = taSource().kind === "ayah" ? "" : "none";
    $("ta-ar-toggle").classList.toggle("on", taState.ar);
  }
  $("ta-ar-toggle").onclick = () => {
    taState.ar = !taState.ar;
    storage.set("qt_ta_ar", taState.ar);
    $("ta-ar-toggle").classList.toggle("on", taState.ar);
  };

  function renderJuzGrid() {
    const grid = $("juz-grid");
    const own = taSource().kind === "own";
    let html = "";
    for (let j = 1; j <= 30; j++) {
      const st = JUZ_START[j - 1];
      const cnt = own ? (taState.own[j] || []).length : 0;
      const cur = taState.juz === j && taState.list.length && taState.listSrc === taState.src;
      const dl = juzDl.get(j);
      html += `<div class="juz-card${cur ? " last" : ""}${cur && taState.playing ? " playing" : ""}" data-juz="${j}">
        ${dl !== undefined ? `<span class="jring">${ringHtml(dl)}</span>` : (cnt || (!own && taIsDl(j)) ? `<span class="jok">${ico("check")}</span>` : "")}
        <div class="jn">${ico("star8")}<span>${j}</span></div>
        <div class="jt">Пораи ${j}</div>
        <div class="js">${own ? (cnt ? cnt + " файл" : "MP3 илова кунед") : esc(surahRow(st[0])[1]) + " " + st[1]}</div>
        ${cur && taState.playing ? `<span class="jeq"><i></i><i></i><i></i></span>` : ""}
      </div>`;
    }
    grid.innerHTML = html;
    grid.querySelectorAll("[data-juz]").forEach((el) => {
      const j = parseInt(el.dataset.juz, 10);
      let t = 0, held = false, x0 = 0, y0 = 0;
      el.addEventListener("pointerdown", (e) => {
        held = false; x0 = e.clientX; y0 = e.clientY;
        clearTimeout(t);
        t = setTimeout(() => { held = true; buzz(18); openJuzSheet(j); }, 480);
      });
      el.addEventListener("pointermove", (e) => { if (Math.abs(e.clientX - x0) > 10 || Math.abs(e.clientY - y0) > 10) clearTimeout(t); });
      el.addEventListener("pointerup", () => clearTimeout(t));
      el.addEventListener("pointercancel", () => clearTimeout(t));
      el.addEventListener("contextmenu", (e) => e.preventDefault());
      el.onclick = () => {
        if (held) { held = false; return; }
        const cur = taState.juz === j && taState.list.length && taState.listSrc === taState.src;
        if (cur) { scrollTafsirTop(); if (!taState.playing) $("ta-play").click(); return; }
        openJuz(j, 0, true);
      };
    });
  }
  let gridKey = "";
  function gridIfChanged() {
    clearTimeout(gridIfChanged._t);
    gridIfChanged._t = setTimeout(() => {
      const k = taState.juz + "|" + taState.playing + "|" + taState.src + "|" + taState.list.length;
      if (k !== gridKey) { gridKey = k; renderJuzGrid(); }
    }, 250);
  }
  function scrollTafsirTop() { TFV.scrollTo({ top: 0, behavior: "smooth" }); }

  // ---- download a whole juz (works while another juz is playing) ----
  const juzDl = new Map();
  async function listFor(j) {
    if (taState.juz === j && taState.listSrc === taState.src && taState.list.length) return taState.list;
    return buildList(j);
  }
  async function downloadJuz(j) {
    if (juzDl.has(j) || taIsDl(j) || taSource().kind === "own") return;
    juzDl.set(j, 0);
    paintJuzDl(j);
    let list;
    try { list = await listFor(j); } catch (e) { juzDl.delete(j); paintJuzDl(j); showToast("Рӯйхат боргирӣ нашуд — интернетро санҷед"); return; }
    const jobs = [];
    list.forEach((it) => { for (let st = 0; st < stepsOf(it); st++) jobs.push([it, st]); });
    let done = 0, fails = 0, idx = 0, last = 0;
    async function worker() {
      while (idx < jobs.length) {
        const [it, st] = jobs[idx++];
        const key = taKey(it, st);
        try {
          if (!(await loadOfflineBlob(key))) await saveOfflineBlob(key, await fetchProgress(taRemote(it, st)));
        } catch (e) { fails++; }
        done++;
        juzDl.set(j, done / jobs.length);
        const now = performance.now();
        if (now - last > 200) { last = now; paintJuzDl(j); }
      }
    }
    await Promise.all([worker(), worker(), worker(), worker()]);
    juzDl.delete(j);
    if (!fails) { taDlCache[taDlId(j)] = 1; storage.set("qt_ta_dl", taDlCache); showToast("Пораи " + j + " дар телефон захира шуд ✓"); }
    else showToast("Пораи " + j + ": " + fails + " файл зеркашӣ нашуд — дубора кӯшиш кунед");
    paintJuzDl(j);
  }
  function paintJuzDl(j) {
    const card = document.querySelector(`.juz-card[data-juz="${j}"]`);
    if (card) {
      let r = card.querySelector(".jring");
      const p = juzDl.get(j);
      if (p === undefined) { renderJuzGrid(); }
      else {
        if (!r) { const ok = card.querySelector(".jok"); if (ok) ok.remove(); r = document.createElement("span"); r.className = "jring"; card.appendChild(r); }
        r.innerHTML = ringHtml(p);
      }
    }
    if (sheetJuz === j) paintJuzSheet();
    if (taState.juz === j) paintTaDl();
  }

  // ---- hold-on-juz sheet ----
  let sheetJuz = 0;
  function openJuzSheet(j) {
    sheetJuz = j;
    const st = JUZ_START[j - 1];
    $("js-title").textContent = "Пораи " + j;
    $("js-sub").textContent = taSource().name + " • аз " + surahRow(st[0])[1] + " " + st[1];
    paintJuzSheet();
    $("juz-sheet").classList.add("open");
  }
  function closeJuzSheet() { $("juz-sheet").classList.remove("open"); sheetJuz = 0; }
  function paintJuzSheet() {
    const j = sheetJuz, own = taSource().kind === "own";
    const p = juzDl.get(j), done = taIsDl(j);
    const b = $("js-dl");
    b.style.display = own ? "none" : "";
    b.classList.toggle("busy", p !== undefined);
    b.classList.toggle("done", done);
    $("js-dl-title").textContent = p !== undefined ? "Зеркашӣ… " + Math.round(p * 100) + "%" : done ? "Дар телефон ҳаст ✓" : "Зеркашӣ барои офлайн";
    $("js-dl-sub").textContent = p !== undefined ? "Метавонед дигар пораро гӯш кунед" : done ? "Бе интернет гӯш кардан мумкин" : "Бе интернет гӯш кунед";
    $("js-dl-fill").style.width = (p !== undefined ? Math.round(p * 100) : done ? 100 : 0) + "%";
    const playingThis = taState.juz === j && taState.playing;
    $("js-play-sub").textContent = playingThis ? "Ҳоло мехонад" : "Аз ояти аввал";
  }
  $("js-close").onclick = closeJuzSheet;
  $("juz-sheet").addEventListener("click", (e) => { if (e.target.id === "juz-sheet") closeJuzSheet(); });
  $("js-play").onclick = () => { const j = sheetJuz; closeJuzSheet(); openJuz(j, 0, true); };
  $("js-dl").onclick = () => { if (sheetJuz) downloadJuz(sheetJuz); };

  // ---- tafsir mini bar (stays at the bottom while tafsir plays) ----
  function paintTaMini() {
    const bar = $("ta-mini");
    const loaded = !!ta.getAttribute("src") && taState.list.length > 0;
    const show = loaded && (taState.playing || activeMediaIsTa());
    bar.classList.toggle("visible", show);
    document.body.classList.toggle("ta-mini-on", show);
    if (!show) { updateMiniPlayerVisibility(); return; }
    const it = taState.list[taState.idx];
    $("ta-mini-title").textContent = "Тафсир • Пораи " + taState.juz;
    $("ta-mini-sub").textContent = it ? (it.own ? it.label : surahRow(it.s)[1] + (it.a ? ", ояти " + it.a : "")) : "";
    $("ta-mini-play").innerHTML = taState.playing ? ico("pause") : ico("play");
    updateMiniPlayerVisibility();
  }
  function activeMediaIsTa() { try { return activeMedia === "ta"; } catch (e) { return false; } }
  $("ta-mini-play").onclick = (e) => { e.stopPropagation(); $("ta-play").click(); };
  $("ta-mini-stop").onclick = (e) => { e.stopPropagation(); taFullStop(); };
  $("ta-mini-open").onclick = () => { if (!inTafsir()) switchTab("tafsir"); setTimeout(scrollTafsirTop, 80); };
  function taFullStop() {
    ta.pause();
    ta.removeAttribute("src");
    taState.playing = false;
    renderTaNow(); renderJuzGrid();
    $("ta-mini").classList.remove("visible");
    document.body.classList.remove("ta-mini-on");
    try { activeMedia = "q"; } catch (e) {}
    if (IS_ANDROID && audio.paused && !natureActive()) { try { window.AndroidApp.mediaStop(); } catch (e) {} }
    updateMiniPlayerVisibility();
  }
  function saveTaPos() {
    const it = taState.list[taState.idx];
    let label = "";
    if (it) label = it.own ? it.label : surahRow(it.s)[1] + (it.a ? ", ояти " + it.a : "");
    storage.set("qt_ta_last", { src: taState.src, juz: taState.juz, idx: taState.idx, label });
  }
  function applyTfMode() {}
  let taToken = 0;
  async function openJuz(j, idx, autoplay, quiet) {
    const token = ++taToken;
    const same = taState.juz === j && taState.listSrc === taState.src && taState.list.length > 0 && (idx === undefined || taState.playing);
    if (!quiet) { if (!inTafsir()) switchTab("tafsir"); scrollTafsirTop(); }
    $("tf-title").textContent = "Пораи " + j;
    $("tf-sub").textContent = taSource().name;
    $("tf-juz-label").textContent = "Пораи " + j + " аз 30";
    $("ta-juz-no").textContent = j;
    $("tf-prev").disabled = j <= 1;
    $("tf-next").disabled = j >= 30;
    if (same) { renderChips(); renderOwn(); renderTaNow(); paintTaDl(); taWave.resize(); return; }
    if (taState.juz !== j || idx === undefined) taStop();
    taState.juz = j;
    taState.list = [];
    taState.idx = 0; taState.step = 0;
    $("ta-stg").textContent = "Боргирӣ…"; $("ta-sar").textContent = ""; $("ta-pos").textContent = "";
    try {
      const list = await buildList(j);
      if (token !== taToken) return;
      taState.list = list;
      taState.listSrc = taState.src;
    } catch (e) {
      if (token !== taToken) return;
      $("ta-stg").textContent = "Рӯйхат боргирӣ нашуд";
      $("ta-pos").textContent = "Интернетро санҷед ва дубора кушоед";
      return;
    }
    taState.idx = Math.min(idx || 0, Math.max(0, taState.list.length - 1));
    renderChips(); renderOwn(); renderTaNow(); paintTaDl(); taWave.resize();
    if (autoplay && taState.list.length) taPlayCurrent();
  }
  function closeTafsir() { renderJuzGrid(); }
  $("tf-prev").onclick = () => { if (taState.juz > 1) openJuz(taState.juz - 1, 0, taState.playing); };
  $("tf-next").onclick = () => { if (taState.juz < 30) openJuz(taState.juz + 1, 0, taState.playing); };
  $("ta-play").onclick = () => {
    if (!taState.list.length) { if (taSource().kind === "own") showToast("Аввал MP3 илова кунед"); return; }
    if (taState.playing) ta.pause();
    else if (ta.getAttribute("src") && ta.currentTime > 0 && !ta.ended) ta.play().catch(() => {});
    else taPlayCurrent();
  };
  $("ta-fwd").onclick = () => { if (taState.idx + 1 < taState.list.length) { taState.idx++; taState.step = 0; taPlayCurrent(); } };
  $("ta-back10").onclick = () => { if (taState.idx > 0) { taState.idx--; taState.step = 0; taPlayCurrent(); } };
  $("ta-seek").addEventListener("change", (e) => { taState.idx = +e.target.value; taState.step = 0; taPlayCurrent(); });
  $("ta-seek").addEventListener("input", (e) => {
    const it = taState.list[+e.target.value];
    if (it) $("ta-idx").textContent = (+e.target.value + 1);
  });
  document.querySelectorAll("[data-tarate]").forEach((b) => {
    b.classList.toggle("active", parseFloat(b.dataset.tarate) === taState.rate);
    b.onclick = () => {
      taState.rate = parseFloat(b.dataset.tarate);
      storage.set("qt_ta_rate", taState.rate);
      ta.playbackRate = taState.rate;
      document.querySelectorAll("[data-tarate]").forEach((x) => x.classList.toggle("active", x === b));
    };
  });
  renderSources();

  // ==========================================================
  //   ТАНЗИМОТ, ЛАРЗИШ ВА АНИМАТСИЯ
  // ==========================================================
  function buzz(ms) {
    if (!state.vibe) return;
    try { if (navigator.vibrate) navigator.vibrate(ms || 8); } catch (e) {}
  }
  function applyBtnShape(v) {
    state.btnShape = v;
    storage.set("qt_btnshape", v);
    document.documentElement.setAttribute("data-btn", v);
    document.querySelectorAll("[data-shape]").forEach((b) => b.classList.toggle("active", b.dataset.shape === v));
  }
  document.querySelectorAll("[data-shape]").forEach((b) => (b.onclick = () => applyBtnShape(b.dataset.shape)));
  applyBtnShape(state.btnShape);
  function applyAnimPref() { document.documentElement.classList.toggle("no-anim", !state.anim); }
  $("set-dark").onclick = () => applyTheme(state.theme === "dark" ? "light" : "dark");
  $("set-vibe").classList.toggle("on", state.vibe);
  $("set-vibe").onclick = () => { state.vibe = !state.vibe; storage.set("qt_vibe", state.vibe); $("set-vibe").classList.toggle("on", state.vibe); buzz(15); };
  $("set-anim").classList.toggle("on", state.anim);
  $("set-anim").onclick = () => { state.anim = !state.anim; storage.set("qt_anim", state.anim); $("set-anim").classList.toggle("on", state.anim); applyAnimPref(); };
  let natBusy = false;
  $("nat-dl-all").onclick = async () => {
    if (natBusy) return;
    natBusy = true;
    const btn = $("nat-dl-all"), lab = btn.querySelector("span");
    btn.classList.add("busy");
    let ok = 0;
    const ids = ["rain", "thunder", "wind", "river", "birds", "sea"];
    for (let i = 0; i < ids.length; i++) {
      lab.textContent = "Зеркашӣ… " + (i + 1) + " / " + ids.length;
      try { await mediaUrl(ids[i]); ok++; } catch (e) {}
    }
    btn.classList.remove("busy");
    lab.textContent = "Ҳамаи садоҳоро зеркашӣ кардан";
    natBusy = false;
    showToast(ok === ids.length ? "Ҳама садоҳо ва видео дар телефон захира шуданд ✓" : ok + " аз " + ids.length + " зеркашӣ шуд — интернетро санҷед");
  };

  // Soft press (iPhone-like): gently sink while held, glide back when released
  const PRESS_SEL = "button, .pill, .surah-item, .juz-card, .book-item, .rc, .scene-btn, .src-card, .nature-card, .continue-card, label.pill, .accent-dot";
  let pressT = 0, pressEl = null, pressX = 0, pressY = 0;
  function clearPress() {
    clearTimeout(pressT);
    if (pressEl) pressEl.classList.remove("pressing");
    pressEl = null;
  }
  document.addEventListener("pointerdown", (e) => {
    const t = e.target.closest(PRESS_SEL);
    if (!t || t.disabled) return;
    clearPress();
    pressX = e.clientX; pressY = e.clientY;
    pressEl = t;
    pressT = setTimeout(() => { if (pressEl === t) t.classList.add("pressing"); }, 60);
  }, { passive: true });
  document.addEventListener("pointermove", (e) => {
    if (pressEl && (Math.abs(e.clientX - pressX) > 8 || Math.abs(e.clientY - pressY) > 8)) clearPress();
  }, { passive: true });
  document.addEventListener("pointerup", () => setTimeout(clearPress, 90), { passive: true });
  document.addEventListener("pointercancel", clearPress, { passive: true });
  document.addEventListener("scroll", clearPress, { passive: true, capture: true });
  document.addEventListener("click", (e) => { if (e.target.closest("button, .surah-item, .juz-card, .book-item, .scene-btn, .src-card")) buzz(8); }, true);

  // Scroll reveal — items float in when scrolling down and up
  const REVEAL_SEL = ".surah-item, .juz-card, .book-item, .nature-card, .set-card, .scene-btn, .src-card, .continue-card, .tf-settings, .set-group-title, .juz-head";
  let revealObs = null;
  if ("IntersectionObserver" in window) {
    revealObs = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        const el = en.target;
        if (en.isIntersecting) {
          el.classList.add("in");
          revealObs.unobserve(el);
        }
      });
    }, { root: null, rootMargin: "0px 0px -4% 0px", threshold: 0.06 });
  }
  function observeReveal(root) {
    if (!revealObs) return;
    (root || document).querySelectorAll(REVEAL_SEL).forEach((el) => {
      if (el._rv) return;
      el._rv = 1;
      el.classList.add("rv");
      revealObs.observe(el);
    });
  }
  const mo = new MutationObserver(() => observeReveal($("main-scroll")));
  mo.observe($("main-scroll"), { childList: true, subtree: true });

  window.__updateCarousel = () => centerReciter(false);

  // Tabs slide in from the side of the tapped button
  const TAB_ORDER = ["player", "surahs", "tafsir", "nature", "books", "theme"];
  let curTabIdx = 0;
  const _switchTab = switchTab;
  switchTab = function (name) {
    _switchTab(name);
    const inTa = name === "tafsir";
    document.body.classList.toggle("in-tafsir", inTa);
    const bv = $("bg-video"), tv = $("tv-video");
    if (inTa) { if (tv.getAttribute("src")) tv.play().catch(() => {}); setTimeout(() => { if (inTafsir()) bv.pause(); }, 500); }
    else { if (bv.getAttribute("src")) bv.play().catch(() => {}); setTimeout(() => { if (!inTafsir()) tv.pause(); }, 500); }
    if (inTa) requestAnimationFrame(() => taWave.resize());
    if (name === "player") requestAnimationFrame(() => { centerReciter(false); wave.resize(); });
    if (name === "theme") renderLicenses();
  };
  document.querySelectorAll(".nav-btn").forEach((btn) => (btn.onclick = () => switchTab(btn.dataset.tab)));
  $("mini-open").onclick = () => switchTab("player");

  // Surah title animates each time the surah changes
  const _loadAndPlay = loadAndPlay;
  loadAndPlay = function (num, autoPlay, custom) {
    ["now-ar", "now-tg"].forEach((id) => {
      const el = $(id);
      el.classList.remove("swap"); void el.offsetWidth; el.classList.add("swap");
    });
    return _loadAndPlay(num, autoPlay, custom);
  };

  // ==========================================================
  //   v5: экрани пурра, пахш дар фон, кашиши охири рӯйхат
  // ==========================================================
  // Status-bar / navigation-bar sizes from Android (the app draws to the screen edges)
  window.__insets = function (t, b) {
    const rs = document.documentElement.style;
    rs.setProperty("--sat-n", (t || 0) + "px");
    rs.setProperty("--sab-n", (b || 0) + "px");
    requestAnimationFrame(moveNavInd);
  };
  if (IS_ANDROID) {
    try { const v = String(window.AndroidApp.getInsets()).split(","); window.__insets(+v[0], +v[1]); } catch (e) {}
  }

  // Background playback: notification with controls, keeps playing with the screen off
  let activeMedia = "q", notifAsked = storage.get("qt_notif_asked", false);
  let msInit = false;
  function mediaSessionUpdate(t, s2, playing) {
    if (!("mediaSession" in navigator)) return;
    try {
      if (!msInit) {
        msInit = true;
        const h = (a, f) => { try { navigator.mediaSession.setActionHandler(a, f); } catch (e) {} };
        h("play", () => window.__media("toggle"));
        h("pause", () => window.__media("toggle"));
        h("previoustrack", () => window.__media("prev"));
        h("nexttrack", () => window.__media("next"));
        h("stop", () => window.__media("stop"));
      }
      navigator.mediaSession.metadata = new MediaMetadata({ title: t, artist: s2, album: "Қуръон ва Табиат",
        artwork: [{ src: "icon-192.png", sizes: "192x192", type: "image/png" }, { src: "icon.png", sizes: "512x512", type: "image/png" }] });
      navigator.mediaSession.playbackState = playing ? "playing" : "paused";
    } catch (e) {}
  }
  function mediaReport() {
    const qP = !audio.paused, tP = !ta.paused, nP = natureActive();
    const playing = qP || tP || nP;
    let t, s2;
    const main = qP ? "q" : tP ? "ta" : activeMedia;
    const mainLoaded = main === "ta" ? !!ta.getAttribute("src") : !!audio.getAttribute("src") && state.everPlayed;
    if (qP || tP) mainStopped = false;
    if (!qP && !tP && nP && !mainHeld && (!mainLoaded || mainStopped)) {
      t = "Садоҳои табиат";
      s2 = NATURE_SOUNDS.filter((x) => natureEls[x.id] && !natureEls[x.id].paused).map((x) => x.label).join(" • ") || "Садои худам";
    } else if (main === "ta") {
      const it = taState.list[taState.idx];
      t = "Тафсир • Пораи " + taState.juz;
      s2 = it ? (it.own ? it.label : surahRow(it.s)[1] + (it.a ? ", ояти " + it.a : "")) : taSource().name;
    } else {
      t = $("now-tg").textContent || "Қуръон ва Табиат";
      s2 = getCurrentReciter().name + (nP ? " • бо садои табиат" : "");
    }
    mediaSessionUpdate(t, s2, playing);
    if (!IS_ANDROID || window.__IOS_APP) return;
    if (playing && !notifAsked) {
      notifAsked = true; storage.set("qt_notif_asked", true);
      try { window.AndroidApp.uiTask(2); } catch (e) {}
    }
    try { window.AndroidApp.mediaUpdate(t, s2, playing); } catch (e) {}
  }
  audio.addEventListener("play", () => { activeMedia = "q"; mediaReport(); });
  audio.addEventListener("pause", mediaReport);
  ta.addEventListener("play", () => { activeMedia = "ta"; mediaReport(); });
  ta.addEventListener("pause", () => { if (activeMedia === "ta") mediaReport(); });
  function natureActive() {
    return Object.values(natureEls).some((el) => !el.paused) || !$("custom-nature-audio").paused;
  }
  let natHeld = [], mainHeld = null;
  function pauseEverything() {
    mainHeld = { q: !audio.paused, ta: !ta.paused };
    natHeld = [];
    Object.values(natureEls).forEach((el) => { if (!el.paused) { el.pause(); natHeld.push(el); } });
    const cn = $("custom-nature-audio");
    if (!cn.paused) { cn.pause(); natHeld.push(cn); }
    audio.pause(); ta.pause();
    stopBookTTS();
    clearInterval(thunderIv); thunderIv = null;
  }
  function resumeEverything() {
    if (!mainHeld || (!mainHeld.q && !mainHeld.ta && !natHeld.length)) {
      if (activeMedia === "ta") $("ta-play").click(); else togglePlay();
    } else {
      if (mainHeld.q) audio.play().catch(() => {});
      if (mainHeld.ta) ta.play().catch(() => {});
      natHeld.forEach((el) => el.play().catch(() => {}));
    }
    mainHeld = null; natHeld = [];
  }
  let mainStopped = false;
  function stopEverything() {
    pauseEverything();
    mainStopped = true;
    mainHeld = null; natHeld = [];
    // nature sliders back to zero
    document.querySelectorAll(".n-tile").forEach((card) => {
      const r = card.querySelector("input");
      r.value = 0; fillRange(r);
      card.classList.remove("on");
      const v = card.querySelector(".n-val"); if (v) v.textContent = "0%";
    });
    Object.values(natureEls).forEach((el) => { el._vol = 0; });
    $("book-custom-audio").pause();
    clearTimeout(state.sleepTimer);
    if (state.sleepEnd) stopSleep(true);
  }
  window.__media = function (cmd) {
    if (cmd === "stop") {
      stopEverything();
      try { window.AndroidApp.mediaStop(); } catch (e) {}
      return;
    }
    if (cmd === "toggle") {
      if (!audio.paused || !ta.paused || natureActive()) pauseEverything(); else resumeEverything();
      mediaReport();
      return;
    }
    if (activeMedia === "ta") {
      if (cmd === "next") $("ta-fwd").click();
      else if (cmd === "prev") $("ta-back10").click();
    } else {
      if (cmd === "next") $("btn-next").click();
      else if (cmd === "prev") $("btn-prev").click();
    }
  };

  // Pull past the end of a list: it stretches softly and a white-gold glow appears
  function attachOverscroll(scroller, host) {
    const top = document.createElement("div"), bot = document.createElement("div");
    top.className = "os-glow top"; bot.className = "os-glow bottom";
    host.appendChild(top); host.appendChild(bot);
    let y0 = null, edge = 0, pull = 0;
    const tgt = scroller.querySelector(".panel-inner") || scroller.firstElementChild || scroller;
    function place() {}
    function release() {
      if (pull) {
        tgt.style.transition = "transform 0.7s cubic-bezier(.32,.72,0,1)";
        tgt.style.transform = "";
        top.style.opacity = 0; bot.style.opacity = 0;
        setTimeout(() => { tgt.style.transition = ""; }, 720);
      }
      y0 = null; edge = 0; pull = 0;
    }
    scroller.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1) return;
      y0 = e.touches[0].clientY; edge = 0; pull = 0;
      tgt.style.transition = "";
      top.style.transition = bot.style.transition = "opacity 0.15s linear";
      place();
    }, { passive: true });
    scroller.addEventListener("touchmove", (e) => {
      if (y0 === null || !state.anim) return;
      const y = e.touches[0].clientY;
      const atTop = scroller.scrollTop <= 0;
      const atBot = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1;
      if (!edge) {
        if (atTop && y > y0) { edge = 1; y0 = y; }
        else if (atBot && y < y0) { edge = -1; y0 = y; }
        else { y0 = y; return; }
      }
      const d = (y - y0) * edge;
      if (d === 0 && !pull) return;
      if (d <= 0) { if (pull) { tgt.style.transform = ""; pull = 0; top.style.opacity = bot.style.opacity = 0; } edge = 0; y0 = y; return; }
      pull = Math.min(150, Math.pow(d, 0.85) * 0.75) * edge;
      tgt.style.transform = "translate3d(0," + pull.toFixed(1) + "px,0)";
      const g = Math.min(1, Math.abs(pull) / 70);
      (edge > 0 ? top : bot).style.opacity = g;
      (edge > 0 ? top : bot).style.transform = "scaleY(" + (0.6 + g * 0.6).toFixed(2) + ")";
    }, { passive: true });
    scroller.addEventListener("touchend", () => {
      top.style.transition = bot.style.transition = "opacity 0.6s ease, transform 0.6s cubic-bezier(.32,.72,0,1)";
      release();
    }, { passive: true });
    scroller.addEventListener("touchcancel", release, { passive: true });
  }
  // iPhone already has its own soft bounce, so the custom one is only for Android
  if (!IS_IOS) document.querySelectorAll(".tab-panel").forEach((p) => attachOverscroll(p, $("main-scroll")));
  if (!IS_IOS) attachOverscroll($("reader-scroll"), $("reader"));
  // restore the last tafsir position quietly
  (function () {
    const last = storage.get("qt_ta_last", null);
    if (last && last.src === taState.src && last.juz) openJuz(last.juz, last.idx || 0, false, true);
    else openJuz(1, 0, false, true);
  })();

  // ---------- Tafsir player background (own, changeable in Settings) ----------
  state.tfBg = storage.get("qt_tfbg6", { id: "win" });
  let tfBgToken = 0;
  function tfDim(v) {
    document.documentElement.style.setProperty("--tv-dim", (0.1 + 0.75 * v / 100).toFixed(3));
    $("tf-dim-val").textContent = Math.round(v) + "%";
  }
  const tfDim0 = storage.get("qt_tfdim", 70);
  $("tf-dim").value = tfDim0; tfDim(tfDim0);
  $("tf-dim").addEventListener("input", (e) => { tfDim(+e.target.value); storage.set("qt_tfdim", +e.target.value); });
  async function applyTfBg() {
    const token = ++tfBgToken, o = state.tfBg;
    const box = $("tv-bg"), v = $("tv-video"), im = $("tv-img");
    v.pause(); v.style.display = "none"; im.style.display = "none";
    if (o.id === "plain") { box.style.background = "linear-gradient(170deg, #13232a, #071012)"; v.removeAttribute("src"); renderTfBg(); return; }
    renderTfBg();
    if (o.id === "own-img" || o.id === "own-vid") {
      box.style.background = "#050b0c";
      const blob = await loadOfflineBlob(o.id === "own-img" ? "tfbg_img" : "tfbg_vid");
      if (!blob || token !== tfBgToken) return;
      const url = URL.createObjectURL(blob);
      if (o.id === "own-img") { im.src = url; im.style.display = "block"; }
      else { v.src = url; v.style.display = "block"; if (inTafsir()) v.play().catch(() => {}); }
      return;
    }
    const sc = SCENES.find((x) => x.id === o.id) || SCENES[1];
    box.style.background = sc.bg;
    if (sc.video || sc.local) {
      try {
        const url = sc.local ? await localVideo(sc.local) : await mediaUrl(sc.video);
        if (token !== tfBgToken) return;
        v.src = url; v.style.display = "block";
        if (inTafsir()) v.play().catch(() => {});
      } catch (e) { /* the gradient stays */ }
    } else v.removeAttribute("src");
  }
  function renderTfBg() {
    const grid = $("tf-bg-grid");
    const opts = [{ id: "plain", emo: "📖", name: "Оддӣ", sub: "Ранги саҳифа", bg: "linear-gradient(160deg, #13232a, #0b1517)" }].concat(SCENES);
    grid.innerHTML = "";
    opts.forEach((sc) => {
      const b = document.createElement("button");
      b.className = "scene-btn" + (sc.id === state.tfBg.id ? " active" : "");
      b.style.background = sc.bg;
      b.innerHTML = `<span class="sc-emo">${sc.emo}</span><b>${sc.name}</b><small>${sc.sub}</small>`;
      b.onclick = () => { state.tfBg = { id: sc.id }; storage.set("qt_tfbg6", state.tfBg); applyTfBg(); showToast("Фони тафсир иваз шуд"); };
      grid.appendChild(b);
    });
  }
  async function setOwnTfBg(file, kind) {
    if (!file) return;
    const ok = await saveOfflineBlob(kind === "img" ? "tfbg_img" : "tfbg_vid", file);
    if (!ok) { showToast("Захира нашуд"); return; }
    state.tfBg = { id: kind === "img" ? "own-img" : "own-vid" };
    storage.set("qt_tfbg6", state.tfBg);
    applyTfBg();
    showToast(kind === "img" ? "Расми фони тафсир гузошта шуд ✓" : "Видеои фони тафсир гузошта шуд ✓");
  }
  $("tf-bg-img").addEventListener("change", (e) => { setOwnTfBg(e.target.files[0], "img"); e.target.value = ""; });
  $("tf-bg-vid").addEventListener("change", (e) => { setOwnTfBg(e.target.files[0], "vid"); e.target.value = ""; });
  $("tf-bg-btn").onclick = () => {
    switchTab("theme");
    setTimeout(() => {
      const panel = $("tab-theme"), g = $("tf-bg-group");
      panel.scrollTo({ top: g.offsetTop - 70, behavior: "smooth" });
    }, 450);
  };
  applyTfBg();

  // ---------- Android back button ----------
  window.__onBack = function () {
    if (timerModal.classList.contains("open")) { timerModal.classList.remove("open"); return; }
    if ($("juz-sheet").classList.contains("open")) { closeJuzSheet(); return; }
    if (document.querySelector(".sheet.open")) { closeSheets(); return; }
    if (R.classList.contains("open")) {
      if (reader.page >= 0) goPage(-1, -1); else closeReader();
      return;
    }
    if (addModal.classList.contains("open")) { addModal.classList.remove("open"); return; }
    const active = document.querySelector(".tab-panel.active");
    if (active && active.id !== "tab-player") { switchTab("player"); return; }
    // still playing? keep it playing in the background instead of closing
    if (!audio.paused || !ta.paused) { try { window.AndroidApp.uiTask(3); } catch (e) {} return; }
    try { window.AndroidApp.exit(); } catch (e) {}
  };

  // ---------- Init ----------
  applyAccent(state.accent);
  applyTheme(state.theme);
  applyScene(state.scene);
  applyReaderMode(state.readerMode);
  renderReciters();
  renderSurahList();
  renderNatureMixer();
  renderBooks();
  updateStatsUI();
  setPlayIcons(false);
  loadAndPlay(state.surahNum, false);
  document.querySelectorAll('input[type="range"]').forEach(fillRange);

  applyAnimPref();
  renderLicenses();
  observeReveal($("main-scroll"));
  window.__updateCarousel();
  window.addEventListener("resize", () => { resizeCanvas(); initDrops(); moveNavInd(); });
  resizeCanvas();
  initDrops();
  startRain();
  moveNavInd();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(moveNavInd);
})();
