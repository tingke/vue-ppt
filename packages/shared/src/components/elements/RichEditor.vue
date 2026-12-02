<template>
  <!-- ProseMirror 常驻编辑器：无 v-if 切换，editable 控制可编辑
       （vue2 / vue3 双端共享，P1-3：普通 defineComponent + setup()，由各端 vue 插件按端编译） -->
  <div ref="containerRef" class="vpk-rich-editor"></div>
</template>

<script lang="ts">
import { defineComponent, inject, onBeforeUnmount, onMounted, ref, watch } from '@vpk/vue-api';
import type { PropType } from '@vpk/vue-api';
import { TEXT_MARK_IDS, TextEditor } from '@tthappy/ppt-core';
import type { RichTextAction, RichTextState } from '@tthappy/ppt-core';
import { TEXT_MARKS_KEY } from '../../emitter';

/** 父组件经模板 ref 调用的公开实例方法（execCommand / insertBizTag） */
export interface RichEditorApi {
  execCommand(action: RichTextAction): void;
  insertBizTag(tag: { key: string; label: string }): void;
}

// ProseMirror 薄封装：初始化/销毁由本组件管理，命令经 execCommand 暴露给父组件
export default defineComponent({
  name: 'PptRichEditor',
  props: {
    /** 受限白名单内联 HTML（PptTextElement.text），纯文本天然兼容 */
    value: { type: String, required: true },
    editable: { type: Boolean, default: false },
    /** 画布缩放比（高度换算用） */
    scale: { type: Number, default: 1 },
  },
  emits: ['input', 'focus', 'blur', 'escape', 'selection'],
  setup(props, { emit }) {
    const containerRef = ref<HTMLElement | null>(null);
    let editor: TextEditor | null = null;

    // 文本标记白名单（编辑器 provide）：禁用的标记不注册快捷键、命令忽略
    const textMarks = inject<string[]>(TEXT_MARKS_KEY, [...TEXT_MARK_IDS]);

    onMounted(() => {
      editor = TextEditor.create({
        dom: containerRef.value as Element,
        content: props.value,
        editable: props.editable,
        scale: props.scale,
        marks: textMarks,
        onInput: (text, height) => emit('input', { text, height }),
        onFocus: () => emit('focus'),
        onBlur: (payload) => emit('blur', payload),
        onEscape: (payload) => emit('escape', payload),
        onSelectionChange: (state: RichTextState) => emit('selection', state),
      });
      // 挂载即回写实测内容高度：新增文本的工厂默认高度（如 60）通常不等于
      // 编辑器内容实际高度，不同步会导致 vpk-text-view 与 vpk-rich-editor
      // 高度不一致、首次编辑（300ms 防抖回写）时盒子跳变
      emit('input', { text: props.value, height: editor.measureHeight() });
    });

    onBeforeUnmount(() => {
      editor?.destroy();
      editor = null;
    });

    // 可编辑切换：不销毁重建，仅切换 editable
    watch(
      () => props.editable,
      (v) => {
        if (!editor) return;
        editor.setEditable(v);
        if (v) {
          editor.focus();
          editor.selectAll();
        }
      }
    );

    // 外部内容回写：编辑器持焦时内部自动忽略（防跳光标）
    watch(
      () => props.value,
      (v) => editor?.setContent(v)
    );

    // 供父组件调用：执行富文本命令（工具栏 → 编辑器）
    function execCommand(action: RichTextAction) {
      editor?.execCommand(action);
    }

    // 供父组件调用：光标处插入业务字段 tag（业务文本组件 fx 选择后）
    function insertBizTag(tag: { key: string; label: string }) {
      editor?.insertBizTag(tag);
    }

    return { containerRef, execCommand, insertBizTag };
  },
});
</script>

