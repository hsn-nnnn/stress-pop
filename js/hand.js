// 摄像头手部追踪：MediaPipe HandLandmarker + 手掌张合判定
const Hand = (() => {
  const CONN = [
    [0, 1], [1, 2], [2, 3], [3, 4],
    [0, 5], [5, 6], [6, 7], [7, 8],
    [5, 9], [9, 10], [10, 11], [11, 12],
    [9, 13], [13, 14], [14, 15], [15, 16],
    [13, 17], [17, 18], [18, 19], [19, 20],
    [0, 17]
  ];

  const GRAB_ON = 0.46;    // 四指平均到掌心 / 掌尺，小于它 = 握紧（实测握拳 0.31）
  const GRAB_OFF = 0.53;   // 大于它 = 张开（实测张开手 0.66~0.79，但手远 / 侧着拍会低到 0.55）
  // 每个人手掌比例、离摄像头远近都不一样，光靠绝对阈值会漏判。
  // 再记一个「这只手最近能张多大」的峰值，按相对比例兜底，手张不太开也认得出来
  const OPEN_REL = 0.88;   // 达到自己峰值的 88% 就算张开
  const SHUT_REL = 0.66;   // 掉到峰值的 66% 就算握紧
  const PEAK_DECAY = 0.997; // 峰值慢衰减，手一直握着也不会被当成张开
  // 用积分而不是「连续帧」判张合：阈值边缘反复抖的时候不会打断累积，
  // 中间带只慢慢回退不清零 —— 这是「有时候捏不动」的主要修法
  const ARM_SCORE = 1.6;   // 攒够约 2 帧张开 = 准备好
  const FIRE_SCORE = 1.6;  // 攒够约 2 帧握紧 = 出手
  const OPEN_DECAY = 0.35; // 中间带每帧回退多少张开分
  const SHUT_DECAY = 0.5;
  const DROP_FRAMES = 6;   // 丢失几帧后才丢弃这只手（短暂闪断保住状态）
  const PALM_PX = 0.115;   // 屏幕上掌尺占短边的比例

  const SMOOTH = 0.55;     // 关键点低通系数，越大越跟手

  const S = {
    status: 'idle',    // idle | loading | live | error
    err: '',
    onProgress: null,
    video: null,
    lm: null,
    tracks: [],
    lastVideoTime: -1,
    lastAdvance: 0,
    lastDetect: 0,
    detectMs: 0,
    probe: null,       // 由 game 注入：附近有没有可捏的球
    showSkel: true,
    uid: 0,
    _last: []
  };

  // 相对当前脚本定位项目根，避免受页面路径影响
  const ROOT = new URL('../', document.currentScript ? document.currentScript.src : location.href).href;

  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

  function say(msg) { if (S.onProgress) S.onProgress(msg); }

  // ---------- 轻提示 ----------
  let toastEl = null, toastTimer = 0;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.style.cssText = 'position:fixed;left:50%;bottom:92px;transform:translateX(-50%);' +
        'padding:7px 16px;border-radius:999px;background:rgba(28,10,48,.82);color:#f3e9ff;' +
        'font:600 13px/1 system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:.4px;' +
        'pointer-events:none;z-index:99;transition:opacity .25s;white-space:nowrap';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.style.opacity = '1';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.style.opacity = '0'; }, 1500);
  }

  // ---------- 启动 ----------
  async function start(onProgress) {
    if (S.status === 'live' || S.status === 'loading') return S.status === 'live';
    S.onProgress = onProgress;
    S.status = 'loading';
    S.err = '';

    // file:// 下浏览器不加载 wasm 和模型，必须走本地服务器
    if (location.protocol === 'file:') {
      S.status = 'error';
      S.err = '手势需要双击「启动游戏.bat」打开';
      say(S.err);
      return false;
    }

    try {
      say('正在请求摄像头…');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false
      });

      const v = document.createElement('video');
      v.srcObject = stream;
      v.playsInline = true;
      v.muted = true;
      await v.play();
      S.video = v;

      // 摄像头中途断开（拔掉、被别的程序抢走）：明确告知，别让人以为是自己没把手伸好
      const track = stream.getVideoTracks()[0];
      if (track) {
        track.addEventListener('ended', () => {
          if (S.status !== 'live') return;
          S.status = 'lost';
          S.err = '摄像头已断开';
          S.tracks.length = 0;
          toast('摄像头已断开 · 可以先用鼠标继续');
        });
        track.addEventListener('mute', () => {
          if (S.status === 'live') toast('摄像头暂时不可用 · 看看是否被其他程序占用');
        });
      }

      say('正在加载手部模型…');
      const { FilesetResolver, HandLandmarker } = await import(ROOT + 'vendor/vision_bundle.mjs');
      const fileset = await FilesetResolver.forVisionTasks(ROOT + 'vendor/wasm');

      const opts = delegate => ({
        baseOptions: { modelAssetPath: ROOT + 'models/hand_landmarker.task', delegate },
        runningMode: 'VIDEO',
        numHands: 2,
        // 置信度放宽一点：手离得远、光线偏暗、侧着拍的时候，
        // 0.5 会让手整个从画面里消失，就是「有时候不灵敏」的来源之一
        minHandDetectionConfidence: 0.42,
        minHandTrackingConfidence: 0.42,
        minHandPresenceConfidence: 0.42
      });

      try {
        S.lm = await HandLandmarker.createFromOptions(fileset, opts('GPU'));
      } catch (e) {
        say('GPU 不可用，切换到 CPU…');
        S.lm = await HandLandmarker.createFromOptions(fileset, opts('CPU'));
        S.cpuMode = true;
      }

      S.status = 'live';
      S.lastAdvance = performance.now();
      say('手部追踪已就绪');
      return true;
    } catch (e) {
      console.error('[Hand] 启动失败:', e);
      S.status = 'error';
      const m = String(e && e.message || e);
      S.err = /permission|denied|NotAllowed/i.test(m) ? '摄像头权限被拒绝'
        : /NotFound|DevicesNotFound/i.test(m) ? '没有找到摄像头'
        : /secure|https/i.test(m) ? '需要通过本地服务器打开'
        : '摄像头启动失败';
      say(S.err);
      return false;
    }
  }

  function stop() {
    if (S.video && S.video.srcObject) {
      S.video.srcObject.getTracks().forEach(t => t.stop());
      S.video.srcObject = null;
    }
    S.status = 'idle';
    S.tracks.length = 0;
  }

  // ---------- 检测 ----------
  function detect(now) {
    if (!S.lm || !S.video) return;
    if (S.video.readyState < 2) return;

    // 画面有没有出新帧。摄像头被拔/被别的程序抢走/权限被撤时，画面会静默停更，
    // 而且 track.stop() 根本不会触发 ended 事件，只能看时间戳。
    const advanced = S.video.currentTime !== S.lastVideoTime;

    if (S.status === 'live') {
      if (advanced) S.lastAdvance = now;
      else if (now - S.lastAdvance > 1500) {
        S.status = 'lost';
        S.tracks.length = 0;
        S.err = '摄像头已断开';
        toast('摄像头已断开 · 可以先用鼠标继续');
        return;
      }
    } else if (S.status === 'lost') {
      // 出帧了说明设备回来了，自动接上
      if (advanced) {
        S.status = 'live';
        S.lastAdvance = now;
        toast('摄像头已恢复');
      }
      return;
    } else {
      return;
    }

    if (!advanced) return;
    // 检测间隔跟着实际耗时自适应，别让推理拖慢主循环。
    // 上限从 60ms 压到 40ms：慢的时候最容易出现「捏了没反应」
    const gap = Math.max(18, Math.min(40, S.detectMs * 1.15));
    if (now - S.lastDetect < gap) return;

    S.lastDetect = now;
    S.lastVideoTime = S.video.currentTime;

    let res;
    const t0 = performance.now();
    try {
      res = S.lm.detectForVideo(S.video, t0);
    } catch (e) {
      return;
    }
    S.detectMs = performance.now() - t0;

    const list = (res && res.landmarks) || [];
    const vw = S.video.videoWidth || 640;
    const vh = S.video.videoHeight || 480;

    for (const t of S.tracks) t.seen = false;

    // 先把这一帧的手整理成统一格式
    const det = list.map(lms => {
      // 摄像头是「别人看你」的视角，水平翻转后手的方向才和光标一致
      const P = lms.map(p => ({ x: (1 - p.x) * vw, y: p.y * vh }));
      // 掌心做光标：握拳、张开时都不会跑偏
      const palmPt = mid(P[0], P[9]);
      const palm = dist(P[0], P[9]) || 1;

      // 张合度 = 四指指尖到掌心的平均距离 / 掌尺；张开时大，握紧时小
      let spread = 0;
      for (const i of [8, 12, 16, 20]) spread += dist(P[i], P[9]);

      return {
        P, palmPt, palm,
        spread: spread / 4 / palm,
        nx: palmPt.x / vw,
        ny: palmPt.y / vh
      };
    });

    // 全局就近配对：把「手 × 轨迹」按距离排序后依次认领。
    // 逐只手各找最近的会在两手靠拢时互相抢轨迹，张合状态串掉。
    const pairs = [];
    det.forEach((h, hi) => {
      S.tracks.forEach((t, ti) => {
        const d = Math.hypot(t.nx - h.nx, t.ny - h.ny);
        if (d < 0.3) pairs.push({ hi, ti, d });
      });
    });
    pairs.sort((a, b) => a.d - b.d);

    const owner = new Array(det.length).fill(-1);
    const claimed = new Set();
    for (const pr of pairs) {
      if (owner[pr.hi] !== -1 || claimed.has(pr.ti)) continue;
      owner[pr.hi] = pr.ti;
      claimed.add(pr.ti);
    }

    det.forEach((h, hi) => {
      let t;
      if (owner[hi] === -1) {
        // 新出现的手：一律不算准备好。必须看到「张开」的动作，握拳进来不会直接捏
        t = {
          uid: ++S.uid,
          pts: h.P.map(q => ({ x: q.x, y: q.y })),
          nx: h.nx, ny: h.ny,
          pinch: false,
          armed: false,
          spread: h.spread,
          peak: h.spread,
          openScore: 0,
          closeScore: 0,
          fireAt: -1e9,
          seen: true,
          age: 0
        };
        S.tracks.push(t);
      } else {
        t = S.tracks[owner[hi]];
        // 低通滤波，压掉关键点抖动
        for (let i = 0; i < 21; i++) {
          t.pts[i].x += (h.P[i].x - t.pts[i].x) * SMOOTH;
          t.pts[i].y += (h.P[i].y - t.pts[i].y) * SMOOTH;
        }
        t.nx += (h.nx - t.nx) * SMOOTH;
        t.ny += (h.ny - t.ny) * SMOOTH;
        t.spread = h.spread;
        t.seen = true;
        t.age = 0;

        // 张开峰值：慢衰减地记住这只手能张多大，用来兜底绝对阈值判不出的手型
        t.peak = Math.max(h.spread, t.peak * PEAK_DECAY);

        // 张开 → 握紧 = 一次捏。捏是「一下」，不是按住不放：
        // 每帧先清掉，只有真的从张开切到握紧的那一下才置 true，
        // 所以握着拳移动不会再一路捏过去。
        t.pinch = false;

        // 相对判据只在「确实见过张开」之后才启用：否则手一进画面就握着拳，
        // peak 和当前值相等，spread > peak*0.88 恒成立，等于没张开也被判成张开
        const relOK = t.peak > GRAB_OFF * 0.9;
        const open = h.spread > GRAB_OFF || (relOK && h.spread > t.peak * OPEN_REL);
        const shut = !open && (h.spread < GRAB_ON || (relOK && h.spread < t.peak * SHUT_REL));

        if (open) {
          t.openScore = Math.min(3, t.openScore + 1);
          t.closeScore = 0;
          if (t.openScore >= ARM_SCORE) t.armed = true;
        } else if (shut) {
          t.openScore = 0;
          t.closeScore = Math.min(3, t.closeScore + 1);
          if (t.armed && t.closeScore >= FIRE_SCORE) {
            t.pinch = true;
            t.armed = false;
            t.closeScore = 0;
            t.fireAt = now;
          }
        } else {
          // 中间带：两张分数都慢慢回退，但不清零，抖动打断不了已经攒的进度
          t.openScore = Math.max(0, t.openScore - OPEN_DECAY);
          t.closeScore = Math.max(0, t.closeScore - SHUT_DECAY);
        }
      }
    });

    // 掉线的手保留一小会儿再移除，避免闪断
    for (let i = S.tracks.length - 1; i >= 0; i--) {
      if (!S.tracks[i].seen) {
        S.tracks[i].age += 1;
        if (S.tracks[i].age > DROP_FRAMES) S.tracks.splice(i, 1);
      }
    }
  }

  // ---------- 映射到屏幕 ----------
  function mapToScreen(t, W, H, now) {
    const p = t.pts;
    const palmPt = mid(p[0], p[9]);
    const palm = dist(p[0], p[9]) || 1;
    const vw = S.video.videoWidth || 640;
    const vh = S.video.videoHeight || 480;

    // 掌心在摄像头画面里的归一化位置 == 光标在屏幕上的相对位置，1:1 不放大：
    // 手在画面走 10% 宽，光标也走 10% 屏宽，两只手的间距同样是真实比例。
    const cx = clamp(palmPt.x / vw, 0, 1) * W;
    const cy = clamp(palmPt.y / vh, 0, 1) * H;
    const s = (Math.min(W, H) * PALM_PX) / palm;

    const pts = p.map(q => ({
      x: cx + (q.x - palmPt.x) * s,
      y: cy + (q.y - palmPt.y) * s
    }));

    // hot 只影响骨架配色：捏下去那一下亮约 0.2 秒
    const hot = now - t.fireAt < 180;

    return { uid: t.uid, x: cx, y: cy, pinch: t.pinch, hot, spread: t.spread, pts };
  }

  // ---------- 每帧调用：返回当前所有手的指针 ----------
  function sync(W, H, now) {
    detect(now);
    if (S.status !== 'live') return [];
    const out = [];
    for (const t of S.tracks) {
      if (!t.seen) continue;
      out.push(mapToScreen(t, W, H, now));
    }
    return out;
  }

  // ---------- 绘制 ----------
  function draw(ctx) {
    if (S.status !== 'live' || !S.showSkel) return;
    const hands = S._last || [];
    for (const h of hands) {
      const near = S.probe ? S.probe(h.x, h.y) : false;
      const hot = h.hot || near;
      const col = h.hot ? [255, 138, 212] : near ? [255, 233, 168] : [150, 232, 255];
      const a = hot ? 1 : 0.8;
      const line = `rgba(${col[0]},${col[1]},${col[2]},${a})`;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // 骨架：外柔光 + 内亮线
      for (const pass of [0, 1]) {
        ctx.beginPath();
        for (const [i, j] of CONN) {
          ctx.moveTo(h.pts[i].x, h.pts[i].y);
          ctx.lineTo(h.pts[j].x, h.pts[j].y);
        }
        if (pass === 0) {
          ctx.lineWidth = 9;
          ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},0.13)`;
        } else {
          ctx.lineWidth = hot ? 2.6 : 1.8;
          ctx.strokeStyle = line;
        }
        ctx.stroke();
      }

      // 关节点
      for (let i = 0; i < 21; i++) {
        const big = i === 4 || i === 8 || i === 0;
        ctx.beginPath();
        ctx.arc(h.pts[i].x, h.pts[i].y, big ? 3.4 : 2.1, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${hot ? 0.95 : 0.7})`;
        ctx.fill();
      }

      // 掌心光标：张开是虚环，握紧时收紧发光
      const r = hot ? 13 : 20;
      ctx.beginPath();
      ctx.arc(h.x, h.y, r, 0, Math.PI * 2);
      ctx.lineWidth = hot ? 3.2 : 1.6;
      ctx.strokeStyle = line;
      ctx.stroke();

      if (hot) {
        const g = ctx.createRadialGradient(h.x, h.y, 0, h.x, h.y, 34);
        g.addColorStop(0, 'rgba(255,170,225,0.45)');
        g.addColorStop(1, 'rgba(255,170,225,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(h.x, h.y, 34, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(h.x, h.y, 2.6, 0, Math.PI * 2);
        ctx.fillStyle = line;
        ctx.fill();
      }

      ctx.restore();
    }
  }

  function setHands(list) { S._last = list; }

  // 摄像头小窗：镜面画面 + 骨架，方便对位
  function drawPreview(g, w, h) {
    if (S.status !== 'live' || !S.video || S.video.readyState < 2) return false;

    g.clearRect(0, 0, w, h);
    g.save();
    g.translate(w, 0);
    g.scale(-1, 1);
    g.drawImage(S.video, 0, 0, w, h);
    g.restore();

    // 压暗一层，让骨架看得清
    g.fillStyle = 'rgba(18,6,32,.34)';
    g.fillRect(0, 0, w, h);

    const vw = S.video.videoWidth || 640;
    const vh = S.video.videoHeight || 480;
    const kx = w / vw, ky = h / vh;

    const nowMs = performance.now();
    for (const t of S.tracks) {
      if (!t.seen) continue;
      const q = t.pts.map(p => ({ x: p.x * kx, y: p.y * ky }));
      const col = nowMs - t.fireAt < 180 ? '255,138,212' : '150,232,255';
      g.beginPath();
      for (const [i, j] of CONN) {
        g.moveTo(q[i].x, q[i].y);
        g.lineTo(q[j].x, q[j].y);
      }
      g.lineWidth = 1.6;
      g.strokeStyle = `rgba(${col},.9)`;
      g.stroke();

      for (let i = 0; i < 21; i++) {
        g.beginPath();
        g.arc(q[i].x, q[i].y, i === 8 ? 3 : 1.7, 0, Math.PI * 2);
        g.fillStyle = i === 8 ? 'rgba(255,190,235,.95)' : 'rgba(255,255,255,.85)';
        g.fill();
      }
    }
    return true;
  }

  return {
    start, stop, sync, draw, drawPreview, setHands, toast,
    get status() { return S.status; },
    get error() { return S.err; },
    get detectMs() { return S.detectMs; },
    get live() { return S.status === 'live'; },
    get lost() { return S.status === 'lost'; },
    get hands() { return S._last; },
    setProbe(fn) { S.probe = fn; },
    setSkeleton(v) { S.showSkel = v; }
  };
})();

// 顶层 const 不会挂到 window，显式暴露给 game.js
window.Hand = Hand;
