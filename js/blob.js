// 果冻球：伪 3D 球体 + 小凸起 + 表情
const TAU = Math.PI * 2;

// 马卡龙色板：草莓粉、薄荷绿、天空蓝、蜜桃橙、奶油黄与香芋紫。
const PALETTE = ['#ff99bf','#8bdcd3','#8fc9f4','#ffbd96','#ffe08b','#c2a6ef','#b5e49c','#a2def0'];
const PALETTE_SLIME = ['#ffb4d3','#a0ead4','#ffe3a0','#ffc0a5','#a8d9fa','#d0b2f5','#c7edab','#f7b0dd'];

// 脆皮捏捏：白蜡裹住的水果蔬菜
// 轮廓是从写实水果剪影（Twemoji 矢量图）里提取的真实外形，不是拿椭圆凑的：
// 渲染成剪影 → 只留果实主体（滤掉叶/蒂/籽/纹路）→ 逐行扫出边界 → 补圆顶 → 归一化到 [-1,1]
// 存成 "x,y,x,y,..." 的紧凑串，渲染时用 Catmull-Rom 转三次贝塞尔，出来是圆润曲线
const SHAPE_PTS = {
  apple: '-0.3175,-0.9364,-0.2036,-0.9762,-0.0897,-0.998,0.0241,-1,0.138,-0.9824,0.2518,-0.9466,0.3657,-0.8959,0.4795,-0.8344,0.5896,-0.7727,0.6877,-0.7139,0.7676,-0.6431,0.8266,-0.5544,0.8645,-0.4541,0.8839,-0.3463,0.8891,-0.2347,0.8835,-0.1225,0.8696,-0.012,0.849,0.0962,0.8225,0.2021,0.7901,0.3055,0.7511,0.4061,0.705,0.5039,0.651,0.5982,0.5873,0.6878,0.5117,0.7687,0.4207,0.8394,0.3153,0.9026,0.2043,0.9553,0.0934,0.9897,-0.0175,1,-0.1285,0.9843,-0.2394,0.9447,-0.3503,0.8866,-0.4544,0.8178,-0.5415,0.7417,-0.6123,0.6571,-0.6722,0.5656,-0.723,0.4698,-0.7663,0.3709,-0.8029,0.2693,-0.8331,0.165,-0.8571,0.0581,-0.875,-0.0513,-0.8863,-0.1627,-0.8891,-0.2752,-0.8797,-0.386,-0.854,-0.4915,-0.8083,-0.5882,-0.7415,-0.6723,-0.6524,-0.7459,-0.5452,-0.816,-0.4313,-0.8816',
  pear: '-0.536,-1,-0.429,-0.9965,-0.3219,-0.9579,-0.2158,-0.8985,-0.1126,-0.8332,-0.0122,-0.766,0.0898,-0.7023,0.198,-0.6501,0.3124,-0.6102,0.4297,-0.5763,0.5456,-0.5391,0.6557,-0.491,0.7551,-0.4272,0.838,-0.347,0.8995,-0.2524,0.937,-0.147,0.9506,-0.0349,0.9425,0.0786,0.916,0.189,0.8747,0.2944,0.8211,0.3949,0.7572,0.4911,0.6842,0.5832,0.6026,0.6702,0.5126,0.7498,0.4143,0.8191,0.3073,0.8817,0.1933,0.9413,0.0768,0.9858,-0.0397,1,-0.1562,0.9793,-0.2727,0.9283,-0.3848,0.8613,-0.4844,0.7888,-0.5674,0.7073,-0.632,0.6135,-0.6781,0.5103,-0.709,0.4004,-0.7304,0.2866,-0.7481,0.1713,-0.7676,0.0566,-0.7931,-0.0555,-0.8255,-0.1647,-0.8623,-0.2722,-0.8992,-0.3796,-0.9313,-0.4885,-0.9506,-0.5982,-0.9447,-0.7023,-0.9039,-0.7902,-0.8338,-0.8584,-0.7449,-0.9163,-0.6431,-0.9683',
  lemon: '-0.071,-0.9868,0.0421,-0.9492,0.1551,-0.8928,0.266,-0.8302,0.3708,-0.7697,0.4676,-0.7047,0.5557,-0.6298,0.6339,-0.5465,0.7008,-0.4563,0.756,-0.3605,0.8003,-0.2599,0.8345,-0.1551,0.8587,-0.0463,0.8728,0.0663,0.8765,0.181,0.8698,0.2954,0.8528,0.4069,0.8288,0.5151,0.8032,0.6206,0.7726,0.7182,0.7151,0.8012,0.6192,0.8716,0.5068,0.9311,0.3944,0.9755,0.2821,0.9994,0.1697,1,0.0573,0.9773,-0.0551,0.9341,-0.1675,0.8756,-0.278,0.8131,-0.3832,0.7536,-0.4812,0.6901,-0.572,0.6171,-0.655,0.5364,-0.7287,0.4493,-0.7915,0.3567,-0.8414,0.2592,-0.8728,0.1584,-0.8765,0.0574,-0.8507,-0.0419,-0.8077,-0.1404,-0.7647,-0.2412,-0.7319,-0.3465,-0.7122,-0.4563,-0.7047,-0.5677,-0.7011,-0.6728,-0.6813,-0.7594,-0.622,-0.8284,-0.5232,-0.8924,-0.4102,-0.9489,-0.2971,-0.9867,-0.1841,-1',
  tomato: '0.3738,-0.8627,0.4892,-0.8009,0.5976,-0.744,0.6964,-0.6814,0.7837,-0.6055,0.8571,-0.5186,0.9149,-0.4231,0.9572,-0.3206,0.9852,-0.2126,0.9994,-0.1005,1,0.0132,0.987,0.1256,0.9606,0.2343,0.9206,0.3378,0.8673,0.4358,0.8012,0.5278,0.7232,0.6129,0.6347,0.6893,0.5372,0.7555,0.4324,0.8104,0.3213,0.8632,0.2056,0.9215,0.0883,0.9689,-0.029,0.9859,-0.1462,0.9676,-0.2635,0.9189,-0.3787,0.8587,-0.4882,0.8026,-0.59,0.7432,-0.683,0.6722,-0.7657,0.591,-0.8364,0.5017,-0.8945,0.4059,-0.9399,0.3046,-0.9727,0.1981,-0.9926,0.0867,-1,-0.028,-0.9954,-0.1433,-0.9788,-0.2559,-0.9488,-0.3636,-0.9037,-0.4649,-0.8421,-0.5582,-0.764,-0.6409,-0.6713,-0.7101,-0.5661,-0.7734,-0.4515,-0.8415,-0.3336,-0.9064,-0.2157,-0.9554,-0.0978,-0.9828,0.0201,-0.9859,0.138,-0.9645,0.2559,-0.9215',
  peach: '0.3705,-0.9073,0.4845,-0.8644,0.5956,-0.8065,0.698,-0.7437,0.7871,-0.6714,0.8611,-0.586,0.919,-0.491,0.9612,-0.3886,0.9881,-0.2802,1,-0.1676,0.9971,-0.054,0.9791,0.057,0.9462,0.1632,0.8996,0.264,0.8407,0.3597,0.7708,0.4505,0.6916,0.5361,0.6048,0.6161,0.5123,0.6901,0.4152,0.7578,0.3118,0.8221,0.2015,0.8815,0.0883,0.9197,-0.025,0.9206,-0.1382,0.8844,-0.2511,0.831,-0.3623,0.7809,-0.4698,0.73,-0.5718,0.6699,-0.6665,0.5999,-0.7519,0.5205,-0.8259,0.4328,-0.8869,0.3383,-0.9343,0.2378,-0.9685,0.1319,-0.9903,0.0213,-1,-0.0927,-0.9976,-0.2075,-0.9825,-0.3202,-0.9537,-0.4282,-0.9094,-0.5293,-0.8472,-0.618,-0.765,-0.6851,-0.6643,-0.7244,-0.5513,-0.7407,-0.4327,-0.7453,-0.3137,-0.7489,-0.1976,-0.76,-0.0845,-0.7932,0.0286,-0.8492,0.1426,-0.8997,0.2566,-0.9206',
  eggplant: '-0.5172,-0.9213,-0.4278,-0.8658,-0.3486,-0.7872,-0.2733,-0.7005,-0.1951,-0.6148,-0.111,-0.5339,-0.0204,-0.4594,0.076,-0.3922,0.1777,-0.3331,0.2843,-0.2828,0.3947,-0.2403,0.5062,-0.2003,0.6145,-0.1546,0.7151,-0.0964,0.8039,-0.024,0.8776,0.0611,0.9344,0.156,0.9741,0.2585,0.9966,0.3665,1,0.4765,0.9806,0.5834,0.9351,0.6807,0.8635,0.7624,0.7693,0.8299,0.6604,0.8881,0.5468,0.9297,0.4332,0.9417,0.3196,0.9196,0.2061,0.868,0.0954,0.8031,-0.008,0.7385,-0.1045,0.6715,-0.1968,0.5982,-0.2857,0.5203,-0.3713,0.4389,-0.4528,0.3543,-0.5292,0.267,-0.6008,0.1774,-0.6679,0.0859,-0.731,-0.0072,-0.7902,-0.102,-0.8453,-0.1984,-0.8956,-0.2969,-0.9404,-0.3975,-0.9773,-0.5007,-1,-0.6057,-0.9976,-0.7066,-0.9609,-0.7918,-0.8924,-0.8537,-0.8061,-0.8974,-0.7131,-0.9292,-0.6152,-0.9417',
  strawberry: '0.2062,-1,0.3063,-0.9811,0.4063,-0.944,0.5064,-0.8933,0.6055,-0.8335,0.699,-0.7645,0.7798,-0.6833,0.8423,-0.5903,0.8824,-0.4881,0.897,-0.3802,0.8868,-0.2711,0.8572,-0.1644,0.8157,-0.0608,0.77,0.0413,0.7267,0.1444,0.6918,0.2509,0.6673,0.3618,0.6486,0.4751,0.625,0.5862,0.5858,0.6903,0.5253,0.7828,0.4437,0.8608,0.3459,0.9267,0.2389,0.979,0.1293,1,0.0197,0.9772,-0.0861,0.9214,-0.1814,0.8497,-0.265,0.7683,-0.339,0.6794,-0.4061,0.5864,-0.4708,0.4923,-0.5374,0.3989,-0.607,0.3067,-0.6781,0.2151,-0.7468,0.1226,-0.8083,0.027,-0.8567,-0.0737,-0.8871,-0.1808,-0.897,-0.2922,-0.8864,-0.4038,-0.8553,-0.5104,-0.8029,-0.6072,-0.7286,-0.689,-0.6348,-0.75,-0.5268,-0.7879,-0.4115,-0.8075,-0.2986,-0.8321,-0.1941,-0.8803,-0.0941,-0.9347,0.006,-0.9755,0.1061,-0.9981',
  cucumber: '0.8172,-1,0.9006,-0.9635,0.9446,-0.8809,0.9486,-0.7768,0.9315,-0.6725,0.9069,-0.5718,0.8733,-0.4721,0.8292,-0.3735,0.7768,-0.2766,0.717,-0.1817,0.6527,-0.0897,0.588,-0.0011,0.5244,0.0833,0.4625,0.165,0.3993,0.2492,0.3279,0.3362,0.249,0.4195,0.1698,0.4963,0.0919,0.5705,0.0104,0.6465,-0.0796,0.7241,-0.1817,0.798,-0.2948,0.862,-0.4123,0.9205,-0.5287,0.9745,-0.6441,1,-0.7595,0.9793,-0.8581,0.9248,-0.9174,0.855,-0.9446,0.7754,-0.9486,0.6881,-0.9255,0.5975,-0.8813,0.5052,-0.8233,0.4134,-0.749,0.3252,-0.6566,0.2424,-0.5532,0.1633,-0.4465,0.0877,-0.3419,0.0162,-0.2453,-0.0543,-0.1596,-0.1287,-0.0812,-0.2073,-0.0056,-0.2898,0.0701,-0.3774,0.1469,-0.4675,0.2221,-0.554,0.2904,-0.6368,0.3551,-0.7205,0.4297,-0.803,0.5189,-0.8771,0.6155,-0.9397,0.7161,-0.9863',
};

