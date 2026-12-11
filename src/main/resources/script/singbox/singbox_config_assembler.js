/**
 * Sing-box 配置组装脚本（Sub-Store 文件脚本 / sing-box 1.14.7）
 *
 * 使用方式：
 * 1. 在 Sub-Store 中为 sing-box 配置添加「脚本操作」，模式选择「脚本」。
 * 2. 把下方 SECTION_URLS / OUTBOUNDS_URL 换成你的 Sub-Store 分享链接。
 * 3. 保存后预览结果，即为完整的 sing-box JSON 配置。
 *
 * 输入：
 * - 各最外层 key 的 JSON 片段（内容形如 { "log": { ... } }）
 * - 机场订阅（sing-box 格式，形如 { "outbounds": [ ... ] }）
 *
 * 输出：
 * - $content = 完整配置文本，数组元素逐个单行，格式与公共模板一致
 *
 * 步骤：
 * 1. 按 log → dns → inbounds → outbounds → route → http_clients → services → experimental 组装
 * 2. 覆写 outbounds：主入口组 → 直连组 → 手动选择组 → 直连/拒绝节点 → 分流策略组 → 地区节点组 → 节点
 * 3. 校验出站、DNS 服务器、HTTP 客户端引用是否都已定义
 * 4. 格式化输出
 */

// ───────────────────────── 远程片段 ─────────────────────────

const SECTION_URLS = {
  log: 'http://substore.zhongmingchun.site/substore/api/file/singbox_template_log',
  dns: 'http://substore.zhongmingchun.site/substore/api/file/singbox_template_dns',
  inbounds: 'http://substore.zhongmingchun.site/substore/api/file/singbox_template_inbounds',
  route: 'http://substore.zhongmingchun.site/substore/api/file/singbox_template_route',
  http_clients: 'http://substore.zhongmingchun.site/substore/api/file/singbox_template_http_clients',
  services: 'http://substore.zhongmingchun.site/substore/api/file/singbox_template_services',
  experimental: 'http://substore.zhongmingchun.site/substore/api/file/singbox_template_experimental',
};

const OUTBOUNDS_URL = 'http://substore.zhongmingchun.site/substore/api/file/singbox_template_outbounds';

// ───────────────────────── 分组命名 ─────────────────────────

const PROXY_GROUP = '🚀 Proxy';
const DIRECT_GROUP = '➡️直连';
const MANUAL_GROUP = '🎛️ 手动选择';
const DIRECT_NODE = 'DIRECT';
const REJECT_NODE = 'REJECT';

const POLICY_GROUP_NAMES = [
  '🤖 AI',
  '▶️ YouTube',
  '🎵 TikTok',
  '🎬 Netflix',
  '🔎 Google',
  '🅾️ Oracle',
  '🐙 GitHub',
  '🍎 Apple CN',
  '🍎 Apple APNs',
  '🍎 Apple',
  '💻 Microsoft',
  '✈️ Telegram',
  '🐦 Twitter/X',
  '📘 Meta',
  '🎮 Steam CN',
  '🎮 Steam',
  '🛍️ Ubisoft Store',
  '🎮 Ubisoft',
  '🕹️ PlayStation CN',
  '🕹️ PlayStation',
  '⏱️ SpeedTest',
  '🛰️ DNS & IP Test',
  '☁️ CDN',
  '🌐 Foreign',
  '🇨🇳 CN',
  '🏁 Final',
];

// 默认选中直连组的策略组
const DIRECT_DEFAULT_GROUPS = new Set([
  '🍎 Apple CN',
  '🎮 Steam CN',
  '🎮 Ubisoft',
  '🕹️ PlayStation CN',
  '⏱️ SpeedTest',
  '🇨🇳 CN',
  '🏁 Final',
]);

// ───────────────────────── 节点分组关键词 ─────────────────────────

const AIRPORT_KEYWORDS = ['良心云', '老狗'];

const QUALITY_KEYWORDS = ['精品', '优选', '经济'];

