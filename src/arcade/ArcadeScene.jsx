// The Gate Rush play field. Placeholder art (simple shapes) per docs/ARCADE.md —
// real generated sprites come in A4. Everything reads `rt.sim` each frame; no React state.
import { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import { rt } from './rt.js'
import { LANE_W, LANES, CAM_BACK } from './sim.js'
import { labelTexture } from './labels.js'
import ArcadeLoop from './ArcadeLoop.jsx'

const LANE_COLORS = ['#ff7a59', '#ffb703', '#2bb5f0']
const SLOTS = 5
const SKY = '#8fd3ff'

// interpolated runner position (x, dist)
function pose() {
  const s = rt.sim
  const a = rt.alpha
  return { x: s.pX + (s.x - s.pX) * a, d: s.pDist + (s.dist - s.pDist) * a }
}

function Track() {
  const g = useRef()
  const ground = useRef()
  const dashes = useRef()
  useFrame(() => {
    if (!rt.sim) return
    const { d } = pose()
    if (ground.current) ground.current.position.z = -d - 60
    if (dashes.current) dashes.current.position.z = -Math.floor(d / 8) * 8
  })
  const w = LANE_W * LANES
  const dashList = []
  for (let i = -6; i < 28; i++) for (const lx of [-LANE_W / 2, LANE_W / 2]) dashList.push([lx, -i * 8])
  return (
    <group ref={g}>
      <mesh ref={ground} rotation-x={-Math.PI / 2} position-y={-0.02}>
        <planeGeometry args={[400, 400]} />
        <meshStandardMaterial color="#4cae6d" />
      </mesh>
      <TrackRoad w={w} />
      <group ref={dashes}>
        {dashList.map(([x, z], i) => (
          <mesh key={i} rotation-x={-Math.PI / 2} position={[x, 0.02, z]}>
            <planeGeometry args={[0.18, 4]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        ))}
      </group>
    </group>
  )
}

function TrackRoad({ w }) {
  const m = useRef()
  useFrame(() => {
    if (m.current && rt.sim) m.current.position.z = -pose().d - 60
  })
  return (
    <mesh ref={m} rotation-x={-Math.PI / 2} position-y={0}>
      <planeGeometry args={[w + 0.8, 400]} />
      <meshStandardMaterial color="#3a3f5c" />
    </mesh>
  )
}

function GateSlot({ slot }) {
  const group = useRef()
  const panels = useRef([])
  const shown = useRef(-1)
  const tint = useRef(-1)
  const mats = useRef([])
  const banner = useRef()

  useFrame(() => {
    const s = rt.sim
    const grp = group.current
    if (!s || !grp) return
    // slot shows the gate with index i where i % SLOTS === slot, nearest to s.next
    let gi = s.next - 1
    while (gi % SLOTS !== slot) gi++
    if (gi < 0) gi += SLOTS
    const g = s.gates[gi]
    if (!g) {
      grp.visible = false
      return
    }
    grp.visible = true
    grp.position.z = -g.z
    if (shown.current !== g.i) {
      shown.current = g.i
      tint.current = -1
      if (banner.current) {
        banner.current.map = labelTexture(g.prompt, '#5b4bd6', 768, 192, 120)
        banner.current.needsUpdate = true
      }
      for (let l = 0; l < LANES; l++) {
        const mat = mats.current[l]
        mat.map = labelTexture(g.lanes[l], LANE_COLORS[l])
        mat.needsUpdate = true
      }
    }
    const st = g.state === 'pending' ? 0 : g.state === 'hit' ? 1 : 2
    if (tint.current !== st) {
      tint.current = st
      for (let l = 0; l < LANES; l++) {
        const mat = mats.current[l]
        if (st === 0) mat.color.set('#ffffff')
        else if (l === g.correct) mat.color.set('#7dff9a')
        else mat.color.set('#9a9a9a')
      }
    }
  })

  const w = LANE_W * LANES
  return (
    <group ref={group}>
      {[0, 1, 2].map((l) => (
        <mesh
          key={l}
          ref={(m) => (panels.current[l] = m)}
          position={[(l - 1) * LANE_W, 2.3, 0]}
        >
          <planeGeometry args={[LANE_W - 0.3, (LANE_W - 0.3) * 0.583]} />
          <meshBasicMaterial ref={(m) => (mats.current[l] = m)} toneMapped={false} side={THREE.DoubleSide} transparent />
        </mesh>
      ))}
      {/* the question rides on its own gate, so prompt and lanes can never disagree */}
      <mesh position={[0, 5.2, 0]}>
        <planeGeometry args={[LANE_W * 2.4, LANE_W * 0.6]} />
        <meshBasicMaterial ref={banner} toneMapped={false} side={THREE.DoubleSide} transparent />
      </mesh>
      <mesh position={[0, 3.9, 0]}>
        <boxGeometry args={[w + 1.2, 0.35, 0.35]} />
        <meshStandardMaterial color="#5b4bd6" emissive="#5b4bd6" emissiveIntensity={0.4} />
      </mesh>
      {[-1, 1].map((sgn) => (
        <mesh key={sgn} position={[sgn * (w / 2 + 0.5), 1.95, 0]}>
          <boxGeometry args={[0.35, 3.9, 0.35]} />
          <meshStandardMaterial color="#5b4bd6" emissive="#5b4bd6" emissiveIntensity={0.4} />
        </mesh>
      ))}
    </group>
  )
}

function Runner() {
  const g = useRef()
  const body = useRef()
  useFrame(() => {
    const s = rt.sim
    if (!s || !g.current) return
    const { x, d } = pose()
    g.current.position.set(x, 0, -d)
    const lean = (s.lane - 1) * LANE_W - x
    g.current.rotation.z = -lean * 0.12
    const bob = Math.abs(Math.sin(s.t * (s.speed * 0.9))) * 0.22
    body.current.position.y = 0.85 + bob
    const stumbling = s.stumble > 0
    body.current.rotation.x = stumbling ? Math.sin(s.t * 40) * 0.25 : 0
  })
  return (
    <group ref={g}>
      <group ref={body}>
        <mesh castShadow>
          <capsuleGeometry args={[0.38, 0.7, 6, 12]} />
          <meshStandardMaterial color="#ff5d8f" />
        </mesh>
        <mesh position={[0, 0.78, 0]}>
          <sphereGeometry args={[0.34, 16, 16]} />
          <meshStandardMaterial color="#ffd9b0" />
        </mesh>
        <mesh position={[0, 1.08, 0]}>
          <coneGeometry args={[0.3, 0.45, 5]} />
          <meshStandardMaterial color="#ffd23f" emissive="#ffb703" emissiveIntensity={0.6} />
        </mesh>
      </group>
      <mesh rotation-x={-Math.PI / 2} position-y={0.03}>
        <circleGeometry args={[0.55, 20]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.25} />
      </mesh>
    </group>
  )
}

function Scenery() {
  const g = useRef()
  useFrame(() => {
    if (g.current && rt.sim) g.current.position.z = -Math.floor(pose().d / 20) * 20
  })
  const items = []
  for (let i = -3; i < 16; i++) {
    for (const sgn of [-1, 1]) {
      const x = sgn * (8 + ((i * 7 + (sgn > 0 ? 3 : 0)) % 5))
      items.push([x, -i * 20 - ((i * 3) % 7)])
    }
  }
  return (
    <group ref={g}>
      {items.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position-y={1}>
            <cylinderGeometry args={[0.25, 0.35, 2, 6]} />
            <meshStandardMaterial color="#8a5a3b" />
          </mesh>
          <mesh position-y={3}>
            <coneGeometry args={[1.5 + (i % 3) * 0.3, 3.4, 7]} />
            <meshStandardMaterial color={i % 2 ? '#2f9e5b' : '#3bb36b'} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function CameraRig() {
  useFrame((state) => {
    const s = rt.sim
    if (!s) return
    const { x, d } = pose()
    const cam = state.camera
    const speedT = (s.speed - s.cfg.base) / Math.max(1, s.cfg.max - s.cfg.base)
    cam.position.set(x * 0.55, 4.4, -d + CAM_BACK)
    cam.lookAt(x * 0.55, 1.6, -d - 14)
    const fov = 62 + Math.max(0, speedT) * 10
    if (Math.abs(cam.fov - fov) > 0.05) {
      cam.fov += (fov - cam.fov) * 0.08
      cam.updateProjectionMatrix()
    }
  }, 1)
  return null
}

export default function ArcadeScene({ onFinish }) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      camera={{ fov: 62, near: 0.3, far: 400, position: [0, 4.4, 8.5] }}
    >
      <color attach="background" args={[SKY]} />
      <fog attach="fog" args={[SKY, 40, 150]} />
      <hemisphereLight args={['#ffffff', '#6fa87f', 1.1]} />
      <directionalLight position={[8, 14, 6]} intensity={1.6} color="#fff4de" />
      <ArcadeLoop onFinish={onFinish} />
      <Track />
      <Scenery />
      {Array.from({ length: SLOTS }, (_, i) => (
        <GateSlot key={i} slot={i} />
      ))}
      <Runner />
      <CameraRig />
      <EffectComposer multisampling={0}>
        <Bloom intensity={0.35} luminanceThreshold={0.95} luminanceSmoothing={0.2} mipmapBlur />
        <Vignette offset={0.3} darkness={0.4} />
      </EffectComposer>
    </Canvas>
  )
}
