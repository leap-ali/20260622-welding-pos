import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { TransformControls, Html } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import type { GunPose } from '@/types';
import { useAppStore } from '@/store/appStore';
import { quaternionToRPY, quaternionToVec4 } from '@/utils/math';

interface Props {
  pose: GunPose;
  bboxSize: number;
  isActive: boolean;
  onActivate: () => void;
}

export function WeldingGun({ pose, bboxSize, isActive, onActivate }: Props) {
  const { scene } = useThree();
  const pivotRef = useRef<THREE.Group>(null);
  const updateGunPose = useAppStore((s) => s.updateGunPose);
  const fixGunPose = useAppStore((s) => s.fixGunPose);
  const setActiveGunId = useAppStore((s) => s.setActiveGunId);

  const sizeScale = useMemo(() => {
    const base = 1;
    return Math.max(base, bboxSize * 0.12);
  }, [bboxSize]);

  useEffect(() => {
    if (!isActive) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setActiveGunId(null);
      }
      if (ev.key === 'Enter') {
        ev.preventDefault();
        fixGunPose(pose.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isActive, pose.id, fixGunPose, setActiveGunId]);

  const onTransformChange = () => {
    if (!pivotRef.current) return;
    const g = pivotRef.current;
    const euler = g.rotation.clone();
    const quat = new THREE.Quaternion().setFromEuler(euler);
    const rpy = quaternionToRPY(quat);
    updateGunPose(pose.id, {
      position: { x: g.position.x, y: g.position.y, z: g.position.z },
      rotation: { x: euler.x, y: euler.y, z: euler.z },
      rpy,
      quaternion: quaternionToVec4(quat),
    });
  };

  const onTransformDraggingChange = (dragging: boolean) => {
    const orbit = (scene.userData as { orbitControls?: unknown }).orbitControls;
    if (orbit && typeof orbit === 'object' && 'enabled' in orbit) {
      (orbit as { enabled: boolean }).enabled = !dragging;
    }
  };

  const pivot = (
    <group
      ref={pivotRef}
      position={[pose.position.x, pose.position.y, pose.position.z]}
      rotation={[pose.rotation.x, pose.rotation.y, pose.rotation.z]}
      userData={{ type: 'gun', gunId: pose.id }}
      onClick={(e) => {
        e.stopPropagation();
        if (!pose.fixed && !isActive) onActivate();
      }}
      onPointerDown={(e) => {
        e.stopPropagation();
      }}
    >
      <group scale={[sizeScale, sizeScale, sizeScale]}>
        <GunModel fixed={pose.fixed} />
        {isActive && <AxesHelper scale={1.3} />}
      </group>
      {pose.fixed && (
        <Html
          position={[0, 0.5 * sizeScale, 0]}
          center
          distanceFactor={12}
          zIndexRange={[2, 0]}
        >
          <div className="px-2 py-1 rounded-md bg-emerald-500/90 text-white text-[10px] font-bold whitespace-nowrap border border-emerald-400/60 shadow-sm">
            已固定 ✓
          </div>
        </Html>
      )}
    </group>
  );

  if (isActive) {
    return (
      <TransformControls
        mode="rotate"
        size={1.2}
        position={[pose.position.x, pose.position.y, pose.position.z]}
        rotation={[pose.rotation.x, pose.rotation.y, pose.rotation.z]}
        scale={[1, 1, 1]}
        onChange={onTransformChange}
        onMouseDown={() => onTransformDraggingChange(true)}
        onMouseUp={() => onTransformDraggingChange(false)}
        userData={{ type: 'tc', gunId: pose.id }}
      >
        <group>
          {pivot}
        </group>
      </TransformControls>
    );
  }
  return pivot;
}

function GunModel({ fixed }: { fixed: boolean }) {
  const bodyColor = fixed ? '#ff8a1a' : '#ffa64d';
  const tipColor = '#ff4d00';
  return (
    <group>
      <mesh position={[0, 0, -0.8]} castShadow>
        <cylinderGeometry args={[0.18, 0.18, 1.2, 24]} />
        <meshStandardMaterial
          color={bodyColor}
          metalness={0.75}
          roughness={0.25}
          transparent
          opacity={fixed ? 0.95 : 0.82}
        />
      </mesh>
      <mesh position={[0, 0, -1.65]} rotation={[Math.PI, 0, 0]} castShadow>
        <coneGeometry args={[0.18, 0.7, 24]} />
        <meshStandardMaterial
          color={tipColor}
          metalness={0.9}
          roughness={0.15}
          emissive={fixed ? '#ff4d00' : '#000000'}
          emissiveIntensity={fixed ? 0.25 : 0}
          transparent
          opacity={fixed ? 0.95 : 0.85}
        />
      </mesh>
      <mesh position={[0, 0.28, -0.2]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.14, 0.14, 0.8, 20]} />
        <meshStandardMaterial
          color="#5a6472"
          metalness={0.85}
          roughness={0.25}
          transparent
          opacity={0.9}
        />
      </mesh>
      <mesh position={[0, 0.28, -0.75]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <boxGeometry args={[0.18, 0.4, 0.28]} />
        <meshStandardMaterial
          color="#3a4452"
          metalness={0.7}
          roughness={0.4}
          transparent
          opacity={0.95}
        />
      </mesh>
      <mesh position={[0, 0, -2.0]}>
        <sphereGeometry args={[0.06, 12, 12]} />
        <meshBasicMaterial color={fixed ? '#ff3300' : '#ff9933'} />
      </mesh>
    </group>
  );
}

function AxesHelper({ scale = 1 }: { scale?: number }) {
  const groupRef = useRef<THREE.Group>(null);
  useEffect(() => {
    if (!groupRef.current) return;
    const g = groupRef.current;
    while (g.children.length > 0) g.remove(g.children[0]);
    const helper = new THREE.AxesHelper(scale);
    g.add(helper);
  }, [scale]);
  return <group ref={groupRef} />;
}
