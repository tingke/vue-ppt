/**
 * 表格渲染工具（vue2 / vue3 双端共享）。
 */
import type { PptTableCell } from './index';
import { genId } from './factory';

/**
 * 计算被合并单元格覆盖的坐标集合（键格式 "r:c"）。
 * colspan / rowspan 从 1 起生效：colspan=2 覆盖右侧 1 格，rowspan=2 覆盖下方 1 格；
 * 缺省、1、0、负数均视为未合并（防御脏数据）。
 *
 * 渲染层必须跳过集合内的坐标，否则 table-layout: fixed 下每行实际列数会超出
 * colgroup 定义导致布局错乱。数据越界产生的键（如末列 colspan 越界）无害：
 * 渲染层按坐标查找，越界坐标本就没有对应单元格。
 */
export function computeCoveredCells(data: readonly (readonly PptTableCell[])[]): Set<string> {
  const covered = new Set<string>();
  data.forEach((row, r) => {
    row.forEach((cell, c) => {
      const cs = Math.max(1, Math.floor(cell.colspan || 1));
      const rs = Math.max(1, Math.floor(cell.rowspan || 1));
      if (cs === 1 && rs === 1) return;
      for (let dr = 0; dr < rs; dr++) {
        for (let dc = 0; dc < cs; dc++) {
          if (dr === 0 && dc === 0) continue;
          covered.add(`${r + dr}:${c + dc}`);
        }
      }
    });
  });
  return covered;
}

// ==================== 行列结构编辑（纯函数）：插入点落在合并覆盖内只扩 span，删除只收缩 ====================

interface CellOwner {
  cell: PptTableCell;
  /** 逻辑坐标（所在行的逻辑数组下标） */
  row: number;
  index: number;
}

function colSpanOf(cell: PptTableCell): number {
  return Math.max(1, Math.floor(cell.colspan || 1));
}

function rowSpanOf(cell: PptTableCell): number {
  return Math.max(1, Math.floor(cell.rowspan || 1));
}

/** 视觉坐标 (r:c) → 覆盖它的单元格（含合并来源），越界返回 undefined */
function buildOwnerGrid(data: readonly (readonly PptTableCell[])[]): (CellOwner | undefined)[][] {
  const grid: (CellOwner | undefined)[][] = [];
  data.forEach((row, r) => {
    grid[r] = grid[r] || [];
    let cursor = 0;
    row.forEach((cell, c) => {
      // 跳过上方 rowspan 覆盖产生的洞
      while (grid[r][cursor]) cursor++;
      const owner: CellOwner = { cell, row: r, index: c };
      const cs = colSpanOf(cell);
      const rs = rowSpanOf(cell);
      for (let dr = 0; dr < rs; dr++) {
        for (let dc = 0; dc < cs; dc++) {
          const rr = r + dr;
          const cc = cursor + dc;
          grid[rr] = grid[rr] || [];
          grid[rr][cc] = owner;
        }
      }
      cursor += cs;
    });
  });
  return grid;
}

/** 表格视觉列数（取各行最大值防御脏数据） */
export function tableVisualColCount(data: readonly (readonly PptTableCell[])[]): number {
  return data.reduce((max, row) => Math.max(max, row.reduce((sum, cell) => sum + colSpanOf(cell), 0)), 0);
}

/** 行内各逻辑格的视觉起点列号（跳过上方 rowspan 覆盖产生的洞） */
function visualStarts(
  data: readonly (readonly PptTableCell[])[],
  r: number,
  grid: (CellOwner | undefined)[][],
): number[] {
  const starts: number[] = [];
  let cursor = 0;
  data[r].forEach((cell) => {
    while (grid[r]?.[cursor] && grid[r]![cursor]!.row < r) cursor++;
    starts.push(cursor);
    cursor += colSpanOf(cell);
  });
  return starts;
}

/** 在参照列 refCol 左/右插入视觉列；插入边界落在合并覆盖内时该格 colspan+1 不加格 */
export function insertTableColumn(
  data: readonly (readonly PptTableCell[])[],
  refCol: number,
  side: 'left' | 'right',
): PptTableCell[][] {
  const colCount = tableVisualColCount(data);
  const pos = Math.min(Math.max(side === 'left' ? refCol : refCol + 1, 0), colCount);
  const grid = buildOwnerGrid(data);
  // 同一格可覆盖多行的边界，扩格去重
  const widened = new Set<PptTableCell>();
  const nextData = data.map((row, r) => {
    const starts = visualStarts(data, r, grid);
    const left = pos > 0 ? grid[r]?.[pos - 1] : undefined;
    const right = pos < colCount ? grid[r]?.[pos] : undefined;
    if (left && right && left.cell === right.cell) {
      widened.add(left.cell);
      return row;
    }
    const insertIndex = starts.findIndex((start) => start >= pos);
    const next = row.slice();
    next.splice(insertIndex === -1 ? row.length : insertIndex, 0, { id: genId(), text: '', colspan: 1, rowspan: 1 });
    return next;
  });
  return applyCellSpans(nextData, widened, 'colspan', 1);
}

