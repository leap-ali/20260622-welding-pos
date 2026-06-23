import { useMemo } from 'react';
import * as THREE from 'three';
import type { ModelEdge } from '@/types';
import { useAppStore } from '@/store/appStore';

interface Props {
  edges: ModelEdge[];
  bboxSize: number;
}

export function EdgesLayer({ edges }: Props) {
  const selectedEdgeId = useAppStore((s) => s.selectedEdgeId);

  const baseGeom = useMemo(() => {
    const allPts: number[] = [];
    for (const edge of edges) {
      for (let i = 0; i + 3 < edge.positions.length; i += 3) {
        allPts.push(
          edge.positions[i],
          edge.positions[i + 1],
          edge.positions[i + 2]
        );
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(allPts, 3));
    return g;
  }, [edges]);

  return (
    <group name="edges-layer">
      <lineSegments geometry={baseGeom}>
        <lineBasicMaterial
          color="#3a4754"
          transparent
          opacity={0.55}
          linewidth={1}
        />
      </lineSegments>

      {edges.map((edge) =>
        edge.id === selectedEdgeId ? (
          <HighlightedEdge key={`h-${edge.id}`} positions={edge.positions} />
        ) : null
      )}
    </group>
  );
}

function HighlightedEdge({ positions }: { positions: Float32Array }) {
  const geom = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(positions.slice(), 3)
    );
    return g;
  }, [positions]);
  return (
    <lineSegments geometry={geom}>
      <lineBasicMaterial
        color="#ff8a1a"
        transparent
        opacity={0.95}
        linewidth={3}
      />
    </lineSegments>
  );
}
