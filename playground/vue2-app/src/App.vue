<template>
  <div class="app">
    <div class="topbar">
      <div>
        <h1>Vue PPT Kit</h1>
        <p>Vue 2.6 + Element UI Playground — 顶部工具栏 + 左侧缩略图（含 3 种页面类型 / 业务文本）</p>
      </div>
      <div class="demo-configs">
        <!-- 编辑器级配置演示：长度单位模式（px 缺省按文档单位；pt 为 PPT 口径，距离按厘米显示） -->
        <label class="demo-config">
          长度单位
          <select v-model="lengthUnit">
            <option value="px">px（默认）</option>
            <option value="pt">pt（PPT 口径）</option>
          </select>
        </label>
        <a class="demo-switch" :href="vue3DemoUrl">Vue 3 示例 →</a>
      </div>
    </div>
    <PptStage class="stage" :document="doc" :biz-variables="bizVariables" :media-options="mediaOptions" :slide-types="slideTypes" :length-unit="lengthUnit" />
  </div>
</template>
<script>
// 页面类型候选项（业务提供）：新建幻灯片下拉 / 缩略图角标与右键切换共用；
// default 项为缺省类型（缺省类型页面不写 slideType 字段）
const slideTypes = [
  { label: '自定义页', value: 'custom', default: true },
  { label: '特殊点位页（循环）', value: 'pointSpecial' },
  { label: '点位页（循环）', value: 'point' },
];
// 业务变量树（参考需求图 2）：业务文本组件 fx 级联选择数据源
const DATE_FORMATS = ['yyyy-mm-dd', 'yyyy-m-d', 'yyyy/m/d', 'yyyy/mm/dd', 'yyyy年m月d日', 'yy-mm-dd', 'm/d', 'mm.dd', 'm.d', 'mmdd']
  .map((label) => ({ label }));

// 媒体组件下拉选项树（参考需求图 2）：特殊照分 6 类各 8 张；点位照直挂拍照与点位照序号
const SHOOT_SHOTS = ['拍照第1张', '拍照第2张', '拍照第3张', '拍照第4张', '拍照第5张', '拍照第6张', '拍照第7张', '拍照第8张']
  .map((label) => ({ label }));
const POINT_SHOTS = ['拍照第1张', '拍照第2张', '拍照第3张', '拍照第4张', '拍照第5张', '点位照第1张']
  .map((label) => ({ label }));
const mediaOptions = [
  {
    label: '特殊照',
    children: [
      { label: '系统社区', children: SHOOT_SHOTS },
      { label: '特殊社区', children: SHOOT_SHOTS },
      { label: '单元照', children: SHOOT_SHOTS },
      { label: '电梯照', children: SHOOT_SHOTS },
      { label: '门照', children: SHOOT_SHOTS },
      { label: '点位照', children: SHOOT_SHOTS },
    ],
  },
  { label: '点位照', children: POINT_SHOTS },
];

