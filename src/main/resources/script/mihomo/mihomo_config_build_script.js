/**
 * Mihomo 配置生成脚本
 *
 * 入口接收以下任意一种输入：
 * 1. Mihomo proxies 数组
 * 2. { proxies: [...] } 配置对象
 * 3. 包含 proxies 的 YAML 字符串
 *
 * 脚本会下载 GitHub Raw 模板，使用输入节点覆盖 proxies，并重建
 * proxy-groups 与 rules。Sub-Store 脚本操作可直接调用 main(config)，
 * 本文件也导出 main，方便在 Node.js 中测试。
 */

// 填入 GitHub Raw 文件链接，例如：
// https://raw.githubusercontent.com/<owner>/<repo>/<branch>/<path>/config.yaml
const TEMPLATE_URL = "https://raw.githubusercontent.com/zhongmingchun-zmc/my-code/refs/heads/main/src/main/resources/template/mihomo_common_config_template.yaml";

// 机场名称关键词。节点名称中命中这些关键词后，才会归入该机场的地区组。
const AIRPORT_KEYWORDS = [
    "良心云",
    "老狗"
];

// 地区关键词。可按订阅中的实际节点命名继续增删。
const REGION_CONFIGS = [
    {
        name: "香港",
        flag: "🇭🇰",
        keywords: ["香港", "HK", "Hong Kong"]
    },
    {
        name: "日本",
        flag: "🇯🇵",
        keywords: ["日本", "JP", "Japan", "Tokyo", "东京", "東京"]
    },
    {
        name: "韩国",
        flag: "🇰🇷",
        keywords: ["韩国", "韓國", "KR", "Korea", "South Korea", "Seoul", "首尔", "首爾"]
    },
    {
        name: "新加坡",
        flag: "🇸🇬",
        keywords: ["新加坡", "SG", "Singapore"]
    },
    {
        name: "菲律宾",
        flag: "🇵🇭",
        keywords: ["菲律宾", "菲律賓", "Philippines", "Manila", "马尼拉", "馬尼拉"]
    },
    {
        name: "台湾",
        flag: "🇹🇼",
        keywords: ["台湾", "台灣", "TW", "Taiwan"]
    },
    {
        name: "美国",
        flag: "🇺🇸",
        keywords: ["美国", "美國", "US", "United States", "America"]
    },
    {
        name: "加拿大",
        flag: "🇨🇦",
        keywords: ["加拿大", "CA", "Canada", "Toronto", "Vancouver", "多伦多", "温哥华", "溫哥華"]
    },
    {
        name: "英国",
        flag: "🇬🇧",
        keywords: ["英国", "英國", "UK", "United Kingdom", "London", "伦敦", "倫敦"]
    },
    {
        name: "荷兰",
        flag: "🇳🇱",
        keywords: ["荷兰", "荷蘭", "NL", "Netherlands", "Holland", "Amsterdam", "阿姆斯特丹"]
    },
    {
        name: "德国",
        flag: "🇩🇪",
        keywords: ["德国", "德國", "DE", "Germany", "German", "Frankfurt", "法兰克福", "法蘭克福"]
    },
    {
        name: "澳大利亚",
        flag: "🇦🇺",
        keywords: ["澳大利亚", "澳洲", "AU", "Australia", "Sydney", "悉尼", "雪梨"]
    },
    {
        name: "土耳其",
        flag: "🇹🇷",
        keywords: ["土耳其", "TR", "Turkey", "Türkiye", "Istanbul", "伊斯坦布尔", "伊斯坦堡"]
    }
];

const TEST_URL = "https://www.gstatic.com/generate_204";
const TEST_INTERVAL = 300;
const TEST_TOLERANCE = 50;

const PROXY_GROUP_NAME = "🚀 Proxy";
const DIRECT_GROUP_NAME = "➡️直连";
const MANUAL_GROUP_NAME = "🎛️ 手动选择";

