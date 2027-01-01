import { point, zone } from '../level.js'

// Only the three best, distinct reactions live in the simulation. These
// serializable records contain no pixels, audio handles or actor references.
export function moment(s, guest, reason, line, kind, weight) {
  const list = s.highlights
  const last = list.at(-1)
  if (last && s.time - last.time < 1.65) {
    if (last.weight >= weight) return
    list.pop()
  }
  const clip = {
    id: ++s.momentId,
    time: s.time,
    visitorId: guest.id ?? 0,
    name: guest.name ?? '你',
    room: zone(guest),
    position: point(guest),
    reason,
    line,
    kind,
    weight,
  }
  list.push(clip)
  if (list.length > 3) {
    // Prefer variety in causes and cast over four near-identical takes.
    const scores = list.map(
      (e, i) =>
        e.weight -
        list.slice(0, i).filter((x) => x.reason === e.reason).length * 2 -
        list.slice(0, i).filter((x) => x.visitorId === e.visitorId).length * 0.35
    )
    list.splice(scores.indexOf(Math.min(...scores)), 1)
  }
}
