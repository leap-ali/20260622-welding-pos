# 焊接姿态调试工具 - 开发者文档

## 📋 概述

本项目是一个基于 Web 的焊接姿态示意调试工具，用于辅助焊接机器人焊枪姿态的生成与调试。文档面向开发者和 AI 助手，提供详细的技术架构、核心实现和 API 说明。

---

## 🏗️ 技术架构

### 整体架构图

```
┌─────────────────────────────────────────────────────────────────┐
│                      前端应用层 (React)                          │
├─────────────────────────────────────────────────────────────────┤
│  Home.tsx ──────────────────────────────────────────────────────│
│     │                                                          │
│     ├── TopToolbar (导入/导出/重置)                              │
│     ├── SceneCanvas (Three.js 3D 场景)                          │
│     │     ├── CameraInitializer (相机初始化)                      │
│     │     ├── GroundPlane (地面网格)                             │
│     │     ├── ModelMesh (模型网格)                               │
│     │     ├── EdgesLayer (边渲染)                                │
│     │     ├── WeldingGun (焊枪模型 × N)                          │
│     │     └── GlobalMeshClickHandler (全局点击处理)              │
│     ├── RpySidebar (RPY 侧边栏)                                 │
│     └── EdgeActionOverlay (边操作浮层)                           │
├─────────────────────────────────────────────────────────────────┤
│                      状态管理层 (Zustand)                        │
├─────────────────────────────────────────────────────────────────┤
│  appStore.ts                                                    │
│     ├── model: ParsedModel | null                               │
│     ├── selectedEdgeId: string | null                           │
│     ├── gunPoses: GunPose[]                                     │
│     ├── activeGunId: string | null                              │
│     └── overlayCamera / overlayViewport (投影用)                 │
├─────────────────────────────────────────────────────────────────┤
│                      工具函数层                                  │
├─────────────────────────────────────────────────────────────────┤
│  occt.ts   - OCCT WebAssembly 模型解析                          │
│  math.ts   - RPY 计算、四元数转换、几何计算                       │
├─────────────────────────────────────────────────────────────────┤
│                      类型定义层                                  │
├─────────────────────────────────────────────────────────────────┤
│  types/index.ts - 所有 TypeScript 类型定义                        │
└─────────────────────────────────────────────────────────────────┘
```

---

## 🎯 核心功能实现

### 1. 边选择机制

**问题背景**: OrbitControls 的 `makeDefault` 会拦截所有 Canvas 事件，导致 R3F 合成事件无法触发。

**解决方案**: 在 `GlobalMeshClickHandler` 组件中使用原生 DOM pointer 事件：

```typescript
// 文件: src/components/three/SceneCanvas.tsx
// 使用 window.addEventListener + 捕获阶段绕过 R3F 合成事件系统
window.addEventListener('pointerdown', onPointerDown, true);
window.addEventListener('pointermove', onPointerMove, true);
window.addEventListener('pointerup', onPointerUp, true);
```

**关键逻辑**:
- 移动阈值 4px 区分点击（<4px）与拖动（≥4px）
- Raycaster 遍历标记 `userData.type === 'face'` 的 Mesh
- 最近边算法：遍历所有边的所有线段，找到距离点击点最近的边

### 2. 屏幕坐标投影

**问题背景**: `useThree()` Hook 只能在 `<Canvas>` 内部使用，UI 组件在 Canvas 外部无法直接获取 Camera/Viewport。

**解决方案**: 将 Camera 和 Viewport 同步到 Zustand Store：

```typescript
// 文件: src/components/three/SceneCanvas.tsx
useEffect(() => {
  setOverlayProjection(camera, { width: size.width, height: size.height });
  const id = setInterval(() => {
    setOverlayProjection(camera, { width: size.width, height: size.height });
  }, 50);
  return () => clearInterval(id);
}, [camera, size.width, size.height, setOverlayProjection]);
```

### 3. OCCT 模型解析

**加载方式**: 动态创建 `<script>` 标签从 CDN 加载：

```typescript
// 文件: src/utils/occt.ts
const script = document.createElement('script');
script.src = 'https://cdn.jsdelivr.net/npm/occt-import-js@0.0.23/dist/occt-import-js.js';
script.onload = () => {
  occtFactory = (window as unknown as { occtimportjs: () => Promise<OcctApi> }).occtimportjs;
  resolve();
};
document.head.appendChild(script);
```