const REGION_KEYWORDS = [
  { flag: '🇭🇰', name: '香港', keywords: ['香港', 'HK', 'Hong Kong', 'HongKong'] },
  { flag: '🇯🇵', name: '日本', keywords: ['日本', 'JP', 'Japan', '东京', '大阪'] },
  { flag: '🇸🇬', name: '新加坡', keywords: ['新加坡', '狮城', 'SG', 'Singapore'] },
  { flag: '🇹🇼', name: '台湾', keywords: ['台湾', '臺灣', 'TW', 'Taiwan'] },
  { flag: '🇺🇸', name: '美国', keywords: ['美国', 'US', 'USA', 'United States', '洛杉矶', '圣何塞', '西雅图', '纽约'] },
  { flag: '🇬🇧', name: '英国', keywords: ['英国', 'UK', 'GB', 'United Kingdom', 'London'] },
  { flag: '🇨🇦', name: '加拿大', keywords: ['加拿大', 'CA', 'Canada', 'Toronto'] },
  { flag: '🇳🇱', name: '荷兰', keywords: ['荷兰', 'NL', 'Netherlands'] },
  { flag: '🇵🇭', name: '菲律宾', keywords: ['菲律宾', 'PH', 'Philippines'] },
  { flag: '🇩🇪', name: '德国', keywords: ['德国', 'DE', 'Germany'] },
  { flag: '🇫🇷', name: '法国', keywords: ['法国', 'FR', 'France'] },
  { flag: '🇰🇷', name: '韩国', keywords: ['韩国', '韓國', 'KR', 'Korea'] },
  { flag: '🇦🇺', name: '澳大利亚', keywords: ['澳大利亚', '澳洲', 'AU', 'Australia'] },
  { flag: '🇮🇳', name: '印度', keywords: ['印度', 'IN', 'India'] },
  { flag: '🇹🇷', name: '土耳其', keywords: ['土耳其', 'TR', 'Turkey', 'Türkiye'] },
  { flag: '🇷🇺', name: '俄罗斯', keywords: ['俄罗斯', '俄国', 'RU', 'Russia'] },
  { flag: '🇧🇷', name: '巴西', keywords: ['巴西', 'BR', 'Brazil'] },
  { flag: '🇦🇪', name: '阿联酋', keywords: ['阿联酋', '迪拜', 'AE', 'UAE', 'Emirates'] },
  { flag: '🇻🇳', name: '越南', keywords: ['越南', 'VN', 'Vietnam'] },
  { flag: '🇹🇭', name: '泰国', keywords: ['泰国', 'TH', 'Thailand'] },
  { flag: '🇲🇾', name: '马来西亚', keywords: ['马来西亚', 'MY', 'Malaysia'] },
  { flag: '🇮🇩', name: '印度尼西亚', keywords: ['印度尼西亚', '印尼', 'ID', 'Indonesia'] },
  { flag: '🇲🇴', name: '澳门', keywords: ['澳门', '澳門', 'MO', 'Macau', 'Macao'] },
  { flag: '🇨🇳', name: '中国', keywords: ['中国', '中國', 'CN', 'China', '中国大陆'] },
];

// ───────────────────────── 测速参数 ─────────────────────────

const REGION_TEST_URL = 'https://www.gstatic.com/generate_204';
const DIRECT_TEST_URL = 'http://connect.rom.miui.com/generate_204';
const TEST_INTERVAL = '1d';
const TEST_TOLERANCE = 50;
// urltest 要求 interval <= idle_timeout，idle_timeout 默认 30m，必须显式抬高
const TEST_IDLE_TIMEOUT = '1d';

// ───────────────────────── 基础工具 ─────────────────────────

/**
 * 判断是否为普通对象（排除 null 与数组）。
 */
function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * 非对象时返回空对象，避免后续取值报错。
 */
function asObject(value) {
  if (isPlainObject(value)) {
    return value;
  }
  return {};
}

/**
 * 非数组时返回空数组。
 */
function asArray(value) {
  if (Array.isArray(value)) {
    return value;
  }
  return [];
}

/**
 * 转义正则特殊字符。
 */
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * 判断文本是否包含关键词。
 * 短英文地区码按独立词匹配，兼容 HK01，同时避免 US 命中 Russia。
 */
