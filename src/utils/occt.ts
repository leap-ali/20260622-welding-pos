import type { ParsedModel, ModelMesh, ModelEdge, Vec3 } from '@/types';
import {
  computeEdgeMidpoint,
  computeEdgeTangent,
  computeEdgeLength,
  uid,
} from './math';

type OcctFactory = () => Promise<OcctApi>;

interface OcctApi {
  ReadStepFile: (content: Uint8Array, params: unknown) => OcctImportResult;
  ReadBrepFile: (content: Uint8Array, params: unknown) => OcctImportResult;
  ReadIgesFile: (content: Uint8Array, params: unknown) => OcctImportResult;
}

interface OcctImportResult {
  success: boolean;
  root?: { meshes?: number[]; children?: unknown[]; name?: string };
  meshes?: OcctMesh[];
}

interface OcctMesh {
  name?: string;
  color?: [number, number, number];
  brep_faces?: { first: number; last: number; color: unknown }[];
  attributes?: {
    position?: { array: number[] };
    normal?: { array: number[] };
  };
  index?: { array: number[] };
}

let cachedApi: OcctApi | null = null;
let loadPromise: Promise<OcctApi> | null = null;

const OCCT_JS_URL = 'https://cdn.jsdelivr.net/npm/occt-import-js@0.0.23/dist/occt-import-js.js';
const OCCT_WASM_URL = 'https://cdn.jsdelivr.net/npm/occt-import-js@0.0.23/dist/occt-import-js.wasm';

declare global {
  interface Window {
    occtimportjs?: OcctFactory;
  }
}

async function loadScript(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${url}"]`) as HTMLScriptElement | null;
    if (existing) {
      if (existing.dataset.loaded === 'true') resolve();
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', (e) => reject(e));
      return;
    }
    const s = document.createElement('script');
    s.src = url;
    s.async = true;
    s.onload = () => {
      s.dataset.loaded = 'true';
      resolve();
    };
    s.onerror = (e) => reject(e);
    document.head.appendChild(s);
  });
}

export async function initOcctImport(): Promise<OcctApi> {
  if (cachedApi) return cachedApi;
  if (loadPromise) return loadPromise;

  loadPromise = (async (): Promise<OcctApi> => {
    try {
      await loadScript(OCCT_JS_URL);
    } catch (cdnErr) {
      console.warn('CDN 加载失败，尝试本地包:', cdnErr);
      try {
        await loadScript('/node_modules/occt-import-js/dist/occt-import-js.js');
      } catch {
        throw new Error('无法加载 occt-import-js，网络可能不可用。请检查网络连接或手动安装包。');
      }
    }

    if (typeof window.occtimportjs !== 'function') {
      throw new Error('occtimportjs 全局函数未找到，脚本可能加载失败。');
    }

    const factory = window.occtimportjs as OcctFactory;
    try {
      const api = await factory();
      cachedApi = api as OcctApi;
      return cachedApi;
    } catch (err) {
      console.warn('默认工厂初始化失败，尝试传入 locateFile:', err);
      const mod = window.occtimportjs as unknown as (
        cfg: { locateFile: (f: string) => string }
      ) => Promise<OcctApi>;
      try {
        const api = await mod({
          locateFile: (f) => (f.endsWith('.wasm') ? OCCT_WASM_URL : f),
        });
        cachedApi = api as OcctApi;
        return cachedApi;
      } catch (err2) {
        throw err2 ?? err;
      }
    }
  })();

  return loadPromise;
}

function walkNode(
  node: { meshes?: number[]; children?: unknown[] },
  meshRefs: number[]
) {
  if (Array.isArray(node.meshes)) {
    for (const m of node.meshes) meshRefs.push(m);
  }
  if (Array.isArray(node.children)) {
    for (const child of node.children as { meshes?: number[]; children?: unknown[] }[]) {
      walkNode(child, meshRefs);
    }
  }
}

function collectMeshRefs(result: OcctImportResult): number[] {
  const refs: number[] = [];
  if (result.root) walkNode(result.root, refs);
  return refs;
}

export interface ReadStepOptions {
  onProgress?: (phase: string) => void;
  linearDeflection?: number;
  angularDeflection?: number;
}

