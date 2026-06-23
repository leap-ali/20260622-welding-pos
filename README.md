# 焊接姿态调试工具

一个基于 Web 的焊接姿态示意调试网页工具，用于辅助焊接机器人焊枪姿态的生成与调试。

## ✨ 功能特性

- **STEP 模型导入** - 支持导入 `.step` 和 `.stp` 格式的三维工件模型
- **OCCT 处理** - 使用 OpenCascade Technology 进行模型解析和边提取
- **边选择** - 点击工件任意面自动选中最近的拓扑边
- **焊枪姿态添加** - 在选定边旁添加内置焊枪模型
- **姿态调整** - 使用 TransformControls 自由旋转调整焊枪姿态
- **RPY 显示** - 实时显示 Roll/Pitch/Yaw 欧拉角（度数和弧度）
- **多姿态管理** - 支持添加多个焊枪姿态，独立管理
- **JSON 导出** - 一键导出所有焊枪姿态数据为 JSON 文件

## 🚀 快速开始

### 安装依赖

```bash
npm install
```

### 开发模式

```bash
npm run dev
```

打开浏览器访问 http://localhost:5173/

### 生产构建

```bash
npm run build
```

### 类型检查

```bash
npm run check
```

## 📖 使用指南

### 1. 加载工件模型

- **方式一**: 点击顶部工具栏的「导入 STEP」按钮，选择本地 STEP 文件
- **方式二**: 直接将 STEP 文件拖拽到页面上
- **方式三**: 点击「生成测试立方体」按钮，创建一个 100mm 的立方体用于演示

### 2. 选择边

在 3D 视图中点击工件的任意面，系统会自动选择最近的拓扑边，选中的边会以橙色高亮显示。

### 3. 添加焊枪姿态

选中边后，会在边的中点位置出现「添加焊枪姿态」按钮，点击该按钮即可在当前边旁添加一个焊枪模型。

### 4. 调整姿态

添加焊枪后，会显示彩色的旋转控制器（TransformControls）：
- 红色圆环：绕 X 轴旋转
- 绿色圆环：绕 Y 轴旋转  
- 蓝色圆环：绕 Z 轴旋转

### 5. 固定姿态

调整满意后，可以通过以下方式固定姿态：
- 按 **Enter** 键
- 点击 3D 视图中的「✓ 固定姿态」按钮
- 点击右侧面板中的「✓ 固定」按钮

### 6. 导出姿态

点击顶部工具栏的「导出 JSON」按钮，将所有已固定的焊枪姿态导出为 JSON 文件。

## 📁 项目结构

```
src/
├── components/
│   ├── three/          # Three.js 3D 组件
│   │   ├── SceneCanvas.tsx    # 主场景画布
│   │   ├── ModelMesh.tsx      # 模型网格渲染
│   │   ├── EdgesLayer.tsx     # 边渲染层
│   │   └── WeldingGun.tsx     # 焊枪模型
│   └── ui/             # UI 组件
│       ├── TopToolbar.tsx     # 顶部工具栏
│       ├── RpySidebar.tsx     # RPY 侧边栏
│       └── EdgeActionOverlay.tsx  # 边操作浮层
├── pages/
│   └── Home.tsx        # 主页面
├── store/
│   └── appStore.ts     # Zustand 全局状态管理
├── utils/
│   ├── occt.ts         # OCCT 模型解析工具
│   └── math.ts         # 数学工具函数（RPY 计算等）
├── types/
│   └── index.ts        # TypeScript 类型定义
└── App.tsx             # 应用入口
```

## 🛠️ 技术栈

- **React 19** - UI 框架
- **TypeScript** - 类型安全
- **Vite** - 构建工具
- **Three.js** - 3D 渲染引擎
- **@react-three/fiber** - React 绑定
- **@react-three/drei** - Three.js 组件库
- **Zustand** - 状态管理
- **Tailwind CSS 3** - 样式框架
- **OCCT Import JS** - STEP 模型解析

## 📄 导出 JSON 格式

```json
{
  "version": "1.0",
  "exportedAt": "2026-06-22T...",
  "modelName": "demo_cube",
  "modelFileName": "cube.step",
  "summary": {
    "totalPoses": 2,
    "fixedPoses": 2,
    "modelBoundingBox": { "min": {...}, "max": {...} }
  },
  "poses": [
    {
      "id": "gun_xxx",
      "fixed": true,
      "position": { "x": 0, "y": 50.354, "z": 49.646 },
      "rpy_radians": { "roll": 2.356, "pitch": 0, "yaw": 3.1416 },
      "rpy_degrees": { "roll": 135, "pitch": 0, "yaw": 180 },
      "quaternion": { "x": ..., "y": ..., "z": ..., "w": ... },
      "attachedEdgeId": "edge_xxx",
      "edgeMidpoint": { ... }
    }
  ]
}
```

## 📝 快捷键

| 快捷键 | 功能 |
|--------|------|
| Enter | 固定当前焊枪姿态 |
| Esc | 取消当前操作 |

## 📜 许可证

MIT
