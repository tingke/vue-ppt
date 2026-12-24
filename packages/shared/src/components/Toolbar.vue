<template>
  <!-- Ribbon 工具栏（分组布局），编辑操作直接调用 useSlides 状态
       （vue2 / vue3 双端共享，P1-3：普通 defineComponent + setup()） -->
  <div ref="rootRef" class="vpk-toolbar">
    <!-- Tab 行：开始 / 插入 -->
    <div class="vpk-toolbar-tabs">
      <button type="button" class="vpk-tab" :class="{ active: activeTab === 'home' }"
        @click="switchTab('home')">开始</button>
      <button type="button" class="vpk-tab" :class="{ active: activeTab === 'insert' }"
        @click="switchTab('insert')">插入</button>
    </div>

    <div class="vpk-toolbar-body" @scroll="closePopups">
      <!-- ==================== 开始：保存 / 编辑 / 字体 / 段落 / 位置 / 排列 ==================== -->
      <div v-if="activeTab === 'home'" class="vpk-tool-groups">
        <!-- 保存 -->
        <div class="vpk-tool-group">
          <div class="vpk-group-items">
            <button type="button" class="vpk-icon-btn" title="保存" @click="$emit('save')">
              <span class="vpk-icon" v-html="icons.save"></span>
            </button>
          </div>
        </div>

        <span class="vpk-group-divider" />

        <!-- 编辑：撤销 / 重做 / 复制 / 粘贴 / 标尺 / 参考线 -->
        <div class="vpk-tool-group">
          <div class="vpk-group-items">
            <button type="button" class="vpk-icon-btn" title="撤销" :disabled="!state || !state.canUndo.value" @click="onUndo">
              <span class="vpk-icon" v-html="icons.undo"></span>
            </button>
            <button type="button" class="vpk-icon-btn" title="重做" :disabled="!state || !state.canRedo.value" @click="onRedo">
              <span class="vpk-icon" v-html="icons.redo"></span>
            </button>
            <button type="button" class="vpk-icon-btn" title="复制" :disabled="!selectedEl" @click="copyToClipboard">
              <span class="vpk-icon" v-html="icons.copy"></span>
            </button>
            <button type="button" class="vpk-icon-btn" title="粘贴" :disabled="!hasClipboard" @click="pasteFromClipboard">
              <span class="vpk-icon" v-html="icons.paste"></span>
            </button>

            <!-- 编辑辅助：标尺 / 参考线显隐（状态在 useSlides，画布容器消费） -->
            <button type="button" class="vpk-icon-btn" title="标尺" :disabled="!state" :class="{ active: state && state.showRuler.value }" @click="toggleRuler">
              <span class="vpk-icon" v-html="icons.ruler"></span>
            </button>
            <button type="button" class="vpk-icon-btn" title="参考线" :disabled="!state" :class="{ active: state && state.showGuides.value }" @click="toggleGuides">
              <span class="vpk-icon" v-html="icons.guide"></span>
            </button>
          </div>
        </div>

        <span class="vpk-group-divider" />

        <!-- 字体：字体 / 填充色 / 字号 / 字体颜色 / 加粗（文本元素可用；表格：字体 / 字号 / 颜色 / 加粗；单元格编辑态全部富文本命令） -->
        <div class="vpk-tool-group">
          <div class="vpk-group-items" :class="{ disabled: !isTextSelected }">
            <select class="vpk-select font-select" title="字体" :disabled="!caps.fontName" :value="displayState.fontName"
              @change="onFontNameChange($event)">
              <option value="">字体</option>
              <option v-for="f in fontFamilies" :key="f.label" :value="f.value" :style="{ fontFamily: f.value }">{{
                f.label }}</option>
            </select>

            <div class="vpk-tool-anchor">
              <!-- 填充色：文本元素为文本框底色，表格为整表背景（表头有 headerFill 时以表头为准） -->
              <button type="button" class="vpk-color-btn" title="填充色" :disabled="!caps.fill"
                :class="{ active: colorAnchor === 'fill' }" @mousedown.prevent
                @click="toggleColorPicker('fill', $event)">
                <span class="vpk-color-icon">
                  <span class="vpk-icon" v-html="icons.fill"></span>
                  <i class="vpk-color-block" :style="{ background: fillColorValue }" />
                </span>
              </button>
              <ColorPopup
                v-if="colorAnchor === 'fill'"
                :popup-style="colorPopupStyle"
                :current-color="currentColor"
                show-none
                @select="applyColor"
              />
            </div>

            <!-- 字号：可输入组合框（预设列表与 PPT 字号下拉一致，输入任意磅值回车生效） -->
            <div class="vpk-size-combo">
              <input type="text" class="vpk-size-input" inputmode="numeric" title="字号" :disabled="!caps.size"
                :value="displayState.fontSize" placeholder="字号" @change="onFontSizeChange($event)">
              <button type="button" class="vpk-size-arrow" title="字号列表" :disabled="!caps.size" @mousedown.prevent
                @click="toggleSizeList($event)"><i /></button>
              <ul v-if="sizeListVisible" class="vpk-size-list" :style="sizePopupStyle">
                <li v-for="s in fontSizes" :key="s" :class="{ active: String(s) === displayState.fontSize }"
                  @mousedown.prevent @click="applyFontSize(String(s))">{{ s }}</li>
              </ul>
            </div>

            <div class="vpk-tool-anchor">
              <button type="button" class="vpk-color-btn" title="字体颜色" :disabled="!caps.color"
                :class="{ active: colorAnchor === 'fontColor' }" @mousedown.prevent
                @click="toggleColorPicker('fontColor', $event)">
                <span class="vpk-color-icon">
                  <span class="vpk-icon" v-html="icons.text"></span>
                  <i class="vpk-color-block" :style="{ background: displayState.foreColor || fontColorValue }" />
                </span>
              </button>
              <ColorPopup
                v-if="colorAnchor === 'fontColor'"
                :popup-style="colorPopupStyle"
                :current-color="currentColor"
                @select="applyColor"
              />
            </div>

            <!-- 编辑态：作用于选中文字（富文本）；非编辑态禁用（加粗可作用于整元素）；
                 按钮按 text-marks 白名单显隐 -->
            <button v-if="showMark('bold')" type="button" class="vpk-icon-btn bold-btn" title="加粗" :disabled="!caps.bold"
              :class="{ active: displayState.bold }" @mousedown.prevent @click="onBoldClick">B</button>
            <button v-if="showMark('italic')" type="button" class="vpk-icon-btn italic-btn" title="斜体" :disabled="!isEditingText"
              :class="{ active: displayState.italic }" @mousedown.prevent @click="execRichText('italic')">I</button>
            <button v-if="showMark('underline')" type="button" class="vpk-icon-btn underline-btn" title="下划线" :disabled="!isEditingText"
              :class="{ active: displayState.underline }" @mousedown.prevent @click="execRichText('underline')">U</button>
            <button v-if="showMark('strike')" type="button" class="vpk-icon-btn strike-btn" title="删除线" :disabled="!isEditingText"
              :class="{ active: displayState.strikeThrough }" @mousedown.prevent @click="execRichText('strikeThrough')">S</button>
          </div>
        </div>

        <span class="vpk-group-divider" />

        <!-- 段落：对齐 / 行距，图标数据取 core ALIGN_ICONS（对齐：文本元素 / 表格级 / 单元格编辑态为该格单独对齐；行距：仅文本元素） -->
        <div class="vpk-tool-group">
          <div class="vpk-group-items" :class="{ disabled: !caps.paragraph }">
            <button v-for="a in alignOptions" :key="a.value" type="button" class="vpk-icon-btn" :title="a.label"
              :disabled="!caps.align" :class="{ active: currentAlign === a.value }"
              @click="onAlignChange(a.value)">
              <span class="vpk-icon" v-html="alignIcons[a.value]"></span>
            </button>

            <select class="vpk-select lineheight-select" title="行距" :disabled="!caps.lineHeight" :value="lineHeightValue"
              @change="onLineHeightChange($event)">
              <option value="">行距</option>
              <option v-for="lh in lineHeights" :key="lh" :value="lh">{{ lh }}倍</option>
            </select>
          </div>
        </div>

        <span class="vpk-group-divider" />

        <!-- 位置：距左侧 / 距顶部 / 宽度 / 高度（单位随编辑器 length-unit 配置：缺省 px 即文档单位；
             pt 为 PPT 口径按厘米换算），单位文案置于输入框内，写入统一折回文档单位取整 -->
        <div class="vpk-tool-group">
          <div class="vpk-group-items" :class="{ disabled: !selectedEl }">
            <div class="vpk-pos-grid">
              <label><span class="vpk-pos-label">距左侧</span>
                <span class="vpk-pos-field"><input type="text" inputmode="decimal" :disabled="!selectedEl"
                    :value="selectedEl ? displayLength(selectedEl.x) : ''" @change="updatePosition('x', $event)"><i
                    class="vpk-pos-unit">{{ posUnitLabel }}</i></span>
              </label>
              <label><span class="vpk-pos-label">距顶部</span>
                <span class="vpk-pos-field"><input type="text" inputmode="decimal" :disabled="!selectedEl"
                    :value="selectedEl ? displayLength(selectedEl.y) : ''" @change="updatePosition('y', $event)"><i
                    class="vpk-pos-unit">{{ posUnitLabel }}</i></span>
              </label>
              <label><span class="vpk-pos-label">宽度</span>
                <span class="vpk-pos-field"><input type="text" inputmode="decimal" :disabled="!selectedEl"
                    :value="selectedEl ? displayLength(selectedEl.width) : ''"
                    @change="updatePosition('width', $event)"><i class="vpk-pos-unit">{{ posUnitLabel }}</i></span>
              </label>
              <label><span class="vpk-pos-label">高度</span>
                <span class="vpk-pos-field"><input type="text" inputmode="decimal" :disabled="!selectedEl"
                    :value="selectedEl ? displayLength(selectedEl.height) : ''"
                    @change="updatePosition('height', $event)"><i class="vpk-pos-unit">{{ posUnitLabel }}</i></span>
              </label>
            </div>
          </div>
        </div>

        <span class="vpk-group-divider" />

        <!-- 排列：上移一层 / 置于顶层 / 下移一层 / 置于底层，图标数据取 core ORDER_ICONS -->
        <div class="vpk-tool-group">
          <div class="vpk-group-items" :class="{ disabled: !selectedEl }">
            <button v-for="o in orderOptions" :key="o.command" type="button" class="vpk-icon-btn" :title="o.label"
              :disabled="!selectedEl" @click="orderBy(o.command)">
              <span class="vpk-icon" v-html="orderIcons[o.command]"></span>
            </button>
          </div>
        </div>
      </div>

      <!-- ==================== 插入：幻灯片 / 背景 / 组件（图标数据取 core TOOLBAR_ICONS） ==================== -->
      <div v-else class="vpk-tool-groups vpk-tool-groups--insert">
        <!-- 幻灯片：有类型配置时点击弹出类型下拉；未配置时点击直接新建缺省类型页。
             各分组 / 按钮按 insert-items 白名单门控（编辑器按业务配置 provide）；
             分组分隔线由 CSS 相邻选择器生成，分组隐藏时不会残留竖线 -->
        <div v-if="showInsert('slide')" class="vpk-tool-group">
          <div class="vpk-group-items">
            <div class="vpk-tool-anchor">
              <button type="button" class="vpk-tool-btn" title="新建幻灯片"
                :class="{ active: slideTypeMenuVisible }"
                @click="slideTypes.length ? toggleSlideTypeMenu($event) : onCreateSlide()">
                <span class="vpk-icon" v-html="icons.slide"></span>
                <span>新建幻灯片</span>
                <i v-if="slideTypes.length" class="vpk-caret-down" />
              </button>

              <div v-if="slideTypeMenuVisible" class="vpk-slide-type-menu" :style="slideTypePopupStyle">
                <div v-for="t in slideTypes" :key="t.value" class="vpk-slide-type-item" @click="onCreateSlide(t.value)">
                  {{ t.label }}
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 背景 -->
        <div v-if="showInsert('background')" class="vpk-tool-group">
          <div class="vpk-group-items">
            <button type="button" class="vpk-tool-btn" title="设置当前页背景图片" @click="openBgDialog">
              <span class="vpk-icon" v-html="icons.image"></span>
              <span>背景图片</span>
            </button>
          </div>
        </div>

        <!-- 业务组件：媒体 / 业务文本 -->
        <div v-if="showInsert('bizText') || showInsert('media') || showInsert('bizTable')" class="vpk-tool-group">
          <div class="vpk-group-items">
            <button v-if="showInsert('bizText')" type="button" class="vpk-tool-btn" title="插入富文本（支持业务字段混排）" @click="insertBizTextElement">
              <span class="vpk-icon" v-html="icons.text"></span>
              <span>文本</span>
            </button>

            <button v-if="showInsert('media')" type="button" class="vpk-tool-btn" title="插入照片" @click="insertMediaElement">
              <span class="vpk-icon" v-html="icons.image"></span>
              <span>照片</span>
            </button>

            <div v-if="showInsert('bizTable')" class="vpk-tool-anchor">
              <button type="button" class="vpk-tool-btn" title="插入表格（单元格支持业务字段混排）" :class="{ active: bizTablePickerVisible }" @click="toggleBizTablePicker($event)">
                <span class="vpk-icon" v-html="icons.table"></span>
                <span>表格</span>
              </button>

              <!-- 与表格共用行列选择器（biz 模式构造 bizTable 元素） -->
              <TablePicker
                v-if="bizTablePickerVisible"
                :popup-style="bizTablePopupStyle"
                :doc="doc"
                biz
                @insert="emitInsert"
                @close="closeBizTablePicker"
              />
            </div>
          </div>
        </div>

        <!-- 基础组件：文本 / 图片 / 表格（表格沿用 10x10 选择器 + 自定义行列） -->
        <div v-if="showInsert('text') || showInsert('image') || showInsert('table')" class="vpk-tool-group">
          <div class="vpk-group-items">
            <button v-if="showInsert('text')" type="button" class="vpk-tool-btn" title="插入文本" @click="insertTextElement">
              <span class="vpk-icon" v-html="icons.text"></span>
              <span>文本</span>
            </button>

            <button v-if="showInsert('image')" type="button" class="vpk-tool-btn" title="插入图片" @click="triggerImagePick">
              <span class="vpk-icon" v-html="icons.image"></span>
              <span>图片</span>
            </button>

            <div v-if="showInsert('table')" class="vpk-tool-anchor">
              <button type="button" class="vpk-tool-btn" title="插入表格" :class="{ active: tablePickerVisible }"
                @click="toggleTablePicker($event)">
                <span class="vpk-icon" v-html="icons.table"></span>
                <span>表格</span>
              </button>

              <!-- 10x10 网格悬停选择行列，支持自定义输入 -->
              <TablePicker
                v-if="tablePickerVisible"
                :popup-style="tablePopupStyle"
                :doc="doc"
                @insert="emitInsert"
                @close="closeTablePicker"
              />
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 背景图片图库弹窗：上传多张进列表，支持多选，确定后按选择顺序插入为底层图片层（可拖动/缩放） -->
    <BgGalleryDialog :visible="bgDialogVisible" :doc="doc" :upload-image="uploadImage" @confirm="onBgConfirm" @close="closeBgDialog" />

    <input ref="imageInputRef" type="file" accept="image/*" class="vpk-file-input" @change="onImageFileChange" />
  </div>