export async function readSTEPFile(
  file: File,
  options: ReadStepOptions = {}
): Promise<ParsedModel> {
  options.onProgress?.('正在加载 OCCT 引擎...');
  const occt = await initOcctImport();

  options.onProgress?.('正在读取 STEP 文件...');
  const buffer = new Uint8Array(await file.arrayBuffer());

  options.onProgress?.('正在解析 STEP 模型...');
  const params = {
    linearUnit: 'millimeter' as const,
    linearDeflectionType: 'bounding_box_ratio' as const,
    linearDeflection: options.linearDeflection ?? 0.001,
    angularDeflection: options.angularDeflection ?? 0.5,
  };
  const result = occt.ReadStepFile(buffer, params);

  if (!result.success || !result.meshes || result.meshes.length === 0) {
    throw new Error('STEP 文件解析失败或模型为空');
  }

  options.onProgress?.('正在转换为 3D 模型...');

  const meshRefs = collectMeshRefs(result);
  const indices = meshRefs.length > 0 ? meshRefs : result.meshes.map((_, i) => i);

  const parsedMeshes: ModelMesh[] = [];
  const allEdgePositions: Float32Array[] = [];

  let globalMin = { x: Infinity, y: Infinity, z: Infinity };
  let globalMax = { x: -Infinity, y: -Infinity, z: -Infinity };

  for (const idx of indices) {
    const m = result.meshes[idx];
    if (!m?.attributes?.position?.array || !m?.index?.array) continue;

    const posArr = new Float32Array(m.attributes.position.array);
    const idxArr = new Uint32Array(m.index.array);
    const normArr = m.attributes.normal?.array
      ? new Float32Array(m.attributes.normal.array)
      : null;

    for (let i = 0; i < posArr.length; i += 3) {
      const x = posArr[i];
      const y = posArr[i + 1];
      const z = posArr[i + 2];
      if (x < globalMin.x) globalMin.x = x;
      if (y < globalMin.y) globalMin.y = y;
      if (z < globalMin.z) globalMin.z = z;
      if (x > globalMax.x) globalMax.x = x;
      if (y > globalMax.y) globalMax.y = y;
      if (z > globalMax.z) globalMax.z = z;
    }

    parsedMeshes.push({
      id: uid('mesh'),
      name: m.name || `Mesh-${idx}`,
      positions: posArr,
      normals: normArr,
      indices: idxArr,
      color: m.color ? [m.color[0], m.color[1], m.color[2]] : undefined,
    });

    const edgePositions = extractEdgeLines(posArr, idxArr);
    if (edgePositions && edgePositions.length > 0) {
      allEdgePositions.push(edgePositions);
    }
  }

  options.onProgress?.('正在提取模型边...');
  const edges: ModelEdge[] = buildEdgesFromSegments(allEdgePositions);

  return {
    name: file.name,
    meshes: parsedMeshes,
    edges,
    boundingBox: { min: globalMin, max: globalMax },
  };
}

export function extractEdgeLines(
  positions: Float32Array,
  indices: Uint32Array,
  creaseAngleDeg = 30
): Float32Array {
  const creaseDot = Math.cos((creaseAngleDeg * Math.PI) / 180);
  const triangleCount = indices.length / 3;
  const edgeMap = new Map<string, { triIndex: number; v0: number; v1: number }[]>();
  const faceNormals: { x: number; y: number; z: number }[] = [];

  for (let t = 0; t < triangleCount; t++) {
    const i0 = indices[t * 3] * 3;
    const i1 = indices[t * 3 + 1] * 3;
    const i2 = indices[t * 3 + 2] * 3;

    const ax = positions[i0], ay = positions[i0 + 1], az = positions[i0 + 2];
    const bx = positions[i1], by = positions[i1 + 1], bz = positions[i1 + 2];
    const cx = positions[i2], cy = positions[i2 + 1], cz = positions[i2 + 2];

    const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
    const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;

    let nx = e1y * e2z - e1z * e2y;
    let ny = e1z * e2x - e1x * e2z;
    let nz = e1x * e2y - e1y * e2x;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-12) {
      faceNormals.push({ x: 0, y: 0, z: 0 });
      continue;
    }
    nx /= len; ny /= len; nz /= len;
    faceNormals.push({ x: nx, y: ny, z: nz });

    const pairs: [number, number][] = [
      [indices[t * 3], indices[t * 3 + 1]],
      [indices[t * 3 + 1], indices[t * 3 + 2]],
      [indices[t * 3 + 2], indices[t * 3]],
    ];
    for (const [a, b] of pairs) {
      const key = a < b ? `${a}_${b}` : `${b}_${a}`;
      if (!edgeMap.has(key)) edgeMap.set(key, []);
      edgeMap.get(key)!.push({ triIndex: t, v0: a, v1: b });
    }
  }

  const linePts: number[] = [];
  for (const entries of edgeMap.values()) {
    if (entries.length === 0) continue;
    if (entries.length === 1) {
      const { v0, v1 } = entries[0];
      const a = v0 * 3, b = v1 * 3;
      linePts.push(positions[a], positions[a + 1], positions[a + 2]);
      linePts.push(positions[b], positions[b + 1], positions[b + 2]);
      continue;
    }
    const n0 = faceNormals[entries[0].triIndex];
    const n1 = faceNormals[entries[1].triIndex];
    const dot = n0.x * n1.x + n0.y * n1.y + n0.z * n1.z;
    if (dot < creaseDot) {
      const { v0, v1 } = entries[0];
      const a = v0 * 3, b = v1 * 3;
      linePts.push(positions[a], positions[a + 1], positions[a + 2]);
      linePts.push(positions[b], positions[b + 1], positions[b + 2]);
    }
  }
  return new Float32Array(linePts);
}

