import React, { useMemo } from 'react';
import DOMPurify from 'dompurify';

/**
 * Hiển thị nội dung HTML (mô tả sản phẩm do admin nhập) một cách AN TOÀN.
 *  - Lọc bằng DOMPurify: bỏ <script>, onclick=..., javascript:... → chống XSS.
 *  - Chỉ giữ các thẻ định dạng văn bản / ảnh / bảng / link.
 *  - Link mở tab mới (rel="noopener noreferrer"); ảnh lazy-load, co theo khung.
 *  - Nội dung là văn bản thường (không có thẻ) → giữ xuống dòng như cũ.
 */
const ALLOWED_TAGS = [
  'p', 'br', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'strong', 'b', 'em', 'i', 'u', 's', 'mark', 'small',
  'sub', 'sup', 'span', 'div', 'blockquote', 'ul', 'ol', 'li', 'a', 'img', 'figure', 'figcaption',
  'table', 'thead', 'tbody', 'tr', 'th', 'td', 'pre', 'code',
];
const ALLOWED_ATTR = ['href', 'target', 'rel', 'src', 'alt', 'title', 'width', 'height', 'colspan', 'rowspan'];

let hookDaGan = false;
function ganHook() {
  if (hookDaGan) return;
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName === 'A' && node.getAttribute('href')) {
      node.setAttribute('target', '_blank');
      node.setAttribute('rel', 'noopener noreferrer');
    }
    if (node.tagName === 'IMG') {
      node.setAttribute('loading', 'lazy');
      node.removeAttribute('width');
      node.removeAttribute('height');
    }
  });
  hookDaGan = true;
}

const coTheHtml = (s) => /<\/?[a-z][\s\S]*?>/i.test(s);

// Định dạng các thẻ con bằng Tailwind (dự án không dùng plugin typography)
const PROSE = [
  'text-sm text-slate-600 leading-relaxed break-words',
  '[&_p]:mb-3 [&_p:last-child]:mb-0',
  '[&_h1]:text-lg [&_h2]:text-base [&_h3]:text-[15px] [&_h4]:text-sm',
  '[&_h1]:font-bold [&_h2]:font-bold [&_h3]:font-bold [&_h4]:font-semibold',
  '[&_h1]:text-slate-800 [&_h2]:text-slate-800 [&_h3]:text-slate-800 [&_h4]:text-slate-800',
  '[&_h1]:mt-5 [&_h2]:mt-5 [&_h3]:mt-4 [&_h4]:mt-3 [&_h1]:mb-2 [&_h2]:mb-2 [&_h3]:mb-2 [&_h4]:mb-1.5',
  '[&_ul]:list-disc [&_ol]:list-decimal [&_ul]:pl-5 [&_ol]:pl-5 [&_ul]:mb-3 [&_ol]:mb-3 [&_li]:mb-1',
  '[&_strong]:font-semibold [&_strong]:text-slate-800 [&_b]:font-semibold',
  '[&_a]:text-indigo-600 [&_a]:underline hover:[&_a]:text-indigo-800',
  '[&_img]:my-3 [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-xl',
  '[&_blockquote]:border-l-4 [&_blockquote]:border-slate-200 [&_blockquote]:pl-3 [&_blockquote]:italic',
  '[&_table]:w-full [&_table]:my-3 [&_table]:text-xs [&_th]:bg-slate-50 [&_th]:font-semibold',
  '[&_th]:border [&_td]:border [&_th]:border-slate-200 [&_td]:border-slate-200 [&_th]:px-2 [&_td]:px-2 [&_th]:py-1.5 [&_td]:py-1.5',
].join(' ');

export default function HtmlContent({ html, className = '' }) {
  const noiDung = useMemo(() => {
    const s = (html ?? '').toString();
    if (!coTheHtml(s)) return null;
    ganHook();
    return DOMPurify.sanitize(s, { ALLOWED_TAGS, ALLOWED_ATTR, ALLOW_DATA_ATTR: false });
  }, [html]);

  if (!html) return null;
  if (noiDung === null) {
    return <p className={`text-sm text-slate-600 leading-relaxed whitespace-pre-line ${className}`}>{html}</p>;
  }
  // eslint-disable-next-line react/no-danger -- đã lọc bằng DOMPurify ở trên
  return <div className={`${PROSE} ${className}`} dangerouslySetInnerHTML={{ __html: noiDung }} />;
}
