import { create } from 'zustand';
import type { AppStoreState, GunPose, ParsedModel } from '@/types';
import {
  uid,
  buildGunInitialOrientation,
  quaternionToRPY,
  quaternionToVec4,
} from '@/utils/math';
import * as THREE from 'three';

export const useAppStore = create<AppStoreState>((set, get) => ({
  model: null,
  modelFileName: '',
  modelLoading: false,
  modelLoadingProgress: 0,
  modelError: null,
  occtReady: false,
  occtLoading: false,

  selectedEdgeId: null,
  gunPoses: [],
  activeGunId: null,

  overlayCamera: null as THREE.Camera | null,
  overlayViewport: { width: 0, height: 0 },

  setOverlayProjection: (camera: THREE.Camera, vp: { width: number; height: number }) =>
    set({ overlayCamera: camera, overlayViewport: vp }),

  setModel: (model: ParsedModel | null) =>
    set({ model, selectedEdgeId: null, gunPoses: [], activeGunId: null }),
  setModelFileName: (name: string) => set({ modelFileName: name }),
  setModelLoading: (loading: boolean, progress = 0) =>
    set({ modelLoading: loading, modelLoadingProgress: progress }),
  setModelError: (error: string | null) => set({ modelError: error }),
  setOcctReady: (ready: boolean) => set({ occtReady: ready }),
  setOcctLoading: (loading: boolean) => set({ occtLoading: loading }),

  setSelectedEdge: (edgeId: string | null) =>
    set({ selectedEdgeId: edgeId, activeGunId: null }),

  addGunPose: (edgeId: string) => {
    const model = get().model;
    if (!model) return;
    const edge = model.edges.find((e) => e.id === edgeId);
    if (!edge) return;

    const init = buildGunInitialOrientation(edge.midpoint, edge.tangent);
    const euler = new THREE.Euler(init.rotation.x, init.rotation.y, init.rotation.z, 'XYZ');
    const quat = new THREE.Quaternion().setFromEuler(euler);
    const rpy = quaternionToRPY(quat);

    const pose: GunPose = {
      id: uid('gun'),
      position: init.position,
      rotation: init.rotation,
      rpy,
      quaternion: quaternionToVec4(quat),
      fixed: false,
      attachedEdgeId: edgeId,
      edgeMidpoint: edge.midpoint,
      createdAt: Date.now(),
    };

    set((state) => ({
      gunPoses: [...state.gunPoses, pose],
      activeGunId: pose.id,
      selectedEdgeId: null,
    }));
  },

  updateGunPose: (gunId: string, update: Partial<GunPose>) =>
    set((state) => ({
      gunPoses: state.gunPoses.map((g) =>
        g.id === gunId ? { ...g, ...update } : g
      ),
    })),

  fixGunPose: (gunId: string) => {
    const g = get().gunPoses.find((x) => x.id === gunId);
    if (!g) return;
    const euler = new THREE.Euler(g.rotation.x, g.rotation.y, g.rotation.z, 'XYZ');
    const quat = new THREE.Quaternion().setFromEuler(euler);
    const rpy = quaternionToRPY(quat);
    set((state) => ({
      gunPoses: state.gunPoses.map((gp) =>
        gp.id === gunId ? { ...gp, fixed: true, rpy, quaternion: quaternionToVec4(quat) } : gp
      ),
      activeGunId: null,
    }));
  },

  removeGunPose: (gunId: string) =>
    set((state) => ({
      gunPoses: state.gunPoses.filter((gp) => gp.id !== gunId),
      activeGunId: state.activeGunId === gunId ? null : state.activeGunId,
    })),

  setActiveGunId: (gunId: string | null) => set({ activeGunId: gunId }),

  clearAll: () =>
    set({
      model: null,
      modelFileName: '',
      selectedEdgeId: null,
      gunPoses: [],
      activeGunId: null,
      modelError: null,
    }),
}));