function clusterSegmentsIntoEdges(segs: [Vec3, Vec3][]): ModelEdge[] {
  const tol = 1e-4;
  const keyOf = (p: Vec3) =>
    `${p.x.toFixed(4)}_${p.y.toFixed(4)}_${p.z.toFixed(4)}`;

  type Chain = { points: Vec3[]; start: Vec3; end: Vec3 };
  const chains: Chain[] = [];
  const endMap = new Map<string, Chain[]>();

  function addEnd(c: Chain, p: Vec3) {
    const k = keyOf(p);
    if (!endMap.has(k)) endMap.set(k, []);
    endMap.get(k)!.push(c);
  }
  function removeEnd(c: Chain, p: Vec3) {
    const k = keyOf(p);
    const arr = endMap.get(k);
    if (!arr) return;
    const i = arr.indexOf(c);
    if (i >= 0) arr.splice(i, 1);
    if (arr.length === 0) endMap.delete(k);
  }

  const matches = (a: Vec3, b: Vec3) => {
    const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
    return dx * dx + dy * dy + dz * dz <= tol;
  };

  for (const seg of segs) {
    const [p0, p1] = seg;
    let attached: Chain | null = null;
    let endAttach: 'start' | 'end' | null = null;
    let segStart = 'start';

    const s0 = endMap.get(keyOf(p0));
    const s1 = endMap.get(keyOf(p1));

    if (s0 && s0.length > 0 && s1 && s1.length > 0 && s0[0] !== s1[0]) {
      const ca = s0[0];
      const cb = s1[0];
      const caEnd = matches(ca.end, p0) ? 'end' : 'start';
      const cbEnd = matches(cb.start, p1) ? 'start' : 'end';
      removeEnd(ca, caEnd === 'end' ? ca.end : ca.start);
      removeEnd(cb, cbEnd === 'start' ? cb.start : cb.end);
      if (caEnd === 'start') ca.points.reverse();
      if (cbEnd === 'end') cb.points.reverse();
      ca.points.push(...cb.points);
      ca.end = cb.end;
      addEnd(ca, ca.end);
      addEnd(ca, ca.start);
      const idx2 = chains.indexOf(cb);
      if (idx2 >= 0) chains.splice(idx2, 1);
      continue;
    }

    if (s0 && s0.length > 0) {
      attached = s0[0];
      endAttach = matches(attached.end, p0) ? 'end' : 'start';
      segStart = 'start';
    } else if (s1 && s1.length > 0) {
      attached = s1[0];
      endAttach = matches(attached.end, p1) ? 'end' : 'start';
      segStart = 'end';
    }

    const [segFirst, segSecond] = segStart === 'start' ? [p0, p1] : [p1, p0];

    if (attached) {
      if (endAttach === 'end') {
        removeEnd(attached, attached.end);
        if (matches(segFirst, attached.end)) {
          attached.points.push(segSecond);
        } else {
          attached.points.push(segFirst, segSecond);
        }
        attached.end = segSecond;
      } else {
        removeEnd(attached, attached.start);
        if (matches(segSecond, attached.start)) {
          attached.points.unshift(segFirst);
        } else {
          attached.points.unshift(segFirst, segSecond);
        }
        attached.start = segFirst;
      }
      addEnd(attached, attached.end);
      addEnd(attached, attached.start);
    } else {
      const c: Chain = {
        points: [segFirst, segSecond],
        start: segFirst,
        end: segSecond,
      };
      chains.push(c);
      addEnd(c, c.start);
      addEnd(c, c.end);
    }
  }

  return chains
    .filter((c) => c.points.length >= 2)
    .map((c) => {
      const positions = new Float32Array(c.points.length * 3);
      const indices = new Uint32Array(c.points.length);
      for (let i = 0; i < c.points.length; i++) {
        positions[i * 3] = c.points[i].x;
        positions[i * 3 + 1] = c.points[i].y;
        positions[i * 3 + 2] = c.points[i].z;
        indices[i] = i;
      }
      const midpoint = computeEdgeMidpoint(positions, indices);
      const tangent = computeEdgeTangent(positions, indices);
      const length = computeEdgeLength(positions, indices);
      return {
        id: uid('edge'),
        positions,
        indices,
        midpoint,
        tangent,
        length,
      };
    });
}

function buildEdgesFromSegments(allEdgePositions: Float32Array[]): ModelEdge[] {
  const segs: [Vec3, Vec3][] = [];
  for (const arr of allEdgePositions) {
    for (let i = 0; i + 5 < arr.length; i += 6) {
      const p0: Vec3 = { x: arr[i], y: arr[i + 1], z: arr[i + 2] };
      const p1: Vec3 = { x: arr[i + 3], y: arr[i + 4], z: arr[i + 5] };
      const dx = p1.x - p0.x, dy = p1.y - p0.y, dz = p1.z - p0.z;
      if (dx * dx + dy * dy + dz * dz > 1e-9) {
        segs.push([p0, p1]);
      }
    }
  }
  return clusterSegmentsIntoEdges(segs);
}
