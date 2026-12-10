/**
 * Sub-Store / FlClash · Mihomo configuration override
 *
 * 使用方式：
 * 1. 在 Sub-Store 中新建或编辑 mihomoConfig 文件。
 * 2. 添加 “Script Operator”，模式选择 “Script”。
 * 3. 粘贴本脚本并保存。
 *
 * Sub-Store 使用注入的 $content，FlClash 调用 main(config)。
 * 两种入口都会重写 proxy-groups 和 rules。
 */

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

const ENTRY_GROUP = '🚀 Proxy';
const DIRECT_GROUP = '➡️直连';
const MANUAL_GROUP = '🎛️ 手动选择';
const TEST_URL = 'https://www.gstatic.com/generate_204';
const TEST_INTERVAL = 86400;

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

const DIRECT_DEFAULT_POLICIES = new Set([
  '🍎 Apple CN',
  '🎮 Steam CN',
  '🎮 Ubisoft',
  '🕹️ PlayStation CN',
  '⏱️ SpeedTest',
  '🇨🇳 CN',
  '🏁 Final',
]);

const RULES_TEXT = `
GEOSITE,private,DIRECT
GEOIP,private,DIRECT,no-resolve

GEOSITE,category-ai-!cn,🤖 AI

GEOSITE,youtube,▶️ YouTube

GEOSITE,tiktok,🎵 TikTok

GEOSITE,netflix,🎬 Netflix
GEOIP,netflix,🎬 Netflix,no-resolve

GEOSITE,google,🔎 Google
GEOIP,google,🔎 Google,no-resolve

GEOSITE,oracle,🅾️ Oracle

GEOSITE,github,🐙 GitHub

# 通知推送
DOMAIN-SUFFIX,push.apple.com,🍎 Apple APNs
DOMAIN-SUFFIX,push-apple.com,🍎 Apple APNs
DOMAIN-SUFFIX,courier-push-apple.com,🍎 Apple APNs
DOMAIN-SUFFIX,courier-push-apple.com.akadns.net,🍎 Apple APNs

# Apple CND
DOMAIN-SUFFIX,cdn-apple.com,🍎 Apple CN
DOMAIN-SUFFIX,cdn.apple.com,🍎 Apple CN

# 云上贵州
DOMAIN-SUFFIX,apple.com.cn,🍎 Apple CN
DOMAIN-SUFFIX,icloud.com.cn,🍎 Apple CN
DOMAIN-SUFFIX,icloud-content.com.cn,🍎 Apple CN
DOMAIN-SUFFIX,icloud.net.cn,🍎 Apple CN

# 时间
DOMAIN-SUFFIX,time.apple.com,🍎 Apple CN
DOMAIN-SUFFIX,time-macos.apple.com,🍎 Apple CN

# App Store 下载软件
DOMAIN-KEYWORD,iosapps,🍎 Apple CN

DOMAIN-KEYWORD,itunes,🍎 Apple
DOMAIN-KEYWORD,apple,🍎 Apple
GEOSITE,apple,🍎 Apple

GEOSITE,microsoft,💻 Microsoft

GEOSITE,telegram,✈️ Telegram
GEOIP,telegram,✈️ Telegram,no-resolve
IP-CIDR,91.105.192.0/23,✈️ Telegram,no-resolve
IP-CIDR,91.108.4.0/22,✈️ Telegram,no-resolve
IP-CIDR,91.108.8.0/22,✈️ Telegram,no-resolve
IP-CIDR,91.108.12.0/22,✈️ Telegram,no-resolve
IP-CIDR,91.108.16.0/22,✈️ Telegram,no-resolve
IP-CIDR,91.108.20.0/22,✈️ Telegram,no-resolve
IP-CIDR,91.108.56.0/22,✈️ Telegram,no-resolve
IP-CIDR,149.154.160.0/20,✈️ Telegram,no-resolve
IP-CIDR,185.76.151.0/24,✈️ Telegram,no-resolve
IP-CIDR6,2001:67c:4e8::/48,✈️ Telegram,no-resolve
IP-CIDR6,2001:b28:f23c::/48,✈️ Telegram,no-resolve
IP-CIDR6,2001:b28:f23d::/48,✈️ Telegram,no-resolve
IP-CIDR6,2001:b28:f23f::/48,✈️ Telegram,no-resolve
IP-CIDR6,2a0a:f280::/32,✈️ Telegram,no-resolve

GEOSITE,twitter,🐦 Twitter/X
GEOIP,twitter,🐦 Twitter/X,no-resolve

GEOSITE,meta,📘 Meta
GEOIP,facebook,📘 Meta,no-resolve

DOMAIN,steamcdn-a.akamaihd.net,🎮 Steam CN
DOMAIN-SUFFIX,steamcontent.com,🎮 Steam CN
DOMAIN-SUFFIX,steamserver.net,🎮 Steam CN
DOMAIN-SUFFIX,oss-accelerate.aliyuncs.com,🎮 Steam CN

DOMAIN-KEYWORD,steam,🎮 Steam

DOMAIN,store.ubi.com,🛍️ Ubisoft Store
DOMAIN,store.ubisoft.com,🛍️ Ubisoft Store
DOMAIN,store-sessions.ecom.ubi.com,🛍️ Ubisoft Store
DOMAIN-KEYWORD,uplay-savegames,🛍️ Ubisoft Store

DOMAIN-KEYWORD,ubi,🎮 Ubisoft
DOMAIN-KEYWORD,ubisoft,🎮 Ubisoft

DOMAIN,ena.net.playstation.net,🕹️ PlayStation CN
DOMAIN-SUFFIX,stun.playstation.net,🕹️ PlayStation CN

DOMAIN-KEYWORD,playstation,🕹️ PlayStation

GEOSITE,speedtest,⏱️ SpeedTest
DOMAIN-KEYWORD,speedtest,⏱️ SpeedTest

DOMAIN-SUFFIX,browserleaks.com,🛰️ DNS & IP Test
DOMAIN-SUFFIX,browserleaks.org,🛰️ DNS & IP Test
DOMAIN-KEYWORD,browserleaks,🛰️ DNS & IP Test
DOMAIN-SUFFIX,dnsleaktest.com,🛰️ DNS & IP Test
DOMAIN-SUFFIX,dnsleak.com,🛰️ DNS & IP Test

DOMAIN-SUFFIX,ipleak.net,🛰️ DNS & IP Test
DOMAIN-SUFFIX,whoer.net,🛰️ DNS & IP Test
DOMAIN-SUFFIX,dnscheck.tools,🛰️ DNS & IP Test
DOMAIN-SUFFIX,ip.sb,🛰️ DNS & IP Test
DOMAIN-SUFFIX,ipwho.is,🛰️ DNS & IP Test
DOMAIN-SUFFIX,ipapi.is,🛰️ DNS & IP Test
DOMAIN-SUFFIX,ip.net.coffee,🛰️ DNS & IP Test

DOMAIN-SUFFIX,akamai.net,☁️ CDN
DOMAIN-SUFFIX,akamaihd.net,☁️ CDN
DOMAIN-SUFFIX,akamaized.net,☁️ CDN
DOMAIN-SUFFIX,akamaiedge.net,☁️ CDN
DOMAIN-SUFFIX,edgekey.net,☁️ CDN
DOMAIN-SUFFIX,edgesuite.net,☁️ CDN
DOMAIN-SUFFIX,cloudflare.com,☁️ CDN
DOMAIN-SUFFIX,cloudflare.net,☁️ CDN
DOMAIN-SUFFIX,cloudfront.net,☁️ CDN
DOMAIN-SUFFIX,fastly.net,☁️ CDN
DOMAIN-SUFFIX,fastlylb.net,☁️ CDN
DOMAIN-SUFFIX,jsdelivr.net,☁️ CDN
DOMAIN-SUFFIX,unpkg.com,☁️ CDN
DOMAIN-SUFFIX,bunnycdn.com,☁️ CDN
DOMAIN-SUFFIX,bunny.net,☁️ CDN
DOMAIN-SUFFIX,b-cdn.net,☁️ CDN
DOMAIN-SUFFIX,azureedge.net,☁️ CDN
DOMAIN-SUFFIX,msecnd.net,☁️ CDN
DOMAIN-SUFFIX,cloudinary.com,☁️ CDN
DOMAIN-SUFFIX,imgix.net,☁️ CDN
DOMAIN-SUFFIX,kxcdn.com,☁️ CDN
DOMAIN-SUFFIX,stackpathdns.com,☁️ CDN
DOMAIN-SUFFIX,stackpathcdn.com,☁️ CDN
DOMAIN-SUFFIX,bootstrapcdn.com,☁️ CDN
DOMAIN-SUFFIX,incapsula.com,☁️ CDN
DOMAIN-SUFFIX,impervadns.net,☁️ CDN
DOMAIN-SUFFIX,sucuri.net,☁️ CDN
DOMAIN-SUFFIX,netlify.app,☁️ CDN
DOMAIN-SUFFIX,netlify.com,☁️ CDN
DOMAIN-SUFFIX,vercel.app,☁️ CDN
DOMAIN-SUFFIX,vercel.com,☁️ CDN
DOMAIN-SUFFIX,now.sh,☁️ CDN
DOMAIN-SUFFIX,cdn77.org,☁️ CDN
DOMAIN-SUFFIX,hwcdn.net,☁️ CDN

GEOSITE,geolocation-!cn,🌐 Foreign

GEOSITE,cn,🇨🇳 CN
GEOIP,CN,🇨🇳 CN,no-resolve

MATCH,🏁 Final
`;