</template>

<script lang="ts">
import { computed, defineComponent, inject, onBeforeUnmount, onMounted, ref } from '@vpk/vue-api';
import type { PropType } from '@vpk/vue-api';
import {
  ALIGN_ICONS,
  ALIGN_OPTIONS,
  cmToUnit,
  EDITOR_EMITTER,
  FONT_FAMILIES,
  FONT_SIZES,
  INSERT_ITEM_IDS,
  LINE_HEIGHTS,
  MIN_SIZE,
  ORDER_ICONS,
  ORDER_OPTIONS,
  RICH_TEXT_COMMAND,
  RICH_TEXT_STATE,
  TEXT_MARK_IDS,
  TOOLBAR_ICONS,
  DEFAULT_TEXT_COLOR,
  unitToCm,
  createBizTextElement,
  createImageElement,
  createMediaElement,
  createTextElement,
  readFileAsImage,
  stripRichTextStyle,
} from '@tthappy/ppt-core';
import type { EditorEmitter, PptDocumentModel, PptElementModel, PptImageElement, PptInsertItemId, PptTableCell, PptSlideTypeOption, PptTableElement, PptTextAlign, PptTextElement, PptTextMarkId, RichTextState } from '@tthappy/ppt-core';
import { DEFAULT_FONT_FAMILY_KEY, INSERT_ITEMS_KEY, LENGTH_UNIT_KEY, sharedEmitter, SLIDE_TYPES_KEY, TEXT_MARKS_KEY } from '../emitter';
import type { PptLengthUnit } from '../emitter';
import { useToolbarPopups } from '../useToolbarPopups';
import { useSlides } from '../useSlides';
import ColorPopup from './toolbar/ColorPopup.vue';
import TablePicker from './toolbar/TablePicker.vue';
import BgGalleryDialog from './toolbar/BgGalleryDialog.vue';