function containsKeyword(text, keyword) {
  const source = String(text || '').toLowerCase();
  const target = String(keyword || '').toLowerCase();
  if (!source || !target) {
    return false;
  }

  if (/^[a-z0-9]{1,3}$/.test(target)) {
    const boundary = new RegExp(`(^|[^a-z])${escapeRegExp(target)}(?=$|[^a-z])`, 'i');
    return boundary.test(source);
  }

  return source.includes(target);
}

// ───────────────────────── 下载片段 ─────────────────────────

/**
 * 下载并解析 JSON。
 */
async function fetchJson(url, label) {
  const { body, statusCode } = await $substore.http.get({ url });

  if (statusCode !== 200) {
    throw new Error(`[Sing-box 组装] ${label} 下载失败：HTTP ${statusCode}`);
  }

  try {
    return JSON.parse(body);
  } catch (error) {
    throw new Error(`[Sing-box 组装] ${label} 不是合法 JSON：${error.message}`);
  }
}

/**
 * 下载单个最外层片段，返回该 key 对应的值。
 */
async function fetchSection(key) {
  const parsed = await fetchJson(SECTION_URLS[key], key);

  if (!isPlainObject(parsed) || !(key in parsed)) {
    throw new Error(`[Sing-box 组装] ${key} 片段缺少最外层 key "${key}"`);
  }

  return parsed[key];
}

/**
 * 下载机场订阅，返回节点数组。
 */
async function fetchNodes() {
  const parsed = await fetchJson(OUTBOUNDS_URL, 'outbounds');

  if (!isPlainObject(parsed) || !Array.isArray(parsed.outbounds)) {
    throw new Error('[Sing-box 组装] 订阅内容缺少 outbounds 数组');
  }

  return parsed.outbounds;
}

/**
 * 校验节点数组：每个节点必须是带唯一 tag 的对象。
 */
function normalizeNodes(outbounds) {
  const nodes = [];
  const seenTags = new Set();

  outbounds.forEach((node, index) => {
    if (!isPlainObject(node) || typeof node.tag !== 'string' || !node.tag.trim()) {
      throw new Error(`[Sing-box 组装] 第 ${index + 1} 个节点缺少 tag`);
    }
    if (seenTags.has(node.tag)) {
      throw new Error(`[Sing-box 组装] 节点 tag 重复：${node.tag}`);
    }

    seenTags.add(node.tag);
    nodes.push(node);
  });

  if (nodes.length === 0) {
    throw new Error('[Sing-box 组装] 订阅没有可用节点');
  }

  return nodes;
}

// ───────────────────────── 地区节点组 ─────────────────────────

/**
 * 判断节点是否命中某个机场关键词。
 */
function matchesAirport(tag, airport) {
  return containsKeyword(tag, airport);
}

/**
 * 判断节点是否命中某个地区。
 */
function matchesRegion(tag, region) {
  return region.keywords.some((keyword) => containsKeyword(tag, keyword));
}

/**
 * 提取节点名中的方括号标签，保持出现顺序。
 */
function extractQualityTags(tag) {
  const tags = [];
  const pattern = /\[([^[\]]+)\]/g;
  let match = pattern.exec(tag);

  while (match !== null) {
    tags.push(match[1].trim());
    match = pattern.exec(tag);
  }

  return tags;
}

/**
 * 质量标签的排序优先级：命中质量关键词的排在前面，并按关键词声明顺序排列。
 */
function qualityRank(tags) {
  for (let index = 0; index < QUALITY_KEYWORDS.length; index += 1) {
    if (tags.includes(QUALITY_KEYWORDS[index])) {
      return index;
    }
  }
  return QUALITY_KEYWORDS.length;
}

/**
 * 按方括号标签组合分桶，例如 [精品] 与 [精品][住宅] 分属两组。
 */
function groupByQuality(nodes) {
  const buckets = new Map();

  nodes.forEach((node) => {
    const tags = extractQualityTags(node.tag);
    const label = tags.map((tag) => `[${tag}]`).join('');

    if (!buckets.has(label)) {
      buckets.set(label, { label, rank: qualityRank(tags), nodes: [] });
    }
    buckets.get(label).nodes.push(node);
  });

  return [...buckets.values()].sort((left, right) => {
    if (left.rank !== right.rank) {
      return left.rank - right.rank;
    }
    if (left.label < right.label) {
      return -1;
    }
    if (left.label > right.label) {
      return 1;
    }
    return 0;
  });
}