const RULE_LINES = RULES_TEXT.trim()
  .split(/\r?\n/)
  .map((rule) => rule.trim())
  .filter(Boolean);

const RULES = RULE_LINES.filter((rule) => !rule.startsWith('#'));

const RULES_YAML_LINES = RULE_LINES.map((rule) =>
  rule.startsWith('#') ? `  ${rule}` : `  - ${rule}`,
);

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsKeyword(text, keyword) {
  const source = String(text || '').toLowerCase();
  const target = String(keyword || '').toLowerCase();
  if (!source || !target) return false;

  // 短英文地区码按独立词匹配，兼容 HK01，同时避免 US 命中 Russia。
  if (/^[a-z0-9]{1,3}$/.test(target)) {
    const boundary = new RegExp(
      `(^|[^a-z])${escapeRegExp(target)}(?=$|[^a-z])`,
      'i',
    );
    return boundary.test(source);
  }

  return source.includes(target);
}

function matchesRegion(name, region) {
  return region.keywords.some((keyword) => containsKeyword(name, keyword));
}

function normalizeAirportNames(values) {
  const airports = [];
  const seenNames = new Set();

  for (const value of Array.isArray(values) ? values : []) {
    const name =
      typeof value === 'string'
        ? value.trim()
        : value && typeof value.name === 'string'
          ? value.name.trim()
          : '';
    if (!name || seenNames.has(name)) continue;

    airports.push(name);
    seenNames.add(name);
  }

  return airports;
}

