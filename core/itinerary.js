/* ==========================================================================
   Travel Portal Core — 予定表から「巡る順の地点リスト」を作る共通ロジック
   ブラウザ（2D 地図・3D フライト）と scripts/build-routes.mjs の両方で使う
   ========================================================================== */

export const legKey = (fromId, toId) => `${fromId}>${toId}`;

/** 選択中のコース（未選択なら先頭）で、各日の stops をつなげる */
function flattenStops(trip, courseMap = {}) {
  return (trip?.plan?.days || []).flatMap((day) => {
    const courses = day.courses || [];
    const course = courses.length ? courses.find((c) => c.id === courseMap[day.id]) || courses[0] : day;
    return (course.stops || []).map((stop) => ({ ...stop, dayLabel: day.label }));
  });
}

const transitText = (v) =>
  Array.isArray(v)
    ? v.map((x) => (typeof x === 'string' ? x : typeof x?.text === 'string' ? x.text : '').trim()).filter(Boolean).join(' → ')
    : (typeof v === 'string' ? v.trim() : '');

/**
 * 地点を初めて訪れる順に並べる。拠点の宿のように何度も戻る地点は最初の1回だけ残す。
 * 予定表に地点がなければ spots の並びをそのまま使う。
 */
export function buildTour(trip, courseMap = {}) {
  const spots = new Map((trip?.spots || []).map((s) => [s.id, s]));
  const seen = new Set();
  const tour = [];
  let transit = null;
  for (const stop of flattenStops(trip, courseMap)) {
    const spot = spots.get(stop.spotId);
    if (spot && !seen.has(spot.id)) {
      seen.add(spot.id);
      tour.push({
        spot,
        when: [stop.dayLabel, stop.time].filter(Boolean).join('  '),
        arriveBy: tour.length ? transit : null
      });
    }
    if (spot || tour.length) transit = { mode: stop.transitMode || 'car', text: transitText(stop.nextTransit) };
  }
  if (tour.length) return tour;
  return [...spots.values()].map((spot) => ({ spot, when: '', arriveBy: null }));
}

/** コースの全組み合わせに現れる区間を重複なしで列挙する（経路データの事前生成用） */
export function allLegs(trip) {
  const days = (trip?.plan?.days || []).filter((d) => d.courses?.length);
  let combos = [{}];
  for (const d of days) combos = combos.flatMap((c) => d.courses.map((x) => ({ ...c, [d.id]: x.id })));
  const legs = new Map();
  for (const combo of combos) {
    const tour = buildTour(trip, combo);
    for (let i = 1; i < tour.length; i++) {
      const key = legKey(tour[i - 1].spot.id, tour[i].spot.id);
      if (!legs.has(key)) legs.set(key, { key, from: tour[i - 1].spot, to: tour[i].spot, mode: tour[i].arriveBy?.mode || 'car' });
    }
  }
  return [...legs.values()];
}
