import { dir, gates, point, propTypes, TRAPS, zones } from './level.js'
import { fearText, reactions } from './guests.js'

// Dev-only. Freeze only newly allocated objects, never any simulation,
// navigation, input or Three.js object. Capturing two frames is independent.
export function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const v of Object.values(value)) freeze(v)
    Object.freeze(value)
  }
  return value
}

function guestInfo(g, speech) {
  return {
    ...point(g),
    id: g.id,
    y: g.y,
    departing: g.departing,
    name: g.name,
    ...partyInfo(g),
    model: g.role.model,
    d: g.d,
    angle: g.angle,
    stride: g.stride,
    speed: g.speed,
    state: g.state,
    reaction: reactions[g.state],
    timer: g.timer,
    immune: g.immune,
    look: g.look,
    fear: g.fear,
    mood: fearText(g),
    heart: g.heart,
    hiding: g.state === 'hide',
    separated: g.separated,
    investigating: g.state === 'search',
    retreating: g.state === 'retreat',
    fooled: !!g.fooled,
    next: g.next,
    calling: speech?.id === g.id,
    frozen: g.state === 'freeze',
    steady: g.steady,
    goal: g.path.length ? point(g.path.at(-1)) : null,
  }
}

function partyInfo(g) {
  return {
    fainted: !!g.faint,
    faintLeft: g.faint ?? 0,
    recovery: g.recovery ?? 0,
    cry: g.cry || null,
    helped: g.helped ?? 0,
    aiding: g.aiding ?? 0,
    aim: g.aim ?? 0,
  }
}

function hostInfo(h) {
  if (!h) return null
  return {
    id: h.id,
    kind: h.kind,
    name: h.name,
    ...point(h),
    y: h.y,
    room: h.room,
    roomName: zones[h.room],
    mobile: h.mobile,
    angle: h.angle ?? (h.prop ? dir(h.prop) : h.kind === 'door' ? dir(gates[h.index]) : null),
  }
}

function playerPose(s) {
  if (s.phase) return 'phase'
  if (s.possession) return 'possess'
  if (s.hidden) return 'hidden'
  if (s.disguised) return 'disguise'
  if (s.strike) return 'strike'
  if (s.hair) return 'hair'
  if (s.frenzy) return 'rattle'
  return s.moving ? 'move' : 'idle'
}