/**
 * 构造 urltest 地区节点组。
 */
function createRegionGroup(tag, nodes) {
  return {
    type: 'urltest',
    tag,
    outbounds: nodes.map((node) => node.tag),
    url: REGION_TEST_URL,
    interval: TEST_INTERVAL,
    tolerance: TEST_TOLERANCE,
    idle_timeout: TEST_IDLE_TIMEOUT,
    interrupt_exist_connections: true,
  };
}

/**
 * 构建地区节点组：机场 → 地区 → 质量标签。
 * 机场关键词为空或未命中时，节点下沉到地区层继续匹配。
 */
function buildRegionGroups(nodes) {
  const groups = [];
  const seenTags = new Set();
  const handled = new Set();

  const appendGroups = (candidates, buildTag) => {
    REGION_KEYWORDS.forEach((region) => {
      const members = candidates.filter((node) => matchesRegion(node.tag, region));
      if (members.length === 0) {
        return;
      }

      members.forEach((node) => handled.add(node.tag));

      groupByQuality(members).forEach((bucket) => {
        const tag = buildTag(region, bucket.label);
        if (seenTags.has(tag)) {
          return;
        }

        seenTags.add(tag);
        groups.push(createRegionGroup(tag, bucket.nodes));
      });
    });
  };

  AIRPORT_KEYWORDS.forEach((airport) => {
    const candidates = nodes.filter(
      (node) => !handled.has(node.tag) && matchesAirport(node.tag, airport),
    );
    if (candidates.length === 0) {
      return;
    }

    appendGroups(candidates, (region, label) => `${region.flag}${airport}-${label}${region.name}`);
  });

  const remaining = nodes.filter((node) => !handled.has(node.tag));
  appendGroups(remaining, (region, label) => `${region.flag}${label}${region.name}`);

  return groups;
}

// ───────────────────────── 策略组 ─────────────────────────

/**
 * 构造 selector 策略组，defaultTag 为空时不写 default 字段。
 */
function createSelector(tag, members, defaultTag) {
  const group = {
    type: 'selector',
    tag,
    outbounds: [...members],
  };

  if (defaultTag) {
    group.default = defaultTag;
  }
  group.interrupt_exist_connections = true;

  return group;
}

/**
 * 策略组默认成员：直连类选直连组，其余选主入口组。
 */
function defaultMemberOf(name) {
  if (DIRECT_DEFAULT_GROUPS.has(name)) {
    return DIRECT_GROUP;
  }
  return PROXY_GROUP;
}

/**
 * 按声明顺序构建分流策略组。
 */
function buildPolicyGroups(regionGroupTags) {
  const members = [PROXY_GROUP, DIRECT_GROUP, MANUAL_GROUP, REJECT_NODE, ...regionGroupTags];

  return POLICY_GROUP_NAMES.map((name) => createSelector(name, members, defaultMemberOf(name)));
}

/**
 * 构造直连测速组。
 */
function createDirectGroup() {
  return {
    type: 'urltest',
    tag: DIRECT_GROUP,
    outbounds: [DIRECT_NODE],
    url: DIRECT_TEST_URL,
    interval: TEST_INTERVAL,
    idle_timeout: TEST_IDLE_TIMEOUT,
  };
}

/**
 * 覆写 outbounds：主入口组 → 直连组 → 手动选择组 → 直连/拒绝节点 → 策略组 → 地区组 → 节点。
 */
function buildOutbounds(nodes) {
  const regionGroups = buildRegionGroups(nodes);
  const regionGroupTags = regionGroups.map((group) => group.tag);
  const nodeTags = nodes.map((node) => node.tag);

  return [
    createSelector(
      PROXY_GROUP,
      [DIRECT_GROUP, MANUAL_GROUP, REJECT_NODE, ...regionGroupTags],
      MANUAL_GROUP,
    ),
    createDirectGroup(),
    createSelector(MANUAL_GROUP, nodeTags),
    { type: 'direct', tag: DIRECT_NODE },
    { type: 'block', tag: REJECT_NODE },
    ...buildPolicyGroups(regionGroupTags),
    ...regionGroups,
    ...nodes,
  ];
}