function createRegionGroup(name, members) {
  return {
    name,
    type: 'url-test',
    url: TEST_URL,
    interval: TEST_INTERVAL,
    proxies: members,
  };
}

function splitByQuality(proxies) {
  const qualityProxies = new Map(
    QUALITY_KEYWORDS.map((quality) => [quality, []]),
  );
  const fallbackProxies = [];

  for (const proxy of proxies) {
    const text = String(proxy.name || '');
    const matchedQualities = QUALITY_KEYWORDS.filter((quality) =>
      containsKeyword(text, quality),
    );

    if (!matchedQualities.length) {
      fallbackProxies.push(proxy);
      continue;
    }

    for (const quality of matchedQualities) {
      qualityProxies.get(quality).push(proxy);
    }
  }

  return { fallbackProxies, qualityProxies };
}

function addRegionQualityGroups(
  groups,
  seenNames,
  proxies,
  handled,
  groupName,
  qualityGroupName,
) {
  for (const region of REGION_KEYWORDS) {
    const regionalProxies = proxies.filter(({ name }) =>
      matchesRegion(String(name || ''), region),
    );
    if (!regionalProxies.length) continue;

    for (const { name } of regionalProxies) handled.add(name);

    const { fallbackProxies, qualityProxies } =
      splitByQuality(regionalProxies);
    const hasQualityGroups = QUALITY_KEYWORDS.some(
      (quality) => qualityProxies.get(quality).length,
    );
    const addGroup = (name, members) => {
      if (!members.length || seenNames.has(name)) return;
      groups.push(
        createRegionGroup(
          name,
          members.map((proxy) => proxy.name),
        ),
      );
      seenNames.add(name);
    };

    addGroup(
      groupName(region),
      hasQualityGroups ? fallbackProxies : regionalProxies,
    );

    if (!hasQualityGroups) continue;
    for (const quality of QUALITY_KEYWORDS) {
      addGroup(
        qualityGroupName(region, quality),
        qualityProxies.get(quality),
      );
    }
  }
}

