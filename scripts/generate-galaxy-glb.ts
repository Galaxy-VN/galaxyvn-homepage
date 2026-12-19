/**
 * Generates `public/galaxy.glb` — a low-poly ringed planet diorama for the
 * homepage hero. Everything is built procedurally with zero dependencies and
 * written as a self-contained glTF 2.0 binary (no textures, no extensions).
 *
 * The palette follows the site's dark / teal / pink theme. Flat-shaded faces
 * carry baked vertex colours, while the scene's PBR materials pick up the
 * lights configured in `components/voxel-block.tsx`.
 *
 * Run with: npm run generate:galaxy
 */

import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type Vec3 = [number, number, number]
type RGB = [number, number, number]
type Quat = [number, number, number, number]

interface PrimitiveData {
    material: number
    positions: number[]
    normals: number[]
    colors: number[]
}

interface BuiltPart {
    name: string
    primitives: PrimitiveData[]
    translation?: Vec3
    rotation?: Quat
}

interface GltfAccessor {
    bufferView: number
    componentType: number
    normalized?: boolean
    count: number
    type: 'SCALAR' | 'VEC3' | 'VEC4'
    min?: number[]
    max?: number[]
}

interface GltfBufferView {
    buffer: number
    byteOffset: number
    byteLength: number
    target?: number
}

interface GltfPrimitive {
    attributes: Record<string, number>
    material: number
    mode: number
}

interface GltfMesh {
    name: string
    primitives: GltfPrimitive[]
}

interface GltfNode {
    name: string
    mesh: number
    translation?: Vec3
    rotation?: Quat
}

interface GltfMaterial {
    name: string
    pbrMetallicRoughness: {
        baseColorFactor: number[]
        metallicFactor: number
        roughnessFactor: number
    }
    emissiveFactor?: number[]
    doubleSided?: boolean
}

// ---------------------------------------------------------------------------
// Math and colour helpers
// ---------------------------------------------------------------------------

const TAU = Math.PI * 2

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value))
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const scaleVec = (v: Vec3, factor: number): Vec3 => [v[0] * factor, v[1] * factor, v[2] * factor]
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec3, b: Vec3): Vec3 => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
]
const normalize = (v: Vec3): Vec3 => {
    const length = Math.hypot(v[0], v[1], v[2]) || 1
    return [v[0] / length, v[1] / length, v[2] / length]
}

/** glTF colours are linear; the palette below is authored in sRGB hex. */
const srgbToLinear = (channel: number): number =>
    channel <= 0.04045 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4)

const hex = (value: string): RGB => {
    const n = Number.parseInt(value.replace('#', ''), 16)
    return [
        srgbToLinear(((n >> 16) & 255) / 255),
        srgbToLinear(((n >> 8) & 255) / 255),
        srgbToLinear((n & 255) / 255),
    ]
}

const shade = (color: RGB, factor: number): RGB => [
    clamp01(color[0] * factor),
    clamp01(color[1] * factor),
    clamp01(color[2] * factor),
]

/** Deterministic pseudo-random value in [0, 1) for hand-painted variation. */
const hash = (value: number): number => {
    const x = Math.sin(value * 127.1 + 311.7) * 43758.5453
    return x - Math.floor(x)
}

// ---------------------------------------------------------------------------
// Palette and material slots
// ---------------------------------------------------------------------------

const PALETTE = {
    planetPole: '#2b2166',
    planetLight: '#c7b4ff',
    planetPink: '#ff63c3',
    planetViolet: '#8d6bff',
    planetTeal: '#88ccca',
    planetBlue: '#5b3fd8',
    planetIndigo: '#45309c',
    planetDeep: '#33237a',
    ringPink: '#ff63c3',
    ringLavender: '#b79cff',
    ringTeal: '#88ccca',
    ringViolet: '#7a5cff',
    moon: '#ffe6b0',
    moonCrater: '#c9a96b',
    starPink: '#ff63c3',
    starTeal: '#88ccca',
    starGold: '#ffd27a',
    starLavender: '#b79cff',
} as const

