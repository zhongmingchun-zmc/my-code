// mihomo 配置精简重建脚本（Sub-Store 专用）
//
// 输入：Sub-Store 文件对象 { $content }，或完整配置 YAML 文本
// 输出：同类型结果，只重建 proxy-groups 与 rules，其余段落（proxies / dns / 通用设置）原样保留
// 代理组输出为单行 flow 风格：
//   proxy-groups:
//     - { name: 🇭🇰 良心云-香港, type: url-test, proxies: [ 节点A, 节点B ], url: '...', interval: 300, tolerance: 50 }

// =================================================
// 1. 可调参数
// =================================================

// 机场名称关键词
const airportKeywords = ["良心云", "老狗"];

// 国家 / 地区关键词
const regionConfigs = [
    {name: "香港", flag: "🇭🇰", keywords: ["香港", "HK", "Hong Kong"]},
    {name: "日本", flag: "🇯🇵", keywords: ["日本", "JP", "Japan", "Tokyo", "东京"]},
    {name: "韩国", flag: "🇰🇷", keywords: ["韩国", "KR", "Korea", "首尔"]},
    {name: "新加坡", flag: "🇸🇬", keywords: ["新加坡", "SG", "Singapore"]},
    {name: "台湾", flag: "🇹🇼", keywords: ["台湾", "台灣", "TW", "Taiwan"]},
    {name: "美国", flag: "🇺🇸", keywords: ["美国", "美國", "US", "United States", "America"]},
    {name: "加拿大", flag: "🇨🇦", keywords: ["加拿大", "CA", "Canada"]},
    {name: "英国", flag: "🇬🇧", keywords: ["英国", "英國", "UK", "London", "伦敦"]},
];

// 地区排序优先级：地区组顺序与手动选择里的节点顺序都按此排列，未列出的地区排在最后
const regionPriority = ["香港", "日本", "新加坡", "美国", "台湾"];

const testUrl = "https://www.gstatic.com/generate_204";
const testInterval = 300;
const testTolerance = 50;

const proxyGroupName = "🚀 Proxy";
const directGroupName = "➡️直连";
const manualGroupName = "🎛️ 手动选择";

// 服务策略组；defaultSelected 为 "proxy" 时默认选中 🚀 Proxy，为 "direct" 时默认直连
const serviceGroupConfigs = [
    {name: "🤖 AI", defaultSelected: "proxy"},
    {name: "🌐 国外", defaultSelected: "proxy"},
    {name: "🇨🇳 国内", defaultSelected: "direct"},
    {name: "🐟 漏网之鱼", defaultSelected: "proxy"},
];

