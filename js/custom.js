// 自定义模式：把自己的字或照片做成捏捏
(() => {
  const CKEY = 'stresspop.custom';

  const SOUNDS = [
    { key: 'bubblewrap', name: '泡泡纸', tag: '啪啪' },
    { key: 'slime', name: '捏泡泡', tag: '咕啾' },
    { key: 'glass', name: '玻璃碎', tag: '叮当' },
    { key: 'tear', name: '撕纸', tag: '嘶啦' },
    { key: 'crunch', name: '咔嚓脆', tag: '薯片' },
    { key: 'water', name: '水花', tag: '噗通' },
    { key: 'pop', name: '清脆啵', tag: '气球' },
    { key: 'crispy', name: '裂脆壳', tag: '咔' },
    { key: 'leaf', name: '落叶', tag: '脆响' },
    { key: 'none', name: '静音', tag: '不响' }
  ];

  const FXS = [
    { key: 'burst', name: '破开' },
    { key: 'squash', name: '捏扁' },
    { key: 'crack', name: '碎裂' },
    { key: 'melt', name: '融化' },
    { key: 'crumple', name: '揉皱' }
  ];

  const MATS = [
    { key: 'balloon', name: '气球' },
    { key: 'slime', name: '起泡胶' },
    { key: 'crispy', name: '脆皮' }
  ];

  const S = {
    kind: 'text',
    text: '烦',
    material: 'balloon',
    sound: 'bubblewrap',
    fx: 'burst'
  };
  let photoCv = null;    // 512×512 已裁好的方形
  let imgData = '';      // 压缩后的 dataURL，用来存本地
  let avgColor = '#ff8ad4';

  let el = null;
  let built = false;
  let onStart = null;
  let onCancel = null;

  // ---------- 与 Blob 对接 ----------
  function applyToBlob() {
    Blob.CUSTOM = {
      kind: S.kind,
      text: S.text,
      material: S.material,
      sound: S.sound,
      fx: S.fx,
      img: photoCv,
      avg: avgColor
    };
  }

  function computeAvg() {
    if (!photoCv) return;
    try {
      const c = photoCv.getContext('2d');
      const d = c.getImageData(0, 0, photoCv.width, photoCv.height).data;
      let r = 0, g = 0, b = 0, n = 0;
      for (let i = 0; i < d.length; i += 64) {
        r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
      }
      if (n) avgColor = `rgb(${(r / n) | 0},${(g / n) | 0},${(b / n) | 0})`;
    } catch (e) { /* 跨域图片读不到像素，用默认色 */ }
  }

  // ---------- 存 / 取 ----------
  function save() {
    try {
      localStorage.setItem(CKEY, JSON.stringify({
        kind: S.kind, text: S.text, material: S.material,
        sound: S.sound, fx: S.fx, img: imgData || ''
      }));
    } catch (e) { /* 隐私模式写不进去就只在本局生效 */ }
  }

  function load() {
    let o = null;
    try { o = JSON.parse(localStorage.getItem(CKEY) || 'null'); } catch (e) { o = null; }
    if (!o) return;
    if (o.kind === 'image' || o.kind === 'text') S.kind = o.kind;
    if (typeof o.text === 'string') S.text = o.text.slice(0, 6) || '烦';
    if (['balloon', 'slime', 'crispy'].includes(o.material)) S.material = o.material;
    if (SOUNDS.some(s => s.key === o.sound)) S.sound = o.sound;
    if (FXS.some(f => f.key === o.fx)) S.fx = o.fx;
    if (o.img) {
      imgData = o.img;
      const im = new Image();
      im.onload = () => { setPhoto(im, true); };
      im.src = o.img;
    }
  }

  // ---------- 图片：居中裁方 → 512 ----------
  function setPhoto(imgLike, quiet) {
    const S0 = 512;
    const cv = document.createElement('canvas');
    cv.width = cv.height = S0;
    const c = cv.getContext('2d');
    const iw = imgLike.naturalWidth || imgLike.width;
    const ih = imgLike.naturalHeight || imgLike.height;
    if (!iw || !ih) return;
    const k = Math.max(S0 / iw, S0 / ih);
    c.drawImage(imgLike, (S0 - iw * k) / 2, (S0 - ih * k) / 2, iw * k, ih * k);
    photoCv = cv;
    computeAvg();
    applyToBlob();               // 面板没打开时 render 会直接 return，这里必须同步一次
    if (!quiet) {
      try { imgData = cv.toDataURL('image/jpeg', 0.82); } catch (e) { imgData = ''; }
    }
    if (el) {
      el.drop.classList.add('has');
      el.dropText.textContent = '换一张图';
      el.hint.textContent = '';
    }
    paintCard();                 // 面板没开的时候 render 会提前返回，图标得单独刷
    render();
    if (!quiet) save();
    // 刷新后图片是异步恢复的：通知外面把已经造好的球换成照片
    document.dispatchEvent(new CustomEvent('custom:ready'));
  }

  function readFile(file) {
    if (!file || !/^image\//.test(file.type)) {
      if (el) el.hint.textContent = '这个文件不是图片';
      return;
    }
    if (el) {
      el.hint.textContent = '正在读图…';
      el.hint.classList.remove('warn');
    }
    const fr = new FileReader();
    fr.onload = () => {
      const im = new Image();
      im.onload = () => {
        S.kind = 'image';
        syncTabs();
        setPhoto(im);
        if (el) el.hint.textContent = '';
      };
      im.onerror = () => { if (el) { el.hint.textContent = '这张图读不了，换一张试试'; el.hint.classList.add('warn'); } };
      im.src = fr.result;
    };
    fr.onerror = () => { if (el) { el.hint.textContent = '读文件失败'; el.hint.classList.add('warn'); } };
    fr.readAsDataURL(file);
  }

  // ---------- 预览 ----------
  // 首页第四张卡始终使用固定的彩色自定义图标；用户内容只影响游戏捏捏本身。
  function paintCard() {
    const ic = document.querySelector('#customCard .mb-custom');
    if (!ic) return;
    ic.classList.remove('has-img', 'has-char');
    ic.style.backgroundImage = '';
    ic.removeAttribute('data-char');
  }

  function render() {
    if (!el) return;
    el.clearImage.hidden = !photoCv;
    applyToBlob();
    paintCard();
    if (el.prevTip) {
      el.prevTip.textContent = S.kind === 'image'
        ? (photoCv ? '点一下试试声音' : '还没选图，先把图片放进来')
        : '点一下试试声音';
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    Blob.DPR = dpr;
    const size = 200;
    el.prev.width = size * dpr;
    el.prev.height = size * dpr;
    const c = el.prev.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, size, size);

    try {
      const r = 80;
      const b = new Blob(size / 2, size / 2, r, null, 'custom');
      const d = r * (b.pad || Blob.PAD);
      c.drawImage(b.sprite, size / 2 - d, size / 2 - d, d * 2, d * 2);
    } catch (e) {
      // 贴图烘焙失败不该拖垮整个面板
    }
  }

  // ---------- UI ----------
  // 一组可切换的小按钮，返回重绘函数（选中态变了就再 paint 一次）
  function bindChips(host, items, getCur, onPick) {
    const paint = () => {
      host.innerHTML = '';
      for (const it of items) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'cchip' + (it.key === getCur() ? ' on' : '');
        b.dataset.key = it.key;
        b.appendChild(document.createTextNode(it.name));
        if (it.tag) {
          const i = document.createElement('i');
          i.textContent = it.tag;
          b.appendChild(i);
        }
        b.addEventListener('click', () => {
          onPick(it.key);
          paint();
        });
        host.appendChild(b);
      }
    };
    paint();
    return paint;
  }

  function syncTabs() {
    if (!el) return;
    for (const t of el.tabs.querySelectorAll('button')) {
      t.classList.toggle('on', t.dataset.kind === S.kind);
    }
    el.paneText.classList.toggle('on', S.kind === 'text');
    el.paneImage.classList.toggle('on', S.kind === 'image');
    el.prevTip.textContent = S.kind === 'image'
      ? (photoCv ? '点一下试试声音' : '还没选图，先把图片放进来')
      : '点一下试试声音';
  }

  function buildOnce() {
    if (built) return;
    built = true;
    el = {
      screen: document.getElementById('customScreen'),
      tabs: document.getElementById('cTabs'),
      paneText: document.getElementById('paneText'),
      paneImage: document.getElementById('paneImage'),
      input: document.getElementById('cText'),
      material: document.getElementById('cMaterial'),
      fx: document.getElementById('cFx'),
      sound: document.getElementById('cSound'),
      prev: document.getElementById('cPrev'),
      prevTip: document.getElementById('cPrevTip'),
      drop: document.getElementById('cDrop'),
      dropText: document.getElementById('cDropText'),
      file: document.getElementById('cFile'),
      clearImage: document.getElementById('cClearImage'),
      hint: document.getElementById('cHint'),
      startBtn: document.getElementById('cStart'),
      backBtn: document.getElementById('cBack'),
      closeBtn: document.getElementById('cClose')
    };
    if (!el.screen) return;

    el.tabs.addEventListener('click', e => {
      const b = e.target.closest('button[data-kind]');
      if (!b) return;
      S.kind = b.dataset.kind;
      syncTabs();
      render();
      save();
    });

    el.input.addEventListener('input', () => {
      S.text = el.input.value.slice(0, 6);
      if (el.input.value !== S.text) el.input.value = S.text;
      render();
    });
    el.input.addEventListener('change', save);

    bindChips(el.material, MATS, () => S.material, k => {
      S.material = k;
      render();
      save();
      Sfx.preview('pop');
    });

    bindChips(el.fx, FXS, () => S.fx, k => {
      S.fx = k;
      applyToBlob();
      save();
    });

    bindChips(el.sound, SOUNDS, () => S.sound, k => {
      S.sound = k;
      save();
      Sfx.preview(k);
    });

    // 预览球：点一下听声音
    el.prev.addEventListener('click', () => Sfx.preview(S.sound));

    el.drop.addEventListener('click', () => el.file.click());
    el.file.addEventListener('change', () => {
      if (el.file.files && el.file.files[0]) readFile(el.file.files[0]);
      el.file.value = '';
    });
    el.drop.addEventListener('dragover', e => {
      e.preventDefault();
      el.drop.classList.add('over');
    });
    el.drop.addEventListener('dragleave', () => el.drop.classList.remove('over'));
    el.drop.addEventListener('drop', e => {
      e.preventDefault();
      el.drop.classList.remove('over');
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) readFile(f);
    });

    const start = (mouse = false) => {
      if (S.kind === 'text' && !S.text.trim()) {
        el.input.focus();
        el.hint.textContent = '先写点什么';
        el.hint.classList.add('warn');
        return;
      }
      if (S.kind === 'image' && !photoCv) {
        el.hint.textContent = '先选一张图片，才能开始';
        el.hint.classList.add('warn');
        return;
      }
      applyToBlob();
      save();
      if (onStart) onStart({ mouse });
    };
    el.startBtn.addEventListener('click', () => start(false));
    document.getElementById('cMouse').addEventListener('click', () => start(true));

    const close = () => { if (onCancel) onCancel(); };
    el.clearImage.addEventListener('click', () => {
      photoCv = null; imgData = ''; avgColor = '#ff8ad4';
      el.file.value = '';
      el.drop.classList.remove('has');
      el.dropText.textContent = '点这里选图，或把图片拖进来';
      applyToBlob(); save(); render();
    });
    el.backBtn.addEventListener('click', close);
    if (el.closeBtn) el.closeBtn.addEventListener('click', close);
    el.screen.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
    });
  }

  // ---------- 对外 ----------
  window.Custom = {
    sounds: SOUNDS,
    effects: FXS,
    state: S,
    update(options) {
      if (SOUNDS.some(s => s.key === options.sound)) S.sound = options.sound;
      if (FXS.some(f => f.key === options.fx)) S.fx = options.fx;
      applyToBlob();
      save();
      if (el) render();
    },
    // 页面启动时恢复上次的自定义，首页第四张卡上的小图也能对上
    boot() {
      load();
      applyToBlob();
      paintCard();
    },
    open(start, cancel) {
      buildOnce();
      if (!el || !el.screen) return;
      onStart = start;
      onCancel = cancel;
      el.input.value = S.text;
      syncTabs();
      render();
      Sfx.init();
      Sfx.resume();
      el.screen.classList.add('show');
      el.screen.setAttribute('aria-hidden', 'false');
      el.screen.inert = false;
      document.getElementById('startScreen').inert = true;
      requestAnimationFrame(() => el.closeBtn?.focus({ preventScroll: true }));
      el.hint.textContent = '';
      el.hint.classList.remove('warn');
      // 摄像头没开的话，按钮先说清楚：点下去会先要摄像头
      if (el.startBtn) {
        el.startBtn.textContent = (window.Hand && Hand.live) ? '制作成功 · 开始游戏' : '开启摄像头 · 开始游戏';
      }
    },
    close() {
      if (el && el.screen) {
        el.screen.classList.remove('show');
        el.screen.setAttribute('aria-hidden', 'true');
        el.screen.inert = true;
        const home = document.getElementById('startScreen');
        home.inert = !home.classList.contains('show');
        if (!home.inert) document.getElementById('customCard').focus({ preventScroll: true });
      }
    },
    get() { return S; }
  };
})();
