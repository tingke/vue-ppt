/**
 * 工具栏预设（vue2 / vue3 双端共享）：
 * 字体、字号、行距、对齐、色板与排列命令候选项，以及插入条目的显隐解析。
 */
import type { PptBizVariableNode, PptTextAlign } from './index';

/** 常用系统字体（仅保留系统字体） */
export const FONT_FAMILIES: { label: string; value: string }[] = [
  { label: '微软雅黑', value: '"Microsoft YaHei", sans-serif' },
  { label: '苹方', value: '"PingFang SC", sans-serif' },
  { label: '宋体', value: 'SimSun, serif' },
  { label: '黑体', value: 'SimHei, sans-serif' },
  { label: '楷体', value: 'KaiTi, serif' },
  { label: '仿宋', value: 'FangSong, serif' },
  { label: 'Arial', value: 'Arial, sans-serif' },
  { label: 'Times New Roman', value: '"Times New Roman", serif' },
  { label: 'Georgia', value: 'Georgia, serif' },
  { label: 'Courier New', value: '"Courier New", monospace' },
];

/** 文本默认字号 */
export const DEFAULT_FONT_SIZE = 16;
/** 文本默认颜色（正文主色） */
export const DEFAULT_TEXT_COLOR = '#303133';
/** 行距缺省倍数（缺省继承设计下的渲染兜底值） */
export const DEFAULT_LINE_HEIGHT = 1.4;

/** 字号候选（磅，与 PPT / WPS 字号下拉预设一致，上限 96；列表外字号可直接输入） */
export const FONT_SIZES: number[] = [8, 9, 10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 44, 48, 54, 60, 66, 72, 80, 88, 96];
export const LINE_HEIGHTS: number[] = [1, 1.15, 1.2, 1.4, 1.5, 1.75, 2, 2.5, 3];

export const ALIGN_OPTIONS: { label: string; value: PptTextAlign }[] = [
  { label: '左对齐', value: 'left' },
  { label: '居中', value: 'center' },
  { label: '右对齐', value: 'right' },
  { label: '两端对齐', value: 'justify' },
];

/** 预设色板（主题色 + 常用色） */
export const PALETTE: string[] = [
  '#000000', '#262626', '#595959', '#8c8c8c', '#bfbfbf', '#d9d9d9', '#f0f0f0', '#ffffff', '#7f2b2b',
  '#303133', '#606266', '#909399', '#c0c4cc', '#409eff', '#1677ff', '#2f54eb', '#722ed1', '#eb2f96',
  '#f5222d', '#fa541c', '#fa8c16', '#fadb14', '#a0d911', '#52c41a', '#13c2c2', '#2e8b57', '#8b4513',
];

/** 排列（层级调整）命令 */
export const ORDER_OPTIONS: { label: string; command: 'up' | 'top' | 'down' | 'bottom' }[] = [
  { label: '上移一层', command: 'up' },
  { label: '置于顶层', command: 'top' },
  { label: '下移一层', command: 'down' },
  { label: '置于底层', command: 'bottom' },
];

/** 插入 Tab 条目 id 全集（顺序即工具栏分组顺序）：业务经 insert-items 白名单配置显隐 */
export const INSERT_ITEM_IDS = ['slide', 'background', 'bizText', 'media', 'bizTable', 'text', 'image', 'table'] as const;

/** 插入 Tab 条目 id（见 INSERT_ITEM_IDS） */
export type PptInsertItemId = (typeof INSERT_ITEM_IDS)[number];

/**
 * 解析插入 Tab 的可见条目（白名单）：
 * - 显式传入非空 insertItems 时原样采用，条目显隐由业务全权决定
 * - 否则按缺省推导：基础条目恒显示；业务条目仅在对应配置存在时显示
 *  （bizText / bizTable 依赖 bizVariables，media 依赖 mediaOptions），即「不配置即不使用」
 */
export function resolveInsertItems(
  insertItems?: readonly PptInsertItemId[],
  bizVariables?: readonly PptBizVariableNode[],
  mediaOptions?: readonly PptBizVariableNode[],
): PptInsertItemId[] {
  if (insertItems && insertItems.length) return [...insertItems];
  const bizEnabled = !!bizVariables?.length;
  const mediaEnabled = !!mediaOptions?.length;
  return INSERT_ITEM_IDS.filter((id) => {
    if (id === 'bizText' || id === 'bizTable') return bizEnabled;
    if (id === 'media') return mediaEnabled;
    return true;
  });
}

/** 文本标记 id 全集（顺序即工具栏字体组按钮顺序）：业务经 text-marks 白名单配置显隐 */
export const TEXT_MARK_IDS = ['bold', 'italic', 'underline', 'strike'] as const;

/** 文本标记 id（见 TEXT_MARK_IDS） */
export type PptTextMarkId = (typeof TEXT_MARK_IDS)[number];

/** 解析文本标记白名单：未传或空数组时缺省全部启用（向后兼容） */
export function resolveTextMarks(textMarks?: readonly PptTextMarkId[]): PptTextMarkId[] {
  if (textMarks && textMarks.length) return [...textMarks];
  return [...TEXT_MARK_IDS];
}
