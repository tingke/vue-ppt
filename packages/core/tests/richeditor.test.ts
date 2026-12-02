// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { parseContent, serializeDoc } from '../src/richeditor/schema';
import { sanitizeRichText, stripRichTextStyle, toggleRichTextMark } from '../src/index';
import { TextEditor } from '../src/richeditor/controller';

describe('schema parse/serialize', () => {
  it('纯文本自动包裹段落', () => {
    const doc = parseContent('hello');
    expect(doc.textContent).toBe('hello');
    expect(serializeDoc(doc)).toContain('<p>hello</p>');
  });

  it('空内容产出空文档', () => {
    const doc = parseContent('');
    expect(doc.textContent).toBe('');
    expect(serializeDoc(doc)).toBe('<p></p>');
  });

  it('业务字段 tag 序列化往返：key / label / 芯片 class 保留', () => {
    const doc = parseContent('<p>前<span data-biz-tag="特殊照/系统社区/拍照第1张">拍照第1张</span>后</p>');
    // 原子节点的 textContent 不含 label（isEmpty 因此需遍历节点找 tag）
    expect(doc.textContent).toBe('前后');
    const html = serializeDoc(doc);
    expect(html).toContain('data-biz-tag="特殊照/系统社区/拍照第1张"');
    expect(html).toContain('class="vpk-biz-tag"');
    expect(html).toContain('>拍照第1张</span>');
  });

  it('tag 为原子节点：嵌在段落内 inline 参与排版', () => {
    const doc = parseContent('<p><span data-biz-tag="a/b">标签</span></p>');
    const para = doc.firstChild!;
    expect(para.childCount).toBe(1);
    expect(para.firstChild!.type.name).toBe('biz_tag');
  });

  it('span style 加粗往返', () => {
    const doc = parseContent('<p><span style="font-weight: bold">ab</span></p>');
    expect(doc.textContent).toBe('ab');
    const html = serializeDoc(doc);
    expect(html).toContain('font-weight: bold');
  });

  it('存量 b/i/u/s 标签兼容（旧数据零迁移）', () => {
    const doc = parseContent('<p><b>b</b><i>i</i><u>u</u><s>s</s></p>');
    const html = serializeDoc(doc);
    expect(html).toContain('font-weight: bold');
    expect(html).toContain('font-style: italic');
    expect(html).toContain('text-decoration: underline');
    expect(html).toContain('text-decoration: line-through');
  });

  it('forecolor / fontname 往返', () => {
    const doc = parseContent('<p><span style="color: red; font-family: Arial">ab</span></p>');
    const html = serializeDoc(doc);
    expect(html).toContain('color: red');
    expect(html).toContain('font-family: Arial');
  });

  it('fontsize：px 往返；非法声明（无单位/em/%）被丢弃', () => {
    expect(serializeDoc(parseContent('<p><span style="font-size: 16px">a</span></p>'))).toContain('font-size: 16px');
    // 无单位长度在 CSS 中即非法，浏览器解析阶段就丢弃，parseDOM 读不到该声明
    expect(serializeDoc(parseContent('<p><span style="font-size: 18">a</span></p>'))).not.toContain('font-size');
    expect(serializeDoc(parseContent('<p><span style="font-size: 1.5em">a</span></p>'))).not.toContain('font-size');
    expect(serializeDoc(parseContent('<p><span style="font-size: 120%">a</span></p>'))).not.toContain('font-size');
  });

  it('fontsize：非 px 单位（em/rem/%）被丢弃，不产出虚假往返', () => {
    const html = serializeDoc(parseContent('<p><span style="font-size: 1.5em">a</span></p>'));
    expect(html).not.toContain('font-size');
    expect(serializeDoc(parseContent('<p><span style="font-size: 120%">a</span></p>'))).not.toContain('font-size');
  });

  it('Schema 即白名单：script 内容被丢弃；白名单外块元素解包保留文字（同 sanitize 语义）', () => {
    const doc = parseContent('<p>ok</p><script>alert(1)</script><ul><li>x</li></ul>');
    expect(doc.textContent).toBe('okx');
    const html = serializeDoc(doc);
    expect(html).not.toContain('alert');
    expect(html).not.toContain('<li');
    expect(html).toContain('x');
  });

  it('br 转 hard_break 往返', () => {
    const html = serializeDoc(parseContent('<p>a<br>b</p>'));
    expect(html).toContain('<br');
  });
});

describe('stripRichTextStyle', () => {
  it('纯文本与空串原样返回', () => {
    expect(stripRichTextStyle('plain', ['color'])).toBe('plain');
    expect(stripRichTextStyle('', ['color'])).toBe('');
  });

  it('仅移除指定声明，保留其余', () => {
    const out = stripRichTextStyle('<span style="color: red; font-weight: bold">ab</span>', ['color']);
    expect(out).toContain('font-weight: bold');
    expect(out).not.toContain('color');
  });

  it('声明全部移除后去掉 style 属性', () => {
    expect(stripRichTextStyle('<span style="color: red">ab</span>', ['color'])).toBe('<span>ab</span>');
  });

  it('属性名匹配不区分大小写', () => {
    const out = stripRichTextStyle('<span style="COLOR: red; font-weight: bold">ab</span>', ['color']);
    expect(out).not.toContain('red');
    expect(out).toContain('font-weight: bold');
  });
});

