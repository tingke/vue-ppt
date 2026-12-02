import { describe, it, expect } from 'vitest';
import { computeCoveredCells, insertTableColumn, insertTableRow, removeTableColumn, removeTableRow, insertColWidths, removeColWidths } from '../src';
import type { PptTableCell } from '../src';

const cell = (id: string, extra: Partial<PptTableCell> = {}): PptTableCell => ({ id, text: '', ...extra });

/** 断言辅助：提取 id 与 span 矩阵 */
function shape(data: PptTableCell[][]) {
  return {
    ids: data.map((row) => row.map((c) => c.id)),
    spans: data.map((row) => row.map((c) => `${c.colspan || 1}x${c.rowspan || 1}`)),
  };
}

describe('computeCoveredCells', () => {
  it('空数据返回空集合', () => {
    expect(computeCoveredCells([])).toEqual(new Set());
  });

  it('无合并单元格返回空集合', () => {
    const data = [
      [cell('a'), cell('b')],
      [cell('c'), cell('d')],
    ];
    expect(computeCoveredCells(data)).toEqual(new Set());
  });

  it('colspan=2 覆盖右侧一格', () => {
    const data = [[cell('a', { colspan: 2 }), cell('b')]];
    expect(computeCoveredCells(data)).toEqual(new Set(['0:1']));
  });

  it('rowspan=2 覆盖下方一格', () => {
    const data = [
      [cell('a', { rowspan: 2 }), cell('b')],
      [cell('c'), cell('d')],
    ];
    expect(computeCoveredCells(data)).toEqual(new Set(['1:0']));
  });

  it('colspan+rowspan 覆盖三格', () => {
    const data = [
      [cell('a', { colspan: 2, rowspan: 2 }), cell('b'), cell('e')],
      [cell('c'), cell('d'), cell('f')],
    ];
    expect(computeCoveredCells(data)).toEqual(new Set(['0:1', '1:0', '1:1']));
  });

  it('colspan/rowspan 为 0 或负数按未合并处理', () => {
    const data = [
      [cell('a', { colspan: 0 }), cell('b', { rowspan: -1 })],
    ];
    expect(computeCoveredCells(data)).toEqual(new Set());
  });

  it('非整数合并值向下取整', () => {
    const data = [[cell('a', { colspan: 2.9 }), cell('b'), cell('c')]];
    expect(computeCoveredCells(data)).toEqual(new Set(['0:1']));
  });

  it('越界坐标产生无害键（渲染层按坐标查找，越界坐标本无单元格）', () => {
    const data = [[cell('a', { colspan: 3 })]];
    expect(computeCoveredCells(data)).toEqual(new Set(['0:1', '0:2']));
  });
});

describe('insertTableColumn', () => {
  it('普通表格：到左侧 / 到右侧各插入一列空格，原格对象不变（纯函数）', () => {
    const data = [
      [cell('a'), cell('b')],
      [cell('c'), cell('d')],
    ];
    const left = insertTableColumn(data, 1, 'left');
    expect(shape(left).ids).toEqual([
      ['a', expect.any(String), 'b'],
      ['c', expect.any(String), 'd'],
    ]);
    const right = insertTableColumn(data, 1, 'right');
    expect(shape(right).ids).toEqual([
      ['a', 'b', expect.any(String)],
      ['c', 'd', expect.any(String)],
    ]);
    // 入参不被修改
    expect(shape(data).ids).toEqual([['a', 'b'], ['c', 'd']]);
  });

  it('插入边界落在跨列合并内：该格 colspan+1 且不加格', () => {
    const data = [[cell('a', { colspan: 2 }), cell('c')]];
    const next = insertTableColumn(data, 0, 'right');
    expect(shape(next).ids).toEqual([['a', 'c']]);
    expect(shape(next).spans).toEqual([['3x1', '1x1']]);
  });

  it('跨列又跨行的格只扩一次 colspan，覆盖行不再加格，未覆盖行照常插入', () => {
    // a 跨 2 列 2 行，第 1 行 0-1 列均为洞；第 2 行未被 a 覆盖
    const data = [
      [cell('a', { colspan: 2, rowspan: 2 }), cell('b')],
      [cell('c')],
      [cell('d'), cell('e'), cell('f')],
    ];
    const next = insertTableColumn(data, 0, 'right');
    expect(shape(next).ids).toEqual([
      ['a', 'b'],
      ['c'],
      ['d', expect.any(String), 'e', 'f'],
    ]);
    expect(shape(next).spans).toEqual([
      ['3x2', '1x1'],
      ['1x1'],
      ['1x1', '1x1', '1x1', '1x1'],
    ]);
  });

  it('末列右侧插入（追加）：整行被跨行格覆盖的洞行同样追加一格', () => {
    const data = [
      [cell('a', { colspan: 2, rowspan: 2 })],
      [],
    ];
    const next = insertTableColumn(data, 1, 'right');
    expect(shape(next).ids).toEqual([
      ['a', expect.any(String)],
      [expect.any(String)],
    ]);
  });
});

