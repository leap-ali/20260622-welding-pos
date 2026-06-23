import * as THREE from 'three';
import type { RPY, Vec3 } from '@/types';

export const RAD2DEG = 180 / Math.PI;
export const DEG2RAD = Math.PI / 180;

export function vec3ToThree(v: Vec3): THREE.Vector3 {
  return new THREE.Vector3(v.x, v.y, v.z);
}

export function threeToVec3(v: THREE.Vector3): Vec3 {
  return { x: v.x, y: v.y, z: v.z };
}

export function quaternionToRPY(q: THREE.Quaternion): RPY {
  const euler = new THREE.Euler().setFromQuaternion(q, 'ZYX');
  return {
    roll: euler.x,
    pitch: euler.y,
    yaw: euler.z,
  };
}

export function eulerToRPY(euler: THREE.Euler): RPY {
  const q = new THREE.Quaternion().setFromEuler(euler);
  return quaternionToRPY(q);
}

export function quaternionToVec4(q: THREE.Quaternion): Vec3 & { w: number } {
  return { x: q.x, y: q.y, z: q.z, w: q.w };
}

export function formatAngle(rad: number): string {
  const deg = (rad * RAD2DEG).toFixed(2);
  return `${deg}°`;
}

export function uid(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function computeEdgeTangent(
  positions: Float32Array,
  indices: Uint32Array
): Vec3 {
  if (indices.length >= 2) {
    const i0 = indices[0] * 3;
    const i1 = indices[indices.length - 1] * 3;
    const p0 = new THREE.Vector3(positions[i0], positions[i0 + 1], positions[i0 + 2]);
    const p1 = new THREE.Vector3(positions[i1], positions[i1 + 1], positions[i1 + 2]);
    const tangent = p1.clone().sub(p0).normalize();
    return threeToVec3(tangent);
  }
  return { x: 0, y: 0, z: 1 };
}

export function computeEdgeMidpoint(positions: Float32Array, indices: Uint32Array): Vec3 {
  let min = new THREE.Vector3(Infinity, Infinity, Infinity);
  let max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  const count = indices.length || positions.length / 3;
  const stride = indices.length ? 1 : 3;
  for (let i = 0; i < count; i++) {
    const idx = indices.length ? indices[i] * 3 : i * 3;
    const x = positions[idx];
    const y = positions[idx + 1];
    const z = positions[idx + 2];
    if (x < min.x) min.x = x;
    if (y < min.y) min.y = y;
    if (z < min.z) min.z = z;
    if (x > max.x) max.x = x;
    if (y > max.y) max.y = y;
    if (z > max.z) max.z = z;
  }
  return threeToVec3(min.clone().add(max).multiplyScalar(0.5));
}

export function computeEdgeLength(positions: Float32Array, indices: Uint32Array): number {
  let total = 0;
  const count = (indices.length || positions.length / 3) - 1;
  for (let i = 0; i < count; i++) {
    const i0 = indices.length ? indices[i] * 3 : i * 3;
    const i1 = indices.length ? indices[i + 1] * 3 : (i + 1) * 3;
    const dx = positions[i1] - positions[i0];
    const dy = positions[i1 + 1] - positions[i0 + 1];
    const dz = positions[i1 + 2] - positions[i0 + 2];
    total += Math.sqrt(dx * dx + dy * dy + dz * dz);
  }
  return total;
}

export function buildGunInitialOrientation(
  midpoint: Vec3,
  tangent: Vec3
): { position: Vec3; rotation: Vec3 } {
  const gunDirection = new THREE.Vector3(0, 0, -1);
  const edgeTangent = new THREE.Vector3(tangent.x, tangent.y, tangent.z).normalize();
  const worldUp = new THREE.Vector3(0, 0, 1);
  let perp = new THREE.Vector3().crossVectors(edgeTangent, worldUp);
  if (perp.lengthSq() < 1e-6) {
    perp = new THREE.Vector3(1, 0, 0);
  } else {
    perp.normalize();
  }
  const normal = new THREE.Vector3().crossVectors(edgeTangent, perp).normalize();
  const weldApproach = perp.clone().add(normal).multiplyScalar(0.5).normalize();
  const standoff = new THREE.Vector3().copy(midpoint).addScaledVector(weldApproach, 0.5);

  const m = new THREE.Matrix4().lookAt(
    new THREE.Vector3(0, 0, 0),
    weldApproach.clone().multiplyScalar(-1),
    worldUp
  );
  const q = new THREE.Quaternion().setFromRotationMatrix(m);
  const e = new THREE.Euler().setFromQuaternion(q, 'XYZ');

  return {
    position: threeToVec3(standoff),
    rotation: { x: e.x, y: e.y, z: e.z },
  };
}

export function downloadJSON(filename: string, data: unknown): void {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
