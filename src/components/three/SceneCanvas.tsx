import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Grid } from '@react-three/drei';
import * as THREE from 'three';
import { useAppStore } from '@/store/appStore';
import { ModelMesh } from './ModelMesh';
import { EdgesLayer } from './EdgesLayer';
import { WeldingGun } from './WeldingGun';

function CameraInitializer() {
  const { camera, scene } = useThree();
  const model = useAppStore((s) => s.model);
  const orbitRef = useRef<{ target: THREE.Vector3; update: () => void } | null>(null);

  useEffect(() => {
    if (!model) return;
    const { min, max } = model.boundingBox;
    const box = new THREE.Box3(
      new THREE.Vector3(min.x, min.y, min.z),
      new THREE.Vector3(max.x, max.y, max.z)
    );
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    const maxSize = Math.max(size.x, size.y, size.z);
    const cam = camera as THREE.PerspectiveCamera;
    const fov = cam.fov * (Math.PI / 180);
    const dist = (maxSize / 2) / Math.tan(fov / 2) * 1.7;
    cam.position.set(center.x + dist, center.y + dist, center.z + dist);
    cam.lookAt(center);
    cam.near = maxSize / 1000;
    cam.far = dist * 20;
    cam.updateProjectionMatrix();
    if (orbitRef.current) {
      const o = orbitRef.current;
      o.target.copy(center);
      o.update();
    }
  }, [model, camera]);

  return (
    <OrbitControls
      makeDefault
      ref={(r) => {
        if (r) {
          orbitRef.current = r as unknown as { target: THREE.Vector3; update: () => void };
          (scene.userData as { orbitControls?: unknown }).orbitControls = r;
        }
      }}
      enableDamping
      dampingFactor={0.08}
      minDistance={0.1}
      maxDistance={10000}
    />
  );
}

function GroundPlane({ bboxSize }: { bboxSize: number }) {
  const size = Math.max(20, bboxSize * 6);
  return (
    <Grid
      args={[size, Math.round(size / 2)]}
      cellSize={1}
      cellColor="#24303c"
      sectionColor="#324454"
      cellThickness={0.5}
      sectionThickness={1}
      position={[0, 0, 0]}
      infiniteGrid
      fadeDistance={bboxSize * 10}
      fadeStrength={1.2}
    />
  );
}

function SceneSetup() {
  const { scene, gl } = useThree();
  useFrame(() => {});
  useEffect(() => {
    scene.background = new THREE.Color('#0f1419');
    if (gl && 'outputColorSpace' in gl) {
      (gl as THREE.WebGLRenderer).outputColorSpace = THREE.SRGBColorSpace;
    }
    if (gl && 'toneMapping' in gl) {
      (gl as THREE.WebGLRenderer).toneMapping = THREE.ACESFilmicToneMapping;
      (gl as THREE.WebGLRenderer).toneMappingExposure = 1.05;
    }
  }, [scene, gl]);
  return null;
}

function GlobalMeshClickHandler({
  bboxSize,
  findNearestEdgeToPoint,
  activeGunId,
}: {
  bboxSize: number;
  findNearestEdgeToPoint: (p: THREE.Vector3) => void;
  activeGunId: string | null;
}) {
  const { gl, camera, scene, size } = useThree();
  const setOverlayProjection = useAppStore((s) => s.setOverlayProjection);
  const rafRef = useRef<number | null>(null);
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const mouseNDC = useMemo(() => new THREE.Vector2(), []);
  const intersectionPoint = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    setOverlayProjection(camera, { width: size.width, height: size.height });
    const id = window.setInterval(() => {
      setOverlayProjection(camera, { width: size.width, height: size.height });
    }, 50);
    return () => window.clearInterval(id);
  }, [camera, size.width, size.height, setOverlayProjection]);

  useEffect(() => {
    const canvas = gl.domElement;
    let lastX = 0, lastY = 0, movedDuringPress = false;
    let pressedOnCanvas = false;
    let pressBtn = 0;

    const onPointerDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pressBtn = e.button;
      if (
        e.clientX >= rect.left && e.clientX <= rect.right &&
        e.clientY >= rect.top && e.clientY <= rect.bottom &&
        e.button === 0
      ) {
        pressedOnCanvas = true;
        lastX = e.clientX;
        lastY = e.clientY;
        movedDuringPress = false;
      } else {
        pressedOnCanvas = false;
      }
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!pressedOnCanvas) return;
      const d = Math.hypot(e.clientX - lastX, e.clientY - lastY);
      if (d > 4) movedDuringPress = true;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (!pressedOnCanvas) return;
      if (e.button !== 0 && pressBtn !== 0) return;
      pressedOnCanvas = false;
      const rect = canvas.getBoundingClientRect();
      if (
        !(e.clientX >= rect.left && e.clientX <= rect.right &&
          e.clientY >= rect.top && e.clientY <= rect.bottom)
      ) return;
      if (movedDuringPress) return;
      if (activeGunId) return;
      void bboxSize;
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      mouseNDC.x = (cx / rect.width) * 2 - 1;
      mouseNDC.y = -(cy / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouseNDC, camera);

      const meshes: THREE.Object3D[] = [];
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh && obj.userData && obj.userData.type === 'face') {
          meshes.push(obj as THREE.Mesh);
        }
      });
      const hits = raycaster.intersectObjects(meshes, false);
      if (hits.length > 0 && hits[0].point) {
        intersectionPoint.copy(hits[0].point);
        findNearestEdgeToPoint(intersectionPoint);
      }
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('pointermove', onPointerMove, true);
    window.addEventListener('pointerup', onPointerUp, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('pointermove', onPointerMove, true);
      window.removeEventListener('pointerup', onPointerUp, true);
    };
  }, [gl, camera, scene, raycaster, mouseNDC, intersectionPoint, findNearestEdgeToPoint, activeGunId, bboxSize]);

  return null;
}

