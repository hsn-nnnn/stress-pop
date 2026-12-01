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

  const FXS = Blob.EFFECTS;
  const SHAPES = Blob.PHOTO_SHAPES;
  let previewFrame = 0;

  const MATS = [
    { key: 'balloon', name: '气球' },
    { key: 'slime', name: '起泡胶' },
    { key: 'crispy', name: '脆皮' }
  ];

  const HELP = {
    balloon: '气球：圆滚滚的外形和亮亮的高光，像一颗饱满的小糖球。',
    slime: '起泡胶：柔软、蓬松，表面带着细腻的气泡，适合软糯的解压时刻。',
    crispy: '脆皮：水果般的可爱轮廓，外面包着一层带光泽的脆壳。',
    burst: '破开：嘭的一下散开，彩色粒子与星光向四周飞溅。',
    squash: '捏扁：像按下一团软软的面团，捏捏慢慢塌下、摊开。',
    crack: '碎裂：表面裂开，细小碎片向外散落，干脆又利落。',
    melt: '融化：轮廓柔柔地往下流，像烦恼化成一小滩糖浆。',
    crumple: '揉皱：捏捏向里收缩、起皱，像把烦恼揉成一个小纸团。'
  };
  const SOUND_HELP = {
    bubblewrap: '泡泡纸：短促的啪啪脆响，像连续按破包装上的小气泡。',
    slime: '捏泡泡：湿润的咕啾声，像捏开一把起泡胶里的空气。',
    glass: '玻璃碎：清亮的叮当声，搭配碎裂效果尤其带感。',
    tear: '撕纸：干燥的撕拉声，像把写着烦恼的小纸条撕开。',
    crunch: '咔嚓脆：一口咬碎薯片般的咔嚓声，厚实又清脆。',
    water: '水花：轻轻噗通一下，像水珠落进小水洼。',
    pop: '清脆啵：干净、短促的一声啵，气球捏捏的经典搭档。',
    crispy: '裂脆壳：细密的裂壳声，像捏碎一层薄薄的糖衣。',
    leaf: '落叶：实录干叶被踩碎的声音，带着细碎、清脆的沙沙脆响。',
    none: '静音：安静地享受捏捏动画，适合不想打扰别人的时候。'
  };
  let currentPanel = 'content';
  const repaintChips = [];

  const S = {
    kind: 'text',
    text: '烦',
    material: 'balloon',
    sound: 'bubblewrap',
    fx: 'burst',
    shape: 'circle',
    useOutline: false
  };
  let photoCv = null;    // 512×512 已裁好的方形
  let imgData = '';      // 压缩后的 dataURL，用来存本地
  let avgColor = '#ff8ad4';
  let sourcePhoto = null, sourceData = '', imageHasCutout = false, photoMask = null;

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
      shape: S.useOutline ? 'cutout' : S.shape,
      cutout: imageHasCutout,
      mask: photoMask,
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
        const a = d[i + 3] / 255;
        r += d[i] * a; g += d[i + 1] * a; b += d[i + 2] * a; n += a;
      }
      if (n) avgColor = `rgb(${(r / n) | 0},${(g / n) | 0},${(b / n) | 0})`;
    } catch (e) { /* 跨域图片读不到像素，用默认色 */ }
  }

  // ---------- 存 / 取 ----------
  function save() {
    const data = {
      kind: S.kind, text: S.text, material: S.material,
      sound: S.sound, fx: S.fx, shape: S.shape, img: imgData || '',
      original: sourceData, cutout: imageHasCutout, useOutline: S.useOutline
    };
    try {
      localStorage.setItem(CKEY, JSON.stringify(data));
    } catch (e) {
      // 空间不够时优先保存当前结果，原图本次仍可恢复。
      try { localStorage.setItem(CKEY, JSON.stringify({...data, original:''})); }
      catch (_) { if (el) el.hint.textContent = '本机存储空间不足，图片处理本次有效。'; }
    }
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
    if (SHAPES.some(shape => shape.key === o.shape)) S.shape = o.shape;
    imageHasCutout = !!o.cutout;
    S.useOutline = imageHasCutout && !!o.useOutline;
    if (o.original) {
      const original = new Image();
      original.onload = () => { sourcePhoto = ImageTools.makeSource(original); sourceData = o.original; if (el) render(); };
      original.src = o.original;
    }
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
    photoMask = imageHasCutout ? ImageTools.alphaMask(cv) : null;
    if (!sourcePhoto && !imageHasCutout) { sourcePhoto = ImageTools.makeSource(imgLike); }
    computeAvg();
    applyToBlob();               // 面板没打开时 render 会直接 return，这里必须同步一次
    if (!quiet) {
      try { imgData = imageHasCutout ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.82); } catch (e) { imgData = ''; }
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
        sourcePhoto = ImageTools.makeSource(im);
        sourceData = ImageTools.encodeSource(sourcePhoto);
        imageHasCutout = false; S.useOutline = false; photoMask = null;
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
    cancelAnimationFrame(previewFrame); previewFrame = 0;
    el.clearImage.hidden = !photoCv;
    el.drop.classList.toggle('has', !!photoCv);
    el.dropText.textContent = photoCv ? '换一张图' : '点这里选图，或把图片拖进来';
    document.getElementById('cImageTools').hidden = false;
    document.getElementById('cOwnShape').disabled = !photoCv;
    document.getElementById('cOwnShape').classList.toggle('on', S.useOutline);
    applyToBlob();
    paintCard();
    syncDetails();
    if (el.prevTip) {
      el.prevTip.textContent = S.kind === 'image'
        ? (photoCv ? '点一下试捏，声音也会播放' : '选个轮廓，再放张图片吧')
        : '点一下试捏，声音也会播放';
    }
    const scene = makePreview();
    scene.blob.draw(scene.ctx);
  }

  let placeholderPhoto = null;
  function makePreview() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), size = 240;
    Blob.DPR = dpr; el.prev.width = el.prev.height = size * dpr;
    const ctx = el.prev.getContext('2d'); ctx.setTransform(dpr,0,0,dpr,0,0);
    if (!placeholderPhoto) {
      placeholderPhoto=document.createElement('canvas');placeholderPhoto.width=placeholderPhoto.height=192;
      const c=placeholderPhoto.getContext('2d');c.fillStyle='#f5d8eb';c.fillRect(0,0,192,192);
      c.fillStyle='#c59bd8';c.font='80px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('✿',96,100);
    }
    const config = S.kind === 'image' && !photoCv ? {...Blob.CUSTOM,img:placeholderPhoto} : Blob.CUSTOM;
    const blob = new Blob(size/2,size/2,76,null,'custom',config);
    blob.scale = blob.targetScale = 1; blob.vx = blob.vy = 0;
    return {blob,ctx,size};
  }

  function playEffectPreview() {
    if (!el || !el.screen.classList.contains('show')) return;
    cancelAnimationFrame(previewFrame);
    applyToBlob();
    const scene=makePreview(),effects=new Effects();
    Blob.triggerCustomEffect(scene.blob,effects,S.fx);
    Sfx.preview(S.sound);
    el.prevTip.textContent='正在预览：'+FXS.find(effect=>effect.key===S.fx).name;
    let last=performance.now(),elapsed=0;
    const frame=now=>{
      if (!el.screen.classList.contains('show')) { previewFrame=0; return; }
      const dt=Math.max(0,Math.min(.05,(now-last)/1000));last=now;elapsed+=dt;
      scene.ctx.clearRect(0,0,scene.size,scene.size);
      scene.blob.update(dt,scene.size,scene.size);effects.update(dt);
      if(!scene.blob.dead)scene.blob.draw(scene.ctx);effects.draw(scene.ctx);
      if(elapsed>scene.blob.crushLife+.3){previewFrame=0;render();return;}
      previewFrame=requestAnimationFrame(frame);
    };
    previewFrame=requestAnimationFrame(frame);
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
        b.setAttribute('aria-pressed', String(it.key === getCur()));
        if (it.icon) {
          const icon = document.createElement('span'); icon.className = 'effect-icon'; icon.setAttribute('aria-hidden','true'); icon.textContent = it.icon; b.append(icon);
        }
        if (host === el.shape) {
          const icon = document.createElement('canvas'); icon.width = icon.height = 64; icon.className = 'shape-icon'; icon.setAttribute('aria-hidden','true');
          const c=icon.getContext('2d');c.translate(32,32);Blob.tracePhotoShape(c,25,it.key);c.fillStyle='#c795d5';c.fill();c.strokeStyle='#ffffff';c.lineWidth=2;c.stroke();b.append(icon);
        }
        b.appendChild(document.createTextNode(it.name));
        if (it.tag) {
          const i = document.createElement('i');
          i.textContent = it.tag;
          b.appendChild(i);
        }
        b.addEventListener('click', () => {
          onPick(it.key);
          paint();
          syncDetails();
          host.querySelector('[data-key="' + it.key + '"]')?.focus({ preventScroll: true });
        });
        host.appendChild(b);
      }
    };
    paint();
    return paint;
  }

  function syncDetails() {
    if (!el) return;
    el.materialHelp.textContent = HELP[S.material];
    el.shapeHelp.textContent = S.useOutline ? '正在使用自己的裁剪轮廓。选择固定形状会恢复上传原图，不叠加裁剪结果。' : SHAPES.find(shape => shape.key === S.shape).description;
    el.fxHelp.textContent = FXS.find(effect => effect.key === S.fx).description;
    el.soundHelp.textContent = SOUND_HELP[S.sound];
    el.summary.replaceChildren();
    const values = [
      ['内容', S.kind === 'text' ? '文字捏捏' : '图片捏捏'],
      ...(S.kind === 'text' ? [['材质', MATS.find(m => m.key === S.material).name]] : [['轮廓', S.useOutline ? '图片原轮廓' : SHAPES.find(shape => shape.key === S.shape).name]]),
      ['效果', FXS.find(f => f.key === S.fx).name],
      ['声音', SOUNDS.find(a => a.key === S.sound).name]
    ];
    for (const [label,value] of values) {
      const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = label; dd.textContent = value; row.append(dt,dd); el.summary.append(row);
    }
  }

  function switchPanel(panel, focus = false) {
    currentPanel = panel;
    for (const button of el.nav.querySelectorAll('button[data-panel]')) {
      const active = button.dataset.panel === panel;
      button.classList.toggle('on',active);
      button.setAttribute('aria-selected',String(active));
      button.tabIndex = active ? 0 : -1;
      if (focus && active) button.focus({ preventScroll: true });
    }
    for (const page of el.screen.querySelectorAll('[data-page]')) page.hidden = page.dataset.page !== panel;
    el.screen.querySelector('.workshop-pages').scrollTop = 0;
  }

  function syncTabs() {
    if (!el) return;
    for (const t of el.tabs.querySelectorAll('button')) t.classList.toggle('on', t.dataset.kind === S.kind);
    el.paneText.classList.toggle('on', S.kind === 'text');
    el.paneImage.classList.toggle('on', S.kind === 'image');
    document.querySelector('#navMaterial b').textContent = S.kind === 'image' ? '裁剪形状' : '外观材质';
    document.getElementById('cMaterialSettings').hidden = S.kind === 'image';
    document.getElementById('cShapeSettings').hidden = S.kind !== 'image';
    document.getElementById('cContentLabel').textContent = S.kind === 'text' ? '文字内容' : '图片内容';
    document.getElementById('cKindLabel').textContent = (S.kind === 'text' ? '写字捏捏' : '图片捏捏') + ' · 随心搭配';
    const navs = [...el.nav.querySelectorAll('button')].filter(button => !button.hidden);
    navs.forEach((button,i) => button.querySelector('span').textContent = String(i+1).padStart(2,'0'));
    switchPanel(currentPanel);
    el.prevTip.textContent = S.kind === 'image' && !photoCv ? '还没选图，先把图片放进来' : '点一下试捏，声音也会播放';
  }

  function showScreen(screen, show) {
    if (!show && screen.contains(document.activeElement)) document.activeElement.blur();
    screen.classList.toggle('show',show); screen.inert = !show;
    screen.setAttribute('aria-hidden',String(!show));
  }

  function showChoice() {
    showScreen(el.screen,false);
    showScreen(el.choice,true);
    requestAnimationFrame(() => el.tabs.querySelector('[data-kind="'+S.kind+'"]').focus({preventScroll:true}));
  }

  function enterEditor(kind) {
    S.kind = kind;
    el.hint.textContent = '';
    el.hint.classList.remove('warn');
    currentPanel = 'content';
    syncTabs(); render(); save();
    showScreen(el.choice,false); showScreen(el.screen,true);
    requestAnimationFrame(() => document.getElementById('navContent').focus({preventScroll:true}));
  }

  function buildOnce() {
    if (built) return;
    built = true;
    el = {
      screen: document.getElementById('customScreen'),
      tabs: document.getElementById('cTabs'),
      choice: document.getElementById('customChoice'),
      nav: document.getElementById('cNav'),
      summary: document.getElementById('cSummary'),
      materialHelp: document.getElementById('cMaterialHelp'),
      shape: document.getElementById('cShape'),
      shapeHelp: document.getElementById('cShapeHelp'),
      fxHelp: document.getElementById('cFxHelp'),
      soundHelp: document.getElementById('cSoundHelp'),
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
      enterEditor(b.dataset.kind);
    });

    el.nav.addEventListener('click', e => {
      const button = e.target.closest('button[data-panel]');
      if (button) switchPanel(button.dataset.panel, true);
    });
    el.nav.addEventListener('keydown', e => {
      if (!['ArrowUp','ArrowDown','Home','End'].includes(e.key)) return;
      e.preventDefault();
      const buttons = [...el.nav.querySelectorAll('button')].filter(button => !button.hidden);
      const index = buttons.indexOf(document.activeElement);
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? buttons.length-1 : (index + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
      switchPanel(buttons[next].dataset.panel, true);
    });

    el.input.addEventListener('input', () => {
      S.text = el.input.value.slice(0, 6);
      if (el.input.value !== S.text) el.input.value = S.text;
      el.hint.textContent = '';
      el.hint.classList.remove('warn');
      render();
    });
    el.input.addEventListener('change', save);

    repaintChips.push(bindChips(el.material, MATS, () => S.material, k => {
      S.material = k;
      render();
      save();
      Sfx.preview('pop');
    }));

    repaintChips.push(bindChips(el.shape, SHAPES, () => S.useOutline ? '' : S.shape, key => {
      chooseShape(key);
    }));
    repaintChips.push(bindChips(el.fx, FXS, () => S.fx, k => {
      S.fx = k;
      applyToBlob();
      save();
      playEffectPreview();
    }));

    repaintChips.push(bindChips(el.sound, SOUNDS, () => S.sound, k => {
      S.sound = k;
      save();
      Sfx.preview(k);
    }));

    // 预览球：点一下听声音
    el.prev.addEventListener('click', playEffectPreview);
    document.getElementById('cTryEffect').addEventListener('click', playEffectPreview);
    el.prev.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); playEffectPreview(); } });

    el.drop.addEventListener('click', () => el.file.click());
    el.drop.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.file.click(); } });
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

    document.getElementById('cOwnShape').addEventListener('click', () => editImage('manual'));

    const start = (mouse = false) => {
      if (S.kind === 'text' && !S.text.trim()) {
        switchPanel('content');
        el.input.focus();
        el.hint.textContent = '先写点什么';
        el.hint.classList.add('warn');
        return;
      }
      if (S.kind === 'image' && !photoCv) {
        switchPanel('content');
        el.drop.focus();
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
      sourcePhoto = null; sourceData = ''; imageHasCutout = false; S.useOutline = false; photoMask = null;
      el.file.value = '';
      el.drop.classList.remove('has');
      el.dropText.textContent = '点这里选图，或把图片拖进来';
      applyToBlob(); save(); render();
    });
    el.backBtn.addEventListener('click', showChoice);
    document.getElementById('cChoiceBack').addEventListener('click', close);
    document.getElementById('cChoiceClose').addEventListener('click', close);
    el.choice.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
    if (el.closeBtn) el.closeBtn.addEventListener('click', close);
    el.screen.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
    });
  }

  function chooseShape(key) {
    if (!SHAPES.some(shape => shape.key === key)) return;
    S.shape = key; S.useOutline = false; imageHasCutout = false; photoMask = null;
    if (sourcePhoto) setPhoto(sourcePhoto);
    else { render(); save(); }
    repaintChips.forEach(paint => paint());
  }
  function editImage(mode='manual', parent='customScreen', done=()=>{}) {
    if (!photoCv) return;
    if (sourcePhoto && !sourceData) sourceData = ImageTools.encodeSource(sourcePhoto);
    cancelAnimationFrame(previewFrame); previewFrame = 0;
    ImageTools.open(sourcePhoto || photoCv, mode, output => {
      photoCv = output; imageHasCutout = true; S.useOutline = true;
      photoMask = ImageTools.alphaMask(output); imgData = output.toDataURL('image/png');
      computeAvg(); applyToBlob(); render(); save(); repaintChips.forEach(paint => paint());
      document.dispatchEvent(new CustomEvent('custom:ready')); done();
    }, parent);
  }
  // ---------- 对外 ----------
  window.Custom = {
    sounds: SOUNDS,
    shapes: SHAPES,
    effects: FXS,
    state: S,
    chooseShape,
    editImage,
    imageSnapshot() { return {photoCv,imgData,imageHasCutout,photoMask,avgColor,shape:S.shape,useOutline:S.useOutline}; },
    restoreImage(o) {
      if (!o) return;
      ({photoCv,imgData,imageHasCutout,photoMask,avgColor}=o);
      S.shape=o.shape; S.useOutline=o.useOutline; applyToBlob(); render(); save();
      repaintChips.forEach(paint=>paint());
    },
    update(options) {
      if (SOUNDS.some(s => s.key === options.sound)) S.sound = options.sound;
      if (FXS.some(f => f.key === options.fx)) S.fx = options.fx;
      applyToBlob();
      save();
      if (el) { render(); repaintChips.forEach(paint => paint()); }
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
      repaintChips.forEach(paint => paint());
      syncTabs();
      render();
      Sfx.init();
      Sfx.resume();
      document.getElementById('startScreen').inert = true;
      showChoice();
      el.hint.textContent = '';
      el.hint.classList.remove('warn');
      // 与首页使用同一套输入模式名称。
      if (el.startBtn) {
        el.startBtn.textContent = '摄像头模式';
      }
    },
    close() {
      cancelAnimationFrame(previewFrame); previewFrame = 0;
      if (el && el.screen) {
        showScreen(el.screen,false); showScreen(el.choice,false);
        const home = document.getElementById('startScreen');
        home.inert = !home.classList.contains('show');
        if (!home.inert) document.getElementById('customCard').focus({ preventScroll: true });
      }
    },
    get() { return S; }
  };
})();
