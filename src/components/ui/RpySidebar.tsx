import { useMemo, useState } from 'react';
import * as THREE from 'three';
import {
  ChevronRight,
  ChevronLeft,
  Trash2,
  GripVertical,
  RotateCcw,
  ListChecks,
  CircleDot,
} from 'lucide-react';
import { useAppStore } from '@/store/appStore';
import { quaternionToRPY } from '@/utils/math';
import type { GunPose } from '@/types';

function RAD(deg: number) { return deg * Math.PI / 180; }
function DEG(rad: number) { return rad * 180 / Math.PI; }

function formatNum(n: number, digits = 3) {
  const d = Math.pow(10, digits);
  const s = (Math.round(n * d) / d).toFixed(digits);
  return s;
}

export function RpySidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const gunPoses = useAppStore((s) => s.gunPoses);
  const activeGunId = useAppStore((s) => s.activeGunId);
  const setActiveGunId = useAppStore((s) => s.setActiveGunId);
  const removeGunPose = useAppStore((s) => s.removeGunPose);
  const fixGunPose = useAppStore((s) => s.fixGunPose);
  const updateGunPose = useAppStore((s) => s.updateGunPose);

  const sorted = useMemo(
    () => [...gunPoses].sort((a, b) => a.createdAt - b.createdAt),
    [gunPoses]
  );

  const fixedCount = sorted.filter((g) => g.fixed).length;

  if (collapsed) {
    return (
      <div className="absolute right-0 top-16 bottom-0 z-20 flex items-start pointer-events-none p-2">
        <button
          onClick={() => setCollapsed(false)}
          className="pointer-events-auto flex items-center justify-center w-9 h-20 rounded-l-xl bg-bg-panel border border-r-0 border-steel-700/70 shadow-lg text-steel-300 hover:text-white hover:bg-bg-surface transition-all"
          title="展开姿态列表"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
      </div>
    );
  }

  return (
    <div className="absolute right-0 top-16 bottom-0 z-20 w-[340px] flex flex-col bg-bg-panel/95 backdrop-blur-md border-l border-steel-700/70 shadow-2xl">
      <div className="flex items-center justify-between px-4 py-3 border-b border-steel-700/70">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-weld-600/20 border border-weld-500/40">
            <ListChecks className="w-4.5 h-4.5 text-weld-500" />
          </div>
          <div>
            <div className="text-sm font-semibold text-white">焊枪姿态</div>
            <div className="text-[11px] font-mono text-steel-400">
              已固定 {fixedCount} / {sorted.length}
            </div>
          </div>
        </div>
        <button
          onClick={() => setCollapsed(true)}
          className="flex items-center justify-center w-8 h-8 rounded-lg bg-bg-surface hover:bg-bg-hover border border-steel-700/80 text-steel-400 hover:text-white transition-all"
          title="收起面板"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2">
        {sorted.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full px-6 py-12 text-center">
            <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-bg-surface border border-steel-700/70 mb-4">
              <CircleDot className="w-7 h-7 text-steel-500" strokeWidth={1.5} />
            </div>
            <h3 className="text-sm font-semibold text-steel-200 mb-1.5">
              尚无焊枪姿态
            </h3>
            <p className="text-xs text-steel-500 leading-relaxed max-w-[240px]">
              在 3D 视图中点击工件上的任意边，
              <br />
              然后点击出现的橙色按钮添加焊枪
            </p>
          </div>
        )}

        {sorted.map((gun, idx) => (
          <GunPoseCard
            key={gun.id}
            index={idx + 1}
            gun={gun}
            isActive={activeGunId === gun.id && !gun.fixed}
            onActivate={() => {
              if (!gun.fixed) setActiveGunId(gun.id);
            }}
            onRemove={() => removeGunPose(gun.id)}
            onFix={() => fixGunPose(gun.id)}
            onUpdate={(upd) => updateGunPose(gun.id, upd)}
          />
        ))}
      </div>
    </div>
  );
}