export function SceneCanvas() {
  const model = useAppStore((s) => s.model);
  const selectedEdgeId = useAppStore((s) => s.selectedEdgeId);
  const setSelectedEdge = useAppStore((s) => s.setSelectedEdge);
  const gunPoses = useAppStore((s) => s.gunPoses);
  const activeGunId = useAppStore((s) => s.activeGunId);
  const setActiveGunId = useAppStore((s) => s.setActiveGunId);

  const bboxSize = useMemo(() => {
    if (!model) return 100;
    const { min, max } = model.boundingBox;
    const size = new THREE.Vector3(max.x - min.x, max.y - min.y, max.z - min.z);
    return Math.max(size.x, size.y, size.z, 1);
  }, [model]);

  const handleEdgePicked = (edgeId: string) => {
    if (selectedEdgeId === edgeId) {
      setSelectedEdge(null);
    } else {
      setSelectedEdge(edgeId);
    }
  };

  const findNearestEdgeToPoint = useCallback(
    (point: THREE.Vector3) => {
      if (!model || activeGunId) return;
      const edges = model.edges;
      const thresholdDist = Math.max(bboxSize * 0.75, 8);
      let bestEdgeIdx = -1;
      let bestDist = Infinity;
      const tmpA = new THREE.Vector3();
      const tmpB = new THREE.Vector3();

      for (let ei = 0; ei < edges.length; ei++) {
        const edge = edges[ei];
        let minSeg = Infinity;
        for (let i = 0; i + 5 < edge.positions.length; i += 6) {
          tmpA.set(edge.positions[i], edge.positions[i + 1], edge.positions[i + 2]);
          tmpB.set(edge.positions[i + 3], edge.positions[i + 4], edge.positions[i + 5]);
          const d = pointToSegmentDistance(point, tmpA, tmpB);
          if (d < minSeg) minSeg = d;
        }
        if (minSeg < bestDist && minSeg <= thresholdDist) {
          bestDist = minSeg;
          bestEdgeIdx = ei;
        }
      }
      if (bestEdgeIdx >= 0) {
        handleEdgePicked(edges[bestEdgeIdx].id);
      } else {
        setSelectedEdge(null);
      }
    },
    [model, activeGunId, bboxSize, selectedEdgeId, setSelectedEdge]
  );

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
      camera={{ fov: 45, near: 0.01, far: 100000, position: [10, 10, 10] }}
      onPointerMissed={() => {
        if (!activeGunId) setSelectedEdge(null);
      }}
    >
      <SceneSetup />
      <CameraInitializer />

      <ambientLight intensity={0.45} color="#ffffff" />
      <hemisphereLight args={['#bcd6ff', '#2c3741', 0.5]} />
      <directionalLight
        position={[20, 30, 20]}
        intensity={1.3}
        color="#ffffff"
        castShadow
        shadow-mapSize={[2048, 2048]}
      />
      <directionalLight position={[-20, 15, -10]} intensity={0.6} color="#8aa0c8" />
      <directionalLight position={[5, -10, 15]} intensity={0.35} color="#a8b8d0" />

      <GroundPlane bboxSize={bboxSize} />

      {model && (
        <group name="workpiece">
          {model.meshes.map((mesh) => (
            <ModelMesh key={mesh.id} mesh={mesh} />
          ))}
          {model.edges.length > 0 && (
            <EdgesLayer edges={model.edges} bboxSize={bboxSize} />
          )}
        </group>
      )}

      {model && (
        <GlobalMeshClickHandler
          bboxSize={bboxSize}
          findNearestEdgeToPoint={findNearestEdgeToPoint}
          activeGunId={activeGunId}
        />
      )}

      {gunPoses.map((gun) => (
        <WeldingGun
          key={gun.id}
          pose={gun}
          bboxSize={bboxSize}
          isActive={activeGunId === gun.id && !gun.fixed}
          onActivate={() => setActiveGunId(gun.id)}
        />
      ))}
    </Canvas>
  );
}

function pointToSegmentDistance(
  p: THREE.Vector3,
  a: THREE.Vector3,
  b: THREE.Vector3
): number {
  const ab = new THREE.Vector3().subVectors(b, a);
  const ap = new THREE.Vector3().subVectors(p, a);
  const denom = ab.dot(ab);
  const t = denom > 0 ? Math.max(0, Math.min(1, ap.dot(ab) / denom)) : 0;
  const proj = a.clone().addScaledVector(ab, t);
  return p.distanceTo(proj);
}
