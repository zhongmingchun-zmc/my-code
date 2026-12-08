/**
 * Mihomo Aggregated Config Init
 *
 * Version: 2.0.0
 * Runtime: Sub-Store
 *
 * 输入：完整 mihomo 配置 YAML 文本（如 mihomo_common_config_template.yaml）
 * 输出：同一份配置，仅重建 proxy-groups 与 rules；其余段落逐字保留
 *
 * 只保留三块逻辑：
 * 1. 地区节点组构建（机场 × 地区，老狗按 [精品] / [优选] / [经济] 拆分）
 * 2. 策略组构建（主分组、直连、手动选择、服务分流组）
 * 3. 分流规则构建
 *
 * proxy-groups 一律输出为单行 flow 风格：
 *   proxy-groups:
 *     - { name: 🇭🇰良心云-香港, type: url-test, proxies: [ 节点A ], url: '...', interval: 300 }
 *
 * Sub-Store 文件脚本：
 * 前置操作：从订阅添加节点（或直接把模板文件作为当前输入）
 * 当前操作：引用本 JavaScript 文件
 */

// =================================================
// 1. 可调参数
// =================================================

const testUrl = "https://www.gstatic.com/generate_204";
const directTestUrl = "https://www.baidu.com";
const interval = 300;

const proxyGroupName = "🚀 Proxy";
const directGroupName = "➡️直连";
const manualGroupName = "🎛️ 手动选择";

// 机场配置：useTier 为 true 时按 [精品]/[优选]/[经济] 拆分子组，regionOrder 决定该机场的地区组顺序
const airports = [
    {
        name: "良心云",
        useTier: false,
        regionOrder: [
            "香港", "日本", "新加坡", "台湾", "韩国",
            "美国", "英国", "德国", "加拿大", "荷兰", "菲律宾"
        ]
    },
    {
        name: "老狗",
        useTier: true,
        regionOrder: [
            "香港", "日本", "韩国", "新加坡", "台湾",
            "美国", "加拿大", "荷兰", "菲律宾", "英国", "德国"
        ]
    }
];

const airportMap = new Map(airports.map(airport => [airport.name, airport]));

const regionConfigs = [
    {name: "香港", flag: "🇭🇰", keywords: ["香港", "HK", "Hong Kong"]},
    {name: "日本", flag: "🇯🇵", keywords: ["日本", "JP", "Japan"]},
    {name: "韩国", flag: "🇰🇷", keywords: ["韩国", "韓國", "KR", "Korea", "South Korea", "Seoul", "首尔", "首爾"]},
    {name: "新加坡", flag: "🇸🇬", keywords: ["新加坡", "SG", "Singapore"]},
    {name: "菲律宾", flag: "🇵🇭", keywords: ["菲律宾", "菲律賓", "PH", "Philippines", "Manila", "马尼拉", "馬尼拉"]},
    {name: "台湾", flag: "🇹🇼", keywords: ["台湾", "台灣", "TW", "Taiwan"]},
    {name: "美国", flag: "🇺🇸", keywords: ["美国", "美國", "US", "United States"]},
    {name: "加拿大", flag: "🇨🇦", keywords: ["加拿大", "CA", "Canada", "Toronto", "Vancouver", "多伦多", "温哥华", "溫哥華"]},
    {name: "英国", flag: "🇬🇧", keywords: ["英国", "英國", "UK", "United Kingdom", "London"]},
    {name: "荷兰", flag: "🇳🇱", keywords: ["荷兰", "荷蘭", "NL", "Netherlands", "Holland", "Amsterdam", "阿姆斯特丹"]},
    {name: "德国", flag: "🇩🇪", keywords: ["德国", "德國", "DE", "Germany", "German", "Frankfurt", "法兰克福"]}
];

const tierOrder = ["精品", "优选", "经济"];

