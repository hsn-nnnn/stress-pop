// 爆开特效：白色细丝放射 + 彩色颜料飞溅 + 火花 + 飘字
class Effects {
  constructor() {
    this.fans = [];
    this.splats = [];
    this.sparks = [];
    this.texts = [];
    this.cracks = [];    // 脆壳裂纹
    this.shards = [];    // 脆片
    this.goo = [];       // 爆浆内馅
    this.bubbles = [];   // 起泡胶气泡
    this.puffs = [];     // 柔光扩散
    this.drips = [];     // 融化时往下淌的液柱
  }

  pop(x, y, r, color) {
    if (this.fans.length > 26) this.fans.shift();
    if (this.splats.length > 26) this.splats.shift();
    this.fans.push({
      x, y, r, color,
      t: 0, life: U.rand(0.42, 0.58),
      n: U.randInt(14, 20),
      seed: U.rand(0, TAU),
      tilt: U.rand(-0.5, 0.5)
    });

    // 颜料溅射
    const spikes = [];
    const seg = U.randInt(12, 18);
    for (let i = 0; i < seg; i++) spikes.push(U.rand(0.55, 1.25));
    this.splats.push({
      x, y, r, color, spikes,
      grad: this.splatGrad(color),
      t: 0, life: U.rand(0.34, 0.46),
      rot: U.rand(0, TAU)
    });

    // 火花
    const sn = U.randInt(6, 11);
    for (let i = 0; i < sn; i++) {
      const a = U.rand(0, TAU), sp = U.rand(70, 240);
      this.sparks.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        r: U.rand(1.2, 3),
        t: 0, life: U.rand(0.35, 0.7),
        color: Math.random() < 0.5 ? '#ffffff' : U.shade(color, 0.4)
      });
    }
  }

  // 半径 1 的渐变，画的时候用 scale 放大，避免每帧重建
  splatGrad(color) {
    if (!this.gctx) this.gctx = document.createElement('canvas').getContext('2d');
    const g = this.gctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, U.rgba(U.shade(color, 0.35), 1));
    g.addColorStop(0.6, U.rgba(U.shade(color, 0.1), 0.82));
    g.addColorStop(1, U.rgba(U.shade(color, -0.25), 0));
    return g;
  }

  text(x, y, str, color) {
    this.texts.push({ x, y, str, color, t: 0, life: 0.75 });
  }

  // ---------- 脆皮捏捏：白蜡先裂开，蜡屑剥落，整颗跟着瘪下去 ----------
  // rim=true 时（照片球）给碎片和裂纹加一道暗边：
  // 照片底色很浅的话，近乎纯白的蜡屑贴在同色球身上就看不见了
  crispCrush(x, y, r, shell, flesh, rim) {
    // 裂纹：从中心放射的折线，随塌陷一起张开
    const n = U.randInt(5, 8);
    const segs = [];
    for (let i = 0; i < n; i++) {
      segs.push({
        a: (i / n) * TAU + U.rand(-0.22, 0.22),
        L: r * U.rand(0.55, 1.05),
        bend: U.rand(-0.24, 0.24)
      });
    }
    if (this.cracks.length > 14) this.cracks.shift();
    this.cracks.push({ x, y, r, segs, t: 0, life: 0.42, seam: !!rim });

    // 蜡屑：偏白的薄片，剥落得比较轻
    const m = U.randInt(12, 18);
    for (let i = 0; i < m; i++) {
      const a = (i / m) * TAU + U.rand(-0.3, 0.3);
      const sp = U.rand(50, 190);
      const k = U.randInt(3, 5);
      const poly = [];
      for (let j = 0; j < k; j++) {
        poly.push({ a: (j / k) * TAU + U.rand(-0.45, 0.45), d: U.rand(0.55, 1) });
      }
      if (this.shards.length > 90) this.shards.shift();
      this.shards.push({
        x: x + Math.cos(a) * r * 0.55,
        y: y + Math.sin(a) * r * 0.4,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp * 0.55 - U.rand(20, 70),
        rot: U.rand(0, TAU), rotV: U.rand(-8, 8),
        size: r * U.rand(0.07, 0.17),
        poly,
        rim: !!rim,
        color: U.shade('#fffaf0', -U.rand(0, 0.08)),
        t: 0, life: U.rand(0.5, 0.85)
      });
    }

    // 蜡粉：细白颗粒往上飘
    for (let i = 0; i < 10; i++) {
      const a = U.rand(0, TAU), sp = U.rand(40, 150);
      this.sparks.push({
        x: x + Math.cos(a) * r * 0.5,
        y: y + Math.sin(a) * r * 0.35,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp * 0.5 - 40,
        r: U.rand(0.7, 1.6),
        t: 0, life: U.rand(0.28, 0.55),
        color: Math.random() < 0.7 ? '#fffaf0' : U.shade(shell, 0.4)
      });
    }
  }

  // ---------- 起泡胶：整块被按瘪，表面的泡挤到边缘变扁、破掉 ----------
  slimeSquash(x, y, r, color) {
    if (this.puffs.length > 12) this.puffs.shift();
    this.puffs.push({
      x, y: y + r * 0.18, r0: r * 0.7, r1: r * 1.55,
      color: U.shade(color, 0.45),
      t: 0, life: 0.42
    });

    // 被挤到四周的扁泡：横向摊开，越往外越扁
    const n = U.randInt(12, 18);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + U.rand(-0.2, 0.2);
      if (this.bubbles.length > 110) this.bubbles.shift();
      this.bubbles.push({
        x: x + Math.cos(a) * r * U.rand(0.5, 0.92),
        y: y + Math.sin(a) * r * U.rand(0.08, 0.3) + r * 0.12,
        a, sp: U.rand(26, 62),
        r: r * U.rand(0.05, 0.13),
        t: 0, life: U.rand(0.24, 0.42),
        squash: U.rand(0.22, 0.4)      // 扁
      });
    }

    // 少量细沫
    for (let i = 0; i < 6; i++) {
      const a = U.rand(0, TAU), sp = U.rand(40, 140);
      this.sparks.push({
        x: x + Math.cos(a) * r * 0.7,
        y: y + r * 0.2,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp * 0.4 - 20,
        r: U.rand(0.8, 1.8),
        t: 0, life: U.rand(0.25, 0.45),
        color: 'rgba(255,255,255,.9)'
      });
    }
  }

  // ---------- 自定义模式：三种额外的收场 ----------
  // 捏扁：整块被按下去，边缘往两侧挤
  squash(x, y, r, color) {
    if (this.puffs.length > 12) this.puffs.shift();
    this.puffs.push({
      x, y: y + r * 0.16, r0: r * 0.6, r1: r * 1.5,
      color: U.shade(color, 0.4), t: 0, life: 0.4
    });
    for (let i = 0; i < 10; i++) {
      const side = i % 2 ? 1 : -1;
      this.sparks.push({
        x: x + side * r * 0.72,
        y: y + U.rand(-0.3, 0.4) * r,
        vx: side * U.rand(60, 180),
        vy: U.rand(-90, 10),
        r: U.rand(1, 2.4),
        t: 0, life: U.rand(0.25, 0.5),
        color: Math.random() < 0.5 ? '#ffffff' : U.shade(color, 0.3)
      });
    }
  }

  // 融化：往下淌的液柱 + 落下的细滴
  melt(x, y, r, color) {
    if (this.puffs.length > 12) this.puffs.shift();
    this.puffs.push({
      x, y: y + r * 0.35, r0: r * 0.5, r1: r * 1.5,
      color: U.shade(color, 0.15), t: 0, life: 0.5
    });

    const n = U.randInt(5, 8);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + ((n === 1 ? 0 : i / (n - 1) - 0.5) * 2.2) + U.rand(-0.2, 0.2);
      if (this.drips.length > 40) this.drips.shift();
      this.drips.push({
        x: x + Math.cos(a) * r * 0.5,
        y: y + r * 0.7,                 // 从球底开始淌，别从球身中间冒出来
        r: r * U.rand(0.05, 0.085),
        len: r * U.rand(0.5, 0.95),
        drift: U.rand(-9, 9),
        fall: r * U.rand(0.6, 1.3),
        color: U.shade(color, -0.04),
        t: 0, life: U.rand(0.5, 0.9)
      });
    }

    for (let i = 0; i < 7; i++) {
      this.sparks.push({
        x: x + U.rand(-0.7, 0.7) * r,
        y: y + r * 0.3,
        vx: U.rand(-20, 20), vy: U.rand(20, 90),
        r: U.rand(0.8, 2),
        t: 0, life: U.rand(0.3, 0.6),
        color: U.shade(color, 0.3)
      });
    }
  }

  // 揉皱：碎屑朝中心收成一团，中间轻轻一压
  crumple(x, y, r, color) {
    const n = U.randInt(14, 22);
    for (let i = 0; i < n; i++) {
      const a = U.rand(0, TAU);
      const d = r * U.rand(0.7, 1.15);
      const sp = U.rand(70, 170);
      if (this.shards.length > 90) this.shards.shift();
      this.shards.push({
        x: x + Math.cos(a) * d,
        y: y + Math.sin(a) * d,
        vx: -Math.cos(a) * sp,
        vy: -Math.sin(a) * sp * 0.8 - U.rand(10, 50),
        rot: U.rand(0, TAU), rotV: U.rand(-12, 12),
        size: r * U.rand(0.075, 0.15),
        poly: [{ a: 0, d: 1 }, { a: 1.6, d: 0.86 }, { a: 3.3, d: 1.04 }, { a: 4.8, d: 0.9 }],
        // 纸屑要亮，压暗了在深色背景上就是一堆黑点
        color: U.shade(color, U.rand(0.1, 0.5)),
        t: 0, life: U.rand(0.35, 0.6)
      });
    }
    if (this.puffs.length > 12) this.puffs.shift();
    this.puffs.push({ x, y, r0: r * 0.25, r1: r * 0.95, color: U.shade(color, 0.4), t: 0, life: 0.22 });
  }

  update(dt) {
    const step = (arr, f) => {
      for (let i = arr.length - 1; i >= 0; i--) {
        arr[i].t += dt;
        if (f) f(arr[i], dt);
        if (arr[i].t >= arr[i].life) arr.splice(i, 1);
      }
    };

    step(this.fans);
    step(this.splats);
    step(this.sparks, s => {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 520 * dt;
      s.vx *= 0.97;
    });
    step(this.texts, t => { t.y -= 46 * dt; });

    step(this.cracks);
    step(this.shards, s => {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 880 * dt;
      s.vx *= 0.985;
      s.rot += s.rotV * dt;
    });
    step(this.goo, g => {
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.vx *= 0.94;
      g.vy *= 0.94;
      g.vy += 160 * dt;
    });
    step(this.bubbles);
    step(this.puffs);
    step(this.drips);
  }

  draw(ctx) {
    this.drawPuffs(ctx);
    this.drawBubbles(ctx);
    this.drawFans(ctx);
    this.drawSplats(ctx);
    this.drawShards(ctx);
    this.drawGoo(ctx);
    this.drawDrips(ctx);
    this.drawCracks(ctx);
    this.drawSparks(ctx);
    this.drawTexts(ctx);
  }

  // 融化的液柱：越流越细，末端挂一颗水珠
  drawDrips(ctx) {
    for (const d of this.drips) {
      const p = d.t / d.life;
      const a = p < 0.6 ? 0.95 : 1 - (p - 0.6) / 0.4;
      const len = d.len * (0.45 + Math.pow(p, 0.55) * 0.95);
      const w = d.r * (1 - p * 0.45);
      const x = d.x + d.drift * p;
      const y = d.y + d.fall * p;

      ctx.save();
      ctx.globalAlpha = Math.max(0, a) * 0.96;
      const gr = ctx.createLinearGradient(x, y - len * 0.5, x, y + len * 0.55);
      gr.addColorStop(0, U.shade(d.color, 0.3));
      gr.addColorStop(0.55, d.color);
      gr.addColorStop(1, U.shade(d.color, -0.24));
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.ellipse(x, y, w, len * 0.5, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + d.drift * 0.25, y + len * 0.42, w * 0.82, 0, TAU);
      ctx.fill();

      // 一道竖高光，湿的才像液体
      ctx.globalAlpha = Math.max(0, a) * 0.34;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(x - w * 0.3, y - len * 0.16, w * 0.22, len * 0.22, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  // 脆壳裂纹：先快速爬开，再整体退掉
  drawCracks(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (const c of this.cracks) {
      const p = c.t / c.life;
      const a = (1 - p) * (1 - p) * 0.9;
      const path = new Path2D();
      for (const s of c.segs) {
        const L = s.L * (0.35 + 0.65 * Math.min(1, p * 3.4));
        path.moveTo(Math.cos(s.a) * c.r * 0.12, Math.sin(s.a) * c.r * 0.12);
        path.quadraticCurveTo(
          Math.cos(s.a + s.bend) * L * 0.55,
          Math.sin(s.a + s.bend) * L * 0.55,
          Math.cos(s.a) * L,
          Math.sin(s.a) * L
        );
      }
      if (c.seam) {
        // 浅色照片上纯白裂纹看不见，先压一道暗缝，再叠高光
        ctx.globalCompositeOperation = 'source-over';
        ctx.lineWidth = 3.4 * (1 - p * 0.6);
        ctx.strokeStyle = `rgba(62,30,12,${a * 0.34})`;
        ctx.stroke(path);
        ctx.globalCompositeOperation = 'lighter';
      }
      ctx.lineWidth = 4.5 * (1 - p * 0.6);
      ctx.strokeStyle = `rgba(255,214,140,${a * 0.4})`;
      ctx.stroke(path);
      ctx.lineWidth = 2.2 * (1 - p * 0.5);
      ctx.strokeStyle = `rgba(255,252,240,${a})`;
      ctx.stroke(path);
    }
    ctx.restore();
  }

  // 脆片：薄壳碎片翻滚下落
  drawShards(ctx) {
    for (const s of this.shards) {
      const p = s.t / s.life;
      const a = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.globalAlpha = a;
      ctx.beginPath();
      for (let i = 0; i < s.poly.length; i++) {
        const q = s.poly[i];
        const x = Math.cos(q.a) * s.size * q.d;
        const y = Math.sin(q.a) * s.size * q.d * 0.72;  // 压扁一点，像薄壳片
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.closePath();
      if (s.rim) {
        // 浅色照片上靠一圈投影把碎片托出来
        ctx.shadowColor = 'rgba(46,22,8,.5)';
        ctx.shadowBlur = Math.max(2, s.size * 0.26);
      }
      ctx.fillStyle = s.color;
      ctx.fill();
      if (s.rim) {
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(64,32,14,.45)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(255,244,220,.45)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // 爆浆内馅：不规则软块，边涌边塌
  drawGoo(ctx) {
    for (const g of this.goo) {
      const p = g.t / g.life;
      const a = p < 0.65 ? 1 : 1 - (p - 0.65) / 0.35;
      const R = g.r * (1 + Math.pow(p, 0.6) * 0.5);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(g.x, g.y);
      ctx.scale(R, R * (1 - p * 0.28));
      const gr = ctx.createRadialGradient(-0.3, -0.35, 0.05, 0, 0, 1);
      gr.addColorStop(0, U.shade(g.color, 0.4));
      gr.addColorStop(0.42, g.color);
      gr.addColorStop(0.82, U.shade(g.color, -0.26));
      gr.addColorStop(1, U.shade(g.color, -0.46));
      ctx.fillStyle = gr;
      ctx.beginPath();
      const seg = 9;
      for (let i = 0; i <= seg; i++) {
        const ang = (i / seg) * TAU;
        const k = 0.82 + 0.18 * Math.sin(ang * 3 + g.r);
        const x = Math.cos(ang) * k;
        const y = Math.sin(ang) * k;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.quadraticCurveTo(
          Math.cos(ang - Math.PI / seg) * 1.02,
          Math.sin(ang - Math.PI / seg) * 1.02,
          x, y
        );
      }
      ctx.closePath();
      ctx.fill();

      // 一点湿润的高光，别看起来像烟
      const sh = ctx.createRadialGradient(-0.3, -0.34, 0, -0.3, -0.34, 0.5);
      sh.addColorStop(0, 'rgba(255,255,255,.6)');
      sh.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sh;
      ctx.beginPath();
      ctx.arc(-0.3, -0.34, 0.5, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  // 起泡胶气泡：鼓到最大再破
  drawBubbles(ctx) {
    ctx.save();
    for (const b of this.bubbles) {
      const p = b.t / b.life;
      const R = b.r * (0.3 + Math.min(1, p / 0.75) * 1.3);
      const a = p < 0.75 ? 0.9 : (1 - p) / 0.25 * 0.9;
      const d = b.sp * b.t;
      const x = b.x + Math.cos(b.a) * d;
      const y = b.y + Math.sin(b.a) * d - 18 * b.t;
      ctx.globalAlpha = a;
      ctx.strokeStyle = 'rgba(255,255,255,.9)';
      ctx.lineWidth = Math.max(0.8, R * 0.16);
      ctx.beginPath();
      ctx.ellipse(x, y, R, R * b.squash, b.a, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawPuffs(ctx) {
    for (const f of this.puffs) {
      const p = f.t / f.life;
      const R = f.r0 + (f.r1 - f.r0) * (1 - Math.pow(1 - p, 2));
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.5;
      const gr = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, R);
      gr.addColorStop(0, U.rgba(f.color, 0.55));
      gr.addColorStop(0.7, U.rgba(f.color, 0.18));
      gr.addColorStop(1, U.rgba(f.color, 0));
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(f.x, f.y, R, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  // 细丝放射（视频里那束像蒲公英的白色光线）
  drawFans(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';

    for (const f of this.fans) {
      const p = f.t / f.life;
      const grow = 1 - Math.pow(1 - p, 2.2);
      const alpha = (1 - p) * 0.82;
      const len = f.r * (1.15 + grow * 1.55);

      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.tilt * grow);

      // 先把所有细丝攒成一条路径，再分两次描边（外柔光 + 内亮线），比逐根 shadowBlur 快得多
      const path = new Path2D();
      for (let i = 0; i < f.n; i++) {
        const base = (i / f.n) * TAU + f.seed;
        // 偏向向上散开，像被捏爆后向上喷
        const a = base + Math.sin(base * 2 + f.seed) * 0.16 - Math.PI * 0.18;
        const L = len * (0.55 + 0.45 * Math.abs(Math.sin(i * 2.7 + f.seed)));
        const bend = (Math.sin(i * 1.7 + f.seed) * 0.75) * grow;
        const ex = Math.cos(a) * L;
        const ey = Math.sin(a) * L;
        const cx = Math.cos(a + bend) * L * 0.5;
        const cy = Math.sin(a + bend) * L * 0.5;

        path.moveTo(Math.cos(a) * f.r * 0.15, Math.sin(a) * f.r * 0.15);
        path.quadraticCurveTo(cx, cy, ex, ey);
      }

      // 外柔光
      ctx.lineWidth = 4.5 * (1 - p * 0.5);
      ctx.strokeStyle = `rgba(150,238,255,${alpha * 0.22})`;
      ctx.stroke(path);

      // 亮线
      ctx.lineWidth = 1.4 * (1 - p * 0.55);
      ctx.strokeStyle = `rgba(232,252,255,${alpha * 0.95})`;
      ctx.stroke(path);

      // 中心爆点
      const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, f.r * 1.1);
      cg.addColorStop(0, `rgba(255,255,255,${alpha})`);
      cg.addColorStop(0.4, `rgba(190,244,255,${alpha * 0.35})`);
      cg.addColorStop(1, 'rgba(190,244,255,0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, f.r * (0.6 + grow * 0.9), 0, TAU);
      ctx.fill();

      ctx.restore();
    }
    ctx.restore();
  }

  // 彩色颜料溅开
  drawSplats(ctx) {
    for (const s of this.splats) {
      const p = s.t / s.life;
      const grow = 1 - Math.pow(1 - p, 3);
      const R = s.r * (0.75 + grow * 1.95);
      const seg = s.spikes.length;

      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.globalAlpha = 1 - p;
      ctx.scale(R, R);

      // 锯齿状颜料主体（单位半径，靠 scale 缩放）
      ctx.beginPath();
      for (let i = 0; i <= seg; i++) {
        const k = s.spikes[i % seg] * (0.82 + grow * 0.3);
        const a = (i / seg) * TAU;
        const x = Math.cos(a) * k;
        const y = Math.sin(a) * k;
        if (i === 0) ctx.moveTo(x, y);
        else {
          const pa = ((i - 0.5) / seg) * TAU;
          ctx.quadraticCurveTo(Math.cos(pa) * 0.55, Math.sin(pa) * 0.55, x, y);
        }
      }
      ctx.closePath();
      ctx.fillStyle = s.grad;
      ctx.fill();
      ctx.restore();

      // 甩出去的小液滴（世界坐标，不受 scale 影响）
      ctx.save();
      ctx.fillStyle = U.shade(s.color, 0.15);
      ctx.globalAlpha = (1 - p) * 0.5;
      for (let i = 0; i < 5; i++) {
        const a = s.rot + (i / 5) * TAU + Math.sin(i * 3.1) * 0.6;
        const d = R * (1.06 + (i % 3) * 0.16);
        ctx.beginPath();
        ctx.arc(s.x + Math.cos(a) * d, s.y + Math.sin(a) * d, s.r * 0.075 * (1 - p * 0.5), 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawSparks(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const s of this.sparks) {
      const p = s.t / s.life;
      ctx.globalAlpha = 1 - p;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r * (1 - p * 0.5), 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  drawTexts(ctx) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of this.texts) {
      const p = t.t / t.life;
      const a = p < 0.15 ? p / 0.15 : 1 - (p - 0.15) / 0.85;
      const scale = 1 + (1 - Math.min(1, p * 4)) * 0.35;
      ctx.globalAlpha = a;
      ctx.font = `800 ${Math.round(22 * scale)}px "Segoe UI","Microsoft YaHei",sans-serif`;
      ctx.fillStyle = t.color;
      ctx.shadowColor = 'rgba(0,0,0,.45)';
      ctx.shadowBlur = 10;
      ctx.fillText(t.str, t.x, t.y);
    }
    ctx.restore();
  }
}