const rules = [
    // AI
    "GEOSITE,category-ai-!cn,🤖 AI",
    // Apple
    "DOMAIN-SUFFIX,apple.com.cn,DIRECT",
    "DOMAIN-SUFFIX,cdn-apple.com,DIRECT",
    "DOMAIN-SUFFIX,icloud.com.cn,DIRECT",
    "DOMAIN-SUFFIX,icloud-content.com.cn,DIRECT",
    "DOMAIN-SUFFIX,icloud.net.cn,DIRECT",
    "DOMAIN-SUFFIX,time.apple.com,DIRECT",
    "DOMAIN-SUFFIX,time-macos.apple.com,DIRECT",
    "DOMAIN-KEYWORD,iosapps,DIRECT",
    // 国外
    "GEOSITE,geolocation-!cn,🌐 国外",
    // 国内
    "GEOSITE,cn,🇨🇳 国内",
    "GEOIP,CN,🇨🇳 国内,no-resolve",
    // 最终兜底
    "MATCH,🐟 漏网之鱼",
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
 * 两三位英文代码要求前后不紧邻字母，避免 US 命中 Russia
 * @param {string} keyword
 * @returns {RegExp}
 */
function buildKeywordRegex(keyword) {
    const normalized = String(keyword).trim().toLowerCase();
    const escaped = escapeRegExp(normalized);

    if (/^[a-z]{2,3}$/.test(normalized)) {
        return new RegExp(`(^|[^a-z])(${escaped})(?=$|[^a-z])`, "i");
    }

    return new RegExp(escaped, "i");
}

/**
 * 节点名是否命中关键词列表中的任意一个
 * @param {string} name 节点名
 * @param {string[]} keywords 关键词列表
 * @returns {boolean}
 */
function matchAnyKeyword(name, keywords) {
    return keywords.some((keyword) => buildKeywordRegex(keyword).test(name));
}

// =================================================
// 3. 构建代理组
// =================================================

/**
 * 从节点列表提取唯一节点名
 * @param {Array} proxies 节点列表
 * @returns {string[]} 节点名列表（保持原顺序、去重）
 */
function collectNodeNames(proxies) {
    const nodeNames = [];
    const seen = new Set();

    for (const proxy of proxies) {
        if (!proxy || typeof proxy !== "object") {
            continue;
        }

        const name = typeof proxy.name === "string" ? proxy.name.trim() : "";

        if (!name || seen.has(name)) {
            continue;
        }

        seen.add(name);
        nodeNames.push(name);
    }

    return nodeNames;
}

/**
 * 按地区优先级排列的地区配置；未列入 priority 的地区保持原顺序排在最后
 * @returns {Object[]} 有序地区配置
 */
function getOrderedRegions() {
    const prioritized = regionPriority
        .map((name) => regionConfigs.find((region) => region.name === name))
        .filter(Boolean);
    const remaining = regionConfigs.filter((region) => !regionPriority.includes(region.name));

    return [...prioritized, ...remaining];
}

/**
 * 按地区优先级排序节点名：未命中任何地区关键词的节点排最后，同优先级保持原顺序
 * @param {string[]} nodeNames 节点名列表
 * @returns {string[]} 排序后的节点名
 */
function sortNodeNamesByRegionPriority(nodeNames) {
    const orderedRegions = getOrderedRegions();

    const rankOf = (name) => {
        const index = orderedRegions.findIndex((region) => matchAnyKeyword(name, region.keywords));
        return index < 0 ? orderedRegions.length : index;
    };

    return nodeNames
        .map((name, index) => ({name, index, rank: rankOf(name)}))
        .sort((a, b) => (a.rank - b.rank) || (a.index - b.index))
        .map((item) => item.name);
}

/**
 * 按机场 + 地区构建 url-test 分组（只在该组合有节点时创建）
 * 分组顺序按机场声明顺序排列，同一机场内按地区优先级排列：
 * 良心云-香港、良心云-日本… → 老狗-香港、老狗-日本…
 * @param {string[]} nodeNames 全部节点名
 * @returns {Object[]} 地区分组
 */
function buildRegionGroups(nodeNames) {
    const groups = [];

    for (const airport of airportKeywords) {
        for (const region of getOrderedRegions()) {
            const matched = nodeNames.filter((name) =>
                name.includes(airport) && matchAnyKeyword(name, region.keywords));

            if (matched.length === 0) {
                continue;
            }

            groups.push({
                name: `${region.flag} ${airport}-${region.name}`,
                type: "url-test",
                proxies: matched,
                url: testUrl,
                interval: testInterval,
                tolerance: testTolerance,
            });
        }
    }

    return groups;
}

/**
 * 构建完整代理组列表：主分组 → 直连 → 手动选择 → 地区组 → 服务组
 * @param {Array} proxies 节点列表
 * @returns {Object[]} 代理组
 */
function buildProxyGroups(proxies) {
    const nodeNames = sortNodeNamesByRegionPriority(collectNodeNames(proxies));
    const regionGroups = buildRegionGroups(nodeNames);
    const regionNames = regionGroups.map((group) => group.name);

    const directGroup = {
        name: directGroupName,
        type: "select",
        proxies: ["DIRECT"],
    };

    const manualGroup = {
        name: manualGroupName,
        type: "select",
        proxies: nodeNames.length > 0 ? [...nodeNames] : ["DIRECT"],
    };

    // 主分组默认选中第一个地区组；没有地区组时回退手动选择
    const proxyGroup = {
        name: proxyGroupName,
        type: "select",
        proxies: [directGroupName, manualGroupName, "REJECT", ...regionNames],
        "default-selected": regionNames[0] || manualGroupName,
    };

    const commonProxies = [proxyGroupName, directGroupName, manualGroupName, "REJECT", ...regionNames];

    const serviceGroups = serviceGroupConfigs.map((item) => {
        const defaultSelected = item.defaultSelected === "direct" ? directGroupName : proxyGroupName;

        return {
            name: item.name,
            type: "select",
            proxies: [defaultSelected, ...commonProxies.filter((name) => name !== defaultSelected)],
            "default-selected": defaultSelected,
        };
    });

    return [proxyGroup, directGroup, manualGroup, ...regionGroups, ...serviceGroups];
}

// =================================================
// 4. YAML 处理
// =================================================

/**
 * 解析 YAML / JSON 文本，自动适配宿主提供的解析器
 * @param {string} text
 * @returns {*}
 */
function parseYaml(text) {
    const adapters = [
        typeof ProxyUtils !== "undefined" && ProxyUtils ? ProxyUtils.yaml : null,
        typeof YAML !== "undefined" ? YAML : null,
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

    throw new Error("[mihomo 精简重建] 当前运行环境缺少 YAML 解析器");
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
                ...lines.slice(inline + 1),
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

    return [
        ...lines.slice(0, start),
        ...replacementLines,
        "",
        ...lines.slice(end),
    ].join("\n");
}

/**
 * 用新分组与规则替换 YAML 文本中的对应段落
 * @param {string} templateText 输入配置文本
 * @returns {string} 重建后的配置文本
 */
function rebuildYamlText(templateText) {
    const config = parseYaml(templateText);

    if (!config || typeof config !== "object" || Array.isArray(config)) {
        throw new Error("[mihomo 精简重建] 输入不是有效的 mihomo 配置");
    }

    const proxies = Array.isArray(config.proxies) ? config.proxies : [];
    const proxyGroups = buildProxyGroups(proxies);

    const groupLines = proxyGroups.length > 0
        ? ["proxy-groups:", ...proxyGroups.map(formatGroupLine)]
        : ["proxy-groups: []"];
    const ruleLines = rules.length > 0
        ? ["rules:", ...rules.map((rule) => `  - ${rule}`)]
        : ["rules: []"];

    let output = String(templateText).replace(/^﻿/, "");
    output = replaceTopLevelSection(output, "proxy-groups", groupLines);
    output = replaceTopLevelSection(output, "rules", ruleLines);

    return `${output.trimEnd()}\n`;
}

// =================================================
// 5. Sub-Store 入口
// =================================================

/**
 * Sub-Store 入口
 * 支持带 $content 的文件对象（文件模式）与完整配置 YAML 文本；
 * 其余输入（如纯节点数组）没有模板可保留，直接报错提示
 * @param {Object|string} input
 * @returns {Object|string}
 */
function operator(input) {
    if (input && typeof input === "object" && !Array.isArray(input) && typeof input.$content === "string") {
        input.$content = rebuildYamlText(input.$content);
        return input;
    }

    if (typeof input === "string") {
        return rebuildYamlText(input);
    }

    throw new Error(
        "[mihomo 精简重建] 需要完整 mihomo 配置（YAML 文本或 $content 文件对象）作为输入，" +
        "请在 Sub-Store 中以「文件」形式订阅该配置，而不是节点列表模式",
    );
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = {
        operator: operator,
    };
}