describe('insertTableRow', () => {
  it('普通表格：到上方 / 到下方各插入一行空格', () => {
    const data = [
      [cell('a'), cell('b')],
      [cell('c'), cell('d')],
    ];
    expect(shape(insertTableRow(data, 0, 'above')).ids).toEqual([expect.any(Array), ['a', 'b'], ['c', 'd']]);
    expect(shape(insertTableRow(data, 1, 'below')).ids).toEqual([['a', 'b'], ['c', 'd'], expect.any(Array)]);
  });

  it('插入边界落在跨行合并内：该格 rowspan+1 且新行该列不加格，其余列照常', () => {
    const data = [
      [cell('a', { rowspan: 2 }), cell('b')],
      [cell('c')],
    ];
    const next = insertTableRow(data, 0, 'below');
    // a 扩为 1x3；新行第 0 列为洞不加格，第 1 列加一格
    expect(shape(next).ids).toEqual([
      ['a', 'b'],
      [expect.any(String)],
      ['c'],
    ]);
    expect(shape(next).spans).toEqual([
      ['1x3', '1x1'],
      ['1x1'],
      ['1x1'],
    ]);
  });

  it('末行下方插入：直接追加整行，上方跨行格不受影响', () => {
    const data = [
      [cell('a', { rowspan: 2 }), cell('b')],
      [cell('c')],
    ];
    const next = insertTableRow(data, 1, 'below');
    expect(shape(next).ids).toEqual([
      ['a', 'b'],
      ['c'],
      [expect.any(String), expect.any(String)],
    ]);
    expect(shape(next).spans[0]).toEqual(['1x2', '1x1']);
  });
});

describe('removeTableColumn', () => {
  it('普通表格：各行移除对应逻辑格', () => {
    const data = [
      [cell('a'), cell('b'), cell('c')],
      [cell('d'), cell('e'), cell('f')],
    ];
    expect(shape(removeTableColumn(data, 1)).ids).toEqual([['a', 'c'], ['d', 'f']]);
  });

  it('删除列落在跨列合并内：该格 colspan-1 不移除', () => {
    const data = [
      [cell('a', { colspan: 2 }), cell('c')],
      [cell('d'), cell('e'), cell('f')],
    ];
    const next = removeTableColumn(data, 1);
    expect(shape(next).ids).toEqual([['a', 'c'], ['d', 'f']]);
    expect(shape(next).spans[0]).toEqual(['1x1', '1x1']);
  });

  it('删除列落在跨行合并的洞位：只收缩上方格 colspan', () => {
    const data = [
      [cell('a', { colspan: 2, rowspan: 2 }), cell('b')],
      [cell('c')],
    ];
    const next = removeTableColumn(data, 1);
    expect(shape(next).ids).toEqual([
      ['a', 'b'],
      ['c'],
    ]);
    expect(shape(next).spans).toEqual([
      ['1x2', '1x1'],
      ['1x1'],
    ]);
  });

  it('仅剩一列时原样返回（防御）', () => {
    const data = [[cell('a')], [cell('b')]];
    expect(shape(removeTableColumn(data, 0)).ids).toEqual([['a'], ['b']]);
  });
});

describe('removeTableRow', () => {
  it('普通表格：移除对应行', () => {
    const data = [
      [cell('a'), cell('b')],
      [cell('c'), cell('d')],
      [cell('e'), cell('f')],
    ];
    expect(shape(removeTableRow(data, 1)).ids).toEqual([['a', 'b'], ['e', 'f']]);
  });

  it('上方格跨越被删行：rowspan-1', () => {
    const data = [
      [cell('a', { rowspan: 2 }), cell('b')],
      [cell('c')],
    ];
    const next = removeTableRow(data, 1);
    expect(shape(next).ids).toEqual([['a', 'b']]);
    expect(shape(next).spans[0]).toEqual(['1x1', '1x1']);
  });

  it('被删行内跨行格：rowspan-1 后下移承接，按视觉起点归并；普通格直接删除', () => {
    const data = [
      [cell('a', { rowspan: 2 }), cell('b', { rowspan: 2 }), cell('x')],
      [cell('c')],
    ];
    const next = removeTableRow(data, 0);
    // a / b 各减为 rs1 并移入第 1 行（视觉起点 0 / 1），x 随行删除
    expect(shape(next).ids).toEqual([['a', 'b', 'c']]);
  });

  it('仅剩一行时原样返回（防御）', () => {
    const data = [[cell('a'), cell('b')]];
    expect(shape(removeTableRow(data, 0)).ids).toEqual([['a', 'b']]);
  });
});

describe('insertColWidths / removeColWidths', () => {
  it('插入：复制锚点列宽并重归一化，总和保持 1', () => {
    const next = insertColWidths([0.25, 0.5, 0.25], 1, 'left');
    expect(next.reduce((s, w) => s + w, 0)).toBeCloseTo(1);
    expect(next).toHaveLength(4);
    // 右侧插入：锚点为参照列
    const right = insertColWidths([0.5, 0.5], 0, 'right');
    expect(right.reduce((s, w) => s + w, 0)).toBeCloseTo(1);
    expect(right).toHaveLength(3);
  });

  it('移除：删列后重归一化', () => {
    const next = removeColWidths([0.2, 0.3, 0.5], 2);
    expect(next.reduce((s, w) => s + w, 0)).toBeCloseTo(1);
    expect(next).toHaveLength(2);
  });

  it('空数组原样返回（表格未配置 colWidths）', () => {
    expect(insertColWidths([], 0, 'right')).toEqual([]);
    expect(removeColWidths([], 0)).toEqual([]);
  });
});
