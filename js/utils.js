// 通用小工具
const U = {
  rand: (a, b) => a + Math.random() * (b - a),
  randInt: (a, b) => Math.floor(a + Math.random() * (b - a + 1)),
  pick: arr => arr[Math.floor(Math.random() * arr.length)],
  clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
  lerp: (a, b, t) => a + (b - a) * t,

  // amt > 0 提亮，< 0 压暗
  shade(hex, amt) {
    let c = hex.replace('#', '');
    if (c.length === 3) c = c.split('').map(x => x + x).join('');
    let r = parseInt(c.slice(0, 2), 16);
    let g = parseInt(c.slice(2, 4), 16);
    let b = parseInt(c.slice(4, 6), 16);
    if (amt >= 0) {
      r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt;
    } else {
      const k = 1 + amt;
      r *= k; g *= k; b *= k;
    }
    return `rgb(${r | 0},${g | 0},${b | 0})`;
  },

  // 'rgb(1,2,3)' + 0.5 -> 'rgba(1,2,3,0.5)'
  rgba(c, a) {
    if (c.startsWith('rgba')) return c;
    return c.replace('rgb(', 'rgba(').replace(')', ',' + a + ')');
  },

  // 3500 -> 3,500
  fmt(n) {
    return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  },

  // 60 -> 1:00
  clock(sec) {
    sec = Math.max(0, Math.ceil(sec));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m + ':' + String(s).padStart(2, '0');
  }
};
