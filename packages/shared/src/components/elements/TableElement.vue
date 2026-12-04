<template>
  <!-- 表格元素（biz 为 true 时即富表格：单元格为业务文本）
       （vue2 / vue3 双端共享，P1-3：普通 defineComponent + setup()） -->
  <div ref="rootRef" class="vpk-table" :style="tableStyle" @mousedown="onRootMouseDown">
    <table class="vpk-table-inner">
      <colgroup>
        <col v-for="(w, i) in colWidths" :key="i" :style="{ width: w * 100 + '%' }" />
      </colgroup>
      <tbody>
        <tr v-for="(row, r) in element.data" :key="r">
          <!-- key 置于子节点（vue2 模板约束；vue3 编译器同样接受） -->
          <template v-for="(cell, c) in row">
            <td
              v-if="!isCoveredCell(r, c)"
              :key="cell.id"
              :colspan="cell.colspan || 1"
              :rowspan="cell.rowspan || 1"
              :class="{ editing: isEditingCell(r, c) }"
              :style="cellStyle(r, c)"
              @mousedown="onCellMouseDown(r, c, $event)"
              @dblclick="onCellDblClick(r, c)"
              @contextmenu="onCellContextMenu(r, c, $event)"
            >
            <!-- 双击编辑态：单元格内挂富文本编辑器（普通表格 → 文本组件；富表格 → 业务文本组件） -->
            <TextElement
              v-if="isEditingCell(r, c) && !biz"
              :element="cellTextElement(cell, r)"
              :scale="scale"
              :owner-id="element.id"
              editing
              @update="writeCellText(r, c, $event.text)"
              @commit="onCellEditorCommit(r, c, $event)"
            />
            <BizTextElement
              v-else-if="isEditingCell(r, c) && biz"
              :element="cellBizTextElement(cell, r)"
              :scale="scale"
              :owner-id="element.id"
              editing
              @update="writeCellText(r, c, $event.text)"
              @commit="onCellEditorCommit(r, c, $event)"
            />
            <!-- 静态内容：编辑器序列化为受限内联 HTML（富文本 / 业务字段 tag），白名单过滤后输出 -->
            <span v-else class="ProseMirror-static" v-html="sanitizeRichText(cell.text)"></span>
            </td>
          </template>
        </tr>
      </tbody>
    </table>

    <!-- 单元格结构菜单：仅编辑态右键弹出，非编辑态放行冒泡走元素级菜单 -->
    <ContextMenu
      v-if="cellMenu.visible"
      :x="cellMenu.x"
      :y="cellMenu.y"
      :items="cellMenuItems"
      @select="onCellMenuSelect"
      @close="closeCellMenu"
    />
  </div>
</template>

<script lang="ts">
import { computed, defineComponent, inject, nextTick, onBeforeUnmount, reactive, ref } from '@vpk/vue-api';
import type { PropType } from '@vpk/vue-api';
import {
  EDITOR_EMITTER,
  RICH_TEXT_STATE,
  computeCoveredCells,
  insertTableColumn,
  insertTableRow,
  removeTableColumn,
  removeTableRow,
  insertColWidths,
  removeColWidths,
  tableVisualColCount,
  sanitizeRichText,
} from '@tthappy/ppt-core';
import type { EditorEmitter, PptBizTableElement, PptBizTextElement, PptTableCell, PptTableElement, PptTextElement, RichTextState } from '@tthappy/ppt-core';
import { DEFAULT_FONT_FAMILY_KEY, sharedEmitter } from '../../emitter';
import type { MenuItem } from '../../contextMenu';
import ContextMenu from '../ContextMenu.vue';
import TextElement from './TextElement.vue';
import BizTextElement from './BizTextElement.vue';