const MATERIAL = {
    Planet: 0,
    Ring: 1,
    Moon: 2,
    StarPink: 3,
    StarTeal: 4,
    StarGold: 5,
    StarLavender: 6,
} as const

// ---------------------------------------------------------------------------
// Primitive builders
// ---------------------------------------------------------------------------

function pushTriangle(
    primitive: PrimitiveData,
    a: Vec3,
    b: Vec3,
    c: Vec3,
    normal: Vec3,
    color: RGB
): void {
    const red = Math.round(clamp01(color[0]) * 255)
    const green = Math.round(clamp01(color[1]) * 255)
    const blue = Math.round(clamp01(color[2]) * 255)
    for (const point of [a, b, c]) {
        primitive.positions.push(point[0], point[1], point[2])
        primitive.normals.push(normal[0], normal[1], normal[2])
        primitive.colors.push(red, green, blue, 255)
    }
}

function triangleNormal(a: Vec3, b: Vec3, c: Vec3): Vec3 {
    return normalize(cross(sub(b, a), sub(c, a)))
}

/** Normalised icosahedron vertices (PHI based, radius 1). */
const ICOSAHEDRON_VERTICES: Vec3[] = [
    [-1, (1 + Math.sqrt(5)) / 2, 0],
    [1, (1 + Math.sqrt(5)) / 2, 0],
    [-1, -(1 + Math.sqrt(5)) / 2, 0],
    [1, -(1 + Math.sqrt(5)) / 2, 0],
    [0, -1, (1 + Math.sqrt(5)) / 2],
    [0, 1, (1 + Math.sqrt(5)) / 2],
    [0, -1, -(1 + Math.sqrt(5)) / 2],
    [0, 1, -(1 + Math.sqrt(5)) / 2],
    [(1 + Math.sqrt(5)) / 2, 0, -1],
    [(1 + Math.sqrt(5)) / 2, 0, 1],
    [-(1 + Math.sqrt(5)) / 2, 0, -1],
    [-(1 + Math.sqrt(5)) / 2, 0, 1],
]

const ICOSAHEDRON_FACES: [number, number, number][] = [
    [0, 11, 5],
    [0, 5, 1],
    [0, 1, 7],
    [0, 7, 10],
    [0, 10, 11],
    [1, 5, 9],
    [5, 11, 4],
    [11, 10, 2],
    [10, 7, 6],
    [7, 1, 8],
    [3, 9, 4],
    [3, 4, 2],
    [3, 2, 6],
    [3, 6, 8],
    [3, 8, 9],
    [4, 9, 5],
    [2, 4, 11],
    [6, 2, 10],
    [8, 6, 7],
    [9, 8, 1],
]

/**
 * Subdivided icosphere as a flat list of unit-sphere triangles. `subdivisions`
 * of 1 gives 80 faces, 2 gives 320 faces.
 */
function icosphereFaces(subdivisions: number): Array<{ a: Vec3; b: Vec3; c: Vec3 }> {
    const vertices: Vec3[] = ICOSAHEDRON_VERTICES.map((v) => normalize(v))
    let faces: [number, number, number][] = ICOSAHEDRON_FACES.map(([a, b, c]) => {
        // Keep the base icosahedron consistently wound counter-clockwise
        // when viewed from outside, regardless of the vertex table used above.
        const outward = dot(
            cross(sub(vertices[b], vertices[a]), sub(vertices[c], vertices[a])),
            add(add(vertices[a], vertices[b]), vertices[c])
        )
        return outward < 0 ? [a, c, b] : [a, b, c]
    })

    for (let step = 0; step < subdivisions; step += 1) {
        const midpoints = new Map<string, number>()
        const midpoint = (i: number, j: number): number => {
            const key = i < j ? `${i}:${j}` : `${j}:${i}`
            const cached = midpoints.get(key)
            if (cached !== undefined) {
                return cached
            }
            const a = vertices[i]
            const b = vertices[j]
            vertices.push(normalize([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]))
            const index = vertices.length - 1
            midpoints.set(key, index)
            return index
        }

        const next: [number, number, number][] = []
        for (const [ia, ib, ic] of faces) {
            const ab = midpoint(ia, ib)
            const bc = midpoint(ib, ic)
            const ca = midpoint(ic, ia)
            next.push([ia, ab, ca], [ib, bc, ab], [ic, ca, bc], [ab, bc, ca])
        }
        faces = next
    }

    return faces.map(([ia, ib, ic]) => ({ a: vertices[ia], b: vertices[ib], c: vertices[ic] }))
}

