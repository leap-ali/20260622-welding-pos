## 1. 架构设计

```mermaid
flowchart TB
    subgraph Frontend["前端层"]
        UI["React UI组件"]
        View3D["3D视口(Three.js)"]
        OCCT["OCCT引擎(opencascade.js)"]
    end

    subgraph State["状态管理"]
        Store["Zustand Store"]
    end

    UI --> View3D
    View3D --> OCCT
    UI --> Store
    View3D --> Store
```

## 2. 技术说明

- 前端框架：React@18 + TypeScript + Vite
- 样式方案：TailwindCSS@3
- 3D渲染：Three.js + @react-three/fiber + @react-three/drei
- OCCT引擎：opencascade.js（OpenCascade的WebAssembly端口，用于STEP文件解析和几何处理）
- 状态管理：Zustand
- 初始化工具：vite-init
- 后端：无（纯前端应用）
- 数据库：无

### 关键依赖

| 包名 | 用途 |
|------|------|
| three | 3D渲染引擎 |
| @react-three/fiber | React Three.js 绑定 |
| @react-three/drei | Three.js 辅助工具（OrbitControls等）|
| opencascade.js | STEP文件解析、几何计算、边提取 |
| zustand | 全局状态管理 |
| react-dropzone | 文件拖拽上传 |

## 3. 路由定义

| 路由 | 用途 |
|------|------|
| / | 主工作区，包含3D视口和姿态编辑面板 |

## 4. 核心模块设计

### 4.1 STEP文件导入与OCCT处理

```typescript
interface STEPImporter {
  loadSTEPFile(file: File): Promise<OCCTShape>;
  extractEdges(shape: OCCTShape): Edge[];
  shapeToMesh(shape: OCCTShape): THREE.BufferGeometry;
  edgeToLine(edge: Edge): THREE.LineSegments;
}
```

- 使用opencascade.js的`STEPCAFControl_Reader`读取STEP文件
- 使用`TopExp_Explorer`提取所有边（`TopAbs_EDGE`）
- 使用`BRepMesh_IncrementalMesh`将形状三角化为网格
- 将OCCT网格数据转换为Three.js BufferGeometry

### 4.2 边选择系统

```typescript
interface EdgeSelection {
  selectedEdge: Edge | null;
  edgeMeshes: THREE.LineSegments[];
  onEdgeClick(edge: Edge): void;
  highlightEdge(edge: Edge): void;
}
```

- 将OCCT提取的边转为Three.js线段
- 使用Raycaster进行射线检测选边
- 选中边高亮显示，在其附近生成浮动按钮

### 4.3 焊枪姿态系统

```typescript
interface WeldingGunPose {
  id: string;
  position: THREE.Vector3;
  rotation: THREE.Euler;
  rpy: { roll: number; pitch: number; yaw: number };
  fixed: boolean;
  attachedEdgeId: string;
}
```

- 焊枪为内置模型：圆柱体(枪身) + 圆锥体(喷嘴)
- 初始姿态：焊枪方向沿选中边的切线方向
- 旋转调整：使用TransformControls或自定义旋转控制器
- RPY计算：从四元数/旋转矩阵转换为Roll-Pitch-Yaw（ZYX顺序）
- 按回车键固定姿态

### 4.4 状态管理

```typescript
interface AppState {
  modelLoaded: boolean;
  modelFile: File | null;
  edges: Edge[];
  selectedEdgeId: string | null;
  gunPoses: WeldingGunPose[];
  activeGunId: string | null;
  
  addGunPose: (edgeId: string) => void;
  updateGunRotation: (gunId: string, rotation: THREE.Euler) => void;
  fixGunPose: (gunId: string) => void;
  removeGunPose: (gunId: string) => void;
  setSelectedEdge: (edgeId: string | null) => void;
}
```

## 5. RPY计算方法

采用ZYX欧拉角约定（常用机器人学约定）：
- Roll (R): 绕X轴旋转
- Pitch (P): 绕Y轴旋转
- Yaw (Y): 绕Z轴旋转

从旋转矩阵到RPY的转换公式：
```
R = Rz(yaw) * Ry(pitch) * Rx(roll)
```

## 6. 导出JSON格式

```json
{
  "version": "1.0",
  "exportDate": "2026-06-22T10:00:00Z",
  "modelName": "workpiece.step",
  "gunPoses": [
    {
      "id": "gun-001",
      "position": { "x": 0, "y": 0, "z": 0 },
      "rpy": { "roll": 0, "pitch": 0, "yaw": 0 },
      "attachedEdgeIndex": 0
    }
  ]
}
```

## 7. OCCT初始化策略

opencascade.js的WASM模块约30MB，需要特殊加载策略：
- 使用动态import延迟加载OCCT模块
- 加载时显示进度条
- 将WASM文件放在public目录下由Vite静态服务
- 使用Web Worker避免阻塞主线程
