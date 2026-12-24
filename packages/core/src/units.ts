/**
 * 量纲换算（vue2 / vue3 双端共享）。
 *
 * 文档逻辑单位按 72dpi 建模标准 16:9 幻灯片：960×540 单位 = 13.33×7.5 英寸，即 1 单位 = 1 磅(pt)。
 * PPT（OOXML）文件内部几何为 EMU（1 英寸 = 914400 EMU、1 厘米 = 360000 EMU、1 磅 = 12700 EMU），
 * 字号 sz 属性为磅 × 100；WPS / PowerPoint 面板长度显示厘米、字号显示磅。
 * 工具栏位置 / 宽高输入按厘米显示换算（与 PPT 面板读数一致），字号保持磅数字不变；
 * 业务保存层（adapter）的 cm 折算必须复用同一系数，保证「输入厘米 = 存储厘米 = PPT 面板厘米」。
 */

/** 厘米 / 单位：1 单位 = 1pt = 2.54 / 72 cm ≈ 0.03528 */
export const CM_PER_UNIT = 2.54 / 72;

/** 单位 → 厘米：保留 2 位小数（与 PPT 面板精度一致），非有限数原样返回 */
export function unitToCm(v: number): number {
  if (!Number.isFinite(v)) return v;
  return Math.round(v * CM_PER_UNIT * 100) / 100;
}

/** 厘米 → 单位：保留 2 位小数（0.01 单位 = 0.28px 精度，厘米输入往返不漂移；
 *  取整会丢精度——如 1cm = 28.35px，取整为 28 后回显 0.99cm），非有限数原样返回 */
export function cmToUnit(v: number): number {
  if (!Number.isFinite(v)) return v;
  return Math.round((v / CM_PER_UNIT) * 100) / 100;
}
