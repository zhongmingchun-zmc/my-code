/**
 * Mihomo Aggregated Override
 *
 * Version: 1.0.0
 * Runtime: Sub-Store
 *
 * 适用场景：
 * 1. 多个机场的节点合并为一个订阅
 * 2. 节点名称已添加机场前缀，例如「良心云 | 🇯🇵日本高速01」
 * 3. 按机场和地区分别创建策略组，机场之间不串组
 *
 * 当前支持：
 * - 良心云：🇭🇰良心云-香港、🇯🇵良心云-日本 等
 * - 老狗：🇭🇰老狗-[精品]香港、🇭🇰老狗-[优选]香港 等
 *
 * Sub-Store 文件脚本：
 * 前置操作：从订阅添加节点
 * 当前操作：引用本 JavaScript 文件
 */
function main(config) {
    if (!config || typeof config !== "object" || Array.isArray(config)) {
        return config;
    }

    // =================================================
    // 1. Mihomo 基础配置
    // =================================================
    Object.assign(config, {
        "mixed-port": 7890,
        "allow-lan": false,
        "bind-address": "*",
        "mode": "rule",
        "log-level": "info",
        "external-controller": "127.0.0.1:9090",
        "unified-delay": true,
        "tcp-concurrent": true,
        "ipv6": true
    });

    const testUrl = "https://www.gstatic.com/generate_204";
    const directTestUrl = "https://www.baidu.com";
    const interval = 180;

    // =================================================
    // 2. 代理组名称
    // =================================================
    const proxyGroupName = "🚀 Proxy";
    const directGroupName = "➡️直连";
    const manualGroupName = "🎛️ 手动选择";
    const autoGroupName = "⚡ 自动选择";
    const fallbackGroupName = "🔁 故障转移";

    // =================================================
    // 3. 机场与地区配置
    // =================================================
    const airports = [
        {
            name: "良心云",
            useTier: false,
            regionOrder: [
                "香港",
                "日本",
                "新加坡",
                "台湾",
                "韩国",
                "美国",
                "英国",
                "德国",
                "加拿大",
                "荷兰",
                "菲律宾"
            ]
        },
        {
            name: "老狗",
            useTier: true,
            regionOrder: [
                "香港",
                "日本",
                "韩国",
                "新加坡",
                "台湾",
                "美国",
                "加拿大",
                "荷兰",
                "菲律宾",
                "英国",
                "德国"
            ]
        }
    ];

    const airportMap = new Map(
        airports.map(airport => [airport.name, airport])
    );

    const regionConfigs = [
        {
            name: "香港",
            flag: "🇭🇰",
            keywords: ["香港", "HK", "Hong Kong"]
        },
        {
            name: "日本",
            flag: "🇯🇵",
            keywords: ["日本", "JP", "Japan"]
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
            keywords: ["菲律宾", "菲律賓", "PH", "Philippines", "Manila", "马尼拉", "馬尼拉"]
        },
        {
            name: "台湾",
            flag: "🇹🇼",
            keywords: ["台湾", "台灣", "TW", "Taiwan"]
        },
        {
            name: "美国",
            flag: "🇺🇸",
            keywords: ["美国", "美國", "US", "United States"]
        },
        {
            name: "加拿大",
            flag: "🇨🇦",
            keywords: ["加拿大", "CA", "Canada", "Toronto", "Vancouver", "多伦多", "温哥华", "溫哥華"]
        },
        {
            name: "英国",
            flag: "🇬🇧",
            keywords: ["英国", "英國", "UK", "United Kingdom", "London"]
        },
        {
            name: "荷兰",
            flag: "🇳🇱",
            keywords: ["荷兰", "荷蘭", "NL", "Netherlands", "Holland", "Amsterdam", "阿姆斯特丹"]
        },
        {
            name: "德国",
            flag: "🇩🇪",
            keywords: ["德国", "德國", "DE", "Germany", "German", "Frankfurt", "法兰克福"]
        }
    ];

    const tierOrder = ["精品", "优选", "经济"];

    // =================================================
    // 4. 服务分流代理组配置
    // =================================================
    const serviceGroupConfigs = [
        { name: "🤖 AI" },
        { name: "▶️ YouTube" },
        { name: "🎵 TikTok", defaultSelected: proxyGroupName },
        { name: "🎬 Netflix", defaultSelected: proxyGroupName },
        { name: "🔎 Google" },
        { name: "🅾️ Oracle" },
        { name: "🐙 GitHub" },
        { name: "🍎 Apple-基础服务", defaultSelected: directGroupName },
        { name: "🍎 Apple-APNs", defaultSelected: proxyGroupName },
        { name: "🍎 Apple" },
        { name: "💻 Microsoft" },
        { name: "✈️ Telegram" },
        { name: "🐦 Twitter" },
        { name: "📘 Meta" },
        { name: "🎮 Steam-基础服务", defaultSelected: directGroupName },
        { name: "🎮 Steam" },
        { name: "🛍️ Ubisoft-商城" },
        { name: "🎮 Ubisoft", defaultSelected: directGroupName },
        { name: "🕹️ PlayStation-基础服务", defaultSelected: directGroupName },
        { name: "🕹️ PlayStation", defaultSelected: proxyGroupName },
        { name: "⏱️ SpeedTest", defaultSelected: directGroupName },
        { name: "☁️ CDN", defaultSelected: proxyGroupName },
        { name: "🌐 国外", defaultSelected: proxyGroupName },
        { name: "🇨🇳 国内", defaultSelected: directGroupName },
        { name: "🐟 漏网之鱼", defaultSelected: proxyGroupName }
    ];

    // =================================================
    // 5. 节点识别工具
    // =================================================
    function escapeRegExp(value) {
        return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }

    function buildKeywordRegex(keyword) {
        const escaped = escapeRegExp(keyword);
        const normalized = String(keyword).toLowerCase();

        // 两三个字母的地区缩写要求单词边界，避免 "US" 命中 "Russia"、
        // "DE" 命中 "delivery" 之类的误判。
        if (/^[a-z0-9]+$/.test(normalized) && normalized.length <= 3) {
            return new RegExp(
                `(^|[^a-z0-9])(${escaped})(?=$|[^a-z0-9])`,
                "i"
            );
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
                    best = {
                        region: item.region,
                        index: index
                    };
                }
            }
        }

        return best;
    }

    function matchesRegion(nodeName, region) {
        return region.keywords.some(keyword =>
            buildKeywordRegex(keyword).test(nodeName)
        );
    }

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

    function extractTier(textBeforeRegion) {
        const match = textBeforeRegion.match(/\s*((?:\[[^\]]+\]\s*)+)$/u);

        if (!match) {
            return "";
        }

        return match[1].replace(/\s+/g, "");
    }

    function tierSortKey(tier) {
        const labels = [...tier.matchAll(/\[([^\]]+)\]/g)]
            .map(match => match[1]);
        const firstLabel = labels.length > 0 ? labels[0] : "";
        const index = tierOrder.indexOf(firstLabel);

        return index >= 0
            ? `${String(index).padStart(2, "0")}-${tier}`
            : `99-${tier}`;
    }

    function buildGroupName(airport, region, tier) {
        const regionLabel = airport.useTier
            ? `${tier}${region.name}`
            : region.name;

        return `${region.flag}${airport.name}-${regionLabel}`;
    }

    // =================================================
    // 6. 分析源节点，机场和地区各自隔离
    // =================================================
    const sourceProxies = Array.isArray(config.proxies)
        ? config.proxies
        : [];

    const nodeRecords = [];
    const groupBuckets = new Map();

    for (const proxy of sourceProxies) {
        if (!proxy || typeof proxy !== "object") {
            continue;
        }

        const name = typeof proxy.name === "string"
            ? proxy.name.trim()
            : "";

        if (!name) {
            continue;
        }

        const record = {
            proxy: proxy,
            originalName: name,
            name: name,
            airport: null,
            region: null,
            tier: "",
            groupName: null
        };

        nodeRecords.push(record);

        const airportInfo = splitAirportName(name);

        if (!airportInfo) {
            continue;
        }

        const regionMatch = findRegion(airportInfo.suffix);

        if (!regionMatch) {
            // 「剩余流量」「套餐到期」等机场信息节点不进入任何地区组。
            continue;
        }

        const tier = airportInfo.airport.useTier
            ? extractTier(airportInfo.suffix.slice(0, regionMatch.index))
            : "";
        const groupName = buildGroupName(
            airportInfo.airport,
            regionMatch.region,
            tier
        );
        const bucketKey = [
            airportInfo.airport.name,
            regionMatch.region.name,
            tier
        ].join("|");

        record.airport = airportInfo.airport;
        record.region = regionMatch.region;
        record.tier = tier;
        record.groupName = groupName;

        if (!groupBuckets.has(bucketKey)) {
            groupBuckets.set(bucketKey, {
                airport: airportInfo.airport,
                region: regionMatch.region,
                tier: tier,
                groupName: groupName,
                records: []
            });
        }

        groupBuckets.get(bucketKey).records.push(record);
    }

    const orderedBuckets = [];
    const airportOrder = new Map(
        airports.map((airport, index) => [airport.name, index])
    );
    const regionOrderByAirport = new Map(
        airports.map(airport => [
            airport.name,
            new Map(
                airport.regionOrder.map((name, index) => [name, index])
            )
        ])
    );
    const buckets = [...groupBuckets.values()];

    function getRegionSortIndex(airport, regionName) {
        const order = regionOrderByAirport.get(airport.name);
        const index = order ? order.get(regionName) : undefined;

        return index === undefined ? regionConfigs.length : index;
    }

    buckets.sort((left, right) => {
        const airportDiff =
            airportOrder.get(left.airport.name) -
            airportOrder.get(right.airport.name);

        if (airportDiff !== 0) {
            return airportDiff;
        }

        const regionDiff =
            getRegionSortIndex(left.airport, left.region.name) -
            getRegionSortIndex(right.airport, right.region.name);

        if (regionDiff !== 0) {
            return regionDiff;
        }

        return tierSortKey(left.tier).localeCompare(tierSortKey(right.tier));
    });

    orderedBuckets.push(...buckets);

    // =================================================
    // 7. 预留策略组名称
    // =================================================
    const reservedGroupNames = new Set([
        proxyGroupName,
        directGroupName,
        manualGroupName,
        autoGroupName,
        fallbackGroupName,
        "DIRECT",
        "REJECT",
        "REJECT-DROP",
        "PASS",
        "COMPATIBLE",
        ...serviceGroupConfigs.map(item => item.name),
        ...orderedBuckets.map(bucket => bucket.groupName)
    ]);

    // =================================================
    // 8. 节点去重与重命名
    // =================================================
    const usedNodeNames = new Set();
    const normalizedProxies = [];
    const allNodeNames = [];

    function uniqueNodeName(base) {
        let name = base;
        let index = 2;

        while (usedNodeNames.has(name)) {
            name = `${base} (${index})`;
            index++;
        }

        usedNodeNames.add(name);
        return name;
    }

    for (const record of nodeRecords) {
        const nameWithSuffix = reservedGroupNames.has(record.originalName)
            ? `${record.originalName} (节点)`
            : record.originalName;
        const finalName = uniqueNodeName(nameWithSuffix);

        record.name = finalName;
        record.proxy.name = finalName;
        normalizedProxies.push(record.proxy);
        allNodeNames.push(finalName);
    }

    config.proxies = normalizedProxies;

    // =================================================
    // 9. 创建机场地区代理组
    // =================================================
    const regionGroups = [];
    const regionGroupMeta = new Map();

    for (const bucket of orderedBuckets) {
        const nodeNames = bucket.records
            .map(record => record.name)
            .filter(Boolean);

        if (nodeNames.length === 0) {
            continue;
        }

        const group = {
            name: bucket.groupName,
            type: "url-test",
            proxies: nodeNames,
            url: testUrl,
            interval: interval
        };

        regionGroups.push(group);
        regionGroupMeta.set(group.name, {
            airport: bucket.airport,
            region: bucket.region
        });
    }

    const regionNames = regionGroups.map(group => group.name);

    // =================================================
    // 10. 创建直连组
    // =================================================
    const directGroup = {
        name: directGroupName,
        type: "url-test",
        proxies: ["DIRECT"],
        url: directTestUrl,
        interval: interval
    };

    // =================================================
    // 11. 创建手动选择组
    // =================================================
    const nodeTargets = allNodeNames.length > 0
        ? [...allNodeNames]
        : ["DIRECT"];

    const manualGroup = {
        name: manualGroupName,
        type: "select",
        proxies: [...nodeTargets]
    };

    // =================================================
    // 12. 创建自动选择组
    // =================================================
    const autoGroup = {
        name: autoGroupName,
        type: "url-test",
        proxies: [...nodeTargets],
        url: testUrl,
        interval: interval
    };

    // =================================================
    // 13. 创建故障转移组
    // =================================================
    const fallbackGroup = {
        name: fallbackGroupName,
        type: "fallback",
        proxies: [...nodeTargets],
        url: testUrl,
        interval: interval
    };

    // =================================================
    // 14. 创建 Proxy 主选择组
    // =================================================
    const proxyGroup = {
        name: proxyGroupName,
        type: "select",
        proxies: [
            autoGroupName,
            directGroupName,
            manualGroupName,
            fallbackGroupName,
            "REJECT",
            ...regionNames
        ],
        "default-selected": autoGroupName
    };

    // =================================================
    // 15. 创建服务分流代理组
    // =================================================
    const commonProxies = [
        proxyGroupName,
        directGroupName,
        manualGroupName,
        autoGroupName,
        fallbackGroupName,
        "REJECT",
        ...regionNames
    ];

    const serviceGroups = serviceGroupConfigs.map(item => {
        const defaultSelected = item.defaultSelected || proxyGroupName;

        return {
            name: item.name,
            type: "select",
            proxies: [
                defaultSelected,
                ...commonProxies.filter(proxyName =>
                    proxyName !== defaultSelected
                )
            ],
            "default-selected": defaultSelected
        };
    });

    // =================================================
    // 16. 整体替换原始代理组
    // =================================================
    config["proxy-groups"] = [
        proxyGroup,
        directGroup,
        manualGroup,
        autoGroup,
        fallbackGroup,
        ...serviceGroups,
        ...regionGroups
    ];

    // =================================================
    // 17. 分流规则
    // =================================================
    config.rules = [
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

        "DOMAIN-SUFFIX,browserleaks.com,🌐 国外",
        "DOMAIN-SUFFIX,browserleaks.org,🌐 国外",
        "DOMAIN-KEYWORD,browserleaks,🌐 国外",
        "DOMAIN-SUFFIX,dnsleaktest.com,🌐 国外",
        "DOMAIN-SUFFIX,dnsleak.com,🌐 国外",
        "DOMAIN-SUFFIX,ipleak.net,🌐 国外",
        "DOMAIN-SUFFIX,whoer.net,🌐 国外",
        "DOMAIN-SUFFIX,dnscheck.tools,🌐 国外",

        "DOMAIN-SUFFIX,ip.sb,🌐 国外",
        "DOMAIN-SUFFIX,ipwho.is,🌐 国外",
        "DOMAIN-SUFFIX,ipapi.is,🌐 国外",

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
    // 18. DNS 配置
    // =================================================
    config.dns = config.dns || {};

    config.dns["respect-rules"] = true;

    config.dns["default-nameserver"] = [
        "223.5.5.5",
        "119.29.29.29"
    ];

    config.dns["proxy-server-nameserver"] = [
        "223.5.5.5",
        "119.29.29.29"
    ];

    config.dns.nameserver = [
        "https://dns.google/dns-query",
        "https://cloudflare-dns.com/dns-query"
    ];

    config.dns["nameserver-policy"] = {
        "geosite:cn": [
            "https://dns.alidns.com/dns-query",
            "https://doh.pub/dns-query"
        ]
    };

    if (!config.dns["enhanced-mode"]) {
        config.dns["enhanced-mode"] = "fake-ip";
    }

    const dnsMode = String(config.dns["enhanced-mode"])
        .trim()
        .toLowerCase();

    if (dnsMode === "fake-ip") {
        config.dns["fake-ip-filter-mode"] = "blacklist";

        config.dns["fake-ip-filter"] =
            Array.isArray(config.dns["fake-ip-filter"])
                ? config.dns["fake-ip-filter"]
                : [];

        const fakeIpFilters = [
            "geosite:cn",
            "geosite:private",
            "geosite:playstation",
            "+.stun.playstation.net",
            "+.turn.playstation.net",
            "+.sonyentertainmentnetwork.com",
            "+.lan",
            "+.local",
            "+.home.arpa",
            "localhost",
            "*.msftncsi.com",
            "*.msftconnecttest.com"
        ];

        for (const filter of fakeIpFilters) {
            if (!config.dns["fake-ip-filter"].includes(filter)) {
                config.dns["fake-ip-filter"].push(filter);
            }
        }
    }

    // =================================================
    // 19. 地区代理组最终关键词复核
    // =================================================
    const removedRegionGroups = new Set();

    for (const group of config["proxy-groups"]) {
        const meta = regionGroupMeta.get(group.name);

        if (!meta || !Array.isArray(group.proxies)) {
            continue;
        }

        group.proxies = group.proxies.filter(proxyName =>
            typeof proxyName === "string" &&
            matchesRegion(proxyName, meta.region)
        );

        if (group.proxies.length === 0) {
            removedRegionGroups.add(group.name);
        }
    }

    if (removedRegionGroups.size > 0) {
        config["proxy-groups"] = config["proxy-groups"].filter(group =>
            !(group && removedRegionGroups.has(group.name))
        );

        for (const group of config["proxy-groups"]) {
            if (group && Array.isArray(group.proxies)) {
                group.proxies = group.proxies.filter(proxyName =>
                    !removedRegionGroups.has(proxyName)
                );
            }
        }
    }

    // =================================================
    // 20. 重建配置对象，统一 YAML 输出顺序
    // =================================================
    const orderedConfig = {};
    const globalConfigKeys = [
        "mixed-port",
        "allow-lan",
        "bind-address",
        "mode",
        "log-level",
        "external-controller",
        "unified-delay",
        "tcp-concurrent",
        "ipv6"
    ];

    for (const key of globalConfigKeys) {
        if (Object.prototype.hasOwnProperty.call(config, key)) {
            orderedConfig[key] = config[key];
        }
    }

    if (Object.prototype.hasOwnProperty.call(config, "dns")) {
        orderedConfig.dns = config.dns;
    }

    const reservedKeys = new Set([
        ...globalConfigKeys,
        "dns",
        "proxies",
        "proxy-groups",
        "rules"
    ]);

    for (const key of Object.keys(config)) {
        if (!reservedKeys.has(key)) {
            orderedConfig[key] = config[key];
        }
    }

    orderedConfig.proxies = Array.isArray(config.proxies)
        ? config.proxies
        : [];

    orderedConfig["proxy-groups"] = Array.isArray(config["proxy-groups"])
        ? config["proxy-groups"]
        : [];

    orderedConfig.rules = Array.isArray(config.rules)
        ? config.rules
        : [];

    return orderedConfig;
}

