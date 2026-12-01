// 主循环与游戏逻辑
(() => {
  const cvs = document.getElementById('game');
  const ctx = cvs.getContext('2d');
  let comboShakeAnimation = null;

  const el = {
    combo: document.getElementById('combo'),
    time: document.getElementById('time'),
    score: document.getElementById('score'),
    start: document.getElementById('startScreen'),
    end: document.getElementById('endScreen'),
    pause: document.getElementById('pauseScreen'),
    quitConfirm: document.getElementById('quitConfirm'),
    settings: document.getElementById('styleScreen'),
    finalScore: document.getElementById('finalScore'),
    finalPops: document.getElementById('finalPops'),
    finalCombo: document.getElementById('finalCombo'),
    bestStart: document.getElementById('bestStart'),
    bestEnd: document.getElementById('bestEnd'),
    startBtn: document.getElementById('startBtn'),
    againBtn: document.getElementById('againBtn'),
    sound: document.getElementById('sound')
  };

  let W = 0, H = 0, DPR = 1;
  let roundUsesHands = false;
  let bgGrad = null, topGrad = null, bgCache = null;

  const fx = new Effects();
  const cheer = new ComboCheer(document.getElementById('comboCheer'));
  const balls = [];
  const dust = [];

  const G = {
    phase: 'idle',        // idle | count | play | paused | over
    score: 0,
    pops: 0,
    combo: 0,
    maxCombo: 0,
    time: 30,
    countdown: 0,
    countTick: 0,
    lastPopAt: -99,
    shake: 0,
    target: 12,
    elapsed: 0
  };
  let pendingSpawns = [];

  function showOverlay(node, show = true) {
    if (!show && node.contains(document.activeElement)) document.activeElement.blur();
    node.classList.toggle('show', show);
    node.setAttribute('aria-hidden', String(!show));
    node.inert = !show;
    if (show) node.querySelector('.panel-body')?.scrollTo(0, 0);
    if (show) requestAnimationFrame(() => node.querySelector('button, input')?.focus({ preventScroll: true }));
  }

  const BEST_KEY = 'stresspop.best';
  const getBest = () => { try { return +localStorage.getItem(BEST_KEY) || 0; } catch (e) { return 0; } };
  const setBest = v => { try { localStorage.setItem(BEST_KEY, v); } catch (e) {} };

  // ---------- 模式 ----------
  const MODE_KEY = 'stresspop.mode';
  const MODES = {
    balloon: { name: '气球模式', hint: '张开手掌再握紧 · 捏爆', mouse: '按住并拖动 · 捏爆压力' },
    slime: { name: '起泡胶模式', hint: '张开手掌再握紧 · 一捏整块瘪下去', mouse: '按住并拖动 · 一捏就瘪' },
    crispy: { name: '脆皮捏捏', hint: '张开手掌再握紧 · 白蜡裂开', mouse: '按住并拖动 · 捏瘪蜡壳' },
    custom: { name: '自定义', hint: '张开手掌再握紧 · 捏碎它', mouse: '按住并拖动 · 捏碎它' }
  };
  let MODE = 'balloon';
  try {
    const m = localStorage.getItem(MODE_KEY);
    if (m && MODES[m]) MODE = m;
  } catch (e) { /* 隐私模式读不到就算了 */ }

  const BACKGROUNDS = [
    { key: 'purple', name: '奶芋紫', colors: ['#c1a5ee','#a686d7','#8265b2','#60477e'] },
    { key: 'pink', name: '樱花粉', colors: ['#f2b3d0','#d995bd','#b575a2','#85557c'] },
    { key: 'mint', name: '薄荷绿', colors: ['#b4e5d4','#8dcbbd','#67a89e','#497d7d'] },
    { key: 'sky', name: '晴空蓝', colors: ['#b5dafa','#8fbee9','#6c9bc9','#4c719c'] },
    { key: 'peach', name: '蜜桃橙', colors: ['#ffdab7','#e8b899','#c7928d','#956c85'] },
    { key: 'night', name: '星夜蓝', colors: ['#b7b8ed','#9598d8','#777eb8','#575d91'] }
  ];
  let backgroundKey = 'purple';
  try { const saved = localStorage.getItem('stresspop.background'); if (BACKGROUNDS.some(b => b.key === saved)) backgroundKey = saved; } catch (e) {}

  function bakeBackground() {
    const palette = BACKGROUNDS.find(b => b.key === backgroundKey).colors;
    bgGrad = ctx.createRadialGradient(W * .5, H * .36, 0, W * .5, H * .5, Math.max(W, H) * .72);
    [0,.42,.78,1].forEach((stop, i) => bgGrad.addColorStop(stop, palette[i]));
    topGrad = ctx.createLinearGradient(0, 0, 0, H * .42);
    topGrad.addColorStop(0, 'rgba(255,255,255,.07)');
    topGrad.addColorStop(1, 'rgba(255,255,255,0)');
    if (!bgCache) bgCache = document.createElement('canvas');
    bgCache.width = Math.round(W * DPR); bgCache.height = Math.round(H * DPR);
    const bc = bgCache.getContext('2d'); bc.setTransform(DPR,0,0,DPR,0,0);
    bc.fillStyle = bgGrad; bc.fillRect(0,0,W,H);
    bc.fillStyle = topGrad; bc.fillRect(0,0,W,H * .42);
    document.body.dataset.background = backgroundKey;
  }

  // ---------- 尺寸 ----------
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    cvs.width = Math.round(W * DPR);
    cvs.height = Math.round(H * DPR);
    cvs.style.width = W + 'px';
    cvs.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    bakeBackground();

    Blob.DPR = DPR;
    G.target = U.clamp(Math.round((W * H) / 56000), 12, 23);
    while (balls.length > G.target) balls.pop();
    while (balls.length < G.target) balls.push(makeBall());
    for (const b of balls) b.bake();   // DPR 变了要重新烘焙
    initDust();
  }

  function initDust() {
    dust.length = 0;
    const n = Math.round((W * H) / 26000);
    for (let i = 0; i < n; i++) {
      dust.push({
        x: U.rand(0, W), y: U.rand(0, H),
        r: U.rand(0.5, 2.1),
        vx: U.rand(-6, 6), vy: U.rand(-14, -3),
        a: U.rand(0.15, 0.65),
        tw: U.rand(0, 6.28),
        twS: U.rand(0.6, 2)
      });
    }
  }

  // ---------- 球 ----------
  function makeBall() {
    // 体积放大到 1.5 倍：半径乘 1.5^(1/3) ≈ 1.145。
    // 上下限收窄一点，大小太悬殊时小球周围会留出大片缝隙
    let r = U.rand(Math.min(W, H) * 0.0755, Math.min(W, H) * 0.135);
    // 起泡胶蓬松、脆皮捏捏个头略紧实
    if (MODE === 'slime') r *= 1.08;
    else if (MODE === 'crispy') r *= 0.95;
    // 从屏幕外飘进来
    const side = U.randInt(0, 3);
    let x, y;
    if (side === 0) { x = -r; y = U.rand(H * 0.2, H * 0.8); }
    else if (side === 1) { x = W + r; y = U.rand(H * 0.2, H * 0.8); }
    else if (side === 2) { x = U.rand(0, W); y = -r; }
    else { x = U.rand(0, W); y = H + r; }

    const b = new Blob(x, y, r, null, MODE);
    // 速度朝向屏内
    const tx = U.rand(W * 0.2, W * 0.8) - x;
    const ty = U.rand(H * 0.2, H * 0.8) - y;
    const m = Math.hypot(tx, ty) || 1;
    const sp = U.rand(16, 42);
    b.vx = (tx / m) * sp;
    b.vy = (ty / m) * sp;
    b.targetScale = 1;
    b.scale = 0.3;
    b.entering = true;
    return b;
  }

  // 球变大了，得互相让一让，别叠成一坨。个数不多，O(n²) 完全够
  function separateBalls() {
    const n = balls.length;
    for (let i = 0; i < n; i++) {
      const a = balls[i];
      if (a.dead || a.state === 'crush') continue;
      const ra = a.r * a.scale;
      for (let j = i + 1; j < n; j++) {
        const b = balls[j];
        if (b.dead || b.state === 'crush') continue;
        const rb = b.r * b.scale;
        const dx = b.x - a.x, dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        const min = (ra + rb) * 0.95;   // 允许一点重叠，看着才是软的、也更容易铺满
        if (d2 > min * min || d2 < 1e-4) continue;
        const d = Math.sqrt(d2);
        const push = (min - d) * 0.5;
        const ux = dx / d, uy = dy / d;
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
      }
    }
  }

  function spawnInside() {
    const b = makeBall();
    // 挑空处冒出来：采若干候选点，选离现有球最远的那个，
    // 免得一堆挤在一角、另外半屏空着
    let bx = W * 0.5, by = H * 0.55, bd = -1;
    for (let k = 0; k < 14; k++) {
      const x = U.rand(W * 0.05, W * 0.95);
      const y = U.rand(H * 0.2, H * 0.9);
      let d = Infinity;
      for (const o of balls) {
        if (o.dead || o.state === 'crush') continue;
        const gap = Math.hypot(o.x - x, o.y - y) - (o.r + b.r) * 0.5;
        if (gap < d) d = gap;
      }
      if (d > bd) { bd = d; bx = x; by = y; }
    }
    b.x = bx;
    b.y = by;
    b.vx = U.rand(-26, 26);
    b.vy = U.rand(-26, 26);
    b.entering = false;
    return b;
  }

  // ---------- 爆 ----------
  function popAt(x, y, pad = 0) {
    if (G.phase !== 'play') return;
    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      if (b.state !== 'alive') continue;
      const dx = x - b.x, dy = y - b.y;
      const rr = b.r * b.scale + pad;
      if (b.photo ? b.hit(x, y, pad) : dx * dx + dy * dy <= rr * rr) {
        doPop(b);
        if (b.dead) balls.splice(i, 1);
      }
    }
  }

  function doPop(b) {
    const now = G.elapsed;
    G.combo = now - G.lastPopAt < 1.1 ? G.combo + 1 : 1;
    G.lastPopAt = now;
    G.maxCombo = Math.max(G.maxCombo, G.combo);
    cheer.onCombo(G.combo);
    if (G.combo === 5 || G.combo % 10 === 0) {
      comboShakeAnimation?.cancel();
      comboShakeAnimation = cvs.animate([
        {transform:'translate(0,0) scale(1.04)'},
        {transform:'translate(-14px,8px) scale(1.04)'},
        {transform:'translate(12px,-8px) scale(1.04)'},
        {transform:'translate(-8px,4px) scale(1.04)'},
        {transform:'translate(6px,-2px) scale(1.04)'},
        {transform:'translate(0,0) scale(1)'}
      ], {duration:320,easing:'ease-out'});
    }

    const pts = 10 + Math.min(G.combo, 14) * 2;
    G.score += pts;
    G.pops++;

    const R = b.r * b.scale;
    const C = Blob.CUSTOM;

    if (MODE === 'custom' && C) {
      Blob.triggerCustomEffect(b, fx, C.fx);
    } else if (b.style === 'crispy') {
      // 白蜡裂开 → 蜡屑剥落 → 整颗瘪下去
      fx.crispCrush(b.x, b.y, R, b.color, b.inner);
      b.crush();
    } else if (b.style === 'slime') {
      // 一捏整块按瘪，表面的泡被挤扁
      fx.slimeSquash(b.x, b.y, R, b.color);
      b.crush();
    } else {
      fx.pop(b.x, b.y, R, b.color);
      b.dead = true;
    }

    // 声音：自定义模式完全听用户选的那套，其余跟材质走
    if (MODE === 'custom' && C) Sfx.popForSound(C.sound, G.combo);
    else if (b.style === 'crispy') Sfx.popCrispy(G.combo);
    else if (b.style === 'slime') Sfx.popSlime(G.combo);
    else Sfx.pop(G.combo);

    fx.text(b.x, b.y - R * 0.5, '+' + pts, G.combo >= 5 ? '#ffe9a8' : '#ffffff');

    const kick = b.style === 'crispy' ? 2 : b.style === 'slime' ? 0.5 : 1;
    G.shake = Math.min(6, G.shake + (G.combo > 6 ? 2.2 : 1) * kick);

    // 补一颗：一半从屏幕外飘进来，一半直接在场上冒出来，避免中间被清空
    pendingSpawns.push(U.rand(25, 80) / 1000);

    updateHud();
  }

  function updateHud() {
    el.combo.textContent = G.combo;
    el.score.textContent = U.fmt(G.score);
    el.time.textContent = U.clock(G.time);
    el.time.classList.toggle('urgent', G.phase === 'play' && G.time <= 10);
  }

  // ---------- 输入：鼠标和手势都归到「一笔」 ----------
  const strokes = new Map();   // id -> 上一个点

  function strokeBegin(id, x, y, pad) {
    strokes.set(id, { x, y, pad });
    popAt(x, y, pad);
  }

  function strokeMove(id, x, y) {
    const s = strokes.get(id);
    if (!s) return;
    const dx = x - s.x, dy = y - s.y;
    const d = Math.hypot(dx, dy);
    if (d > 0.3) {
      // 沿路径插值，避免快速移动漏掉
      const steps = Math.min(24, Math.max(1, Math.round(d / 14)));
      for (let i = 1; i <= steps; i++) {
        popAt(s.x + (dx * i) / steps, s.y + (dy * i) / steps, s.pad);
      }
    } else {
      // 指尖/指针没动也要判定，否则球飘到笔尖上不会爆
      popAt(x, y, s.pad);
    }
    s.x = x; s.y = y;
  }

  function strokeEnd(id) { strokes.delete(id); }

  function toLocal(e) {
    const r = cvs.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  cvs.addEventListener('pointerdown', e => {
    Sfx.init(); Sfx.resume();
    const p = toLocal(e);
    strokeBegin('mouse', p.x, p.y, 0);
    cvs.setPointerCapture?.(e.pointerId);
  });

  cvs.addEventListener('pointermove', e => {
    if (!strokes.has('mouse')) return;
    const p = toLocal(e);
    strokeMove('mouse', p.x, p.y);
  });

  const endMouse = () => strokeEnd('mouse');
  cvs.addEventListener('pointerup', endMouse);
  cvs.addEventListener('pointercancel', endMouse);
  window.addEventListener('blur', endMouse);
  cvs.addEventListener('contextmenu', e => e.preventDefault());

  // 手势：每只手一笔，握紧=落笔，张开=抬笔；掌心热区放宽，捏得不用太精准
  const HAND_PAD = 42;

  function applyHands(now) {
    // lost 也要进来，否则底部状态会一直停在「把手放进画面」
    if (!window.Hand || !(Hand.live || Hand.lost)) return;
    const list = Hand.sync(W, H, now);
    const live = new Set();
    for (const h of list) {
      if (!h.pinch) continue;
      const id = 'h' + h.uid;
      live.add(id);
      if (strokes.has(id)) strokeMove(id, h.x, h.y);
      else strokeBegin(id, h.x, h.y, HAND_PAD);
    }
    for (const id of [...strokes.keys()]) {
      if (id[0] === 'h' && !live.has(id)) strokeEnd(id);
    }
    Hand.setHands(list);
    updateCamStatus(list.length);
  }

  let camStatusEl = null, camState = '';
  function updateCamStatus(n) {
    if (!camStatusEl) camStatusEl = document.getElementById('camStatus');
    if (!camStatusEl) return;
    const lost = window.Hand && Hand.lost;
    const st = lost ? 'lost' : n > 0 ? 'live' : 'search';
    if (st === camState) return;
    camState = st;
    camStatusEl.textContent = lost ? '摄像头已断开 · 鼠标可继续'
      : n > 0 ? '手部追踪中' : '把手放进画面';
    camStatusEl.dataset.state = st;
  }

  // 摄像头小窗，每 3 帧刷一次就够
  const camCvs = document.getElementById('camPreview');
  const camCtx = camCvs ? camCvs.getContext('2d') : null;
  let camTick = 0;

  function drawCamPreview() {
    if (!camCtx) return;
    if (++camTick % 3) return;
    const w = camCvs.width, h = camCvs.height;
    if (!Hand.drawPreview(camCtx, w, h)) camCtx.clearRect(0, 0, w, h);
  }

  // ---------- 模式选择 ----------
  const modePick = document.getElementById('modePick');
  const modeNow = document.getElementById('modeNow');
  const hintHand = document.querySelector('.hint-hand');
  const hintMouse = document.querySelector('.hint-mouse');

  function setMode(m) {
    if (!MODES[m]) return;
    MODE = m;
    try { localStorage.setItem(MODE_KEY, m); } catch (e) { /* 隐私模式写不了 */ }
    document.body.dataset.mode = m;
    if (modePick) {
      for (const btn of modePick.querySelectorAll('button')) {
        btn.classList.toggle('on', btn.dataset.modePick === m || (btn.id === 'customCard' && m === 'custom'));
      }
    }
    if (modeNow) modeNow.textContent = MODES[m].name;
    if (hintHand) hintHand.textContent = MODES[m].hint;
    if (hintMouse) hintMouse.textContent = MODES[m].mouse;
    // 材质烘焙在贴图里，换模式必须重造球
    if (G.phase === 'idle' || G.phase === 'over') {
      balls.length = 0;
      for (let i = 0; i < G.target; i++) balls.push(spawnInside());
    }
  }

  if (modePick) {
    modePick.addEventListener('click', e => {
      const btn = e.target.closest('button[data-mode-pick]');
      if (!btn) return;
      setMode(btn.dataset.modePick);
      // 点一下先试听这个模式捏起来是什么声
      Sfx.preview(btn.dataset.modePick);
    });
  }

  // ---------- 自定义模式 ----------
  const customCard = document.getElementById('customCard');
  let backToMode = 'balloon';

  function openCustom() {
    if (!window.Custom) return;
    backToMode = MODE === 'custom' ? 'balloon' : MODE;
    Sfx.init();
    Sfx.resume();
    Sfx.preview(Custom.get().sound);
    Custom.open(startCustom, cancelCustom);
  }

  async function startCustom(options = {}) {
    Custom.close();
    MODE = 'custom';
    try { localStorage.setItem(MODE_KEY, 'custom'); } catch (e) { /* 隐私模式 */ }
    document.body.dataset.mode = 'custom';
    if (modePick) for (const btn of modePick.querySelectorAll('button')) btn.classList.toggle('on', btn.id === 'customCard');
    if (modeNow) modeNow.textContent = '自定义';
    if (hintHand) hintHand.textContent = MODES.custom.hint;
    if (hintMouse) hintMouse.textContent = MODES.custom.mouse;

    // 摄像头还没开就先申请，别一声不响直接进鼠标模式
    if (!options.mouse && hasHand() && !Hand.live && !camBusy
      && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      camBusy = true;
      el.startBtn.classList.add('busy');
      el.startBtn.textContent = '正在请求摄像头…';
      const ok = await Hand.start(msg => { el.startBtn.textContent = msg; });
      camBusy = false;
      el.startBtn.classList.remove('busy');
      if (!ok) {
        if (camHint) {
          camHint.textContent = Hand.error + '，这一局先用鼠标捏';
          camHint.classList.add('warn');
        }
        // 已经进局了，提示得飘在场上，不能只写在首页那行小字里
        if (Hand.toast) Hand.toast(Hand.error + ' · 这一局先用鼠标');
      }
    }
    syncStartButtons();
    startGame(options.mouse);
  }

  // 关掉面板回首页：背景里的球要退回原来的材质
  function cancelCustom() {
    Custom.close();
    setMode(backToMode);
  }

  if (customCard) customCard.addEventListener('click', openCustom);

  // 图片是异步读回来 / 解码完的，场上的球得换成照片
  document.addEventListener('custom:ready', () => {
    if (MODE !== 'custom') return;
    if (G.phase !== 'idle' && G.phase !== 'over') return;
    balls.length = 0;
    for (let i = 0; i < G.target; i++) balls.push(spawnInside());
  });

  // ---------- 流程 ----------
  function startGame(mouseOnly = false) {
    Sfx.init(); Sfx.resume();
    roundUsesHands = !mouseOnly && !!(window.Hand && Hand.live);
    G.phase = 'count';
    cheer.reset();
    pendingSpawns = [];
    showOverlay(el.pause, false); showOverlay(el.quitConfirm, false); showOverlay(el.settings, false);
    G.score = 0; G.pops = 0; G.combo = 0; G.maxCombo = 0;
    G.time = 30; G.countdown = 3; G.countTick = 0;
    G.lastPopAt = -99;
    fx.fans.length = 0; fx.splats.length = 0; fx.sparks.length = 0; fx.texts.length = 0;
    balls.length = 0;
    strokes.clear();
    for (let i = 0; i < G.target; i++) balls.push(spawnInside());
    updateHud();
    showOverlay(el.start, false);
    showOverlay(el.end, false);
    document.body.classList.add('playing');
    document.body.classList.toggle('hand-mode', roundUsesHands);
    Sfx.tick(true);
  }

  function gameOver() {
    G.phase = 'over';
    cheer.reset();
    document.body.classList.remove('playing');
    Sfx.over();
    const best = Math.max(getBest(), G.score);
    setBest(best);
    el.finalScore.textContent = U.fmt(G.score);
    el.finalPops.textContent = G.pops;
    el.finalCombo.textContent = G.maxCombo;
    el.bestEnd.textContent = U.fmt(best);
    el.bestStart.textContent = U.fmt(best);
    if (modeNow) modeNow.textContent = MODES[MODE].name;
    showOverlay(el.end);
    showOverlay(el.pause, false);
  }

  // 从结算页回到模式选择
  const backBtn = document.getElementById('backBtn');
  if (backBtn) {
    backBtn.addEventListener('click', () => {
      G.phase = 'idle';
      syncStartButtons();
      showOverlay(el.end, false);
      showOverlay(el.start);
    });
  }

  // 中途退出：清掉这一局，回到主页（模式选择）
  function quitToHome() {
    if (G.phase === 'idle') return;
    G.phase = 'idle';
    cheer.reset();
    pendingSpawns = [];
    showOverlay(el.settings, false);
    G.combo = 0;
    strokes.clear();
    document.body.classList.remove('playing');
    showOverlay(el.end, false);
    showOverlay(el.pause, false);
    showOverlay(el.quitConfirm, false);
    showOverlay(el.start);

    fx.fans.length = 0; fx.splats.length = 0; fx.sparks.length = 0; fx.texts.length = 0;
    fx.cracks.length = 0; fx.shards.length = 0; fx.goo.length = 0;
    fx.bubbles.length = 0; fx.puffs.length = 0;

    balls.length = 0;
    for (let i = 0; i < G.target; i++) balls.push(spawnInside());

    syncStartButtons();
    updateHud();
  }

  // 所有模式共用同一套暂停/设置流程，不重开本局。
  let pausedFrom = 'play';
  let settingsDraft = null;
  let settingsOriginalBg = backgroundKey;
  let settingsFromPause = false;
  let settingsOriginalImage = null;
  const styleShapes = document.getElementById('styleShapes');
  function syncImageShapes() {
    styleShapes.replaceChildren();
    for (const shape of Custom.shapes) {
      const button=document.createElement('button'); button.className='cchip';
      const icon=document.createElement('canvas');icon.width=icon.height=64;icon.className='shape-icon';icon.setAttribute('aria-hidden','true');
      const context=icon.getContext('2d');context.translate(32,32);Blob.tracePhotoShape(context,25,shape.key);
      context.fillStyle='#c795d5';context.fill();context.strokeStyle='#ffffff';context.lineWidth=2;context.stroke();
      button.append(icon,document.createTextNode(shape.name));
      button.setAttribute('aria-pressed',String(!Custom.get().useOutline && Custom.get().shape===shape.key));
      button.addEventListener('click',()=>{Custom.chooseShape(shape.key);syncImageShapes();});
      styleShapes.append(button);
    }
    document.getElementById('styleOwnShape').classList.toggle('on',Custom.get().useOutline);
  }
  document.getElementById('styleOwnShape').addEventListener('click',()=>Custom.editImage('manual','styleScreen',syncImageShapes));
  let quitFromPause = false;

  function pauseRound() {
    if (G.phase !== 'play' && G.phase !== 'count' && G.phase !== 'paused') return false;
    if (G.phase !== 'paused') pausedFrom = G.phase;
    G.phase = 'paused';
    strokes.clear();
    return true;
  }

  function resumeRound() {
    showOverlay(el.pause, false);
    showOverlay(el.quitConfirm, false);
    showOverlay(el.settings, false);
    if (G.phase !== 'paused') return;
    strokes.clear();
    G.phase = pausedFrom;
    document.getElementById('pauseGame').focus({ preventScroll: true });
  }

  function openPause() {
    if (pauseRound()) showOverlay(el.pause);
  }

  function openQuitConfirm() {
    quitFromPause = el.pause.classList.contains('show');
    if (!pauseRound()) return;
    showOverlay(el.pause, false);
    showOverlay(el.quitConfirm);
  }

  function cancelQuit() {
    showOverlay(el.quitConfirm, false);
    if (quitFromPause) showOverlay(el.pause);
    else resumeRound();
  }

  const bgOptions = document.getElementById('bgOptions');
  const effectOptions = document.getElementById('styleFx');
  const soundOptions = document.getElementById('styleSounds');
  const effectIcons = Object.fromEntries(Custom.effects.map(effect => [effect.key,effect.icon]));
  for (const bg of BACKGROUNDS) {
    const button = document.createElement('button');
    button.className = 'bg-option'; button.dataset.bg = bg.key;
    const swatch = document.createElement('span'); swatch.className = 'swatch';
    swatch.style.background = 'linear-gradient(140deg,' + bg.colors[0] + ',' + bg.colors[2] + ')';
    button.append(swatch, document.createTextNode(bg.name));
    bgOptions.append(button);
  }
  for (const effect of Custom.effects) {
    const button = document.createElement('button');
    button.className = 'option-btn'; button.dataset.fx = effect.key;
    const icon = document.createElement('span'); icon.className = 'effect-icon';
    icon.setAttribute('aria-hidden','true'); icon.textContent = effectIcons[effect.key];
    button.append(icon,document.createTextNode(effect.name)); effectOptions.append(button);
  }
  for (const sound of Custom.sounds) {
    const button = document.createElement('button');
    button.className = 'option-btn'; button.dataset.sound = sound.key; button.textContent = sound.name;
    soundOptions.append(button);
  }
  function syncStyleChoices() {
    for (const button of bgOptions.children) button.setAttribute('aria-pressed',String(button.dataset.bg === settingsDraft.background));
    for (const button of effectOptions.children) button.setAttribute('aria-pressed',String(button.dataset.fx === settingsDraft.fx));
    for (const button of soundOptions.children) button.setAttribute('aria-pressed',String(button.dataset.sound === settingsDraft.sound));
    const bg = BACKGROUNDS.find(b => b.key === settingsDraft.background).name;
    const sound = Custom.sounds.find(s => s.key === settingsDraft.sound).name;
    const effect = Custom.effects.find(f => f.key === settingsDraft.fx).name;
    document.getElementById('styleSummary').textContent = MODE === 'custom' ? bg + ' · ' + effect + ' · ' + sound : '当前背景：' + bg;
  }
  function openStyleSettings() {
    settingsFromPause = G.phase === 'paused';
    if (!pauseRound()) return;
    settingsOriginalBg = backgroundKey;
    settingsOriginalImage = Custom.imageSnapshot();
    document.getElementById('styleImageSection').hidden = MODE !== 'custom' || Custom.get().kind !== 'image';
    syncImageShapes();
    settingsDraft = { background: backgroundKey, fx: Custom.get().fx, sound: Custom.get().sound };
    document.getElementById('customStyleOptions').hidden = MODE !== 'custom';
    document.getElementById('styleModeLabel').textContent = MODES[MODE].name + ' · 随心搭配';
    showOverlay(el.pause, false);
    syncStyleChoices();
    showOverlay(el.settings);
  }
  function closeStyleSettings(apply) {
    if (!settingsDraft) return;
    if (apply) {
      backgroundKey = settingsDraft.background;
      try { localStorage.setItem('stresspop.background',backgroundKey); } catch (e) {}
      if (MODE === 'custom') Custom.update({fx:settingsDraft.fx,sound:settingsDraft.sound});
      if (MODE === 'custom' && Custom.get().kind === 'image') {
        for (const ball of balls) if (ball.photo && ball.state === 'alive') {
          ball.photo=Blob.CUSTOM.img;ball.photoShape=Blob.CUSTOM.shape;ball.photoCutout=Blob.CUSTOM.cutout;
          ball.photoMask=Blob.CUSTOM.mask;ball.bake();
        }
      }
    } else {
      backgroundKey = settingsOriginalBg;
      Custom.restoreImage(settingsOriginalImage);
    }
    bakeBackground();
    settingsDraft = null;
    showOverlay(el.settings, false);
    if (apply || !settingsFromPause) resumeRound();
    else showOverlay(el.pause);
  }
  bgOptions.addEventListener('click', e => {
    const button = e.target.closest('button[data-bg]'); if (!button || !settingsDraft) return;
    backgroundKey = settingsDraft.background = button.dataset.bg;
    bakeBackground(); syncStyleChoices();
  });
  effectOptions.addEventListener('click', e => {
    const button = e.target.closest('button[data-fx]'); if (!button || !settingsDraft) return;
    settingsDraft.fx = button.dataset.fx; syncStyleChoices();
  });
  soundOptions.addEventListener('click', e => {
    const button = e.target.closest('button[data-sound]'); if (!button || !settingsDraft) return;
    settingsDraft.sound = button.dataset.sound; syncStyleChoices(); Sfx.preview(button.dataset.sound);
  });
  document.getElementById('changeStyle').addEventListener('click',openStyleSettings);
  document.getElementById('pauseStyleBtn').addEventListener('click',openStyleSettings);
  document.getElementById('pauseGame').addEventListener('click',openPause);
  document.getElementById('resumeBtn').addEventListener('click',resumeRound);
  document.getElementById('quit').addEventListener('click',openQuitConfirm);
  document.getElementById('pauseQuitBtn').addEventListener('click',openQuitConfirm);
  document.getElementById('stayBtn').addEventListener('click',cancelQuit);
  document.getElementById('confirmQuitBtn').addEventListener('click',quitToHome);
  document.getElementById('styleApply').addEventListener('click',() => closeStyleSettings(true));
  document.getElementById('styleCancel').addEventListener('click',() => closeStyleSettings(false));
  document.getElementById('styleClose').addEventListener('click',() => closeStyleSettings(false));

  const camHint = document.getElementById('camHint');
  let camBusy = false;
  const hasHand = () => !!(window.Hand && typeof Hand.start === 'function');

  // 返回首页、重试摄像头时都保留两个独立入口，不再把摄像头按钮改成鼠标按钮。
  function syncStartButtons() {
    el.startBtn.textContent = '摄像头模式';
    delete el.startBtn.dataset.mode;
    if (mouseBtn) {
      mouseBtn.textContent = '鼠标模式';
      mouseBtn.style.removeProperty('display');
      mouseBtn.hidden = false;
    }
  }

  async function startWithHands() {
    if (camBusy) return;
    if (hasHand() && Hand.live) { startGame(); return; }

    if (!hasHand() || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      syncStartButtons();
      if (camHint) { camHint.textContent = '这个浏览器打不开摄像头，可以选择鼠标模式'; camHint.classList.add('warn'); }
      return;
    }

    camBusy = true;
    el.startBtn.classList.add('busy');
    el.startBtn.textContent = '正在请求摄像头…';

    const ok = await Hand.start(msg => { el.startBtn.textContent = msg; });

    camBusy = false;
    el.startBtn.classList.remove('busy');
    syncStartButtons();

    if (ok) {
      if (camHint) { camHint.textContent = '画面只在本机处理，不会上传'; camHint.classList.remove('warn'); }
      startGame();
    } else {
      if (camHint) { camHint.textContent = Hand.error + '，可以先用鼠标玩'; camHint.classList.add('warn'); }
    }
  }

  el.startBtn.addEventListener('click', startWithHands);
  el.againBtn.addEventListener('click', () => startGame(!roundUsesHands));
  const mouseBtn = document.getElementById('mouseBtn');
  mouseBtn.addEventListener('click', () => startGame(true));
  syncStartButtons();

  // 手靠近球时，骨架和光标变金色
  if (hasHand()) {
    Hand.setProbe((x, y) => {
      for (const b of balls) {
        const dx = x - b.x, dy = y - b.y;
        const rr = b.r * b.scale + 26;
        if (dx * dx + dy * dy <= rr * rr) return true;
      }
      return false;
    });
  }
  el.sound.addEventListener('click', () => {
    Sfx.on = !Sfx.on;
    el.sound.classList.toggle('off', !Sfx.on);
  });

  window.addEventListener('keydown', e => {
    const modal = [...document.querySelectorAll('.overlay.show')].pop();
    if (e.code === 'Tab' && modal) {
      const focusable = [...modal.querySelectorAll('button,input,[tabindex="0"]')].filter(n => !n.disabled && n.getClientRects().length);
      if (focusable.length) {
        const first = focusable[0], last = focusable[focusable.length - 1];
        if (e.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && (document.activeElement === last || !modal.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
      }
    }
    if (e.code === 'Escape') {
      e.preventDefault();
      if (el.settings.classList.contains('show')) { closeStyleSettings(false); return; }
      if (document.getElementById('customScreen').classList.contains('show') || document.getElementById('customChoice').classList.contains('show')) { cancelCustom(); return; }
      if (el.quitConfirm.classList.contains('show')) { cancelQuit(); return; }
      if (el.pause.classList.contains('show')) { resumeRound(); return; }
      if (G.phase === 'play' || G.phase === 'count') openPause();
      return;
    }
    if (e.code === 'Space' && !e.target.closest('button,input,[role="button"]') && (G.phase === 'idle' || G.phase === 'over') && !document.getElementById('customScreen').classList.contains('show') && !document.getElementById('customChoice').classList.contains('show')) {
      e.preventDefault();
      if (G.phase === 'idle') startWithHands();
      else startGame(!roundUsesHands);
    }
  });

  // ---------- 渲染 ----------
  function drawBg(dt) {
    ctx.drawImage(bgCache, 0, 0, W, H);

    // 漂浮微尘
    ctx.save();
    for (const d of dust) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.tw += d.twS * dt;
      if (d.y < -6) { d.y = H + 6; d.x = U.rand(0, W); }
      if (d.x < -6) d.x = W + 6;
      if (d.x > W + 6) d.x = -6;
      const a = d.a * (0.55 + 0.45 * Math.sin(d.tw));
      ctx.fillStyle = `rgba(255,240,255,${a})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawCountdown() {
    if (G.phase !== 'count') return;
    const n = Math.ceil(G.countdown);
    const frac = G.countdown - Math.floor(G.countdown);  // 1 -> 0
    const pop = 1 + (1 - Math.min(1, (1 - frac) * 4)) * 0.5;
    const alpha = Math.min(1, frac * 3) * Math.min(1, (1 - frac) * 6 + 0.2);

    ctx.save();
    ctx.translate(W / 2, H * 0.46);
    ctx.scale(pop, pop);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = alpha;
    ctx.font = `400 ${Math.round(Math.min(W, H) * 0.34)}px PopHappy,"Microsoft YaHei",sans-serif`;
    ctx.shadowColor = 'rgba(255,140,230,.75)';
    ctx.shadowBlur = 46;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(n === 0 ? 1 : n), 0, 0);
    ctx.restore();
  }

  let prev = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    if (G.phase !== 'paused') G.elapsed += dt;

    // 计时
    if (G.phase === 'count') {
      G.countdown -= dt * 1.35;
      const n = Math.ceil(G.countdown);
      if (n !== G.countTick) { G.countTick = n; if (n > 0) Sfx.tick(n === 1); }
      if (G.countdown <= 0) {
        G.phase = 'play';
        updateHud();
      }
    } else if (G.phase === 'play') {
      G.time -= dt;
      if (G.time <= 0) { G.time = 0; updateHud(); gameOver(); }
      if (Math.floor(G.time) !== Math.floor(G.time + dt)) updateHud();
    }

    if (G.phase === 'play') {
      pendingSpawns = pendingSpawns.map(delay => delay - dt).filter(delay => {
        if (delay > 0) return true;
        if (balls.filter(b => b.state === 'alive').length < G.target) balls.push(Math.random() < .65 ? spawnInside() : makeBall());
        return false;
      });
    }

    // 连击衰减
    if (G.phase === 'play' && G.elapsed - G.lastPopAt > 1.1 && G.combo > 0) {
      G.combo = 0;
      updateHud();
    }

    if (G.phase !== 'paused' && roundUsesHands) applyHands(now);

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const sceneDt = G.phase === 'paused' ? 0 : dt;
    cheer.update(sceneDt, G.phase, G.combo);
    drawBg(sceneDt);

    // 抖屏
    G.shake *= Math.pow(0.001, sceneDt);
    const sx = G.phase !== 'paused' && G.shake > 0.05 ? U.rand(-G.shake, G.shake) : 0;
    const sy = G.phase !== 'paused' && G.shake > 0.05 ? U.rand(-G.shake, G.shake) : 0;
    ctx.save();
    ctx.translate(sx, sy);

    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      if (G.phase !== 'paused') b.update(dt, W, H);
      if (b.dead) { balls.splice(i, 1); continue; }
      b.draw(ctx);
    }
    if (G.phase !== 'paused') separateBalls();
    fx.update(sceneDt);
    fx.draw(ctx);

    ctx.restore();

    // 手部骨架画在抖屏之外，保持稳定
    if (roundUsesHands && window.Hand && Hand.live) {
      Hand.draw(ctx);
      drawCamPreview();
    } else if (window.Hand && Hand.lost) {
      // 摄像头断了：把小窗清空，别留着最后一帧
      drawCamPreview();
    }

    drawCountdown();

    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', resize);
  for (const node of document.querySelectorAll('.overlay')) { node.inert = !node.classList.contains('show'); node.setAttribute('aria-hidden', String(node.inert)); }
  document.fonts.ready.then(() => { for (const b of balls) b.bake(); });
  resize();
  if (window.Custom) Custom.boot();   // 先恢复上次的自定义配置，再造球
  setMode(MODE);
  el.bestStart.textContent = U.fmt(getBest());
  updateHud();
  requestAnimationFrame(frame);
})();