function subject(sim, engine) {
  const { player: p, hunter: ai, possession: h, ghostType: type, surface, phase, hidden } = sim
  const decoy = !!ai.roam?.disguised
  const rig = decoy ? engine.characters?.decoy : engine.characters?.figure
  let loc,
    pose,
    side = surface
  const farewell = sim.round?.phase === 'ceremony' || sim.round?.puzzle?.ceremony > 0
  if (farewell && rig) {
    const { x, y, z } = rig.position
    loc = { x, y, z, yaw: rig.rotation.y - Math.PI, pitch: rig.rotation.x, roll: rig.rotation.z }
    pose = rig.visible ? 'farewell' : 'departed'
    side = 'floor'
  } else if (sim.asGhost) {
    loc = { ...p }
    pose = playerPose(sim)
  } else if (sim.round) {
    const spirit = sim.round.spirit
    side = spirit.surface
    pose = h ? 'possess' : spirit.pose
    loc = {
      ...point(spirit),
      y: side === 'ceiling' ? 3.41 : 0,
      yaw: spirit.angle - Math.PI,
      pitch: 0,
      roll: 0,
    }
  } else if (rig?.visible) {
    const { x, y, z } = rig.position
    loc = { x, y, z, yaw: rig.rotation.y - Math.PI, pitch: rig.rotation.x, roll: rig.rotation.z }
    side = ai.roam?.surface ?? 'floor'
    pose = sim.ambush ? 'ambush' : ai.roam ? 'roam' : (sim.apparition?.kind ?? 'revealed')
  } else {
    // A waiting shadow is not yet visible. Between actions an absent
    // resident has no position. Never invent a position along the route.
    const spot = h ?? ai.roam ?? sim.apparition ?? ai.target
    const angle =
      spot?.angle ?? (h ? (hostInfo(h).angle ?? h.view.yaw + Math.PI) : ai.target ? dir(ai.target) : Math.PI)
    loc = spot
      ? { ...point(spot), y: spot.y ?? 0, yaw: angle - Math.PI, pitch: 0, roll: 0 }
      : { x: null, y: null, z: null, yaw: null, pitch: null, roll: null }
    pose = h ? 'possess' : ai.roam ? 'roam' : sim.apparition ? 'waiting' : ai.target ? 'hidden' : 'absent'
    side = ai.roam?.surface ?? 'floor'
  }
  return {
    type,
    model: sim.ghost.model,
    appearance: decoy || sim.disguised ? 'doll' : sim.ghost.model,
    ...loc,
    pose: sim.round?.photo?.freeze ? 'frozen' : decoy ? 'disguise' : pose,
    surface: side,
    onWall: side === 'wall',
    onCeiling: side === 'ceiling',
    phasing: !!phase,
    hidden: sim.asGhost ? hidden : pose === 'hidden' ? (ai.target?.id ?? null) : null,
    phase: phase && {
      from: point(phase.from),
      to: point(phase.to),
      barrier: phase.to.barrier,
      elapsed: phase.elapsed,
      duration: phase.duration,
    },
    strike: sim.strike,
    wallHeight: sim.wall?.height ?? null,
    disguised: sim.disguised || decoy,
    frenzy: sim.frenzy,
    hair: sim.hair && { id: sim.hair.id, left: sim.hair.left },
    moving: sim.asGhost ? sim.moving && !h : !!ai.roam?.path?.length && !decoy,
    visible: farewell
      ? !!rig?.visible
      : (sim.round?.photo?.visible ??
        sim.round?.spirit?.visible ??
        (sim.asGhost && sim.round ? !(sim.hidden || sim.disguised || sim.phase || h) : !!rig?.visible)),
    frozen: !!sim.round?.photo?.freeze,
    freezeLeft: sim.round?.photo?.freeze ?? 0,
    exposed: sim.round?.photo?.exposed ?? 0,
  }
}

