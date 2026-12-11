/**
 * Sub-Store · 生成动态模块版 sing-box 组装脚本源码（只输出文本，不执行）
 *
 * 用途：
 * 在 Sub-Store 的「文件 → 脚本操作」里使用本脚本，输出
 * singbox_config_assembler_dynamic.js 的源码。
 *
 * 支持按模块替换 SECTION_URLS 中的分享链接：
 * - 只指定 dns，就只替换 DNS 模块链接；
 * - 只指定 inbounds，就只替换入站模块链接；
 * - 同时指定多个模块，就同时替换多个模块；
 * - 没有指定的模块保持原始组装脚本中的链接。
 *
 * 使用：
 * 1. 新建一个 Sub-Store 文件（例如 singbox_config_assembler_dynamic）；
 * 2. 添加脚本操作，模式选「脚本」，粘贴本脚本；
 * 3. 在 SECTION_URL_OVERRIDES 中填写需要替换的模块链接；
 * 4. 即时预览/保存，文件内容即为动态组装脚本源码。
 *
 * 注意：本脚本只做「下载 + 文本替换 + $content 输出」，不会执行组装脚本。
 */

// ───────────────────────── 需要配置的链接 ─────────────────────────

// 原始 singbox_config_assembler.js 的 Sub-Store 文件链接
const ASSEMBLER_URL =
  'http://substore.zhongmingchun.site/substore/api/file/singbox_config_assembler.js';

// 按模块指定要替换的链接。只需填写需要修改的模块，其他模块会自动保留。
// 支持：log、dns、inbounds、route、http_clients、services、experimental、outbounds。
// 也可以通过 $arguments 动态传入，例如：
// { dns: "https://.../dns.json", inbounds: "https://.../inbounds.json" }
const SECTION_URL_OVERRIDES = {
  // dns: 'http://substore.zhongmingchun.site/substore/api/file/singbox_template_dns_custom',
  // route: 'http://substore.zhongmingchun.site/substore/api/file/singbox_template_route_custom',
  // outbounds: 'http://substore.zhongmingchun.site/substore/api/file/singbox_template_outbounds_custom',
};

// ───────────────────────── 实现 ─────────────────────────

const SUPPORTED_SECTIONS = new Set([
  'log',
  'dns',
  'inbounds',
  'route',
  'http_clients',
  'services',
  'experimental',
  'outbounds',
]);

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 拉取文本内容，非 200、空内容、HTML 页面都会直接报错。
 */
async function fetchText(url, label) {
  const { body, statusCode } = await $substore.http.get({ url });

  if (typeof statusCode !== 'undefined' && statusCode !== 200) {
    throw new Error(`[动态组装脚本生成] ${label} 下载失败：HTTP ${statusCode}`);
  }

  const text = typeof body === 'string' ? body : String(body || '');
  if (!text.trim()) {
    throw new Error(`[动态组装脚本生成] ${label} 内容为空`);
  }
  if (/^\s*<!doctype html/i.test(text)) {
    throw new Error(
      `[动态组装脚本生成] ${label} 返回 HTML，请检查是否为文件直链`,
    );
  }

  return text;
}

function collectOverrides(configured) {
  const overrides = {};
  const argumentsObject =
    typeof $arguments === 'object' && $arguments !== null
      ? $arguments
      : {};

  for (const key of Object.keys(configured || {})) {
    if (!SUPPORTED_SECTIONS.has(key)) {
      throw new Error(`[动态组装脚本生成] 不支持的模块配置：${key}`);
    }
  }

  for (const [key, value] of Object.entries({
    ...(configured || {}),
    ...argumentsObject,
  })) {
    if (!SUPPORTED_SECTIONS.has(key) || value == null || value === '') {
      continue;
    }
    if (typeof value !== 'string') {
      throw new Error(`[动态组装脚本生成] ${key} 的链接必须是字符串`);
    }
    overrides[key] = value;
  }

  return overrides;
}

function patchSectionUrls(source, overrides) {
  const anchor = /const\s+SECTION_URLS\s*=\s*\{/.exec(source);
  if (!anchor) {
    throw new Error('[动态组装脚本生成] 未找到 SECTION_URLS 定义');
  }

  const start = anchor.index + anchor[0].length;
  const end = source.indexOf('};', start);
  if (end === -1) {
    throw new Error('[动态组装脚本生成] SECTION_URLS 定义不完整');
  }

  let sectionBlock = source.slice(start, end);
  for (const [key, url] of Object.entries(overrides)) {
    const pattern = new RegExp(
      `(\\b${escapeRegExp(key)}\\s*:\\s*)(['"])[^'"]*\\2`,
      'g',
    );
    const matches = sectionBlock.match(pattern) || [];
    if (matches.length !== 1) {
      throw new Error(
        `[动态组装脚本生成] ${key} 链接匹配数量异常：${matches.length}（预期 1）`,
      );
    }

    sectionBlock = sectionBlock.replace(
      pattern,
      (_match, prefix) => `${prefix}'${url}'`,
    );
  }

  return source.slice(0, start) + sectionBlock + source.slice(end);
}

// ───────────────────────── 主流程 ─────────────────────────

const originalSource = await fetchText(ASSEMBLER_URL, '原始组装脚本');
const overrides = collectOverrides(SECTION_URL_OVERRIDES);
const patchedSource = patchSectionUrls(originalSource, overrides);

// 输出的是 JS 源码文本，而不是执行结果
$content = patchedSource;
