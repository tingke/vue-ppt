/**
 * 元素编辑快捷键（双端共享）：
 * - Ctrl/Cmd + C 复制到剪贴板、Ctrl/Cmd + V 粘贴、Ctrl/Cmd + D 直接克隆
 * - Delete / Backspace 删除选中元素
 * - 方向键微移 1 单位（Shift ×10）
 * - 选中文本元素（未进入编辑态）时 Ctrl/Cmd + B / I / U：整元素加粗 / 斜体 / 下划线切换（同工具栏按钮）
 * - Escape 退出元素编辑态，再按取消选中
 *
 * 焦点在富文本编辑器（.ProseMirror）/ 表单控件内时不接管：
 * 富文本命令（加粗等，由编辑器键盘映射作用于选中文字）与系统复制粘贴优先；富文本内的 Escape 由编辑器自行处理（提交编辑）。
 *
 * 说明：处理器为 document 级监听，同一页面挂载多个编辑器实例时按键会作用于
 * 每个实例（与 useCanvasScale 的缩放快捷键一致）；单实例为主场景。
 */
import type { PptElementModel } from './index';

/** useSlides 返回值中快捷键所需的状态子集（结构类型，双端兼容） */
export interface HotkeyState {
  selectedElement: { value: PptElementModel | null };
  selectedElementId: { value: string };
  editingElementId: { value: string };
  clipboard: { value: PptElementModel | null };
  setClipboard(id: string): void;
  pasteElement(): void;
  copyElement(id: string): void;
  removeElement(id: string): void;
  updateElement(id: string, props: Partial<PptElementModel>, options?: { historyTag?: string }): void;
  /** 文本元素（未进入编辑态）的整元素标记切换：Mod+B / I / U，语义同工具栏按钮 */
  toggleTextMark(id: string, mark: 'bold' | 'italic' | 'underline'): void;
  undo(): void;
  redo(): void;
}

/**
 * 多实例作用域：document 级监听下，同页多个编辑器实例同时挂载快捷键时，
 * 仅「最近交互（编辑器根节点 mousedown）」的实例接管按键，避免一处按键
 * 在其他实例造成无感知删除/粘贴。传 null 重置（未标记前所有实例生效，
 * 单实例场景行为不变）。
 */
let activeHotkeyScope: object | null = null;

export function markHotkeyScope(scope: object | null): void {
  activeHotkeyScope = scope;
}

/** 焦点是否在输入类元素 / 富文本编辑器内（不接管系统与编辑器快捷键） */
function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || !el.closest) return false;
  return !!el.closest('input, textarea, select, .ProseMirror, [contenteditable="true"]');
}

/** 方向键 → 坐标增量（文档单位） */
const ARROW_DELTAS: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};

/** 文本元素整元素标记快捷键（不含 Shift / Alt 组合），id 与 text-marks 白名单一致 */
const TEXT_MARK_KEYS: Record<string, 'bold' | 'italic' | 'underline'> = { b: 'bold', i: 'italic', u: 'underline' };

export interface HotkeyOptions {
  /** 文本标记白名单（PptTextMarkId）：名单外不响应，未传时全部启用 */
  textMarks?: readonly string[];
}

export function createHotkeyHandler(state: HotkeyState, options?: HotkeyOptions): (e: KeyboardEvent) => void {
  return (e: KeyboardEvent) => {
    // 多实例作用域：最近交互实例以外的 handler 直接放行（单实例 / 未交互时全生效）
    if (activeHotkeyScope !== null && activeHotkeyScope !== state) return;

    const editable = isEditableTarget(e.target);

    if (e.key === 'Escape') {
      // 富文本内的 Escape 由编辑器处理（提交编辑）；此处只处理元素级退出
      if (editable) return;
      if (state.editingElementId.value) {
        state.editingElementId.value = '';
        return;
      }
      if (state.selectedElementId.value) state.selectedElementId.value = '';
      return;
    }

    if (editable) return;

    const mod = e.ctrlKey || e.metaKey;
    const selected = state.selectedElement.value;

    // 文本元素选中（未进入编辑态）：Mod+B / I / U 与工具栏按钮等价，作用于整元素
    // （编辑态的按键已在上方按 isEditableTarget 放行，由 ProseMirror 键盘映射作用于选中文字）
    if (mod && !e.shiftKey && !e.altKey && selected && (selected.type === 'text' || selected.type === 'bizText')) {
      const textMark = TEXT_MARK_KEYS[e.key.toLowerCase()];
      const marks = options?.textMarks;
      if (textMark && (!marks || marks.length === 0 || marks.indexOf(textMark) > -1)) {
        e.preventDefault();
        state.toggleTextMark(selected.id, textMark);
        return;
      }
    }

    // 撤销 / 重做：Cmd/Ctrl+Z（按住 Shift 反转为重做，兼容 Mac 惯例）、Cmd/Ctrl+Y。
    // 焦点在富文本内时已在上方放行：编辑中的文字由 ProseMirror 内部历史处理，
    // 退出编辑后走元素级历史（与主流编辑器行为一致）
    if (mod && (e.key === 'z' || e.key === 'Z')) {
      e.preventDefault();
      if (e.shiftKey) state.redo();
      else state.undo();
      return;
    }
    if (mod && (e.key === 'y' || e.key === 'Y')) {
      e.preventDefault();
      state.redo();
      return;
    }

    if (mod && (e.key === 'c' || e.key === 'C')) {
      if (selected) state.setClipboard(selected.id);
      // 不 preventDefault：保留系统复制行为（如页面存在选中文本）
      return;
    }
    if (mod && (e.key === 'v' || e.key === 'V')) {
      if (state.clipboard.value) {
        e.preventDefault();
        state.pasteElement();
      }
      return;
    }
    if (mod && (e.key === 'd' || e.key === 'D')) {
      if (selected) {
        e.preventDefault();
        state.copyElement(selected.id);
      }
      return;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (selected) {
        e.preventDefault();
        state.removeElement(selected.id);
      }
      return;
    }

    // 方向键微移：Shift ×10（historyTag 使连按 / 长按合并为一步历史）
    const delta = ARROW_DELTAS[e.key];
    if (delta && selected) {
      e.preventDefault();
      const step = e.shiftKey ? 10 : 1;
      state.updateElement(
        selected.id,
        {
          x: selected.x + delta[0] * step,
          y: selected.y + delta[1] * step,
        },
        { historyTag: 'drag' }
      );
    }
  };
}
