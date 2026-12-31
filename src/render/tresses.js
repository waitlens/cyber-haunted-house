import * as T from 'three'
import { clamp } from '../level.js'

// Tapered ribbons in world space, from the sides of the lens to coils on
// the actual visitor. One indexed draw for the glossy locks and red threads.
const locks = 32,
  segments = 30
export function tresses(scene) {
  const count = locks * (segments + 1) * 2
  const positions = new T.BufferAttribute(new Float32Array(count * 3), 3)
  const color = new T.BufferAttribute(new Float32Array(count * 3), 3)
  const indices = []
  for (let n = 0; n < locks; n++) {
    for (let i = 0; i <= segments; i++) {
      const k = 2 * (n * (segments + 1) + i)
      const shine = 0.012 + 0.059 * Math.max(0, Math.sin(i * 0.97 + n)) ** 4
      color.setXYZ(k, shine, shine * 0.96, shine * 0.73)
      color.setXYZ(k + 1, 0.005, 0.005, 0.004)
      if (n % 11 === 0) color.setXYZ(k, 0.49, 0.069, 0.027)
      if (i < segments) indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', positions)
  geometry.setAttribute('color', color)
  geometry.setIndex(indices)
  const material = new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true })
  const hair = new T.Mesh(geometry, material)
  scene.add(hair)
  hair.frustumCulled = false
  hair.layers.set(1)
  const root = new T.Vector3(),
    end = new T.Vector3(),
    right = new T.Vector3(),
    mid = new T.Vector3()
  const scalp = [new T.Vector3(), new T.Vector3()]
  return {
    update(s, camera, resident) {
      hair.visible = !!s.hair && !s.hidden && !s.possession && !s.phase
      if (!hair.visible) return
      if (resident) {
        resident.joints.tressL.getWorldPosition(scalp[0])
        resident.joints.tressR.getWorldPosition(scalp[1])
      }
      const g = s.guests[s.hair.id - 1],
        life = s.hair.left
      const extend = clamp(Math.min((1.72 - life) * 3.9, life * 2.9), 0, 1)
      const t = s.time * 11
      for (let n = 0; n < locks; n++) {
        const side = n % 2 ? 1 : -1
        const theta = n * 7.37 + t * 0.27
        root.set(
          side * (0.244 + 0.045 * Math.sin(theta)) * camera.aspect,
          -0.07 + 0.14 * Math.cos(n * 3.72),
          -0.284
        )
        root.applyQuaternion(camera.quaternion).add(camera.position)
        if (resident) end.copy(scalp[n % 2])
        else end.set(g.x + 0.32 * Math.sin(theta), 0.52 + 0.92 * (n / locks), g.z + 0.26 * Math.cos(theta))
        right.set(1, 0.53 * Math.sin(theta), 0).applyQuaternion(camera.quaternion)
        for (let i = 0; i <= segments; i++) {
          // In visitor mode grow out from the animated scalp towards
          // the edges of the phone lens. Leave the centre readable.
          const reach = (extend * i) / segments
          const u = resident ? 1 - reach : reach
          const curl = (0.167 + 0.096 * Math.sin(theta)) * Math.sin(u * Math.PI)
          const twist = theta + t + u * 11
          mid.lerpVectors(root, end, u)
          mid.x += curl * Math.cos(twist)
          mid.y +=
            curl * Math.sin(twist) + (resident ? -0.37 * Math.sin(u * Math.PI) : Math.sin(u * 4.6) * 0.35)
          mid.z += curl * Math.sin(theta + u * 14)
          const coil = resident ? 0 : clamp((u - 0.69) * 3.26, 0, 1)
          mid.x += 0.329 * coil * Math.sin(26 * coil + n)
          mid.z += 0.323 * coil * Math.cos(26 * coil + n)
          const k = 2 * (n * (segments + 1) + i)
          const width =
            (n % 11 === 0 ? 0.004 : 0.014 + 0.006 * Math.sin(n * 37)) *
            Math.sin((i / segments) * 2.95 + 0.17) *
            extend
          positions.setXYZ(k, mid.x, mid.y, mid.z)
          positions.setXYZ(k + 1, mid.x + right.x * width, mid.y + right.y * width, mid.z + right.z * width)
        }
      }
      positions.needsUpdate = true
    },
    dispose() {
      geometry.dispose()
      material.dispose()
    },
  }
}
