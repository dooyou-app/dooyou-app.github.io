/*
 * Winter snow. site.js loads this file from December to February only, and never for visitors who ask for less motion.
 * It snows while <html> has the class "snowing"; a "snow" event tells that the class changed.
 * Flakes fall over the page and settle on ledges: the car display, the demo picture, the phone, signs and stones.
 * The pointer digs through a ledge and the snow breaks into lumps; the ledge then fills up again by itself.
 */
(() => {
  const STEP = 3;   // px between two points of a ledge
  const THIN = 3;   // the layer that always stays
  const WHITE = "#ecebe7", GREY = "#80858c";
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const $$ = (s) => [...document.querySelectorAll(s)];

  const air = document.createElement("canvas"), sky = air.getContext("2d");
  air.className = "snow-air";
  air.setAttribute("aria-hidden", "true");
  let W = 0, H = 0, dpr = 1, flakes = [], bits = [], ledges = [], last = 0, lastScroll = scrollY, running = false;
  const mouse = { x: -999, y: -999, vx: 0, vy: 0, at: 0 };

  // Speckles that give the snow its paper-like surface
  const grain = document.createElement("canvas");
  grain.width = grain.height = 160;
  for (let i = 0, g = grain.getContext("2d"); i < 1500; i++) {
    g.fillStyle = `rgb(${Math.random() < 0.6 ? "110 114 118" : "255 255 255"} / ${rand(0.03, 0.13)})`;
    g.fillRect(rand(0, 160), rand(0, 160), rand(0.5, 1.2), rand(0.5, 1.1));
  }

  class Ledge {
    /** `place()` returns the top edge on the page: x, y, w, corner radius r, tallest snow, and boxes to keep clear. */
    constructor(place) {
      this.place = place;
      this.seed = rand(0, 1000);
      this.c = document.createElement("canvas");
      this.c.className = "snow-ledge";
      this.c.setAttribute("aria-hidden", "true");
      this.g = this.c.getContext("2d");
      document.body.append(this.c);
      new IntersectionObserver(([e]) => { this.shown = e.isIntersecting; this.dirty = true; }, { rootMargin: "80px" }).observe(this.c);
    }

    /** Lays the ledge out again when its element moved or changed size. */
    fit() {
      const p = this.place();
      // Snow does not hold on the steep part of a round corner
      const full = p?.w, cut = p && p.r > 12 ? p.r * (p.r > p.w * 0.4 ? 0.3 : 0.16) : 0;
      this.off = !p || p.w - cut * 2 < 24;
      this.c.style.display = this.off ? "none" : "";
      if (this.off) return;
      const key = [p.x, p.y, p.w, p.tall, dpr].map(Math.round).join();
      if (key === this.key) return;
      this.key = key;

      const w = full - cut * 2, over = p.over, n = Math.ceil((w + over * 2) / STEP) + 1, old = this.h;
      Object.assign(this, { n, x: p.x + cut - over, y: p.y, w: (n - 1) * STEP, up: p.tall + 34, down: p.r + 18 });
      for (const k of ["h", "goal", "base", "end", "hang"]) this[k] = new Float32Array(n);
      const cap = Math.min(46, w * 0.3), wave = clamp(w / 5, 40, 150), s = this.seed;
      for (let i = 0; i < n; i++) {
        const x = i * STEP, d = Math.min(x, this.w - x), inside = clamp(x - over, 0, w) + cut, e = Math.min(inside, full - inside);
        this.base[i] = e < p.r ? p.r - Math.sqrt(p.r * p.r - (p.r - e) ** 2) : 0;   // follows the corner down
        this.end[i] = d < cap ? Math.sqrt(1 - (1 - d / cap) ** 2) : 1;               // the snow rounds off at both ends
        const roll = 0.62 + 0.24 * Math.sin((x / wave) * 2.1 + s) + 0.15 * Math.sin((x / wave) * 4.7 + s * 2.3) + 0.05 * Math.sin((x / wave) * 11 + s);
        let room = p.tall;
        for (const b of p.blocks) if (this.x + x > b.left - 26 && this.x + x < b.right + 26) room = Math.min(room, p.y - b.bottom - 9);
        this.goal[i] = Math.max(THIN, clamp(roll, 0.25, 1) * Math.max(10, room) * this.end[i]);
        this.hang[i] = (5 + 2 * Math.sin(x * 0.045 + s) + 1.3 * Math.sin(x * 0.12 + s * 3)) * Math.min(1, 0.35 + this.end[i]);
      }
      for (let k = 0; k < 14; k++) for (let i = 1; i < n - 1; i++) this.goal[i] = (this.goal[i - 1] + this.goal[i] * 2 + this.goal[i + 1]) / 4;
      for (let i = 0; i < n; i++) this.h[i] = old?.length === n ? Math.min(old[i], this.goal[i]) : this.goal[i] * 0.8;

      const pad = (this.pad = 6), { c } = this;
      c.width = (this.w + pad * 2) * dpr;
      c.height = (this.up + this.down) * dpr;
      c.style.cssText = `left:${this.x - pad}px;top:${this.y - this.up}px;width:${this.w + pad * 2}px;height:${this.up + this.down}px`;
      this.dirty = true;
    }

    get live() { return !this.off && this.shown; }
    get top() { return this.y - scrollY; }

    /** Index of the point under (x, y) when that spot is inside the snow, or -1. */
    at(x, y, below = 0) {
      const i = Math.round((x - this.x) / STEP);
      if (i < 2 || i > this.n - 3) return -1;
      const ground = this.top + this.base[i];
      return y > ground - this.h[i] && y < ground + below ? i : -1;
    }

    /** Takes away what the circle covers; the snow above it drops down. Adds each loose piece to `out`. */
    dig(cx, cy, r, out) {
      if (cy + r < this.top - this.up || cy - r > this.top + this.down) return;
      const from = Math.max(0, Math.ceil((cx - r - this.x) / STEP)), to = Math.min(this.n - 1, Math.floor((cx + r - this.x) / STEP));
      for (let i = from; i <= to; i++) {
        const x = this.x + i * STEP, half = Math.sqrt(Math.max(0, r * r - (x - cx) ** 2)), ground = this.top + this.base[i], top = ground - this.h[i];
        const take = Math.min(Math.min(ground, cy + half) - Math.max(top, cy - half), this.h[i] - THIN);
        if (take > 0.4) { out.push([x, top, take]); this.h[i] -= take; this.dirty = true; }
      }
    }

    add(m, amount, wide) {
      for (let i = Math.max(1, m - wide * 2); i <= Math.min(this.n - 2, m + wide * 2); i++) {
        if (this.h[i] < this.goal[i] * 1.2 + 2) this.h[i] += amount * Math.exp(-(((i - m) / wide) ** 2));
      }
      this.dirty = true;
    }

    step(dt) {
      if (!this.live) return;
      const { h, goal, base, end, n } = this, near = mouse.y > this.top - this.up && mouse.y < this.top + 30;
      for (let i = 0; i < n; i++) {
        const gap = goal[i] - h[i];
        if (Math.abs(gap) < 0.25 || (near && Math.abs(this.x + i * STEP - mouse.x) < 40)) continue;
        h[i] += clamp(gap * 0.055, -3, 1.6) * dt;
        this.dirty = true;
      }
      // Steep sides slide until they rest
      for (let k = 0; k < 3; k++) for (let i = 0; i < n - 1; i++) {
        if (end[i] < 0.6 || end[i + 1] < 0.6) continue;
        const d = h[i] - base[i] - h[i + 1] + base[i + 1], extra = Math.abs(d) - STEP * 1.5;
        if (extra <= 0) continue;
        const m = extra * 0.22 * Math.sign(d);
        h[i] -= m; h[i + 1] += m;
        this.dirty = true;
      }
      if (this.dirty) this.draw();
      this.dirty = false;
    }

    draw() {
      const { g, n, h, base, hang, up, pad, w } = this, y = (i) => up + base[i] - h[i], tall = up + this.down;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w + pad * 2, tall);
      g.save();
      g.translate(pad, 0);
      g.beginPath();
      for (let i = 0; i < n; i++) g.lineTo(i * STEP, i && i < n - 1 ? (y(i - 1) + y(i) * 2 + y(i + 1)) / 4 : y(i));
      for (let i = n - 1; i >= 0; i--) g.lineTo(i * STEP, up + base[i] + hang[i]);
      g.closePath();
      Object.assign(g, { fillStyle: WHITE, shadowColor: "rgb(0 0 0 / 0.45)", shadowBlur: 5 * dpr, shadowOffsetY: 2 * dpr });
      g.fill();
      g.shadowColor = "transparent";
      g.clip();
      // Light comes from the left: slopes that fall away to the right turn grey, on a slant
      g.save();
      g.transform(1, 0, -0.55, 1, 0.55 * up, 0);
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, i - 7), b = Math.min(n - 1, i + 7), shade = clamp(0.35 + ((y(b) - y(a)) / ((b - a) * STEP)) * 1.5, 0, 1);
        g.fillStyle = `rgb(128 133 140 / ${(shade * 0.27).toFixed(3)})`;
        g.fillRect(i * STEP - 0.2, 0, STEP + 0.2, tall + 40);
      }
      g.restore();
      g.fillStyle = this.paper ||= g.createPattern(grain, "repeat");
      g.fillRect(0, 0, w, tall);
      g.lineWidth = 3;
      g.strokeStyle = "rgb(94 104 108 / 0.5)";
      g.beginPath();
      for (let i = 0; i < n; i++) g.lineTo(i * STEP, up + base[i] + hang[i] + 0.6);
      g.stroke();
      g.restore();
    }
  }

  /* ── Breaking it ── */
  const lump = (r) => {
    const n = r < 2 ? 5 : 8, turn = rand(0, 6);
    return Array.from({ length: n }, (_, i) => {
      const a = turn + (i / n) * Math.PI * 2, q = r * rand(0.72, 1.15);
      return [Math.cos(a) * q * 1.18, Math.sin(a) * q * 0.86];
    });
  };
  /** Digs along a line and throws the loose snow up, more of it the more was dug. */
  const sweep = (x0, y0, x1, y1, r, push) => {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (r * 0.5)));
    for (const l of ledges) {
      if (!l.live) continue;
      const loose = [];
      for (let i = 1; i <= n; i++) l.dig(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, r, loose);
      if (!loose.length) continue;
      const many = Math.min(26, 2 + (loose.reduce((sum, p) => sum + p[2], 0) * STEP) / 26);
      for (let i = 0; i < many && bits.length < 420; i++) {
        const [x, y, deep] = loose[Math.floor(Math.random() * loose.length)], size = Math.random();
        const r = size > 0.93 ? rand(5, 9) : size > 0.6 ? rand(2.2, 4.4) : rand(0.7, 1.9), dust = r < 2;
        bits.push({
          x: x + rand(-3, 3), y: y + rand(0, deep * 0.5), r, dust, shape: lump(r),
          vx: mouse.vx * rand(0.08, 0.34) + rand(-70, 70) * push, vy: Math.min(0, mouse.vy * 0.18) - rand(50, dust ? 300 : 210) * push,
          a: rand(0, 6), spin: rand(-5, 5), age: 0, life: rand(1.1, 2.4),
        });
      }
    }
  };
  addEventListener("pointermove", (e) => {
    if (!running) return;
    const now = performance.now(), dt = Math.max(8, now - mouse.at) / 1000, fresh = now - mouse.at > 140;
    const x = fresh ? e.clientX : mouse.x, y = fresh ? e.clientY : mouse.y;
    Object.assign(mouse, { vx: clamp((e.clientX - x) / dt, -1500, 1500), vy: clamp((e.clientY - y) / dt, -1500, 1500), x: e.clientX, y: e.clientY, at: now });
    sweep(x, y, mouse.x, mouse.y, 17, 1);
  }, { passive: true });
  addEventListener("pointerdown", (e) => {
    if (!running) return;
    Object.assign(mouse, { x: e.clientX, y: e.clientY, vx: 0, vy: 0, at: performance.now() });
    sweep(mouse.x, mouse.y, mouse.x, mouse.y, 38, 1.7);
  }, { passive: true });
  const away = () => { mouse.x = mouse.y = -999; mouse.at = 0; };
  document.documentElement.addEventListener("pointerleave", away);
  addEventListener("pointercancel", away);
  addEventListener("pointerup", (e) => { if (e.pointerType !== "mouse") away(); });

  /* ── Falling ── */
  const flake = (y = rand(-20, H)) => {
    const z = rand(0.35, 1);   // 1 is close to the visitor
    return { x: rand(-20, W + 20), y, z, r: 0.5 + z * rand(0.5, 1.35), v: 16 + z * 40, sway: rand(0, 6), pace: rand(0.4, 1.1), a: rand(0, 3), o: 0.3 + z * 0.5 };
  };
  const size = () => {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = document.documentElement.clientWidth;
    H = innerHeight;
    air.width = W * dpr;
    air.height = H * dpr;
    flakes = Array.from({ length: Math.round(clamp((W * H) / 9500, 36, 170)) }, (_, i) => flakes[i] || flake());
    ledges.forEach((l) => l.fit());
  };

  const fall = (dt, ds, now) => {
    const wind = Math.sin(now / 5200) * 9, span = H + 40;
    flakes.forEach((f, i) => {
      f.sway += dt * f.pace;
      f.x += (Math.sin(f.sway) * 13 + wind) * f.z * dt;
      f.y += f.v * dt - ds * (0.45 + f.z * 0.55);
      if (f.z > 0.55) for (const l of ledges) {
        const m = l.live ? l.at(f.x, f.y) : -1;
        if (m >= 0) { l.add(m, f.r * 0.7, 3); flakes[i] = flake(rand(-28, -6)); return; }
      }
      // Leaving on one side, by falling or by scrolling, brings it back on the other
      if (f.y > H + 12 || f.y < -28) { f.y = ((((f.y + 28) % span) + span) % span) - 28; f.x = rand(-20, W + 20); }
      if (f.x < -24) f.x = W + 20; else if (f.x > W + 24) f.x = -20;
      sky.globalAlpha = f.o;
      sky.beginPath();
      sky.ellipse(f.x, f.y, f.r * 1.25, f.r * 0.8, f.a + f.sway * 0.4, 0, 7);
      sky.fill();
    });
  };

  const fly = (dt, ds) => {
    bits = bits.filter((b) => {
      const drag = Math.exp(-(b.dust ? 2.3 : 0.7) * dt);
      b.age += dt;
      b.vx *= drag;
      b.vy = (b.vy + (b.dust ? 330 : 640) * dt) * (b.dust ? drag : 1);
      b.x += b.vx * dt;
      b.y += b.vy * dt - ds;
      b.a += b.spin * dt;
      const o = clamp((b.life - b.age) / 0.45, 0, 1);
      if (!o || b.y > H + 20) return false;
      if (b.vy > 0 && b.age > 0.12) for (const l of ledges) {
        const m = l.live ? l.at(b.x, b.y, 6) : -1;
        if (m >= 0) { l.add(m, Math.min(3, b.r * 0.55), 2); return false; }
      }
      sky.save();
      sky.translate(b.x, b.y);
      sky.rotate(b.a);
      sky.globalAlpha = o;
      sky.beginPath();
      for (const [x, y] of b.shape) sky.lineTo(x, y);
      sky.fill();
      if (!b.dust) {
        sky.globalAlpha = o * 0.17;
        sky.fillStyle = GREY;
        sky.beginPath();
        sky.ellipse(b.r * 0.3, b.r * 0.3, b.r * 0.62, b.r * 0.4, 0.6, 0, 7);
        sky.fill();
      }
      sky.restore();
      return true;
    });
  };

  const frame = (now) => {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000), ds = scrollY - lastScroll;
    last = now;
    lastScroll = scrollY;
    sky.setTransform(dpr, 0, 0, dpr, 0, 0);
    sky.clearRect(0, 0, W, H);
    sky.fillStyle = WHITE;
    fall(dt, ds, now);
    fly(dt, ds);
    sky.globalAlpha = 1;
    ledges.forEach((l) => l.step(dt));
    requestAnimationFrame(frame);
  };

  /* ── Where it settles ── */
  const box = (el) => { const r = el.getBoundingClientRect(); return { left: r.left + scrollX, right: r.right + scrollX, top: r.top + scrollY, bottom: r.bottom + scrollY, w: r.width, h: r.height }; };
  const onTopOf = (el, tall) => () => {
    const b = box(el);
    if (!b.w) return null;
    const round = el.querySelector(":scope > circle") ? b.w / 2 : Math.min(parseFloat(getComputedStyle(el).borderTopRightRadius) || 0, b.w / 2);
    return { x: b.left, y: b.top, w: b.w, r: round, tall, over: tall < 20 ? 3 : 7, blocks: [] };
  };
  // The frame of the car display belongs to the photo (img/cabin.webp), a little outside .scr
  const carDisplay = (photo) => () => {
    const b = box(photo), k = b.w / 1414;
    return {
      x: b.left + b.w * 0.2582, y: b.top + b.h * 0.3108 + 2, w: b.w * 0.4835, r: 9 * k, tall: clamp(62 * k, 34, 100), over: 7,
      blocks: $$(".cabin-copy h1, .cabin .cta .btn").map(box).filter((x) => x.w),
    };
  };

  document.fonts.ready.then(() => {
    document.body.append(air);
    ledges = [
      ...$$(".cabin-in").map((el) => new Ledge(carDisplay(el))),
      ...[[".demo", 46], [".share-phone", 30], [".signs svg", 13], [".stone", 15], [".coffee .btn", 14]]
        .flatMap(([s, tall]) => $$(s).map((el) => new Ledge(onTopOf(el, tall)))),
    ];
    size();
    new ResizeObserver(size).observe(document.body);
    addEventListener("resize", size);
    let fading;
    const follow = () => {
      clearTimeout(fading);
      if (!document.documentElement.classList.contains("snowing")) { fading = setTimeout(() => { running = false; bits = []; }, 400); return; }
      if (running) return;
      running = true;
      last = performance.now();
      lastScroll = scrollY;
      requestAnimationFrame(frame);
    };
    addEventListener("snow", follow);
    follow();
  });
})();
