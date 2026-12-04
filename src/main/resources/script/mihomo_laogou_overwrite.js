// 老狗机场专用覆写脚本
// 基础组、服务分流组、分流规则和 DNS 复用 mihomo_common_overwrite.js；
// 地区组按 国旗[档位][住宅]地区 命名（如 🇺🇸[精品]美国、🇺🇸[经济][住宅]美国），
// 地区顺序：香港、日本、新加坡、美国、台湾优先，其余按原始节点列表出现顺序；
// 同一地区内档位顺序：精品 -> 优选 -> 经济。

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
    const autoGroupName = "⚡ 自动选择";
    const fallbackGroupName = "🔁 故障转移";

    // =========================
    // 3. 地区/档位配置
    // 老狗机场节点名形如 [精品]日本-东京-B3-31、[经济][住宅]美国-洛杉矶-ISP-01C8。
    // 地区组按“档位 + 地区”拆分，例如 [精品]美国、[经济]美国；
    // 同一地区内按 精品 -> 优选 -> 经济 排列。
    // =========================

    const tierOrder = ["精品", "优选", "经济"];

    // 地区排序：这些地区优先，其余地区按原始代理节点列表中的出现顺序
    const regionPriority = ["香港", "日本", "新加坡", "美国", "台湾"];

    // 地区国旗
    const regionFlags = {
        "香港": "🇭🇰",
        "澳门": "🇲🇴",
        "台湾": "🇹🇼",
        "日本": "🇯🇵",
        "韩国": "🇰🇷",
        "新加坡": "🇸🇬",
        "马来西亚": "🇲🇾",
        "泰国": "🇹🇭",
        "越南": "🇻🇳",
        "菲律宾": "🇵🇭",
        "印度尼西亚": "🇮🇩",
        "印尼": "🇮🇩",
        "印度": "🇮🇳",
        "柬埔寨": "🇰🇭",
        "蒙古": "🇲🇳",
        "哈萨克斯坦": "🇰🇿",
        "美国": "🇺🇸",
        "加拿大": "🇨🇦",
        "墨西哥": "🇲🇽",
        "巴西": "🇧🇷",
        "阿根廷": "🇦🇷",
        "智利": "🇨🇱",
        "哥伦比亚": "🇨🇴",
        "秘鲁": "🇵🇪",
        "英国": "🇬🇧",
        "爱尔兰": "🇮🇪",
        "法国": "🇫🇷",
        "德国": "🇩🇪",
        "荷兰": "🇳🇱",
        "比利时": "🇧🇪",
        "瑞士": "🇨🇭",
        "奥地利": "🇦🇹",
        "瑞典": "🇸🇪",
        "挪威": "🇳🇴",
        "芬兰": "🇫🇮",
        "丹麦": "🇩🇰",
        "波兰": "🇵🇱",
        "捷克": "🇨🇿",
        "匈牙利": "🇭🇺",
        "罗马尼亚": "🇷🇴",
        "希腊": "🇬🇷",
        "意大利": "🇮🇹",
        "西班牙": "🇪🇸",
        "葡萄牙": "🇵🇹",
        "俄罗斯": "🇷🇺",
        "乌克兰": "🇺🇦",
        "土耳其": "🇹🇷",
        "以色列": "🇮🇱",
        "阿联酋": "🇦🇪",
        "迪拜": "🇦🇪",
        "沙特": "🇸🇦",
        "卡塔尔": "🇶🇦",
        "科威特": "🇰🇼",
        "南非": "🇿🇦",
        "埃及": "🇪🇬",
        "澳大利亚": "🇦🇺",
        "澳洲": "🇦🇺",
        "新西兰": "🇳🇿",
        "中国": "🇨🇳",
        "大陆": "🇨🇳"
    };

    function regionFlag(region) {
        return regionFlags[region] || "🏳️";
    }

    function regionRank(region) {
        const index = regionPriority.indexOf(region);
        return index === -1 ? regionPriority.length : index;
    }

    function tierRank(tier) {
        const index = tierOrder.indexOf(tier);
        return index === -1 ? tierOrder.length : index;
    }

    function parseNodeTag(nodeName) {
        const match = nodeName.match(/^((?:\[[^\]]+\])+)/);

        if (!match) {
            return null;
        }

        const tags = (match[1].match(/\[[^\]]+\]/g) || [])
            .map(tag => tag.slice(1, -1));
        const tier = tags.length > 0 ? tags[0] : "";
        const residential = tags.indexOf("住宅") !== -1;
        const rest = nodeName.slice(match[0].length);
        const region = rest.split("-")[0].trim();

        if (!tier || !region) {
            return null;
        }

        return {
            tier: tier,
            region: region,
            residential: residential
        };
    }

    function groupNameOf(region, tier, residential) {
        return `${regionFlag(region)}[${tier}]${residential ? "[住宅]" : ""}${region}`;
    }

    // 先根据原始节点名收集所有“档位 + 地区”组名，用于节点重名保护
    const preGroupNames = new Set();

    for (const proxy of (Array.isArray(config.proxies) ? config.proxies : [])) {
        if (!proxy || typeof proxy.name !== "string") {
            continue;
        }

        const tag = parseNodeTag(proxy.name);

        if (tag) {
            preGroupNames.add(
                groupNameOf(tag.region, tag.tier, tag.residential)
            );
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
        {name: "🍎 Apple"},
        {name: "💻 Microsoft"},
        {name: "✈️ Telegram"},
        {name: "🐦 Twitter"},
        {name: "📘 Meta"},
        {name: "🎮 Steam-基础服务", defaultSelected: directGroupName},
        {name: "🎮 Steam"},
        {name: "🛍️ Ubisoft-商城"},
        {name: "🎮 Ubisoft", defaultSelected: directGroupName},
        {name: "🕹️ PlayStation-基础服务", defaultSelected: proxyGroupName},
        {name: "🕹️ PlayStation", defaultSelected: proxyGroupName},
        {name: "⏱️ SpeedTest", defaultSelected: directGroupName},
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
        autoGroupName,
        fallbackGroupName,
        "DIRECT",
        "REJECT",
        "REJECT-DROP",
        "PASS",
        "COMPATIBLE",
        ...serviceGroupConfigs.map(item => item.name),
        ...preGroupNames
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
    // 6. 创建“档位 + 地区”代理组
    // =========================

    const regionGroups = [];
    const regionNames = [];
    const realNodeNames = [];
    const regionOrder = [];
    const regionBuckets = new Map();

    for (const nodeName of allNodeNames) {
        const tag = parseNodeTag(nodeName);

        if (!tag) {
            continue;
        }

        realNodeNames.push(nodeName);

        if (!regionBuckets.has(tag.region)) {
            regionBuckets.set(tag.region, new Map());
            regionOrder.push(tag.region);
        }

        // 同一档位下，普通节点与 [住宅] 节点分为两个组
        const bucketKey = `${tag.tier}|${tag.residential ? "1" : "0"}`;
        const buckets = regionBuckets.get(tag.region);

        if (!buckets.has(bucketKey)) {
            buckets.set(bucketKey, {
                tier: tag.tier,
                residential: tag.residential,
                nodes: []
            });
        }

        buckets.get(bucketKey).nodes.push(nodeName);
    }

    const regionIndex = new Map(
        regionOrder.map((region, index) => [region, index])
    );
    const orderedRegions = [...regionOrder].sort((a, b) => {
        const rankDiff = regionRank(a) - regionRank(b);

        if (rankDiff !== 0) {
            return rankDiff;
        }

        return regionIndex.get(a) - regionIndex.get(b);
    });

    for (const region of orderedRegions) {
        const buckets = [...regionBuckets.get(region).values()]
            .sort((a, b) => {
                const rankDiff = tierRank(a.tier) - tierRank(b.tier);

                if (rankDiff !== 0) {
                    return rankDiff;
                }

                return (a.residential ? 1 : 0) - (b.residential ? 1 : 0);
            });

        for (const bucket of buckets) {
            const groupName = groupNameOf(
                region,
                bucket.tier,
                bucket.residential
            );

            regionGroups.push({
                name: groupName,
                type: "url-test",
                proxies: bucket.nodes,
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

    // 没有任何可用节点时回退到 DIRECT；只使用带档位标签的真实节点
    const nodeTargets = realNodeNames.length > 0
        ? [...realNodeNames]
        : ["DIRECT"];

    const manualGroup = {
        name: manualGroupName,
        type: "select",
        proxies: [...nodeTargets]
    };

    // =========================
    // 9. 创建自动选择组
    // =========================

    const autoGroup = {
        name: autoGroupName,
        type: "url-test",
        proxies: [...nodeTargets],
        url: testUrl,
        interval: interval
    };

    // =========================
    // 10. 创建故障转移组
    // =========================

    const fallbackGroup = {
        name: fallbackGroupName,
        type: "fallback",
        proxies: [...nodeTargets],
        url: testUrl,
        interval: interval
    };

    // =========================
    // 11. 创建 Proxy 主选择组
    // =========================

    const proxyGroup = {
        name: proxyGroupName,
        type: "select",
        proxies: [
            directGroupName,
            manualGroupName,
            autoGroupName,
            fallbackGroupName,
            "REJECT",
            ...regionNames
        ],
        "default-selected": autoGroupName
    };

    // =========================
    // 12. 公共代理选项
    // =========================

    const commonProxies = [
        proxyGroupName,
        directGroupName,
        manualGroupName,
        autoGroupName,
        fallbackGroupName,
        "REJECT",
        ...regionNames
    ];

    // =========================
    // 13. 创建服务分流代理组
    // =========================

    const serviceGroups = serviceGroupConfigs.map(item => ({
        name: item.name,
        type: "select",
        proxies: [...commonProxies],
        "default-selected": item.defaultSelected || proxyGroupName
    }));

    // =========================
    // 14. 整体替换原始代理组
    // =========================

    config["proxy-groups"] = [
        proxyGroup,
        directGroup,
        manualGroup,
        autoGroup,
        fallbackGroup,
        ...serviceGroups,
        ...regionGroups
    ];

    // =========================
    // 15. 全量替换分流规则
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

        // Apple 基础服务
        "DOMAIN-SUFFIX,push.apple.com,🍎 Apple-基础服务",
        "DOMAIN-SUFFIX,push-apple.com,🍎 Apple-基础服务",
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

        // PlayStation
        "DOMAIN-KEYWORD,playstation,🕹️ PlayStation",

        // SpeedTest
        "GEOSITE,speedtest,⏱️ SpeedTest",
        "DOMAIN-KEYWORD,speedtest,⏱️ SpeedTest",

        // DNS 泄露检测网站
        "DOMAIN-SUFFIX,browserleaks.com,🌐 国外",
        "DOMAIN-SUFFIX,browserleaks.org,🌐 国外",
        "DOMAIN-KEYWORD,browserleaks,🌐 国外",
        "DOMAIN-SUFFIX,dnsleaktest.com,🌐 国外",
        "DOMAIN-SUFFIX,dnsleak.com,🌐 国外",
        "DOMAIN-SUFFIX,ipleak.net,🌐 国外",
        "DOMAIN-SUFFIX,whoer.net,🌐 国外",
        "DOMAIN-SUFFIX,dnscheck.tools,🌐 国外",

        // 国际 IP 检测网站
        "DOMAIN-SUFFIX,ip.sb,🌐 国外",
        "DOMAIN-SUFFIX,ipwho.is,🌐 国外",
        "DOMAIN-SUFFIX,ipapi.is,🌐 国外",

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

        // fake-ip-filter 增量追加局域网域名，保留已有配置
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

    return config;
}