// ───────────────────────── 引用校验 ─────────────────────────

/**
 * 记录一个引用位置，数组会逐项展开。
 */
function pushReference(refs, path, value) {
  if (typeof value === 'string' && value) {
    refs.push({ path, tag: value });
    return;
  }

  if (Array.isArray(value)) {
    value.forEach((item, index) => pushReference(refs, `${path}[${index}]`, item));
  }
}

/**
 * 收集对象数组中已定义的 tag。
 */
function collectTags(list) {
  const tags = new Set();

  asArray(list).forEach((item) => {
    if (isPlainObject(item) && typeof item.tag === 'string' && item.tag) {
      tags.add(item.tag);
    }
  });

  return tags;
}

/**
 * 递归收集路由规则（含 logical 嵌套规则）引用的出站。
 */
function collectRuleOutboundRefs(rules, path, refs) {
  asArray(rules).forEach((rule, index) => {
    if (!isPlainObject(rule)) {
      return;
    }

    const rulePath = `${path}[${index}]`;
    pushReference(refs, `${rulePath}.outbound`, rule.outbound);
    collectRuleOutboundRefs(rule.rules, `${rulePath}.rules`, refs);
  });
}

/**
 * 收集配置中引用的出站 tag。
 */
function collectOutboundRefs(config) {
  const refs = [];
  const route = asObject(config.route);
  const dns = asObject(config.dns);
  const clashApi = asObject(asObject(config.experimental).clash_api);

  collectRuleOutboundRefs(route.rules, 'route.rules', refs);
  pushReference(refs, 'route.final', route.final);

  asArray(dns.servers).forEach((server, index) => {
    pushReference(refs, `dns.servers[${index}].detour`, asObject(server).detour);
  });

  asArray(config.http_clients).forEach((client, index) => {
    pushReference(refs, `http_clients[${index}].detour`, asObject(client).detour);
  });

  pushReference(
    refs,
    'experimental.clash_api.external_ui_download_detour',
    clashApi.external_ui_download_detour,
  );

  asArray(config.outbounds).forEach((outbound, index) => {
    if (!isPlainObject(outbound)) {
      return;
    }
    pushReference(refs, `outbounds[${index}].outbounds`, outbound.outbounds);
    pushReference(refs, `outbounds[${index}].default`, outbound.default);
  });

  return refs;
}

/**
 * domain_resolver 既可以是字符串，也可以是 { server } 对象。
 */
function resolverTag(value) {
  if (typeof value === 'string') {
    return value;
  }
  if (isPlainObject(value)) {
    return value.server;
  }
  return undefined;
}

/**
 * 递归收集 DNS 规则引用的服务器。
 */
function collectDnsRuleServerRefs(rules, path, refs) {
  asArray(rules).forEach((rule, index) => {
    if (!isPlainObject(rule)) {
      return;
    }

    const rulePath = `${path}[${index}]`;
    pushReference(refs, `${rulePath}.server`, rule.server);
    collectDnsRuleServerRefs(rule.rules, `${rulePath}.rules`, refs);
  });
}

/**
 * 收集配置中引用的 DNS 服务器 tag。
 */
function collectDnsServerRefs(config) {
  const refs = [];
  const dns = asObject(config.dns);
  const route = asObject(config.route);

  pushReference(refs, 'dns.final', dns.final);
  collectDnsRuleServerRefs(dns.rules, 'dns.rules', refs);

  asArray(dns.servers).forEach((server, index) => {
    const resolver = asObject(server).domain_resolver;
    pushReference(refs, `dns.servers[${index}].domain_resolver`, resolverTag(resolver));
  });

  pushReference(refs, 'route.default_domain_resolver', resolverTag(route.default_domain_resolver));

  return refs;
}

/**
 * 收集配置中引用的 HTTP 客户端 tag。
 */