/** Wavy horizontal cloud bands, written in linear RGB. */
function planetColor(direction: Vec3): RGB {
    const longitude = Math.atan2(direction[2], direction[0])
    const latitude =
        direction[1] + 0.05 * Math.sin(longitude * 3 + 0.6) + 0.022 * Math.sin(longitude * 7 - 0.4)

    if (latitude > 0.84) return hex(PALETTE.planetPole)
    if (latitude > 0.62) return hex(PALETTE.planetLight)
    if (latitude > 0.44) return hex(PALETTE.planetPink)
    if (latitude > 0.24) return hex(PALETTE.planetViolet)
    if (latitude > 0.1) return hex(PALETTE.planetTeal)
    if (latitude > -0.12) return hex(PALETTE.planetBlue)
    if (latitude > -0.38) return hex(PALETTE.planetIndigo)
    if (latitude > -0.64) return hex(PALETTE.planetDeep)
    return hex(PALETTE.planetPole)
}

/** Flat-shaded, vertex-coloured gas giant (radius 1.3). */
function buildPlanet(): PrimitiveData {
    const primitive: PrimitiveData = {
        material: MATERIAL.Planet,
        positions: [],
        normals: [],
        colors: [],
    }
    const radius = 1.3

    icosphereFaces(2).forEach((face, index) => {
        let a = scaleVec(face.a, radius)
        let b = scaleVec(face.b, radius)
        let c = scaleVec(face.c, radius)
        const center = scaleVec(add(add(a, b), c), 1 / 3)
        let normal = triangleNormal(a, b, c)
        if (dot(normal, center) < 0) {
            ;[b, c] = [c, b]
            normal = triangleNormal(a, b, c)
        }
        const color = shade(planetColor(normalize(center)), 0.94 + 0.1 * hash(index))
        pushTriangle(primitive, a, b, c, normal, color)
    })

    return primitive
}

/** A flat, double-sided ring made of four concentric bands with a real gap. */
function buildRing(): PrimitiveData {
    const primitive: PrimitiveData = {
        material: MATERIAL.Ring,
        positions: [],
        normals: [],
        colors: [],
    }
    const bands: Array<{ inner: number; outer: number; color: RGB }> = [
        { inner: 1.68, outer: 1.88, color: hex(PALETTE.ringPink) },
        { inner: 2.04, outer: 2.22, color: hex(PALETTE.ringLavender) },
        { inner: 2.22, outer: 2.44, color: hex(PALETTE.ringTeal) },
        { inner: 2.44, outer: 2.6, color: hex(PALETTE.ringViolet) },
    ]
    const segments = 72
    const normal: Vec3 = [0, 1, 0]
    const point = (radius: number, angle: number): Vec3 => [
        Math.cos(angle) * radius,
        0,
        Math.sin(angle) * radius,
    ]

    bands.forEach((band, bandIndex) => {
        for (let segment = 0; segment < segments; segment += 1) {
            const angle0 = (segment / segments) * TAU
            const angle1 = ((segment + 1) / segments) * TAU
            const inner0 = point(band.inner, angle0)
            const inner1 = point(band.inner, angle1)
            const outer0 = point(band.outer, angle0)
            const outer1 = point(band.outer, angle1)
            const shimmer = 0.94 + 0.08 * (0.5 + 0.5 * Math.sin(angle0 * 3 + bandIndex * 1.9))
            const color = shade(band.color, shimmer)

            pushTriangle(primitive, inner0, inner1, outer0, normal, color)
            pushTriangle(primitive, outer0, inner1, outer1, normal, color)
        }
    })

    return primitive
}