function buildAirportRegionGroups(
  groups,
  seenNames,
  proxies,
  airports,
  handled,
) {
  for (const airport of airports) {
    const airportProxies = proxies.filter(({ name }) =>
      containsKeyword(String(name || ''), airport),
    );
    if (!airportProxies.length) continue;

    addRegionQualityGroups(
      groups,
      seenNames,
      airportProxies,
      handled,
      (region) => `${region.flag}${airport}-${region.name}`,
      (region, quality) =>
        `${region.flag}${airport}-[${quality}]${region.name}`,
    );
  }
}

function buildRegionLayerGroups(groups, seenNames, proxies, handled) {
  addRegionQualityGroups(
    groups,
    seenNames,
    proxies,
    handled,
    (region) => `${region.flag}${region.name}`,
    (region, quality) => `${region.flag}[${quality}]${region.name}`,
  );
}

function buildQualityOnlyGroups(groups, seenNames, proxies, handled) {
  for (const quality of QUALITY_KEYWORDS) {
    const matches = proxies.filter(({ name }) =>
      containsKeyword(String(name || ''), quality),
    );
    if (!matches.length) continue;

    for (const { name } of matches) handled.add(name);
    const name = `[${quality}]`;
    if (seenNames.has(name)) continue;
    groups.push(
      createRegionGroup(
        name,
        matches.map((proxy) => proxy.name),
      ),
    );
    seenNames.add(name);
  }
}

function buildRegionGroups(proxies) {
  const groups = [];
  const seenNames = new Set();
  const handled = new Set();

  buildAirportRegionGroups(
    groups,
    seenNames,
    proxies,
    normalizeAirportNames(AIRPORT_KEYWORDS),
    handled,
  );

  const remainingAfterAirports = proxies.filter(
    ({ name }) => !handled.has(name),
  );
  buildRegionLayerGroups(
    groups,
    seenNames,
    remainingAfterAirports,
    handled,
  );

  const remainingAfterRegions = proxies.filter(
    ({ name }) => !handled.has(name),
  );
  buildQualityOnlyGroups(
    groups,
    seenNames,
    remainingAfterRegions,
    handled,
  );

  return groups;
}

function buildProxyGroups(proxies) {
  const proxyNames = proxies.map(({ name }) => name).filter(Boolean);
  const regionGroups = buildRegionGroups(proxies);
  const regionGroupNames = regionGroups.map(({ name }) => name);
  const commonMembers = [
    ENTRY_GROUP,
    DIRECT_GROUP,
    MANUAL_GROUP,
    'REJECT',
    ...regionGroupNames,
  ];

  const entryGroup = {
    name: ENTRY_GROUP,
    type: 'select',
    proxies: [DIRECT_GROUP, MANUAL_GROUP, 'REJECT', ...regionGroupNames],
    'default-selected': MANUAL_GROUP,
  };

  const directGroup = {
    name: DIRECT_GROUP,
    type: 'url-test',
    url: 'https://www.baidu.com',
    interval: TEST_INTERVAL,
    proxies: ['DIRECT'],
  };

  const manualGroup = {
    name: MANUAL_GROUP,
    type: 'select',
    proxies: proxyNames,
  };

  const policyGroups = POLICY_GROUP_NAMES.map((name) => ({
    name,
    type: 'select',
    proxies: [...commonMembers],
    'default-selected': DIRECT_DEFAULT_POLICIES.has(name)
      ? DIRECT_GROUP
      : ENTRY_GROUP,
  }));

  return [entryGroup, directGroup, manualGroup, ...regionGroups, ...policyGroups];
}

