import { describe, it, expect } from 'vitest';
import { CM_PER_UNIT, unitToCm, cmToUnit } from '../src/units';

describe('CM_PER_UNIT', () => {
  it('1 单位 = 1 磅，1 磅 = 2.54/72 厘米', () => {
    expect(CM_PER_UNIT).toBeCloseTo(2.54 / 72, 12);
  });

  it('文档宽度 960 单位 ≈ 标准 16:9 幻灯片宽 33.87 厘米', () => {
    expect(unitToCm(960)).toBeCloseTo(33.87, 2);
  });
});

describe('unitToCm', () => {
  it('保留 2 位小数（与 PPT 面板精度一致）', () => {
    expect(unitToCm(52)).toBe(1.83);
    expect(unitToCm(69)).toBe(2.43);
    expect(unitToCm(480)).toBe(16.93);
    expect(unitToCm(30)).toBe(1.06);
  });

  it('负值与 0', () => {
    expect(unitToCm(-100)).toBe(-3.53);
    expect(unitToCm(0)).toBe(0);
  });

  it('非有限数原样返回', () => {
    expect(unitToCm(NaN)).toBeNaN();
    expect(unitToCm(Infinity)).toBe(Infinity);
  });
});

describe('cmToUnit', () => {
  it('保留 2 位小数（0.01 单位精度，1cm = 28.35 单位不再取整丢失）', () => {
    expect(cmToUnit(1)).toBe(28.35);
    expect(cmToUnit(1.83)).toBe(51.87);
    expect(cmToUnit(16.93)).toBe(479.91);
    expect(cmToUnit(5)).toBe(141.73);
  });

  it('厘米输入经换算后回显不漂移', () => {
    for (let cm = 0.01; cm <= 34; cm = Math.round((cm + 0.01) * 100) / 100) {
      expect(unitToCm(cmToUnit(cm))).toBeCloseTo(cm, 10);
    }
  });

  it('整数单位的厘米回显换算回单位后偏差不超过 0.15（0.01cm 精度）', () => {
    for (let v = 0; v <= 960; v += 1) {
      expect(Math.abs(cmToUnit(unitToCm(v)) - v)).toBeLessThanOrEqual(0.15);
    }
  });

  it('非有限数原样返回', () => {
    expect(cmToUnit(NaN)).toBeNaN();
    expect(cmToUnit(-Infinity)).toBe(-Infinity);
  });
});