/** A small pockmarked moon (radius 0.24). */
function buildMoon(): PrimitiveData {
    const primitive: PrimitiveData = {
        material: MATERIAL.Moon,
        positions: [],
        normals: [],
        colors: [],
    }
    const radius = 0.24
    const light = hex(PALETTE.moon)
    const crater = hex(PALETTE.moonCrater)

    icosphereFaces(1).forEach((face, index) => {
        let a = scaleVec(face.a, radius)
        let b = scaleVec(face.b, radius)
        let c = scaleVec(face.c, radius)
        const center = scaleVec(add(add(a, b), c), 1 / 3)
        let normal = triangleNormal(a, b, c)
        if (dot(normal, center) < 0) {
            ;[b, c] = [c, b]
            normal = triangleNormal(a, b, c)
        }
        const color = hash(index * 3 + 7) > 0.68 ? crater : light
        pushTriangle(primitive, a, b, c, normal, color)
    })

    return primitive
}

/** Elongated octahedron sparkle; the material's emissive factor makes it glow. */
function buildSparkle(size: number, material: number): PrimitiveData {
    const primitive: PrimitiveData = {
        material,
        positions: [],
        normals: [],
        colors: [],
    }
    const x = size * 0.62
    const y = size
    const z = size * 0.62
    const vertices: Vec3[] = [
        [x, 0, 0],
        [-x, 0, 0],
        [0, y, 0],
        [0, -y, 0],
        [0, 0, z],
        [0, 0, -z],
    ]
    const faces: [number, number, number][] = [
        [0, 2, 4],
        [4, 2, 1],
        [1, 2, 5],
        [5, 2, 0],
        [4, 3, 0],
        [1, 3, 4],
        [5, 3, 1],
        [0, 3, 5],
    ]
    const white = hex('#ffffff')

    for (const [ia, ib, ic] of faces) {
        const a = vertices[ia]
        const b = vertices[ib]
        const c = vertices[ic]
        pushTriangle(primitive, a, b, c, triangleNormal(a, b, c), white)
    }

    return primitive
}

// ---------------------------------------------------------------------------
// Scene description
// ---------------------------------------------------------------------------

interface SparkleSpec {
    name: string
    material: number
    position: Vec3
    size: number
}

const SPARKLES: SparkleSpec[] = [
    { name: 'SparkPink', material: MATERIAL.StarPink, position: [-2.2, 1.45, 0.3], size: 0.26 },
    { name: 'SparkTeal', material: MATERIAL.StarTeal, position: [2.35, -1.25, -0.3], size: 0.22 },
    { name: 'SparkGold', material: MATERIAL.StarGold, position: [-1.5, -1.8, 0.45], size: 0.2 },
    { name: 'SparkLavender', material: MATERIAL.StarLavender, position: [0.55, 2.2, -0.25], size: 0.24 },
    { name: 'SparkGoldSmall', material: MATERIAL.StarGold, position: [0.9, -2.15, 0.3], size: 0.16 },
    { name: 'SparkTealSmall', material: MATERIAL.StarTeal, position: [-2.55, -0.35, -0.2], size: 0.15 },
]

const RING_TILT = 0.38