type SlidesState = ReturnType<typeof useSlides>;

export default defineComponent({
  name: 'PptToolbar',
  components: { ColorPopup, TablePicker, BgGalleryDialog },
  props: {
    doc: { type: Object as PropType<PptDocumentModel>, required: true },
    /** useSlides 返回值，供开始 tab 的编辑 / 排列等操作直接调用 */
    state: { type: Object as PropType<SlidesState>, default: undefined },
    /** 图片上传钩子（透传给背景图库弹窗）：把 File 换成业务上传接口返回的外链 URL；
     *  不传回退 base64 dataURL */
    uploadImage: { type: Function as unknown as PropType<(file: File) => Promise<string>>, default: undefined },
  },
  emits: ['insert', 'save'],
  setup(props, { emit }) {
    // 编辑器实例级事件转发器（编辑器 provide 注入）：多编辑器实例互不串扰；
    // 兜底 sharedEmitter 供脱离编辑器树单独使用 Toolbar 的场景
    const emitter = inject<EditorEmitter>(EDITOR_EMITTER, sharedEmitter);

    // 注意：此 computed 不 return——setup 返回与 prop 同名的 state 会在 vue2.7 触发
    // 「setup binding property "state" is already declared as a prop」告警；
    // 模板中的 state 直接解析到 prop（同一对象引用，双端行为一致）
    const state = computed(() => props.state);
    const selectedEl = computed<PptElementModel | null>(() => (state.value && state.value.selectedElement.value) || null);
    // 当前选中的文本元素（普通文本 / 业务文本）：字体组启用条件
    const textEl = computed<PptTextElement | null>(() => {
      const el = selectedEl.value;
      // 业务文本与文本元素样式字段一致：字体/段落等样式操作复用文本逻辑
      return el && (el.type === 'text' || el.type === 'bizText') ? (el as unknown as PptTextElement) : null;
    });
    // 当前选中的表格（普通表格 / 富表格）：字号 / 字体颜色为表格级属性，选中即可编辑
    const tableEl = computed<PptTableElement | null>(() => {
      const el = selectedEl.value;
      return el && (el.type === 'table' || el.type === 'bizTable') ? (el as unknown as PptTableElement) : null;
    });
    // 字体组是否有可作用目标（文本元素或表格；各项以 caps 为准）
    const isTextSelected = computed(() => !!textEl.value || !!tableEl.value);
    const hasClipboard = computed(() => !!(state.value && state.value.clipboard.value));

    // 编辑态光标处富文本状态（RICH_TEXT_STATE 回显）
    const richtextState = ref<RichTextState | null>(null);

    // 单元格编辑中：选中表格且编辑器回显的状态归属该表格（ownerId = 表格 id，target = cell.id）
    const editingCellState = computed<RichTextState | null>(() => {
      const table = tableEl.value;
      const rt = richtextState.value;
      return table && rt && rt.ownerId === table.id && rt.target ? rt : null;
    });
    // 正在编辑的单元格对象（target = cell.id），单元格单独对齐的读写目标
    const editingCell = computed<PptTableCell | null>(() => {
      const table = tableEl.value;
      const cellId = editingCellState.value && editingCellState.value.target;
      if (!table || !cellId) return null;
      for (const row of table.data) {
        const cell = row.find((c) => c.id === cellId);
        if (cell) return cell;
      }
      return null;
    });
    // 文本元素是否处于编辑态：编辑态下的格式命令作用于选中文字（富文本），否则作用于整元素。
    // 表格仅以单元格编辑态为准（editingElementId 对表格无意义）
    const isEditingText = computed(() => {
      const el = selectedEl.value;
      if (!el || !state.value) return false;
      if (el.type === 'table' || el.type === 'bizTable') return !!editingCellState.value;
      return state.value.editingElementId.value === el.id;
    });

    // 字体组各项可用性：
    // - 文本元素：全部可用（非编辑态改元素属性，编辑态改选中文字）
    // - 表格非编辑态：字体 / 字号 / 颜色 / 加粗 / 对齐 / 填充（表格级属性，作用于整表；表头色 headerColor 独立）
    // - 单元格编辑态：字体 / 字号 / 颜色 / 加粗 / 斜体 / 下划线 / 删除线（富文本命令，作用于选中文字）
    // - 行距：仅文本元素（表格模型无对应字段）
    const caps = computed(() => {
      const text = !!textEl.value;
      const cell = !!editingCellState.value;
      const table = !!tableEl.value;
      return {
        fontName: text || cell || table,
        size: text || cell || table,
        color: text || cell || table,
        bold: text || cell || table,
        marks: isEditingText.value,
        // 段落组整体可用（任一项可用）；对齐文本 / 表格均可，行距仅文本
        paragraph: text || table,
        align: text || table,
        lineHeight: text,
        fill: text || table,
      };
    });

    // 下拉与色块的显示值：编辑态跟随光标处样式（mark 回显），非编辑态取元素属性
    // （文本元素全量字段；表格取字体 / 字号 / 颜色 / 加粗 / 对齐）
    const displayState = computed(() => {
      const rt = richtextState.value;
      const text = textEl.value;
      const table = tableEl.value;
      const isEditing = isEditingText.value;
      const fontSize = isEditing ? rt && rt.fontSize : (text && text.fontSize) || (table && table.fontSize);
      return {
        // 字体：未设置（含光标处无字体 mark）时回显缺省字体族，与画布渲染兜底一致；未配置缺省字体时不回显
        fontName: (isEditing ? rt && rt.fontName : (text && text.fontFamily) || (table && table.fontFamily)) || defaultFontFamily.value,
        fontSize: fontSize ? String(fontSize) : '',
        foreColor: (isEditing ? rt && rt.foreColor : (text && text.color) || (table && table.color)) ?? '',
        bold: isEditing ? !!(rt && rt.bold) : !!(text && text.bold) || !!(table && table.bold),
        // 斜体/下划线/删除线仅存在于富文本 mark（无元素级属性）：非编辑态恒为 false
        italic: isEditing ? !!(rt && rt.italic) : false,
        underline: isEditing ? !!(rt && rt.underline) : false,
        strikeThrough: isEditing ? !!(rt && rt.strikeThrough) : false,
      };
    });

    const lineHeightValue = computed<string | number>(() => (textEl.value && textEl.value.lineHeight) ?? '');
    // 字体颜色：文本元素颜色 → 表格颜色 → 默认
    const fontColorValue = computed(
      () => (textEl.value && textEl.value.color) || (tableEl.value && tableEl.value.color) || DEFAULT_TEXT_COLOR,
    );
    // 对齐：单元格编辑态 → 该单元格（单独 align，缺省继承表格）→ 文本元素 → 表格 → 默认
    const currentAlign = computed<PptTextAlign>(() => {
      if (editingCell.value) return (editingCell.value.align as PptTextAlign | undefined) ?? tableEl.value?.align ?? 'left';
      return (textEl.value && textEl.value.align) || (tableEl.value && tableEl.value.align) || 'left';
    });
    // 填充色色块：文本元素 → 表格 → 透明
    const fillColorValue = computed(
      () => (textEl.value && textEl.value.fill) || (tableEl.value && tableEl.value.fill) || 'transparent',
    );
    const currentColor = computed(() => {
      if (colorAnchor.value === 'fill') return fillColorValue.value === 'transparent' ? '#ffffff' : fillColorValue.value;
      if (colorAnchor.value === 'fontColor') return fontColorValue.value;
      return '#000000';
    });

    // ==================== 弹层状态机（table / bizTable / slideType / color，单源 composable） ====================

    const rootRef = ref<HTMLElement | null>(null);
    const popups = useToolbarPopups(() => rootRef.value);
    const {
      colorAnchor,
      colorPopupStyle,
      tablePickerVisible,
      tablePopupStyle,
      bizTablePickerVisible,
      bizTablePopupStyle,
      slideTypeMenuVisible,
      slideTypePopupStyle,
      sizeListVisible,
      sizePopupStyle,
      toggleColorPicker,
      toggleTablePicker,
      closeTablePicker,
      toggleBizTablePicker,
      closeBizTablePicker,
      toggleSlideTypeMenu,
      closeSlideTypeMenu,
      toggleSizeList,
      closeSizeList,
      closePopups,
      onOutsideClick,
    } = popups;

    // 背景图片图库弹窗显隐（上传与多选逻辑在 BgGalleryDialog 内）
    const bgDialogVisible = ref(false);
    // Tab 行：开始 / 插入
    const activeTab = ref<'home' | 'insert'>('home');

    // 供模板渲染的静态配置（候选项由 core 预设共享，双端一致）
    const fontFamilies = FONT_FAMILIES;
    const fontSizes = FONT_SIZES;
    const lineHeights = LINE_HEIGHTS;
    const alignOptions = ALIGN_OPTIONS;
    const orderOptions = ORDER_OPTIONS;
    // 页面类型候选项：业务经 slide-types 配置下发（编辑器 provide），未配置时新建按钮直接建缺省类型页
    const slideTypes = inject<PptSlideTypeOption[]>(SLIDE_TYPES_KEY, []);
    // 插入条目白名单：编辑器按 insert-items 配置（或 bizVariables / mediaOptions 推导缺省）provide；
    // 脱离编辑器树单独使用 Toolbar 时缺省全部显示
    const insertItems = inject<PptInsertItemId[]>(INSERT_ITEMS_KEY, [...INSERT_ITEM_IDS]);
    const showInsert = (id: PptInsertItemId) => insertItems.indexOf(id) > -1;
    // 文本标记白名单：编辑器按 text-marks 配置 provide，按标记 id 门控按钮显隐
    const textMarks = inject<PptTextMarkId[]>(TEXT_MARKS_KEY, [...TEXT_MARK_IDS]);
    const showMark = (id: PptTextMarkId) => textMarks.indexOf(id) > -1;
    // 缺省字体族（编辑器经 default-font-family 配置下发）：未配置为空串 → 字体下拉不回显
    const defaultFontFamily = inject(DEFAULT_FONT_FAMILY_KEY, ref(''));
    // 长度单位模式（编辑器经 length-unit 配置下发）：缺省 px 即文档单位；pt 为 PPT 口径（字号磅、距离厘米）
    const lengthUnit = inject(LENGTH_UNIT_KEY, ref<PptLengthUnit>('px'));
    const icons = TOOLBAR_ICONS;
    const alignIcons = ALIGN_ICONS;
    const orderIcons = ORDER_ICONS;

    // ==================== 编辑（复制 / 粘贴 / 新建 / 排列） ====================

    function copyToClipboard() {
      if (!state.value || !selectedEl.value) return;
      // 复制：暂存到内部剪贴板，不动画布
      state.value.setClipboard(selectedEl.value.id);
    }
    function pasteFromClipboard() {
      if (!state.value) return;
      // 粘贴：克隆剪贴板元素插入当前页
      state.value.pasteElement();
    }
    function onUndo() {
      if (!state.value) return;
      state.value.undo();
    }
    function onRedo() {
      if (!state.value) return;
      state.value.redo();
    }
    function switchTab(tab: 'home' | 'insert') {
      activeTab.value = tab;
    }
    // 新建幻灯片：按所选类型在当前页后新建（缺省类型页不写 slideType 字段）；
    // 未配置 slideTypes 时工具栏点击不传 type，直接新建缺省类型页
    function onCreateSlide(type?: string) {
      closeSlideTypeMenu();
      if (!state.value) return;
      state.value.createSlide(type);
    }
    function orderBy(command: 'up' | 'top' | 'down' | 'bottom') {
      if (!state.value || !selectedEl.value) return;
      state.value.orderElement(selectedEl.value.id, command);
    }

    // ==================== 字体 / 段落 ====================

    // 更新选中文本元素的属性
    function updateText(patch: Partial<PptTextElement>) {
      const el = textEl.value;
      if (!el || !state.value) return;
      state.value.updateElement(el.id, patch);
    }

    // 富文本命令：编辑态下作用于选中文字
    // 携带 target（元素 id），编辑器侧仅响应自身元素，防止命令误投递：
    // 文本元素为元素 id；单元格编辑态为 cell.id（编辑器伪元素 id，见 TableElement）
    // 模板上 @mousedown.prevent 保持编辑区焦点与选区
    function execRichText(command: string, value?: string) {
      const cellRt = editingCellState.value;
      if (cellRt) {
        emitter.emit(RICH_TEXT_COMMAND, { command, value, target: cellRt.target });
        return;
      }
      const el = textEl.value;
      if (!el) return;
      emitter.emit(RICH_TEXT_COMMAND, { command, value, target: el.id });
    }

    // 编辑态光标状态回显（编辑器 selection 事件 → 工具栏按钮/下拉）
    function onRichTextState(s: RichTextState) {
      richtextState.value = s;
    }

    // 字体：编辑态作用于选中文字（富文本 mark），非编辑态作用于整元素
    // 非编辑态先清除内联 font-family，避免已富文本设置的内联样式压过元素级属性；
    // 表格非编辑态为表格级字体（单元格内已有内联 font-family 的仍以内联为准，同字号 / 颜色）
    function onFontNameChange(e: Event) {
      const value = (e.target as HTMLSelectElement).value;
      if (isEditingText.value) {
        execRichText('fontName', value || undefined);
        return;
      }
      const table = tableEl.value;
      if (table) {
        if (state.value) state.value.updateElement(table.id, { fontFamily: value || undefined });
        return;
      }
      const el = textEl.value;
      if (!el) return;
      updateText({ text: stripRichTextStyle(el.text, ['font-family']), fontFamily: value || undefined });
    }

    // 字号：编辑态选区级字号 mark，非编辑态元素级字号（同样先清内联 font-size）；
    // 表格非编辑态为表格级字号（表头 / 单元格同字号）。
    // 组合框支持输入任意磅值（容错剥掉 px / pt 等单位后缀），预设列表项经 applyFontSize 同一入口生效
    function onFontSizeChange(e: Event) {
      const input = e.target as HTMLInputElement;
      const raw = String(input.value || '').trim();
      const num = raw === '' ? NaN : Number(raw.replace(/[^\d.]/g, ''));
      // 非正数 / 无法解析的输入忽略并回写最近合法值（状态未变时 :value 不会重渲染，需手动还原输入框）；
      // 清空输入视为清除字号
      if (raw !== '' && (!Number.isFinite(num) || num <= 0)) {
        input.value = displayState.value.fontSize;
        return;
      }
      applyFontSize(raw);
    }
    function applyFontSize(raw: string) {
      const num = raw === '' ? NaN : Number(raw.replace(/[^\d.]/g, ''));
      const size = raw !== '' && Number.isFinite(num) && num > 0 ? num : undefined;
      closeSizeList();
      if (isEditingText.value) {
        execRichText('fontSize', size === undefined ? undefined : String(size));
        return;
      }
      const table = tableEl.value;
      if (table) {
        if (state.value) state.value.updateElement(table.id, { fontSize: size });
        return;
      }
      const el = textEl.value;
      if (!el) return;
      updateText({ text: stripRichTextStyle(el.text, ['font-size']), fontSize: size });
    }

    // 行距（非编辑态元素级属性；编辑态不支持选区级行距）
    function onLineHeightChange(e: Event) {
      const value = (e.target as HTMLSelectElement).value;
      updateText({ lineHeight: Number(value) || undefined });
    }

    // 加粗：编辑态富文本命令；非编辑态清除内联字重后切换整元素加粗
    // （否则已富文本加粗的内联 span 会压过元素级 bold，表现为"点了没变化"）；
    // 表格非编辑态为表格级加粗（作用于整表，含表头）
    function onBoldClick() {
      if (isEditingText.value) {
        execRichText('bold');
        return;
      }
      const table = tableEl.value;
      if (table) {
        if (state.value) state.value.updateElement(table.id, { bold: !table.bold });
        return;
      }
      const el = textEl.value;
      if (!el) return;
      updateText({ text: stripRichTextStyle(el.text, ['font-weight']), bold: !el.bold });
    }

    // 对齐：单元格编辑态写入该单元格的单独 align（整表 data 换新引用，进入撤销历史）；
    // 表格非编辑态为表格级属性（作用于每个单元格）；文本元素为元素级属性
    function onAlignChange(align: PptTextAlign) {
      const table = tableEl.value;
      if (table && state.value) {
        const cell = editingCell.value;
        if (cell) {
          state.value.updateElement(table.id, {
            data: table.data.map((row) => row.map((c) => (c.id === cell.id ? { ...c, align } : c))),
          });
          return;
        }
        state.value.updateElement(table.id, { align });
        return;
      }
      updateText({ align });
    }

    function applyColor(color: string) {
      // 填充色始终作用于整体（文本框 / 整表背景，'' 为无填充）；字体颜色在编辑态作用于选中文字（富文本），
      // 表格非编辑态为表格级颜色（表头色 headerColor 独立，不受影响）
      if (colorAnchor.value === 'fill') {
        const fillTable = tableEl.value;
        if (fillTable) {
          if (state.value) state.value.updateElement(fillTable.id, { fill: color });
          return;
        }
        updateText({ fill: color });
      } else if (colorAnchor.value === 'fontColor') {
        if (isEditingText.value) {
          execRichText('foreColor', color);
          return;
        }
        const table = tableEl.value;
        if (table) {
          if (state.value) state.value.updateElement(table.id, { color });
          return;
        }
        const el = textEl.value;
        if (!el) return;
        // 非编辑态作用于整元素：先清除内联 color（否则内联 span 压过元素级颜色）
        updateText({ text: stripRichTextStyle(el.text, ['color']), color });
      }
    }

    // ==================== 位置 ====================

    // 长度显示与输入口径（lengthUnit）：pt 模式按厘米换算（与 PPT 面板一致），px 模式即文档单位；
    // 单位文案置于输入框内（posUnitLabel）
    const posUnitLabel = computed(() => (lengthUnit.value === 'pt' ? '厘米' : 'px'));
    const displayLength = (v: number) => (lengthUnit.value === 'pt' ? unitToCm(v) : v);

    // 位置输入 change 时折回文档单位写回（pt 模式输入为厘米，保留 0.01 单位精度往返不漂移；
    // px 模式取整；容错剥掉单位后缀，清洗后无数字视为非法）
    function updatePosition(key: 'x' | 'y' | 'width' | 'height', e: Event) {
      const el = selectedEl.value;
      const input = e.target as HTMLInputElement;
      if (!el || !state.value) return;
      // 清洗后无数字字符视为非法（NaN），避免 Number('') = 0 被当成 0 写入
      const cleaned = String(input.value).replace(/[^\d.-]/g, '');
      const num = cleaned === '' ? NaN : Number(cleaned);
      const v = lengthUnit.value === 'pt' ? cmToUnit(num) : Math.round(num);
      // 非法输入忽略并回写当前显示值（状态未变时 :value 不会重渲染，需手动还原输入框）
      if (!Number.isFinite(v)) {
        input.value = String(displayLength(el[key]));
        return;
      }
      // 宽高下限与画布 MIN_SIZE 一致；x/y 不设边界（与拖拽 / 缩放行为一致，PPT 允许元素部分出画布）
      const value = key === 'width' || key === 'height' ? Math.max(MIN_SIZE, v) : v;
      state.value.updateElement(el.id, { [key]: value } as Partial<PptElementModel>);
    }

    // ==================== 插入 ====================
    // 元素默认尺寸 / 样式 / 位置由 core 工厂统一维护，双端插入行为一致

    function emitInsert(element: PptElementModel) {
      emit('insert', element);
    }
    function insertTextElement() {
      emitInsert(createTextElement(props.doc));
    }
    function insertBizTextElement() {
      emitInsert(createBizTextElement(props.doc));
    }
    function insertMediaElement() {
      emitInsert(createMediaElement(props.doc));
    }

    const imageInputRef = ref<HTMLInputElement | null>(null);
    function triggerImagePick() {
      const input = imageInputRef.value;
      if (input) input.click();
    }
    async function onImageFileChange(e: Event) {
      const input = e.target as HTMLInputElement;
      const file = input.files && input.files[0];
      input.value = '';
      if (!file) return;
      try {
        const { src, img } = await readFileAsImage(file);
        emitInsert(createImageElement(src, img, props.doc));
      } catch {
        // 文件读取或图片解码失败：忽略，不插入
      }
    }

    // ==================== 背景 ====================

    // 背景图片图库弹窗：上传与多选逻辑在 BgGalleryDialog 内，
    // 确定后按选择顺序插入为底层图片层（可拖动/缩放）
    function openBgDialog() {
      bgDialogVisible.value = true;
    }
    function closeBgDialog() {
      bgDialogVisible.value = false;
    }
    function onBgConfirm(elements: PptImageElement[]) {
      for (const el of elements) {
        emitInsert(el);
        // 置于底层，作为背景图片层（普通图片元素，可拖动/缩放）
        if (state.value) state.value.orderElement(el.id, 'bottom');
      }
    }

    // 标尺 / 参考线显隐切换（编辑辅助 UI，状态在 useSlides）
    function toggleRuler() {
      if (state.value) state.value.showRuler.value = !state.value.showRuler.value;
    }
    function toggleGuides() {
      if (state.value) state.value.showGuides.value = !state.value.showGuides.value;
    }

    onMounted(() => {
      // 捕获阶段监听：画布元素的 mousedown 会 stopPropagation，冒泡监听将收不到事件
      document.addEventListener('mousedown', onOutsideClick, true);
      // 编辑态光标处富文本状态回显
      emitter.on<RichTextState>(RICH_TEXT_STATE, onRichTextState);
    });

    onBeforeUnmount(() => {
      document.removeEventListener('mousedown', onOutsideClick, true);
      emitter.off<RichTextState>(RICH_TEXT_STATE, onRichTextState);
    });

    return {
      rootRef,
      showInsert,
      showMark,
      selectedEl,
      textEl,
      tableEl,
      isTextSelected,
      isEditingText,
      caps,
      hasClipboard,
      displayState,
      lineHeightValue,
      fontColorValue,
      fillColorValue,
      currentAlign,
      currentColor,
      colorAnchor,
      colorPopupStyle,
      tablePickerVisible,
      tablePopupStyle,
      bizTablePickerVisible,
      bizTablePopupStyle,
      slideTypeMenuVisible,
      slideTypePopupStyle,
      bgDialogVisible,
      activeTab,
      fontFamilies,
      fontSizes,
      lineHeights,
      alignOptions,
      orderOptions,
      slideTypes,
      icons,
      alignIcons,
      orderIcons,
      imageInputRef,
      copyToClipboard,
      pasteFromClipboard,
      onUndo,
      onRedo,
      switchTab,
      onCreateSlide,
      orderBy,
      updateText,
      execRichText,
      onFontNameChange,
      onFontSizeChange,
      onLineHeightChange,
      onBoldClick,
      onAlignChange,
      applyColor,
      applyFontSize,
      posUnitLabel,
      displayLength,
      sizeListVisible,
      sizePopupStyle,
      toggleSizeList,
      updatePosition,
      emitInsert,
      insertTextElement,
      insertBizTextElement,
      insertMediaElement,
      triggerImagePick,
      onImageFileChange,
      openBgDialog,
      closeBgDialog,
      onBgConfirm,
      toggleRuler,
      toggleGuides,
      toggleColorPicker,
      toggleTablePicker,
      closeTablePicker,
      toggleBizTablePicker,
      closeBizTablePicker,
      toggleSlideTypeMenu,
      closeSlideTypeMenu,
      closePopups,
    };
  },
});
</script>