// 服务分流代理组；未填写 defaultSelected 时默认选中 🚀 Proxy
const serviceGroupConfigs = [
    {name: "🤖 AI"},
    {name: "▶️ YouTube"},
    {name: "🎵 TikTok", defaultSelected: proxyGroupName},
    {name: "🎬 Netflix", defaultSelected: proxyGroupName},
    {name: "🔎 Google"},
    {name: "🅾️ Oracle"},
    {name: "🐙 GitHub"},
    {name: "🍎 Apple-基础服务", defaultSelected: directGroupName},
    {name: "🍎 Apple-APNs", defaultSelected: proxyGroupName},
    {name: "🍎 Apple"},
    {name: "💻 Microsoft"},
    {name: "✈️ Telegram"},
    {name: "🐦 Twitter"},
    {name: "📘 Meta"},
    {name: "🎮 Steam-基础服务", defaultSelected: directGroupName},
    {name: "🎮 Steam"},
    {name: "🛍️ Ubisoft-商城"},
    {name: "🎮 Ubisoft", defaultSelected: directGroupName},
    {name: "🕹️ PlayStation-基础服务", defaultSelected: directGroupName},
    {name: "🕹️ PlayStation", defaultSelected: proxyGroupName},
    {name: "⏱️ SpeedTest", defaultSelected: directGroupName},
    {name: "🛰️ DNS与IP检测"},
    {name: "☁️ CDN", defaultSelected: proxyGroupName},
    {name: "🌐 国外", defaultSelected: proxyGroupName},
    {name: "🇨🇳 国内", defaultSelected: directGroupName},
    {name: "🐟 漏网之鱼", defaultSelected: proxyGroupName}
];

// =================================================
// 2. 关键词匹配
// =================================================

/**
 * 转义正则元字符
 * @param {string} value
 * @returns {string}
 */
function escapeRegExp(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * 把关键词编译成大小写不敏感的正则
 * 两三位英文代码要求单词边界，避免 US 命中 Russia
 * @param {string} keyword
 * @returns {RegExp}
 */
function buildKeywordRegex(keyword) {
    const normalized = String(keyword).trim().toLowerCase();
    const escaped = escapeRegExp(normalized);

    if (/^[a-z0-9]+$/.test(normalized) && normalized.length <= 3) {
        return new RegExp(`(^|[^a-z0-9])(${escaped})(?=$|[^a-z0-9])`, "i");
    }

    return new RegExp(escaped, "i");
}

const regionMatchers = regionConfigs.map(region => ({
    region: region,
    matchers: region.keywords.map(keyword => ({
        keyword: keyword,
        regex: buildKeywordRegex(keyword)
    }))
}));

/**
 * 找出节点名中最早出现的地区
 * @param {string} text 节点名（去掉机场前缀后的部分）
 * @returns {{region: Object, index: number}|null}
 */
function findRegion(text) {
    let best = null;

    for (const item of regionMatchers) {
        for (const matcher of item.matchers) {
            const match = matcher.regex.exec(text);

            if (!match) {
                continue;
            }

            const leadingLength = match[1] ? match[1].length : 0;
            const index = match.index + leadingLength;

            if (!best || index < best.index) {
                best = {region: item.region, index: index};
            }
        }
    }

    return best;
}

/**
 * 拆出「机场 | 其余名称」结构；机场名不在配置里返回 null
 * @param {string} nodeName
 * @returns {{airport: Object, suffix: string}|null}
 */
function splitAirportName(nodeName) {
    const separatorIndex = nodeName.indexOf("|");

    if (separatorIndex < 0) {
        return null;
    }

    const airportName = nodeName.slice(0, separatorIndex).trim();

    if (!airportMap.has(airportName)) {
        return null;
    }

    return {
        airport: airportMap.get(airportName),
        suffix: nodeName.slice(separatorIndex + 1).trim()
    };
}

/**
 * 提取地区之前的 [精品] 等等级标记
 * @param {string} textBeforeRegion
 * @returns {string}
 */
function extractTier(textBeforeRegion) {
    const match = textBeforeRegion.match(/\s*((?:\[[^\]]+\]\s*)+)$/u);

    return match ? match[1].replace(/\s+/g, "") : "";
}

/**
 * 等级排序键：精品 → 优选 → 经济 → 其他
 * @param {string} tier
 * @returns {string}
 */