// =====================================================
// 21. Sub-Store 文件脚本适配入口
// =====================================================
const source = $content ?? $files?.[0];

if (!source) {
    throw new Error(
        "[Mihomo Aggregated Override] 未获取到输入内容，请检查前置「从订阅添加节点」操作"
    );
}

let config;

try {
    config = typeof source === "string"
        ? ProxyUtils.yaml.safeLoad(source)
        : source;
} catch (error) {
    throw new Error(
        `[Mihomo Aggregated Override] YAML 解析失败：${error.message}`
    );
}

// 兼容 Sub-Store 直接传入 Mihomo 的 proxies 数组。
if (Array.isArray(config)) {
    config = {
        proxies: config
    };
}

if (!config || typeof config !== "object") {
    throw new Error(
        "[Mihomo Aggregated Override] 输入不是有效的 Mihomo 配置"
    );
}

if (!Array.isArray(config.proxies)) {
    config.proxies = [];
}

const result = main(config);

if (!result || typeof result !== "object") {
    throw new Error("[Mihomo Aggregated Override] 配置生成失败");
}

$content = ProxyUtils.yaml.safeDump(result);

console.log("[Mihomo Aggregated Override] 配置生成成功");
console.log(`[Mihomo Aggregated Override] 节点数量：${(result.proxies || []).length}`);
console.log(`[Mihomo Aggregated Override] 策略组数量：${(result["proxy-groups"] || []).length}`);
console.log(`[Mihomo Aggregated Override] 规则数量：${(result.rules || []).length}`);
