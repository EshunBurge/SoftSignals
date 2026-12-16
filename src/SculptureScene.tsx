import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { ArtworkState, FormId } from "./types";

function seeded(seed: number) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function superFormula(angle: number, m: number, n1: number, n2: number, n3: number) {
  const a = 1;
  const b = 1;
  const cos = Math.pow(Math.abs(Math.cos(m * angle * 0.25) / a), n2);
  const sin = Math.pow(Math.abs(Math.sin(m * angle * 0.25) / b), n3);
  const result = Math.pow(cos + sin, -1 / n1);
  return Number.isFinite(result) ? result : 1;
}

function createGeometry(form: FormId, state: ArtworkState) {
  const random = seeded(state.seed);
  const normalizedScale = 0.72 + state.scale * 0.0048;
  const normalizedSmoothness = 0.18 + state.smoothness * 0.0082;
  const normalizedSymmetry = 2 + Math.round(state.symmetry / 12);
  const normalizedTwist = state.twist * 0.018;
  let geometry: THREE.BufferGeometry;

  if (form === "Bloom") {
    const columns = 180 + state.complexity * 2;
    const rows = 96 + Math.round(state.complexity);
    geometry = new THREE.BufferGeometry();
    const positions: number[] = [];
    const indices: number[] = [];
    const m = 5 + Math.round(normalizedSymmetry * 0.55);
    for (let row = 0; row <= rows; row++) {
      const v = -Math.PI * 0.5 + (row / rows) * Math.PI;
      for (let column = 0; column <= columns; column++) {
        const u = (column / columns) * Math.PI * 2;
        const longitude = superFormula(u, m, 0.32 + state.smoothness * 0.002, 1.7 - state.smoothness * 0.003, 1.7);
        const latitude = superFormula(v, 2 + normalizedSymmetry, 0.24 + state.smoothness * 0.0015, 1.9, 1.9);
        const petal = 1 + (0.12 + state.distortion * 0.0032) * Math.cos(m * u * (0.75 + state.frequency * 0.004)) * Math.pow(Math.cos(v), 2);
        const fold = 1 + (0.08 + state.distortion * 0.0018) * Math.sin(u * (3 + state.frequency * 0.035) + v * (4 + state.complexity * 0.025)) * (state.distortion / 100);
        const thickness = 1 + (state.thickness - 44) * 0.0018;
        const radius = longitude * latitude * petal * fold * thickness * normalizedScale;
        const x = radius * Math.cos(v) * Math.cos(u);
        const y = radius * 1.18 * Math.sin(v);
        const z = radius * Math.cos(v) * Math.sin(u);
        const twistAngle = y * normalizedTwist * 0.7;
        const cos = Math.cos(twistAngle);
        const sin = Math.sin(twistAngle);
        positions.push(x * cos - z * sin, y, x * sin + z * cos);
      }
    }
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const a = row * (columns + 1) + column;
        const b = a + columns + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
  } else if (form === "Drift") {
    const columns = 180 + state.complexity * 2;
    const rows = 28 + Math.round(state.complexity * 0.7);
    geometry = new THREE.BufferGeometry();
    const positions: number[] = [];
    const indices: number[] = [];
    for (let row = 0; row <= rows; row++) {
      const v = -1 + (row / rows) * 2;
      for (let column = 0; column <= columns; column++) {
        const u = (column / columns) * Math.PI * 2;
        const halfWidth = (0.48 + state.thickness * 0.006) * (1 + 0.22 * Math.sin(u * 2 + state.frequency * 0.08));
        const radius = 1.18 + v * halfWidth * Math.cos(u * 0.5);
        const fold = v * halfWidth * Math.sin(u * 0.5) * (1 + state.distortion * 0.006);
        const pleat = (0.08 + state.distortion * 0.0018) * Math.sin(u * normalizedSymmetry + v * state.frequency * 0.12);
        positions.push(
          (radius * Math.cos(u) + pleat * Math.cos(u * 2)) * normalizedScale,
          (radius * Math.sin(u) + pleat * Math.sin(u * 2)) * normalizedScale,
          fold * 1.65
        );
      }
    }
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const a = row * (columns + 1) + column;
        const b = a + columns + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
  } else if (form === "Pulse") {
    const columns = 180 + state.complexity * 2;
    const rows = 96 + state.complexity;
    geometry = new THREE.BufferGeometry();
    const positions: number[] = [];
    const indices: number[] = [];
    for (let row = 0; row <= rows; row++) {
      const v = -Math.PI * 0.5 + (row / rows) * Math.PI;
      for (let column = 0; column <= columns; column++) {
        const u = (column / columns) * Math.PI * 2;
        const ring = 1 + 0.14 * Math.sin(v * (5 + state.frequency * 0.12)) * (state.distortion / 100);
        const sector = 1 + 0.10 * Math.cos(u * normalizedSymmetry) * (state.distortion / 100);
        const radius = ring * sector * 1.42 * normalizedScale;
        const x = radius * Math.cos(v) * Math.cos(u);
        const y = radius * 1.08 * Math.sin(v);
        const z = radius * Math.cos(v) * Math.sin(u);
        const angle = y * normalizedTwist * 0.22;
        positions.push(x * Math.cos(angle) - z * Math.sin(angle), y, x * Math.sin(angle) + z * Math.cos(angle));
      }
    }
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const a = row * (columns + 1) + column;
        const b = a + columns + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
  } else if (form === "Orbit") {
    const tubes = 180 + state.complexity * 3;
    const p = 2 + Math.round(normalizedSymmetry / 3);
    const q = 3 + Math.round(state.frequency / 22);
    geometry = new THREE.TorusKnotGeometry(
      1.05 * normalizedScale,
      0.25 * (0.7 + state.thickness * 0.012),
      tubes,
      24,
      p,
      q
    );
  } else if (form === "Melt") {
    geometry = new THREE.IcosahedronGeometry(1.42 * normalizedScale, 3 + Math.round(state.complexity / 30));
    const position = geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const y = position.getY(i);
      const z = position.getZ(i);
      const field = Math.sin(x * state.frequency + y * (state.frequency + 0.4)) * state.distortion * 0.008
        + Math.cos(z * 3.1 + y) * state.distortion * 0.006;
      const angle = y * normalizedTwist;
      const radialX = x * (1 + field);
      const radialZ = z * (1 + field * 0.7);
      position.setXYZ(i, radialX * Math.cos(angle) - radialZ * Math.sin(angle), y * (1 - field * 0.35), radialX * Math.sin(angle) + radialZ * Math.cos(angle));
    }
  } else if (form === "Echo") {
    geometry = new THREE.TorusGeometry(1.22 * normalizedScale, 0.055 + state.thickness * 0.002, 28, 120 + state.complexity * 2);
  } else if (form === "Veil") {
    const columns = 180 + state.complexity * 2;
    const rows = 48 + state.complexity;
    geometry = new THREE.BufferGeometry();
    const positions: number[] = [];
    const indices: number[] = [];
    for (let row = 0; row <= rows; row++) {
      const v = -1 + (row / rows) * 2;
      for (let column = 0; column <= columns; column++) {
        const u = (column / columns) * Math.PI * 2;
        const radius = 1.08 + v * (0.24 + state.thickness * 0.004);
        const fold = v * Math.sin(u * 0.5) * (0.78 + state.distortion * 0.004);
        const pleat = Math.sin(u * (2 + normalizedSymmetry) + v * state.frequency * 0.08) * state.distortion * 0.018;
        positions.push(
          (radius * Math.cos(u) + pleat * Math.cos(u * 2)) * normalizedScale,
          (radius * Math.sin(u) + pleat * Math.sin(u * 2)) * normalizedScale,
          fold
        );
      }
    }
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const a = row * (columns + 1) + column;
        const b = a + columns + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
  } else {
    const count = 700 + state.complexity * 42;
    geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const m = 5 + Math.round(normalizedSymmetry * 0.5);
    for (let i = 0; i < count; i++) {
      const phi = random() * Math.PI * 2;
      const costheta = random() * 2 - 1;
      const theta = Math.acos(costheta);
      const radial = superFormula(phi, m, 0.38, 1.7, 1.7);
      const latitude = superFormula(theta, 2 + normalizedSymmetry, 0.28, 1.8, 1.8);
      const radius = (0.72 + radial * latitude * 0.75 + random() * state.distortion * 0.002) * normalizedScale;
      positions[i * 3] = radius * Math.sin(theta) * Math.cos(phi);
      positions[i * 3 + 1] = radius * Math.cos(theta) * (1 + state.distortion * 0.002);
      positions[i * 3 + 2] = radius * Math.sin(theta) * Math.sin(phi);
    }
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  }

  geometry.computeVertexNormals();
  return geometry;
}