export function snapshot(view, sim, engine) {
  if (!sim) return Object.freeze({ view })
  const { player: p, ambush, mode, time, route, hidden, progress, hunter: ai, possession: h } = sim
  const { position, rotation, fov, aspect } = engine.camera
  const visitors = sim.asGhost
    ? sim.guests.map((g) => guestInfo(g, sim.speech))
    : [
        {
          id: 0,
          name: '你',
          y: p.y,
          ...point(p),
          angle: p.yaw + Math.PI,
          d: progress,
          state: sim.round
            ? p.state
            : sim.ending
              ? 'leave'
              : ambush
                ? 'startled'
                : sim.scan
                  ? 'scan'
                  : sim.moving
                    ? 'walk'
                    : 'wait',
          ...partyInfo(p),
          immune: p.immune ?? 0,
          heart: sim.heart,
          fear: sim.fear,
          speed: sim.speed,
          stride: sim.stride,
          hiding: false,
          separated: false,
          calling: sim.speech?.id === 0,
          mood: fearText(sim),
        },
        ...sim.guests.map((g) => guestInfo(g, sim.speech)),
      ]
  const r = sim.round
  const goals = r?.puzzle ? r.items.slice(0, 3) : (r?.items ?? [])
  // Clone once at the boundary, including nested props and any future
  // command data, before freezing. Reading must never freeze live state.
  const data = {
    view,
    mode: r?.kind ?? mode,
    gameMode: sim.gameMode,
    role: mode,
    phase: r?.phase ?? (sim.ending ? 'result' : 'explore'),
    ticks: sim.ticks ?? 0,
    duration: r?.duration ?? null,
    remaining: r?.remaining ?? null,
    puzzle: r?.puzzle ?? null,
    clue: r?.puzzle?.clue ?? null,
    signal: r?.signal ?? null,
    items: r?.items ?? [],
    collected: goals.filter((item) => typeof item.holder === 'number' || item.holder === 'altar').length,
    collectionGoal: goals.length,
    photo: r?.photo ?? null,
    trick: r?.trick ?? null,
    objective: r?.guidance ?? null,
    rescues: r?.rescues ?? 0,
    result: r?.result ?? null,
    highlights: sim.highlights,
    withFriends: sim.withFriends,
    time,
    frame: engine.frame,
    seed: sim.seed,
    hidden,
    progress,
    length: route.length,
    player: { ...p },
    ghostType: sim.ghostType,
    ghost: subject(sim, engine),
    visitors,
    visitor: visitors[0],
    trackedId: sim.tracked?.id ?? null,
    subjectId: sim.asGhost && !sim.ending ? sim.subject.id : null,
    camera: {
      ...point(position),
      y: position.y,
      pitch: rotation.x,
      yaw: rotation.y,
      roll: rotation.z,
      fov,
      aspect,
    },
    possession: h && {
      ...hostInfo(h),
      age: h.age,
      action: h.last,
      pulse: h.pulse,
      firstPerson: !!h.firstPerson,
      turning: !!h.turnHead && h.pulse > 1.4,
      view: { ...h.view },
    },
    target: hostInfo(sim.chosenHost),
    targets: sim.candidates.map(hostInfo),
    canHide: sim.canHide?.id ?? null,
    apparition: sim.apparition && { ...sim.apparition },
    sound: sim.soundSource && { ...sim.soundSource },
    speech: sim.speech && { ...sim.speech },
    lamp: sim.lamp,
    focus: sim.focus,
    heart: sim.heart,
    fear: sim.fear,
    selectedSound: sim.soundIndex + 5,
    guidance: sim.guidance,
    notice: sim.noticeLeft ? sim.notice : null,
    cooldowns: {
      ...sim.cooldowns,
      call: Math.max(0, sim.callAt - sim.time),
      warp: sim.warp,
      scare: sim.cool,
      host: !h
        ? null
        : h.mobile
          ? { action: h.pulse }
          : h.kind === 'door'
            ? { slam: sim.gateTimers[h.index].slamCool, lock: sim.gateTimers[h.index].lockCool }
            : { action: h.kind === 'lamp' || h.kind === 'strobe' ? sim.rooms[h.room].cool : h.prop.cool },
      traps: Object.fromEntries(TRAPS.map((k) => [k, sim.remote(k)?.cool ?? null])),
    },
    doors: [...sim.gateOpen],
    gateStates: sim.gateTimers.map((t) => ({ ...t })),
    rooms: sim.rooms.map((r) => ({ ...r })),
    ambush: ambush && {
      elapsed: ambush.elapsed,
      crawl: ambush.crawl,
      source: ambush.item?.id,
      strategy: ambush.strategy,
      duration: ambush.duration,
      hesitant: ambush.hesitant,
    },
    hunter: {
      phase: ai.phase,
      target: ai.target?.id ?? null,
      inspections: ai.inspections,
      strategy: ai.strategy,
      lastAction: ai.lastAction,
      roaming: !!ai.roam,
    },
    props: sim.props.map(({ id, kind, x, z, turn, open, active, reveal, used, cool }) => ({
      id,
      kind,
      x,
      z,
      turn,
      open,
      active,
      reveal,
      used,
      cool,
      type: propTypes[kind].type,
    })),
    moving: sim.moving,
    nearExit: sim.nearExit,
    ending: sim.ending,
    scan: sim.scan?.id ?? null,
    scanAmount: sim.scanAmount,
    layout: sim.layout,
    route: route.points.map(point),
  }
  return freeze(structuredClone(data))
}