// 双击单元格进入编辑（单元格内挂富文本编辑器，
// 失焦 / 卸载 flush / Escape 提交）。biz 为 true 时即富表格：单元格为业务文本（fx 业务字段混排）
export default defineComponent({
  name: 'PptTableElement',
  components: { TextElement, BizTextElement, ContextMenu },
  props: {
    element: { type: Object as PropType<PptTableElement | PptBizTableElement>, required: true },
    scale: { type: Number, default: 1 },
    /** 静态渲染（缩略图等）：不响应双击编辑 */
    static: { type: Boolean, default: false },
    /** 富表格模式：单元格编辑器为业务文本组件（BizTextElement） */
    biz: { type: Boolean, default: false },
  },
  emits: ['cell-update'],
  setup(props, { emit }) {
    // 编辑器实例级事件转发器（编辑器 provide 注入），兜底 sharedEmitter 供独立使用
    const emitter = inject<EditorEmitter>(EDITOR_EMITTER, sharedEmitter);
    // 缺省字体族（编辑器经 default-font-family 配置下发）：未配置为空串 → 整表样式写 inherit 继承页面字体
    const defaultFontFamily = inject(DEFAULT_FONT_FAMILY_KEY, ref(''));
    const rootRef = ref<HTMLElement | null>(null);
    // 当前编辑中的单元格（null 为非编辑态）
    const editingCell = ref<{ r: number; c: number } | null>(null);

    const colWidths = computed<number[]>(() => {
      const data = props.element.data;
      const colCount = data.length ? data[0].length : 0;
      if (props.element.colWidths && props.element.colWidths.length === colCount) {
        return props.element.colWidths;
      }
      return new Array(colCount).fill(1 / (colCount || 1));
    });

    // 被合并单元格覆盖的坐标集合（"r:c"），渲染层跳过保证每行列数与 colgroup 一致
    const coveredCells = computed(() => computeCoveredCells(props.element.data));

    function isCoveredCell(r: number, c: number): boolean {
      return coveredCells.value.has(r + ':' + c);
    }

    // 整表字体 / 字重 / 颜色挂在根节点，单元格与静态内容继承
    const tableStyle = computed<Record<string, string>>(() => ({
      borderColor: props.element.outlineColor ?? '#dcdcdc',
      color: props.element.color ?? '#606266',
      fontFamily: props.element.fontFamily || defaultFontFamily.value || 'inherit',
      fontWeight: props.element.bold ? 'bold' : 'normal',
    }));

    // 行最小高度（文档单位）：td 的 height 语义即 min-height，内容多时自动撑开
    const ROW_MIN_HEIGHT = 32;

    // 整表对齐以内联样式写入 td（覆盖 scoped 样式的 text-align: left），单元格单独 align 优先；
    // 背景：表头行有 headerFill 用 headerFill，否则（含表体）用整表 fill
    function cellStyle(row: number, col: number): Record<string, string | undefined> {
      const el = props.element;
      const cell = el.data[row] && el.data[row][col];
      const isHeader = row === 0 && el.headerFill;
      return {
        fontSize: (el.fontSize ?? 14) * props.scale + 'px',
        height: ROW_MIN_HEIGHT * props.scale + 'px',
        textAlign: (cell && cell.align) ?? el.align ?? 'left',
        background: isHeader ? el.headerFill : el.fill || undefined,
        color: isHeader ? el.headerColor ?? el.color ?? '#606266' : undefined,
      };
    }

    function isEditingCell(r: number, c: number): boolean {
      return !!editingCell.value && editingCell.value.r === r && editingCell.value.c === c;
    }

    // 编辑器伪元素：id 取 cell.id（富文本命令的 target），样式取表格级属性（表头行用表头色）。
    // 字体 / 字重 / 对齐同样取表格级属性：TextElement 根节点会显式写这三项样式
    //（字体未配置时经缺省字体族 / inherit 兜底，与静态渲染一致），
    // 编辑器以 ownerId = 表格 id 回显富文本状态，工具栏据此识别单元格编辑态，
    // 并以 cell.id 为 target 投递字体 / 字号 / 颜色 / 加粗等命令到当前单元格
    function cellBase(cell: PptTableCell, row: number) {
      const el = props.element;
      const isHeader = row === 0 && el.headerFill;
      return {
        id: cell.id,
        x: 0,
        y: 0,
        width: el.width,
        height: el.height,
        text: cell.text,
        fontSize: el.fontSize ?? 14,
        color: isHeader ? el.headerColor ?? el.color ?? '#606266' : el.color ?? '#606266',
        fontFamily: el.fontFamily,
        bold: el.bold,
        align: (cell.align ?? el.align ?? 'left') as PptTextElement['align'],
      };
    }
    function cellTextElement(cell: PptTableCell, row: number): PptTextElement {
      return { ...cellBase(cell, row), type: 'text' };
    }
    function cellBizTextElement(cell: PptTableCell, row: number): PptBizTextElement {
      return { ...cellBase(cell, row), type: 'bizText' };
    }

    // 编辑中点击其他单元格：切换单元格（编辑器卸载 flush 保证旧内容写回），且不启动拖拽
    function onCellMouseDown(r: number, c: number, e: MouseEvent) {
      if (props.static || !editingCell.value) return;
      e.stopPropagation();
      if (!isEditingCell(r, c)) {
        editingCell.value = { r, c };
        nextTick(focusCellEditor);
      }
    }

    // 单元格编辑中阻止 mousedown 冒泡（点边框等非单元格区域）：画布不拖拽、不切换选中
    function onRootMouseDown(e: MouseEvent) {
      if (editingCell.value) e.stopPropagation();
    }

    function onCellDblClick(r: number, c: number) {
      if (props.static) return;
      editingCell.value = { r, c };
      // 捕获阶段监听：画布元素 mousedown 有 stopPropagation，冒泡阶段到不了 document
      document.addEventListener('mousedown', onDocMouseDown, true);
      nextTick(focusCellEditor);
    }

    // 编辑器挂载 / 切换后聚焦并全选，便于直接输入覆盖
    function focusCellEditor() {
      const root = rootRef.value;
      if (!root) return;
      const pm = root.querySelector('.ProseMirror') as HTMLElement | null;
      if (!pm) return;
      pm.focus();
      const sel = window.getSelection();
      if (sel) {
        const range = document.createRange();
        range.selectNodeContents(pm);
        sel.removeAllRanges();
        sel.addRange(range);
      }
    }

    // 内容回写：位置显式传入，与编辑器卸载 / 切换的 flush 时序解耦
    function writeCellText(r: number, c: number, text: string) {
      const row = props.element.data[r];
      const cell = row && row[c];
      if (!cell || cell.text === text) return;
      const data: PptTableCell[][] = props.element.data.map((rowItem, ri) =>
        rowItem.map((item, ci) => (ri === r && ci === c ? { ...item, text } : item))
      );
      emit('cell-update', { data });
    }

    // Escape 提交：写回后退出编辑
    function onCellEditorCommit(r: number, c: number, payload: { text: string }) {
      writeCellText(r, c, payload.text);
      exitCell();
    }

    // 点击表格外部退出编辑（fx 级联面板挂 body，视为内部）：
    // 最终内容由编辑器失焦 / 卸载 flush 写回，此处只负责退出
    function onDocMouseDown(e: MouseEvent) {
      const target = e.target as HTMLElement;
      const root = rootRef.value;
      if (root && root.contains(target)) return;
      // 工具栏（含其 fixed 定位的色板 / 字体下拉等弹层，DOM 上仍在 .vpk-toolbar 内）：
      // 按钮上的 @mousedown.prevent 只保持编辑区焦点，拦不住本捕获阶段监听；
      // 若在此退出单元格，随后的 click 命令会落到表格级（target 由 cell.id 变为表格 id）
      if (target.closest('.vpk-toolbar')) return;
      if (target.closest('.vpk-biz-var-picker')) return;
      exitCell();
    }

    function exitCell() {
      if (!editingCell.value) return;
      editingCell.value = null;
      document.removeEventListener('mousedown', onDocMouseDown, true);
      // 通知工具栏退出单元格编辑态（编辑器卸载后不再回显状态）
      emitter.emit<RichTextState | null>(RICH_TEXT_STATE, null);
    }

    onBeforeUnmount(() => {
      document.removeEventListener('mousedown', onDocMouseDown, true);
      if (editingCell.value) emitter.emit<RichTextState | null>(RICH_TEXT_STATE, null);
    });

    // ==================== 单元格右键菜单（仅编辑态，经 cell-update 走撤销历史） ====================

    const cellMenu = reactive({ visible: false, x: 0, y: 0, r: -1, c: -1 });

    // 非编辑态放行冒泡走元素级菜单；编辑态拦截弹结构菜单。
    // 右键其他单元格时 mousedown 已先切换编辑格，contextmenu 时 editingCell 即目标格
    function onCellContextMenu(r: number, c: number, e: MouseEvent) {
      if (props.static || !editingCell.value) return;
      e.preventDefault();
      e.stopPropagation();
      cellMenu.visible = true;
      cellMenu.x = e.clientX;
      cellMenu.y = e.clientY;
      cellMenu.r = r;
      cellMenu.c = c;
    }

    function closeCellMenu() {
      cellMenu.visible = false;
    }

    const cellMenuItems = computed<MenuItem[]>(() => {
      const { r, c } = cellMenu;
      if (r < 0 || c < 0) return [];
      return [
        {
          text: '插入列',
          children: [
            { text: '到左侧', handler: () => onInsertColumn(c, 'left') },
            { text: '到右侧', handler: () => onInsertColumn(c, 'right') },
          ],
        },
        {
          text: '插入行',
          children: [
            { text: '到上方', handler: () => onInsertRow(r, 'above') },
            { text: '到下方', handler: () => onInsertRow(r, 'below') },
          ],
        },
        { text: '删除列', disabled: tableVisualColCount(props.element.data) <= 1, handler: () => onRemoveColumn(c) },
        { text: '删除行', disabled: props.element.data.length <= 1, handler: () => onRemoveRow(r) },
      ];
    });

    // 菜单动作：先退出编辑态（所在行列可能被删），再回写；colWidths 仅在已配置时同步
    function onInsertColumn(c: number, side: 'left' | 'right') {
      closeCellMenu();
      exitCell();
      const colWidths = props.element.colWidths;
      emit('cell-update', {
        data: insertTableColumn(props.element.data, c, side),
        colWidths: colWidths?.length ? insertColWidths(colWidths, c, side) : undefined,
      });
    }
    function onInsertRow(r: number, side: 'above' | 'below') {
      closeCellMenu();
      exitCell();
      emit('cell-update', { data: insertTableRow(props.element.data, r, side) });
    }
    function onRemoveColumn(c: number) {
      closeCellMenu();
      exitCell();
      const colWidths = props.element.colWidths;
      emit('cell-update', {
        data: removeTableColumn(props.element.data, c),
        colWidths: colWidths?.length ? removeColWidths(colWidths, c) : undefined,
      });
    }
    function onRemoveRow(r: number) {
      closeCellMenu();
      exitCell();
      emit('cell-update', { data: removeTableRow(props.element.data, r) });
    }

    // ContextMenu select：执行叶子项闭包并关闭（二级菜单子项同通道）
    function onCellMenuSelect(item: MenuItem) {
      if (item.handler) item.handler(-1);
      closeCellMenu();
    }

    return {
      rootRef,
      colWidths,
      tableStyle,
      sanitizeRichText,
      isCoveredCell,
      cellStyle,
      isEditingCell,
      cellTextElement,
      cellBizTextElement,
      onCellMouseDown,
      onRootMouseDown,
      onCellDblClick,
      writeCellText,
      onCellEditorCommit,
      cellMenu,
      cellMenuItems,
      onCellContextMenu,
      onCellMenuSelect,
      closeCellMenu,
    };
  },
});
</script>

<style scoped>
.vpk-table {
  width: 100%;
  height: 100%;
  overflow: hidden;
  border: 1px solid;
  box-sizing: border-box;
}
.vpk-table-inner {
  width: 100%;
  height: 100%;
  table-layout: fixed;
  border-collapse: collapse;
}
.vpk-table-inner td {
  border: 1px solid;
  border-color: inherit;
  padding: 4px 8px;
  text-align: left;
  word-break: break-word;
  overflow: hidden;
}
/* 编辑态：td 作为定位基准（业务文本 fx 按钮锚定单元格右上角） */
.vpk-table-inner td.editing {
  position: relative;
}
</style>