describe('toggleRichTextMark', () => {
  it('纯文本 / 空串：加标记包裹整段，空串原样返回', () => {
    expect(toggleRichTextMark('abc', 'i')).toBe('<i>abc</i>');
    expect(toggleRichTextMark('', 'u')).toBe('');
  });

  it('部分文本已有标记：仅为未覆盖的文本节点补齐，已带标记的不重复嵌套', () => {
    const out = toggleRichTextMark('<b>x</b><i>y</i>z', 'i');
    expect(out).toBe('<b><i>x</i></b><i>y</i><i>z</i>');
  });

  it('编辑器序列化的 span 样式视为已覆盖（font-style / text-decoration）', () => {
    expect(toggleRichTextMark('<span style="font-style: italic">a</span>', 'i')).toBe('<span>a</span>');
    expect(toggleRichTextMark('<span style="text-decoration: underline">a</span>', 'u')).toBe('<span>a</span>');
    // 切换下划线不影响已有斜体（u 包裹在文本节点外侧、span 内侧）
    expect(toggleRichTextMark('<span style="font-style: italic">a</span>', 'u')).toBe(
      '<span style="font-style: italic"><u>a</u></span>',
    );
  });

  it('全部已带标记：解除标签包裹并清掉同类 span 样式，其他样式保留', () => {
    const out = toggleRichTextMark('<span style="color: red; font-style: italic">a</span><em>b</em>', 'i');
    expect(out).toBe('<span style="color: red">a</span>b');
  });

  it('混合覆盖时再按一次补齐（而非移除）', () => {
    const out = toggleRichTextMark('<i>a</i>b', 'i');
    expect(out).toBe('<i>a</i><i>b</i>');
  });
});

describe('sanitizeRichText', () => {
  it('纯文本与空串原样返回', () => {
    expect(sanitizeRichText('plain')).toBe('plain');
    expect(sanitizeRichText('')).toBe('');
  });

  it('移除 script/style 元素与注释', () => {
    const out = sanitizeRichText('<p>a</p><script>alert(1)</script><style>.x{}</style><!--c-->');
    expect(out).not.toContain('alert');
    expect(out).not.toContain('.x');
    expect(out).not.toContain('<!--');
  });

  it('移除非白名单属性（如 onclick），白名单外标签解包保留文字', () => {
    const out = sanitizeRichText('<p onclick="x()">a<img src=x onerror=y>b</p>');
    expect(out).not.toContain('onclick');
    expect(out).not.toContain('onerror');
    expect(out).toContain('a');
    expect(out).toContain('b');
  });

  it('span style 仅保留允许的声明', () => {
    const out = sanitizeRichText('<span style="color: red; position: fixed; font-size: 16px">b</span>');
    expect(out).toContain('color: red');
    expect(out).toContain('font-size: 16px');
    expect(out).not.toContain('position');
  });

  it('业务字段 tag 保留 vpk-biz-tag class，其余 class 移除', () => {
    const out = sanitizeRichText('<span data-biz-tag="a/b" class="vpk-biz-tag dirty">方案名称</span><span class="keep-me">x</span>');
    expect(out).toContain('class="vpk-biz-tag"');
    expect(out).toContain('data-biz-tag="a/b"');
    expect(out).not.toContain('dirty');
    expect(out).not.toContain('keep-me');
  });
});

describe('TextEditor isEmpty（checkEmptyText 语义）', () => {
  it('空文档为空；仅含业务 tag 的文档非空（textContent 为空但内容存在）', () => {
    const dom = document.createElement('div');
    const editor = TextEditor.create({ dom, content: '', editable: false, scale: 1 });
    expect(editor.isEmpty()).toBe(true);
    editor.insertBizTag({ key: 'a/b', label: '标签' });
    expect(editor.isEmpty()).toBe(false);
    expect(editor.getContent()).toContain('data-biz-tag="a/b"');
    editor.destroy();
  });
});

describe('TextEditor marks 白名单（封禁入口，已有内容渲染不受影响）', () => {
  it('白名单外的命令被忽略，白名单内的命令正常生效', () => {
    const dom = document.createElement('div');
    const editor = TextEditor.create({ dom, content: '<p>ab</p>', editable: true, scale: 1, marks: ['bold'] });
    editor.execCommand({ command: 'italic' });
    editor.execCommand({ command: 'underline' });
    editor.execCommand({ command: 'strikeThrough' });
    expect(editor.getContent()).toBe('<p>ab</p>');
    editor.execCommand({ command: 'bold' });
    expect(editor.getContent()).toContain('font-weight: bold');
    editor.destroy();
  });

  it('未配置 marks 时全部命令可用（向后兼容）', () => {
    const dom = document.createElement('div');
    const editor = TextEditor.create({ dom, content: '<p>ab</p>', editable: true, scale: 1 });
    editor.execCommand({ command: 'italic' });
    expect(editor.getContent()).toContain('font-style: italic');
    editor.destroy();
  });
});