const SERVICE_GROUP_CONFIGS = [
    {name: "🤖 AI", defaultSelected: PROXY_GROUP_NAME},
    {name: "▶️ YouTube", defaultSelected: PROXY_GROUP_NAME},
    {name: "🎵 TikTok", defaultSelected: PROXY_GROUP_NAME},
    {name: "🎬 Netflix", defaultSelected: PROXY_GROUP_NAME},
    {name: "🔎 Google", defaultSelected: PROXY_GROUP_NAME},
    {name: "🅾️ Oracle", defaultSelected: PROXY_GROUP_NAME},
    {name: "🐙 GitHub", defaultSelected: PROXY_GROUP_NAME},
    {name: "🍎 Apple-基础服务", defaultSelected: DIRECT_GROUP_NAME},
    {name: "🍎 Apple-APNs", defaultSelected: PROXY_GROUP_NAME},
    {name: "🍎 Apple", defaultSelected: PROXY_GROUP_NAME},
    {name: "💻 Microsoft", defaultSelected: PROXY_GROUP_NAME},
    {name: "✈️ Telegram", defaultSelected: PROXY_GROUP_NAME},
    {name: "🐦 Twitter", defaultSelected: PROXY_GROUP_NAME},
    {name: "📘 Meta", defaultSelected: PROXY_GROUP_NAME},
    {name: "🎮 Steam-基础服务", defaultSelected: DIRECT_GROUP_NAME},
    {name: "🎮 Steam", defaultSelected: PROXY_GROUP_NAME},
    {name: "🛍️ Ubisoft-商城", defaultSelected: PROXY_GROUP_NAME},
    {name: "🎮 Ubisoft", defaultSelected: DIRECT_GROUP_NAME},
    {name: "🕹️ PlayStation-基础服务", defaultSelected: DIRECT_GROUP_NAME},
    {name: "🕹️ PlayStation", defaultSelected: PROXY_GROUP_NAME},
    {name: "⏱️ SpeedTest", defaultSelected: DIRECT_GROUP_NAME},
    {name: "🛰️ DNS与IP检测", defaultSelected: PROXY_GROUP_NAME},
    {name: "☁️ CDN", defaultSelected: PROXY_GROUP_NAME},
    {name: "🌐 国外", defaultSelected: PROXY_GROUP_NAME},
    {name: "🇨🇳 国内", defaultSelected: DIRECT_GROUP_NAME},
    {name: "🐟 漏网之鱼", defaultSelected: PROXY_GROUP_NAME}
];