function collectHttpClientRefs(config) {
  const refs = [];
  const route = asObject(config.route);

  pushReference(refs, 'route.default_http_client', route.default_http_client);

  asArray(route.rule_set).forEach((ruleSet, index) => {
    pushReference(refs, `route.rule_set[${index}].http_client`, asObject(ruleSet).http_client);
  });

  asArray(config.services).forEach((service, index) => {
    const dashboard = asObject(asObject(service).dashboard);
    pushReference(refs, `services[${index}].dashboard.http_client`, dashboard.http_client);
  });

  return refs;
}

/**
 * 引用必须都能在已定义集合中找到，否则 sing-box 启动会失败。
 */
function assertTags(label, refs, defined) {
  const missing = refs.filter((ref) => !defined.has(ref.tag));
  if (missing.length === 0) {
    return;
  }

  const detail = missing.map((ref) => `${ref.path} → ${ref.tag}`).join('；');
  throw new Error(`[Sing-box 组装] 引用了未定义的${label}：${detail}`);
}

/**
 * 校验出站 tag 不重复。
 */
function assertUniqueOutboundTags(outbounds) {
  const seen = new Set();

  asArray(outbounds).forEach((outbound, index) => {
    const tag = asObject(outbound).tag;
    if (typeof tag !== 'string' || !tag) {
      return;
    }
    if (seen.has(tag)) {
      throw new Error(`[Sing-box 组装] 出站 tag 重复：outbounds[${index}] → ${tag}`);
    }
    seen.add(tag);
  });
}

/**
 * 校验出站、DNS 服务器、HTTP 客户端引用是否完整。
 */
function assertReferences(config) {
  assertUniqueOutboundTags(config.outbounds);
  assertTags('出站', collectOutboundRefs(config), collectTags(config.outbounds));
  assertTags('DNS 服务器', collectDnsServerRefs(config), collectTags(asObject(config.dns).servers));
  assertTags('HTTP 客户端', collectHttpClientRefs(config), collectTags(config.http_clients));
}

// ───────────────────────── 格式化输出 ─────────────────────────

/**
 * 标量值直接按 JSON 输出。
 */
function isScalar(value) {
  return value === null || typeof value !== 'object';
}

/**
 * 单行渲染：key 后一个空格，逗号后一个空格，括号内侧各一个空格。
 */
function formatInline(value) {
  if (Array.isArray(value)) {
    if (value.length === 0) {
      return '[ ]';
    }
    return `[ ${value.map(formatInline).join(', ')} ]`;
  }

  if (isPlainObject(value)) {
    const keys = Object.keys(value);
    if (keys.length === 0) {
      return '{ }';
    }
    const entries = keys.map((key) => `${JSON.stringify(key)}: ${formatInline(value[key])}`);
    return `{ ${entries.join(', ')} }`;
  }

  return JSON.stringify(value);
}

/**
 * 多行渲染：
 * - 数组每个元素独占一行，元素整体单行
 * - 值为标量的对象保持单行
 * - 其余对象按 key 逐行展开
 */
function formatValue(value, depth) {
  if (isScalar(value)) {
    return JSON.stringify(value);
  }

  const indent = '  '.repeat(depth);
  const childIndent = '  '.repeat(depth + 1);

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return '[ ]';
    }
    const items = value.map((item) => `${childIndent}${formatInline(item)}`);
    return `[\n${items.join(',\n')}\n${indent}]`;
  }

  const keys = Object.keys(value);
  if (keys.length === 0) {
    return '{ }';
  }

  const allScalar = keys.every((key) => isScalar(value[key]));
  if (allScalar) {
    return formatInline(value);
  }

  const entries = keys.map(
    (key) => `${childIndent}${JSON.stringify(key)}: ${formatValue(value[key], depth + 1)}`,
  );
  return `{\n${entries.join(',\n')}\n${indent}}`;
}

// ───────────────────────── 主流程 ─────────────────────────

const sections = {};
for (const key of Object.keys(SECTION_URLS)) {
  sections[key] = await fetchSection(key);
}

const nodes = normalizeNodes(await fetchNodes());

const config = {
  log: sections.log,
  dns: sections.dns,
  inbounds: sections.inbounds,
  outbounds: buildOutbounds(nodes),
  route: sections.route,
  http_clients: sections.http_clients,
  services: sections.services,
  experimental: sections.experimental,
};

assertReferences(config);

$content = `${formatValue(config, 0)}\n`;