export default {
  name: 'App',
  data() {
    return {
      // 长度单位模式（编辑器 length-unit 配置演示）：px 缺省按文档单位；pt 为 PPT 口径（字号磅、距离厘米）
      lengthUnit: 'px',
      // 双示例互跳：Pages 上 Vue 2 在 vue2/ 子路径、Vue 3 在根路径；本地开发指向 Vue 3 的 dev server
      vue3DemoUrl:
        process.env.NODE_ENV === 'development'
          ? 'http://localhost:5173/'
          : process.env.BASE_URL.replace(/vue2\/$/, ''),
      mediaOptions,
      slideTypes,
      bizVariables: [
        {
          label: '发布详情',
          children: [
            { label: '方案名称' },
            { label: '媒体类型' },
            { label: '发布开始时间', children: DATE_FORMATS },
            { label: '发布预计开始时间', children: DATE_FORMATS },
            { label: '发布结束时间', children: DATE_FORMATS },
            { label: '发布年', children: DATE_FORMATS.slice(0, 5) },
            { label: '发布月', children: DATE_FORMATS.slice(6) },
            { label: '发布天', children: DATE_FORMATS.slice(6) },
            { label: '发布总天数' },
            { label: '发布小区数' },
            { label: '发布小区签约数' },
            { label: '发布小区实际签约数' },
            { label: '发布省' },
            { label: '发布城市' },
            { label: '发布区' },
            { label: '发布区域' },
            { label: '社区地址' },
            { label: '社区名称' },
            { label: '社区属性' },
            { label: '社区人口' },
            { label: '户数' },
            { label: '受众描述' },
            { label: '最高楼层' },
            { label: '最低楼层' },
          ],
        },
        {
          label: '社区层级',
          children: [{ label: '社区序号' }, { label: '点位序号' }],
        },
        { label: '媒体尺寸' },
        { label: '序号' },
        { label: '页码' },
      ],
      doc: {
        width: 960,
        height: 540,
        warnings: [],
        slides: [
          // 1. 自定义页（slideType 缺省即为自定义页）
          {
            id: 's1',
            elements: [
              { id: 'e1', type: 'text', x: 60, y: 60, width: 600, height: 80, text: '标题：Vue PPT Kit', fontSize: 36, color: '#303133' },
              { id: 'e2', type: 'text', x: 60, y: 160, width: 600, height: 60, text: '第 1 页 · 自定义页', fontSize: 20, color: '#606266' },
              { id: 'e3', type: 'shape', shape: 'rect', x: 60, y: 260, width: 200, height: 120, fill: '#d9ecff', stroke: '#409eff' },
              { id: 'e4', type: 'shape', shape: 'ellipse', x: 300, y: 260, width: 120, height: 120, fill: '#e1f3d8', stroke: '#67c23a' },
            ],
          },
          // 2. 特殊点位页（循环）
          {
            id: 's2',
            slideType: 'pointSpecial',
            elements: [
              { id: 'f1', type: 'text', x: 60, y: 60, width: 700, height: 60, text: '第 2 页 · 特殊点位页（循环）', fontSize: 32, color: '#303133' },
              { id: 'f2', type: 'text', x: 60, y: 160, width: 600, height: 60, text: '该页类型支持右键快捷切换', fontSize: 18, color: '#909399' },
              { id: 'f3', type: 'shape', shape: 'rect', x: 60, y: 260, width: 160, height: 120, fill: '#fde2e2', stroke: '#f56c6c' },
              { id: 'f4', type: 'shape', shape: 'rect', x: 260, y: 260, width: 160, height: 120, fill: '#fde2e2', stroke: '#f56c6c' },
              { id: 'f5', type: 'shape', shape: 'rect', x: 460, y: 260, width: 160, height: 120, fill: '#fde2e2', stroke: '#f56c6c' },
            ],
          },
          // 3. 点位页（循环）
          {
            id: 's3',
            slideType: 'point',
            elements: [
              { id: 'g1', type: 'text', x: 60, y: 60, width: 700, height: 60, text: '第 3 页 · 点位页（循环）', fontSize: 32, color: '#303133' },
              { id: 'g2', type: 'text', x: 60, y: 160, width: 600, height: 60, text: '工具栏「插入 → 新建幻灯片」可选类型', fontSize: 18, color: '#909399' },
              // 媒体组件：点击图片级联选照片（关联业务文本为独立元素，随媒体插入）
              {
                id: 'g6',
                type: 'media',
                x: 660,
                y: 60,
                width: 200,
                height: 267,
                optionPath: '特殊照/系统社区/拍照第1张',
                textId: 'g7',
              },
              // 媒体关联的业务文本（独立元素，可随意拖动 / 独立删除 / 经媒体右键隐藏）
              {
                id: 'g7',
                type: 'bizText',
                x: 660,
                y: 339,
                width: 200,
                height: 44,
                fontSize: 13,
                text: '拍摄时间：<span data-biz-tag="发布详情/发布开始时间/yyyy-mm-dd">发布开始时间</span>',
              },
            ],
          },
          // 4. 自定义页
          {
            id: 's4',
            elements: [
              { id: 'h1', type: 'text', x: 60, y: 60, width: 700, height: 60, text: '第 4 页 · 自定义页', fontSize: 32, color: '#303133' },
              { id: 'h2', type: 'text', x: 60, y: 160, width: 600, height: 60, text: '类型显示在缩略图下方', fontSize: 18, color: '#909399' },
              // 业务文本：普通文字与业务字段 tag 混排（编辑态点 fx 插入变量）
              {
                id: 'h3',
                type: 'bizText',
                x: 60,
                y: 250,
                width: 640,
                height: 40,
                fontSize: 16,
                color: '#303133',
                text: '「<span data-biz-tag="发布详情/方案名称">方案名称</span>」发布时间：<span data-biz-tag="发布详情/发布开始时间/yyyy-mm-dd">发布开始时间</span> · 第<span data-biz-tag="序号">序号</span>页',
              },
              // 表格：单元格编辑态右键菜单（插入列左/右、插入行上/下、删除列、删除行）
              {
                id: 'h4',
                type: 'table',
                x: 60,
                y: 330,
                width: 840,
                height: 150,
                data: [
                  [
                    { id: 't11', text: '列头一' },
                    { id: 't12', text: '列头二' },
                    { id: 't13', text: '列头三' },
                  ],
                  [
                    { id: 't21', text: '' },
                    { id: 't22', text: '' },
                    { id: 't23', text: '' },
                  ],
                ],
                headerFill: '#ecf5ff',
              },
            ],
          },
        ],
      },
    };
  },
};
</script>
<style>
body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #303133; }
.app { max-width: 1100px; margin: 40px auto; padding: 0 24px; }
.topbar { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
.demo-switch { flex-shrink: 0; margin-top: 8px; color: #409eff; text-decoration: none; }
.demo-switch:hover { text-decoration: underline; }
.demo-configs { display: flex; align-items: center; gap: 16px; flex-shrink: 0; }
.demo-config { display: flex; align-items: center; gap: 6px; margin-top: 8px; font-size: 13px; color: #606266; }
.demo-config select { height: 26px; border: 1px solid #dcdcdc; border-radius: 4px; color: #606266; }
.stage { margin-top: 24px; }
</style>
