import { useEffect } from 'react';
import { useDropzone } from 'react-dropzone';
import { useAppStore } from '@/store/appStore';
import { SceneCanvas } from '@/components/three/SceneCanvas';
import { TopToolbar } from '@/components/ui/TopToolbar';
import { EdgeActionOverlay } from '@/components/ui/EdgeActionOverlay';
import { RpySidebar } from '@/components/ui/RpySidebar';
import { initOcctImport } from '@/utils/occt';
import { uid } from '@/utils/math';
import type { ParsedModel, ModelMesh, ModelEdge, Vec3 } from '@/types';

function generateCubeDemoModel(size = 100): ParsedModel {
  const s = size;
  const hs = s / 2;
  const positions = new Float32Array([
    -hs, -hs,  hs,   hs, -hs,  hs,   hs,  hs,  hs,  -hs,  hs,  hs,
     hs, -hs, -hs,  -hs, -hs, -hs,  -hs,  hs, -hs,   hs,  hs, -hs,
    -hs,  hs,  hs,   hs,  hs,  hs,   hs,  hs, -hs,  -hs,  hs, -hs,
    -hs, -hs, -hs,   hs, -hs, -hs,   hs, -hs,  hs,  -hs, -hs,  hs,
     hs, -hs,  hs,   hs, -hs, -hs,   hs,  hs, -hs,   hs,  hs,  hs,
    -hs, -hs, -hs,  -hs, -hs,  hs,  -hs,  hs,  hs,  -hs,  hs, -hs,
  ]);
  const faces = [
    0,1,2, 0,2,3,     4,5,6, 4,6,7,
    8,9,10, 8,10,11,  12,13,14, 12,14,15,
    16,17,18, 16,18,19, 20,21,22, 20,22,23,
  ];
  const indices = new Uint32Array(faces);
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < positions.length; i += 9) {
    const ax = positions[i+3]-positions[i], ay = positions[i+4]-positions[i+1], az = positions[i+5]-positions[i+2];
    const bx = positions[i+6]-positions[i], by = positions[i+7]-positions[i+1], bz = positions[i+8]-positions[i+2];
    const nx = ay*bz - az*by, ny = az*bx - ax*bz, nz = ax*by - ay*bx;
    const l = Math.hypot(nx, ny, nz) || 1;
    for (let k = 0; k < 3; k++) { normals[i+k*3] = nx/l; normals[i+k*3+1] = ny/l; normals[i+k*3+2] = nz/l; }
  }
  const cubeMesh: ModelMesh = {
    id: uid('mesh'),
    name: 'demo_cube',
    positions,
    normals,
    indices,
    color: [0.6, 0.65, 0.72],
  };

  const corners: [number, number, number][] = [
    [-hs, -hs,  hs], [ hs, -hs,  hs], [ hs,  hs,  hs], [-hs,  hs,  hs],
    [-hs, -hs, -hs], [ hs, -hs, -hs], [ hs,  hs, -hs], [-hs,  hs, -hs],
  ];
  const edgeCorners: [number, number][] = [
    [0,1],[1,2],[2,3],[3,0],
    [4,5],[5,6],[6,7],[7,4],
    [0,4],[1,5],[2,6],[3,7],
  ];
  function mid(a: Vec3, b: Vec3): Vec3 { return { x:(a.x+b.x)/2, y:(a.y+b.y)/2, z:(a.z+b.z)/2 }; }
  function tang(a: Vec3, b: Vec3): Vec3 {
    const dx = b.x-a.x, dy = b.y-a.y, dz = b.z-a.z;
    const l = Math.hypot(dx,dy,dz)||1; return { x:dx/l, y:dy/l, z:dz/l };
  }
  function len(a: Vec3, b: Vec3): number { return Math.hypot(b.x-a.x, b.y-a.y, b.z-a.z); }
  const edges: ModelEdge[] = edgeCorners.map(([ai, bi], idx) => {
    const ca = corners[ai], cb = corners[bi];
    const a: Vec3 = { x: ca[0], y: ca[1], z: ca[2] };
    const b: Vec3 = { x: cb[0], y: cb[1], z: cb[2] };
    const segCount = 10;
    const posArr = new Float32Array(segCount * 6);
    for (let k = 0; k < segCount; k++) {
      const t1 = k / segCount, t2 = (k + 1) / segCount;
      posArr[k*6]   = a.x + (b.x-a.x)*t1;
      posArr[k*6+1] = a.y + (b.y-a.y)*t1;
      posArr[k*6+2] = a.z + (b.z-a.z)*t1;
      posArr[k*6+3] = a.x + (b.x-a.x)*t2;
      posArr[k*6+4] = a.y + (b.y-a.y)*t2;
      posArr[k*6+5] = a.z + (b.z-a.z)*t2;
    }
    const indicesArr = new Uint32Array(segCount * 2);
    for (let k = 0; k < segCount; k++) { indicesArr[k*2]=k*2; indicesArr[k*2+1]=k*2+1; }
    return {
      id: `edge-demo-${idx}`,
      positions: posArr,
      indices: indicesArr,
      midpoint: mid(a, b),
      length: len(a, b),
      tangent: tang(a, b),
    };
  });

  return {
    name: 'demo_cube',
    meshes: [cubeMesh],
    edges,
    boundingBox: {
      min: { x: -hs, y: -hs, z: -hs },
      max: { x: hs, y: hs, z: hs },
    },
  };
}