// 轮廓串只解析一次
const SHAPE_CACHE = {};
function shapeCache(id) {
  if (!SHAPE_CACHE[id]) {
    const a = SHAPE_PTS[id].split(',');
    const p = [];
    for (let i = 0; i < a.length; i += 2) p.push([+a[i], +a[i + 1]]);
    SHAPE_CACHE[id] = p;
  }
  return SHAPE_CACHE[id];
}

// 装饰与配色：stem 蒂 / leaf 叶 / calyx 萼片 / seeds 草莓籽 / crease 桃沟
const CRISPY_SHAPES = [
  { id: 'apple', color: '#f38fa5', flesh: '#fff0c8', stem: 1, leaf: 1 },
  { id: 'pear', color: '#c3df88', flesh: '#fbf7dc', stem: 1, leaf: 1 },
  { id: 'lemon', color: '#ffe083', flesh: '#fff6bd', leaf: 1 },
  { id: 'tomato', color: '#ffaf8a', flesh: '#ffd79c', calyx: 1 },
  { id: 'peach', color: '#ffb7bf', flesh: '#ffe4bf', crease: 1, leaf: 1 },
  { id: 'eggplant', color: '#b29be5', flesh: '#f0e2c4', calyx: 1, stem: 1 },
  { id: 'strawberry', color: '#f48ead', flesh: '#ffdcd0', seeds: 1, calyx: 1, calyxSize: 0.68 },
  { id: 'cucumber', color: '#8bd3a1', flesh: '#e8f5c8', stem: 1 }
];


