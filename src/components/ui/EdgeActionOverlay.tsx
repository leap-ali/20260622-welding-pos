import { useMemo, useRef, useEffect, useState } from 'react';
import * as THREE from 'three';
import { useAppStore } from '@/store/appStore';
import { Sparkles, RotateCw, X } from 'lucide-react';

export function EdgeActionOverlay() {
  const model = useAppStore((s) => s.model);
  const selectedEdgeId = useAppStore((s) => s.selectedEdgeId);
  const addGunPose = useAppStore((s) => s.addGunPose);
  const activeGunId = useAppStore((s) => s.activeGunId);
  const fixGunPose = useAppStore((s) => s.fixGunPose);
  const setSelectedEdge = useAppStore((s) => s.setSelectedEdge);

  const edge = useMemo(() => {
    if (!model || !selectedEdgeId) return null;
    return model.edges.find((e) => e.id === selectedEdgeId) || null;
  }, [model, selectedEdgeId]);

  const activeGun = useMemo(() => {
    if (!model) return null;
    const list = useAppStore.getState().gunPoses;
    return list.find((g) => g.id === activeGunId);
  }, [model, activeGunId]);

  return (
    <>
      {edge && (
        <EdgeActionButton
          edgeId={edge.id}
          midpoint={edge.midpoint}
          onAdd={() => {
            addGunPose(edge.id);
          }}
          onCancel={() => setSelectedEdge(null)}
        />
      )}
      {activeGun && !activeGun.fixed && (
        <RotateInstructions position={activeGun.position} />
      )}
      <StatusHints />
    </>
  );
}

function project3D(
  p: { x: number; y: number; z: number },
  camera: THREE.Camera,
  size: { width: number; height: number }
) {
  const v = new THREE.Vector3(p.x, p.y, p.z).project(camera);
  return {
    x: (v.x * 0.5 + 0.5) * size.width,
    y: (-v.y * 0.5 + 0.5) * size.height,
    behind: v.z > 1,
  };
}

function useScreenProjection(p: { x: number; y: number; z: number }) {
  const camera = useAppStore((s) => s.overlayCamera);
  const vp = useAppStore((s) => s.overlayViewport);
  const [, forceUpdate] = useState(0);
  useEffect(() => {
    const id = setInterval(() => forceUpdate((n) => n + 1), 50);
    return () => clearInterval(id);
  }, []);
  if (!camera || vp.width <= 0 || vp.height <= 0) return null;
  return project3D(p, camera, vp);
}

function EdgeActionButton({
  edgeId,
  midpoint,
  onAdd,
  onCancel,
}: {
  edgeId: string;
  midpoint: { x: number; y: number; z: number };
  onAdd: () => void;
  onCancel: () => void;
}) {
  const pos = useScreenProjection(midpoint);
  const containerRef = useRef<HTMLDivElement>(null);

  if (!pos || pos.behind) return null;

  return (
    <div
      ref={containerRef}
      data-edge-action-for={edgeId}
      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full"
      style={{ left: pos.x, top: pos.y - 12 }}
    >
      <div className="flex flex-col items-center pointer-events-auto gap-1.5">
        <div className="relative group">
          <button
            onClick={onAdd}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-weld-600 hover:bg-weld-500 border border-weld-500/70 shadow-weld-glow animate-pulse-weld transition-all text-white font-semibold text-sm"
          >
            <Sparkles className="w-4 h-4" />
            <span>添加焊枪姿态</span>
          </button>
          <button
            onClick={onCancel}
            className="absolute -top-2 -right-2 flex items-center justify-center w-5 h-5 rounded-full bg-bg-panel border border-steel-600 text-steel-300 hover:text-white hover:bg-red-500/30 hover:border-red-500/60 transition-all"
            title="取消选择"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
        <div className="w-px h-3 bg-weld-500/60" />
        <div className="w-2 h-2 rounded-full bg-weld-500 shadow-weld-glow" />
      </div>
    </div>
  );
}

function RotateInstructions({
  position,
}: {
  position: { x: number; y: number; z: number };
}) {
  const pos = useScreenProjection(position);
  const activeGunId = useAppStore((s) => s.activeGunId);
  const fixGunPose = useAppStore((s) => s.fixGunPose);

  if (!pos || pos.behind) return null;

  return (
    <div
      className="pointer-events-none absolute z-10 -translate-x-1/2 translate-y-4"
      style={{ left: pos.x, top: pos.y }}
    >
      <div className="flex flex-col items-center pointer-events-auto gap-2">
        <div className="flex flex-col items-center px-3.5 py-2.5 rounded-xl bg-indigo-500/15 border border-indigo-400/40 backdrop-blur-md shadow-lg">
          <div className="flex items-center gap-1.5 mb-1">
            <RotateCw className="w-3.5 h-3.5 text-indigo-300" />
            <span className="text-xs font-semibold text-indigo-200">
              旋转焊枪调整姿态
            </span>
          </div>
          <div className="flex items-center gap-2 text-[11px] font-mono text-steel-200">
            <kbd className="px-1.5 py-0.5 rounded bg-bg-panel border border-steel-600 text-steel-100 shadow-sm">
              Enter
            </kbd>
            <span className="text-steel-300">固定姿态</span>
            <span className="mx-0.5 text-steel-600">·</span>
            <kbd className="px-1.5 py-0.5 rounded bg-bg-panel border border-steel-600 text-steel-100 shadow-sm">
              Esc
            </kbd>
            <span className="text-steel-300">取消</span>
          </div>
        </div>
        <button
          onClick={() => fixGunPose(activeGunId!)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 border border-emerald-400/50 shadow-emerald-500/20 transition-all text-white text-xs font-semibold"
        >
          ✓ 固定姿态 (Enter)
        </button>
      </div>
    </div>
  );
}

function StatusHints() {
  const model = useAppStore((s) => s.model);
  const selectedEdgeId = useAppStore((s) => s.selectedEdgeId);
  const gunPoses = useAppStore((s) => s.gunPoses);
  const activeGunId = useAppStore((s) => s.activeGunId);

  const hint = useMemo(() => {
    if (!model) return '提示: 点击上方 "导入 STEP" 按钮或拖拽文件到页面以加载工件模型';
    if (activeGunId) return '当前模式: 调整焊枪姿态 · 用鼠标拖动彩色环形进行旋转';
    if (selectedEdgeId) return '当前模式: 已选中边 · 点击 "添加焊枪姿态" 按钮添加焊枪';
    if (model.edges.length === 0) return '提示: 模型解析成功，但未提取到任何边';
    return `当前模式: 选择边 · 点击模型上的任意边进行选中 · 共 ${model.edges.length} 条边 · ${gunPoses.filter(g=>g.fixed).length}/${gunPoses.length} 已固定`;
  }, [model, selectedEdgeId, gunPoses, activeGunId]);

  return (
    <div className="absolute bottom-0 left-0 right-0 z-10 flex justify-center pointer-events-none px-4 pb-4">
      <div className="pointer-events-auto px-4 py-2 rounded-xl bg-bg-panel/90 backdrop-blur-md border border-steel-700/60 shadow-lg">
        <p className="text-xs font-medium text-steel-200">{hint}</p>
      </div>
    </div>
  );
}
