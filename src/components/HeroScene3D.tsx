import React, { useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, Sparkles } from '@react-three/drei';
import * as THREE from 'three';

interface OrbitalRigProps {
  progressRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  isMobile: boolean;
}

const OrbitalRig: React.FC<OrbitalRigProps> = ({ progressRef, pointerRef, isMobile }) => {
  const groupRef = useRef<THREE.Group>(null);
  const ringARef = useRef<THREE.Mesh>(null);
  const ringBRef = useRef<THREE.Mesh>(null);
  const keyLightRef = useRef<THREE.PointLight>(null);

  const emeraldColor = useMemo(() => new THREE.Color('#47884C'), []);
  const goldColor = useMemo(() => new THREE.Color('#F5D98C'), []);
  const tempColor = useMemo(() => new THREE.Color(), []);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const p = Math.max(0, Math.min(1, progressRef.current));
    const px = pointerRef.current.x;
    const py = pointerRef.current.y;

    // Gentle pointer parallax on camera
    const targetCamX = px * (isMobile ? 0.1 : 0.65);
    const targetCamY = py * (isMobile ? 0.08 : 0.42);
    state.camera.position.x = THREE.MathUtils.lerp(state.camera.position.x, targetCamX, Math.min(1, delta * 3.5));
    state.camera.position.y = THREE.MathUtils.lerp(state.camera.position.y, targetCamY, Math.min(1, delta * 3.5));
    state.camera.lookAt(0, 0, 0);

    // Subtle rotation tied to scroll progress + breathing motion
    if (groupRef.current) {
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        (p - 0.5) * 0.65 + px * 0.08,
        Math.min(1, delta * 4)
      );
      groupRef.current.rotation.x = THREE.MathUtils.lerp(
        groupRef.current.rotation.x,
        (p - 0.5) * 0.22 - py * 0.06,
        Math.min(1, delta * 4)
      );
    }

    if (ringARef.current) {
      ringARef.current.rotation.z = t * 0.08 + p * Math.PI * 0.6;
    }
    if (ringBRef.current) {
      ringBRef.current.rotation.z = -t * 0.06 - p * Math.PI * 0.45;
    }

    // Lighting shifts subtly from emerald to warm champagne gold as frames progress 1 → 72
    if (keyLightRef.current) {
      tempColor.copy(emeraldColor).lerp(goldColor, p);
      keyLightRef.current.color.copy(tempColor);
      keyLightRef.current.intensity = 2.6 + p * 1.4;
    }
  });

  // Floating leaf-shaped emerald shards orbiting far out from the main frame stage
  const nodes = useMemo(() => {
    const arr: Array<{ pos: [number, number, number]; scale: number; rot: [number, number, number] }> = [];
    const count = isMobile ? 6 : 12;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const radius = 5.4 + (i % 3) * 0.9;
      arr.push({
        pos: [Math.cos(angle) * radius, Math.sin(angle) * (radius * 0.46), -1.8 - (i % 4) * 0.9],
        scale: 0.09 + (i % 3) * 0.05,
        rot: [Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI],
      });
    }
    return arr;
  }, [isMobile]);

  return (
    <>
      <ambientLight intensity={0.35} color="#fff1c7" />
      <directionalLight position={[6, 5, 6]} intensity={1.8} color="#f5d98c" />
      <pointLight ref={keyLightRef} position={[-4.5, 2.2, 4]} intensity={2.6} distance={22} color="#47884C" />
      <pointLight position={[4, -2.5, 2.5]} intensity={1.4} distance={18} color="#E5C66A" />

      <group ref={groupRef}>
        <mesh ref={ringARef} rotation={[Math.PI * 0.38, 0.25, 0]} position={[0, 0, -2.4]}>
          <torusGeometry args={[5.9, 0.018, 16, 128]} />
          <meshStandardMaterial
            color="#E5C66A"
            metalness={0.92}
            roughness={0.22}
            emissive="#E5C66A"
            emissiveIntensity={0.28}
            transparent
            opacity={0.5}
          />
        </mesh>

        <mesh ref={ringBRef} rotation={[Math.PI * 0.56, -0.35, 0.2]} position={[0, 0, -2.8]}>
          <torusGeometry args={[6.8, 0.012, 16, 128]} />
          <meshStandardMaterial
            color="#47884C"
            metalness={0.7}
            roughness={0.35}
            emissive="#47884C"
            emissiveIntensity={0.3}
            transparent
            opacity={0.42}
          />
        </mesh>

        {nodes.map((node, i) => (
          <Float key={i} speed={1.1 + (i % 3) * 0.35} rotationIntensity={0.8} floatIntensity={0.7}>
            <mesh position={node.pos} rotation={node.rot} scale={[node.scale * 1.6, node.scale * 0.65, node.scale * 0.25]}>
              <octahedronGeometry args={[1, 0]} />
              <meshStandardMaterial
                color={i % 2 === 0 ? '#E5C66A' : '#47884C'}
                metalness={0.75}
                roughness={0.28}
                emissive={i % 2 === 0 ? '#E5C66A' : '#246232'}
                emissiveIntensity={0.2}
                transparent
                opacity={0.65}
              />
            </mesh>
          </Float>
        ))}
      </group>

      <Sparkles
        count={isMobile ? 28 : 64}
        scale={[14, 8, 6]}
        size={isMobile ? 1.8 : 2.3}
        speed={0.22}
        opacity={0.52}
        color="#F5D98C"
      />
      <Sparkles
        count={isMobile ? 16 : 36}
        scale={[12, 7, 5]}
        size={1.6}
        speed={0.16}
        opacity={0.4}
        color="#47884C"
      />
    </>
  );
};

interface HeroScene3DProps {
  progressRef: React.MutableRefObject<number>;
  pointerRef: React.MutableRefObject<{ x: number; y: number }>;
  isVisible: boolean;
  isMobile: boolean;
}

const HeroScene3D: React.FC<HeroScene3DProps> = ({ progressRef, pointerRef, isVisible, isMobile }) => {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[2]">
      <Canvas
        frameloop={isVisible ? 'always' : 'never'}
        dpr={[1, isMobile ? 1.25 : 1.5]}
        camera={{ position: [0, 0, 7.2], fov: 44, near: 0.1, far: 40 }}
        gl={{ antialias: !isMobile, alpha: true, powerPreference: 'high-performance' }}
      >
        <OrbitalRig progressRef={progressRef} pointerRef={pointerRef} isMobile={isMobile} />
      </Canvas>
    </div>
  );
};

export default HeroScene3D;