// env 控制点插值（平滑），u 超出范围就取端点
function envAt(env, u) {
  if (u <= env[0][0]) return env[0][1];
  const n = env.length;
  if (u >= env[n - 1][0]) return env[n - 1][1];
  for (let i = 1; i < n; i++) {
    if (u <= env[i][0]) {
      const t = (u - env[i - 1][0]) / (env[i][0] - env[i - 1][0] || 1);
      const s = t * t * (3 - 2 * t);
      return env[i - 1][1] + (env[i][1] - env[i - 1][1]) * s;
    }
  }
  return env[n - 1][1];
}

const FACES = ['closed', 'slit', 'patch', 'sleepy', 'wink'];

class Blob {
  constructor(x, y, r, color, style, customOptions = null) {
    this.x = x;
    this.y = y;
    this.r = r;

    // 自定义模式：材质、文字、图片都来自 Blob.CUSTOM
    const C = style === 'custom' ? (customOptions || Blob.CUSTOM || null) : null;
    this.isCustom = !!C;
    this.photoShape = C && C.shape || 'circle';
    this.photoCutout = !!(C && C.cutout);
    this.photoMask = C && C.mask || null;
    this.label = '';
    this.photo = null;
    if (C) {
      this.label = C.kind === 'text' ? (C.text || '') : '';
      this.photo = C.kind === 'image' ? (C.img || null) : null;
      this.style = this.photo ? 'photo' : (C.material || 'balloon');
    } else {
      this.style = style || 'balloon';
    }
    this.shape = this.style === 'crispy' ? U.pick(CRISPY_SHAPES) : null;

    this.color = color || (
      this.shape ? this.shape.color :
      this.style === 'slime' ? U.pick(PALETTE_SLIME) :
      this.style === 'photo' ? ((C && C.avg) || '#ff8ad4') : U.pick(PALETTE)
    );
    // 脆皮的果肉色
    this.inner = this.shape ? this.shape.flesh : null;
    this.lobePhase = U.rand(0, TAU);
    this.topY = -r;

    this.cLight = U.shade(this.color, 0.35);
    this.cMid = this.color;
    this.cDark = U.shade(this.color, -0.055);
    this.cEdge = U.shade(this.color, -0.14);

    const sp = U.rand(14, 46) * (this.style === 'slime' ? 0.72 : 1);
    const ang = U.rand(0, TAU);
    this.vx = Math.cos(ang) * sp;
    this.vy = Math.sin(ang) * sp;

    this.rot = U.rand(-0.4, 0.4);
    this.rotV = U.rand(-0.22, 0.22) * (this.style === 'crispy' ? 0.5 : 1);
    this.phase = U.rand(0, TAU);
    this.wob = 0;
    this.scale = 0.01;      // 出场弹入
    this.targetScale = 1;
    this.dead = false;
    this.entering = false;  // 从屏幕外飘进来：屏外加速、进场后恢复慢漂

    // 瘪下去的状态
    this.state = 'alive';   // alive | crush
    this.crushT = 0;
    this.crushP = 0;        // 塌陷进度 0~1
    this.crushLife = this.style === 'crispy' ? 0.58 : 0.5;
    this.sx = 1;
    this.sy = 1;
    this.alpha = 1;

    // 不规则凸起：气球 1~2 个；起泡胶 5~7 个大凸起堆成云朵；脆皮走自己的轮廓；照片是正圆
    this.nubs = [];
    const n = this.style === 'slime' ? U.randInt(5, 7)
      : this.style === 'crispy' || this.style === 'photo' ? 0
      : U.randInt(1, 2);
    const base = U.rand(0, TAU);
    for (let i = 0; i < n; i++) {
      const a = base + i * U.rand(1.2, 2.4) + U.rand(-0.4, 0.4);
      const rr = this.style === 'slime' ? U.rand(0.22, 0.34) : U.rand(0.1, 0.18);
      const dist = 1 - rr * 0.62;   // 凸起要探到球体外面才看得见
      this.nubs.push({
        x: Math.cos(a) * dist,
        y: Math.sin(a) * dist,
        r: rr,
        a
      });
    }

    // 表面细节（烘焙时用）：气孔 / 蜡霜颗粒
    this.pores = [];
    if (this.style === 'slime') {
      for (let i = 0; i < U.randInt(26, 40); i++) {
        const a = U.rand(0, TAU), d = Math.sqrt(Math.random()) * 0.92;
        this.pores.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: U.rand(0.018, 0.055) });
      }
    } else if (this.style === 'crispy') {
      for (let i = 0; i < U.randInt(40, 60); i++) {
        const a = U.rand(0, TAU), d = Math.sqrt(Math.random()) * 0.9;
        this.pores.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: U.rand(0.008, 0.022) });
      }
    }

    // 表情用多大：脆皮按身体实际宽度算，不然细长的茄子会溢出去
    this.faceRatio = 1;
    this.pad = Blob.PAD;

    this.face = U.pick(FACES);
    this.blink = 0;              // 闭眼剩余时长
    this.blinkT = U.rand(1.2, 5); // 下次眨眼倒计时

    Blob.initTextures();
    this.bake();
  }

  update(dt, W, H) {
    // 瘪下去：先快速塌平，再压一压、淡掉
    if (this.state === 'crush') {
      this.crushT += dt;
      const p = Math.min(1, this.crushT / this.crushLife);
      this.crushP = p;
      const kind = this.crushKind || 'squash';
      if (this.customFx) {
        if (p >= 1) this.dead = true;
        return;
      }

      this.x += this.vx * dt * 0.02;
      this.y += this.vy * dt * 0.02;

      // 融化：先堆下来，再拉长往下淌，最后淡掉
      if (kind === 'melt') {
        const k = Math.min(1, this.crushT / 0.16);
        const ke = 1 - Math.pow(1 - k, 3);
        this.sy = 1 + ke * 0.22 + p * 0.24;
        this.sx = 1 - ke * 0.14 - p * 0.16;
        this.alpha = p < 0.6 ? 1 : 1 - ((p - 0.6) / 0.4) * 0.94;
        this.wob = Math.sin(this.crushT * 11) * 0.028 * (1 - p);
        if (this.crushT >= this.crushLife) this.dead = true;
        return;
      }

      // 揉皱：整团往里收，同时高频抖两下
      if (kind === 'crumple') {
        const k = Math.min(1, this.crushT / 0.34);
        const e = 1 - Math.pow(1 - k, 2);
        this.sx = this.sy = 1 - e * 0.44;
        this.wob = Math.sin(this.crushT * 74) * 0.1 * (1 - k);
        this.alpha = p < 0.55 ? 1 : 1 - (p - 0.55) / 0.45;
        if (this.crushT >= this.crushLife) this.dead = true;
        return;
      }

      const dip = this.style === 'crispy' ? 0.18 : 0.16;
      const k = Math.min(1, this.crushT / dip);
      const ke = 1 - Math.pow(1 - k, 3);        // 快速塌陷
      const cry = this.style === 'crispy';
      let sy = 1 - ke * (cry ? 0.6 : 0.64);
      let sx = 1 + ke * (cry ? 0.16 : 0.2);

      // 余震：压实了还会晃两下
      if (k < 1) {
        const jig = Math.sin(this.crushT * 38) * (1 - k) * 0.07;
        sy += jig;
        sx -= jig * 0.7;
      }
      // 收尾：一边往里缩一边快速消失，别留一片半透明的灰印子
      const tail = Math.max(0, (p - 0.58) / 0.42);
      sy *= 1 - tail * 0.72;
      sx *= 1 - tail * 0.5;

      this.sx = sx;
      this.sy = sy;
      // 前半程保持不透明，最后再一口气淡掉
      this.alpha = tail < 0.55 ? 1 : 1 - (tail - 0.55) / 0.45;
      this.wob = 0;

      if (this.crushT >= this.crushLife) this.dead = true;
      return;
    }

    // 出场弹入
    this.scale += (this.targetScale - this.scale) * Math.min(1, dt * 9);

    // 从屏幕外飘进来时先快后慢：不然一颗球要挪好几秒才真正进场，看着就像没补
    if (this.entering) {
      const m = Math.hypot(this.vx, this.vy) || 1;
      const out = this.x < 0 || this.x > W || this.y < 0 || this.y > H;
      if (out) {
        const want = 190;
        if (m < want) { this.vx = this.vx / m * want; this.vy = this.vy / m * want; }
      } else {
        const slow = U.rand(16, 42);
        this.vx = this.vx / m * slow;
        this.vy = this.vy / m * slow;
        this.entering = false;
      }
    }

    // 漂移
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // 撞墙软反弹（脆壳硬挺弹得开，起泡胶蓬松吸能）
    const pad = this.r * 0.9;
    const bounce = this.style === 'crispy' ? 0.94 : this.style === 'slime' ? 0.78 : 0.86;
    if (this.x < pad) { this.x = pad; this.vx = Math.abs(this.vx) * bounce; }
    if (this.x > W - pad) { this.x = W - pad; this.vx = -Math.abs(this.vx) * bounce; }
    // 球变大了，上下边距要跟着加，否则会顶到 HUD 和底部提示
    if (this.y < pad + 92) { this.y = pad + 92; this.vy = Math.abs(this.vy) * bounce; }
    if (this.y > H - pad - 46) { this.y = H - pad - 46; this.vy = -Math.abs(this.vy) * bounce; }

    this.rot += this.rotV * dt;
    this.phase += dt * U.rand(1.6, 2.4);

    // 呼吸般的形变：起泡胶晃得厉害，硬壳几乎不动
    const wobAmp = this.style === 'slime' ? 0.038 : this.style === 'crispy' ? 0.008 : 0.024;
    this.wob = Math.sin(this.phase) * wobAmp;

    // 眨眼
    this.blinkT -= dt;
    if (this.blinkT <= 0) {
      this.blink = 0.12;
      this.blinkT = U.rand(1.8, 6);
    }
    if (this.blink > 0) this.blink -= dt;
  }

  hit(px, py, pad = 0) {
    if (this.state !== 'alive') return false;
    const dx = px - this.x, dy = py - this.y;
    const R = this.r * this.scale;
    if (this.photo) {
      const x = dx / (R + pad), y = dy / (R + pad);
      if (!Blob.photoContains(x, y, this.photoShape)) return false;
      if (this.photoCutout && this.photoMask) {
        const {size, alpha} = this.photoMask;
        const mx = Math.floor((x + 1) * size / 2), my = Math.floor((y + 1) * size / 2);
        return mx >= 0 && my >= 0 && mx < size && my < size && alpha[my * size + mx] > 24;
      }
      return true;
    }
    // 异形水果按自己的宽高判定，细长的茄子不按外接圆算
    if (this.halfW) {
      const a = dx / (R * this.halfW * 1.04);
      const b = dy / (R * this.halfH * 1.04);
      return a * a + b * b < 1;
    }
    return dx * dx + dy * dy < (R * 0.94) ** 2;
  }

  // 一捏就瘪：kind 决定怎么瘪（squash 压扁 / crack 裂开塌 / melt 融化 / crumple 揉皱）
  crush(kind) {
    if (this.state !== 'alive') return false;
    this.state = 'crush';
    this.crushT = 0;
    this.crushKind = kind || 'squash';
    if (this.isCustom && Blob.EFFECTS.some(effect => effect.key === kind)) this.initCustomCrush(kind);
    if (!this.customFx && this.crushKind === 'melt') this.crushLife = 0.92;
    else if (!this.customFx && this.crushKind === 'crumple') this.crushLife = 0.56;
    this.vx *= 0.05;
    this.vy *= 0.05;
    return true;
  }

  // ---------- 脆皮：把提取到的真实轮廓转成平滑路径 ----------
  // 52 个真实轮廓点用 Catmull-Rom 转三次贝塞尔，一圈闭合，出来是圆润曲线而不是折线
  crispyPath(r) {
    const sh = this.shape;
    const src = shapeCache(sh.id);
    const n = src.length;

    // 面积归一化：细长的黄瓜和圆胖的番茄视觉份量才接近
    if (!sh._a) {
      let a = 0, mr = 1e-6;
      for (let i = 0; i < n; i++) {
        const p = src[i], q = src[(i + 1) % n];
        a += p[0] * q[1] - q[0] * p[1];
        mr = Math.max(mr, Math.hypot(p[0], p[1]));
      }
      sh._a = Math.abs(a) / 2;
      sh._mr = mr;
    }
    const k = Math.min(r * Math.sqrt(Math.PI / Math.max(sh._a, 1e-6)), (r * 1.34) / sh._mr);

    const at = i => src[((i % n) + n) % n];
    const path = new Path2D();
    path.moveTo(at(0)[0] * k, at(0)[1] * k);
    for (let i = 0; i < n; i++) {
      const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
      path.bezierCurveTo(
        (p1[0] + (p2[0] - p0[0]) / 6) * k, (p1[1] + (p2[1] - p0[1]) / 6) * k,
        (p2[0] - (p3[0] - p1[0]) / 6) * k, (p2[1] - (p3[1] - p1[1]) / 6) * k,
        p2[0] * k, p2[1] * k
      );
    }
    path.closePath();

    // 记下包围盒：画蒂、叶、籽、表情都要用
    let minY = 1e9, maxY = -1e9, halfW = 0;
    for (const p of src) {
      const x = p[0] * k, y = p[1] * k;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (Math.abs(x) > halfW) halfW = Math.abs(x);
    }
    this.topY = minY;
    this.botY = maxY;
    this.dipY = 0;
    this.kR = k / r;
    this.halfW = halfW / r;
    this.halfH = (maxY - minY) / 2 / r;

    // 顶部中心：斜放的黄瓜、歪颈的梨，蒂都得从身体正上方长，不能用 x=0
    let topSum = 0, topN = 0;
    const topBand = minY + (maxY - minY) * 0.07;
    for (const p of src) {
      const y = p[1] * k;
      if (y < topBand) { topSum += p[0] * k; topN++; }
    }
    this.topX = topN ? topSum / topN : 0;

    // 某个高度处的半宽，籽要贴着轮廓排
    const ys = src.map(p => p[1] * k), xs = src.map(p => Math.abs(p[0] * k));
    this.rowWAt = y => {
      let best = 0, bd = 1e9;
      for (let i = 0; i < n; i++) {
        const d = Math.abs(ys[i] - y);
        if (d < bd) { bd = d; best = xs[i]; }
      }
      return best;
    };
    return path;
  }

  bakeCrispy() {
    const dpr = Blob.DPR || 1;
    this.pad = 1.42;                 // 异形水果比球占地方，贴图留多点余量
    const size = Math.max(8, Math.ceil(this.r * this.pad * 2 * dpr));
    const r = this.r * dpr;
    this.sprite = this.crispyTex(size, r, false);      // 白蜡壳
    this.spriteFlesh = this.crispyTex(size, r, true);  // 蜡下面的果肉
    this.faceRatio = Math.min(this.halfW, this.halfH) * 0.92;
  }

  // flesh=false 画蜡壳，true 画被蜡盖住的果肉
  crispyTex(size, r, flesh) {
    const dpr = Blob.DPR || 1;
    const sh = this.shape;
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const c = cv.getContext('2d');
    // 坐标系和 bake() 保持一致：平移后 1 单位 = 1 像素，r 已经是像素值
    // （之前这里用 setTransform 又缩了 dpr，形状被放大近一倍，超出贴图被裁成方块）
    c.translate(size / 2, size / 2);

    const path = this.crispyPath(r);

    // 底色：水果是漫反射，明暗落差要小，压太狠又会变成一颗球
    const base = flesh ? sh.flesh : this.color;
    const g = c.createRadialGradient(-r * 0.26, -r * 0.34, r * 0.02, -r * 0.02, r * 0.06, r * 1.36);
    g.addColorStop(0, U.shade(base, flesh ? 0.3 : 0.2));
    g.addColorStop(0.4, base);
    g.addColorStop(0.8, U.shade(base, -0.06));
    g.addColorStop(1, U.shade(base, -0.16));
    c.fillStyle = g;
    c.fill(path);

    c.save();
    c.clip(path);

    if (flesh) {
      // 果肉：潮湿的反光 + 几道纤维
      const jg = c.createRadialGradient(-r * 0.14, -r * 0.2, r * 0.03, 0, r * 0.1, r * 1.05);
      jg.addColorStop(0, 'rgba(255,255,255,.42)');
      jg.addColorStop(0.5, 'rgba(255,255,255,.12)');
      jg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = jg;
      c.fillRect(-r * 1.5, -r * 1.5, r * 3, r * 3);
      c.strokeStyle = 'rgba(255,255,255,.16)';
      c.lineWidth = Math.max(0.6, r * 0.01);
      for (let i = 0; i < 8; i++) {
        const a = U.rand(0, TAU), d = U.rand(0.25, 0.85);
        c.beginPath();
        c.arc(0, 0, r * d, a, a + U.rand(0.3, 0.9));
        c.stroke();
      }
    } else {
      // 白蜡：薄暖白罩层，果色要透得出来
      const wg = c.createLinearGradient(-r * 0.5, -r * 0.7, r * 0.45, r * 0.6);
      wg.addColorStop(0, 'rgba(255,253,246,.28)');
      wg.addColorStop(0.45, 'rgba(255,250,240,.14)');
      wg.addColorStop(1, 'rgba(255,246,232,.05)');
      c.fillStyle = wg;
      c.fillRect(-r * 1.5, -r * 1.5, r * 3, r * 3);

      // 刷蜡留下的细痕：有这层才是「蜡」，否则像一层陶瓷釉
      c.lineCap = 'round';
      for (let i = 0; i < 16; i++) {
        const y = U.rand(-0.92, 0.92) * r;
        const x = U.rand(-0.75, 0.45) * r;
        const w = U.rand(0.1, 0.3) * r;
        c.strokeStyle = `rgba(255,255,255,${U.rand(0.025, 0.075).toFixed(3)})`;
        c.lineWidth = U.rand(0.6, 1.4);
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + w * 0.5, y + U.rand(-2, 2), x + w, y + U.rand(-1.2, 1.2));
        c.stroke();
      }

      // 蜡面霜粒：很淡的一层颗粒感，不能抢过果色
      for (const p of this.pores) {
        c.beginPath();
        c.arc(p.x * r, p.y * r, p.r * r, 0, TAU);
        c.fillStyle = `rgba(255,255,255,${U.rand(0.025, 0.085).toFixed(3)})`;
        c.fill();
      }

      // 柔和反光：一片斜长椭圆，不要锐利白斑
      c.save();
      c.translate(-r * 0.3, -r * 0.36);
      c.rotate(-0.42);
      const hg = c.createRadialGradient(0, 0, 0, 0, 0, r * 0.52);
      hg.addColorStop(0, 'rgba(255,255,255,.3)');
      hg.addColorStop(0.45, 'rgba(255,255,255,.1)');
      hg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = hg;
      c.beginPath();
      c.ellipse(0, 0, r * 0.52, r * 0.24, 0, 0, TAU);
      c.fill();
      c.restore();

      // 底部接触暗部：只压最下面一点，别整颗球化
      const dk = c.createLinearGradient(0, r * 0.22, 0, r * 1.15);
      dk.addColorStop(0, 'rgba(56,24,14,0)');
      dk.addColorStop(1, 'rgba(56,24,14,.1)');
      c.fillStyle = dk;
      c.fillRect(-r * 1.5, -r * 1.5, r * 3, r * 3);

      // 边缘积蜡：沿轮廓描一圈粗线，外侧被裁掉，只留内侧薄薄一层
      c.strokeStyle = 'rgba(255,250,240,.2)';
      c.lineWidth = r * 0.05;
      c.stroke(path);
    }

    // 桃的那道沟
    if (sh.crease) {
      c.save();
      c.strokeStyle = 'rgba(126,48,36,.13)';
      c.lineWidth = Math.max(1.2, r * 0.022);
      c.beginPath();
      c.moveTo(0, -r * 0.78);
      c.bezierCurveTo(r * 0.09, -r * 0.32, r * 0.1, r * 0.12, r * 0.02, r * 0.62);
      c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.08)';
      c.lineWidth = Math.max(0.7, r * 0.011);
      c.translate(r * 0.02, 0);
      c.stroke();
      c.restore();
    }

    // 草莓籽：按行错开排，每行半宽从真实轮廓量，所以籽一定在果面内
    if (sh.seeds) {
      const rows = 6;
      const y0 = this.topY, y1 = this.botY;
      for (let row = 0; row < rows; row++) {
        const yy = y0 + (y1 - y0) * (0.18 + row * 0.14);
        const hw = this.rowWAt(yy) * 0.62;
        const cols = Math.max(1, Math.round(hw / (r * 0.15)));
        for (let j = 0; j < cols; j++) {
          const t = cols === 1 ? 0.5 : j / (cols - 1);
          const x = (t - 0.5) * 2 * hw + (row % 2 ? r * 0.022 : 0);
          c.save();
          c.translate(x, yy);
          c.rotate(row % 2 ? 0.22 : -0.18);
          c.fillStyle = 'rgba(255,246,198,.92)';
          c.beginPath();
          c.ellipse(0, 0, r * 0.026, r * 0.042, 0, 0, TAU);
          c.fill();
          c.fillStyle = 'rgba(148,38,38,.34)';
          c.beginPath();
          c.ellipse(0, r * 0.004, r * 0.013, r * 0.023, 0, 0, TAU);
          c.fill();
          c.restore();
        }
      }
    }
    c.restore();

    this.sculpt(cv, r);

    // 自定义文字：只印在蜡壳上，不印在果肉上（否则裂开时会有两层字）
    if (!flesh && this.label) this.drawLabel(c, r * 0.9);

    // 蒂 / 叶 / 萼片：从顶部长出来，画在裁剪之外
    // 用 topX 而不是 0，歪脖子的梨、斜放的黄瓜才对得上
    const ty = this.topY;
    const tx = this.topX || 0;

    if (sh.stem) {
      const sw = r * (sh.stemThick ? 0.075 : 0.05);
      const sy = ty + Math.max(0, this.dipY) * 0.92 + r * 0.03;
      const len = r * (sh.stemLen || 0.16);
      c.lineCap = 'round';
      c.strokeStyle = '#4a3016';
      c.lineWidth = sw;
      c.beginPath();
      c.moveTo(tx, sy);
      c.quadraticCurveTo(tx - r * 0.02, sy - len * 0.55, tx - r * 0.05, sy - len);
      c.stroke();
      // 受光侧提亮一点，别是一根纯黑棍子
      c.strokeStyle = 'rgba(158,116,62,.95)';
      c.lineWidth = sw * 0.5;
      c.beginPath();
      c.moveTo(tx - sw * 0.2, sy - r * 0.01);
      c.quadraticCurveTo(tx - r * 0.02 - sw * 0.2, sy - len * 0.55, tx - r * 0.05 - sw * 0.2, sy - len * 0.94);
      c.stroke();
    }

    // 一片真叶子：两条弧交在尖上 + 一条主脉
    if (sh.leaf) {
      c.save();
      c.translate(tx + r * 0.055, ty - r * 0.03);
      c.rotate(-0.5);
      const L = r * 0.3, W = r * 0.115;
      c.beginPath();
      c.moveTo(0, 0);
      c.bezierCurveTo(L * 0.28, -W, L * 0.76, -W * 0.8, L, 0);
      c.bezierCurveTo(L * 0.72, W * 0.72, L * 0.3, W * 0.95, 0, 0);
      c.closePath();
      const lg = c.createLinearGradient(0, -W, L, W);
      lg.addColorStop(0, '#86c94f');
      lg.addColorStop(0.55, '#57a038');
      lg.addColorStop(1, '#347a2b');
      c.fillStyle = lg;
      c.fill();
      c.strokeStyle = 'rgba(255,255,255,.34)';
      c.lineWidth = Math.max(0.5, r * 0.009);
      c.beginPath();
      c.moveTo(L * 0.08, 0);
      c.quadraticCurveTo(L * 0.5, -W * 0.14, L * 0.92, 0);
      c.stroke();
      c.restore();
    }

    // 萼片：一圈尖叶趴在果顶上（番茄 / 茄子 / 草莓）
    if (sh.calyx) {
      const sz = sh.calyxSize || 1;
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i - 2) * 0.62;
        c.save();
        c.translate(tx, ty + r * 0.04);
        c.rotate(a + Math.PI / 2);
        const L = r * (i === 2 ? 0.3 : 0.26) * sz;
        c.beginPath();
        c.moveTo(-r * 0.042 * sz, 0);
        c.quadraticCurveTo(-r * 0.02 * sz, L * 0.55, 0, L);
        c.quadraticCurveTo(r * 0.02 * sz, L * 0.55, r * 0.042 * sz, 0);
        c.closePath();
        const cg = c.createLinearGradient(0, 0, 0, L);
        cg.addColorStop(0, '#478230');
        cg.addColorStop(1, '#79bc47');
        c.fillStyle = cg;
        c.fill();
        c.restore();
      }
    }

    // 收边：一条很淡的暖白勾轮廓，重了就成贴纸了
    c.strokeStyle = flesh ? 'rgba(255,255,255,.1)' : 'rgba(255,250,240,.24)';
    c.lineWidth = Math.max(1, r * (flesh ? 0.008 : 0.013));
    c.stroke(path);

    return cv;
  }

  // 球体烘焙成一张贴图，每帧只 drawImage；材质各烘焙一套
  bake() {
    if (this.style === 'crispy') { this.bakeCrispy(); return; }
    if (this.style === 'photo') { this.bakePhoto(); return; }

    const dpr = Blob.DPR || 1;
    const pad = Blob.PAD;
    const size = Math.max(8, Math.ceil(this.r * pad * 2 * dpr));
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const c = cv.getContext('2d');
    c.translate(size / 2, size / 2);
    const r = this.r * dpr;
    const st = this.style;

    // 主体 + 凸起合并成一条路径
    const body = () => {
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      for (const n of this.nubs) {
        c.moveTo(n.x * r + n.r * r, n.y * r);
        c.arc(n.x * r, n.y * r, n.r * r, 0, TAU);
      }
    };

    // 起泡胶先在底层铺一层淡雾，做出蓬松的软边（不是硬轮廓）
    if (st === 'slime') {
      c.save();
      c.shadowColor = U.rgba(U.shade(this.color, 0.3), 0.6);
      c.shadowBlur = r * 0.32;
      c.fillStyle = U.rgba(U.shade(this.color, 0.12), 0.95);
      body();
      c.fill();
      c.restore();
    }

    body();

    // 主体渐变：两种材质的光位与软硬完全不同
    let g;
    if (st === 'slime') {
      // 哑光蓬松：光源靠中、暗部很浅，没有锐利边
      g = c.createRadialGradient(-r * 0.18, -r * 0.26, r * 0.1, 0, 0, r * 1.02);
      g.addColorStop(0, U.shade(this.color, 0.5));
      g.addColorStop(0.44, U.shade(this.color, 0.22));
      g.addColorStop(0.86, this.color);
      g.addColorStop(1, U.shade(this.color, -0.14));
    } else {
      g = c.createRadialGradient(-r * 0.32, -r * 0.4, r * 0.04, 0, 0, r * 1.12);
      g.addColorStop(0, this.cLight);
      g.addColorStop(0.3, this.cMid);
      g.addColorStop(0.78, this.cDark);
      g.addColorStop(1, this.cEdge);
    }
    c.fillStyle = g;
    c.fill();

    c.save();
    c.clip();

    if (st === 'slime') {
      // 密集气孔：浅暗点 + 上缘亮边，像捏起来会破的细泡
      for (const p of this.pores) {
        const pr = p.r * r;
        c.beginPath();
        c.arc(p.x * r, p.y * r, pr, 0, TAU);
        c.fillStyle = 'rgba(56,32,76,.10)';
        c.fill();
        c.beginPath();
        c.arc(p.x * r, p.y * r, pr, Math.PI * 0.92, Math.PI * 1.92);
        c.strokeStyle = 'rgba(255,255,255,.3)';
        c.lineWidth = Math.max(0.6, pr * 0.5);
        c.stroke();
      }
      // 底部一层很淡的暖光，撑出蓬松体积
      const puff = c.createRadialGradient(0, r * 0.2, r * 0.3, 0, r * 0.2, r * 1.2);
      puff.addColorStop(0, 'rgba(255,255,255,0)');
      puff.addColorStop(0.75, 'rgba(255,255,255,0)');
      puff.addColorStop(1, 'rgba(255,255,255,.22)');
      c.fillStyle = puff;
      c.fillRect(-r * 1.3, -r * 1.3, r * 2.6, r * 2.6);
    } else {
      // 底部边缘反光，撑出体积
      const rim = c.createRadialGradient(r * 0.1, r * 0.28, r * 0.55, r * 0.1, r * 0.28, r * 1.25);
      rim.addColorStop(0, 'rgba(255,255,255,0)');
      rim.addColorStop(0.72, 'rgba(255,255,255,0)');
      rim.addColorStop(1, 'rgba(255,255,255,.30)');
      c.fillStyle = rim;
      c.fillRect(-r * 1.3, -r * 1.3, r * 2.6, r * 2.6);

      // 右下暗部
      const dark = c.createRadialGradient(r * 0.42, r * 0.46, r * 0.1, r * 0.42, r * 0.46, r * 1.15);
      dark.addColorStop(0, 'rgba(24,4,44,.12)');
      dark.addColorStop(0.55, 'rgba(24,4,44,.04)');
      dark.addColorStop(1, 'rgba(24,4,44,0)');
      c.fillStyle = dark;
      c.fillRect(-r * 1.3, -r * 1.3, r * 2.6, r * 2.6);
    }
    c.restore();

    // 高光：气球是标准亮斑，起泡胶是大片柔光
    c.save();
    if (st === 'slime') {
      c.globalAlpha = 0.5;
      c.translate(-r * 0.22, -r * 0.3);
      c.rotate(-0.3);
      const hg = c.createRadialGradient(0, 0, 0, 0, 0, r * 0.62);
      hg.addColorStop(0, 'rgba(255,255,255,.7)');
      hg.addColorStop(0.5, 'rgba(255,255,255,.2)');
      hg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = hg;
      c.beginPath();
      c.ellipse(0, 0, r * 0.6, r * 0.4, 0, 0, TAU);
      c.fill();
    } else {
      c.globalAlpha = 0.85;
      c.translate(-r * 0.33, -r * 0.4);
      c.rotate(-0.42);
      const hg = c.createRadialGradient(0, 0, 0, 0, 0, r * 0.42);
      hg.addColorStop(0, 'rgba(255,255,255,.92)');
      hg.addColorStop(0.55, 'rgba(255,255,255,.26)');
      hg.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = hg;
      c.beginPath();
      c.ellipse(0, 0, r * 0.42, r * 0.26, 0, 0, TAU);
      c.fill();
    }
    c.restore();

    this.sculpt(cv, r);

    // 文字最后印，压在高光上面，才不会被白色光斑洗淡
    if (this.label) {
      c.save();
      c.beginPath();
      c.arc(0, 0, r * 0.985, 0, TAU);
      c.clip();
      this.drawLabel(c, r);
      c.restore();
    }

    this.sprite = cv;
  }

  // 自定义图片：裁成正圆 + 球面光影 + 白边，像一枚能捏起来的贴纸
  bakePhoto() {
    const dpr = Blob.DPR || 1;
    this.pad = 1.2;
    const size = Math.max(8, Math.ceil(this.r * this.pad * 2 * dpr));
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const c = cv.getContext('2d');
    c.translate(size / 2, size / 2);
    const R = this.r * dpr;
    const img = this.photo;

    c.save();
    Blob.tracePhotoShape(c, R, this.photoShape);
    c.clip();

    if (img && img.width) {
      const s = Math.max((R * 2) / img.width, (R * 2) / img.height);
      const w = img.width * s, h = img.height * s;
      c.drawImage(img, -w / 2, -h / 2, w, h);
    } else {
      c.fillStyle = this.color;
      c.fillRect(-R, -R, R * 2, R * 2);
    }

    // 自由裁剪结果直接使用 PNG 的透明度，不叠球面底、厚边或玻璃高光。
    if (this.photoCutout) { c.restore(); this.sprite = cv; return; }
    // 球面光影：左上亮、右下暗，不然照片看着就是一张平贴纸
    const g = c.createRadialGradient(-R * 0.3, -R * 0.38, R * 0.05, 0, 0, R * 1.14);
    g.addColorStop(0, 'rgba(255,255,255,.32)');
    g.addColorStop(0.42, 'rgba(255,255,255,.06)');
    g.addColorStop(0.72, 'rgba(20,6,36,0)');
    g.addColorStop(1, 'rgba(20,6,36,.22)');
    c.fillStyle = g;
    c.fillRect(-R, -R, R * 2, R * 2);

    // 顶部弧形高光
    c.globalAlpha = 0.46;
    c.translate(-R * 0.26, -R * 0.4);
    c.rotate(-0.42);
    const hg = c.createRadialGradient(0, 0, 0, 0, 0, R * 0.5);
    hg.addColorStop(0, 'rgba(255,255,255,.85)');
    hg.addColorStop(0.5, 'rgba(255,255,255,.2)');
    hg.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = hg;
    c.beginPath();
    c.ellipse(0, 0, R * 0.5, R * 0.26, 0, 0, TAU);
    c.fill();
    c.restore();

    // 边缘白边：软胶感
    if (!this.photoCutout) {
      Blob.tracePhotoShape(c, R - Math.max(1, R * 0.014), this.photoShape);
      c.strokeStyle = 'rgba(255,255,255,.3)';
      c.lineWidth = Math.max(1.5, R * 0.012);
      c.stroke();
    }

    this.sculpt(cv, R);
    this.sprite = cv;
  }

  // 把文字印在球面上：白字 + 深描边，三种材质上都看得清
  drawLabel(c, r) {
    const chars = Array.from(this.label || '');
    const n = chars.length;
    if (!n) return;

    let lines, size;
    if (n <= 3) {
      lines = [chars.join('')];
      size = Math.min(r * 0.62, (r * 1.55) / n);
    } else if (n === 4) {
      lines = [chars.slice(0, 2).join(''), chars.slice(2).join('')];
      size = r * 0.55;
    } else {
      const h = Math.ceil(n / 2);
      lines = [chars.slice(0, h).join(''), chars.slice(h).join('')];
      size = r * 0.43;
    }

    const lh = size * 1.14;
    const y0 = -((lines.length - 1) * lh) / 2 + r * 0.01;

    c.save();
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `900 ${size.toFixed(1)}px PopHappy,"Microsoft YaHei",sans-serif`;
    c.lineJoin = 'round';
    c.miterLimit = 2;
    for (let i = 0; i < lines.length; i++) {
      const y = y0 + i * lh;
      c.lineWidth = size * 0.2;
      c.strokeStyle = 'rgba(32,12,52,.62)';
      c.strokeText(lines[i], 0, y, r * 1.72);
      c.fillStyle = '#ffffff';
      c.fillText(lines[i], 0, y, r * 1.72);
    }
    c.restore();
  }

  draw(ctx) {
    const r = this.r * this.scale;
    if (r < 0.5 || !this.sprite) return;
    if (this.alpha <= 0.02) return;
    if (this.state === 'crush' && this.customFx) { this.drawCustomCrush(ctx); return; }

    const crushP = this.crushP;
    const cry = this.style === 'crispy';

    // 背景软阴影：蓬松物阴影更淡更散，硬壳更实更小；瘪下去时摊开变淡
    if (Blob.SHADOW && !this.photoCutout) {
      let k = cry ? 0.32 : this.style === 'slime' ? 0.22 : 0.30;
      let w = cry ? 1.7 : this.style === 'slime' ? 1.98 : 1.84;
      let h = cry ? 0.62 : this.style === 'slime' ? 0.78 : 0.72;
      w *= 1 + crushP * 0.4;
      h *= 1 + crushP * 0.3;
      k *= 1 - crushP * 0.35;
      ctx.globalAlpha = k * this.scale * this.alpha;
      ctx.drawImage(Blob.SHADOW, this.x - r * w * 0.446, this.y + r * 0.5, r * w, r * h);
      ctx.globalAlpha = 1;
    }

    const dy = this.crushKind === 'melt'
      ? r * (this.sy - 1) * 0.5      // 融化时底部不动，只往下淌
      : r * (1 - this.sy) * 0.35;    // 塌陷时往下沉一点

    ctx.save();
    ctx.translate(this.x, this.y + dy);
    // 印了字、贴了图的球保持正立，转起来字会歪得没法读；
    // 融化要竖直往下淌，所以旋转角也要归零
    let rot = (this.label || this.photo) ? 0 : this.rot;
    if (this.crushKind === 'melt') rot *= 1 - Math.min(1, crushP * 3);
    ctx.rotate(rot);
    ctx.scale((1 + this.wob) * this.sx, (1 - this.wob) * this.sy);
    const d = this.r * (this.pad || Blob.PAD);
    ctx.globalAlpha = this.alpha;

    if (this.spriteFlesh && crushP > 0.02) {
      // 蜡壳裂开 → 底下的果肉透出来，皮色还留一点
      ctx.globalAlpha = this.alpha * Math.min(1, 0.4 + crushP * 1.7);
      ctx.drawImage(this.spriteFlesh, -d, -d, d * 2, d * 2);
      ctx.globalAlpha = this.alpha * Math.max(0.25, 1 - crushP * 0.9);
      ctx.drawImage(this.sprite, -d, -d, d * 2, d * 2);
    } else {
      ctx.drawImage(this.sprite, -d, -d, d * 2, d * 2);
    }

    // 表情跟着一起被压没，否则压扁后会变成一道黑印子
    // 印了字的球、贴了照片的球都不画表情，不然五官会叠在一起
    const faceA = Math.max(0, 1 - crushP * 2.4);
    if (!this.label && !this.photo && faceA > 0.02) {
      ctx.globalAlpha = this.alpha * faceA;
      this.drawFace(ctx, cry ? r * (this.faceRatio || 1) : r);
    }
    ctx.restore();
  }

  drawFace(ctx, r) {
    const ink = this.style === 'crispy' ? 'rgba(48,24,12,.88)'
      : this.style === 'slime' ? 'rgba(66,46,86,.78)'
      : 'rgba(24,10,38,.9)';
    ctx.save();
    ctx.fillStyle = ink;
    ctx.strokeStyle = ink;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const ex = r * 0.3;      // 双眼左右间距
    // 眨眼时压扁眼睛
    const blinkK = this.blink > 0 ? 0.12 : 1;

    const eyeArc = (cx, up) => {
      ctx.lineWidth = r * 0.085;
      ctx.beginPath();
      if (up) ctx.arc(cx, r * 0.02, r * 0.12, Math.PI, TAU);
      else ctx.arc(cx, r * 0.02, r * 0.12, 0, Math.PI);
      ctx.stroke();
    };

    const eyeSlit = (cx, tilt, w) => {
      ctx.lineWidth = r * 0.095;
      ctx.beginPath();
      ctx.moveTo(cx - r * w, r * tilt * 0.14);
      ctx.lineTo(cx + r * w, -r * tilt * 0.14);
      ctx.stroke();
    };

    const eyeDot = (cx, s) => {
      ctx.beginPath();
      ctx.ellipse(cx, 0, r * 0.078 * s, r * 0.09 * s * blinkK, 0, 0, TAU);
      ctx.fill();
    };

    const smile = (y, w, curv) => {
      ctx.lineWidth = r * 0.07;
      ctx.beginPath();
      ctx.moveTo(-r * w, y);
      ctx.quadraticCurveTo(0, y + r * curv, r * w, y);
      ctx.stroke();
    };

    switch (this.face) {
      case 'closed':
        eyeArc(-ex, true); eyeArc(ex, true);
        smile(r * 0.26, 0.17, 0.14);
        break;

      case 'slit':
        eyeSlit(-ex, 1, 0.1); eyeSlit(ex, -1, 0.1);
        smile(r * 0.3, 0.2, 0.1);
        break;

      case 'patch':
        ctx.save();
        ctx.translate(-ex * 0.8, -r * 0.04);
        ctx.rotate(-0.22);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.19, r * 0.15, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        ctx.beginPath();
        ctx.ellipse(-r * 0.06, -r * 0.05, r * 0.045, r * 0.035, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = ink;
        eyeDot(ex * 0.85, 0.75);
        smile(r * 0.3, 0.16, -0.1);
        break;

      case 'sleepy':
        ctx.lineWidth = r * 0.09;
        [-1, 1].forEach(s => {
          ctx.beginPath();
          ctx.moveTo(s * ex - r * 0.1, 0);
          ctx.lineTo(s * ex + r * 0.1, 0);
          ctx.stroke();
        });
        ctx.beginPath();
        ctx.ellipse(0, r * 0.28, r * 0.05, r * 0.06, 0, 0, TAU);
        ctx.fill();
        break;

      case 'wink':
        eyeSlit(-ex, 1, 0.09);
        eyeDot(ex, 0.85);
        smile(r * 0.28, 0.2, 0.16);
        break;
    }
    ctx.restore();
  }
}

Blob.PAD = 1.3;          // 贴图半径余量
Blob.DPR = 1;
Blob.SHADOW = null;

// 全屏共用的软阴影贴图
Blob.initTextures = function () {
  if (Blob.SHADOW) return;
  const s = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const c = cv.getContext('2d');
  const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(22,6,44,.9)');
  g.addColorStop(0.5, 'rgba(22,6,44,.42)');
  g.addColorStop(1, 'rgba(22,6,44,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, s, s);
  Blob.SHADOW = cv;
};
