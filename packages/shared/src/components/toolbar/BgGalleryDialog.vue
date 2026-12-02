<template>
  <!-- 背景图片图库弹窗（参考 WPS/PowerPoint 背景填充库）：上传多张进列表、可多选
       （vue2 / vue3 双端共享，P1-3：普通 defineComponent + setup()） -->
  <!-- 上传中：上传 / 取消 / 确定按钮禁用，遮罩与 × 不可关闭，按钮内显示进度 -->
  <div v-if="visible" class="vpk-dialog-overlay" @mousedown.self="handleClose">
    <div class="vpk-bg-dialog">
      <div class="vpk-bg-dialog-header">
        <button type="button" class="vpk-btn" :disabled="uploading" @click="triggerUpload">
          <i v-if="uploading" class="vpk-bg-spinner" />{{ uploading ? `上传中 ${uploadDone}/${uploadTotal}` : '＋ 上传' }}
        </button>
        <span class="vpk-dialog-close" title="关闭" @click="handleClose">×</span>
      </div>
      <div class="vpk-bg-gallery">
        <div v-if="!bgImages.length" class="vpk-bg-empty">{{ uploading ? '图片上传中…' : '请上传图片' }}</div>
        <div
          v-for="(img, i) in bgImages"
          :key="i"
          class="vpk-bg-thumb"
          :class="{ selected: selectedBgs.indexOf(img) > -1 }"
          @click="toggleBgSelect(img)"
        >
          <img :src="img" alt="" />
          <span v-if="selectedBgs.indexOf(img) > -1" class="vpk-bg-check">✓</span>
        </div>
      </div>
      <div class="vpk-bg-dialog-footer">
        <span class="vpk-bg-selected-tip">已选 {{ selectedBgs.length }} 张</span>
        <button type="button" class="vpk-btn" :disabled="uploading" @click="handleClose">取消</button>
        <button type="button" class="vpk-btn primary" :disabled="!selectedBgs.length || uploading" @click="confirmSelection">确定</button>
      </div>
      <input ref="uploadInputRef" type="file" accept="image/*" multiple class="vpk-file-input" @change="onUpload" />
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent, ref, watch } from '@vpk/vue-api';
import type { PropType } from '@vpk/vue-api';
import { createImageElement, loadImage, readFileAsDataURL } from '@tthappy/ppt-core';
import type { PptDocumentModel, PptImageElement } from '@tthappy/ppt-core';

// 组件常驻（仅 overlay 随 visible 显隐），上传的图库列表在多次开关间保留；每次打开清空已选
export default defineComponent({
  name: 'PptBgGalleryDialog',
  props: {
    visible: { type: Boolean, default: false },
    doc: { type: Object as PropType<PptDocumentModel>, required: true },
    /** 图片上传钩子（业务注入）：File → 业务上传接口返回的外链 URL（背景图保存进
     *  content.imageUrl，避免 base64 进库）；不传回退 base64 dataURL（本地演示） */
    uploadImage: { type: Function as unknown as PropType<(file: File) => Promise<string>>, default: undefined },
  },
  emits: ['confirm', 'close'],
  setup(props, { emit }) {
    const bgImages = ref<string[]>([]);
    const selectedBgs = ref<string[]>([]);
    const uploadInputRef = ref<HTMLInputElement | null>(null);
    // 上传中状态：正在逐张上传 / 读取（用于禁用按钮、显示进度、阻止关闭）
    const uploading = ref(false);
    const uploadTotal = ref(0);
    const uploadDone = ref(0);

    watch(
      () => props.visible,
      (v) => {
        if (v) selectedBgs.value = [];
      }
    );

    // 多选切换：点击选中，再次点击取消
    function toggleBgSelect(img: string) {
      const i = selectedBgs.value.indexOf(img);
      if (i >= 0) selectedBgs.value.splice(i, 1);
      else selectedBgs.value.push(img);
    }

    // 上传本地图片（可多张）：追加进图库列表。
    // 提供了 uploadImage 时先走业务上传拿外链 URL（失败跳过该文件，错误提示由业务处理），
    // 否则回退 base64 dataURL。上传期间维护 uploading / 进度，结束后复位
    async function onUpload(e: Event) {
      const input = e.target as HTMLInputElement;
      const files = Array.from(input.files || []);
      input.value = '';
      if (!files.length || uploading.value) return;
      uploading.value = true;
      uploadTotal.value = files.length;
      uploadDone.value = 0;
      try {
        for (const file of files) {
          try {
            bgImages.value.push(props.uploadImage ? await props.uploadImage(file) : await readFileAsDataURL(file));
          } catch {
            // 单个文件读取/上传失败：跳过，不影响其余文件
          }
          uploadDone.value += 1;
        }
      } finally {
        uploading.value = false;
      }
    }

    function triggerUpload() {
      if (uploading.value) return;
      const input = uploadInputRef.value;
      if (input) input.click();
    }

    // 上传中不允许关闭（避免用户误以为上传被取消；结束后再关）
    function handleClose() {
      if (uploading.value) return;
      emit('close');
    }

    // 确定：按选择顺序生成图片元素（等比缩放至整画布内并居中），
    // 交由父组件逐张插入并置于底层
    async function confirmSelection() {
      const srcs = selectedBgs.value.slice().reverse();
      const elements: PptImageElement[] = [];
      for (const src of srcs) {
        try {
          const img = await loadImage(src);
          elements.push(createImageElement(src, img, props.doc, 1));
        } catch {
          // 图片解码失败：跳过
        }
      }
      selectedBgs.value = [];
      if (elements.length) emit('confirm', elements);
      emit('close');
    }

    return {
      bgImages,
      selectedBgs,
      uploadInputRef,
      uploading,
      uploadTotal,
      uploadDone,
      toggleBgSelect,
      onUpload,
      triggerUpload,
      handleClose,
      confirmSelection,
    };
  },
});
</script>