<style>
.vpk-rich-editor {
  cursor: text;
}
/* 业务字段 tag（原子节点渲染，编辑区与静态渲染同样式）：芯片外观，contenteditable=false 保证不可编辑 */
.vpk-biz-tag {
  display: inline-block;
  padding: 0 6px;
  margin: 0 2px;
  background: #ecf5ff;
  border: 1px solid #b3d8ff;
  border-radius: 3px;
  color: var(--vpk-primary, #409eff);
  line-height: 1.4;
  white-space: nowrap;
}
/* ProseMirror 富文本默认样式：
   同时覆盖编辑区（.ProseMirror）与静态渲染（.ProseMirror-static）。
   不在此设置 font-size：字号由元素级容器（.vpk-text-view 内联样式）逐级继承，
   固定值会以类选择器优先级压过用户设置的元素字号 */
.ProseMirror,
.ProseMirror-static {
  outline: 0;
  border: 0;
  overflow-wrap: break-word;
  word-break: normal;
  white-space: normal;
}
.ProseMirror:not(.ProseMirror-static) {
  -webkit-user-select: text;
  user-select: text;
}
.ProseMirror ::selection,
.ProseMirror-static ::selection {
  background-color: #d1442440;
  color: inherit;
}
.ProseMirror p,
.ProseMirror-static p {
  margin: 0;
  /* 段间距：元素级 CSS 变量，缺省 5px */
  margin-top: var(--paragraphSpace, 5px);
}
.ProseMirror p:first-child,
.ProseMirror-static p:first-child {
  margin-top: 0;
}
.ProseMirror ul,
.ProseMirror ol,
.ProseMirror li,
.ProseMirror-static ul,
.ProseMirror-static ol,
.ProseMirror-static li {
  margin: 0;
  margin-top: var(--paragraphSpace, 5px);
}
.ProseMirror ul,
.ProseMirror-static ul {
  list-style-type: disc;
  padding-inline-start: 1.25em;
}
.ProseMirror ul li,
.ProseMirror-static ul li {
  list-style-type: inherit;
}
.ProseMirror ol,
.ProseMirror-static ol {
  list-style-type: decimal;
  padding-inline-start: 1.25em;
}
.ProseMirror ol li,
.ProseMirror-static ol li {
  list-style-type: inherit;
}
.ProseMirror code,
.ProseMirror-static code {
  background-color: #f1f1f1;
  padding: 2px 6px;
  margin: 0 1px;
  border-radius: 4px;
  font-family: SFMono-Regular, Consolas, 'Liberation Mono', Menlo, monospace;
}
.ProseMirror sup,
.ProseMirror-static sup {
  vertical-align: super;
  font-size: smaller;
}
.ProseMirror sub,
.ProseMirror-static sub {
  vertical-align: sub;
  font-size: smaller;
}
.ProseMirror blockquote,
.ProseMirror-static blockquote {
  overflow: hidden;
  padding: 0 1.2em;
  margin: 0.6em 0;
  font-style: italic;
  border-left: 4px solid #e0e0e0;
}
.ProseMirror [data-indent='1'],
.ProseMirror-static [data-indent='1'] {
  padding-left: 1em;
}
.ProseMirror [data-indent='2'],
.ProseMirror-static [data-indent='2'] {
  padding-left: 2em;
}
.ProseMirror [data-indent='3'],
.ProseMirror-static [data-indent='3'] {
  padding-left: 3em;
}
.ProseMirror [data-indent='4'],
.ProseMirror-static [data-indent='4'] {
  padding-left: 4em;
}
.ProseMirror [data-indent='5'],
.ProseMirror-static [data-indent='5'] {
  padding-left: 5em;
}
.ProseMirror [data-indent='6'],
.ProseMirror-static [data-indent='6'] {
  padding-left: 6em;
}
.ProseMirror [data-indent='7'],
.ProseMirror-static [data-indent='7'] {
  padding-left: 7em;
}
.ProseMirror [data-indent='8'],
.ProseMirror-static [data-indent='8'] {
  padding-left: 8em;
}
.ProseMirror-selectednode {
  outline: none !important;
}
</style>
