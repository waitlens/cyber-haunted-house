// Optional large sample. Check each valid layout from both sides. With no
// interference from a human ghost the AI visitors must finish by themselves.
import assert from 'node:assert/strict'
import { ghosts, seededRandom } from '../src/cast.js'
import { createGame, update } from '../src/game.js'
import { onPlan, pointBlocked } from '../src/level.js'
import { team } from '../src/modes/shared.js'
import { crowdedLayout } from './layout-case.mjs'
import { commandsFor, playParty } from './party-input.mjs'

const count = Number(process.argv[2] ?? 100)
const first = Number(process.argv[3] ?? 0)
assert.ok(Number.isSafeInteger(count) && count > 0 && Number.isSafeInteger(first))
const names = Object.keys(ghosts)
const slowest = {}
for (let seed = first; seed < first + count; seed++) {
  const random = seededRandom(seed)
  const layout = crowdedLayout(seed, random)
  for (const mode of ['ritual', 'mischief', 'photo']) {
    for (const role of ['ghost', 'visitor']) {
      const ghostType = names[Math.floor(random() * names.length)]
      const s = createGame({ mode, role, seed, layout, ghostType })
      const r = s.round
      const held = new Set()
      const label = mode + '-' + role
      const id = seed + ' ' + label + ' ' + ghostType
      for (let i = 0; i < 30 * 110 && !s.finished; i++) {
        // Give the input driver the same fields as the recording snapshot.
        // Avoid cloning the whole layout on millions of frames.
        const input = playParty({
          mode,
          role,
          ghostType,
          phase: r.phase,
          result: r.result,
          puzzle: r.puzzle,
          clue: r.puzzle?.clue,
          signal: r.signal,
          objective: r.guidance,
          photo: r.photo,
          ghost: { ...r.spirit, onCeiling: r.spirit?.surface === 'ceiling' },
          player: s.player,
          visitor: { fainted: !!s.player.faint },
        })
        update(s, commandsFor(input, held), 1 / 30)
        s.outbox.length = 0
        for (const v of team(s)) {
          assert.ok(onPlan(v) && !pointBlocked(v, s.walkBlocks), id + ' collision at frame ' + i)
        }
      }
      assert.ok(s.finished, id + ' stalled on ' + r.guidance?.name)
      assert.equal(r.result.winner, mode === 'ritual' ? 'all' : 'visitor', id)
      slowest[label] = Math.max(slowest[label] ?? 0, Math.round(s.time))
    }
  }
  if ((seed - first + 1) % 10 === 0) console.log('Checked through seed', seed)
}
console.log(count * 6, 'party runs completed. Longest times in seconds', slowest)
