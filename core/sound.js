/* ==========================================================================
   Travel Portal Core — 空撮の音（音楽・その土地の環境音・移動の風切り音）
   映像が動いているあいだだけ鳴らす。ブラウザは操作のない音を止めるため、
   最初のタップやキー操作でも鳴らしはじめる
   ========================================================================== */

const PREF_KEY = 'tp_music';
const MUSIC_LEVEL = 0.6;
const DUCKED_LEVEL = 0.42;  // 環境音が聞こえるあいだの音楽
const MAX_MUSIC_RATE = 2;   // 映像がこれより速くても、音楽はここまで
const EFFECT_LEVEL = { waves: 0.8, birds: 0.8, stream: 0.7, bells: 0.55, taiko: 1, rise: 0.7, fall: 0.6 };

export const AMBIENCES = ['waves', 'birds', 'stream', 'bells', 'taiko'];

/** 音を出せない環境では null を返す（映像はそのまま続ける） */
export function createSound({ tracks, ambiences = [], onChange }) {
  if (!tracks?.length || !(window.AudioContext || window.webkitAudioContext)) return null;
  let wanted = true;
  try { wanted = localStorage.getItem(PREF_KEY) !== 'off'; } catch {}
  let started = false; // 映像が始まっている
  let active = false;  // 映像が動いている
  let rate = 1;
  let track = 0;
  let el = null;
  let ctx = null;
  let gain = null;
  let stopTimer = 0;
  let unlockedAt = -Infinity;
  let refused = false; // 再生が拒まれ、操作を待っている
  let place = null;    // いまいる場所の環境音の名前
  let gust = null;     // 鳴っている風切り音 { gain, source }
  const broken = new Set(); // 読み込めなかった曲
  let ambient = null;  // 鳴っている環境音 { name, gain, source }
  const samples = {};

  function setup() {
    if (el) return;
    // iPhone では audio.volume を変えられないため、音量は Web Audio で動かす
    const Ctx = window.AudioContext || window.webkitAudioContext;
    ctx = new Ctx();
    el = new Audio(tracks[track]);
    el.preload = 'auto';
    el.addEventListener('ended', () => { cue(track + 1); play(); });
    el.addEventListener('error', () => {
      broken.add(track);
      if (broken.size < tracks.length) { cue(track); play(); }
    });
    applyRate();
    gain = ctx.createGain();
    gain.gain.value = 0;
    ctx.createMediaElementSource(el).connect(gain).connect(ctx.destination);
    ctx.addEventListener('statechange', () => { notify(); updateAmbience(); });
    for (const name of [...ambiences, 'rise', 'fall']) sample(name);
  }

  const blocked = () => Boolean(ctx) && (ctx.state !== 'running' || refused);
  const audible = () => wanted && started && active && !document.hidden;
  const notify = () => { if (!document.hidden) onChange({ on: wanted, needsTap: wanted && blocked() }); };

  /** 音の高さは変えずに、速さだけを映像に合わせる */
  function applyRate() {
    el.preservesPitch = true;
    el.webkitPreservesPitch = true;
    el.defaultPlaybackRate = el.playbackRate = Math.min(rate, MAX_MUSIC_RATE);
  }

  function cue(i) {
    let next = i % tracks.length;
    while (broken.has(next) && broken.size < tracks.length) next = (next + 1) % tracks.length;
    if (next !== track) { track = next; el.src = tracks[track]; applyRate(); }
    el.currentTime = 0;
  }

  function ramp(param, to, seconds) {
    const now = ctx.currentTime;
    param.cancelScheduledValues(now);
    param.setValueAtTime(param.value, now);
    param.linearRampToValueAtTime(to, now + seconds);
  }

  const level = () => (ambient ? DUCKED_LEVEL : MUSIC_LEVEL);

  function play(fadeIn = 0.6) {
    if (!audible()) return;
    clearTimeout(stopTimer);
    setup();
    ctx.resume().catch(() => {});
    el.play().then(() => {
      refused = false;
      if (audible()) ramp(gain.gain, level(), fadeIn);
    }, (err) => { refused = err.name === 'NotAllowedError'; }).then(() => { notify(); updateAmbience(); });
  }

  function rest(seconds) {
    if (!el) return;
    clearTimeout(stopTimer);
    ramp(gain.gain, 0, seconds);
    stopTimer = setTimeout(() => el.pause(), seconds * 1000 + 50);
    updateAmbience(Math.min(seconds, 2));
    if (gust) { silence(gust, 0.3); gust = null; }
  }

  /* ---- 環境音と風切り音 ---- */
  function sample(name) {
    samples[name] ||= fetch(`./assets/sounds/${name}.mp3`)
      .then((res) => { if (!res.ok) throw new Error(`HTTP ${res.status}`); return res.arrayBuffer(); })
      .then((data) => new Promise((resolve, reject) => ctx.decodeAudioData(data, resolve, reject)))
      .catch((err) => { console.warn(`効果音 ${name} を読み込めません`, err); delete samples[name]; return null; });
    return samples[name];
  }

  function voice(buffer, volume) {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const g = ctx.createGain();
    g.gain.value = volume;
    source.connect(g).connect(ctx.destination);
    return { source, gain: g };
  }

  function silence(v, seconds) {
    ramp(v.gain.gain, 0, seconds);
    v.source.stop(ctx.currentTime + seconds + 0.05);
  }

  const wantedAmbience = () => (audible() && ctx && !blocked() ? place : null);

  async function updateAmbience(seconds = 2) {
    const name = wantedAmbience();
    if ((ambient?.name ?? null) === name) return;
    if (ambient) {
      silence(ambient, seconds);
      ambient = null;
    }
    if (name) {
      const buffer = await sample(name);
      if (ambient || wantedAmbience() !== name) return;
      if (buffer) {
        ambient = { name, ...voice(buffer, 0) };
        ambient.source.loop = true;
        ambient.source.start();
        ramp(ambient.gain.gain, EFFECT_LEVEL[name], 2.2);
      }
    }
    if (audible()) ramp(gain.gain, level(), 1.5);
  }

  /** 操作の瞬間に呼ばれる必要がある */
  function unlock() {
    if (!wanted || !blocked()) return;
    unlockedAt = performance.now();
    ctx.resume().catch(() => {});
    if (audible()) { play(); return; }
    // 映像が動いていないときのタップでは、音を出さずに再生の許可だけ得ておく
    el.play().then(() => { refused = false; if (!audible()) el.pause(); }, () => {}).then(notify);
  }
  try {
    if (wanted) setup();
  } catch (err) {
    console.warn('音を使えません', err);
    return null;
  }
  for (const type of ['pointerup', 'keydown']) window.addEventListener(type, unlock, { capture: true });

  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) { clearTimeout(stopTimer); el.pause(); ctx.suspend().catch(() => {}); }
    else { ctx.resume().catch(() => {}); play(); }
  });

  notify();

  return {
    /** 映像の冒頭に合わせて、1曲目の頭から */
    start() {
      started = true;
      active = true;
      if (el) cue(0);
      play(1.5);
    },
    toggle() {
      // 止められていた音が、このボタンを押した操作で鳴りはじめたところなら、そのまま鳴らす
      if (wanted && performance.now() - unlockedAt < 600) return;
      wanted = !wanted;
      try { localStorage.setItem(PREF_KEY, wanted ? 'on' : 'off'); } catch {}
      if (wanted) { setup(); play(); if (!audible()) unlock(); }
      else rest(0.4);
      notify();
    },
    /** 映像に合わせて止め、続きから鳴らす。最後まで見終えたときは静かに引く */
    setPlaying(value, ended = false) {
      if (value === active) return;
      active = value;
      if (value) play(); else rest(ended ? 6 : 0.35);
    },
    setSpeed(value) {
      rate = value;
      if (el) applyRate();
    },
    /** いまいる場所の環境音。なければ null */
    setPlace(name) {
      if (name === place) return;
      place = name;
      if (ctx) updateAmbience();
    },
    /** 上昇（rise）・降下（fall）の風切り音 */
    async whoosh(name) {
      if (!ctx || !audible() || blocked()) return;
      const buffer = await sample(name);
      if (!buffer || !audible()) return;
      const v = voice(buffer, EFFECT_LEVEL[name]);
      v.source.playbackRate.value = Math.sqrt(rate);
      v.source.onended = () => { if (gust === v) gust = null; };
      v.source.start();
      gust = v;
    }
  };
}
