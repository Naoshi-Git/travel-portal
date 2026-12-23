/* ==========================================================================
   Travel Portal Core — 空撮フィルムの再生
   - film : 冒頭から結びまでを続けて流す
   - solo : 選んだ1地点へ寄り、その場で旋回し続ける
   ========================================================================== */

import { smoother, turn, distanceM } from './geo.js';
import { blendCamera, hop } from './film.js';

const REJOIN_S = 3;
const JOIN_S = 2.2; // 離れた場所へ移るあいだ旅の時間は止め、着く直前のこの秒数で軌道に合流する

export function createPlayer({ engine, film, onChange, speed = 1 }) {
  let time = 0;
  let playing = false;
  let held = false;  // 画面に触れているあいだだけ止める
  let solo = null;   // 旋回を続ける地点の番号
  let extra = 0;     // solo で余分に回った角度
  let move = null;   // { plan, t } 離れた視点からの移動
  let rejoin = null; // { from, gap, turnS, t } 近い視点からの合流
  let cam = ahead(0);
  let frame = 0;
  let last = 0;
  let pace = 1;      // 実際の進む速さ。speed へ滑らかに近づける

  function chapter() { return film.chapterAt(time); }
  function spinRate(t) { return (film.at(t + 0.1).heading - film.at(t - 0.1).heading) / 0.2; }

  function holdAt() { return solo !== null ? film.stop(solo).middle : Infinity; }

  /** このまま s 秒進んだときの視点 */
  function ahead(s) {
    const hold = holdAt();
    const over = Math.max(0, time + s - Math.max(time, hold));
    const c = film.at(Math.min(time + s, Math.max(time, hold), film.duration));
    c.heading += extra + (over ? spinRate(hold) * over : 0);
    return c;
  }

  const differs = (a, b) => distanceM([a.lng, a.lat], [b.lng, b.lat]) > b.range * 0.02
    || Math.abs(a.range / b.range - 1) > 0.02 || Math.abs(turn(a.heading, b.heading)) > 1 || Math.abs(a.tilt - b.tilt) > 1;

  function emit() {
    const c = chapter();
    const index = solo ?? c.index;
    const s = c.kind === 'stop' ? (time - c.start) / (c.end - c.start) + Math.abs(extra) / 360 : 0;
    // 移動中（引いて寄るあいだ）の進み具合。旋回中は null
    const travel = move ? move.t / move.plan.seconds : c.kind === 'leg' ? (time - c.start) / (film.stop(c.index).start - c.start) : null;
    onChange({ travel, playing, solo: solo !== null, index, kind: c.kind, ended: time >= film.duration, within: s, sinceStart: time - c.start, moving: Boolean(move) });
  }

  function tick(now) {
    frame = 0;
    if (!playing || held) return;
    const real = Math.min(0.1, (now - last) / 1000); // 読み込みで止まっても場面を飛ばさない
    last = now;
    // 景色の読み込みが詰まっているあいだは、少しゆっくり進む
    pace += (speed * (1 - 0.4 * engine.backlog()) - pace) * Math.min(1, real / 0.9);
    const dt = real * pace;

    const hold = holdAt();
    const away = move && move.t < move.plan.seconds - JOIN_S;
    if (away) { /* 移動中 */ }
    else if (time < hold) time = Math.min(time + dt, hold, film.duration);
    else extra += spinRate(hold) * dt;
    let next = ahead(0);

    if (move) {
      move.t += dt;
      const u = move.t / move.plan.seconds;
      next = blendCamera(move.plan.at(u), next, smoother(1 - (move.plan.seconds - move.t) / JOIN_S));
      if (u >= 1) move = null;
    } else if (rejoin) {
      rejoin.t += dt;
      // 向きは、旋回の動きに乗せたまま、はじめのずれだけを少しずつ戻す
      const heading = next.heading + rejoin.gap * (1 - smoother(rejoin.t / rejoin.turnS));
      next = { ...blendCamera(rejoin.from, next, smoother(rejoin.t / REJOIN_S)), heading };
      if (rejoin.t >= Math.max(REJOIN_S, rejoin.turnS)) rejoin = null;
    }
    cam = next;
    engine.setCamera(cam);
    if (time >= film.duration) playing = false;
    emit();
    if (playing) frame = requestAnimationFrame(tick);
  }

  function run() {
    playing = true;
    last = performance.now();
    frame ||= requestAnimationFrame(tick);
    emit();
  }

  const here = () => ({ ...cam, ...(engine.getCamera() || {}) });

  /** いま見えている視点から、時刻 time の軌道へつなぐ */
  function connect() {
    const from = here();
    const to = ahead(0);
    const far = distanceM([from.lng, from.lat], [to.lng, to.lat]) > Math.max(from.range, to.range) * 1.2
      || Math.abs(Math.log(from.range / to.range)) > 1.6;
    move = null;
    rejoin = null;
    if (far) {
      move = { plan: hop(from, ahead(JOIN_S)), t: 0 };
    } else {
      const gap = turn(to.heading, from.heading);
      rejoin = { from, gap, turnS: Math.max(3, Math.abs(gap) / 10), t: 0 };
    }
  }

  function restart() {
    time = 0;
    solo = null;
    extra = 0;
    connect();
    run();
  }

  function visit(index, asSolo) {
    const c = film.stop(index);
    solo = asSolo ? index : null;
    extra = 0;
    time = c.start;
    connect();
    run();
  }

  const stops = film.chapters.filter((c) => c.kind === 'stop').length;

  return {
    play() {
      if (playing) return;
      if (time >= film.duration) { restart(); return; }
      if (time > 0 && differs(here(), cam)) connect();
      run();
    },
    pause() {
      if (!playing) return;
      playing = false;
      held = false;
      cancelAnimationFrame(frame);
      frame = 0;
      emit();
    },
    /** 触れているあいだは動きを止め、地図側の操作とぶつからないようにする */
    hold() {
      held = playing;
    },
    release() {
      if (!held) return;
      held = false;
      last = performance.now();
      frame ||= requestAnimationFrame(tick);
    },
    /** 旋回し続けている地点から、旅の続きへ戻る */
    resumeFilm() {
      solo = null;
      extra = 0;
      connect(); // 寄っている途中で押されても、離れた視点から急に飛ばない
      run();
    },
    restart,
    visit: (i) => visit(i, true),
    step(d) {
      const c = chapter();
      const at = solo ?? c.index;
      const i = c.kind === 'closing' ? (d < 0 ? stops - 1 : stops) : c.kind === 'opening' ? (d < 0 ? -1 : 0) : at + d;
      if (i >= 0 && i < stops) visit(i, solo !== null);
    },
    refresh: emit,
    setSpeed(value) { speed = value; },
    get playing() { return playing; },
  };
}
