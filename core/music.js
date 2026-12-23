/* ==========================================================================
   Travel Portal Core — 空撮の音楽
   ブラウザは操作のない音を止めるため、最初のタップやキー操作でも鳴らしはじめる
   ========================================================================== */

const PREF_KEY = 'tp_music';
const LEVEL = 0.6;

/** 音を出せない環境では null を返す（映像はそのまま続ける） */
export function createMusic(src, onChange) {
  if (!src || !(window.AudioContext || window.webkitAudioContext)) return null;
  let wanted = true;
  try { wanted = localStorage.getItem(PREF_KEY) !== 'off'; } catch {}
  let started = false; // 映像が始まっている
  let resting = false; // 映像が終わっている
  let el = null;
  let ctx = null;
  let gain = null;
  let stopTimer = 0;
  let unlockedAt = -Infinity;
  let refused = false; // 再生が拒まれ、操作を待っている

  function setup() {
    if (el) return;
    // iPhone では audio.volume を変えられないため、音量は Web Audio で動かす
    const Ctx = window.AudioContext || window.webkitAudioContext;
    ctx = new Ctx();
    el = new Audio(src);
    el.loop = true;
    el.preload = 'auto';
    gain = ctx.createGain();
    gain.gain.value = 0;
    ctx.createMediaElementSource(el).connect(gain).connect(ctx.destination);
    ctx.addEventListener('statechange', notify);
  }

  const blocked = () => Boolean(ctx) && (ctx.state !== 'running' || refused);
  const notify = () => onChange({ on: wanted, needsTap: wanted && blocked() });

  function fade(to, seconds) {
    const now = ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(to, now + seconds);
  }

  function play() {
    if (!wanted || !started || resting || document.hidden) return;
    clearTimeout(stopTimer);
    setup();
    ctx.resume().catch(() => {});
    el.play().then(() => { refused = false; if (wanted && !resting) fade(LEVEL, 1.5); }, (err) => { refused = err.name === 'NotAllowedError'; }).then(notify);
  }

  function rest(seconds) {
    if (!el) return;
    clearTimeout(stopTimer);
    fade(0, seconds);
    stopTimer = setTimeout(() => el.pause(), seconds * 1000 + 50);
  }

  /** 操作の瞬間に呼ばれる必要がある */
  function unlock() {
    if (!wanted || !blocked()) return;
    unlockedAt = performance.now();
    ctx.resume().catch(() => {});
    if (started) { play(); return; }
    // 読み込み中のタップでは、音を出さずに再生の許可だけ得ておく
    el.play().then(() => { refused = false; if (!started) el.pause(); }, () => {}).then(notify);
  }
  try {
    if (wanted) setup();
  } catch (err) {
    console.warn('音楽を使えません', err);
    return null;
  }
  for (const type of ['pointerup', 'keydown']) window.addEventListener(type, unlock, { capture: true });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (el) { clearTimeout(stopTimer); el.pause(); } }
    else play();
  });

  notify();

  return {
    /** 映像の冒頭に合わせて、曲の頭から */
    start() {
      started = true;
      resting = false;
      if (el) el.currentTime = 0;
      play();
    },
    toggle() {
      // 止められていた音が、このボタンを押した操作で鳴りはじめたところなら、そのまま鳴らす
      if (wanted && performance.now() - unlockedAt < 600) return;
      wanted = !wanted;
      try { localStorage.setItem(PREF_KEY, wanted ? 'on' : 'off'); } catch {}
      if (wanted) { setup(); play(); if (!started) unlock(); }
      else rest(0.4);
      notify();
    },
    /** 映像の終わりに合わせて静かに引く。続きを見はじめたら戻す */
    setResting(value) {
      if (value === resting) return;
      resting = value;
      if (value) rest(6); else play();
    }
  };
}
