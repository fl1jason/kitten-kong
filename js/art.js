// Drawing helpers: sprites from the atlas plus the girders, ladders and skylines.
const Art = (() => {
  const atlas = new Image(), title = new Image();
  const ready = Promise.all([[atlas, 'assets/atlas.png'], [title, 'assets/title.jpg']].map(([im, src]) =>
    new Promise((ok, no) => { im.onload = ok; im.onerror = () => no(new Error('Could not load ' + src)); im.src = src; })));

  // (x, y) is the sprite's bottom centre, or its centre when o.mid is set.
  function sprite(c, name, x, y, scale = 1, o = {}) {
    const [sx, sy, w, h] = ATLAS[name];
    c.save();
    c.translate(x, y);
    if (o.rot) c.rotate(o.rot);
    c.scale((o.flip ? -1 : 1) * scale * (o.sx || 1), scale * (o.sy || 1));
    if (o.alpha != null) c.globalAlpha *= o.alpha;
    c.drawImage(atlas, sx, sy, w, h, -w / 2, o.mid ? -h / 2 : -h, w, h);
    c.restore();
  }

  function girder(c, p) {
    const w = p.x2 - p.x1;
    c.save();
    c.transform(1, (p.y2 - p.y1) / w, 0, 1, p.x1, p.y1);
    c.fillStyle = 'rgba(4,4,20,.55)'; c.fillRect(0, 6, w, 12);
    c.strokeStyle = '#b3173a'; c.lineWidth = 3.4; c.beginPath();
    for (let x = 2, up = 0; x <= w - 2; x += 13, up ^= 1) c.lineTo(x, up ? 7 : 17);
    c.stroke();
    c.fillStyle = '#e4213f'; c.fillRect(0, 0, w, 7); c.fillRect(0, 16, w, 5);
    c.fillStyle = '#ff6a74'; c.fillRect(0, 0, w, 2); c.fillRect(0, 16, w, 1.5);
    c.fillStyle = '#7d0d2c'; c.fillRect(0, 6, w, 1.5); c.fillRect(0, 20, w, 1.5);
    c.fillStyle = '#ffa0a0'; for (let x = 14; x < w - 6; x += 52) c.fillRect(x, 3, 2, 2);
    c.restore();
  }

  function ladder(c, x, top, bot) {
    c.fillStyle = '#4fb4d6'; for (let y = bot - 9; y > top + 6; y -= 13) c.fillRect(x - 10, y, 20, 3.5);
    c.fillStyle = '#c8f3ff'; for (let y = bot - 9; y > top + 6; y -= 13) c.fillRect(x - 10, y, 20, 1.2);
    for (const s of [-14, 10]) {
      c.fillStyle = '#2f86ab'; c.fillRect(x + s, top, 5, bot - top);
      c.fillStyle = '#8fe0f5'; c.fillRect(x + s, top, 2.8, bot - top);
    }
  }

  const SKY = {
    night:  { sky: ['#04061f', '#0a1040', '#141c5c'], far: '#0d1650', near: '#111d52', win: ['#ff9b21', '#ff6a35', '#ffc93d'] },
    violet: { sky: ['#0c0628', '#2a0f5a', '#5a1f7c'], far: '#2a1260', near: '#1b0d48', win: ['#ff5fb0', '#ffc93d', '#ff9b21'] },
    teal:   { sky: ['#03131f', '#06304a', '#0c5670'], far: '#083a56', near: '#062638', win: ['#ffd65a', '#7fe6ff', '#ff9b21'] },
    sunset: { sky: ['#5a1f9c', '#e0559a', '#ffb04a'], far: '#7a2f95', near: '#2d1459', win: ['#ffd65a', '#ffb02e', '#ff8a5c'] },
  };
  function skyline(kind, W, H, k) {
    const cv = document.createElement('canvas'); cv.width = W * k; cv.height = H * k;
    const c = cv.getContext('2d'), P = SKY[kind]; c.scale(k, k);
    let s = kind.charCodeAt(0) * 7919 + 17; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
    const g = c.createLinearGradient(0, 0, 0, H); P.sky.forEach((x, i) => g.addColorStop(i / 2, x));
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (kind === 'sunset' || kind === 'violet') for (let i = 0; i < 26; i++) {   // pixel clouds
      const x = rnd() * W, y = 60 + rnd() * 380, w = 60 + rnd() * 170;
      c.fillStyle = kind === 'sunset' ? `rgba(255,150,170,${.08 + rnd() * .16})` : `rgba(190,110,255,${.05 + rnd() * .1})`;
      for (let j = 0; j < 4; j++) c.fillRect(Math.round((x + j * w * .1) / 4) * 4, Math.round(y / 4) * 4 + j * 4, w * (1 - j * .22), 4);
    } else for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(200,220,255,${.15 + rnd() * .5})`; c.fillRect(rnd() * W | 0, rnd() * 420 | 0, 2, 2); }
    for (const [layer, n, lo, hi, dim] of [[P.far, 15, 180, 470, .3], [P.near, 11, 90, 330, .72]]) for (let i = 0; i < n; i++) {
      const w = 44 + rnd() * 56 | 0, h = lo + rnd() * (hi - lo) | 0, x = i * W / n + rnd() * 26 - 24 | 0, y = H - h;
      c.fillStyle = layer; c.fillRect(x, y, w, h);
      if (rnd() > .45) { c.fillRect(x + w * .2, y - 14, w * .6, 14); c.fillRect(x + w * .48, y - 44, 3, 32); }
      c.fillStyle = 'rgba(255,255,255,.05)'; c.fillRect(x, y, 3, h);
      for (let wy = y + 14; wy < H; wy += 19) for (let wx = x + 8; wx < x + w - 10; wx += 14) if (rnd() < .3) {
        c.globalAlpha = dim * (.4 + rnd() * .6); c.fillStyle = P.win[rnd() * 3 | 0]; c.fillRect(wx, wy, 6, 9); c.globalAlpha = 1;
      }
    }
    c.fillStyle = P.sky[0]; c.globalAlpha = kind === 'sunset' ? .18 : .3; c.fillRect(0, 0, W, H);   // push it behind the action
    return cv;
  }

  function text(c, s, x, y, size, color, o = {}) {
    c.font = `${size * 1.28}px "Jersey 15", "Courier New", monospace`;
    c.textAlign = o.align || 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    if (o.line !== 0) { c.strokeStyle = o.stroke || '#06061a'; c.lineWidth = o.line || size * .22; c.strokeText(s, x, y); }
    c.fillStyle = color; c.fillText(s, x, y);
  }
  return { ready, atlas, title, sprite, girder, ladder, skyline, text };
})();
