import { useMemo } from 'react';
import * as THREE from 'three';
import type { ModelMesh as ModelMeshType } from '@/types';

interface Props {
  mesh: ModelMeshType;
}

export function ModelMesh({ mesh }: Props) {
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
    if (mesh.normals) {
      g.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 3));
    } else {
      g.computeVertexNormals();
    }
    g.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }, [mesh]);

  const color = mesh.color
    ? new THREE.Color(mesh.color[0], mesh.color[1], mesh.color[2])
    : new THREE.Color('#7a8694');

  return (
    <mesh
      geometry={geometry}
      userData={{ meshId: mesh.id, type: 'face' }}
    >
      <meshStandardMaterial
        color={color}
        metalness={0.8}
        roughness={0.35}
        flatShading={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}
