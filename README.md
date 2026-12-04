# vue-ppt

面向业务场景的 Vue 2.6 / 2.7 / Vue 3 PPT 编辑器组件库。核心逻辑沉淀在框架无关的 `core` 包中，Vue 2 与 Vue 3 两侧提供同构的编辑器组件，交互与数据模型完全一致。

![编辑器预览](docs/preview.png)

**在线 Demo**（push 到 main 自动部署，两个示例可在页面右上角互跳）：

- Vue 3 Playground：<https://tingke.github.io/vue-ppt/>
- Vue 2 Playground：<https://tingke.github.io/vue-ppt/vue2/>

## 特性

- **完整编辑器**：顶部工具栏 + 左侧幻灯片缩略图（拖拽排序）+ 画布编辑区
- **丰富的元素类型**：核心元素为文本（富文本）、图片、形状（矩形/椭圆/直线）、表格；另有三个可选业务扩展元素——业务文本（业务字段 tag 混排）、富表格、媒体组件（图片 + 级联选照片 + 关联业务文本），均依赖业务数据配置（`bizVariables` / `mediaOptions`），不配置即不使用
- **画布交互**：
  - 元素拖动 / 8 向手柄缩放（文本类仅左右，角手柄 + Shift 锁定宽高比）
  - 对齐吸附线：目标边/中心与其他元素、画布边界自动对齐
  - 按住 `空格` + 拖动鼠标平移画布；`Ctrl + 滚轮` 缩放画布（拖拽后缩放以视口中心为锚点，不跳动）
  - 标尺、参考线、元素右键菜单（对齐 / 层级 / 删除等）；表格单元格编辑态右键菜单（插入列左/右、插入行上/下、删除列、删除行，合并格自动扩收缩），非编辑态右键走元素级菜单
- **文档模型驱动**：`PptDocumentModel` 纯 JSON 结构，传入 `document` 即可编辑，`@save` 事件回交宿主持久化
- **双端一致**：几何算法、富文本内核（ProseMirror）、快捷键、元素工厂均在 `core` 内共享，Vue 2 / Vue 3 组件行为对齐
- **主题可定制**：CSS 变量（`--vpk-primary` 等）统一换肤

## 包结构

| 包 | 说明 |
| --- | --- |
| `@tthappy/ppt-core` | 框架无关核心：文档模型、几何吸附算法、ProseMirror 富文本内核、快捷键、元素工厂、工具栏预设 |
| `@tthappy/ppt-vue2` | Vue 2.6 / 2.7 编辑器组件（`PptStage`），组合式 API 运行时自适应（2.7 内置 / 2.6 内置插件） |
| `@tthappy/ppt-vue3` | Vue 3 编辑器组件（`PptEditor`） |
| `@tthappy/ppt-theme` | 共享 CSS 变量与基础样式 |

组件不依赖任何 UI 框架，样式全部经 `vpk-*` 类名与 CSS 变量实现，可自由与宿主应用的组件库共存。

## 环境

建议 Node.js 18+、pnpm 9。

```bash
pnpm install

# 启动 Playground（两套独立依赖树）
pnpm dev:vue2   # Vue 2.6 + Vue CLI/Webpack
pnpm dev:vue3   # Vue 3 + Vite
```

## 快速开始

### Vue 3

```ts
import { createApp } from 'vue';
import '@tthappy/ppt-theme';
import '@tthappy/ppt-vue3/style.css';
import PptKit from '@tthappy/ppt-vue3';
import App from './App.vue';

createApp(App).use(PptKit).mount('#app');
```

```vue
<template>
  <PptEditor :document="doc" @save="onSave" />
</template>
```

### Vue 2.6 / 2.7

```js
import Vue from 'vue';
import '@tthappy/ppt-theme';
import PptKit from '@tthappy/ppt-vue2';

Vue.use(PptKit);
```

```vue
<template>
  <PptStage :document="doc" @save="onSave" />
</template>
```

### 业务配置（可选）

业务文本组件的 `fx` 级联变量树与媒体组件的照片级联树，经 props 下发（编辑器级配置，不进文档数据）：

```vue
<PptEditor
  :document="doc"
  :biz-variables="bizVariables"
  :media-options="mediaOptions"
  :slide-types="slideTypes"
/>
```

