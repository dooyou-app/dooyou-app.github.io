(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  // Texts that change while the page runs. The rest is translated when the pages are built.
  const at = Math.max(0, ["th", "en", "ja", "zh-Hans", "ko"].indexOf(document.documentElement.lang)), t = (...words) => words[at];
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  
  $$("#menu a").forEach((a) => a.addEventListener("click", () => $("#menu").hidePopover()));

  const installError = $("#install-error");
  if (installError) {
    const error = new URLSearchParams(location.search).get("error");
    const words = {
      badCheck: t("การตรวจไม่ผ่าน ลองใหม่อีกครั้ง", "The check did not pass. Please try again", "確認できませんでした。もう一度お試しください", "检查未通过，请再试一次", "확인하지 못했어요. 다시 시도하세요"),
      tooMany: t("กดบ่อยเกินไป รอสักครู่แล้วลองใหม่", "Too many tries. Wait a moment and try again", "操作が多すぎます。少し待ってからもう一度お試しください", "尝试次数过多，请稍后再试", "시도가 너무 많아요. 잠시 뒤 다시 시도하세요"),
      wait: t("ลิงก์ติดตั้งยังไม่พร้อม ลองใหม่ภายหลัง", "The install link is not ready yet. Please try again later", "インストール用リンクはまだ用意できていません。後でもう一度お試しください", "安装链接还没准备好，请稍后再试", "설치 링크가 아직 준비되지 않았어요. 나중에 다시 시도하세요"),
    };
    if (words[error]) {
      installError.hidden = false;
      installError.textContent = words[error];
    }
  }

  /* ── Read before you download: every download link opens the conditions, and the file comes from the button in
        there once the box is ticked. The button takes its address from the link that was pressed, so a new version
        only changes the links. Without this script the links download at once. ── */
  const gate = $("#gate");
  if (gate) {
    const box = $(".tick input", gate), tick = $(".tick", gate), get = $(".get", gate), again = $(".again", gate);
    const started = (yes) => { $(".read", gate).hidden = yes; $(".done", gate).hidden = !yes; };
    const paint = () => { get.setAttribute("aria-disabled", !box.checked); tick.classList.remove("miss"); };
    $$(".cta a[download]").forEach((a) => a.addEventListener("click", (e) => {
      e.preventDefault();
      get.href = again.href = a.href;
      box.checked = false; paint(); started(false);
      gate.showModal(); gate.scrollTop = 0;
    }));
    // The guides link here with #download
    if (location.hash === "#download") {
      history.replaceState(null, "", location.pathname);
      $(".cta a[download]").click();
    }
    box.addEventListener("change", paint);
    get.addEventListener("click", (e) => {
      if (box.checked) { started(true); $(".done h2", gate).focus(); return; }
      e.preventDefault();
      paint(); void tick.offsetWidth; // starts the nudge again
      tick.classList.add("miss"); box.focus();
    });
    // A press beside the card lands on the dialog itself
    gate.addEventListener("click", (e) => { if (e.target === gate) gate.close(); });
    [$(".gate-x", gate), $(".how", gate)].forEach((el) => el.addEventListener("click", () => gate.close()));
  }

  /** Runs `story(wait)` over and over while `el` is on screen, and marks it .live meanwhile. stop() ends it for good. */
  function loop(el, story) {
    let on = false, dead = still, running = false;
    const wait = (ms) => new Promise((ok, no) => {
      let left = ms, last = performance.now();
      const tick = (now) => {
        if (dead) return no(new Error("stop"));
        if (on && !document.hidden) left -= Math.min(now - last, 100);
        last = now;
        left <= 0 ? ok(-left) : requestAnimationFrame(tick); // tells how far it overran
      };
      requestAnimationFrame(tick);
    });
    const run = async () => {
      if (running) return;
      running = true;
      try { while (!dead) await story(wait); } catch { /* stopped by the visitor */ }
    };
    new IntersectionObserver(([e]) => { on = e.isIntersecting; el.classList.toggle("live", on); if (on && !dead) run(); }, { threshold: 0.25 }).observe(el);
    return { stop() { dead = true; } };
  }

  /* ── Snow from December to February, by the visitor's own calendar, with a button to turn it off.
        snow.js is loaded the first time it is needed and then listens for "snow" events. ── */
  const lang = $(".lang-btn");
  if (lang && !still && [11, 0, 1].includes(new Date().getMonth())) {
    const src = new URL("snow.js", document.currentScript.src), root = document.documentElement;
    let on = true, loaded = false;
    try { on = localStorage.getItem("dooyou-snow") !== "off"; } catch { /* storage is blocked: it snows on every visit */ }
    const end = document.createElement("div"), button = document.createElement("button");
    end.className = "bar-end";
    button.className = "snow-btn";
    button.title = t("หิมะตก", "Snow", "雪", "下雪", "눈");
    button.setAttribute("aria-label", button.title);
    button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.5v19M3.8 7.25l16.4 9.5M20.2 7.25l-16.4 9.5M9.2 4.4 12 7l2.8-2.6M9.2 19.6 12 17l2.8 2.6M3.9 11l3.7-1.6-.8-3.9M20.1 13l-3.7 1.6.8 3.9M20.1 11l-3.7-1.6.8-3.9M3.9 13l3.7 1.6-.8 3.9"/></svg>';
    // The list of languages has to stay right behind its button
    lang.before(end);
    end.append(button, lang, $("#lang"));
    const show = () => {
      button.setAttribute("aria-pressed", on);
      root.classList.toggle("snowing", on);
      if (on && !loaded) { loaded = true; const s = document.createElement("script"); s.src = src; document.head.append(s); }
      dispatchEvent(new Event("snow"));
    };
    button.addEventListener("click", () => {
      on = !on;
      try { localStorage.setItem("dooyou-snow", on ? "on" : "off"); } catch { /* not remembered */ }
      show();
    });
    show();
  }

  /* ── The car display. Same rules as the app's SafetyEngine: hide at 20 km/h,
        come back only after a full stop (3 km/h), passengers must confirm. ── */
  const scr = $(".scr");
  if (scr) {
    const LIMIT = 20, PARKED = 3;
    const input = $("#speed"), out = $("#speed-out"), say = $("#speed-say");
    const tiles = $$(".tile", scr), toast = $(".v-toast", scr), tap = $(".tap", scr);
    // rider: a passenger has confirmed. In the app that holds until the car is gone, and so it does here
    let speed = 0, view = "home", status = "parked", parkTimer = 0, pos = 724, playing = true, rider = false;
    const LEN = 2900;

    const words = () => {
      if (status === "driver") return speed > PARKED && speed < LIMIT
        ? [t("ภาพยังซ่อนอยู่", "Picture still hidden", "映像はまだ隠れています", "画面仍然隐藏", "화면은 아직 숨겨져 있어요"), t("ชะลอแล้วก็ยังไม่กลับมา ต้องจอดให้สนิทก่อน", "Slowing down is not enough. Come to a full stop first", "減速だけでは戻りません。完全に停車してください", "减速还不够，要先停稳", "속도만 줄여서는 안 돼요. 먼저 완전히 멈추세요")]
        : speed <= PARKED ? [t("จอดแล้ว กำลังรอให้นิ่ง", "Stopped, waiting to settle", "停車しました。確認中です", "已停车，正在等待停稳", "멈췄어요, 확인 중이에요"), t("ในรถจริงรอ 15 วินาทีก่อนเปิดภาพ", "In a real car it waits 15 seconds", "実際の車では15秒待ちます", "在真车上会等 15 秒", "실제 차에서는 15초를 기다려요")]
        : [t("ภาพซ่อนแล้ว เสียงเล่นต่อ", "Picture hidden, sound plays on", "映像は非表示、音声は続きます", "画面已隐藏，声音继续", "화면은 숨고 소리는 계속돼요"), t("กดพัก เล่น หรือข้ามได้จากปุ่มพวงมาลัย", "Pause, play or skip from the steering wheel", "ハンドルのボタンで一時停止、再生、スキップ", "用方向盘按键暂停、播放或跳过", "핸들 버튼으로 일시정지, 재생, 건너뛰기")];
      if (status === "passenger") return [t("ผู้โดยสารยืนยันแล้ว", "Passenger confirmed", "同乗者を確認しました", "已确认是乘客", "동승자 확인 완료"), t("ภาพกลับมาพร้อมแถบเตือนผู้ขับ", "The picture is back, with a warning for the driver", "運転者への警告付きで映像が戻りました", "画面已恢复，并提醒驾驶员", "운전자 경고와 함께 화면이 돌아왔어요")];
      return speed > PARKED ? [t("ยังไม่ถึง 20 ภาพยังอยู่", "Under 20, picture still on", "20未満、映像はそのまま", "不到 20，画面还在", "20 미만, 화면은 그대로"), t("ปรับเกณฑ์นี้ในแอปได้ 10–40 กม./ชม.", "Set this limit in the app, 10–40 km/h", "上限はアプリで10〜40 km/hに設定できます", "上限可在应用里设为 10–40 km/h", "기준 속도는 앱에서 10–40 km/h로 정할 수 있어요")]
        : [t("จอดอยู่ ดูได้เต็มจอ", "Parked, picture on", "停車中、映像あり", "停车中，显示画面", "주차 중, 화면 켜짐"), t("ลองลากความเร็วให้เกิน 20 ดู", "Try dragging the speed past 20", "速度を20より上に動かしてみてください", "把速度拖过 20 试试", "속도를 20 위로 끌어 보세요")];
    };
    const draw = () => {
      const v = Math.round(speed);
      scr.dataset.view = status === "driver" ? "cover" : status === "passenger" ? "passenger" : view;
      input.value = v;
      input.setAttribute("aria-valuetext", t(`${v} กิโลเมตรต่อชั่วโมง`, `${v} kilometres per hour`, `時速${v}キロメートル`, `每小时 ${v} 公里`, `시속 ${v}킬로미터`));
      out.textContent = v;
      $$("[data-kmh]", scr).forEach((el) => (el.textContent = v));
      $(".h-speed", scr).textContent = v <= PARKED ? t("รถจอดสนิท · 0 กม./ชม.", "Parked · 0 km/h", "停車中 · 0 km/h", "已停车 · 0 km/h", "주차 중 · 0 km/h") : t(`ความเร็ว ${v} กม./ชม.`, `Speed ${v} km/h`, `速度 ${v} km/h`, `车速 ${v} km/h`, `속도 ${v} km/h`);
      const [a, b] = words();
      if (say.firstElementChild.textContent !== a) { say.firstElementChild.textContent = a; say.lastElementChild.textContent = b; }
    };
    const setSpeed = (kmh) => {
      speed = kmh;
      if (speed <= PARKED) {
        if (status !== "parked" && !parkTimer) parkTimer = setTimeout(() => { parkTimer = 0; status = "parked"; draw(); }, 1300);
      } else {
        clearTimeout(parkTimer); parkTimer = 0;
        if (rider && speed >= 5 && status === "parked") status = "passenger";
        if (speed >= LIMIT && status === "parked") { status = "driver"; view = "video"; }
      }
      draw();
    };
    const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
    const drawTime = () => {
      $(".v-now", scr).textContent = fmt(pos);
      $(".v-track i", scr).style.setProperty("--p", pos / LEN);
    };
    const seek = (d) => {
      pos = Math.max(0, Math.min(LEN, pos + d)); drawTime();
      toast.textContent = `${d > 0 ? "+" : "−"}10 ${t("วิ", "s", "秒", "秒", "초")}`;
      toast.classList.add("show");
      setTimeout(() => toast.classList.remove("show"), 700);
    };
    setInterval(() => { if (!document.hidden && playing && view === "video") { pos = (pos + 1) % LEN; drawTime(); } }, 1000);

    const ramp = async (to, ms, wait) => {
      const from = speed, steps = Math.round(ms / 50);
      for (let i = 1; i <= steps; i++) { await wait(50); const k = i / steps; setSpeed(from + (to - from) * (k * k * (3 - 2 * k))); }
    };
    const film = loop(scr, async (wait) => {
      view = "home"; status = "parked"; setSpeed(0);
      await wait(2200);
      const t = tiles[0].getBoundingClientRect(), s = scr.getBoundingClientRect();
      tap.style.left = `${((t.left + t.width / 2 - s.left) / s.width) * 100}%`;
      tap.style.top = `${((t.top + t.height / 2 - s.top) / s.height) * 100}%`;
      tap.classList.add("show"); tiles[0].classList.add("hit");
      await wait(520);
      tap.classList.remove("show"); tiles[0].classList.remove("hit");
      view = "video"; draw();
      await wait(2400); seek(10);
      await wait(1800);
      await ramp(42, 3000, wait);
      await wait(4200);
      await ramp(0, 2600, wait);
      await wait(1600);
      film.stop();
    });
    const mine = () => { film.stop(); tap.classList.remove("show"); tiles[0].classList.remove("hit"); };

    input.addEventListener("input", () => { mine(); if (view === "home") view = "video"; setSpeed(+input.value); });
    scr.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      mine();
      const act = b.dataset.act;
      if (b.classList.contains("tile") || act === "resume") view = "video";
      if (act === "home") view = "home";
      if (act === "back10") seek(-10);
      if (act === "fwd10") seek(10);
      if (act === "play") { playing = !playing; b.textContent = playing ? t("พักเสียง", "Pause", "一時停止", "暂停", "일시정지") : t("เล่นต่อ", "Play", "再生", "播放", "재생"); scr.classList.toggle("muted", !playing); }
      if (act === "driver") { status = "driver"; rider = false; }
      if (act === "passenger") { status = "passenger"; rider = true; }
      if (act === "web" || act === "apps") {
        $$("[data-act=web],[data-act=apps]", scr).forEach((x) => x.setAttribute("aria-pressed", x === b));
        const set = act === "apps"
          ? [["TT", "TikTok", "#3a3a37"], ["f", "Facebook", "#1877f2"], ["L", "LINE", "#06a94b"], ["M", t("แผนที่", "Maps", "地図", "地图", "지도"), "#2563eb"], ["Gr", "Grab", "#00843d"], ["Sp", "Spotify", "#178a43"], ["Ch", "Chrome", "#3b6fd6"], ["+", t("เลือกแอป", "Pick app", "アプリを選ぶ", "选择应用", "앱 선택"), "#3a3a37"]]
          : web;
        tiles.forEach((t, i) => { const [m, n, c] = set[i]; $("i", t).innerHTML = m; $("span", t).textContent = n; $("i", t).style.setProperty("--c", c); });
      }
      draw();
    });
    const web = tiles.map((t) => [$("i", t).innerHTML, $("span", t).textContent, $("i", t).style.getPropertyValue("--c")]);
    if (still) view = "video";
    drawTime(); draw();
  }

  /* ── EQ: the app's own 10 presets (DefaultCatalog.kt) ── */
  const bands = $(".bands");
  if (bands) {
    const HZ = ["25", "40", "63", "100", "160", "250", "400", "630", "1k", "1.6k", "2.5k", "4k", "6.3k", "10k", "16k"];
    const P = [
      [t("ในรถ", "In the car", "車内", "车内", "차 안"), 2, [2.5, 3.5, 3, 1.5, 0.5, 0, 0.5, 1, 1.5, 2, 2.5, 3, 2.5, 2, 1.5]],
      [t("ห้องโดยสาร EV", "EV cabin", "EVの車内", "电动车", "전기차 실내"), 1.5, [1.5, 2, 1.5, 0.5, 0, 0.5, 1, 1.5, 2, 2.5, 3, 3, 2.5, 2, 1.5]],
      [t("เบสหนัก", "Heavy bass", "重低音", "重低音", "강한 저음"), 1, [6, 6.5, 5.5, 4, 2, 0, -0.5, 0, 0.5, 1, 1.5, 2, 1.5, 1, 0.5]],
      [t("เสียงพูดชัด", "Clear voices", "声をはっきり", "人声清晰", "또렷한 목소리"), 3, [-3, -2.5, -1.5, -0.5, 0.5, 2, 3.5, 4.5, 4.5, 3.5, 2, 1, 0, -1, -1.5]],
      [t("ขับกลางคืน", "Night drive", "夜のドライブ", "夜间行车", "야간 운전"), 0.5, [2, 2.5, 2, 1, 0.5, 0, 0, 0.5, 0.5, 0, -0.5, -1, -1, -1.5, -2]],
      [t("ภาพยนตร์", "Films", "映画", "电影", "영화"), 2.5, [4.5, 4, 3, 1.5, 0.5, 1, 2, 2.5, 2, 1.5, 2.5, 3.5, 3, 2, 1.5]],
      [t("คอนเสิร์ต", "Concert", "ライブ", "演唱会", "콘서트"), 1.5, [3, 3.5, 2.5, 1, 0, -0.5, 0.5, 1.5, 2.5, 3.5, 4, 4.5, 4, 3, 2.5]],
      ["EDM", 1, [5.5, 5, 4, 2, 0, -1, -0.5, 0.5, 1.5, 2.5, 3.5, 4.5, 4.5, 3.5, 2.5]],
      [t("อะคูสติก", "Acoustic", "アコースティック", "原声", "어쿠스틱"), 1, [1, 1.5, 1.5, 1, 1.5, 2, 2, 1.5, 1.5, 2, 2.5, 2.5, 2, 1.5, 1]],
      ["Flat", 0, Array(15).fill(0)],
    ];
    const MAX = 8, list = $("#presets");
    bands.innerHTML = HZ.map((h) => `<div class="band"><div class="col"><i><b></b></i></div><span class="hz">${h}</span></div>`).join("");
    list.innerHTML = P.map(([n], i) => `<button aria-pressed="${!i}">${n}</button>`).join("");
    const cols = $$(".band", bands), names = $$("button", list);
    let now = [];
    const sign = (v) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(1);
    const paint = (v) => {
      now = [...v];
      cols.forEach((c, i) => { $("i", c).style.setProperty("--h", 0.5 + v[i] / MAX / 2.2); $("b", c).textContent = sign(v[i]); });
    };
    const pick = (i) => { names.forEach((c, k) => c.setAttribute("aria-pressed", k === i)); paint(P[i][2]); };
    pick(0);
    list.addEventListener("click", (e) => { const i = names.indexOf(e.target); if (i >= 0) pick(i); });
    const drag = (e) => {
      const r = bands.getBoundingClientRect(), col = $(".col", cols[0]).getBoundingClientRect(), top = col.top + 28;
      const i = Math.max(0, Math.min(14, Math.floor(((e.clientX - r.left) / r.width) * 15)));
      const h = 1 - (e.clientY - top) / (col.bottom - top);
      now[i] = Math.max(-MAX, Math.min(MAX, Math.round((h - 0.5) * 2.2 * MAX * 2) / 2));
      names.forEach((c) => c.setAttribute("aria-pressed", false));
      paint(now);
    };
    bands.addEventListener("pointerdown", (e) => { bands.setPointerCapture(e.pointerId); bands.classList.add("drag"); drag(e); });
    bands.addEventListener("pointermove", (e) => bands.classList.contains("drag") && drag(e));
    ["pointerup", "pointercancel"].forEach((n) => bands.addEventListener(n, () => bands.classList.remove("drag")));
  }

  /* ── Programme guide: one wait at a time, its shows fill up one after another ── */
  const guide = $(".guide");
  if (guide) {
    const rows = [];
    for (const el of guide.children) {
      if (el.matches(".who")) rows.push([el]);
      else if (el.matches(".prog")) rows.at(-1).push(el);
    }
    const shows = rows.flatMap((r) => r.slice(1));
    loop(guide, async (wait) => {
      guide.classList.add("telling");
      for (const row of rows) {
        row.forEach((el) => el.classList.add("here"));
        await wait(450);
        for (const show of row.slice(1)) { show.classList.add("on"); await wait(1300); }
        await wait(700);
        row.forEach((el) => el.classList.remove("here"));
      }
      guide.classList.remove("telling");
      shows.forEach((el) => el.classList.add("clear"));
      await wait(700);
      shows.forEach((el) => el.classList.remove("on", "clear"));
      await wait(900);
    });
  }

  /* ── Manual page: the four gestures play in turn. Picking a line jumps to it, and the round goes on from there ── */
  const demo = $(".demo");
  if (demo) {
    const line = $(".demo-line", demo), say = $(".demo-say", demo), keys = $$(".keys button");
    const t10 = t("+10 วิ", "+10 s", "+10秒", "+10 秒", "+10초"), held = t("พัก", "Paused", "一時停止", "已暂停", "일시정지"), goes = t("เล่นต่อ", "Playing", "再生", "继续播放", "재생"), skipped = t("ข้ามช่วงสปอนเซอร์แล้ว", "Sponsor segment skipped", "スポンサー区間をスキップしました", "已跳过赞助片段", "스폰서 구간을 건너뛰었어요");
    const finger = document.createElement("span");
    finger.className = "finger"; finger.setAttribute("aria-hidden", "true");
    demo.append(finger);
    let turn = 0, next = 0, asked = false;
    // how: "" jumps, "slide" and "drag" ease, "play" runs at an even speed
    const p = (v, how = "") => { line.className = `demo-line ${how}`; line.style.setProperty("--p", v); };
    const tell = (text, side = "") => { say.textContent = text; say.className = `demo-say num on ${side}`; };
    const hush = () => say.classList.remove("on");
    const at = (x) => { finger.className = "finger"; finger.style.setProperty("--fx", `${x}%`); };
    const tapTwice = async (wait) => { for (let i = 0; i < 2; i++) { finger.classList.add("down"); await wait(150); finger.classList.remove("down"); await wait(130); } };
    const clock = (v) => { const s = Math.round(v * 2320); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
    // [length in ms, for the line under the item; what happens]
    const acts = [
      [4220, async (wait) => {
        p(0.3); at(86); await wait(500); await tapTwice(wait);
        tell(t10, "right"); p(0.34, "slide"); await wait(1100); hush();
        at(14); await wait(300); await tapTwice(wait);
        tell(t10.replace("+", "−"), "left"); p(0.3, "slide"); await wait(1200);
      }],
      [3300, async (wait) => {
        p(0.3); at(34); await wait(500);
        finger.classList.add("down"); await wait(250);
        finger.classList.add("drag"); finger.style.setProperty("--fx", "66%"); p(0.5, "drag");
        for (let i = 0; i <= 11; i++) { const k = i / 11; tell(clock(0.3 + 0.2 * k * k * (3 - 2 * k))); await wait(100); }
        await wait(250); finger.classList.remove("down"); await wait(1100);
      }],
      [4320, async (wait) => {
        p(0.3); await wait(200); p(0.36, "play"); await wait(1000);
        await tapTwice(wait); demo.classList.add("held"); tell(held); await wait(1100); hush();
        await tapTwice(wait); demo.classList.remove("held"); tell(goes); p(0.42, "play"); await wait(900);
      }],
      [3750, async (wait) => {
        p(0.45); await wait(200); p(0.55, "play"); await wait(1000);
        p(0.67); tell(skipped); await wait(150); p(0.76, "play"); await wait(2400);
      }],
    ];
    const play = async (i, sleep) => {
      const mine = turn;
      const wait = async (ms) => {
        // In short steps, so a click is noticed at once
        for (let left = ms; left > 0;) {
          const step = Math.min(50, left);
          left -= step + (await sleep(step) || 0);
          if (mine !== turn) throw new Error("turn");
        }
      };
      hush(); at(50);
      demo.classList.remove("held");
      // Only a gesture the visitor asked for is read out
      say.setAttribute("aria-live", asked ? "polite" : "off"); asked = false;
      keys.forEach((k, n) => { k.style.setProperty("--d", `${acts[i][0] + 300}ms`); k.setAttribute("aria-pressed", n === i); });
      try { await acts[i][1](wait); hush(); await wait(300); next = (i + 1) % acts.length; }
      catch (e) { if (e.message !== "turn") throw e; }
    };
    loop(demo, (wait) => play(next, wait));
    keys.forEach((k, i) => k.addEventListener("click", () => {
      turn++; next = i; asked = true;
      k.setAttribute("aria-pressed", false);
      if (still) play(i, (ms) => new Promise((ok) => setTimeout(ok, ms)));
    }));
  }
})();