**解析流程**:
1. 加载 WASM 模块
2. 读取 STEP 文件
3. 三角化几何
4. 提取折痕边（基于 30° crease angle）
5. 端点聚类形成拓扑边

### 4. RPY 角计算

**约定**: ZYX 欧拉角（航空标准）：
- Roll: 绕 X 轴旋转
- Pitch: 绕 Y 轴旋转
- Yaw: 绕 Z 轴旋转

**实现**:

```typescript
// 文件: src/utils/math.ts
export function quaternionToRPY(quat: THREE.Quaternion): RPY {
  const euler = new THREE.Euler().setFromQuaternion(quat, 'ZYX');
  return {
    roll: euler.x,
    pitch: euler.y,
    yaw: euler.z,
  };
}
```

---

## 📁 文件结构详解

### 3D 组件层 (`src/components/three/`)

| 文件 | 职责 | 关键功能 |
|------|------|----------|
| `SceneCanvas.tsx` | 主场景容器 | 相机初始化、灯光设置、全局点击处理 |
| `ModelMesh.tsx` | 模型网格渲染 | BufferGeometry 创建、材质设置、face 标记 |
| `EdgesLayer.tsx` | 边渲染层 | 基础边渲染、选中边高亮 |
| `WeldingGun.tsx` | 焊枪模型 | 内置几何体、TransformControls、姿态更新 |

### UI 组件层 (`src/components/ui/`)

| 文件 | 职责 | 关键功能 |
|------|------|----------|
| `TopToolbar.tsx` | 顶部工具栏 | STEP 导入、JSON 导出、重置 |
| `RpySidebar.tsx` | 侧边栏 | 姿态列表、RPY 显示、微调控制 |
| `EdgeActionOverlay.tsx` | 浮层 UI | 3D→2D 投影、添加按钮、状态提示 |

### 状态管理 (`src/store/appStore.ts`)

**核心状态**:

| 状态 | 类型 | 说明 |
|------|------|------|
| `model` | `ParsedModel \| null` | 解析后的模型数据 |
| `selectedEdgeId` | `string \| null` | 当前选中边 ID |
| `gunPoses` | `GunPose[]` | 所有焊枪姿态列表 |
| `activeGunId` | `string \| null` | 当前激活的焊枪 ID |
| `overlayCamera` | `THREE.Camera \| null` | 用于屏幕投影的相机 |
| `overlayViewport` | `{width, height}` | 用于屏幕投影的视口尺寸 |

**核心 Actions**:

| Action | 参数 | 说明 |
|--------|------|------|
| `addGunPose` | `edgeId: string` | 在指定边添加焊枪 |
| `updateGunPose` | `gunId, update` | 更新焊枪姿态 |
| `fixGunPose` | `gunId: string` | 固定焊枪姿态 |
| `removeGunPose` | `gunId: string` | 删除焊枪姿态 |
| `setSelectedEdge` | `edgeId: string \| null` | 设置选中边 |
| `setOverlayProjection` | `camera, viewport` | 更新投影参数 |

---

## 📐 类型定义

### 核心类型

```typescript
// 文件: src/types/index.ts

export interface RPY {
  roll: number;   // 弧度
  pitch: number;  // 弧度
  yaw: number;    // 弧度
}

export interface GunPose {
  id: string;
  position: Vec3;
  rotation: Vec3;        // 欧拉角 XYZ
  rpy: RPY;              // 弧度值
  quaternion: Vec3 & { w: number };
  fixed: boolean;
  attachedEdgeId: string;
  edgeMidpoint: Vec3;
  createdAt: number;
}

export interface ModelEdge {
  id: string;
  positions: Float32Array;  // [x1,y1,z1, x2,y2,z2, ...]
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
```

---

## 🔄 数据流

### 完整交互流程

