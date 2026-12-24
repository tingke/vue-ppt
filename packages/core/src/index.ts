/**
 * @tthappy/ppt-core：框架无关的核心包（vue2 / vue3 双端共享）。
 *
 * 内容：
 * - 文档模型：PptDocumentModel / PptSlideModel / PptElementModel 及各元素类型定义
 * - 富文本：ProseMirror 编辑内核（richeditor/）、白名单过滤与业务字段 tag 工具
 * - 画布算法：拖拽吸附 / 手柄缩放几何计算（geometry）、标尺刻度换算（ruler）、量纲换算（units）
 * - 编辑器基建：元素工厂（factory）、事件转发器（emitter）、快捷键（hotkeys）、
 *   工具栏预设（presets）、图标（icons）
 *
 * 本包不依赖 Vue 或任何 UI 框架，可在任意环境（含 Node 测试环境）使用。
 */

export interface PptDocumentModel {
  width: number;
  height: number;
  slides: PptSlideModel[];
  warnings: string[];
}

/** 页面类型候选项（编辑器级配置，业务提供，不进文档数据）：
 *  新建幻灯片下拉 / 缩略图右键「切换类型」/ 缩略图角标共用；
 *  default: true 的项为缺省类型（缺省类型的页面不写 slideType 字段） */
export interface PptSlideTypeOption {
  /** 显示名（下拉条目 / 角标文字） */
  label: string;
  /** 类型值（业务自定义，写入 PptSlideModel.slideType） */
  value: string;
  /** 是否缺省类型，缺省取第一项 */
  default?: boolean;
}

export interface PptSlideModel {
  id: string;
  elements: PptElementModel[];
  /** 页面类型：业务自定义枚举值（见 PptSlideTypeOption），缺省视为业务配置的缺省类型 */
  slideType?: string;
}

export type PptElementModel =
  | PptTextElement
  | PptBizTextElement
  | PptImageElement
  | PptShapeElement
  | PptTableElement
  | PptBizTableElement
  | PptMediaElement;

export interface PptBaseElement {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  /** 是否隐藏（不渲染、不可交互，如媒体关联的业务文本经右键隐藏/显示） */
  hidden?: boolean;
}

export type PptTextAlign = 'left' | 'center' | 'right' | 'justify';

export interface PptTextElement extends PptBaseElement {
  type: 'text';
  text: string;
  fontSize?: number;
  color?: string;
  /** 字体族，如 "Microsoft YaHei"；缺省继承编辑器缺省字体（defaultFontFamily 配置，未配置继承页面字体） */
  fontFamily?: string;
  /** 是否加粗 */
  bold?: boolean;
  /** 水平对齐方式，缺省 left */
  align?: PptTextAlign;
  /** 行距（倍数），缺省 1.4 */
  lineHeight?: number;
  /** 文本框填充色，空字符串表示无填充 */
  fill?: string;
}

/**
 * 业务变量树节点（业务文本组件的 fx 级联选择数据源，编辑器级配置，不进文档数据）：
 * 有 children 为分组（可继续展开），叶子节点可选。
 */
export interface PptBizVariableNode {
  /** 显示名（tag 标签文字 / 级联菜单条目文字） */
  label: string;
  /** 说明文字 */
  description?: string;
  /** 业务标识，叶子节点选中时随节点透传，供业务侧序列化/映射使用 */
  value?: string | number;
  /** 子节点，缺省为叶子 */
  children?: PptBizVariableNode[];
}

/**
 * 业务文本元素：普通文本与业务字段 tag 混排。
 * text 与 PptTextElement.text 同构（受限内联 HTML），业务字段以
 * <span data-biz-tag="路径">标签</span> 嵌入（ProseMirror biz_tag 原子节点，
 * 不可编辑，退格整体删除）。
 */
export interface PptBizTextElement extends Omit<PptTextElement, 'type'> {
  type: 'bizText';
}

/**
 * 媒体组件：图片 + 级联选照片的纵向组合（业务定制）。
 * 上部 3:4 图片（src 缺省显示占位图，由业务侧填充），点击图片弹出级联选择照片
 * （optionPath 记录选中路径）；关联的业务文本为独立 bizText 元素（textId），
 * 可随意拖动 / 独立删除 / 经媒体右键隐藏。
 */
export interface PptMediaElement extends PptBaseElement {
  type: 'media';
  /** 海报图地址，缺省显示 3:4 占位图 */
  src?: string;
  /** 级联选中的照片路径（「/」分隔，如 特殊照/系统社区/拍照第1张），缺省未选 */
  optionPath?: string;
  /** 关联业务文本元素（独立 bizText，随媒体插入一并创建），缺省无 */
  textId?: string;
}