<style scoped>
.vpk-toolbar {
  position: relative;
  display: flex;
  flex-direction: column;
  background: #fff;
  border-bottom: 1px solid var(--vpk-border, #ebeef5);
  flex-shrink: 0;
  box-sizing: border-box;
  user-select: none;
}

/* Tab 行 */
.vpk-toolbar-tabs {
  display: flex;
  align-items: flex-end;
  gap: 2px;
  padding: 4px 10px 0;
  border-bottom: 1px solid var(--vpk-border, #ebeef5);
}

.vpk-tab {
  position: relative;
  height: 28px;
  padding: 0 16px;
  border: none;
  background: transparent;
  font-size: 13px;
  color: #606266;
  cursor: pointer;
}

.vpk-tab:hover {
  color: var(--vpk-primary, #409eff);
}

.vpk-tab.active {
  color: var(--vpk-primary, #409eff);
  font-weight: 600;
}

.vpk-tab.active::after {
  content: '';
  position: absolute;
  left: 8px;
  right: 8px;
  bottom: -1px;
  height: 2px;
  background: var(--vpk-primary, #409eff);
  border-radius: 1px;
}

/* 功能行：分组布局（参考 PowerPoint ribbon 的分区形式）；窄屏时功能区横向滚动 */
.vpk-toolbar-body {
  display: flex;
  overflow-x: auto;
}

.vpk-tool-groups {
  display: flex;
  align-items: stretch;
  padding: 4px 10px;
  gap: 2px;
  /* 固定功能行高度（开始 tab 的位置 2x2 输入网格为最高项）：开始/插入切换时工具栏总高一致，避免画布抖动 */
  min-height: 55px;
  box-sizing: border-box;
  flex-shrink: 0;
}

.vpk-tool-group {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
  padding: 0 6px;
}

/* 插入 Tab 分组分隔线：由相邻分组自动生成（分组可经 insert-items 白名单隐藏，手写分隔线会残留）。
   几何与 .vpk-group-divider 等价：1px 线、上下内缩 4px、左右各留 2px + 容器 gap */
.vpk-tool-groups--insert .vpk-tool-group + .vpk-tool-group {
  margin: 4px 0 4px 2px;
  padding-left: 10px;
  border-left: 1px solid var(--vpk-border, #ebeef5);
}

.vpk-group-items {
  display: flex;
  align-items: center;
  gap: 2px;
  flex: 1;
}

.vpk-group-items.disabled {
  opacity: 0.75;
}

.vpk-group-divider {
  width: 1px;
  margin: 4px 2px;
  background: var(--vpk-border, #ebeef5);
}

/* 视觉隐藏但保持可访问的文件选择框 */
.vpk-file-input {
  position: absolute;
  left: 0;
  bottom: 0;
  width: 1px;
  height: 1px;
  opacity: 0.01;
  border: none;
  padding: 0;
}

.vpk-tool-anchor {
  position: relative;
  display: flex;
}

/* 新建幻灯片类型下拉：fixed 定位（同色板/表格弹层，避免被滚动容器裁剪） */
.vpk-slide-type-menu {
  position: fixed;
  z-index: 2100;
  min-width: 170px;
  background: #fff;
  border: 1px solid #e4e7ed;
  border-radius: 4px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
  padding: 4px 0;
  font-size: 13px;
}

.vpk-slide-type-item {
  padding: 6px 12px;
  color: #303133;
  cursor: pointer;
  white-space: nowrap;
}

.vpk-slide-type-item:hover {
  background: #f5f7fa;
  color: var(--vpk-primary, #409eff);
}

/* 下拉箭头（纯 CSS 三角，跟随文字颜色） */
.vpk-caret-down {
  width: 0;
  height: 0;
  border-left: 4px solid transparent;
  border-right: 4px solid transparent;
  border-top: 5px solid currentColor;
}

/* 图标容器：SVG 字符串经 v-html 内联（不带 scoped 标记），:deep 穿透设置尺寸 */
.vpk-icon {
  display: flex;
  flex-shrink: 0;
  width: 20px;
  height: 20px;
}

.vpk-icon :deep(svg) {
  display: block;
  width: 100%;
  height: 100%;
}

.vpk-tool-btn {
  display: flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 10px;
  border: none;
  background: transparent;
  border-radius: 4px;
  font-size: 13px;
  color: #606266;
  cursor: pointer;
}

.vpk-tool-btn:hover,
.vpk-tool-btn.active {
  background: #f5f7fa;
  color: var(--vpk-primary, #409eff);
}

/* 图标按钮（加粗 / 对齐 / 排列 / 复制粘贴等）：图标统一 20px */
.vpk-icon-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: none;
  background: transparent;
  border-radius: 4px;
  color: #606266;
  cursor: pointer;
  font-size: 14px;
}

.vpk-icon-btn:hover {
  background: #f5f7fa;
  color: var(--vpk-primary, #409eff);
}

.vpk-icon-btn.active {
  background: rgba(64, 158, 255, 0.12);
  color: var(--vpk-primary, #409eff);
}

.vpk-icon-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
  background: transparent;
  color: #606266;
}

.bold-btn {
  font-weight: 800;
  font-size: 15px;
  font-family: Georgia, serif;
}

.italic-btn {
  font-style: italic;
  font-weight: 600;
  font-family: Georgia, serif;
}

.underline-btn {
  text-decoration: underline;
  font-weight: 600;
}

.strike-btn {
  text-decoration: line-through;
  font-weight: 600;
}

/* 下拉选择：高度与 26px 图标按钮同行对齐 */
.vpk-select {
  height: 26px;
  padding: 0 4px;
  border: 1px solid #dcdcdc;
  border-radius: 4px;
  background: #fff;
  font-size: 12px;
  color: #606266;
  cursor: pointer;
  box-sizing: border-box;
}

.vpk-select:focus {
  outline: none;
  border-color: var(--vpk-primary, #409eff);
}

.vpk-select:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.font-select {
  width: 88px;
}

/* 字号组合框：可输入 + 下拉箭头（预设列表与 PPT 字号下拉一致） */
.vpk-size-combo {
  position: relative;
  display: flex;
  align-items: center;
}

.vpk-size-input {
  width: 56px;
  height: 26px;
  padding: 0 18px 0 4px;
  border: 1px solid #dcdcdc;
  border-radius: 4px;
  font-size: 12px;
  color: #606266;
  box-sizing: border-box;
}

.vpk-size-input:focus {
  outline: none;
  border-color: var(--vpk-primary, #409eff);
}

.vpk-size-input:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.vpk-size-input::placeholder {
  color: #c0c4cc;
}

.vpk-size-arrow {
  position: absolute;
  right: 1px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 24px;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
}

.vpk-size-arrow:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.vpk-size-arrow i {
  width: 0;
  height: 0;
  border-left: 4px solid transparent;
  border-right: 4px solid transparent;
  border-top: 5px solid #909399;
}

/* 字号列表弹层：fixed 定位（与颜色 / 表格弹层同策略，避免被工具栏横向滚动容器裁剪） */
.vpk-size-list {
  position: fixed;
  z-index: 40;
  width: 72px;
  max-height: 220px;
  margin: 0;
  padding: 4px 0;
  list-style: none;
  overflow-y: auto;
  background: #fff;
  border: 1px solid var(--vpk-border, #ebeef5);
  border-radius: 4px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
  box-sizing: border-box;
  font-size: 12px;
}

.vpk-size-list li {
  padding: 4px 10px;
  color: #606266;
  cursor: pointer;
}

.vpk-size-list li:hover {
  background: #f5f7fa;
}

.vpk-size-list li.active {
  background: var(--vpk-primary, #409eff);
  color: #fff;
}

.lineheight-select {
  width: 62px;
}

/* 颜色按钮：图标 + 当前色块 */
.vpk-color-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border: none;
  background: transparent;
  border-radius: 4px;
  color: #606266;
  cursor: pointer;
}

.vpk-color-btn:hover,
.vpk-color-btn.active {
  background: #f5f7fa;
}

.vpk-color-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.vpk-color-icon {
  position: relative;
  display: flex;
  width: 20px;
  height: 20px;
}

.vpk-color-block {
  position: absolute;
  left: 4px;
  right: 4px;
  bottom: 0;
  height: 5px;
  border: 1px solid rgba(0, 0, 0, 0.15);
  box-sizing: border-box;
}

/* 位置：2x2 数字输入 */
.vpk-pos-grid {
  display: grid;
  grid-template-columns: auto auto;
  gap: 3px 8px;
  align-items: center;
}

.vpk-pos-grid label {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: #909399;
  white-space: nowrap;
}

/* 标签文字固定 3em 并两端对齐：2 字/3 字标签等宽，上下两行输入框纵向对齐 */
.vpk-pos-grid .vpk-pos-label {
  display: inline-block;
  width: 3em;
  text-align: justify;
  text-align-last: justify;
}

/* 位置输入：单位文案置于输入框内（px / 厘米，随编辑器 length-unit 配置） */
.vpk-pos-field {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.vpk-pos-grid input {
  width: 64px;
  height: 22px;
  padding: 0 32px 0 4px;
  border: 1px solid #dcdcdc;
  border-radius: 4px;
  font-size: 12px;
  color: #606266;
  box-sizing: border-box;
}

.vpk-pos-grid input:focus {
  outline: none;
  border-color: var(--vpk-primary, #409eff);
}

.vpk-pos-grid input:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.vpk-pos-unit {
  position: absolute;
  right: 5px;
  font-size: 10px;
  font-style: normal;
  line-height: 1;
  color: #909399;
  pointer-events: none;
}
</style>
