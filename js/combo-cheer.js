// 连击鼓励只负责反馈，不参与计分或改变命中规则。
class ComboCheer {
  constructor(node) {
    this.node = node;
    this.badge = node.querySelector('.cheer-badge');
    this.title = node.querySelector('.cheer-title');
    this.note = node.querySelector('.cheer-note');
    this.reset();
  }

  reset() {
    this.highest = 0;
    this.pending = null;
    this.remaining = 0;
    this.node.hidden = true;
    this.node.classList.remove('is-paused', 'is-leaving', 'celebrate');
    this.badge.textContent = this.title.textContent = this.note.textContent = '';
  }

  onCombo(combo) {
    const level = combo >= 30 ? Math.floor(combo / 10) * 10
      : [20, 15, 10, 5, 3].find(n => combo >= n) || 0;
    if (level <= this.highest) return;
    this.highest = level;
    // 同一帧捏中多个目标时合并，只保留这批操作达到的最高档。
    this.pending = level;
  }

  update(dt, phase, combo) {
    if (phase === 'paused') {
      this.node.classList.add('is-paused');
      return;
    }
    this.node.classList.remove('is-paused');
    if (phase !== 'play') { this.reset(); return; }
    if (this.pending && combo < this.pending) this.pending = null;
    this.remaining = Math.max(0, this.remaining - dt);
    if (!this.remaining && this.pending) {
      this.show(this.pending);
      this.pending = null;
    }
    this.node.classList.toggle('is-leaving', this.remaining > 0 && this.remaining < .3);
    if (!this.remaining) this.node.hidden = true;
  }

  show(level) {
    const lines = {
      3: ['太棒了！', '先捏走一点小烦恼'],
      5: ['烦恼退退退！', '越捏越顺，给自己点个赞'],
      10: ['压力，拜拜啦！', '这一刻，只管开心地捏'],
      15: ['不开心，捏掉！', '给好心情腾一点位置'],
      20: ['快乐大爆发！', '你捏出了满满的好心情']
    };
    const extra = [
      ['烦恼变成小星星！', '每一下，都是轻松一点点'],
      ['好心情停不下来！', '继续享受你的捏捏时刻'],
      ['今天也很棒！', '把这一份轻松送给自己']
    ];
    const [title, note] = lines[level] || extra[(Math.floor(level / 10) - 3) % extra.length];
    this.badge.textContent = level + ' 连击达成';
    this.title.textContent = title;
    this.note.textContent = note;
    this.remaining = 2.2;
    this.node.classList.remove('is-leaving', 'celebrate');
    this.node.hidden = false;
    void this.node.offsetWidth;
    this.node.classList.add('celebrate');
  }
}
