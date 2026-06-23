import type * as THREE from 'three';

export interface RPY {
  roll: number;
  pitch: number;
  yaw: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface GunPose {
  id: string;
  position: Vec3;
  rotation: Vec3;
  rpy: RPY;
  quaternion: Vec3 & { w: number };
  fixed: boolean;
  attachedEdgeId: string;
  edgeMidpoint: Vec3;
  createdAt: number;
}

export interface ModelEdge {
  id: string;
  positions: Float32Array;
  indices: Uint32Array;
  midpoint: Vec3;
  length: number;
  tangent: Vec3;
}

export interface ParsedModel {
  name: string;
  meshes: ModelMesh[];
  edges: ModelEdge[];
  boundingBox: { min: Vec3; max: Vec3 };
}

export interface ModelMesh {
  id: string;
  name: string;
  positions: Float32Array;
  normals: Float32Array | null;
  indices: Uint32Array;
  color?: [number, number, number];
}

export interface AppStoreState {
  model: ParsedModel | null;
  modelFileName: string;
  modelLoading: boolean;
  modelLoadingProgress: number;
  modelError: string | null;
  occtReady: boolean;
  occtLoading: boolean;

  selectedEdgeId: string | null;
  gunPoses: GunPose[];
  activeGunId: string | null;

  overlayCamera: THREE.Camera | null;
  overlayViewport: { width: number; height: number };

  setOverlayProjection: (camera: THREE.Camera, vp: { width: number; height: number }) => void;
  setModel: (model: ParsedModel | null) => void;
  setModelFileName: (name: string) => void;
  setModelLoading: (loading: boolean, progress?: number) => void;
  setModelError: (error: string | null) => void;
  setOcctReady: (ready: boolean) => void;
  setOcctLoading: (loading: boolean) => void;

  setSelectedEdge: (edgeId: string | null) => void;
  addGunPose: (edgeId: string) => void;
  updateGunPose: (gunId: string, update: Partial<GunPose>) => void;
  fixGunPose: (gunId: string) => void;
  removeGunPose: (gunId: string) => void;
  setActiveGunId: (gunId: string | null) => void;
  clearAll: () => void;
}