function Sculpture({ state }: { state: ArtworkState }) {
  const group = useRef<THREE.Group>(null);
  const pressed = useRef(false);
  const geometry = useMemo(() => {
    const result = createGeometry(state.form, state);
    result.computeBoundingSphere();
    const radius = Math.max(result.boundingSphere?.radius ?? 1, 0.0001);
    const targetRadius = 0.42 + state.scale * 0.0056;
    result.scale(targetRadius / radius, targetRadius / radius, targetRadius / radius);
    return result;
  }, [state.form, state.seed, state.complexity, state.distortion, state.smoothness, state.thickness, state.twist, state.symmetry, state.frequency, state.scale]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useEffect(() => {
    const down = () => { pressed.current = true; };
    const up = () => { pressed.current = false; };
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointerleave", up);
    return () => {
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointerleave", up);
    };
  }, []);

  useFrame(({ clock, pointer }) => {
    if (!group.current) return;
    const spring = 0.018 + state.spring * 0.00105;
    const sensitivity = state.sensitivity * 0.004;
    const drag = pressed.current ? state.dragPower * 0.004 : 0;
    const pulse = pressed.current ? 1 + state.clickPulse * 0.0025 : 1;

    if (state.paused) {
      let targetX = 0;
      let targetY = 0;
      let targetZ = 0;
      let targetScaleX = pulse;
      let targetScaleY = pulse;
      let targetScaleZ = pulse;
      let positionX = 0;
      let positionY = 0;

      switch (state.fidgetMode) {
        case "Tilt":
          targetX = pointer.y * sensitivity;
          targetY = pointer.x * sensitivity;
          break;
        case "Magnetic":
          positionX = pointer.x * sensitivity * 0.32;
          positionY = pointer.y * sensitivity * 0.32;
          targetZ = pointer.x * sensitivity * 0.18;
          break;
        case "Elastic":
          targetScaleX = pulse + Math.abs(pointer.x) * state.ripplePower * 0.003;
          targetScaleY = pulse + Math.abs(pointer.y) * state.ripplePower * 0.003;
          targetZ = pointer.x * sensitivity * 0.12;
          break;
        case "Ripple":
          targetScaleX = pulse + Math.cos(pointer.x * 3) * state.ripplePower * 0.004;
          targetScaleY = pulse + Math.sin(pointer.y * 3) * state.ripplePower * 0.004;
          targetScaleZ = pulse;
          break;
        case "Orbit":
          targetY = pointer.x * sensitivity * 1.35 + (pressed.current ? state.dragPower * 0.018 : 0);
          targetX = pointer.y * sensitivity * 0.7;
          break;
        case "Gravity":
          positionY = pointer.y * state.gravityPower * -0.008;
          targetZ = pointer.x * sensitivity * 0.2;
          break;
        case "Melt":
          targetScaleX = pulse + Math.max(0, pointer.x) * state.dragPower * 0.005;
          targetScaleY = pulse - pointer.y * state.gravityPower * 0.002;
          targetScaleZ = pulse + Math.abs(pointer.x) * state.ripplePower * 0.003;
          break;
        case "Pulse":
          targetScaleX = pulse + (0.5 + pointer.x * 0.5) * state.ripplePower * 0.006;
          targetScaleY = targetScaleX;
          targetScaleZ = targetScaleX;
          break;
        case "Curl":
          targetZ = pointer.x * sensitivity * 1.1 + (pressed.current ? drag : 0);
          targetY = pointer.y * sensitivity * 0.35;
          break;
        case "Still":
        default:
          break;
      }

      group.current.position.x = THREE.MathUtils.lerp(group.current.position.x, positionX, spring);
      group.current.position.y = THREE.MathUtils.lerp(group.current.position.y, positionY, spring);
      group.current.rotation.x = THREE.MathUtils.lerp(group.current.rotation.x, targetX, spring);
      group.current.rotation.y = THREE.MathUtils.lerp(group.current.rotation.y, targetY, spring);
      group.current.rotation.z = THREE.MathUtils.lerp(group.current.rotation.z, targetZ, spring);
      group.current.scale.x = THREE.MathUtils.lerp(group.current.scale.x, targetScaleX, spring);
      group.current.scale.y = THREE.MathUtils.lerp(group.current.scale.y, targetScaleY, spring);
      group.current.scale.z = THREE.MathUtils.lerp(group.current.scale.z, targetScaleZ, spring);
      return;
    }

    const time = clock.elapsedTime * state.speed * 0.16;
    const driftX = Math.sin(time * 0.24) * state.rotation * 0.0018;
    const driftY = Math.sin(time * 0.17) * state.rotation * 0.0024;
    group.current.rotation.x = THREE.MathUtils.lerp(group.current.rotation.x, pointer.y * 0.12 + driftX, spring);
    group.current.rotation.y = THREE.MathUtils.lerp(group.current.rotation.y, pointer.x * 0.18 + driftY, spring);
    const breath = 1 + Math.sin(time * (0.7 + state.deformation * 0.012)) * state.breathing * 0.004;
    group.current.scale.setScalar(breath);
  });

  const presetMaterial = (() => {
    if (state.material === "Liquid chrome") return { roughness: 0.08, metalness: 1, clearcoat: 1, opacity: 1 };
    if (state.material === "Soft clay") return { roughness: 0.88, metalness: 0.02, clearcoat: 0.08, opacity: 1 };
    if (state.material === "Transparent resin") return { roughness: 0.16, metalness: 0.02, clearcoat: 1, opacity: 0.55 };
    if (state.material === "Brushed metal") return { roughness: 0.38, metalness: 0.92, clearcoat: 0.18, opacity: 1 };
    if (state.material === "Velvet") return { roughness: 0.96, metalness: 0, clearcoat: 0, opacity: 1 };
    if (state.material === "Holographic film") return { roughness: 0.12, metalness: 0.35, clearcoat: 1, opacity: 0.82 };
    if (state.material === "Frosted glass") return { roughness: 0.64, metalness: 0.05, clearcoat: 0.72, opacity: 0.68 };
    return { roughness: 0.18, metalness: 0.28, clearcoat: 0.9, opacity: 0.86 };
  })();

  const materialProps = {
    color: state.colors[0],
    emissive: state.colors[1],
    emissiveIntensity: 0.055 + state.iridescence * 0.00018,
    roughness: THREE.MathUtils.clamp((presetMaterial.roughness * 0.72 + state.roughness * 0.0028), 0.04, 1),
    metalness: THREE.MathUtils.clamp((presetMaterial.metalness * 0.75 + state.reflectivity * 0.0025), 0, 1),
    transparent: state.transparency > 0 || presetMaterial.opacity < 1,
    opacity: THREE.MathUtils.clamp(presetMaterial.opacity * (1 - state.transparency * 0.005), 0.18, 1),
    iridescence: state.iridescence * 0.01,
    iridescenceIOR: 1.45,
    clearcoat: presetMaterial.clearcoat,
    clearcoatRoughness: THREE.MathUtils.clamp(state.roughness * 0.006, 0.05, 0.7),
    side: THREE.DoubleSide,
  };

  if (state.form === "Static") {
    return (
      <group ref={group}>
        <points geometry={geometry}>
          <pointsMaterial color={state.colors[0]} size={0.018 + state.thickness * 0.001} transparent opacity={0.88} sizeAttenuation />
        </points>
      </group>
    );
  }

  if (state.form === "Echo") {
    const layerCount = 4 + Math.round(state.symmetry / 20);
    return (
      <group ref={group}>
        {Array.from({ length: layerCount }, (_, index) => (
          <mesh
            key={index}
            geometry={geometry}
            position={[0, 0, (index - 2.5) * 0.24]}
            rotation={[0.18 * index, index * 0.32, state.twist * 0.012]}
            scale={1 - index * 0.045}
            castShadow
          >
            <meshPhysicalMaterial {...materialProps} color={state.colors[index % state.colors.length]} />
          </mesh>
        ))}
      </group>
    );
  }

  if (state.form === "Orbit") {
    const links = 3;
    return (
      <group ref={group} rotation={[0.14, -0.24, state.twist * 0.012]}>
        {Array.from({ length: links }, (_, index) => (
          <mesh
            key={index}
            geometry={geometry}
            rotation={[index * 0.72, index * 0.48, index * 0.18]}
            scale={1 - index * 0.055}
            castShadow
          >
            <meshPhysicalMaterial
              {...materialProps}
              color={state.colors[index % state.colors.length]}
              emissive={state.colors[(index + 1) % state.colors.length]}
              emissiveIntensity={0.04 + state.iridescence * 0.0002}
              envMapIntensity={1.4 + state.reflectivity * 0.018}
            />
          </mesh>
        ))}
      </group>
    );
  }

  if (state.form === "Bloom") {
    return (
      <group ref={group} rotation={[0.12, -0.28, state.twist * 0.012]}>
        <mesh geometry={geometry} castShadow receiveShadow>
          <meshPhysicalMaterial
            {...materialProps}
            envMapIntensity={1.8 + state.reflectivity * 0.018}
            thickness={0.28 + state.thickness * 0.012}
            ior={1.48}
          />
        </mesh>
        <mesh geometry={geometry} scale={1.035} rotation={[0.16, 0.22, -0.08]}>
          <meshPhysicalMaterial
            {...materialProps}
            color={state.colors[2]}
            emissive={state.colors[0]}
            opacity={0.12 + (100 - state.transparency) * 0.001}
            side={THREE.DoubleSide}
            wireframe={false}
          />
        </mesh>
        <mesh geometry={geometry} scale={0.92} rotation={[0.32, -0.18, 0.12]}>
          <meshPhysicalMaterial
            {...materialProps}
            color={state.colors[1]}
            emissive={state.colors[2]}
            opacity={0.16 + (100 - state.transparency) * 0.0012}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
    );
  }

  return (
    <group ref={group} rotation={[0.12, -0.28, state.twist * 0.012]}>
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshPhysicalMaterial
          {...materialProps}
          envMapIntensity={state.reflectivity * 0.012}
          thickness={state.thickness * 0.04}
          ior={1.4}
        />
      </mesh>
      <mesh geometry={geometry} scale={1.012} position={[0, 0, -0.015]}>
        <meshBasicMaterial color={state.colors[1]} wireframe transparent opacity={0.012 + state.distortion * 0.00012} />
      </mesh>
    </group>
  );
}

function SceneContent({
  state,
  onReady
}: {
  state: ArtworkState;
  onReady: (scene: THREE.Scene, renderer: THREE.WebGLRenderer) => void;
}) {
  const { scene, gl, camera, invalidate } = useThree();

  useEffect(() => {
    scene.background = new THREE.Color(state.background);
    gl.setClearColor(state.background, 1);
    gl.render(scene, camera);
    invalidate();
    onReady(scene, gl);
  }, [scene, gl, camera, invalidate, state.background, onReady]);

  return (
    <>
      <ambientLight intensity={0.9 * state.lightIntensity * 0.01} />
      <directionalLight
        castShadow
        position={[Math.cos(state.lightDirection) * 5, 4, Math.sin(state.lightDirection) * 5]}
        intensity={2.4 * state.lightIntensity * 0.01}
        color={state.colors[1]}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <pointLight position={[-4, -2, 3]} intensity={1.4 * state.lightIntensity * 0.01} color={state.colors[2]} />
      <Sculpture state={state} />
      <ContactShadows position={[0, -2.05, 0]} opacity={0.28 - state.shadowSoftness * 0.001} scale={7} blur={2.4} far={4} />
      <OrbitControls enablePan={false} minDistance={3.2} maxDistance={7.5} rotateSpeed={0.55} zoomSpeed={0.6} />
    </>
  );
}

export default function SculptureScene({
  state,
  className,
  onReady
}: {
  state: ArtworkState;
  className?: string;
  onReady?: (scene: THREE.Scene, renderer: THREE.WebGLRenderer) => void;
}) {
  return (
    <div className={`art-canvas ${className ?? ""}`}>
      <Canvas
        shadows
        dpr={[1, 1.75]}
        gl={{ antialias: true, alpha: true, preserveDrawingBuffer: true }}
        camera={{ position: [0, 0.2, 5.2], fov: 32 }}
      >
        <SceneContent state={state} onReady={onReady ?? (() => {})} />
      </Canvas>
    </div>
  );
}
