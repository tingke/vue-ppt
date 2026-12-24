/**
 * 编辑器事件单源（vue2 / vue3 双端共享，P1-2 单源）：
 * - 模块级兜底 emitter：仅当组件脱离编辑器树（inject 不到实例级 emitter）时使用；
 *   实例级 emitter 由 PptStage / PptEditor 经 provide(EDITOR_EMITTER) 注入，多实例互不串扰
 * - inject key 统一为字符串：vue2 的 provide/inject 不支持 InjectionKey 泛型，
 *   字符串即可跨端共享同一份源码（前缀 vpk 防碰撞）
 */
import { createEmitter } from '@tthappy/ppt-core';
import type { EditorEmitter } from '@tthappy/ppt-core';

export const sharedEmitter: EditorEmitter = createEmitter();

/** provide/inject key：编辑器实例级事件转发器（工具栏与画布元素组件解耦通信） */
export const EDITOR_EMITTER = 'vpk-editor-emitter';

/** 业务变量树 inject key：编辑器宿主 provide，业务文本组件注入（fx 级联选择数据源） */
export const BIZ_VARIABLES_KEY = 'vpkBizVariables';

/** 媒体组件下拉选项树 inject key：编辑器宿主 provide，媒体组件注入（级联选择数据源） */
export const MEDIA_OPTIONS_KEY = 'vpkMediaOptions';

/** 页面类型候选项 inject key：编辑器宿主 provide（业务经 slide-types 配置下发），
 *  工具栏新建幻灯片下拉 / 缩略图角标与右键切换类型共用 */
export const SLIDE_TYPES_KEY = 'vpkSlideTypes';

/** 插入条目白名单 inject key：编辑器宿主 provide（业务经 insert-items 配置下发，未配置时按
 *  bizVariables / mediaOptions 推导缺省），工具栏注入后按条目 id 门控显隐 */
export const INSERT_ITEMS_KEY = 'vpkInsertItems';

/** 文本标记白名单 inject key：编辑器宿主 provide（业务经 text-marks 配置下发），门控按钮显隐与快捷键 */
export const TEXT_MARKS_KEY = 'vpkTextMarks';

/** 缺省字体族 inject key：编辑器宿主 provide（业务经 default-font-family 配置下发，如 'SimSun, serif'），
 *  元素未显式设置 fontFamily 时的渲染与工具栏回显兜底；未配置时继承页面字体（CSS inherit） */
export const DEFAULT_FONT_FAMILY_KEY = 'vpkDefaultFontFamily';

/** 长度单位模式 inject key：编辑器宿主 provide（业务经 length-unit 配置下发），
 *  工具栏据此决定距离 / 宽高的显示与输入口径 */
export const LENGTH_UNIT_KEY = 'vpkLengthUnit';

/** 长度单位模式（字号恒为磅数字，与 PPT 字号下拉一致）：
 *  px（缺省）：距离 / 宽高按文档单位 px 显示输入，与历史版本一致；
 *  pt（PPT 口径）：距离 / 宽高按厘米显示输入（画布 72dpi，1 单位 = 1 磅 = 2.54/72 cm，与 PPT 面板一致） */
export type PptLengthUnit = 'px' | 'pt';