节点结构见 `PptBizVariableNode`（`label` / `description` / `value` / `children`），完整示例见 `playground/vue3-app/src/App.vue`。

页面类型由业务经 `slide-types` 提供（`PptSlideTypeOption[]`：`label` / `value` / `default?`），
供新建幻灯片下拉、缩略图角标与右键「切换类型」共用；`default: true` 的项为缺省类型
（缺省类型的页面不写 `slideType` 字段）。未配置时点击「新建幻灯片」直接建缺省类型页，
并隐藏类型角标与右键「切换类型」。

插入 Tab 条目由业务经 `insert-items` 白名单控制显隐（`PptInsertItemId[]`，全集见 `INSERT_ITEM_IDS`）；
未配置时按 `bizVariables` / `mediaOptions` 推导缺省。

文本标记按钮由业务经 `text-marks` 白名单控制显隐（`PptTextMarkId[]`，全集 `bold / italic / underline / strike`），
同时封禁对应快捷键（工具栏按钮、元素级 `Mod+B/I/U`、编辑态富文本快捷键）。例如业务后端不支持
斜体 / 下划线 / 删除线时传 `['bold']`；未配置时全部启用。

元素未显式设置 `fontFamily` 时的缺省字体由业务经 `default-font-family` 配置（CSS 字体族字符串，
建议取 `FONT_FAMILIES` 预置 value 以便字体下拉回显，如宋体 `'SimSun, serif'`）：作用于画布渲染、
缩略图与工具栏回显；未配置时继承页面字体（CSS inherit）。

## 文档模型

```ts
interface PptDocumentModel {
  width: number;   // 画布宽（文档单位）
  height: number;  // 画布高
  slides: PptSlideModel[];
  warnings: string[];
}

interface PptSlideModel {
  id: string;
  elements: PptElementModel[];      // text | bizText | image | shape | table | bizTable | media
  slideType?: string;               // 页面类型（业务自定义枚举值，见 PptSlideTypeOption / slide-types 配置）
}
```

传入的 `document` 会被编辑器深拷贝接管；编辑产物通过 `@save` 事件交回宿主应用，组件不内置持久化。

编辑器基于自身 JSON 文档模型工作，**不解析 / 不导出 PPTX 文件**（`core` 中的 `parsePptx` 为占位接口）。

## 快捷键

| 按键 | 功能 |
| --- | --- |
| `Ctrl/Cmd + C` / `V` / `D` | 复制 / 粘贴 / 直接克隆选中元素 |
| `Delete` / `Backspace` | 删除选中元素 |
| 方向键 | 微移 1 单位（`Shift` ×10） |
| `Escape` | 退出文本编辑 → 取消选中 |
| 双击文本类元素 | 进入文本编辑 |
| `Ctrl/Cmd + 滚轮` | 缩放画布 |
| `Ctrl/Cmd + =` / `-` / `0` | 放大 / 缩小 / 重置画布 |
| 按住 `空格` + 拖动 | 平移画布视口 |

焦点在富文本编辑器 / 表单控件内时，编辑器快捷键不接管，系统与富文本行为优先。

## 构建与测试

```bash
pnpm build                                # 依次构建 core / vue2 / vue3
pnpm typecheck                            # core + vue3 类型检查
pnpm --filter @tthappy/ppt-core test      # core 单元测试（vitest）
```

## Vue 2 注意事项

- 组合式 API 经 `packages/vue2/src/compat.ts` 运行时自适应：Vue 2.7 用内置实现，Vue 2.6 用随包内置的 `@vue/composition-api`（自动注册，宿主零配置）。**Vue 2.7 下不可注册该插件**（其 setup 挂载机制与原生 setup 双重冲突，详见 `packages/vue2/README.md`）。
- Vue SFC 使用 `vue-template-compiler@2.7.16`（编译器与 2.6 运行时兼容，已验证）；宿主项目的 `vue` 与 `vue-template-compiler` 需严格同版本。
- Vue 2 包使用独立构建链（Vite lib），产物为扁平 ESM/CJS，避免 webpack 宿主二次打包冲突；两个 Playground 依赖树完全独立。

## License

[MIT](./LICENSE)
