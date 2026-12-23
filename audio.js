// 音はすべて起動時に波形へ書き出しておき、プレイ中は再生だけ行う(外部ファイルなし)。
const Sound = (() => {
  const SR = 22050, buf = {};
  let ctx, bgm, bgmName, on = true;
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  // [開始秒, 音程(MIDI), 長さ秒, 音量]
  const waves = {}; // 同じ音は一度だけ計算して使い回す
  function wave(midi, n) {
    return waves[midi + ':' + n] ||= Float32Array.from({ length: n }, (_, i) => {
      const f = hz(midi) * 2 * Math.PI / SR, k = i / SR;
      return Math.min(1, k * 200) * Math.exp(-k * 3.2) * (1 - i / n) * (Math.sin(f * i) + .35 * Math.sin(2 * f * i) + .16 * Math.sin(4 * f * i));
    });
  }
  function note(d, t, midi, len, vol, wrap) {
    const s = Math.floor(t * SR), w = wave(midi, Math.floor(len * SR));
    for (let i = 0; i < w.length; i++) {
      let p = s + i;
      if (p >= d.length) { if (!wrap) break; p %= d.length; }
      d[p] += w[i] * vol;
    }
  }
  const make = (sec) => new AudioBuffer({ length: Math.ceil(sec * SR), sampleRate: SR, numberOfChannels: 1 });
  function noise(d, vol, decay) {
    let l = 0;
    for (let i = 0; i < d.length; i++) { l += (Math.random() * 2 - 1 - l) * .5; d[i] += l * vol * Math.exp(-i / SR * decay); }
  }
  const sfx = {
    turn: [.09, d => { noise(d, .5, 60); note(d, 0, 76, .08, .16); }],
    lit: [.5, d => { note(d, 0, 84, .45, .13); note(d, .06, 91, .4, .1); }],
    snow: [.2, d => noise(d, .6, 22)],
    ice: [.25, d => { noise(d, .35, 40); note(d, 0, 98, .2, .15); }],
    chase: [.4, d => [79, 83, 86].forEach((n, i) => note(d, i * .07, n, .25, .2))],
    bad: [.4, d => { note(d, 0, 52, .3, .3); note(d, .1, 46, .3, .3); }],
    hint: [.5, d => [72, 76, 79, 84].forEach((n, i) => note(d, i * .06, n, .3, .18))],
    fail: [1.5, d => [64, 62, 60, 55].forEach((n, i) => note(d, i * .25, n, .7, .25))],
    // We Wish You a Merry Christmas(伝承曲)
    clear: [7.6, d => { let t = 0;
      for (const [n, b] of [[62,1],[67,1],[67,.5],[69,.5],[67,.5],[66,.5],[64,1],[64,1],[64,1],[69,1],[69,.5],[71,.5],[69,.5],[67,.5],[66,1],[62,1],[62,1],[71,1],[71,.5],[72,.5],[71,.5],[69,.5],[67,1],[64,1],[62,.5],[62,.5],[64,1],[69,1],[66,1],[67,2]]) {
        note(d, t, n + 12, .8, .2); note(d, t, n, .7, .1); t += b * .27; } }],
  };
  // BGM。すべてパブリックドメインの定番曲。melody は「MIDI音程:拍」、chords は1小節ごとの和音。
  const songs = {
    silent: { beat: .6, bar: 3, up: 12, // きよしこの夜
      melody: '67:1.5 69:.5 67:1 64:3 67:1.5 69:.5 67:1 64:3 74:2 74:1 71:3 72:2 72:1 67:3 69:2 69:1 72:1.5 71:.5 69:1 67:1.5 69:.5 67:1 64:3 69:2 69:1 72:1.5 71:.5 69:1 67:1.5 69:.5 67:1 64:3 74:2 74:1 77:1.5 74:.5 71:1 72:3 76:3 72:1.5 67:.5 64:1 67:1.5 65:.5 62:1 60:6',
      chords: 'CCCCGGCCFFCCFFCCGGCCCGCC' },
    jingle: { beat: .33, bar: 4, up: 0, // ジングルベル
      melody: '67 76 74 72 67:3 67:.5 67:.5 67 76 74 72 69:4 69 77 76 74 71:4 79 79 77 74 76:4 67 76 74 72 67:4 67 76 74 72 69:3 69 69 77 76 74 79 79 79 79 81 79 77 74 72:2 79:2 76 76 76:2 76 76 76:2 76 79 72:1.5 74:.5 76:4 77 77 77:1.5 77:.5 77 76 76 76:.5 76:.5 76 74 74 76 74:2 79:2 76 76 76:2 76 76 76:2 76 79 72:1.5 74:.5 76:4 77 77 77:1.5 77:.5 77 76 76 76:.5 76:.5 79 79 77 74 72:4',
      chords: 'CCCFFGGCCCCFFGGCCCCCFCGGCCCCFCGC' },
    wish: { beat: .36, bar: 3, up: 12, pickup: 1, // We Wish You a Merry Christmas
      melody: (v => v + v + '62 67 67 67 66:2 66 67 66 64 62:2 69 71 69 67 74 62 62:.5 62:.5 64 69 66 67:2 ' + v)('62 67 67:.5 69:.5 67:.5 66:.5 64 64 64 69 69:.5 71:.5 69:.5 67:.5 66 62 62 71 71:.5 72:.5 71:.5 69:.5 67 64 62:.5 62:.5 64 69 66 67:2 ').trim(),
      chords: 'GFADBEDG'.replace('F', 'c').repeat(2) + 'GDcDGGDG' + 'GcADBEDG' },
  };
  const tri = { C: [48, 55, 64], G: [43, 55, 62], F: [41, 57, 60], c: [48, 55, 64], A: [45, 57, 61], D: [50, 57, 66], B: [47, 57, 63], E: [52, 59, 67] };
  async function load(progress) {
    const jobs = [];
    for (const k in songs) {
      const { beat, bar, up, pickup = 0, melody, chords } = songs[k];
      const d = (buf[k] = make(chords.length * bar * beat)).getChannelData(0);
      let t = -pickup * beat;
      for (const m of melody.split(' ')) {
        const [n, b = 1] = m.split(':').map(Number), s = (t + d.length / SR) % (d.length / SR);
        jobs.push(() => note(d, s, n + up, 1.7, .17, true)); t += b * beat;
      }
      [...chords].forEach((c, i) => { for (let j = 0; j < bar; j++) jobs.push(() => note(d, (i * bar + j) * beat, tri[c][j % 3] + 12, 1.2, .08, true)); });
    }
    for (const k in sfx) jobs.push(() => sfx[k][1]((buf[k] = make(sfx[k][0])).getChannelData(0)));
    let last = performance.now();
    for (let i = 0; i < jobs.length; i++) {
      jobs[i]();
      if (performance.now() - last > 12) { progress((i + 1) / jobs.length); await new Promise(r => setTimeout(r)); last = performance.now(); }
    }
    progress(1);
  }
  function unlock() { // ブラウザの制約により、最初のタップで再生を許可してもらう
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {});
    } catch (e) {}
  }
  function start(name, loop, vol) {
    if (!ctx || !buf[name]) return;
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = buf[name]; s.loop = !!loop; g.gain.value = vol; s.connect(g).connect(ctx.destination); s.start();
    return s;
  }
  return {
    load, unlock,
    get on() { return on; },
    set on(v) { on = v; if (!v) this.stopMusic(); },
    play(n) { if (on) start(n, false, .8); },
    music(name) { if (!on || (bgm && bgmName === name)) return; this.stopMusic(); bgm = start(name, true, .4); bgmName = name; },
    stopMusic() { if (bgm) { bgm.stop(); bgm = null; } },
    suspend() { ctx && ctx.suspend().catch(() => {}); },
  };
})();