export default function Home() {
  const model = useAppStore((s) => s.model);
  const occtReady = useAppStore((s) => s.occtReady);
  const setOcctReady = useAppStore((s) => s.setOcctReady);
  const setOcctLoading = useAppStore((s) => s.setOcctLoading);
  const occtLoading = useAppStore((s) => s.occtLoading);
  const modelLoading = useAppStore((s) => s.modelLoading);
  const setModelLoading = useAppStore((s) => s.setModelLoading);
  const setModelError = useAppStore((s) => s.setModelError);
  const setModel = useAppStore((s) => s.setModel);
  const setModelFileName = useAppStore((s) => s.setModelFileName);
  const readStep = useAppStore((s) => s.modelFileName);

  useEffect(() => {
    let cancelled = false;
    setOcctLoading(true);
    initOcctImport()
      .then(() => {
        if (!cancelled) {
          setOcctReady(true);
          setOcctLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          console.warn('OCCT preload failed:', err);
          setOcctLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [setOcctReady, setOcctLoading]);

  void readStep;

  return (
    <div className="relative w-full h-full">
      <SceneCanvas />
      {!model && !modelLoading && (
        <EmptyImportState
          occtReady={occtReady}
          occtLoading={occtLoading}
          onImport={async (file) => {
            setModelError(null);
            setModelLoading(true, 0);
            try {
              if (!occtReady) {
                setOcctLoading(true);
                await initOcctImport();
                setOcctReady(true);
                setOcctLoading(false);
              }
              const { readSTEPFile } = await import('@/utils/occt');
              const parsed = await readSTEPFile(file, {
                onProgress: (phase) => {
                  const phases = [
                    '正在加载 OCCT 引擎',
                    '正在读取 STEP 文件',
                    '正在解析 STEP 模型',
                    '正在转换为 3D 模型',
                    '正在提取模型边',
                  ];
                  const idx = phases.findIndex(
                    (p) => phase.includes(p) || p.includes(phase)
                  );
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
          }}
          onGenerateDemo={() => {
            const demo = generateCubeDemoModel(100);
            setModel(demo);
            setModelFileName('demo_cube (测试模型)');
          }}
        />
      )}
      <TopToolbar />
      {model && (
        <>
          <EdgeActionOverlay />
          <RpySidebar />
        </>
      )}
    </div>
  );
}

function EmptyImportState({
  occtReady,
  occtLoading,
  onImport,
  onGenerateDemo,
}: {
  occtReady: boolean;
  occtLoading: boolean;
  onImport: (file: File) => void;
  onGenerateDemo: () => void;
}) {
  const {
    getRootProps,
    getInputProps,
    isDragActive,
    open,
  } = useDropzone({
    onDrop: (files) => files.length > 0 && onImport(files[0]),
    accept: {
      'application/step': ['.step', '.stp'],
      'application/octet-stream': ['.step', '.stp'],
    },
    maxFiles: 1,
  });

  return (
    <div
      {...getRootProps()}
      className={`absolute inset-0 z-30 flex items-center justify-center pointer-events-auto ${
        isDragActive ? 'dropzone-active' : ''
      }`}
    >
      <input {...getInputProps()} />
      <div
        onClick={(e) => {
          e.stopPropagation();
          open();
        }}
        className={`w-[500px] max-w-[92vw] rounded-2xl border-2 border-dashed p-9 cursor-pointer transition-all ${
          isDragActive
            ? 'bg-weld-500/10 border-weld-500/80 shadow-weld-glow-lg scale-[1.01]'
            : 'bg-bg-panel/70 border-steel-600/70 hover:border-weld-500/60 hover:bg-bg-surface/50 backdrop-blur-md'
        }`}
      >
        <div className="flex flex-col items-center text-center">
          <div className="relative mb-5">
            <div className="absolute inset-0 rounded-full bg-weld-500/15 blur-2xl animate-pulse" />
            <div className="relative w-18 h-18 rounded-2xl bg-weld-600/25 border border-weld-500/50 flex items-center justify-center shadow-weld-glow" style={{width: '72px', height: '72px'}}>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.6}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="text-weld-400"
                style={{width: '36px', height: '36px'}}
              >
                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                <line x1="12" y1="22.08" x2="12" y2="12" />
              </svg>
            </div>
          </div>

          <h2 className="text-2xl font-bold text-white mb-2">
            导入 STEP 工件模型
          </h2>
          <p className="text-sm text-steel-400 mb-5 max-w-[320px] leading-relaxed">
            支持{' '}
            <span className="text-steel-200 font-mono">.step</span> 和{' '}
            <span className="text-steel-200 font-mono">.stp</span> 格式的三维工件模型文件，
            导入后即可进行焊枪姿态调试
          </p>

          <div className="flex flex-col items-center gap-3 w-full">
            <button
              onClick={(e) => {
                e.stopPropagation();
                open();
              }}
              className="w-full max-w-[260px] flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-weld-600 hover:bg-weld-500 border border-weld-500/70 hover:shadow-weld-glow-lg transition-all text-white font-semibold text-sm"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{width: '18px', height: '18px'}}
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              选择 STEP 文件
            </button>

            <div className="flex items-center gap-3 my-1">
              <div className="h-px w-20 bg-steel-700/70" />
              <span className="text-[11px] font-mono text-steel-500 uppercase">或者</span>
              <div className="h-px w-20 bg-steel-700/70" />
            </div>

            <button
              onClick={(e) => {
                e.stopPropagation();
                onGenerateDemo();
              }}
              className="w-full max-w-[260px] flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-bg-surface hover:bg-bg-hover border border-steel-600/80 hover:border-steel-400/70 transition-all text-sm font-medium text-steel-100"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{width: '16px', height: '16px'}}
              >
                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
              </svg>
              生成测试立方体
            </button>

            <div className="text-[11px] font-mono text-steel-500">
              或直接拖拽文件到页面
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-steel-700/60 w-full grid grid-cols-3 gap-4">
            <StepIndicator
              num={1}
              title="导入模型"
              active={true}
              done={false}
            />
            <StepIndicator
              num={2}
              title="选边加姿态"
              active={false}
              done={false}
            />
            <StepIndicator
              num={3}
              title="旋转后导出"
              active={false}
              done={false}
            />
          </div>

          <div className="mt-5 flex items-center gap-2">
            <div
              className={`w-2 h-2 rounded-full ${
                occtReady
                  ? 'bg-emerald-400 shadow-emerald-400/60'
                  : occtLoading
                  ? 'bg-amber-400 animate-pulse shadow-amber-400/60'
                  : 'bg-steel-600'
              }`}
            />
            <span className="text-[11px] text-steel-500">
              OCCT 几何引擎:{' '}
              <span className={occtReady ? 'text-emerald-400' : 'text-amber-400'}>
                {occtReady ? '已就绪' : occtLoading ? '正在初始化...' : '等待加载'}
              </span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function StepIndicator({
  num,
  title,
  active,
  done,
}: {
  num: number;
  title: string;
  active: boolean;
  done: boolean;
}) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div
        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border ${
          done
            ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-300'
            : active
            ? 'bg-weld-600/30 border-weld-500/70 text-weld-300 shadow-weld-glow'
            : 'bg-bg-surface border-steel-700 text-steel-500'
        }`}
      >
        {done ? '✓' : num}
      </div>
      <span
        className={`text-[11px] font-medium ${
          active ? 'text-white' : done ? 'text-emerald-300' : 'text-steel-500'
        }`}
      >
        {title}
      </span>
    </div>
  );
}
