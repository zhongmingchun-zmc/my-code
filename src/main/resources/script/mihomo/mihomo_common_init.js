/**
 * Sub-Store · Mihomo configuration override
 *
 * 使用方式：
 * 1. 在 Sub-Store 中新建或编辑 mihomoConfig 文件。
 * 2. 添加 “Script Operator”，模式选择 “Script”。
 * 3. 粘贴本脚本并保存。
 *
 * 脚本从 Sub-Store 注入的 $content 读取完整 Mihomo YAML，
 * 重写 proxy-groups 和 rules 后再写回 $content。
 */

const AIRPORT_KEYWORDS = [
  { name: '良心云'},
  { name: '老狗', quality: ['精品', '优选', '经济'] },
];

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
DOMAIN-SUFFIX,push-apple.com.akadns.net,🍎 Apple APNs
DOMAIN-SUFFIX,courier-push-apple.com,🍎 Apple APNs
DOMAIN-SUFFIX,courier-push-apple.com.akadns.net,🍎 Apple APNs
DOMAIN,init.ess.apple.com,🍎 Apple APNs
DOMAIN,init-p01md.apple.com,🍎 Apple APNs

# 云上贵州
DOMAIN-SUFFIX,appleicloud.cn,🍎 Apple CN
DOMAIN-SUFFIX,apple-icloud.cn,🍎 Apple CN
DOMAIN-SUFFIX,icloudapple.cn,🍎 Apple CN
DOMAIN-SUFFIX,icloud-apple.cn,🍎 Apple CN
DOMAIN-SUFFIX,icloud.com.cn,🍎 Apple CN
DOMAIN-SUFFIX,icloud-content.com.cn,🍎 Apple CN
DOMAIN-SUFFIX,icloud.net.cn,🍎 Apple CN

# Apple Music
GEOSITE,apple-music,🍎 Apple CN

# App Store
DOMAIN-SUFFIX,apps.apple.com,🍎 Apple CN
DOMAIN-SUFFIX,itunes.apple.com,🍎 Apple CN
DOMAIN-SUFFIX,itunes-apple.com.akadns.net,🍎 Apple CN
DOMAIN-SUFFIX,mzstatic.com,🍎 Apple CN
DOMAIN-SUFFIX,appsto.re,🍎 Apple CN
DOMAIN-SUFFIX,asto.re,🍎 Apple CN
DOMAIN,iosapps.itunes.g.aaplimg.com,🍎 Apple CN
DOMAIN,osxapps.itunes.g.aaplimg.com,🍎 Apple CN

# 系统更新, 系统镜像下载
GEOSITE,apple-update,🍎 Apple CN
DOMAIN-SUFFIX,swcatalog.apple.com,🍎 Apple CN
DOMAIN-SUFFIX,adcdownload.apple.com,🍎 Apple CN
DOMAIN,configuration.apple.com.akadns.net,🍎 Apple CN
DOMAIN,mesu-cdn.apple.com.akadns.net,🍎 Apple CN
DOMAIN,mesu-china.apple.com.akadns.net,🍎 Apple CN
DOMAIN,swscan-cdn.apple.com.akadns.net,🍎 Apple CN
DOMAIN,swcdn.g.aaplimg.com,🍎 Apple CN
DOMAIN,swdist.apple.com.akadns.net,🍎 Apple CN
DOMAIN,swcatalog-cdn.apple.com.akadns.net,🍎 Apple CN
DOMAIN,updates-http.cdn-apple.com.akadns.net,🍎 Apple CN
DOMAIN,appldnld.g.aaplimg.com,🍎 Apple CN
DOMAIN,oscdn.origin-apple.com.akadns.net,🍎 Apple CN
DOMAIN,adcdownload.apple.com.akadns.net,🍎 Apple CN

# Apple Store 零售
DOMAIN-SUFFIX,store.apple.com,🍎 Apple
DOMAIN-SUFFIX,storeimages.apple.com,🍎 Apple
DOMAIN-SUFFIX,store.storeimages.cdn-apple.com,🍎 Apple
DOMAIN-SUFFIX,store.apple.com.edgekey.net,🍎 Apple
DOMAIN,store.apple.com.edgekey.net.globalredir.akadns.net,🍎 Apple
DOMAIN,store.storeimages.apple.com.akadns.net,🍎 Apple
DOMAIN,www.apple.com,🍎 Apple

# Apple 账号
DOMAIN-SUFFIX,appleid.apple.com,🍎 Apple
DOMAIN-SUFFIX,idmsa.apple.com,🍎 Apple
DOMAIN-SUFFIX,account.apple.com,🍎 Apple
DOMAIN,appleid.cdn-apple.com,🍎 Apple

# Apple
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

const RULES_YAML_LINES = RULES_TEXT.trim()
  .split(/\r?\n/)
  .map((rule) => rule.trim())
  .filter(Boolean)
  .map((rule) => (rule.startsWith('#') ? `  ${rule}` : `  - ${rule}`));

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

function normalizeKeywordList(value) {
  const values = Array.isArray(value) ? value : [value];
  const keywords = [];
  const seen = new Set();

  for (const entry of values) {
    if (typeof entry !== 'string') continue;

    const keyword = entry.trim();
    if (!keyword || seen.has(keyword)) continue;

    seen.add(keyword);
    keywords.push(keyword);
  }

  return keywords;
}

function normalizeAirports(values) {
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

    airports.push({
      name,
      quality: normalizeKeywordList(value && value.quality),
    });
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

function buildAirportRegionGroups(proxies, airports) {
  const groups = [];
  const seenNames = new Set();

  for (const airport of airports) {
    for (const region of REGION_KEYWORDS) {
      const regionalProxies = proxies.filter(({ name }) => {
        const text = String(name || '');
        return (
          containsKeyword(text, airport.name) && matchesRegion(text, region)
        );
      });
      if (!regionalProxies.length) continue;

      const fallbackMembers = [];
      const qualityMembers = new Map(
        airport.quality.map((quality) => [quality, []]),
      );

      for (const { name } of regionalProxies) {
        const text = String(name || '');
        const matchedQualities = airport.quality.filter((quality) =>
          containsKeyword(text, quality),
        );

        if (!matchedQualities.length) {
          fallbackMembers.push(name);
          continue;
        }

        for (const quality of matchedQualities) {
          qualityMembers.get(quality).push(name);
        }
      }

      const addGroup = (name, members) => {
        if (!members.length || seenNames.has(name)) return;
        groups.push(createRegionGroup(name, members));
        seenNames.add(name);
      };

      addGroup(
        `${region.flag}${airport.name}-${region.name}`,
        fallbackMembers,
      );

      for (const quality of airport.quality) {
        addGroup(
          `${region.flag}${airport.name}-[${quality}]${region.name}`,
          qualityMembers.get(quality),
        );
      }
    }
  }

  return groups;
}

function buildRegionOnlyGroups(proxies) {
  return REGION_KEYWORDS.flatMap((region) => {
    const members = proxies
      .filter(({ name }) => matchesRegion(String(name || ''), region))
      .map(({ name }) => name);

    if (!members.length) return [];
    return [createRegionGroup(`${region.flag}${region.name}`, members)];
  });
}

function buildRegionGroups(proxies) {
  const airports = normalizeAirports(AIRPORT_KEYWORDS);

  return airports.length
    ? buildAirportRegionGroups(proxies, airports)
    : buildRegionOnlyGroups(proxies);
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

// Sub-Store 的 mihomoConfig Script Operator 会注入 $content。
if (typeof $content !== 'undefined') {
  $content = applyMihomoOverride($content);
}