function tierSortKey(tier) {
    const labels = [...tier.matchAll(/\[([^\]]+)\]/g)].map(match => match[1]);
    const firstLabel = labels.length > 0 ? labels[0] : "";
    const index = tierOrder.indexOf(firstLabel);

    return index >= 0 ? `${String(index).padStart(2, "0")}-${tier}` : `99-${tier}`;
}

/**
 * 生成地区分组名
 * @param {Object} airport 机场配置
 * @param {Object} region 地区配置
 * @param {string} tier 等级标记
 * @returns {string}
 */
function buildGroupName(airport, region, tier) {
    const regionLabel = airport.useTier ? `${tier}${region.name}` : region.name;

    return `${region.flag}${airport.name}-${regionLabel}`;
}

// =================================================
// 3. 地区节点组构建
// =================================================

/**
 * 按机场 / 地区 / 等级分桶并排序，生成 url-test 地区组
 * 顺序：机场声明顺序 → 机场 regionOrder → 等级顺序
 * @param {Array} proxies 节点列表
 * @returns {{groups: Object[], nodeNames: string[]}}
 */
function buildRegionGroups(proxies) {
    const nodeNames = [];
    const groupBuckets = new Map();

    for (const proxy of proxies) {
        if (!proxy || typeof proxy !== "object") {
            continue;
        }

        const name = typeof proxy.name === "string" ? proxy.name.trim() : "";

        if (!name) {
            continue;
        }

        nodeNames.push(name);

        const airportInfo = splitAirportName(name);

        if (!airportInfo) {
            continue;
        }

        const regionMatch = findRegion(airportInfo.suffix);

        // 「剩余流量」「套餐到期」等信息节点不进入地区组
        if (!regionMatch) {
            continue;
        }

        const tier = airportInfo.airport.useTier
            ? extractTier(airportInfo.suffix.slice(0, regionMatch.index))
            : "";
        const bucketKey = [airportInfo.airport.name, regionMatch.region.name, tier].join("|");

        if (!groupBuckets.has(bucketKey)) {
            groupBuckets.set(bucketKey, {
                airport: airportInfo.airport,
                region: regionMatch.region,
                tier: tier,
                groupName: buildGroupName(airportInfo.airport, regionMatch.region, tier),
                nodeNames: []
            });
        }

        groupBuckets.get(bucketKey).nodeNames.push(name);
    }

    const airportOrder = new Map(airports.map((airport, index) => [airport.name, index]));
    const regionOrderByAirport = new Map(
        airports.map(airport => [airport.name, new Map(airport.regionOrder.map((name, index) => [name, index]))])
    );

    const regionSortIndex = (bucket) => {
        const order = regionOrderByAirport.get(bucket.airport.name);
        const index = order ? order.get(bucket.region.name) : undefined;

        return index === undefined ? regionConfigs.length : index;
    };

    const buckets = [...groupBuckets.values()].sort((left, right) => {
        const airportDiff = airportOrder.get(left.airport.name) - airportOrder.get(right.airport.name);

        if (airportDiff !== 0) {
            return airportDiff;
        }

        const regionDiff = regionSortIndex(left) - regionSortIndex(right);

        return regionDiff !== 0
            ? regionDiff
            : tierSortKey(left.tier).localeCompare(tierSortKey(right.tier));
    });

    const groups = buckets.map(bucket => ({
        name: bucket.groupName,
        type: "url-test",
        proxies: bucket.nodeNames,
        url: testUrl,
        interval: interval
    }));

    return {groups: groups, nodeNames: nodeNames};
}

// =================================================
// 4. 策略组构建
// =================================================

/**
 * 构建直连、手动选择、主分组与服务分流组
 * @param {string[]} nodeNames 全部节点名
 * @param {Object[]} regionGroups 地区组
 * @returns {Object[]} 完整代理组列表
 */