```
用户点击模型面
    │
    ▼
GlobalMeshClickHandler (原生 pointer 事件)
    │
    ▼
Raycaster 求交 → 获取 3D 点击点
    │
    ▼
findNearestEdgeToPoint → 找到最近边
    │
    ▼
setSelectedEdge(edgeId) → 更新状态
    │
    ▼
EdgeActionOverlay 重新渲染 → 显示"添加焊枪"按钮
    │
    ▼
用户点击"添加焊枪姿态"
    │
    ▼
addGunPose(edgeId) → 创建新姿态
    │
    ▼
WeldingGun 组件渲染 → 显示 TransformControls
    │
    ▼
用户拖动控制器 → updateGunPose 更新旋转
    │
    ▼
用户按 Enter → fixGunPose 固定姿态
    │
    ▼
用户点击"导出 JSON" → 下载姿态数据
```

---

## 🚀 API 参考

### occt.ts

**loadOcct(): Promise\<void\>**

加载 OCCT WebAssembly 模块，返回 Promise。

**readStepFile(file: File, onProgress?: (pct: number) => void): Promise\<ParsedModel\>**

解析 STEP 文件，支持进度回调。

### math.ts

**quaternionToRPY(quat: THREE.Quaternion): RPY**

将四元数转换为 RPY 欧拉角（ZYX 顺序）。

**buildGunInitialOrientation(midpoint: Vec3, tangent: Vec3): { position: Vec3; rotation: Vec3 }**

基于边的中点和切线方向计算焊枪初始位置和旋转。

**downloadJSON(data: unknown, filename: string): void**

将数据导出为 JSON 文件下载。

### appStore.ts

**useAppStore((state) => state.gunPoses)**

获取所有焊枪姿态。

**useAppStore.getState().addGunPose(edgeId)**

直接调用添加焊枪（非 React 环境）。

---

## 🎨 样式系统

### 主题变量 (Tailwind CSS)

```css
/* 文件: src/index.css */
@theme {
  --color-weld-500: #f97316;    /* 焊枪橙 - 主色 */
  --color-weld-600: #ea580c;    /* 焊枪橙深色 */
  --color-bg-panel: #1e293b;     /* 面板背景 */
  --color-steel-600: #475569;   /* 钢灰色 */
  --color-steel-700: #334155;   /* 深钢灰 */
}
```

### 关键动画

- `animate-pulse-weld`: 焊枪按钮脉冲动画
- `shadow-weld-glow`: 焊枪按钮发光效果

---

## 🧪 测试建议

### 功能测试清单

| 测试项 | 步骤 | 预期结果 |
|--------|------|----------|
| STEP 导入 | 拖拽 .step 文件 | 模型正确加载，边被提取 |
| 边选择 | 点击立方体面 | 最近边高亮，按钮出现 |
| 焊枪添加 | 点击添加按钮 | 焊枪出现在边旁 |
| 姿态旋转 | 拖动彩色圆环 | 焊枪跟随旋转，RPY 更新 |
| 姿态固定 | 按 Enter | 控制器消失，"已固定"标签显示 |
| JSON 导出 | 点击导出按钮 | 文件下载，包含所有姿态 |
| 多姿态管理 | 添加多个焊枪 | 侧边栏显示所有姿态 |

### 性能测试

- 模型加载时间（中等复杂度 STEP）
- 边提取数量上限
- 多焊枪场景渲染性能

---

## 🔧 常见问题

### Q1: 边选择不工作？

**原因**: OrbitControls 拦截了事件。

**检查**:
1. 确认 `GlobalMeshClickHandler` 组件已挂载
2. 检查控制台是否有 `[GlobalClickHandler] effect RUN` 日志
3. 确认 Canvas 元素存在且 `gl.domElement` 正确

### Q2: OCCT 加载失败？

**原因**: CDN 加载超时或网络问题。

**检查**:
1. 检查网络请求 `occt-import-js.js` 和 `.wasm` 文件
2. 确认 `occtReady` 状态为 true
3. 检查控制台是否有加载错误

### Q3: RPY 值不正确？

**原因**: 欧拉角顺序错误。

**确认**: 使用 `ZYX` 顺序（Roll-X, Pitch-Y, Yaw-Z）。

---

## 📝 开发日志

### v1.0.0

**已实现**:
- STEP 模型导入（OCCT WebAssembly）
- 边提取与选择
- 焊枪姿态添加与旋转
- RPY 实时计算与显示
- 多姿态管理
- JSON 批量导出
- 测试立方体生成
- 工业风 UI 设计

**待优化**:
- 边选择阈值可配置
- 焊枪姿态预设
- 模型缩放适配
- 性能优化（大量边时）

---

## 📜 许可证

MIT
