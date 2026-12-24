# @tthappy/ppt-vue3

面向 **Vue 3** 的 PPT 编辑器组件（`PptEditor`）：顶部工具栏 + 左侧幻灯片缩略图（拖拽排序）+ 画布编辑区，支持文本（富文本）、业务文本（业务字段 tag 混排）、图片、形状、表格、媒体组件等元素类型。

核心逻辑沉淀在框架无关的 [@tthappy/ppt-core](https://www.npmjs.com/package/@tthappy/ppt-core) 中，[Vue 2 版本](https://www.npmjs.com/package/@tthappy/ppt-vue2)提供完全一致的数据模型与交互。

## 安装

```bash
npm install @tthappy/ppt-vue3 @tthappy/ppt-core
```

要求 `vue >= 3.3`。

## 快速开始

```vue
<template>
  <PptEditor :document="doc" :biz-variables="bizVariables" :media-options="mediaOptions" @save="onSave" />
</template>

<script setup lang="ts">
import { PptEditor } from '@tthappy/ppt-vue3';
import type { PptBizVariableNode, PptDocumentModel } from '@tthappy/ppt-core';
import '@tthappy/ppt-theme';

const doc: PptDocumentModel = {
  width: 960,
  height: 540,
  slides: [
    {
      id: 's1',
      elements: [
        { id: 'e1', type: 'text', x: 60, y: 60, width: 600, height: 80, text: '标题', fontSize: 36 },
      ],
    },
  ],
};

const bizVariables: PptBizVariableNode[] = [];
const mediaOptions = [];

function onSave(doc: PptDocumentModel) { /* 持久化 doc */ }
</script>
```

## Props

| Prop | 类型 | 说明 |
| --- | --- | --- |
| `document` | `PptDocumentModel` | 文档模型（必填），纯 JSON 结构，编辑后经 `@save` 事件回交宿主持久化 |
| `biz-variables` | `PptBizVariableNode[]` | 业务文本组件（fx）可选择的业务变量树 |
| `media-options` | 级联选项树 | 媒体组件的照片级联选项 |
| `insert-items` | 插入条目白名单 | 可选。插入 Tab 显示的条目 id 数组（`slide` / `background` / `bizText` / `media` / `bizTable` / `text` / `image` / `table`）；未传或空数组时按缺省推导：基础条目恒显示，业务条目仅在对应 `biz-variables` / `media-options` 配置存在时显示 |
| `default-font-family` | `string` | 可选。元素未设置字体时的缺省 CSS 字体族（画布渲染 / 缩略图 / 工具栏回显），建议取 `FONT_FAMILIES` 预置 value（如宋体 `'SimSun, serif'`）；未配置时继承页面字体（inherit） |
| `length-unit` | `'px' \| 'pt'` | 可选。长度单位模式，默认 `'px'`：距离 / 宽高按文档单位 px 显示输入（与历史版本一致）；`'pt'` 为 PPT 口径：距离 / 宽高按厘米显示输入（画布 72dpi，1 单位 = 1 磅 = 2.54/72 cm，与 PPT 面板厘米读数一致）。字号恒为磅数字，与 PPT 字号下拉预设一致，列表外字号可直接输入 |

## 样式

组件样式已随包分发，引入主题即可（CSS 变量换肤见 [@tthappy/ppt-theme](https://www.npmjs.com/package/@tthappy/ppt-theme)）：

```ts
import '@tthappy/ppt-theme';
```

## 已知问题

- `0.1.0` 的 `dependencies` 误发布了 pnpm 的 `workspace:*` 协议，npm 下无法安装，**请使用 `>=0.1.1`**。

## 仓库

[github.com/tingke/vue-ppt](https://github.com/tingke/vue-ppt)
