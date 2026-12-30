import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js'
import { propTypes } from '../level.js'

const names = [
  'floor',
  'wall',
  'ceiling',
  'corner',
  'lamp',
  'cables',
  'sign',
  'tube',
  'doorframe',
  'window',
  'apartment',
  'notice',
  'door',
  'puppet',
  'monitor',
  'lantern',
  'prayers',
  'exhaust',
  'passage',
  ...Object.keys(propTypes),
  'phone',
  'grip',
  'claw',
  'visitor',
  'ghost',
]
const templates = new Map()
// Each LOD shares position, normal and material buffers with the GLB. Only its index changes.
// The simplifier operates in metres so small close-ups keep their silhouette.
const levels = new WeakMap()
function makeLevels(data, keep) {
  if (!MeshoptSimplifier.supported || data.index.count < 300) return
  const original = data.index.array
  const options = ['ErrorAbsolute', 'Prune', 'Permissive']
  const variants = [data]
  const { position, normal, radiance } = data.attributes
  // Even a one-pixel strip carries useful light and navigation cues from across a room.
  for (let i = 0; i < keep.length; i++) {
    if (radiance.getX(i) + radiance.getY(i) + radiance.getZ(i) > 0.12) keep[i] = 1
  }
  for (const error of [0.0021, 0.0087, 0.021]) {
    const [indices] = MeshoptSimplifier.simplifyWithAttributes(
      original,
      position.array,
      3,
      normal.array,
      3,
      [0.001, 0.001, 0.001],
      keep,
      Math.floor(original.length / 22) * 3,
      error,
      options
    )
    const last = variants.at(-1)
    if (indices.length > last.index.count * 0.95) variants.push(last)
    else {
      const variant = new T.BufferGeometry()
      for (const [k, a] of Object.entries(data.attributes)) variant.setAttribute(k, a)
      variant.setIndex(new T.BufferAttribute(indices, 1))
      variant.boundingSphere = data.boundingSphere
      variants.push(variant)
    }
  }
  levels.set(data, variants)
}
const glows = {
  fluorescent: [1.18, 1.23, 1.007],
  oldTube: [0.996, 0.942, 0.713],
  wick: [1.662, 0.879, 0.32],
  ember: [0.882, 0.199, 0.058],
  opal: [0.236, 0.278, 0.201],
  glowPaper: [0.499, 0.358, 0.191],
  screen: [0.053, 0.057, 0.046],
  viewfinder: [0.262, 0.27, 0.22],
  daybreak: [1.12, 1.15, 0.983],
}

// The GLBs share a weathering atlas. Pack all material groups of a rigid part
// into a single indexed draw, preserving per-face UVs and all animated pivots.
function pack(meshes, name) {
  const count = meshes.reduce((n, m) => n + m.geometry.attributes.position.count, 0)
  const indices = meshes.reduce((n, m) => n + m.geometry.index.count, 0)
  const data = new T.BufferGeometry()
  const pos = new Float32Array(count * 3),
    norm = new Float32Array(count * 3),
    uv = new Float32Array(count * 2)
  const face = new Uint8Array(count * 4),
    emission = new Uint8Array(count * 3)
  const index = count > 65535 ? new Uint32Array(indices) : new Uint16Array(indices)
  const keep = new Uint8Array(count)
  let v = 0,
    t = 0
  for (const m of meshes) {
    const { geometry: g, material: mat } = m
    const color = mat.color.clone().convertLinearToSRGB()
    const glow = glows[mat.name] ?? [0, 0, 0]
    const c = [color.r * 255, color.g * 255, color.b * 255, (1 - mat.roughness) * 196 + mat.metalness * 55]
    const e = glow.map(n => Math.round(n * 127))
    if (['sign', 'lantern', 'vent', 'altar'].includes(name) && ['chalk', 'ink', 'paper', 'gold'].includes(mat.name)) {
      keep.fill(1, v, v + g.attributes.position.count)
    }
    pos.set(g.attributes.position.array, v * 3)
    norm.set(g.attributes.normal.array, v * 3)
    uv.set(g.attributes.uv.array, v * 2)
    for (const id of g.index.array) index[t++] = v + id
    for (let j = 0; j < g.attributes.position.count; j++) {
      face.set(c, v * 4)
      emission.set(e, v * 3)
      v++
    }
  }
  data.setAttribute('position', new T.BufferAttribute(pos, 3))
  data.setAttribute('normal', new T.BufferAttribute(norm, 3))
  data.setAttribute('uv', new T.BufferAttribute(uv, 2))
  data.setAttribute('surface', new T.BufferAttribute(face, 4, true))
  data.setAttribute('radiance', new T.BufferAttribute(emission, 3, true))
  data.setIndex(new T.BufferAttribute(index, 1))
  data.computeBoundingSphere()
  makeLevels(data, keep)
  return data
}
function convert(obj, name) {
  // GLTFLoader expands a multi-material mesh into unnamed primitives. A
  // single-material joint (e.g. the skirt) may itself be a Mesh with children.
  const primitive = child => child.isMesh && !child.userData.name
  const m = obj.isMesh ? [obj] : obj.children.filter(primitive)
  const node = m.length ? new T.Mesh(pack(m, name), null) : new T.Group()
  node.name = obj.name
  node.position.copy(obj.position)
  node.quaternion.copy(obj.quaternion)
  node.scale.copy(obj.scale)
  for (const c of obj.children) if (!primitive(c)) node.add(convert(c, name))
  return node
}
export let surfaceMap
async function loadSurfaces() {
  if (surfaceMap) return
  const map = await new T.TextureLoader().loadAsync(import.meta.env.BASE_URL + 'art/surfaces.webp')
  // UV origin is glTF's top left. The shader works in graded display values.
  map.flipY = false
  map.minFilter = T.LinearMipmapNearestFilter
  surfaceMap = map
}
export async function loadModels(onProgress) {
  const loader = new GLTFLoader()
  await Promise.all([MeshoptSimplifier.ready, loadSurfaces()])
  let done = 0
  await Promise.all(
    names.map(async name => {
      if (!templates.has(name)) {
        const { scene } = await loader.loadAsync(import.meta.env.BASE_URL + 'models/' + name + '.glb')
        templates.set(name, convert(scene.children[0], name))
      }
      onProgress?.(++done, names.length)
    })
  )
}
export function model(name, material) {
  const root = templates.get(name).clone()
  const joints = {},
    meshes = []
  root.traverse(node => {
    joints[node.name] = node
    if (node.isMesh) {
      node.material = material
      const lod = levels.get(node.geometry)
      if (lod) meshes.push({ node, lod })
    }
  })
  root.joints = joints
  let current = 0
  root.detail = level => {
    if (current === level) return
    for (const { node, lod } of meshes) node.geometry = lod[level]
    current = level
  }
  return root
}