function yamlFlowString(value) {
  return JSON.stringify(String(value).replace(/\r?\n/g, ' '));
}

function yamlFlowList(values) {
  return `[${values.map(yamlFlowString).join(', ')}]`;
}

function formatProxyGroup(group) {
  const fields = [
    `name: ${yamlFlowString(group.name)}`,
    `type: ${group.type}`,
  ];

  if (group.url) fields.push(`url: ${yamlFlowString(group.url)}`);
  if (group.interval != null) fields.push(`interval: ${group.interval}`);
  if (Array.isArray(group.proxies)) {
    fields.push(`proxies: ${yamlFlowList(group.proxies)}`);
  }
  if (group['default-selected']) {
    fields.push(
      `default-selected: ${yamlFlowString(group['default-selected'])}`,
    );
  }

  return `  - { ${fields.join(', ')} }`;
}

function isTopLevelKey(line) {
  return /^[^\s#][^:]*\s*:/.test(line);
}

function replaceTopLevelSection(content, key, replacement) {
  const lines = String(content || '').replace(/\r\n?/g, '\n').split('\n');
  const escapedKey = escapeRegExp(key);
  const sectionPattern = new RegExp(
    `^(?:${escapedKey}|['"]${escapedKey}['"])\\s*:`,
  );
  const start = lines.findIndex((line) => sectionPattern.test(line));

  if (start === -1) {
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    const separator = lines.length ? [''] : [];
    lines.push(...separator, ...replacement.split('\n'));
    return lines.join('\n');
  }

  let end = start + 1;
  while (end < lines.length && !isTopLevelKey(lines[end])) end += 1;
  lines.splice(start, end - start, ...replacement.split('\n'));
  return lines.join('\n');
}

function renderMihomoConfig(content, config) {
  const proxies = Array.isArray(config && config.proxies)
    ? config.proxies.filter(
        (proxy) =>
          proxy &&
          typeof proxy === 'object' &&
          typeof proxy.name === 'string' &&
          proxy.name.trim(),
      )
    : [];
  const proxyGroups = buildProxyGroups(proxies);

  const groupsYaml = [
    'proxy-groups:',
    ...proxyGroups.map(formatProxyGroup),
  ].join('\n');

  const rulesYaml = ['rules:', ...RULES_YAML_LINES].join('\n');

  const withGroups = replaceTopLevelSection(
    content,
    'proxy-groups',
    groupsYaml,
  );
  return (
    replaceTopLevelSection(withGroups, 'rules', rulesYaml).replace(/\s*$/, '') +
    '\n'
  );
}

function applyMihomoOverride(content) {
  const config = ProxyUtils.yaml.safeLoad(content || '');
  return renderMihomoConfig(content, config || {});
}

function applyMihomoConfig(config) {
  const result = {
    ...(config && typeof config === 'object' ? config : {}),
  };
  const proxies = Array.isArray(result.proxies) ? result.proxies : [];

  result['proxy-groups'] = buildProxyGroups(
    proxies.filter(
      (proxy) =>
        proxy &&
        typeof proxy === 'object' &&
        typeof proxy.name === 'string' &&
        proxy.name.trim(),
    ),
  );
  result.rules = [...RULES];
  return result;
}

// FlClash uses main(config), while Sub-Store injects and expects $content.
const main =
  typeof $content === 'undefined'
    ? (config) => {
        return applyMihomoConfig(config);
      }
    : undefined;

// Sub-Store 的 mihomoConfig Script Operator 会注入 $content。
if (typeof $content !== 'undefined') {
  $content = applyMihomoOverride($content);
}