<style scoped>
.vpk-dialog-overlay {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.35);
}
.vpk-bg-dialog {
  display: flex;
  flex-direction: column;
  width: 640px;
  max-width: calc(100vw - 48px);
  height: 420px;
  max-height: calc(100vh - 96px);
  background: #fff;
  border-radius: 6px;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.18);
  overflow: hidden;
}
.vpk-bg-dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  border-bottom: 1px solid var(--vpk-border, #ebeef5);
}
.vpk-dialog-close {
  padding: 2px 4px;
  font-size: 18px;
  line-height: 1;
  color: #909399;
  cursor: pointer;
}
.vpk-dialog-close:hover {
  color: var(--vpk-primary, #409eff);
}
/* 上传按钮内的加载圈 */
.vpk-bg-spinner {
  display: inline-block;
  width: 12px;
  height: 12px;
  margin-right: 5px;
  vertical-align: -2px;
  border: 2px solid #dcdcdc;
  border-top-color: var(--vpk-primary, #409eff);
  border-radius: 50%;
  animation: vpk-bg-spin 0.8s linear infinite;
}
@keyframes vpk-bg-spin {
  to {
    transform: rotate(360deg);
  }
}
/* 图库：上下滑动翻页，已选状态由数据驱动、滚动不丢失 */
.vpk-bg-gallery {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-content: flex-start;
  padding: 14px;
  overflow-y: auto;
  box-sizing: border-box;
}
.vpk-bg-empty {
  width: 100%;
  margin-top: 120px;
  font-size: 13px;
  color: #909399;
  text-align: center;
}
.vpk-bg-thumb {
  position: relative;
  width: 104px;
  height: 72px;
  border: 2px solid #dcdfe6;
  border-radius: 4px;
  background: #f5f7fa;
  cursor: pointer;
  overflow: hidden;
  box-sizing: border-box;
  flex-shrink: 0;
}
.vpk-bg-thumb img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.vpk-bg-thumb:hover {
  border-color: var(--vpk-primary, #409eff);
}
.vpk-bg-thumb.selected {
  border-color: var(--vpk-primary, #409eff);
}
.vpk-bg-check {
  position: absolute;
  top: 4px;
  right: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  font-size: 12px;
  color: #fff;
  background: var(--vpk-primary, #409eff);
  border-radius: 50%;
}
.vpk-bg-dialog-footer {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 14px;
  border-top: 1px solid var(--vpk-border, #ebeef5);
}
.vpk-bg-selected-tip {
  margin-right: auto;
  font-size: 12px;
  color: #909399;
}
.vpk-btn {
  height: 24px;
  padding: 0 10px;
  font-size: 12px;
  background: #fff;
  border: 1px solid #dcdcdc;
  border-radius: 4px;
  color: #606266;
  cursor: pointer;
}
.vpk-btn:hover {
  color: var(--vpk-primary, #409eff);
  border-color: var(--vpk-primary, #409eff);
}
.vpk-btn.primary {
  background: var(--vpk-primary, #409eff);
  border-color: var(--vpk-primary, #409eff);
  color: #fff;
}
.vpk-btn.primary:hover {
  background: #66b1ff;
  border-color: #66b1ff;
  color: #fff;
}
.vpk-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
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
</style>