export interface PptImageElement extends PptBaseElement {
  type: 'image';
  src: string;
  alt?: string;
}

export interface PptShapeElement extends PptBaseElement {
  type: 'shape';
  shape: 'rect' | 'ellipse' | 'line';
  fill?: string;
  stroke?: string;
}

export interface PptTableCell {
  id: string;
  text: string;
  colspan?: number;
  rowspan?: number;
  /** 单元格单独对齐（编辑态下点对齐按钮写入该格），缺省继承表格级 align */
  align?: PptTextAlign;
}

export interface PptTableElement extends PptBaseElement {
  type: 'table';
  /** 行数，缺省由 data 推导（允许与 data 不一致：空表占位 / 后端 rowNum 映射）；渲染以 data 为准 */
  row?: number;
  /** 列数，缺省由 data 推导（语义同 row） */
  col?: number;
  /** 行列数据，data[row][col] */
  data: PptTableCell[][];
  /** 每列宽度占比（总和为 1），缺省时均分 */
  colWidths?: number[];
  outlineColor?: string;
  headerFill?: string;
  headerColor?: string;
  fontSize?: number;
  color?: string;
  /** 字体族（整表），缺省继承编辑器缺省字体（defaultFontFamily 配置，未配置继承页面字体） */
  fontFamily?: string;
  /** 整表加粗，缺省不加粗 */
  bold?: boolean;
  /** 整表水平对齐（作用于每个单元格），缺省 left */
  align?: PptTextAlign;
  /** 整表背景色（所有单元格底色；表头行有 headerFill 时以 headerFill 为准），空字符串表示无填充 */
  fill?: string;
}

/**
 * 富表格（业务组件）：结构与表格一致，单元格为业务文本（BizTextElement），
 * 支持普通文本与业务字段 tag 混排（text 同 bizText 的受限内联 HTML）。
 */
export interface PptBizTableElement extends Omit<PptTableElement, 'type'> {
  type: 'bizTable';
}

/**
 * 移除富文本内联 HTML 中指定类型的样式声明（如 color / font-weight）。
 * 用于整元素级样式覆盖：文字一旦被富文本染色/加粗，内联优先级会压过
 * 元素级属性，工具栏整元素设置将失效；故整元素操作前先清除同类内联。
 */
export function stripRichTextStyle(html: string, styleProps: string[]): string {
  if (!html || !/[<&]/.test(html)) return html;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const walk = (node: Node) => {
    Array.from(node.childNodes).forEach((child) => {
      if (child.nodeType !== Node.ELEMENT_NODE) return;
      const el = child as Element;
      walk(el);
      if (el.tagName !== 'SPAN') return;
      const style = el.getAttribute('style');
      if (!style) return;
      const kept = style
        .split(';')
        .map((decl) => decl.trim())
        .filter(Boolean)
        .filter((decl) => !styleProps.some((p) => decl.toLowerCase().startsWith(`${p.toLowerCase()}:`)));
      if (kept.length) el.setAttribute('style', kept.join('; '));
      else el.removeAttribute('style');
    });
  };
  walk(doc.body);
  return doc.body.innerHTML;
}

/** 富文本标记 → 表达该标记的标签 / span 样式声明（编辑器序列化为 span[style]，兼容 i/u/s 标签） */
const RICH_MARK_TAGS = {
  i: { tags: ['I', 'EM'], styleProp: 'font-style', styleRe: /font-style\s*:\s*italic/i },
  u: { tags: ['U'], styleProp: 'text-decoration', styleRe: /text-decoration\s*:[^;]*\bunderline\b/i },
  s: { tags: ['S', 'STRIKE'], styleProp: 'text-decoration', styleRe: /text-decoration\s*:[^;]*line-through/i },
} as const;

export type RichTextMark = keyof typeof RICH_MARK_TAGS;

/**
 * 整元素级切换富文本标记（斜体 i / 下划线 u / 删除线 s）：对所有文本节点统一加 / 去标记。
 * 全部非空文本均已带该标记 → 移除（解除标签包裹并清掉 span 上的同类样式）；否则 → 为未覆盖的文本节点补齐。
 * 用于元素选中（未进入编辑态）时的 Mod+I / U 等快捷键：元素模型无对应字段，直接改富文本内容。
 */