function GunPoseCard({
  index,
  gun,
  isActive,
  onActivate,
  onRemove,
  onFix,
  onUpdate,
}: {
  index: number;
  gun: GunPose;
  isActive: boolean;
  onActivate: () => void;
  onRemove: () => void;
  onFix: () => void;
  onUpdate: (upd: Partial<GunPose>) => void;
}) {
  const isAdj = isActive;
  const statusClass = gun.fixed
    ? 'border-emerald-500/60 bg-emerald-500/[0.06]'
    : isAdj
    ? 'border-indigo-500/70 bg-indigo-500/[0.08] shadow-indigo-500/20 shadow-lg ring-1 ring-indigo-500/30'
    : 'border-steel-700/80 bg-bg-surface/60 hover:border-steel-500/70';
  const statusDot = gun.fixed
    ? 'bg-emerald-500 shadow-emerald-500/60'
    : isAdj
    ? 'bg-indigo-400 animate-pulse shadow-indigo-500/50'
    : 'bg-weld-500 shadow-weld-500/50';

  const applyDegRotation = (axis: 'x' | 'y' | 'z', deltaDeg: number) => {
    const cur = gun.rotation;
    const delta = RAD(deltaDeg);
    const rotMat = new THREE.Matrix4();
    rotMat.makeRotationFromEuler(new THREE.Euler(cur.x, cur.y, cur.z, 'XYZ'));
    const axisVec = new THREE.Vector3(
      axis === 'x' ? 1 : 0,
      axis === 'y' ? 1 : 0,
      axis === 'z' ? 1 : 0
    );
    const localAxis = axisVec.clone().applyMatrix4(rotMat).normalize();
    const q = new THREE.Quaternion().setFromAxisAngle(localAxis, delta);
    const currentQ = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(cur.x, cur.y, cur.z, 'XYZ')
    );
    const newQ = q.multiply(currentQ);
    const e = new THREE.Euler().setFromQuaternion(newQ, 'XYZ');
    const quatVec = { x: newQ.x, y: newQ.y, z: newQ.z, w: newQ.w };
    onUpdate({
      rotation: { x: e.x, y: e.y, z: e.z },
      quaternion: quatVec,
      rpy: quaternionToRPY(newQ),
    });
  };

  return (
    <div
      onClick={() => !gun.fixed && onActivate()}
      className={`group relative rounded-xl border p-3 ${statusClass} transition-all cursor-pointer`}
    >
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-2.5">
          <div className={`w-2.5 h-2.5 rounded-full shadow-sm ${statusDot}`} />
          <div className="flex items-baseline gap-1.5">
            <span className="text-xs font-mono text-steel-400 font-medium">#</span>
            <span className="text-base font-bold text-white font-mono leading-none">
              {String(index).padStart(2, '0')}
            </span>
          </div>
          <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-bg-panel/70 border border-steel-700/80 text-steel-200">
            {gun.fixed ? '已固定' : isAdj ? '调整中' : '待调整'}
          </span>
        </div>
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {!gun.fixed && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onFix();
              }}
              className="flex items-center justify-center w-7 h-7 rounded-md hover:bg-emerald-500/20 text-emerald-400 hover:text-emerald-300 transition-all"
              title="固定此姿态"
            >
              ✓
            </button>
          )}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
            className="flex items-center justify-center w-7 h-7 rounded-md hover:bg-red-500/20 text-steel-400 hover:text-red-400 transition-all"
            title="删除"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px] font-mono mb-2.5">
        <RPYRow
          label="Roll"
          color="text-red-400"
          value={DEG(gun.rpy.roll)}
        />
        <RPYRow
          label="Pitch"
          color="text-green-400"
          value={DEG(gun.rpy.pitch)}
        />
        <RPYRow
          label="Yaw"
          color="text-blue-400"
          value={DEG(gun.rpy.yaw)}
        />
        <div className="col-span-2 mt-0.5 pt-1.5 border-t border-steel-700/50">
          <div className="flex items-center gap-1 mb-1 text-steel-500">
            <GripVertical className="w-3 h-3" />
            <span className="text-[10px] uppercase tracking-wider">Position (mm)</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <div className="flex items-baseline gap-1">
              <span className="text-red-400 font-bold">X</span>
              <span className="text-steel-200">{formatNum(gun.position.x)}</span>
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-green-400 font-bold">Y</span>
              <span className="text-steel-200">{formatNum(gun.position.y)}</span>
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-blue-400 font-bold">Z</span>
              <span className="text-steel-200">{formatNum(gun.position.z)}</span>
            </div>
          </div>
        </div>
      </div>

      {!gun.fixed && isAdj && (
        <div className="pt-2 border-t border-indigo-500/30 space-y-1.5">
          <div className="text-[10px] uppercase tracking-wider text-indigo-300/80 font-semibold mb-1">
            微调（°）
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(['x', 'y', 'z'] as const).map((axis, i) => (
              <div key={axis} className="flex items-center gap-1">
                <span
                  className={`text-[10px] font-bold ${
                    i === 0 ? 'text-red-400' : i === 1 ? 'text-green-400' : 'text-blue-400'
                  }`}
                >
                  {axis.toUpperCase()}
                </span>
                <div className="flex-1 grid grid-cols-2 gap-1">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      applyDegRotation(axis, -5);
                    }}
                    className="flex items-center justify-center py-0.5 rounded text-[11px] font-mono bg-bg-panel hover:bg-bg-hover border border-steel-700 text-steel-200"
                  >
                    -5
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      applyDegRotation(axis, 5);
                    }}
                    className="flex items-center justify-center py-0.5 rounded text-[11px] font-mono bg-bg-panel hover:bg-bg-hover border border-steel-700 text-steel-200"
                  >
                    +5
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between mt-2 gap-2">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onFix();
              }}
              className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 border border-emerald-400/50 text-white text-xs font-semibold transition-all"
            >
              ✓ 固定 (Enter)
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                applyDegRotation('x', 0);
              }}
              className="flex items-center justify-center w-8 h-8 rounded-lg bg-bg-panel hover:bg-bg-hover border border-steel-700 text-steel-400 hover:text-white"
              title="重置旋转"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function RPYRow({
  label,
  color,
  value,
}: {
  label: string;
  color: string;
  value: number;
}) {
  return (
    <div className="flex items-center justify-between py-0.5">
      <span className={`${color} font-bold uppercase tracking-wider`}>{label}</span>
      <div className="flex items-baseline gap-0.5">
        <span className="text-white font-semibold">{formatNum(value, 2)}</span>
        <span className="text-steel-500">°</span>
      </div>
    </div>
  );
}
