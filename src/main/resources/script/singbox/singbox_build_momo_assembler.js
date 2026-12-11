/**
 * Sub-Store · 生成 Momo 版 sing-box 组装脚本源码（只输出文本，不执行）
 *
 * 用途：
 * 在 Sub-Store 的「文件 → 脚本操作」里使用本脚本，输出 singbox_config_assembler.js
 * 的源码，并在其中把 SECTION_URLS.inbounds 替换为 inbounds_momo 的链接。
 *
 * 使用：
 * 1. 新建一个 Sub-Store 文件（例如 singbox_config_assembler_momo）；
 * 2. 添加脚本操作，模式选「脚本」，粘贴本脚本；
 * 3. 即时预览/保存，文件内容即为 Momo 版组装脚本源码。
 *
 * 注意：本脚本只做「下载 + 文本替换 + $content 输出」，不会执行组装脚本。
 */

// ───────────────────────── 需要配置的两个链接 ─────────────────────────

// 原始 singbox_config_assembler.js 的 Sub-Store 文件链接
const ASSEMBLER_URL =
  'http://substore.zhongmingchun.site/substore/api/file/singbox_config_assembler.js';

// inbounds_momo.json 的 Sub-Store 文件链接
const INBOUNDS_MOMO_URL =
  'http://substore.zhongmingchun.site/substore/api/file/singbox_template_inbounds_momo';

// ───────────────────────── 实现 ─────────────────────────

/**
 * 拉取文本内容，非 200、空内容、HTML 页面都会直接报错。
 */
async function fetchText(url, label) {
  const { body, statusCode } = await $substore.http.get({ url });

  if (typeof statusCode !== 'undefined' && statusCode !== 200) {
    throw new Error(`[Momo 源码生成] ${label} 下载失败：HTTP ${statusCode}`);
  }

  const text = typeof body === 'string' ? body : String(body || '');
  if (!text.trim()) {
    throw new Error(`[Momo 源码生成] ${label} 内容为空`);
  }
  if (/^\s*<!doctype html/i.test(text)) {
    throw new Error(`[Momo 源码生成] ${label} 返回 HTML，请检查是否为文件直链`);
  }

  return text;
}

/**
 * 只替换 SECTION_URLS 中的 inbounds 链接，其余源码逐字保留。
 * 必须精确匹配一个配置项。
 */
function patchInboundsUrl(source, url) {
  const pattern = /(\binbounds\s*:\s*)(['"])[^'"]*\2/g;
  const matches = source.match(pattern) || [];

  if (matches.length !== 1) {
    throw new Error(
      `[Momo 源码生成] inbounds 链接匹配数量异常：${matches.length}（预期 1）`,
    );
  }

  return source.replace(pattern, (_match, prefix) => `${prefix}'${url}'`);
}

// ───────────────────────── 主流程 ─────────────────────────

const originalSource = await fetchText(ASSEMBLER_URL, '原始组装脚本');
const momoSource = patchInboundsUrl(originalSource, INBOUNDS_MOMO_URL);

// 输出的是 JS 源码文本，而不是执行结果
$content = momoSource;