const parts: BuiltPart[] = [
    { name: 'Planet', primitives: [buildPlanet()] },
    {
        name: 'Ring',
        primitives: [buildRing()],
        rotation: [Math.sin(RING_TILT / 2), 0, 0, Math.cos(RING_TILT / 2)],
    },
    { name: 'Moon', primitives: [buildMoon()], translation: [2.02, 1.62, -0.15] },
    ...SPARKLES.map(
        (sparkle): BuiltPart => ({
            name: sparkle.name,
            primitives: [buildSparkle(sparkle.size, sparkle.material)],
            translation: sparkle.position,
        })
    ),
]

const starMaterial = (name: string, hexColor: string): GltfMaterial => {
    const color = hex(hexColor)
    return {
        name,
        pbrMetallicRoughness: {
            baseColorFactor: [color[0] * 0.55, color[1] * 0.55, color[2] * 0.55, 1],
            metallicFactor: 0,
            roughnessFactor: 0.5,
        },
        emissiveFactor: [color[0], color[1], color[2]],
    }
}

const materials: GltfMaterial[] = [
    {
        name: 'Planet',
        pbrMetallicRoughness: {
            baseColorFactor: [1, 1, 1, 1],
            metallicFactor: 0.05,
            roughnessFactor: 0.62,
        },
    },
    {
        name: 'Ring',
        pbrMetallicRoughness: {
            baseColorFactor: [1, 1, 1, 1],
            metallicFactor: 0.12,
            roughnessFactor: 0.7,
        },
        doubleSided: true,
    },
    {
        name: 'Moon',
        pbrMetallicRoughness: {
            baseColorFactor: [1, 1, 1, 1],
            metallicFactor: 0,
            roughnessFactor: 0.88,
        },
    },
    starMaterial('StarPink', PALETTE.starPink),
    starMaterial('StarTeal', PALETTE.starTeal),
    starMaterial('StarGold', PALETTE.starGold),
    starMaterial('StarLavender', PALETTE.starLavender),
]

if (materials.length !== Object.keys(MATERIAL).length) {
    throw new Error('Material table and MATERIAL indices are out of sync')
}

// ---------------------------------------------------------------------------
// glTF / GLB assembly
// ---------------------------------------------------------------------------

const bufferChunks: Uint8Array[] = []
let binLength = 0
const bufferViews: GltfBufferView[] = []
const accessors: GltfAccessor[] = []

function appendBufferView(data: Uint8Array, target: number): number {
    const padding = (4 - (binLength % 4)) % 4
    if (padding > 0) {
        bufferChunks.push(new Uint8Array(padding))
        binLength += padding
    }
    const byteOffset = binLength
    bufferChunks.push(data)
    binLength += data.byteLength
    bufferViews.push({ buffer: 0, byteOffset, byteLength: data.byteLength, target })
    return bufferViews.length - 1
}

function addVec3Accessor(values: Float32Array, withBounds: boolean): number {
    const bufferView = appendBufferView(
        new Uint8Array(values.buffer, values.byteOffset, values.byteLength),
        34962 // ARRAY_BUFFER
    )
    const accessor: GltfAccessor = {
        bufferView,
        componentType: 5126, // FLOAT
        count: values.length / 3,
        type: 'VEC3',
    }
    if (withBounds) {
        const min: Vec3 = [Infinity, Infinity, Infinity]
        const max: Vec3 = [-Infinity, -Infinity, -Infinity]
        for (let i = 0; i < values.length; i += 3) {
            for (let axis = 0; axis < 3; axis += 1) {
                const value = values[i + axis]
                if (value < min[axis]) min[axis] = value
                if (value > max[axis]) max[axis] = value
            }
        }
        accessor.min = min
        accessor.max = max
    }
    accessors.push(accessor)
    return accessors.length - 1
}

function addColorAccessor(values: Uint8Array): number {
    const bufferView = appendBufferView(values, 34962)
    accessors.push({
        bufferView,
        componentType: 5121, // UNSIGNED_BYTE
        normalized: true,
        count: values.length / 4,
        type: 'VEC4',
    })
    return accessors.length - 1
}

