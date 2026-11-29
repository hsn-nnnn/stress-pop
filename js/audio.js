// 音效：起泡胶用实录样本（audio/slime 下的 wav），其余现场合成

// 相对当前脚本定位项目根（脚本加载时取一次，事件里 document.currentScript 已经是 null）
const AUDIO_ROOT = new URL('../', document.currentScript ? document.currentScript.src : location.href).href;

const Sfx = {
  ctx: null,
  on: true,
  // 最近 12ms 内每个音色已经响过的时间戳
  voices: {},

  // 这一声排第几：0 表示窗口内第一声，1、2 是同一瞬间跟着叠上来的
  // 以前是「12ms 内只准响一声」，同时捏爆两颗时第二颗就彻底没声了
  slot(key) {
    const now = this.ctx.currentTime;
    const list = (this.voices[key] || []).filter(t => now - t < 0.012);
    this.voices[key] = list;
    if (list.length >= 3) return -1;      // 超过 3 层就丢掉，防手指抖动刷成噪声
    list.push(now);
    return list.length - 1;
  },

  // 叠上来的往后错开几十毫秒：同时响只会显得「一下更响」，错开才听得出是两下
  offAt(n) { return n ? 0.036 * n + U.rand(0, 0.02) : 0; },
  offGain(n) { return 1 / (1 + n * 0.55); },

  // 起泡胶：从参考录音里截的「捏爆一把泡」，每段 175~220ms
  slimeBufs: null,
  slimeLoading: false,
  slimeFailed: false,

  // 网上取的实录音效（js/sfx-samples.js）：按包解码后缓存
  packs: {},
  packsReady: false,

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.loadSlime();
    this.loadPacks();

    // 密集的「啵啵啵」叠在一起容易削波，用压缩器兜住。
    // 不用 WaveShaper 软饱和——饱和会把清脆的瞬态压扁，听着就发闷
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 8;
    comp.ratio.value = 4;
    comp.attack.value = 0.003;
    comp.release.value = 0.13;
    comp.connect(this.ctx.destination);

    this.master = this.ctx.createGain();
    this.master.gain.value = 0.85;
    this.master.connect(comp);
  },

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },

  // 预载实录片段；拿不到就退回合成音（不会被卡住）
  loadSlime() {
    if (this.slimeLoading || this.slimeBufs || this.slimeFailed) return;
    this.slimeLoading = true;

    const decode = ab => new Promise((res, rej) => this.ctx.decodeAudioData(ab, res, rej));

    // 首选内联的 base64：双击 index.html（file://）打开时 fetch 会被 CORS 拦，
    // 只有内联数据才能保证起泡胶真的有声音，而不是退回合成音
    const inline = window.SLIME_SAMPLES;
    if (Array.isArray(inline) && inline.length) {
      Promise.all(inline.map(b64 => {
        try {
          const bin = atob(b64);
          const buf = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
          return decode(buf.buffer).catch(() => null);
        } catch (e) { return null; }
      })).then(list => {
        const ok = list.filter(Boolean);
        if (ok.length) this.slimeBufs = ok;
        else this.slimeFailed = true;
      });
      return;
    }

    // 兜底：从 audio/slime 目录取（没有内联数据的自定义部署）
    const names = [];
    for (let i = 0; i < 9; i++) names.push('squeeze-' + String(i).padStart(2, '0') + '.wav');

    Promise.all(names.map(n =>
      fetch(AUDIO_ROOT + 'audio/slime/' + n)
        .then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status))
        .then(decode)
        .catch(() => null)
    )).then(list => {
      const ok = list.filter(Boolean);
      if (ok.length) this.slimeBufs = ok;
      else this.slimeFailed = true;
    }).catch(() => { this.slimeFailed = true; });
  },

  // 泡沫纸 / 玻璃 / 撕纸 / 水花 / 咔嚓：页面一加载就解码好，点下去立刻有声音
  loadPacks() {
    const S = window.SFX_SAMPLES;
    if (!S || this.packsReady) return;
    this.packsReady = true;
    for (const key of Object.keys(S)) {
      const list = S[key];
      if (!Array.isArray(list) || !list.length) continue;
      Promise.all(list.map(b64 => {
        try {
          const bin = atob(b64);
          const buf = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
          return new Promise((res, rej) => this.ctx.decodeAudioData(buf.buffer, res, rej)).catch(() => null);
        } catch (e) { return null; }
      })).then(ok => {
        const good = ok.filter(Boolean);
        if (good.length) this.packs[key] = good;
      });
    }
  },

  // 首页点模式卡的试听：等音频上下文跑起来再发声
  preview(key) {
    if (!this.on) return;
    this.init();
    if (!this.ctx) return;
    const fire = () => this.popForSound(key, 0);
    const p = this.ctx.state === 'suspended' ? this.ctx.resume() : Promise.resolve();
    p.then(fire, fire);
  },

  // 捏爆：一声短促的「啵」
  pop(streak) {
    if (!this.on) return;
    this.init();
    if (!this.ctx) return;
    const n = this.slot('pop');
    if (n < 0) return;
    const t = this.ctx.currentTime + this.offAt(n);
    const vol = this.offGain(n);

    const base = 520 + Math.min(streak, 24) * 26;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(base * U.rand(0.92, 1.12), t);
    o.frequency.exponentialRampToValueAtTime(base * 0.24, t + 0.1);
    g.gain.setValueAtTime(0.22 * vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.14);

    // 一点噪声，做出「噗」的质感
    const nz = this.ctx.createBufferSource();
    const buf = this.ctx.createBuffer(1, 1024, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    nz.buffer = buf;
    const nf = this.ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.value = 1400;
    const ng = this.ctx.createGain();
    ng.gain.value = 0.09 * vol;

    o.connect(g).connect(this.master);
    nz.connect(nf).connect(ng).connect(this.master);
    o.start(t); o.stop(t + 0.16);
    nz.start(t); nz.stop(t + 0.06);
  },

  // 按音色分发：前三个是原来的合成/旧样本，其余是网上取的实录
  popForSound(key, streak) {
    if (key === 'none') return;          // 用户选了静音
    if (key === 'leaf') return this.packs.leaf ? this.playPack('leaf', streak) : this.popLeaf(streak);
    if (key === 'slime') return this.popSlime(streak);
    if (key === 'crispy') return this.popCrispy(streak);
    if (key === 'pop' || key === 'balloon' || !key) return this.pop(streak);
    return this.playPack(key, streak);
  },

  // 干叶压碎：更强的宽频瞬态 + 十余次错开的细脆裂，避免只有轻微沙沙声。
  leafBufs: null,
  popLeaf(streak = 0) {
    if (!this.on) return;
    this.init();
    if (!this.ctx) return;
    const n = this.slot('leaf');
    if (n < 0) return;
    const sr = this.ctx.sampleRate;
    if (!this.leafBufs) {
      this.leafBufs = Array.from({ length: 4 }, () => {
        const buf = this.ctx.createBuffer(1, Math.floor(sr * .32), sr);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
          const t = i / sr;
          data[i] = (Math.random() * 2 - 1) * .2 * Math.exp(-t * 14) * Math.min(1, t * 700);
        }
        // 叶脉连续断开，第一下的瞬态最强，后面的细碎声逐渐散开。
        for (let k = 0; k < 14; k++) {
          const at = Math.floor(sr * (k === 0 ? 0 : .008 + k * .014 + Math.random() * .008));
          const duration = .014 + Math.random() * .023;
          const amp = k === 0 ? 1.05 : .75 * (1 - k / 19);
          for (let j = 0; j < duration * sr && at + j < data.length; j++) {
            const envelope = Math.exp(-j / (sr * duration * .2));
            data[at + j] += (Math.random() * 2 - 1) * envelope * amp;
          }
        }
        return buf;
      });
    }
    const t = this.ctx.currentTime + this.offAt(n);
    const src = this.ctx.createBufferSource();
    src.buffer = U.pick(this.leafBufs); src.playbackRate.value = U.rand(.97,1.08);
    const hp = this.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 750; hp.Q.value = .65;
    const crisp = this.ctx.createBiquadFilter(); crisp.type = 'highshelf'; crisp.frequency.value = 3100; crisp.gain.value = 6;
    const g = this.ctx.createGain(); g.gain.value = 1.05 * this.offGain(n) * Math.min(1.15,1 + streak * .01);
    src.connect(hp).connect(crisp).connect(g).connect(this.master);
    src.onended = () => { src.disconnect(); hp.disconnect(); crisp.disconnect(); g.disconnect(); };
    src.start(t);
  },

  // 实录音效：随机取一段，播放速度轻微跑偏，避免连点时听着是同一段
  playPack(key, streak) {
    if (!this.on) return;
    this.init();
    if (!this.ctx) return;
    const n = this.slot('pack:' + key);
    if (n < 0) return;

    const bufs = this.packs[key];
    if (!bufs) return;      // 还没解码完：宁可不响，也别拿别的音色顶替

    const t = this.ctx.currentTime + this.offAt(n);
    const vol = this.offGain(n);

    const play = (at, gain, rate) => {
      const s = this.ctx.createBufferSource();
      s.buffer = bufs[U.randInt(0, bufs.length - 1)];
      s.playbackRate.value = rate;
      const g = this.ctx.createGain();
      g.gain.value = gain;
      s.connect(g).connect(this.master);
      s.start(at);
    };

    play(t, (key === 'leaf' ? 0.95 : 0.66) * vol, U.rand(0.95, 1.06));
    // 连击高了再叠一层错开的，像一次捏碎好几片
    if (streak >= 6) play(t + U.rand(0.03, 0.08), 0.38 * vol, U.rand(0.9, 0.97));
  },

  // 起泡胶：捏一下 = 一段实录「捏爆一把泡」。连击越高叠得越厚
  popSlime(streak) {
    if (!this.on) return;
    this.init();
    if (!this.ctx) return;
    const n = this.slot('slime');
    if (n < 0) return;

    if (!this.slimeBufs) return this.popSlimeSynth(streak, n);

    const bufs = this.slimeBufs;
    const t = this.ctx.currentTime + this.offAt(n);
    const vol = this.offGain(n);
    const play = (at, gain, rate) => {
      const s = this.ctx.createBufferSource();
      s.buffer = bufs[U.randInt(0, bufs.length - 1)];
      s.playbackRate.value = rate;
      const g = this.ctx.createGain();
      g.gain.value = gain;
      s.connect(g).connect(this.master);
      s.start(at);
    };

    // 主段：音量给足，这是解压感的主要来源
    play(t, 0.72 * vol, U.rand(0.94, 1.06));

    // 连击够高时再叠一段错开的，听着像一大把泡同时被压碎
    if (streak >= 6) play(t + U.rand(0.03, 0.07), 0.42 * vol, U.rand(0.9, 0.98));
  },

  // 样本没加载成功时的退路：依旧是合成的一串脆啵
  popSlimeSynth(streak, slotNo) {
    const t = this.ctx.currentTime + this.offAt(slotNo || 0);
    const vol = this.offGain(slotNo || 0);
    const sr = this.ctx.sampleRate;

    // ① 胶体被捏住那一下：很短的一层「唧」，只当垫底，不能厚
    const al = Math.floor(sr * 0.07);
    const ab = this.ctx.createBuffer(1, al, sr);
    const ad = ab.getChannelData(0);
    for (let i = 0; i < al; i++) {
      const p = i / al;
      ad[i] = (Math.random() * 2 - 1) * Math.pow(1 - p, 2.2) * Math.min(1, p * 30);
    }
    const as = this.ctx.createBufferSource();
    as.buffer = ab;
    const af = this.ctx.createBiquadFilter();
    af.type = 'bandpass';
    af.Q.value = 1.6;
    af.frequency.setValueAtTime(700, t);
    af.frequency.exponentialRampToValueAtTime(1500, t + 0.06);
    const ag = this.ctx.createGain();
    ag.gain.value = 0.1 * vol;
    as.connect(af).connect(ag).connect(this.master);
    as.start(t);

    // ② 主体：一串清脆的泡，错开破。一次捏下去就是一把，连击越多泡越多
    // 间隔不能太密——低于 20ms 人耳就分不出单颗，只会糊成一片噪声
    const cnt = 5 + Math.min(3, Math.floor(streak / 4)) + U.randInt(0, 1);
    let at = t + 0.006;
    for (let i = 0; i < cnt; i++) {
      const f0 = 700 * Math.pow(2, U.randInt(0, 8) / 12) * U.rand(0.97, 1.04);
      this.onePop(at, f0, (0.95 - i * 0.035) * vol);
      at += U.rand(0.020, 0.042);
    }

    // ③ 手掌压下去的力：极轻极短，多了就变「肚子咕噜」
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(68, t + 0.045);
    g.gain.setValueAtTime(0.06 * vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.06);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + 0.07);
  },

  // 单个泡被捏破：薄膜破裂的高频瞬态 + 有音高的下滑共鸣
  onePop(at, f0, gain) {
    const ctx = this.ctx;
    const sr = ctx.sampleRate;

    // 膜破的那一下：3ms 噪声过高通，是「啪」的脆度来源
    const tl = Math.max(6, Math.floor(sr * 0.0035));
    const tb = ctx.createBuffer(1, tl, sr);
    const td = tb.getChannelData(0);
    for (let i = 0; i < tl; i++) td[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / tl, 1.1);
    const ts = ctx.createBufferSource();
    ts.buffer = tb;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = U.rand(1700, 2800);
    const hg = ctx.createGain();
    hg.gain.value = 0.55 * gain;
    ts.connect(hp).connect(hg).connect(this.master);
    ts.start(at);

    // 泡腔共鸣：这个「啵」的音高，音高不同才像一颗颗独立的泡
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f0, at);
    o.frequency.exponentialRampToValueAtTime(f0 * 0.6, at + 0.038);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, at);
    og.gain.exponentialRampToValueAtTime(0.3 * gain, at + 0.0025);
    og.gain.exponentialRampToValueAtTime(0.0006, at + 0.062);
    o.connect(og).connect(this.master);
    o.start(at); o.stop(at + 0.07);

    // 一点二次谐波：塑料膜的「脆」，没有它就只剩闷响
    const o2 = ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.setValueAtTime(f0 * 1.98, at);
    o2.frequency.exponentialRampToValueAtTime(f0 * 1.15, at + 0.03);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, at);
    g2.gain.exponentialRampToValueAtTime(0.085 * gain, at + 0.002);
    g2.gain.exponentialRampToValueAtTime(0.0006, at + 0.034);
    o2.connect(g2).connect(this.master);
    o2.start(at); o2.stop(at + 0.04);
  },


  // 脆皮捏捏：蜡壳「咔嚓」崩开 + 碎片沙沙散落
  popCrispy(streak) {
    if (!this.on) return;
    this.init();
    if (!this.ctx) return;
    const n = this.slot('crispy');
    if (n < 0) return;
    const t = this.ctx.currentTime + this.offAt(n);
    const vol = this.offGain(n);

    const sr = this.ctx.sampleRate;

    // ① 咔嚓：宽频噪声 + 高通，50ms 内炸开
    const cl = Math.floor(sr * 0.05);
    const cb = this.ctx.createBuffer(1, cl, sr);
    const cd = cb.getChannelData(0);
    for (let i = 0; i < cl; i++) {
      cd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / cl, 3.4);
    }
    const cs = this.ctx.createBufferSource();
    cs.buffer = cb;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2200;
    const cg = this.ctx.createGain();
    cg.gain.setValueAtTime(0.46 * vol, t);
    cs.connect(hp).connect(cg).connect(this.master);
    cs.start(t);

    // ② 硬壳的「咔」：低频短撞击，给一点实体感
    const o = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(U.rand(180, 240), t);
    o.frequency.exponentialRampToValueAtTime(70, t + 0.045);
    og.gain.setValueAtTime(0.13 * vol, t);
    og.gain.exponentialRampToValueAtTime(0.0008, t + 0.06);
    o.connect(og).connect(this.master);
    o.start(t); o.stop(t + 0.07);

    // ③ 沙沙：碎屑落地，多峰包络 + 高通，像踩碎薄冰
    const sl = Math.floor(sr * 0.22);
    const sb = this.ctx.createBuffer(1, sl, sr);
    const sd = sb.getChannelData(0);
    const peaks = 4 + Math.min(streak, 5);
    for (let p = 0; p < peaks; p++) {
      const at = Math.floor(sr * U.rand(0.012, 0.17));
      const dl = Math.floor(sr * U.rand(0.008, 0.032));
      const amp = U.rand(0.16, 0.42) * (1 - at / sl);
      for (let k = 0; k < dl && at + k < sl; k++) {
        sd[at + k] += (Math.random() * 2 - 1) * amp * (1 - k / dl);
      }
    }
    const ss = this.ctx.createBufferSource();
    ss.buffer = sb;
    const shp = this.ctx.createBiquadFilter();
    shp.type = 'highpass';
    shp.frequency.value = 3000;
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.46 * vol, t);
    ss.connect(shp).connect(sg).connect(this.master);
    ss.start(t + 0.02);
  },

  // 倒数滴答
  tick(high) {
    if (!this.on) return;
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = high ? 880 : 560;
    g.gain.setValueAtTime(0.1, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.16);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + 0.18);
  },

  // 结束
  over() {
    if (!this.on) return;
    this.init();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [523, 392, 262].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      const s = t + i * 0.13;
      g.gain.setValueAtTime(0.0001, s);
      g.gain.exponentialRampToValueAtTime(0.12, s + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0006, s + 0.42);
      o.connect(g).connect(this.master);
      o.start(s); o.stop(s + 0.45);
    });
  }
};

// 页面一加载就把上下文建好并预载样本：等用户点模式卡时，起泡胶已经是真实录音了
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => Sfx.init());
} else {
  Sfx.init();
}
