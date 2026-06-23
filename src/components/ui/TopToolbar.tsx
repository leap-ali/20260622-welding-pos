import { useMemo } from 'react';
import {
  Upload,
  Download,
  RotateCcw,
  Wrench,
  FileWarning,
  Loader2,
  Layers,
  CheckCircle2,
} from 'lucide-react';
import { useDropzone } from 'react-dropzone';
import { useAppStore } from '@/store/appStore';
import { initOcctImport, readSTEPFile } from '@/utils/occt';
import { downloadJSON } from '@/utils/math';
import type { GunPose, Vec3, RPY } from '@/types';

function formatNum(n: number, digits = 4) {
  return n.toFixed(digits);
}

export function TopToolbar() {
  const setModel = useAppStore((s) => s.setModel);
  const setModelFileName = useAppStore((s) => s.setModelFileName);
  const setModelLoading = useAppStore((s) => s.setModelLoading);
  const setModelError = useAppStore((s) => s.setModelError);
  const setOcctLoading = useAppStore((s) => s.setOcctLoading);
  const setOcctReady = useAppStore((s) => s.setOcctReady);
  const occtReady = useAppStore((s) => s.occtReady);
  const occtLoading = useAppStore((s) => s.occtLoading);
  const modelFileName = useAppStore((s) => s.modelFileName);
  const modelLoading = useAppStore((s) => s.modelLoading);
  const modelError = useAppStore((s) => s.modelError);
  const clearAll = useAppStore((s) => s.clearAll);
  const gunPoses = useAppStore((s) => s.gunPoses);
  const fixedCount = useMemo(() => gunPoses.filter((g) => g.fixed).length, [gunPoses]);
  const model = useAppStore((s) => s.model);

  const onFileSelected = async (files: File[]) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    setModelError(null);
    setModelLoading(true, 0);
    try {
      if (!occtReady) {
        setOcctLoading(true);
        await initOcctImport();
        setOcctReady(true);
        setOcctLoading(false);
      }
      const parsed = await readSTEPFile(file, {
        onProgress: (phase) => {
          const phases = ['正在加载 OCCT 引擎', '正在读取 STEP 文件', '正在解析 STEP 模型', '正在转换为 3D 模型', '正在提取模型边'];
          const idx = phases.findIndex((p) => phase.includes(p) || p.includes(phase));
          setModelLoading(true, Math.min(0.85, idx >= 0 ? (idx + 1) * 0.18 : 0.5));
        },
      });
      setModelLoading(true, 0.95);
      setModel(parsed);
      setModelFileName(file.name);
      setModelLoading(false, 1);
    } catch (err) {
      console.error(err);
      setModelError(err instanceof Error ? err.message : String(err));
      setModelLoading(false, 0);
    }
  };

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop: onFileSelected,
    accept: {
      'application/step': ['.step', '.stp'],
      'application/octet-stream': ['.step', '.stp'],
    },
    maxFiles: 1,
    noClick: true,
  });

  const handleExport = () => {
    const poses = gunPoses.filter((g) => g.fixed);
    const toRad = (v: number) => v;
    const convertPos = (p: Vec3 | (Vec3 & { w: number })): Vec3 => {
      const vp = p as Vec3 & { w?: number };
      return { x: vp.x, y: vp.y, z: vp.z };
    };
    const convertRpy = (r: RPY) => ({
      roll: toRad(r.roll),
      pitch: toRad(r.pitch),
      yaw: toRad(r.yaw),
      roll_deg: r.roll * (180 / Math.PI),
      pitch_deg: r.pitch * (180 / Math.PI),
      yaw_deg: r.yaw * (180 / Math.PI),
    });
    const convertQuat = (q: Vec3 & { w: number }) => ({ x: q.x, y: q.y, z: q.z, w: q.w });
    const out: {
      version: string;
      exportDate: string;
      modelName: string;
      summary: { total: number; fixed: number };
      boundingBox?: { min: Vec3; max: Vec3 };
      gunPoses: {
        id: string;
        index: number;
        position: Vec3;
        rpy: unknown;
        rpy_degrees: unknown;
        quaternion: unknown;
        edgeMidpoint: Vec3;
        attachedEdgeId: string;
      }[];
    } = {
      version: '1.0',
      exportDate: new Date().toISOString(),
      modelName: modelFileName,
      summary: { total: gunPoses.length, fixed: poses.length },
      boundingBox: model ? { min: model.boundingBox.min, max: model.boundingBox.max } : undefined,
      gunPoses: poses.map((g: GunPose, i) => ({
        id: g.id,
        index: i + 1,
        position: convertPos(g.position),
        rpy: convertRpy(g.rpy),
        rpy_degrees: convertRpy(g.rpy),
        quaternion: convertQuat(g.quaternion),
        edgeMidpoint: convertPos(g.edgeMidpoint),
        attachedEdgeId: g.attachedEdgeId,
      })),
    };
    const base = modelFileName.replace(/\.(step|stp)$/i, '') || 'welding-poses';
    const dateStr = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const filename = `${base}-welding-poses-${dateStr}.json`;
    downloadJSON(filename, out);
  };

  return (
    <div
      {...getRootProps()}
      className={`absolute top-0 left-0 right-0 z-20 ${isDragActive ? 'dropzone-active' : ''}`}
    >
      <input {...getInputProps()} />
      <div className="flex items-center justify-between px-5 py-3 bg-bg-panel/90 backdrop-blur-md border-b border-steel-700/60">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-weld-600/15 border border-weld-600/30">
            <Wrench className="w-4 h-4 text-weld-500" strokeWidth={2.2} />
            <span className="text-sm font-semibold text-weld-400 tracking-wide">
              焊接姿态调试工具
            </span>
          </div>
          {modelFileName && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-bg-surface/80 border border-steel-700/80">
              <Layers className="w-4 h-4 text-steel-300" />
              <span className="text-sm font-medium text-steel-100 max-w-[220px] truncate">
                {modelFileName}
              </span>
              {model?.edges.length && (
                <span className="text-xs font-mono text-steel-400">
                  {model.edges.length} 边
                </span>
              )}
            </div>
          )}
          {modelLoading && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-blue-500/10 border border-blue-500/30">
              <Loader2 className="w-4 h-4 text-blue-400 animate-spin" />
              <span className="text-xs font-medium text-blue-300">正在加载模型...</span>
            </div>
          )}
          {modelError && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/30">
              <FileWarning className="w-4 h-4 text-red-400" />
              <span className="text-xs font-medium text-red-300 max-w-[240px] truncate">
                错误: {modelError}
              </span>
            </div>
          )}
          {occtLoading && !modelLoading && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-indigo-500/10 border border-indigo-500/30">
              <Loader2 className="w-4 h-4 text-indigo-400 animate-spin" />
              <span className="text-xs font-medium text-indigo-300">OCCT 引擎加载中...</span>
            </div>
          )}
          {occtReady && !modelLoading && (
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/25">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-[11px] font-medium text-emerald-300">OCCT 就绪</span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              open();
            }}
            className="group flex items-center gap-2 px-3.5 py-2 rounded-lg bg-bg-surface hover:bg-bg-hover border border-steel-600/80 hover:border-steel-400/70 transition-all text-sm font-medium text-steel-100"
          >
            <Upload className="w-4 h-4 text-steel-300 group-hover:text-white transition-colors" />
            <span>导入 STEP</span>
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleExport();
            }}
            disabled={fixedCount === 0}
            className="group flex items-center gap-2 px-3.5 py-2 rounded-lg bg-weld-600 hover:bg-weld-500 disabled:bg-bg-surface disabled:opacity-60 disabled:cursor-not-allowed border border-weld-500/60 disabled:border-steel-600/80 hover:shadow-weld-glow transition-all text-sm font-semibold text-white disabled:text-steel-300"
          >
            <Download className="w-4 h-4" />
            <span>导出 JSON</span>
            {fixedCount > 0 && (
              <span className="px-1.5 py-0.5 rounded text-[11px] font-mono bg-white/15 ml-1">
                {fixedCount}
              </span>
            )}
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              clearAll();
            }}
            className="group flex items-center gap-2 px-3 py-2 rounded-lg bg-bg-surface hover:bg-red-500/15 border border-steel-600/80 hover:border-red-500/60 transition-all text-sm font-medium text-steel-200 hover:text-red-300"
            title="重置全部"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>
      {isDragActive && (
        <div className="absolute left-0 right-0 top-[64px] bottom-0 flex items-center justify-center bg-weld-500/5 border-4 border-dashed border-weld-500/60 pointer-events-none">
          <div className="flex flex-col items-center gap-3 px-8 py-6 rounded-xl bg-bg-panel/95 border border-weld-500/40 shadow-weld-glow-lg">
            <Upload className="w-10 h-10 text-weld-400" strokeWidth={1.8} />
            <div className="text-lg font-semibold text-white">释放以导入 STEP 模型</div>
            <div className="text-xs text-steel-400">支持 .step / .stp 格式</div>
          </div>
        </div>
      )}
    </div>
  );
}