const meshes: GltfMesh[] = []
const nodes: GltfNode[] = []
let totalVertices = 0
let totalTriangles = 0

for (const part of parts) {
    const primitives: GltfPrimitive[] = part.primitives.map((primitive) => {
        const vertexCount = primitive.positions.length / 3
        if (
            primitive.normals.length !== vertexCount * 3 ||
            primitive.colors.length !== vertexCount * 4 ||
            vertexCount % 3 !== 0
        ) {
            throw new Error(`Attribute size mismatch in ${part.name}`)
        }
        totalVertices += vertexCount
        totalTriangles += vertexCount / 3

        const positions = new Float32Array(primitive.positions)
        const normals = new Float32Array(primitive.normals)
        const colors = new Uint8Array(primitive.colors)
        return {
            attributes: {
                POSITION: addVec3Accessor(positions, true),
                NORMAL: addVec3Accessor(normals, false),
                COLOR_0: addColorAccessor(colors),
            },
            material: primitive.material,
            mode: 4, // TRIANGLES
        }
    })

    meshes.push({ name: part.name, primitives })
    const node: GltfNode = { name: part.name, mesh: meshes.length - 1 }
    if (part.translation) node.translation = part.translation
    if (part.rotation) node.rotation = part.rotation
    nodes.push(node)
}

const gltf = {
    asset: {
        version: '2.0',
        generator: 'galaxyvn-homepage/scripts/generate-galaxy-glb.ts',
        extras: {
            title: 'Galaxy — low-poly ringed planet',
            palette: 'galaxyvn-homepage dark / teal / pink',
        },
    },
    scene: 0,
    scenes: [{ name: 'Galaxy', nodes: nodes.map((_, index) => index) }],
    nodes,
    meshes,
    materials,
    accessors,
    bufferViews,
    buffers: [{ byteLength: binLength }],
}

// Pack the BIN chunk.
const bin = new Uint8Array(binLength)
let cursor = 0
for (const chunk of bufferChunks) {
    bin.set(chunk, cursor)
    cursor += chunk.byteLength
}
if (cursor !== binLength) {
    throw new Error(`BIN buffer size mismatch: ${cursor} !== ${binLength}`)
}

// Pack the GLB container: 12-byte header, JSON chunk, BIN chunk.
const jsonBytes = new TextEncoder().encode(JSON.stringify(gltf))
const jsonChunkLength = jsonBytes.byteLength + ((4 - (jsonBytes.byteLength % 4)) % 4)
const binChunkLength = bin.byteLength + ((4 - (bin.byteLength % 4)) % 4)
const totalLength = 12 + 8 + jsonChunkLength + 8 + binChunkLength

const glb = new Uint8Array(totalLength)
const dataView = new DataView(glb.buffer)
dataView.setUint32(0, 0x46546c67, true) // 'glTF'
dataView.setUint32(4, 2, true) // version 2
dataView.setUint32(8, totalLength, true)
dataView.setUint32(12, jsonChunkLength, true)
dataView.setUint32(16, 0x4e4f534a, true) // 'JSON'
glb.set(jsonBytes, 20)
glb.fill(0x20, 20 + jsonBytes.byteLength, 20 + jsonChunkLength) // JSON pads with spaces

const binHeaderOffset = 20 + jsonChunkLength
dataView.setUint32(binHeaderOffset, binChunkLength, true)
dataView.setUint32(binHeaderOffset + 4, 0x004e4942, true) // 'BIN\0'
glb.set(bin, binHeaderOffset + 8)

const outputPath = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'galaxy.glb')
mkdirSync(dirname(outputPath), { recursive: true })
writeFileSync(outputPath, glb)

console.log(`Wrote ${outputPath}`)
console.log(
    `  ${(glb.byteLength / 1024).toFixed(1)} KB · ${totalTriangles} triangles · ${totalVertices} vertices · ${meshes.length} meshes · ${materials.length} materials`
)
