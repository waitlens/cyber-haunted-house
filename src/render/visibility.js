// Cheap, conservative 2D visibility for rooms separated by full-height walls.
// A box is hidden only if its entire footprint falls behind the same solid span.
function shadow(screens, x, z, wall, low, high, swap) {
  const delta = wall - x
  if (Math.abs(delta) < 0.015) return
  const sign = delta > 0 ? 1 : -1
  const lo = (low - z) / Math.abs(delta),
    hi = (high - z) / Math.abs(delta)
  screens.push({ swap, x, z, sign, near: Math.abs(delta), lo, hi })
}
function covers(s, x0, x1, z0, z1) {
  const near = s.sign > 0 ? x0 - s.x : s.x - x1
  if (near <= s.near) return false
  const far = s.sign > 0 ? x1 - s.x : s.x - x0
  return z0 - s.z > s.lo * (s.lo > 0 ? far : near) && z1 - s.z < s.hi * (s.hi > 0 ? near : far)
}
export function sightTest(camera, blocks, far) {
  const { x, z } = camera.position
  const yaw = camera.rotation.y,
    pitch = camera.rotation.x
  const s = Math.sin(yaw),
    c = Math.cos(yaw)
  const vertical = Math.tan((camera.fov * Math.PI) / 360)
  const roll = camera.rotation.z || 0
  const width = vertical * camera.aspect
  // A rolled or upside-down lens projects both frustum axes onto the plan.
  const halfWidth = width * Math.abs(Math.cos(roll)) + vertical * Math.abs(Math.sin(roll)) + 0.127
  const halfHeight = vertical * Math.abs(Math.cos(roll)) + width * Math.abs(Math.sin(roll))
  const depth = Math.cos(pitch) - (halfHeight + 0.086) * Math.abs(Math.sin(pitch))
  const edges = [-1, 1].map((k) => [-s * halfWidth + k * c * depth, -c * halfWidth - k * s * depth])
  const screens = []
  for (const b of blocks) {
    if (x < b.left - far || x > b.right + far || z < b.top - far || z > b.bottom + far) continue
    if (x < b.left || x > b.right) shadow(screens, x, z, x < b.left ? b.right : b.left, b.top, b.bottom, false)
    if (z < b.top || z > b.bottom) shadow(screens, z, x, z < b.top ? b.bottom : b.top, b.left, b.right, true)
  }
  return (b) => {
    if (depth > 0.04) {
      for (const [a, d] of edges) {
        if (a * ((a > 0 ? b.right : b.left) - x) + d * ((d > 0 ? b.bottom : b.top) - z) < -0.06) return false
      }
    }
    for (const s of screens) {
      if (s.swap ? covers(s, b.top, b.bottom, b.left, b.right) : covers(s, b.left, b.right, b.top, b.bottom))
        return false
    }
    return true
  }
}