/** 在参照行 refRow 上/下插入视觉行；插入边界落在跨行合并内时该格 rowspan+1 不加格 */
export function insertTableRow(
  data: readonly (readonly PptTableCell[])[],
  refRow: number,
  side: 'above' | 'below',
): PptTableCell[][] {
  const rowCount = data.length;
  const pos = Math.min(Math.max(side === 'above' ? refRow : refRow + 1, 0), rowCount);
  const colCount = tableVisualColCount(data);
  const grid = buildOwnerGrid(data);
  const widened = new Set<PptTableCell>();
  const newRow: PptTableCell[] = [];
  for (let c = 0; c < colCount; c++) {
    const owner = pos < rowCount ? grid[pos]?.[c] : undefined;
    // 覆盖格来自上方行：扩 rowspan 不加格
    if (owner && owner.row < pos) {
      widened.add(owner.cell);
      continue;
    }
    newRow.push({ id: genId(), text: '', colspan: 1, rowspan: 1 });
  }
  const nextData = data.slice();
  nextData.splice(pos, 0, newRow);
  return applyCellSpans(nextData, widened, 'rowspan', 1);
}

/** 删除视觉列：落在合并覆盖内时收缩该格 colspan，否则移除该行对应逻辑格 */
export function removeTableColumn(data: readonly (readonly PptTableCell[])[], colIndex: number): PptTableCell[][] {
  const colCount = tableVisualColCount(data);
  if (colCount <= 1) return data.map((row) => row.slice());
  const pos = Math.min(Math.max(colIndex, 0), colCount - 1);
  const grid = buildOwnerGrid(data);
  const shrunk = new Set<PptTableCell>();
  const removals = new Map<number, number>();
  for (let r = 0; r < data.length; r++) {
    const owner = grid[r]?.[pos];
    if (!owner) continue;
    if (colSpanOf(owner.cell) > 1) {
      shrunk.add(owner.cell);
    } else if (owner.row === r) {
      removals.set(r, owner.index);
    }
  }
  return data.map((row, r) => {
    const removeIndex = removals.get(r);
    const next = removeIndex === undefined ? row.slice() : row.filter((_, i) => i !== removeIndex);
    return applyCellSpans([next], shrunk, 'colspan', -1)[0];
  });
}

/** 删除视觉行：被删行跨行格 rowspan-1 后下移承接，上方格跨越被删行的 rowspan-1 */
export function removeTableRow(data: readonly (readonly PptTableCell[])[], rowIndex: number): PptTableCell[][] {
  const rowCount = data.length;
  if (rowCount <= 1) return data.map((row) => row.slice());
  const r = Math.min(Math.max(rowIndex, 0), rowCount - 1);
  const grid = buildOwnerGrid(data);
  const shrunk = new Set<PptTableCell>();
  for (let c = 0; c < tableVisualColCount(data); c++) {
    const owner = grid[r]?.[c];
    if (owner && owner.row < r) shrunk.add(owner.cell);
  }
  // 被删行内跨行格：rowspan-1 后移入下一行承接
  const rowStarts = visualStarts(data, r, grid);
  const moved: { cell: PptTableCell; start: number }[] = [];
  data[r].forEach((cell, i) => {
    if (rowSpanOf(cell) <= 1) return;
    const target = data[r + 1];
    if (!target) return;
    moved.push({ cell: { ...cell, rowspan: rowSpanOf(cell) - 1 }, start: rowStarts[i] });
  });
  const nextData = data.slice();
  if (moved.length && r + 1 < rowCount) {
    const targetRow = data[r + 1];
    const targetStarts = visualStarts(data, r + 1, grid);
    // 下移格与原行格按视觉起点升序归并
    const merged: PptTableCell[] = [];
    let ti = 0;
    for (const item of moved) {
      while (ti < targetRow.length && targetStarts[ti] < item.start) merged.push(targetRow[ti++]);
      merged.push(item.cell);
    }
    while (ti < targetRow.length) merged.push(targetRow[ti++]);
    nextData[r + 1] = merged;
  }
  nextData.splice(r, 1);
  return applyCellSpans(nextData, shrunk, 'rowspan', -1);
}

/** colWidths 同步：插入与锚点列等宽的新列宽并重归一化；未配置时原样返回 */
export function insertColWidths(colWidths: readonly number[], refCol: number, side: 'left' | 'right'): number[] {
  if (!colWidths.length) return [...colWidths];
  const pos = Math.min(Math.max(side === 'left' ? refCol : refCol + 1, 0), colWidths.length);
  const anchor = colWidths[Math.min(Math.max(refCol, 0), colWidths.length - 1)];
  const next = colWidths.slice();
  next.splice(pos, 0, anchor);
  return normalizeWidths(next);
}

/** colWidths 同步：移除指定列宽并重归一化 */
export function removeColWidths(colWidths: readonly number[], colIndex: number): number[] {
  if (!colWidths.length) return [...colWidths];
  const pos = Math.min(Math.max(colIndex, 0), colWidths.length - 1);
  const next = colWidths.slice();
  next.splice(pos, 1);
  return next.length ? normalizeWidths(next) : next;
}

/** 克隆后按格应用 span 增量（同一格只应用一次） */
function applyCellSpans(
  data: readonly (readonly PptTableCell[])[],
  cells: Set<PptTableCell>,
  key: 'colspan' | 'rowspan',
  delta: 1 | -1,
): PptTableCell[][] {
  if (!cells.size) return data.map((row) => row.slice());
  return data.map((row) =>
    row.map((cell) => {
      if (!cells.has(cell)) return cell;
      const current = key === 'colspan' ? colSpanOf(cell) : rowSpanOf(cell);
      return { ...cell, [key]: Math.max(1, current + delta) };
    }),
  );
}

/** 列宽归一化到总和 1 */
function normalizeWidths(widths: number[]): number[] {
  const sum = widths.reduce((s, w) => s + (Number.isFinite(w) ? w : 0), 0);
  if (sum <= 0) return widths.map(() => 1 / widths.length);
  return widths.map((w) => (Number.isFinite(w) ? w / sum : 0));
}