// Language: remember the choice, and land on the same part of the same section in the other language
const parts = [...document.querySelectorAll('main > *')];
document.querySelectorAll('#lang a').forEach((a) => a.addEventListener('click', () => {
  try {
    localStorage.setItem('dooyou-lang', a.lang);
    const i = parts.findLastIndex((x) => x.getBoundingClientRect().top <= 0), r = parts[i]?.getBoundingClientRect();
    if (r) sessionStorage.setItem('dooyou-at', JSON.stringify([i, -r.top / r.height]));
  } catch { /* storage is blocked: the link still works */ }
}));
try {
  const [i, part] = JSON.parse(sessionStorage.getItem('dooyou-at')) || [];
  sessionStorage.removeItem('dooyou-at');
  if (parts[i]) document.fonts.ready.then(() => {
    const r = parts[i].getBoundingClientRect();
    scrollTo({ top: scrollY + r.top + part * r.height, behavior: 'instant' });
  });
} catch { /* start at the top */ }

// The nav keeps no shade while the page is at the very top, where the photo already fades out behind it
const atTop = () => document.documentElement.classList.toggle('top', scrollY < 12);
addEventListener('scroll', atTop, { passive: true });
atTop();

// Guides and the changelog: mark the part being read in the list beside the text
{
  const toc = document.querySelector('.toc'), links = [...document.querySelectorAll('.toc a')], parts = links.map((a) => document.querySelector(a.hash));
  const mark = () => {
    const end = scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
    const now = end ? links.length - 1 : Math.max(0, parts.findLastIndex((x) => x.getBoundingClientRect().top < 160));
    if (links[now].hasAttribute('aria-current')) return;
    links.forEach((a, i) => i === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    // A long list of versions scrolls by itself: keep the marked one in the middle
    toc.scrollTop = links[now].offsetTop - toc.clientHeight / 2;
  };
  if (links.length) { addEventListener('scroll', mark, { passive: true }); mark(); }
}

// The scroll bar for a mouse (.rail in site.css). The page itself still scrolls by wheel, keys and touch as always
{
  const root = document.documentElement, rail = document.createElement('div'), thumb = document.createElement('i');
  rail.className = 'rail';
  rail.setAttribute('aria-hidden', 'true');
  rail.append(thumb);
  document.body.append(rail);
  let timer = 0, from = null; // from: where the drag began, as [pointer, page]
  const far = () => root.scrollHeight - innerHeight;
  const size = () => Math.max(48, rail.clientHeight * innerHeight / root.scrollHeight);
  const free = () => rail.clientHeight - size();
  const go = (top) => scrollTo({ top, behavior: 'instant' });
  const draw = () => {
    thumb.style.height = `${size()}px`;
    thumb.style.transform = `translateY(${Math.min(1, Math.max(0, scrollY / far())) * free()}px)`;
  };
  const show = () => {
    if (far() < 1) return rail.classList.remove('on');
    draw();
    rail.classList.add('on');
    clearTimeout(timer);
    timer = setTimeout(() => { if (!from && !rail.matches(':hover')) rail.classList.remove('on'); }, 1100);
  };
  addEventListener('scroll', show, { passive: true });
  addEventListener('pointermove', (e) => { if (innerWidth - e.clientX < 60) show(); }, { passive: true });
  rail.addEventListener('pointerleave', show);
  rail.addEventListener('pointerdown', (e) => {
    if (e.button || far() < 1) return;
    e.preventDefault();
    rail.setPointerCapture(e.pointerId);
    rail.classList.add('drag');
    // A press beside the thumb brings it there first
    if (e.target !== thumb) go((e.clientY - rail.offsetTop - size() / 2) / free() * far());
    from = [e.clientY, scrollY];
  });
  rail.addEventListener('pointermove', (e) => { if (from) go(from[1] + (e.clientY - from[0]) / free() * far()); });
  for (const end of ['pointerup', 'pointercancel']) rail.addEventListener(end, () => { from = null; rail.classList.remove('drag'); show(); });
  // Also runs once at the start, and whenever pictures or the window change the length of the page
  new ResizeObserver(show).observe(document.body);
}