export function toggleRichTextMark(html: string, mark: RichTextMark): string {
  if (!html) return html;
  const { tags, styleProp, styleRe } = RICH_MARK_TAGS[mark];
  const tagSet = new Set<string>(tags);
  const doc = new DOMParser().parseFromString(html, 'text/html');
  // 文本节点是否已被该标记覆盖（祖先标签，或 span 上的同类样式声明）
  const covered = (node: Node): boolean => {
    for (let el = node.parentElement; el && el.tagName !== 'BODY'; el = el.parentElement) {
      if (tagSet.has(el.tagName)) return true;
      if (el.tagName === 'SPAN' && styleRe.test(el.getAttribute('style') || '')) return true;
    }
    return false;
  };
  const texts: Text[] = [];
  const collect = (node: Node) => {
    Array.from(node.childNodes).forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        if (/\S/.test(child.nodeValue || '')) texts.push(child as Text);
      } else if (child.nodeType === Node.ELEMENT_NODE) {
        collect(child);
      }
    });
  };
  collect(doc.body);
  if (!texts.length) return html;
  if (!texts.every(covered)) {
    texts.filter((t) => !covered(t)).forEach((t) => {
      const wrap = doc.createElement(mark);
      t.parentNode!.insertBefore(wrap, t);
      wrap.appendChild(t);
    });
    return doc.body.innerHTML;
  }
  // 全部已带标记 → 移除：解除标签包裹（保留子节点），再清掉 span 上的同类样式声明
  doc.body.querySelectorAll(tags.join(',')).forEach((el) => {
    const parent = el.parentNode;
    if (!parent) return;
    while (el.firstChild) parent.insertBefore(el.firstChild, el);
    parent.removeChild(el);
  });
  return stripRichTextStyle(doc.body.innerHTML, [styleProp]);
}

/** Placeholder API. A real implementation must unzip and parse OOXML relationships. */
export async function parsePptx(_source: ArrayBuffer | Blob | string): Promise<PptDocumentModel> {
  throw new Error('parsePptx is not implemented yet. Add ZIP/OOXML parsing before using real PPTX files.');
}

/** 富文本允许的标签白名单（仅内联格式标签） */
const RICH_ALLOWED_TAGS = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'BR', 'SPAN', 'DIV', 'P']);

/** 富文本 span 上允许保留的样式声明 */
const RICH_ALLOWED_STYLE = /(color|font-size|font-family|font-weight|font-style|text-decoration)\s*:[^;"]*/gi;

/**
 * 富文本白名单过滤。
 * PptTextElement.text 允许携带受限的内联 HTML（b/i/u/s/span[style]/br 等），
 * 纯文本字符串天然兼容；本函数移除白名单外的标签（保留其子节点）、
 * 非白名单属性，并将 span 的 style 过滤为允许的样式声明。
 */
export function sanitizeRichText(html: string): string {
  if (!html || !/[<&]/.test(html)) return html;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const unwrap = (el: Element) => {
    const parent = el.parentNode;
    if (!parent) return;
    while (el.firstChild) parent.insertBefore(el.firstChild, el);
    parent.removeChild(el);
  };
  const walk = (node: Node) => {
    Array.from(node.childNodes).forEach((child) => {
      if (child.nodeType === Node.COMMENT_NODE) {
        child.parentNode?.removeChild(child);
        return;
      }
      if (child.nodeType !== Node.ELEMENT_NODE) return;
      const el = child as Element;
      walk(el);
      if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE') {
        el.parentNode?.removeChild(el);
        return;
      }
      if (!RICH_ALLOWED_TAGS.has(el.tagName)) {
        unwrap(el);
        return;
      }
      Array.from(el.attributes).forEach((attr) => {
        // 业务字段 tag 标记：整体保留（标签文字为子文本节点，天然保留）
        if (attr.name === 'data-biz-tag' && el.tagName === 'SPAN') return;
        // 业务字段 tag 的芯片样式钩子：class 仅保留 vpk-biz-tag（静态渲染与编辑态外观一致）
        if (attr.name === 'class' && el.tagName === 'SPAN' && el.hasAttribute('data-biz-tag')) {
          const kept = attr.value.split(/\s+/).filter((c) => c === 'vpk-biz-tag').join(' ');
          if (kept) el.setAttribute('class', kept);
          else el.removeAttribute('class');
          return;
        }
        if (attr.name === 'style' && el.tagName === 'SPAN') {
          const kept = (attr.value.match(RICH_ALLOWED_STYLE) || []).join('; ');
          if (kept) el.setAttribute('style', kept);
          else el.removeAttribute('style');
        } else {
          el.removeAttribute(attr.name);
        }
      });
    });
  };
  walk(doc.body);
  return doc.body.innerHTML;
}

export function createEmptyDocument(): PptDocumentModel {
  return { width: 960, height: 540, slides: [], warnings: [] };
}

// ==================== 双端共享模块 ====================

export * from './emitter';
export * from './presets';
export * from './factory';
export * from './geometry';
export * from './history';
export * from './hotkeys';
export * from './ruler';
export * from './units';
export * from './table';
export * from './richeditor';
export * from './icons';
