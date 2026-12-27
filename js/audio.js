// All sound is synthesised, so there are no audio files to load.
const Sound = (() => {
  let ac, master, musicBus, timer, step = 0, next = 0, tune = null, muted = false;
  try { muted = localStorage.getItem('kk-muted') === '1'; } catch {}

  function wake() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ac = new AC();
      master = ac.createGain(); master.gain.value = muted ? 0 : .5; master.connect(ac.destination);
      musicBus = ac.createGain(); musicBus.gain.value = .32; musicBus.connect(master);
    }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
  }
  function tone(f0, f1, dur, { type = 'square', vol = .2, at = 0, out = master } = {}) {
    if (!ac) return;
    const t = Math.max(ac.currentTime, at || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02);
  }
  function noise(dur, freq, vol, at = 0, out = master) {
    if (!ac) return;
    const t = Math.max(ac.currentTime, at), n = ac.sampleRate * dur | 0;
    const b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = .8; g.gain.value = vol;
    s.connect(f).connect(g).connect(out); s.start(t);
  }
  // A cat: buzzy source through a mouth-shaped filter that opens ("mee") then closes ("ow").
  function meow(pitch, dur, vol, growl = 0) {
    if (!ac) return;
    const t = ac.currentTime, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(pitch * .8, t);
    o.frequency.linearRampToValueAtTime(pitch * 1.25, t + dur * .35);
    o.frequency.linearRampToValueAtTime(pitch * .62, t + dur);
    f.type = 'bandpass'; f.Q.value = 3.5;
    f.frequency.setValueAtTime(pitch * 1.5, t);
    f.frequency.linearRampToValueAtTime(pitch * 4, t + dur * .45);
    f.frequency.linearRampToValueAtTime(pitch * 1.6, t + dur);
    g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(vol, t + dur * .15);
    g.gain.setValueAtTime(vol, t + dur * .6); g.gain.linearRampToValueAtTime(.001, t + dur);
    if (growl) {
      const l = ac.createOscillator(), lg = ac.createGain();
      l.frequency.value = growl; lg.gain.value = pitch * .3; l.connect(lg).connect(o.frequency);
      l.start(t); l.stop(t + dur); noise(dur, 900, vol * .35);
    }
    o.connect(f).connect(g).connect(master); o.start(t); o.stop(t + dur);
  }
  const run = (notes, gap, opt) => { if (ac) notes.forEach((n, i) => tone(n, n, gap * 1.6, { ...opt, at: ac.currentTime + i * gap })); };

  const fx = {
    jump: () => tone(300, 720, .16, { vol: .14 }),
    step: () => tone(170, 120, .03, { type: 'triangle', vol: .14 }),
    climb: () => tone(420, 480, .04, { type: 'triangle', vol: .14 }),
    over: () => run([880, 1175], .06, { vol: .1 }),
    pick: () => run([784, 988, 1319], .06, { vol: .13 }),
    key: () => run([659, 784, 1047, 1319], .08, { vol: .15 }),
    life: () => run([523, 659, 784, 1047, 1319, 1568], .07, { vol: .14 }),
    bolt: () => { tone(900, 300, .12, { vol: .13 }); noise(.12, 3000, .3); },
    smash: () => { noise(.25, 1600, .6); tone(200, 60, .18, { vol: .16 }); },
    toss: () => noise(.18, 700, .45),
    bounce: () => tone(150, 90, .08, { type: 'triangle', vol: .2 }),
    locked: () => run([196, 185], .1, { vol: .15 }),
    meow: () => meow(620, .5, .5),
    roar: () => meow(210, .85, .9, 31),
    hurt: () => { meow(880, .45, .6, 24); if (ac) tone(500, 70, .9, { vol: .1, at: ac.currentTime + .35 }); },
    crash: () => { for (let i = 0; i < 6; i++) noise(.5, 300 + i * 160, .6, ac ? ac.currentTime + i * .13 : 0); },
    win: () => run([523, 659, 784, 1047, 784, 1047, 1319, 1568], .1, { vol: .14 }),
    over2: () => run([392, 370, 349, 330, 262], .2, { vol: .14 }),
  };

  // Tunes: semitones from A2; '.' = rest. 16 steps a bar.
  const T = {
    night:  { bpm: 132, bass: '0 . 0 . 7 . 5 . 3 . 3 . 5 . 7 .', lead: '24 . . 27 . . 31 . 29 . 27 . 24 . . . 22 . . 24 . . 27 . 24 . . . . . . .' },
    violet: { bpm: 122, bass: '0 . . 0 . 3 . . -2 . . -2 . 5 . .', lead: '. . 24 . 23 . 24 . . . 27 . 26 . 24 . . . 22 . 24 . 22 . . . 19 . . . . .' },
    teal:   { bpm: 142, bass: '0 7 0 7 3 10 3 10 -4 3 -4 3 -2 5 -2 5', lead: '31 . . . 27 . . . 24 . 27 . 29 . . . 31 . . . 34 . . . 31 . 29 . 27 . . .' },
    sunset: { bpm: 152, bass: '0 0 . 0 1 1 . 1 0 0 . 0 -2 -2 . -2', lead: '24 . 25 . 24 . . 31 . . 30 . 31 . . . 24 . 25 . 24 . . 34 . . 33 . 31 . . .' },
    star:   { bpm: 200, bass: '0 . 12 . 0 . 12 . 5 . 17 . 7 . 19 .', lead: '24 28 31 36 31 28 24 28 29 33 36 41 38 35 31 35' },
  };
  for (const k in T) for (const p of ['bass', 'lead']) T[k][p] = T[k][p].split(' ').map(n => n === '.' ? null : 110 * 2 ** (+n / 12));
  function tick() {
    if (!ac || !tune) return;
    const t = T[tune], len = 60 / t.bpm / 4;
    if (next < ac.currentTime - .3) next = ac.currentTime + .05;
    while (next < ac.currentTime + .14) {
      const b = t.bass[step % t.bass.length], l = t.lead[step % t.lead.length];
      if (b) tone(b, b, len * 1.7, { type: 'triangle', vol: .55, at: next, out: musicBus });
      if (l) tone(l, l, len * 2.2, { vol: .14, at: next, out: musicBus });
      if (step % 4 === 2) noise(.03, 7000, .25, next, musicBus);
      if (step % 8 === 4) noise(.09, 1800, .35, next, musicBus);
      next += len; step++;
    }
  }
  return {
    wake, fx,
    play(name) { if (tune !== name) { tune = name; step = 0; if (ac) next = ac.currentTime + .05; } timer ||= setInterval(tick, 40); },
    stop() { tune = null; },
    get muted() { return muted; },
    toggle() {
      muted = !muted; if (master) master.gain.value = muted ? 0 : .5;
      try { localStorage.setItem('kk-muted', muted ? '1' : '0'); } catch {}
      return muted;
    },
  };
})();