function buildProxyGroups(nodeNames, regionGroups) {
    const regionNames = regionGroups.map(group => group.name);

    const directGroup = {
        name: directGroupName,
        type: "url-test",
        proxies: ["DIRECT"],
        url: directTestUrl,
        interval: interval
    };

    const manualGroup = {
        name: manualGroupName,
        type: "select",
        proxies: nodeNames.length > 0 ? [...nodeNames] : ["DIRECT"]
    };

    const proxyGroup = {
        name: proxyGroupName,
        type: "select",
        proxies: [directGroupName, manualGroupName, "REJECT", ...regionNames],
        "default-selected": regionNames[0] || manualGroupName
    };

    const commonProxies = [proxyGroupName, directGroupName, manualGroupName, "REJECT", ...regionNames];

    const serviceGroups = serviceGroupConfigs.map(item => {
        const defaultSelected = item.defaultSelected || proxyGroupName;

        return {
            name: item.name,
            type: "select",
            proxies: [defaultSelected, ...commonProxies.filter(name => name !== defaultSelected)],
            "default-selected": defaultSelected
        };
    });

    return [proxyGroup, directGroup, manualGroup, ...regionGroups, ...serviceGroups];
}

// =================================================
// 5. 分流规则构建
// =================================================

const rules = [

    "DOMAIN-SUFFIX,corp.kuaishou.com,DIRECT",
    "DOMAIN-SUFFIX,prt.kuaishou.com,DIRECT",
    "DOMAIN-SUFFIX,staging.kuaishou.com,DIRECT",
    "DOMAIN-SUFFIX,kwaitalk.com,DIRECT",
    "DOMAIN-SUFFIX,gifshow.com,DIRECT",
    "DOMAIN-SUFFIX,qingque.cn,DIRECT",

    "IP-CIDR,10.0.0.0/8,DIRECT,no-resolve",
    "IP-CIDR,172.16.0.0/12,DIRECT,no-resolve",

    "GEOSITE,private,DIRECT",

    "GEOSITE,category-ai-!cn,🤖 AI",

    "GEOSITE,youtube,▶️ YouTube",

    "GEOSITE,tiktok,🎵 TikTok",

    "GEOSITE,netflix,🎬 Netflix",
    "GEOIP,netflix,🎬 Netflix,no-resolve",

    "GEOSITE,google,🔎 Google",
    "GEOIP,google,🔎 Google,no-resolve",

    "GEOSITE,oracle,🅾️ Oracle",

    "GEOSITE,github,🐙 GitHub",

    "DOMAIN-SUFFIX,push.apple.com,🍎 Apple-APNs",
    "DOMAIN-SUFFIX,push-apple.com,🍎 Apple-APNs",
    "DOMAIN-SUFFIX,courier-push-apple.com,🍎 Apple-APNs",
    "DOMAIN-SUFFIX,courier-push-apple.com.akadns.net,🍎 Apple-APNs",

    "DOMAIN-SUFFIX,apple.com.cn,🍎 Apple-基础服务",
    "DOMAIN-SUFFIX,cdn-apple.com,🍎 Apple-基础服务",
    "DOMAIN-SUFFIX,icloud.com.cn,🍎 Apple-基础服务",
    "DOMAIN-SUFFIX,icloud-content.com.cn,🍎 Apple-基础服务",
    "DOMAIN-SUFFIX,icloud.net.cn,🍎 Apple-基础服务",
    "DOMAIN-SUFFIX,time.apple.com,🍎 Apple-基础服务",
    "DOMAIN-SUFFIX,time-macos.apple.com,🍎 Apple-基础服务",
    "DOMAIN-KEYWORD,iosapps,🍎 Apple-基础服务",

    "DOMAIN-KEYWORD,apple,🍎 Apple",

    "GEOSITE,microsoft,💻 Microsoft",

    "GEOSITE,telegram,✈️ Telegram",
    "GEOIP,telegram,✈️ Telegram,no-resolve",
    "IP-CIDR,91.105.192.0/23,✈️ Telegram,no-resolve",
    "IP-CIDR,91.108.4.0/22,✈️ Telegram,no-resolve",
    "IP-CIDR,91.108.8.0/22,✈️ Telegram,no-resolve",
    "IP-CIDR,91.108.12.0/22,✈️ Telegram,no-resolve",
    "IP-CIDR,91.108.16.0/22,✈️ Telegram,no-resolve",
    "IP-CIDR,91.108.20.0/22,✈️ Telegram,no-resolve",
    "IP-CIDR,91.108.56.0/22,✈️ Telegram,no-resolve",
    "IP-CIDR,149.154.160.0/20,✈️ Telegram,no-resolve",
    "IP-CIDR,185.76.151.0/24,✈️ Telegram,no-resolve",
    "IP-CIDR6,2001:67c:4e8::/48,✈️ Telegram,no-resolve",
    "IP-CIDR6,2001:b28:f23c::/48,✈️ Telegram,no-resolve",
    "IP-CIDR6,2001:b28:f23d::/48,✈️ Telegram,no-resolve",
    "IP-CIDR6,2001:b28:f23f::/48,✈️ Telegram,no-resolve",
    "IP-CIDR6,2a0a:f280::/32,✈️ Telegram,no-resolve",

    "GEOSITE,twitter,🐦 Twitter",
    "GEOIP,twitter,🐦 Twitter,no-resolve",

    "GEOSITE,meta,📘 Meta",
    "GEOIP,facebook,📘 Meta,no-resolve",

    "DOMAIN,steamcdn-a.akamaihd.net,🎮 Steam-基础服务",
    "DOMAIN-SUFFIX,steamcontent.com,🎮 Steam-基础服务",
    "DOMAIN-SUFFIX,steamserver.net,🎮 Steam-基础服务",
    "DOMAIN-SUFFIX,oss-accelerate.aliyuncs.com,🎮 Steam-基础服务",

    "DOMAIN-KEYWORD,steam,🎮 Steam",

    "DOMAIN,store.ubi.com,🛍️ Ubisoft-商城",
    "DOMAIN,store.ubisoft.com,🛍️ Ubisoft-商城",
    "DOMAIN,store-sessions.ecom.ubi.com,🛍️ Ubisoft-商城",
    "DOMAIN-KEYWORD,uplay-savegames,🛍️ Ubisoft-商城",

    "DOMAIN-KEYWORD,ubi,🎮 Ubisoft",
    "DOMAIN-KEYWORD,ubisoft,🎮 Ubisoft",

    "DOMAIN,ena.net.playstation.net,🕹️ PlayStation-基础服务",

    "DOMAIN-SUFFIX,stun.playstation.net,🕹️ PlayStation-基础服务",

    "DOMAIN-KEYWORD,playstation,🕹️ PlayStation",

    "GEOSITE,speedtest,⏱️ SpeedTest",
    "DOMAIN-KEYWORD,speedtest,⏱️ SpeedTest",

    "DOMAIN-SUFFIX,browserleaks.com,🛰️ DNS与IP检测",
    "DOMAIN-SUFFIX,browserleaks.org,🛰️ DNS与IP检测",
    "DOMAIN-KEYWORD,browserleaks,🛰️ DNS与IP检测",
    "DOMAIN-SUFFIX,dnsleaktest.com,🛰️ DNS与IP检测",
    "DOMAIN-SUFFIX,dnsleak.com,🛰️ DNS与IP检测",
    "DOMAIN-SUFFIX,ipleak.net,🛰️ DNS与IP检测",
    "DOMAIN-SUFFIX,whoer.net,🛰️ DNS与IP检测",
    "DOMAIN-SUFFIX,dnscheck.tools,🛰️ DNS与IP检测",

    "DOMAIN-SUFFIX,ip.sb,🛰️ DNS与IP检测",
    "DOMAIN-SUFFIX,ipwho.is,🛰️ DNS与IP检测",
    "DOMAIN-SUFFIX,ipapi.is,🛰️ DNS与IP检测",

    "DOMAIN-SUFFIX,akamai.net,☁️ CDN",
    "DOMAIN-SUFFIX,akamaihd.net,☁️ CDN",
    "DOMAIN-SUFFIX,akamaized.net,☁️ CDN",
    "DOMAIN-SUFFIX,akamaiedge.net,☁️ CDN",
    "DOMAIN-SUFFIX,edgekey.net,☁️ CDN",
    "DOMAIN-SUFFIX,edgesuite.net,☁️ CDN",
    "DOMAIN-SUFFIX,cloudflare.com,☁️ CDN",
    "DOMAIN-SUFFIX,cloudflare.net,☁️ CDN",
    "DOMAIN-SUFFIX,cloudfront.net,☁️ CDN",
    "DOMAIN-SUFFIX,fastly.net,☁️ CDN",
    "DOMAIN-SUFFIX,fastlylb.net,☁️ CDN",
    "DOMAIN-SUFFIX,jsdelivr.net,☁️ CDN",
    "DOMAIN-SUFFIX,unpkg.com,☁️ CDN",
    "DOMAIN-SUFFIX,bunnycdn.com,☁️ CDN",
    "DOMAIN-SUFFIX,bunny.net,☁️ CDN",
    "DOMAIN-SUFFIX,b-cdn.net,☁️ CDN",
    "DOMAIN-SUFFIX,azureedge.net,☁️ CDN",
    "DOMAIN-SUFFIX,msecnd.net,☁️ CDN",
    "DOMAIN-SUFFIX,cloudinary.com,☁️ CDN",
    "DOMAIN-SUFFIX,imgix.net,☁️ CDN",
    "DOMAIN-SUFFIX,kxcdn.com,☁️ CDN",
    "DOMAIN-SUFFIX,stackpathdns.com,☁️ CDN",
    "DOMAIN-SUFFIX,stackpathcdn.com,☁️ CDN",
    "DOMAIN-SUFFIX,bootstrapcdn.com,☁️ CDN",
    "DOMAIN-SUFFIX,incapsula.com,☁️ CDN",
    "DOMAIN-SUFFIX,impervadns.net,☁️ CDN",
    "DOMAIN-SUFFIX,sucuri.net,☁️ CDN",
    "DOMAIN-SUFFIX,netlify.app,☁️ CDN",
    "DOMAIN-SUFFIX,netlify.com,☁️ CDN",
    "DOMAIN-SUFFIX,vercel.app,☁️ CDN",
    "DOMAIN-SUFFIX,vercel.com,☁️ CDN",
    "DOMAIN-SUFFIX,now.sh,☁️ CDN",
    "DOMAIN-SUFFIX,cdn77.org,☁️ CDN",
    "DOMAIN-SUFFIX,hwcdn.net,☁️ CDN",

    "GEOSITE,geolocation-!cn,🌐 国外",

    "GEOSITE,cn,🇨🇳 国内",
    "GEOIP,CN,🇨🇳 国内,no-resolve",

    "MATCH,🐟 漏网之鱼"
];

