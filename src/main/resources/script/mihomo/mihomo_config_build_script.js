/**
 * Mihomo 配置生成脚本
 * Version: 1.0.1
 * Runtime: Sub-Store
 *
 * 输入：节点数组，或 Sub-Store 文件对象
 * 输出：完整 Mihomo 配置 YAML
 */
function operator(input) {
    // =================================================
    // 1. 可调参数
    // =================================================
    const templateUrls = [
        "https://cdn.jsdelivr.net/gh/zhongmingchun-zmc/my-code@main/src/main/resources/template/mihomo_common_config_template.yaml",
        "https://raw.githubusercontent.com/zhongmingchun-zmc/my-code/refs/heads/main/src/main/resources/template/mihomo_common_config_template.yaml",
    ];

    // 机场名称关键词及可选等级筛选。节点在机场下再按等级分组。
    const airportConfigs = [
        { keyword: "良心云", tiers: [] },
        { keyword: "老狗", tiers: ["精品", "优选", "经济"] },
    ];
    const airportKeywords = airportConfigs.map((airport) => airport.keyword);
    const airportTierMap = new Map(airportConfigs.map((airport) => [airport.keyword, airport.tiers]));

    // 地区关键词。可按订阅中的实际节点命名继续增删。
    const regionConfigs = [
        {
            name: "香港",
            flag: "🇭🇰",
            keywords: ["香港", "HK", "Hong Kong"],
        },
        {
            name: "日本",
            flag: "🇯🇵",
            keywords: ["日本", "JP", "Japan", "Tokyo", "东京", "東京"],
        },
        {
            name: "韩国",
            flag: "🇰🇷",
            keywords: ["韩国", "韓國", "KR", "Korea", "South Korea", "Seoul", "首尔", "首爾"],
        },
        {
            name: "新加坡",
            flag: "🇸🇬",
            keywords: ["新加坡", "SG", "Singapore"],
        },
        {
            name: "菲律宾",
            flag: "🇵🇭",
            keywords: ["菲律宾", "菲律賓", "Philippines", "Manila", "马尼拉", "馬尼拉"],
        },
        {
            name: "台湾",
            flag: "🇹🇼",
            keywords: ["台湾", "台灣", "TW", "Taiwan"],
        },
        {
            name: "美国",
            flag: "🇺🇸",
            keywords: ["美国", "美國", "US", "United States", "America"],
        },
        {
            name: "加拿大",
            flag: "🇨🇦",
            keywords: ["加拿大", "CA", "Canada", "Toronto", "Vancouver", "多伦多", "温哥华", "溫哥華",
            ],
        },
        {
            name: "英国",
            flag: "🇬🇧",
            keywords: ["英国", "英國", "UK", "United Kingdom", "London", "伦敦", "倫敦"],
        },
        {
            name: "荷兰",
            flag: "🇳🇱",
            keywords: ["荷兰", "荷蘭", "NL", "Netherlands", "Holland", "Amsterdam", "阿姆斯特丹"],
        },
        {
            name: "德国",
            flag: "🇩🇪",
            keywords: ["德国", "德國", "DE", "Germany", "German", "Frankfurt", "法兰克福", "法蘭克福",
            ],
        },
        {
            name: "澳大利亚",
            flag: "🇦🇺",
            keywords: ["澳大利亚", "澳洲", "AU", "Australia", "Sydney", "悉尼", "雪梨"],
        },
        {
            name: "土耳其",
            flag: "🇹🇷",
            keywords: ["土耳其", "TR", "Turkey", "Türkiye", "Istanbul", "伊斯坦布尔", "伊斯坦堡"],
        },
    ];

    const testUrl = "https://www.gstatic.com/generate_204";
    const testInterval = 300;
    const testTolerance = 50;

    const proxyGroupName = "🚀 Proxy";
    const directGroupName = "➡️直连";
    const manualGroupName = "🎛️ 手动选择";

    const serviceGroupConfigs = [
        {name: "🤖 AI", defaultSelected: proxyGroupName},
        {name: "▶️ YouTube", defaultSelected: proxyGroupName},
        {name: "🎵 TikTok", defaultSelected: proxyGroupName},
        {name: "🎬 Netflix", defaultSelected: proxyGroupName},
        {name: "🔎 Google", defaultSelected: proxyGroupName},
        {name: "🅾️ Oracle", defaultSelected: proxyGroupName},
        {name: "🐙 GitHub", defaultSelected: proxyGroupName},
        {name: "🍎 Apple-基础服务", defaultSelected: directGroupName},
        {name: "🍎 Apple-APNs", defaultSelected: proxyGroupName},
        {name: "🍎 Apple", defaultSelected: proxyGroupName},
        {name: "💻 Microsoft", defaultSelected: proxyGroupName},
        {name: "✈️ Telegram", defaultSelected: proxyGroupName},
        {name: "🐦 Twitter", defaultSelected: proxyGroupName},
        {name: "📘 Meta", defaultSelected: proxyGroupName},
        {name: "🎮 Steam-基础服务", defaultSelected: directGroupName},
        {name: "🎮 Steam", defaultSelected: proxyGroupName},
        {name: "🛍️ Ubisoft-商城", defaultSelected: proxyGroupName},
        {name: "🎮 Ubisoft", defaultSelected: directGroupName},
        {name: "🕹️ PlayStation-基础服务", defaultSelected: directGroupName},
        {name: "🕹️ PlayStation", defaultSelected: proxyGroupName},
        {name: "⏱️ SpeedTest", defaultSelected: directGroupName},
        {name: "🛰️ DNS与IP检测", defaultSelected: proxyGroupName},
        {name: "☁️ CDN", defaultSelected: proxyGroupName},
        {name: "🌐 国外", defaultSelected: proxyGroupName},
        {name: "🇨🇳 国内", defaultSelected: directGroupName},
        {name: "🐟 漏网之鱼", defaultSelected: proxyGroupName},
    ];

    const rules = [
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

        "MATCH,🐟 漏网之鱼",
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
            return new RegExp(`(^|[^a-z])(${escaped})(?=$|[^a-z])`, "i");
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
                length: String(keyword).length,
            };

            if (
                !bestMatch ||
                candidate.index < bestMatch.index ||
                (candidate.index === bestMatch.index && candidate.length > bestMatch.length)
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

        if (typeof YAML !== "undefined" && YAML && typeof YAML.safeLoad === "function") {
            return YAML;
        }

        if (typeof YAML !== "undefined" && YAML && typeof YAML.parse === "function") {
            return {
                safeLoad: YAML.parse.bind(YAML),
                safeDump: typeof YAML.stringify === "function" ? YAML.stringify.bind(YAML) : null,
            };
        }

        return null;
    }

    function parseYaml(text) {
        const yaml = getYamlAdapter();

        if (!yaml) {
            throw new Error("[Mihomo 配置生成] 当前运行环境缺少 YAML 解析器");
        }

        return yaml.safeLoad(text);
    }

    function formatYamlScalar(value) {
        if (value === null) {
            return "null";
        }

        if (value instanceof Date) {
            return `'${value.toISOString()}'`;
        }

        const text = String(value);
        const needsQuotes =
            text === "" ||
            /^\s|\s$/.test(text) ||
            /[\n\r\t]/.test(text) ||
            /[,:\[\]{}#&*!|>'"%@`]/.test(text) ||
            /^[-?:]/.test(text) ||
            /^(?:null|~|true|false|yes|no|on|off)$/i.test(text) ||
            /^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(text) ||
            /^\d{4}-\d{2}-\d{2}(?:[Tt ].*)?$/.test(text);

        return needsQuotes ? `'${text.replace(/'/g, "''")}'` : text;
    }

    function formatYamlKey(key) {
        const text = String(key);
        return /^[A-Za-z_][A-Za-z0-9_-]*$/.test(text) ? text : formatYamlScalar(text);
    }

    function formatInlineValue(value) {
        if (value === null) {
            return "null";
        }

        if (Array.isArray(value)) {
            if (value.length === 0) {
                return "[ ]";
            }

            return `[ ${value.map((item) => formatInlineValue(item)).join(", ")} ]`;
        }

        if (value && typeof value === "object") {
            const entries = Object.entries(value).filter(([, item]) => item !== undefined);

            if (entries.length === 0) {
                return "{ }";
            }

            return `{ ${entries
                .map(([key, item]) => `${formatYamlKey(key)}: ${formatInlineValue(item)}`)
                .join(", ")} }`;
        }

        if (typeof value === "number" && !Number.isFinite(value)) {
            return formatYamlScalar(String(value));
        }

        if (typeof value !== "string") {
            return String(value);
        }

        return formatYamlScalar(value);
    }

    function formatFlowList(key, items) {
        if (!items || items.length === 0) {
            return [`${key}: []`];
        }

        return [`${key}:`, ...items.map((item) => `  - ${formatInlineValue(item)}`)];
    }

    function formatRuleList(items) {
        if (!items || items.length === 0) {
            return ["rules: []"];
        }

        return ["rules:", ...items.map((item) => `  - ${item}`)];
    }

    function replaceTopLevelSection(source, key, replacementLines) {
        const lines = String(source).replace(/\r\n?/g, "\n").split("\n");
        const header = new RegExp(`^${key}:\\s*(?:#.*)?$`);
        const start = lines.findIndex((line) => header.test(line));

        if (start < 0) {
            return `${String(source).trimEnd()}\n\n${replacementLines.join("\n")}\n`;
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

    function renderConfigYaml(templateText, proxies, proxyGroups, ruleList) {
        let output = String(templateText).replace(/^\uFEFF/, "");
        output = replaceTopLevelSection(output, "proxies", formatFlowList("proxies", proxies));
        output = replaceTopLevelSection(
            output,
            "proxy-groups",
            formatFlowList("proxy-groups", proxyGroups),
        );
        output = replaceTopLevelSection(output, "rules", formatRuleList(ruleList));
        return `${output.trimEnd()}\n`;
    }

    function downloadTemplateUrl(templateUrl) {
        if (!templateUrl || !String(templateUrl).trim()) {
            return Promise.reject(new Error("[Mihomo 配置生成] 模板地址不能为空"));
        }

        const url = String(templateUrl).trim();

        if (
            typeof $substore !== "undefined" &&
            $substore &&
            $substore.http &&
            typeof $substore.http.get === "function"
        ) {
            return $substore.http
                .get({
                    url: url,
                    timeout: 15000,
                    headers: {
                        "User-Agent": "Sub-Store Mihomo Config Generator",
                    },
                })
                .then((response) => {
                    const statusCode = Number(response && response.statusCode);

                    if (Number.isFinite(statusCode) && (statusCode < 200 || statusCode >= 300)) {
                        throw new Error(`[Mihomo 配置生成] 模板下载失败，HTTP ${statusCode}`);
                    }

                    if (!response || response.body === undefined) {
                        throw new Error("[Mihomo 配置生成] 模板响应内容为空");
                    }

                    return String(response.body);
                });
        }

        if (typeof fetch === "function") {
            return fetch(url).then((response) => {
                if (!response.ok) {
                    throw new Error(`[Mihomo 配置生成] 模板下载失败，HTTP ${response.status}`);
                }

                return response.text();
            });
        }

        if (
            typeof $httpClient !== "undefined" &&
            $httpClient &&
            typeof $httpClient.get === "function"
        ) {
            return new Promise((resolve, reject) => {
                $httpClient.get(url, (error, response, body) => {
                    if (error) {
                        reject(new Error(`[Mihomo 配置生成] 模板下载失败：${error}`));
                        return;
                    }

                    const statusCode = Number(response && (response.status || response.statusCode));

                    if (Number.isFinite(statusCode) && (statusCode < 200 || statusCode >= 300)) {
                        reject(new Error(`[Mihomo 配置生成] 模板下载失败，HTTP ${statusCode}`));
                        return;
                    }

                    resolve(String(body || ""));
                });
            });
        }

        return Promise.reject(
            new Error("[Mihomo 配置生成] 当前运行环境不支持下载模板，请使用 Sub-Store 或 Node.js"),
        );
    }

    function downloadTemplate(templateUrls, index = 0, lastError = null) {
        if (index >= templateUrls.length) {
            return Promise.reject(
                new Error(
                    `[Mihomo 配置生成] 模板下载失败：${
                        lastError ? lastError.message : "未知错误"
                    }`,
                ),
            );
        }

        return downloadTemplateUrl(templateUrls[index]).catch((error) =>
            downloadTemplate(templateUrls, index + 1, error),
        );
    }

    function regionGroupName(airportKeyword, region, tier) {
        const tierLabel = tier ? `[${tier}]` : "";
        return `${region.flag} ${airportKeyword}-${tierLabel}${region.name}`;
    }

    function reservedGroupNames() {
        const names = new Set([
            proxyGroupName,
            directGroupName,
            manualGroupName,
            "DIRECT",
            "REJECT",
            "REJECT-DROP",
            "PASS",
            "COMPATIBLE",
            ...serviceGroupConfigs.map((item) => item.name),
        ]);

        for (const airport of airportConfigs) {
            const tiers = airport.tiers.length > 0 ? airport.tiers : [""];

            for (const region of regionConfigs) {
                for (const tier of tiers) {
                    names.add(regionGroupName(airport.keyword, region, tier));
                }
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
            if (!sourceProxy || typeof sourceProxy !== "object" || Array.isArray(sourceProxy)) {
                continue;
            }

            const originalName =
                typeof sourceProxy.name === "string" ? sourceProxy.name.trim() : "";

            if (!originalName) {
                continue;
            }

            const proxy = Object.assign({}, sourceProxy);
            proxy.name = uniqueNodeName(originalName);

            records.push({
                proxy: proxy,
                name: proxy.name,
                airportKeyword: "",
                region: null,
                tier: "",
            });
        }

        return records;
    }

    function classifyNodes(nodeRecords) {
        for (const record of nodeRecords) {
            const airportMatch = findEarliestKeyword(record.name, airportKeywords);

            if (!airportMatch) {
                continue;
            }

            const regionMatch = findEarliestKeyword(
                record.name,
                regionConfigs.flatMap((region) => region.keywords),
            );

            if (!regionMatch) {
                continue;
            }

            const region = regionConfigs.find((item) =>
                item.keywords.some(
                    (keyword) => keyword.toLowerCase() === regionMatch.keyword.toLowerCase(),
                ),
            );

            if (!region) {
                continue;
            }

            const tiers = airportTierMap.get(airportMatch.keyword) || [];
            let tier = "";

            if (tiers.length > 0) {
                let bestTier = null;
                let bestIndex = Number.POSITIVE_INFINITY;

                for (const currentTier of tiers) {
                    const index = record.name.indexOf(`[${currentTier}]`);

                    if (index >= 0 && index < bestIndex) {
                        bestTier = currentTier;
                        bestIndex = index;
                    }
                }

                if (!bestTier) {
                    continue;
                }

                tier = bestTier;
            }

            record.airportKeyword = airportMatch.keyword;
            record.region = region;
            record.tier = tier;
        }
    }

    function buildRegionGroups(nodeRecords) {
        const buckets = new Map();

        for (const record of nodeRecords) {
            if (!record.airportKeyword || !record.region) {
                continue;
            }

            const key = `${record.airportKeyword}|${record.region.name}|${record.tier}`;

            if (!buckets.has(key)) {
                buckets.set(key, {
                    airportKeyword: record.airportKeyword,
                    region: record.region,
                    tier: record.tier,
                    nodeNames: [],
                });
            }

            buckets.get(key).nodeNames.push(record.name);
        }

        const groups = [];

        for (const airport of airportConfigs) {
            const tiers = airport.tiers.length > 0 ? airport.tiers : [""];

            for (const region of regionConfigs) {
                for (const tier of tiers) {
                    const bucket = buckets.get(`${airport.keyword}|${region.name}|${tier}`);

                    if (!bucket || bucket.nodeNames.length === 0) {
                        continue;
                    }

                    groups.push({
                        name: regionGroupName(airport.keyword, region, tier),
                        type: "url-test",
                        proxies: bucket.nodeNames,
                        url: testUrl,
                        interval: testInterval,
                        tolerance: testTolerance,
                    });
                }
            }
        }

        return groups;
    }

    function buildProxyGroups(nodeNames, regionGroups) {
        const regionNames = regionGroups.map((group) => group.name);
        const manualTargets = nodeNames.length > 0 ? [...nodeNames] : ["DIRECT"];

        const directGroup = {
            name: directGroupName,
            type: "select",
            proxies: ["DIRECT"],
        };

        const manualGroup = {
            name: manualGroupName,
            type: "select",
            proxies: manualTargets,
        };

        const proxyDefault = regionNames[0] || manualGroupName;
        const proxyGroup = {
            name: proxyGroupName,
            type: "select",
            proxies: [directGroupName, manualGroupName, "REJECT", ...regionNames],
            "default-selected": proxyDefault,
        };

        const commonTargets = [
            proxyGroupName,
            directGroupName,
            manualGroupName,
            "REJECT",
            ...regionNames,
        ];

        const serviceGroups = serviceGroupConfigs.map((item) => {
            const defaultSelected = item.defaultSelected || proxyGroupName;

            return {
                name: item.name,
                type: "select",
                proxies: [
                    defaultSelected,
                    ...commonTargets.filter((name) => name !== defaultSelected),
                ],
                "default-selected": defaultSelected,
            };
        });

        return [proxyGroup, directGroup, manualGroup, ...regionGroups, ...serviceGroups];
    }

    const fileContainer =
        input && typeof input === "object" && !Array.isArray(input) && typeof input.$content === "string"
            ? input
            : null;
    const config = fileContainer ? parseYaml(fileContainer.$content) || {} : input;
    const sourceProxies = Array.isArray(config)
        ? config
        : config && typeof config === "object" && Array.isArray(config.proxies)
            ? config.proxies
            : [];

    return downloadTemplate(templateUrls).then((templateText) => {
        const templateConfig = parseYaml(templateText);

        if (!templateConfig || typeof templateConfig !== "object" || Array.isArray(templateConfig)) {
            throw new Error("[Mihomo 配置生成] 下载的模板不是有效的 YAML 对象");
        }

        const nodeRecords = normalizeProxies(sourceProxies);
        classifyNodes(nodeRecords);

        const normalizedProxies = nodeRecords.map((record) => record.proxy);
        const nodeNames = nodeRecords.map((record) => record.name);
        const regionGroups = buildRegionGroups(nodeRecords);
        const proxyGroups = buildProxyGroups(nodeNames, regionGroups);

        const outputYaml = renderConfigYaml(templateText, normalizedProxies, proxyGroups, rules);

        if (fileContainer) {
            fileContainer.$content = outputYaml;
            return fileContainer;
        }

        return outputYaml;
    });
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = {
        operator: operator,
    };
}
