// 老狗机场专用覆写脚本
// 基础组、服务分流组、地区组、分流规则和 DNS 与 mihomo_common_overwrite.js 保持一致；
// 地区使用静态 regionConfigs，并在其下按老狗节点的 [精品]、[优选]、[经济] 标签拆分子组。

function main(config) {
    if (!config || typeof config !== "object") {
        return config;
    }

    // =========================
    // 1. 基础配置
    // =========================

    const testUrl = "https://www.gstatic.com/generate_204";
    const directTestUrl = "https://www.baidu.com";
    const interval = 180;

    // =========================
    // 2. 代理组名称
    // =========================

    const proxyGroupName = "🚀 Proxy";
    const directGroupName = "➡️直连";
    const manualGroupName = "🎛️ 手动选择";

    // =========================
    // 3. 地区配置
    // 与 mihomo_common_overwrite.js 使用相同的静态地区关键词。
    // =========================

    const regionConfigs = [
        {
            name: "🇭🇰 香港",
            keywords: ["香港", "港", "HK", "Hong Kong"]
        },
        {
            name: "🇯🇵 日本",
            keywords: ["日本", "JP", "Japan"]
        },
        {
            name: "🇸🇬 新加坡",
            keywords: ["新加坡", "SG", "Singapore"]
        },
        {
            name: "🇹🇼 台湾",
            keywords: ["台湾", "TW", "Taiwan"]
        },
        {
            name: "🇺🇸 美国",
            keywords: ["美国", "US", "United States"]
        },
        {
            name: "🇬🇧 英国",
            keywords: ["英国", "UK", "United Kingdom", "London"]
        },
        {
            name: "🇩🇪 德国",
            keywords: ["德国", "德國", "Germany", "German", "Frankfurt", "法兰克福"]
        }
    ];

    const tierOrder = ["精品", "优选", "经济"];

    function parseTier(nodeName) {
        const match = nodeName.match(/^\[(精品|优选|经济)\]/);
        return match ? match[1] : "";
    }

    function tierGroupName(region, tier) {
        const separatorIndex = region.name.indexOf(" ");
        const flag = region.name.slice(0, separatorIndex);
        const regionName = region.name.slice(separatorIndex + 1);
        return `${flag}[${tier}]${regionName}`;
    }

    const potentialRegionGroupNames = [];

    for (const region of regionConfigs) {
        for (const tier of tierOrder) {
            potentialRegionGroupNames.push(tierGroupName(region, tier));
        }
    }

    // =========================
    // 4. 服务分流代理组配置
    // =========================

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

    // 脚本会创建的全部代理组名称，以及 Clash 内置出站名称。
    // Clash 中节点和代理组/内置出站不能重名，重名会报 duplicate name / ProxyGroup loop，
    // 所以先把这些名称占位，再用它来处理节点重名。
    const reservedGroupNames = new Set([
        proxyGroupName,
        directGroupName,
        manualGroupName,
        "DIRECT",
        "REJECT",
        "REJECT-DROP",
        "PASS",
        "COMPATIBLE",
        ...serviceGroupConfigs.map(item => item.name),
        ...potentialRegionGroupNames
    ]);

    // =========================
    // 5. 节点去重与重命名
    // =========================

    const sourceProxies = Array.isArray(config.proxies) ? config.proxies : [];
    const usedNodeNames = new Set();
    const normalizedProxies = [];
    const allNodeNames = [];

    function uniqueNodeName(base) {
        let name = base;
        let index = 2;

        while (usedNodeNames.has(name)) {
            name = `${base} (${index})`;
            index += 1;
        }

        usedNodeNames.add(name);
        return name;
    }

    for (const proxy of sourceProxies) {
        if (!proxy || typeof proxy !== "object") {
            continue;
        }

        const name = typeof proxy.name === "string" ? proxy.name : "";

        if (!name.trim()) {
            continue;
        }

        // 节点与组/内置出站重名时给节点加后缀，保证组名保持原始命名（不再出现 "英国 (2)"）
        const nameWithSuffix = reservedGroupNames.has(name) ? `${name} (节点)` : name;
        const finalName = uniqueNodeName(nameWithSuffix);

        if (finalName !== name) {
            proxy.name = finalName;
        }

        normalizedProxies.push(proxy);
        allNodeNames.push(finalName);
    }

    // 订阅里可能有重名节点，Clash 会报 "duplicate name"，这里统一去重
    config.proxies = normalizedProxies;

    // =========================
    // 6. 创建地区代理组
    // =========================

    const regionGroups = [];
    const regionNames = [];

    for (const region of regionConfigs) {
        const matchedNodes = allNodeNames.filter(nodeName =>
            region.keywords.some(keyword =>
                nodeName.toLowerCase().includes(keyword.toLowerCase())
            )
        );

        const tierBuckets = new Map();

        for (const nodeName of matchedNodes) {
            const tier = parseTier(nodeName);

            if (!tier) {
                continue;
            }

            if (!tierBuckets.has(tier)) {
                tierBuckets.set(tier, []);
            }

            tierBuckets.get(tier).push(nodeName);
        }

        for (const tier of tierOrder) {
            const tierNodes = tierBuckets.get(tier);

            // 原始配置中没有该地区档位节点时不创建代理组
            if (!tierNodes || tierNodes.length === 0) {
                continue;
            }

            const groupName = tierGroupName(region, tier);

            regionGroups.push({
                name: groupName,
                type: "url-test",
                proxies: tierNodes,
                url: testUrl,
                interval: interval
            });

            regionNames.push(groupName);
        }
    }

    // =========================
    // 7. 创建直连组
    // =========================

    const directGroup = {
        name: directGroupName,
        type: "url-test",
        proxies: ["DIRECT"],
        url: directTestUrl,
        interval: interval
    };

    // =========================
    // 8. 创建手动选择组
    // =========================

    // 没有任何可用节点时回退到 DIRECT
    const nodeTargets = allNodeNames.length > 0
        ? [...allNodeNames]
        : ["DIRECT"];

    const manualGroup = {
        name: manualGroupName,
        type: "select",
        proxies: [...nodeTargets]
    };

    // =========================
    // 9. 创建 Proxy 主选择组
    // =========================

    const defaultProxyTarget = regionNames[0] || manualGroupName;

    const proxyGroup = {
        name: proxyGroupName,
        type: "select",
        proxies: [
            directGroupName,
            manualGroupName,
            "REJECT",
            ...regionNames
        ],
        "default-selected": defaultProxyTarget
    };

    // =========================
    // 10. 公共代理选项
    // =========================

    const commonProxies = [
        proxyGroupName,
        directGroupName,
        manualGroupName,
        "REJECT",
        ...regionNames
    ];

    // =========================
    // 11. 创建服务分流代理组
    // =========================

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

    // =========================
    // 12. 整体替换原始代理组
    // =========================

    config["proxy-groups"] = [
        proxyGroup,
        directGroup,
        manualGroup,
        ...regionGroups,
        ...serviceGroups
    ];

    // =========================
    // 13. 全量替换分流规则
    // =========================

    config.rules = [
        // 私有网络域名
        "GEOSITE,private,DIRECT",

        // AI
        "GEOSITE,category-ai-!cn,🤖 AI",

        // YouTube
        "GEOSITE,youtube,▶️ YouTube",

        // TikTok
        "GEOSITE,tiktok,🎵 TikTok",

        // Netflix
        "GEOSITE,netflix,🎬 Netflix",
        "GEOIP,netflix,🎬 Netflix,no-resolve",

        // Google
        "GEOSITE,google,🔎 Google",
        "GEOIP,google,🔎 Google,no-resolve",

        // Oracle
        "GEOSITE,oracle,🅾️ Oracle",

        // GitHub
        "GEOSITE,github,🐙 GitHub",

        // Apple APNs
        "DOMAIN-SUFFIX,push.apple.com,🍎 Apple-APNs",
        "DOMAIN-SUFFIX,push-apple.com,🍎 Apple-APNs",
        "DOMAIN-SUFFIX,courier-push-apple.com,🍎 Apple-APNs",
        "DOMAIN-SUFFIX,courier-push-apple.com.akadns.net,🍎 Apple-APNs",

        // Apple 基础服务
        "DOMAIN-SUFFIX,apple.com.cn,🍎 Apple-基础服务",
        "DOMAIN-SUFFIX,cdn-apple.com,🍎 Apple-基础服务",
        "DOMAIN-SUFFIX,icloud.com.cn,🍎 Apple-基础服务",
        "DOMAIN-SUFFIX,icloud-content.com.cn,🍎 Apple-基础服务",
        "DOMAIN-SUFFIX,icloud.net.cn,🍎 Apple-基础服务",
        "DOMAIN-SUFFIX,time.apple.com,🍎 Apple-基础服务",
        "DOMAIN-SUFFIX,time-macos.apple.com,🍎 Apple-基础服务",
        "DOMAIN-KEYWORD,iosapps,🍎 Apple-基础服务",

        // Apple
        "DOMAIN-KEYWORD,apple,🍎 Apple",

        // Microsoft
        "GEOSITE,microsoft,💻 Microsoft",

        // Telegram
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

        // Twitter / X
        "GEOSITE,twitter,🐦 Twitter",
        "GEOIP,twitter,🐦 Twitter,no-resolve",

        // Meta（Facebook / Instagram / WhatsApp / Threads）
        "GEOSITE,meta,📘 Meta",
        "GEOIP,facebook,📘 Meta,no-resolve",

        // Steam 基础服务
        "DOMAIN,steamcdn-a.akamaihd.net,🎮 Steam-基础服务",
        "DOMAIN-SUFFIX,steamcontent.com,🎮 Steam-基础服务",
        "DOMAIN-SUFFIX,steamserver.net,🎮 Steam-基础服务",
        "DOMAIN-SUFFIX,oss-accelerate.aliyuncs.com,🎮 Steam-基础服务",

        // Steam
        "DOMAIN-KEYWORD,steam,🎮 Steam",

        // Ubisoft 商城
        "DOMAIN,store.ubi.com,🛍️ Ubisoft-商城",
        "DOMAIN,store.ubisoft.com,🛍️ Ubisoft-商城",
        "DOMAIN,store-sessions.ecom.ubi.com,🛍️ Ubisoft-商城",
        "DOMAIN-KEYWORD,uplay-savegames,🛍️ Ubisoft-商城",

        // Ubisoft
        "DOMAIN-KEYWORD,ubi,🎮 Ubisoft",
        "DOMAIN-KEYWORD,ubisoft,🎮 Ubisoft",

        // PlayStation 连通性测试 -> 直连
        "DOMAIN,ena.net.playstation.net,🕹️ PlayStation-基础服务",

        // PlayStation NAT类型检测 -> 直连
        "DOMAIN-SUFFIX,stun.playstation.net,🕹️ PlayStation-基础服务",

        // PlayStation 游戏下载 / 系统更新 -> 直连
        "DOMAIN-SUFFIX,prod.dl.playstation.net,🕹️ PlayStation-基础服务",
        "DOMAIN-SUFFIX,update.playstation.net,🕹️ PlayStation-基础服务",

        // PlayStation
        "DOMAIN-KEYWORD,playstation,🕹️ PlayStation",

        // SpeedTest
        "GEOSITE,speedtest,⏱️ SpeedTest",
        "DOMAIN-KEYWORD,speedtest,⏱️ SpeedTest",

        // DNS 泄露检测网站
        "DOMAIN-SUFFIX,browserleaks.com,🛰️ DNS与IP检测",
        "DOMAIN-SUFFIX,browserleaks.org,🛰️ DNS与IP检测",
        "DOMAIN-KEYWORD,browserleaks,🛰️ DNS与IP检测",
        "DOMAIN-SUFFIX,dnsleaktest.com,🛰️ DNS与IP检测",
        "DOMAIN-SUFFIX,dnsleak.com,🛰️ DNS与IP检测",
        "DOMAIN-SUFFIX,ipleak.net,🛰️ DNS与IP检测",
        "DOMAIN-SUFFIX,whoer.net,🛰️ DNS与IP检测",
        "DOMAIN-SUFFIX,dnscheck.tools,🛰️ DNS与IP检测",

        // 国际 IP 检测网站
        "DOMAIN-SUFFIX,ip.sb,🛰️ DNS与IP检测",
        "DOMAIN-SUFFIX,ipwho.is,🛰️ DNS与IP检测",
        "DOMAIN-SUFFIX,ipapi.is,🛰️ DNS与IP检测",

        // 国外 CDN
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

        // 国外
        "GEOSITE,geolocation-!cn,🌐 国外",

        // 国内
        "GEOSITE,cn,🇨🇳 国内",
        "GEOIP,CN,🇨🇳 国内,no-resolve",

        // 最终兜底
        "MATCH,🐟 漏网之鱼"
    ];

    // =========================
    // 16. DNS 配置
    // =========================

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

    // 仅当原始配置使用 fake-ip 模式时才覆写 fake-ip 相关配置。
    // mihomo 在未显式设置 enhanced-mode 时默认使用 fake-ip。
    const dnsMode = String(config.dns["enhanced-mode"] || "fake-ip")
        .trim()
        .toLowerCase();

    if (dnsMode === "fake-ip") {
        // Fake-IP 黑名单模式
        config.dns["fake-ip-filter-mode"] = "blacklist";

        // fake-ip-filter 增量追加，保留原始配置中已有的过滤项
        config.dns["fake-ip-filter"] =
            Array.isArray(config.dns["fake-ip-filter"])
                ? config.dns["fake-ip-filter"]
                : [];

        const fakeIpFilters = [
            "geosite:cn",
            "geosite:private",
            "ena.net.playstation.net",
            "+.stun.playstation.net",
            "*.msftncsi.com",
            "*.msftconnecttest.com"
        ];

        for (const filter of fakeIpFilters) {
            if (!config.dns["fake-ip-filter"].includes(filter)) {
                config.dns["fake-ip-filter"].push(filter);
            }
        }
    }

    // =========================
    // 17. 地区代理组最终关键词复核
    // =========================

    const regionValidationConfigs = [
        {name: "香港", keywords: ["香港", "HK"]},
        {name: "日本", keywords: ["日本", "JP"]},
        {name: "新加坡", keywords: ["新加坡", "SG"]},
        {name: "台湾", keywords: ["台湾", "TW"]},
        {name: "美国", keywords: ["美国", "US"]},
        {name: "英国", keywords: ["英国", "UK"]},
        {name: "德国", keywords: ["德国", "DE"]}
    ];
    const removedRegionGroups = new Set();

    for (const group of config["proxy-groups"]) {
        if (!group || group.type !== "url-test" ||
            typeof group.name !== "string" ||
            !Array.isArray(group.proxies)) {
            continue;
        }

        const region = regionValidationConfigs.find(item =>
            group.name.includes(item.name)
        );

        if (!region) {
            continue;
        }

        group.proxies = group.proxies.filter(proxyName =>
            typeof proxyName === "string" &&
            region.keywords.some(keyword =>
                proxyName.toLowerCase().includes(keyword.toLowerCase())
            )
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

    // 地区组被复核移除后，确保 Proxy 默认项仍然存在
    const defaultProxyGroup = config["proxy-groups"].find(group =>
        group && group.name === proxyGroupName
    );
    if (defaultProxyGroup && Array.isArray(defaultProxyGroup.proxies)) {
        const availableRegionNames = config["proxy-groups"]
            .filter(group =>
                group && group.type === "url-test" &&
                typeof group.name === "string" &&
                regionValidationConfigs.some(item => group.name.includes(item.name))
            )
            .map(group => group.name);
        const firstAvailableRegion = defaultProxyGroup.proxies.find(name =>
            availableRegionNames.includes(name)
        );
        defaultProxyGroup["default-selected"] = firstAvailableRegion || manualGroupName;
    }

    return config;
}
