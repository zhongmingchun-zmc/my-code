/**
 * Sing-box 节点清洗脚本（Sub-Store 文件脚本 / sing-box 1.14.7）
 *
 * 用途：订阅输出的 sing-box 节点可能带 tls.certificate_sha256（sing-box 1.15.0 新增字段），
 * 1.14.7 解码时遇到未知字段会整体失败，因此在进入组装脚本前把它去掉。
 *
 * 使用方式：
 * 1. 在 Sub-Store 的 outbounds 文件上添加「脚本操作」，模式选择「脚本」。
 * 2. 粘贴本脚本并保存。
 *
 * 开关：STRIP_CERTIFICATE_SHA256 为 true 时去除该字段；
 * 为 false 时整个清洗流程不执行，$content 原样输出。
 */

const STRIP_CERTIFICATE_SHA256 = true;

/**
 * 判断是否为普通对象（排除 null 与数组）。
 */
function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * 取出脚本输入内容：优先 $content，其次 $files 的第一项。
 */
function resolveSource() {
  if (typeof $content !== 'undefined' && $content) {
    return $content;
  }
  if (typeof $files !== 'undefined' && Array.isArray($files) && $files.length > 0) {
    return $files[0];
  }
  throw new Error('[Sing-box 节点清洗] 未获取到输入内容');
}

/**
 * 解析输入：字符串按 JSON 解析，对象直接使用。
 */
function parseSource(source) {
  if (typeof source !== 'string') {
    return source;
  }

  try {
    return JSON.parse(source);
  } catch (error) {
    throw new Error(`[Sing-box 节点清洗] 输入不是合法 JSON：${error.message}`);
  }
}

/**
 * 取出节点数组：兼容 { outbounds: [ ... ] } 与裸数组两种形态。
 */
function extractNodes(payload) {
  if (Array.isArray(payload)) {
    return payload;
  }
  if (isPlainObject(payload) && Array.isArray(payload.outbounds)) {
    return payload.outbounds;
  }
  throw new Error('[Sing-box 节点清洗] 输入缺少 outbounds 数组');
}

/**
 * 去除每个节点 tls 下的 certificate_sha256 字段，其余内容原样保留。
 */
function stripCertificateSha256(payload) {
  const nodes = extractNodes(payload);

  nodes.forEach((node) => {
    if (!isPlainObject(node) || !isPlainObject(node.tls)) {
      return;
    }
    delete node.tls.certificate_sha256;
  });

  return payload;
}

/**
 * 主流程：开关关闭时直接返回，不解析也不改写输入。
 */
function main() {
  if (!STRIP_CERTIFICATE_SHA256) {
    return;
  }

  const payload = parseSource(resolveSource());
  $content = JSON.stringify(stripCertificateSha256(payload), null, 2);
}

main();