// =================================================
// 6. YAML 渲染
// =================================================

/**
 * 解析 YAML / JSON 文本，自动适配宿主提供的解析器
 * @param {string} text
 * @returns {*}
 */
function parseYaml(text) {
    const adapters = [
        typeof ProxyUtils !== "undefined" && ProxyUtils ? ProxyUtils.yaml : null,
        typeof YAML !== "undefined" ? YAML : null
    ];

    for (const adapter of adapters) {
        if (!adapter) {
            continue;
        }

        const load = adapter.safeLoad || adapter.load || adapter.parse;

        if (typeof load === "function") {
            return load.call(adapter, text);
        }
    }

    throw new Error("[Mihomo Aggregated Init] 当前运行环境缺少 YAML 解析器");
}

/**
 * 序列化行内 flow 标量，仅在必要时加单引号
 * @param {*} value
 * @returns {string}
 */
function formatScalar(value) {
    if (value === null) {
        return "null";
    }

    if (typeof value !== "string") {
        return String(value);
    }

    const needsQuotes =
        value === "" ||
        /^\s|\s$/.test(value) ||
        /[\n\r\t]/.test(value) ||
        /[,:\[\]{}#&*!|>'"%@`]/.test(value) ||
        /^[-?:]/.test(value) ||
        /^(?:null|~|true|false|yes|no|on|off)$/i.test(value) ||
        /^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(value);

    return needsQuotes ? `'${value.replace(/'/g, "''")}'` : value;
}

/**
 * 把一个代理组渲染成单行 flow 风格
 * @param {Object} group 代理组
 * @returns {string}
 */
function formatGroupLine(group) {
    const fields = Object.entries(group)
        .filter(([, value]) => value !== undefined)
        .map(([key, value]) => {
            const rendered = Array.isArray(value)
                ? `[ ${value.map(formatScalar).join(", ")} ]`
                : formatScalar(value);

            return `${key}: ${rendered}`;
        });

    return `  - { ${fields.join(", ")} }`;
}

/**
 * 替换顶层段落；段落缺失时追加到文件末尾
 * @param {string} source YAML 文本
 * @param {string} key 段落名
 * @param {string[]} replacementLines 新段落行（含段落名）
 * @returns {string}
 */
function replaceTopLevelSection(source, key, replacementLines) {
    const lines = String(source).replace(/\r\n?/g, "\n").split("\n");
    const header = new RegExp(`^${key}:\\s*(?:#.*)?$`);
    const start = lines.findIndex((line) => header.test(line));

    if (start < 0) {
        // 兼容 `key: []` 这类单行内联写法，避免追加出重复的顶层键
        const inline = lines.findIndex((line) => new RegExp(`^${key}\\s*:`).test(line));

        if (inline >= 0) {
            return [
                ...lines.slice(0, inline),
                ...replacementLines,
                ...lines.slice(inline + 1)
            ].join("\n");
        }

        return `${lines.join("\n").trimEnd()}\n\n${replacementLines.join("\n")}\n`;
    }

    let end = start + 1;

    while (end < lines.length) {
        const line = lines[end];

        if (/^\s/.test(line) || /^\s*(?:#.*)?$/.test(line)) {
            end += 1;
            continue;
        }

        break;
    }

    return [...lines.slice(0, start), ...replacementLines, "", ...lines.slice(end)].join("\n");
}

/**
 * 在输入模板上替换 proxy-groups 与 rules，其余内容逐字保留
 * @param {string} templateText 模板 YAML 文本
 * @param {Array} proxies 节点列表
 * @returns {string} 完整配置 YAML
 */
function renderConfig(templateText, proxies) {
    const {groups: regionGroups, nodeNames} = buildRegionGroups(proxies);
    const proxyGroups = buildProxyGroups(nodeNames, regionGroups);

    const groupLines = proxyGroups.length > 0
        ? ["proxy-groups:", ...proxyGroups.map(formatGroupLine)]
        : ["proxy-groups: []"];
    const ruleLines = rules.length > 0
        ? ["rules:", ...rules.map(rule => `  - ${rule}`)]
        : ["rules: []"];

    let output = String(templateText).replace(/^﻿/, "");
    output = replaceTopLevelSection(output, "proxy-groups", groupLines);
    output = replaceTopLevelSection(output, "rules", ruleLines);

    return `${output.trimEnd()}\n`;
}

/**
 * 是否为普通对象
 * @param {*} value
 * @returns {boolean}
 */
function isPlainObject(value) {
    return !!value && typeof value === "object" && !Array.isArray(value);
}

/**
 * 序列化行内 flow 值（支持嵌套对象 / 数组），用于单行输出节点
 * @param {*} value
 * @returns {string}
 */
function formatInlineValue(value) {
    if (value === null) {
        return "null";
    }

    if (Array.isArray(value)) {
        return value.length > 0 ? `[ ${value.map(formatInlineValue).join(", ")} ]` : "[ ]";
    }

    if (isPlainObject(value)) {
        const entries = Object.entries(value).filter(([, item]) => item !== undefined);

        return entries.length > 0
            ? `{ ${entries.map(([key, item]) => `${formatKey(key)}: ${formatInlineValue(item)}`).join(", ")} }`
            : "{ }";
    }

    return formatScalar(value);
}

/**
 * 序列化行内 flow 的键
 * @param {string} key
 * @returns {string}
 */
function formatKey(key) {
    const text = String(key);

    return /^[A-Za-z_][A-Za-z0-9_-]*$/.test(text) ? text : `'${text.replace(/'/g, "''")}'`;
}

/**
 * 把一个节点渲染成单行 flow 风格
 * @param {Object} proxy 节点
 * @returns {string}
 */
function formatProxyLine(proxy) {
    const entries = Object.entries(proxy).filter(([, value]) => value !== undefined);

    return `  - { ${entries.map(([key, value]) => `${formatKey(key)}: ${formatInlineValue(value)}`).join(", ")} }`;
}

// =================================================
// 7. Sub-Store 入口
// =================================================

/**
 * 收集全部输入文本：$content 与 $files
 * @returns {string[]}
 */
function collectInputs() {
    const inputs = [];

    if (typeof $content === "string" && $content.trim()) {
        inputs.push($content);
    }

    if (typeof $files !== "undefined" && Array.isArray($files)) {
        for (const file of $files) {
            const text = typeof file === "string" ? file : file && typeof file.content === "string" ? file.content : "";

            if (text.trim() && !inputs.includes(text)) {
                inputs.push(text);
            }
        }
    }

    return inputs;
}

/**
 * 判断解析结果是否是一份完整配置（而不是纯节点列表）
 * @param {Object} value
 * @returns {boolean}
 */
function isConfigObject(value) {
    return isPlainObject(value) &&
        ["proxy-groups", "rules", "dns", "mixed-port"].some(key => key in value);
}

const inputs = collectInputs();

if (inputs.length === 0) {
    throw new Error("[Mihomo Aggregated Init] 未获取到输入内容，请检查前置操作");
}

let templateText = "";
let templateProxies = [];
const nodeSources = [];

for (const text of inputs) {
    let parsed;

    try {
        parsed = parseYaml(text);
    } catch (error) {
        throw new Error(`[Mihomo Aggregated Init] YAML 解析失败：${error.message}`);
    }

    if (Array.isArray(parsed)) {
        nodeSources.push(parsed.filter(isPlainObject));
        continue;
    }

    if (!isPlainObject(parsed)) {
        continue;
    }

    if (isConfigObject(parsed)) {
        if (!templateText) {
            templateText = text;
            templateProxies = Array.isArray(parsed.proxies) ? parsed.proxies.filter(isPlainObject) : [];
        }

        continue;
    }

    if (Array.isArray(parsed.proxies)) {
        nodeSources.push(parsed.proxies.filter(isPlainObject));
    }
}

if (!templateText) {
    throw new Error(
        "[Mihomo Aggregated Init] 未找到配置模板输入，" +
        "请把 mihomo_common_config_template.yaml 作为前置文件传入（$content 或 $files）",
    );
}

// 合并节点：模板自带节点 + 其他输入里的节点（按名称去重，保持顺序）
const mergedProxies = [];
const seenProxyNames = new Set();

for (const proxy of templateProxies.concat(...nodeSources)) {
    const name = typeof proxy.name === "string" ? proxy.name.trim() : "";

    if (!name || seenProxyNames.has(name)) {
        continue;
    }

    seenProxyNames.add(name);
    mergedProxies.push(proxy);
}

// 存在独立节点输入，或模板没有 proxies 段时，把合并后的节点写入模板
const hasProxiesSection = /^proxies:\s*(?:#.*)?$/m.test(templateText);
let baseText = templateText;

if (nodeSources.length > 0 || (!hasProxiesSection && mergedProxies.length > 0)) {
    baseText = replaceTopLevelSection(baseText, "proxies", [
        "proxies:",
        ...mergedProxies.map(formatProxyLine),
    ]);
}

const result = renderConfig(baseText, mergedProxies);

$content = result;

console.log("[Mihomo Aggregated Init] 配置生成成功");
console.log(`[Mihomo Aggregated Init] 节点数量：${mergedProxies.length}`);
console.log(`[Mihomo Aggregated Init] 策略组数量：${(result.match(/^  - \{ name:/gm) || []).length}`);
console.log(`[Mihomo Aggregated Init] 规则数量：${rules.length}`);