const RULES = [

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

function escapeRegExp(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildKeywordRegex(keyword) {
    const normalized = String(keyword).trim().toLowerCase();
    const escaped = escapeRegExp(normalized);

    // 两三位英文代码只阻止相邻英文字母，既能识别 JP01/US-01，
    // 也能避免 US 命中 Russia、DE 命中 delivery。
    if (/^[a-z]{2,3}$/.test(normalized)) {
        return new RegExp(
            `(^|[^a-z])(${escaped})(?=$|[^a-z])`,
            "i"
        );
    }

    return new RegExp(escaped, "i");
}

function findEarliestKeyword(text, keywords) {
    let bestMatch = null;

    for (const keyword of keywords) {
        const regex = buildKeywordRegex(keyword);
        const match = regex.exec(text);

        if (!match) {
            continue;
        }

        const leadingLength = match[1] ? match[1].length : 0;
        const index = match.index + leadingLength;
        const candidate = {
            keyword: keyword,
            index: index,
            length: String(keyword).length
        };

        if (
            !bestMatch ||
            candidate.index < bestMatch.index ||
            (
                candidate.index === bestMatch.index &&
                candidate.length > bestMatch.length
            )
        ) {
            bestMatch = candidate;
        }
    }

    return bestMatch;
}

function getYamlAdapter() {
    if (
        typeof ProxyUtils !== "undefined" &&
        ProxyUtils &&
        ProxyUtils.yaml &&
        typeof ProxyUtils.yaml.safeLoad === "function"
    ) {
        return ProxyUtils.yaml;
    }

    if (
        typeof YAML !== "undefined" &&
        YAML &&
        typeof YAML.safeLoad === "function"
    ) {
        return YAML;
    }

    if (
        typeof YAML !== "undefined" &&
        YAML &&
        typeof YAML.parse === "function"
    ) {
        return {
            safeLoad: YAML.parse.bind(YAML),
            safeDump: typeof YAML.stringify === "function"
                ? YAML.stringify.bind(YAML)
                : null
        };
    }

    return null;
}

function parseYaml(text) {
    const yaml = getYamlAdapter();

    if (!yaml) {
        throw new Error(
            "[Mihomo 配置生成] 当前运行环境缺少 YAML 解析器"
        );
    }

    return yaml.safeLoad(text);
}

function normalizeInputProxies(input) {
    let value = input;

    if (typeof value === "string") {
        value = parseYaml(value);
    }

    if (Array.isArray(value)) {
        return value;
    }

    if (
        value &&
        typeof value === "object" &&
        Array.isArray(value.proxies)
    ) {
        return value.proxies;
    }

    throw new Error(
        "[Mihomo 配置生成] 输入必须是 proxies 数组、" +
        "包含 proxies 数组的对象，或对应的 YAML 字符串"
    );
}

async function downloadTemplate(templateUrl) {
    if (!templateUrl || !String(templateUrl).trim()) {
        throw new Error(
            "[Mihomo 配置生成] 请先填写文件顶部的 TEMPLATE_URL"
        );
    }

    const url = String(templateUrl).trim();

    if (
        typeof $substore !== "undefined" &&
        $substore &&
        $substore.http &&
        typeof $substore.http.get === "function"
    ) {
        const response = await $substore.http.get({
            url: url,
            timeout: 15000,
            headers: {
                "User-Agent": "Sub-Store Mihomo Config Generator"
            }
        });
        const statusCode = Number(response && response.statusCode);

        if (
            Number.isFinite(statusCode) &&
            (statusCode < 200 || statusCode >= 300)
        ) {
            throw new Error(
                `[Mihomo 配置生成] 模板下载失败，HTTP ${statusCode}`
            );
        }

        if (!response || response.body === undefined) {
            throw new Error("[Mihomo 配置生成] 模板响应内容为空");
        }

        return String(response.body);
    }

    if (typeof fetch === "function") {
        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(
                `[Mihomo 配置生成] 模板下载失败，HTTP ${response.status}`
            );
        }

        return await response.text();
    }

    if (
        typeof $httpClient !== "undefined" &&
        $httpClient &&
        typeof $httpClient.get === "function"
    ) {
        return await new Promise((resolve, reject) => {
            $httpClient.get(url, (error, response, body) => {
                if (error) {
                    reject(
                        new Error(
                            `[Mihomo 配置生成] 模板下载失败：${error}`
                        )
                    );
                    return;
                }

                const statusCode = Number(
                    response && (response.status || response.statusCode)
                );

                if (
                    Number.isFinite(statusCode) &&
                    (statusCode < 200 || statusCode >= 300)
                ) {
                    reject(
                        new Error(
                            `[Mihomo 配置生成] 模板下载失败，HTTP ${statusCode}`
                        )
                    );
                    return;
                }

                resolve(String(body || ""));
            });
        });
    }

    throw new Error(
        "[Mihomo 配置生成] 当前运行环境不支持下载模板，请使用 Sub-Store 或 Node.js"
    );
}

function regionGroupName(airportKeyword, region) {
    return `${region.flag} ${airportKeyword}-${region.name}`;
}

function reservedGroupNames() {
    const names = new Set([
        PROXY_GROUP_NAME,
        DIRECT_GROUP_NAME,
        MANUAL_GROUP_NAME,
        "DIRECT",
        "REJECT",
        "REJECT-DROP",
        "PASS",
        "COMPATIBLE",
        ...SERVICE_GROUP_CONFIGS.map(item => item.name)
    ]);

    for (const airportKeyword of AIRPORT_KEYWORDS) {
        for (const region of REGION_CONFIGS) {
            names.add(regionGroupName(airportKeyword, region));
        }
    }

    return names;
}

function normalizeProxies(sourceProxies) {
    const reservedNames = reservedGroupNames();
    const usedNodeNames = new Set();
    const records = [];

    function uniqueNodeName(baseName) {
        let name = baseName;
        let index = 2;

        while (usedNodeNames.has(name) || reservedNames.has(name)) {
            name = `${baseName} (${index})`;
            index += 1;
        }

        usedNodeNames.add(name);
        return name;
    }

    for (const sourceProxy of sourceProxies) {
        if (
            !sourceProxy ||
            typeof sourceProxy !== "object" ||
            Array.isArray(sourceProxy)
        ) {
            continue;
        }

        const originalName = typeof sourceProxy.name === "string"
            ? sourceProxy.name.trim()
            : "";

        if (!originalName) {
            continue;
        }

        const proxy = Object.assign({}, sourceProxy);
        proxy.name = uniqueNodeName(originalName);

        records.push({
            proxy: proxy,
            name: proxy.name,
            airportKeyword: "",
            region: null
        });
    }

    return records;
}

function classifyNodes(nodeRecords) {
    for (const record of nodeRecords) {
        const airportMatch = findEarliestKeyword(
            record.name,
            AIRPORT_KEYWORDS
        );

        if (!airportMatch) {
            continue;
        }

        const regionMatch = findEarliestKeyword(
            record.name,
            REGION_CONFIGS.flatMap(region => region.keywords)
        );

        if (!regionMatch) {
            continue;
        }

        const region = REGION_CONFIGS.find(item =>
            item.keywords.some(keyword =>
                keyword.toLowerCase() === regionMatch.keyword.toLowerCase()
            )
        );

        if (!region) {
            continue;
        }

        record.airportKeyword = airportMatch.keyword;
        record.region = region;
    }
}

function buildRegionGroups(nodeRecords) {
    const buckets = new Map();

    for (const record of nodeRecords) {
        if (!record.airportKeyword || !record.region) {
            continue;
        }

        const key = `${record.airportKeyword}|${record.region.name}`;

        if (!buckets.has(key)) {
            buckets.set(key, {
                airportKeyword: record.airportKeyword,
                region: record.region,
                nodeNames: []
            });
        }

        buckets.get(key).nodeNames.push(record.name);
    }

    const groups = [];

    for (const airportKeyword of AIRPORT_KEYWORDS) {
        for (const region of REGION_CONFIGS) {
            const bucket = buckets.get(`${airportKeyword}|${region.name}`);

            if (!bucket || bucket.nodeNames.length === 0) {
                continue;
            }

            groups.push({
                name: regionGroupName(airportKeyword, region),
                type: "url-test",
                proxies: bucket.nodeNames,
                url: TEST_URL,
                interval: TEST_INTERVAL,
                tolerance: TEST_TOLERANCE
            });
        }
    }

    return groups;
}

function buildProxyGroups(nodeNames, regionGroups) {
    const regionNames = regionGroups.map(group => group.name);
    const manualTargets = nodeNames.length > 0
        ? [...nodeNames]
        : ["DIRECT"];

    const directGroup = {
        name: DIRECT_GROUP_NAME,
        type: "select",
        proxies: ["DIRECT"]
    };

    const manualGroup = {
        name: MANUAL_GROUP_NAME,
        type: "select",
        proxies: manualTargets
    };

    const proxyDefault = regionNames[0] || MANUAL_GROUP_NAME;
    const proxyGroup = {
        name: PROXY_GROUP_NAME,
        type: "select",
        proxies: [
            DIRECT_GROUP_NAME,
            MANUAL_GROUP_NAME,
            "REJECT",
            ...regionNames
        ],
        "default-selected": proxyDefault
    };

    const commonTargets = [
        PROXY_GROUP_NAME,
        DIRECT_GROUP_NAME,
        MANUAL_GROUP_NAME,
        "REJECT",
        ...regionNames
    ];

    const serviceGroups = SERVICE_GROUP_CONFIGS.map(item => {
        const defaultSelected = item.defaultSelected || PROXY_GROUP_NAME;

        return {
            name: item.name,
            type: "select",
            proxies: [
                defaultSelected,
                ...commonTargets.filter(name => name !== defaultSelected)
            ],
            "default-selected": defaultSelected
        };
    });

    return [
        proxyGroup,
        directGroup,
        manualGroup,
        ...regionGroups,
        ...serviceGroups
    ];
}

async function loadTemplateConfig(options) {
    if (
        options.template &&
        typeof options.template === "object" &&
        !Array.isArray(options.template)
    ) {
        return Object.assign({}, options.template);
    }

    if (typeof options.templateText === "string") {
        return parseYaml(options.templateText);
    }

    const templateUrl = options.templateUrl || TEMPLATE_URL;
    const templateText = await downloadTemplate(templateUrl);
    return parseYaml(templateText);
}

async function main(input, options) {
    const settings = options || {};
    const sourceProxies = normalizeInputProxies(input);
    const templateConfig = await loadTemplateConfig(settings);

    if (
        !templateConfig ||
        typeof templateConfig !== "object" ||
        Array.isArray(templateConfig)
    ) {
        throw new Error("[Mihomo 配置生成] 下载的模板不是有效的 YAML 对象");
    }

    const nodeRecords = normalizeProxies(sourceProxies);
    classifyNodes(nodeRecords);

    const proxies = nodeRecords.map(record => record.proxy);
    const nodeNames = nodeRecords.map(record => record.name);
    const regionGroups = buildRegionGroups(nodeRecords);
    const proxyGroups = buildProxyGroups(nodeNames, regionGroups);

    const config = Object.assign({}, templateConfig);
    config.proxies = proxies;
    config["proxy-groups"] = proxyGroups;
    config.rules = [...RULES];

    return config;
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = {
        main: main,
        RULES: RULES,
        SERVICE_GROUP_CONFIGS: SERVICE_GROUP_CONFIGS
    };
}
