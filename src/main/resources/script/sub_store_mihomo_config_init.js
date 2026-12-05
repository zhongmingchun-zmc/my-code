/**
 * Mihomo Common Override
 *
 * Version: 1.0.2
 * Runtime: Sub-Store
 *
 * 功能：
 * 1. 节点去重与重命名
 * 2. 自动识别地区节点并创建地区策略组
 * 3. 创建 Proxy 主策略组
 * 4. 创建手动选择、自动选择、故障转移策略组
 * 5. 创建 25 个服务分流策略组
 * 6. 生成完整分流规则
 * 7. 配置 DNS、DoH、Fake-IP
 * 8. 统一 Mihomo 根级配置和 YAML 输出顺序
 *
 * Sub-Store 文件脚本：
 * 前置操作：从订阅添加节点
 * 当前操作：引用本公共 JavaScript 文件
 */

// =====================================================
// 1. Mihomo 原始覆写逻辑
// =====================================================
function main(config) {
    if (!config || typeof config !== "object" || Array.isArray(config)) {
        return config;
    }

    // =================================================
    // 1.1 Mihomo 基础配置
    // =====================================================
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


    const shenzhenHongKongGroupName = "🇭🇰深港专线";
    const shenzhenHongKongPattern = /^深港专线\d*(?:\[[^\]]+\])+$/;

    // =================================================
    // 3. 地区配置
    // =================================================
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
    // 5. 预留策略组名称
    // =====================================================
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
        shenzhenHongKongGroupName,
        ...serviceGroupConfigs.map(item => item.name),
        ...regionConfigs.map(region => region.name)
    ]);

    // =================================================
    // 6. 节点去重与重命名
    // =================================================
    const sourceProxies = Array.isArray(config.proxies)
        ? config.proxies
        : [];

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

    for (const proxy of sourceProxies) {
        if (!proxy || typeof proxy !== "object") {
            continue;
        }

        const name = typeof proxy.name === "string"
            ? proxy.name
            : "";

        if (!name.trim()) {
            continue;
        }

        const nameWithSuffix = reservedGroupNames.has(name)
            ? `${name} (节点)`
            : name;

        const finalName = uniqueNodeName(nameWithSuffix);

        if (finalName !== name) {
            proxy.name = finalName;
        }

        normalizedProxies.push(proxy);
        allNodeNames.push(finalName);
    }

    config.proxies = normalizedProxies;

    // =================================================
    // 7. 创建地区代理组
    // =================================================
    const regionGroups = [];
    const regionNames = [];
    const deepHongKongNodeNames = allNodeNames.filter(nodeName =>
        shenzhenHongKongPattern.test(nodeName)
    );
    const deepHongKongNodeSet = new Set(deepHongKongNodeNames);
    const deepHongKongGroup = deepHongKongNodeNames.length > 0
        ? {
            name: shenzhenHongKongGroupName,
            type: "url-test",
            proxies: deepHongKongNodeNames,
            url: testUrl,
            interval: interval
        }
        : null;

    for (const region of regionConfigs) {
        const matchedNodes = allNodeNames.filter(nodeName =>
            !deepHongKongNodeSet.has(nodeName) &&
            region.keywords.some(keyword =>
                nodeName.toLowerCase().includes(keyword.toLowerCase())
            )
        );

        if (matchedNodes.length > 0) {
            regionGroups.push({
                name: region.name,
                type: "url-test",
                proxies: matchedNodes,
                url: testUrl,
                interval: interval
            });

            regionNames.push(region.name);
        }

        // 深港专线固定放在香港地区组后面；没有普通香港节点时，
        // 也放在香港原本所在的地区顺序位置。
        if (region.name === "🇭🇰 香港" && deepHongKongGroup) {
            regionGroups.push(deepHongKongGroup);
            regionNames.push(shenzhenHongKongGroupName);
        }
    }

    // =================================================
    // 8. 创建直连组
    // =================================================
    const directGroup = {
        name: directGroupName,
        type: "url-test",
        proxies: ["DIRECT"],
        url: directTestUrl,
        interval: interval
    };

    // =================================================
    // 9. 创建手动选择组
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
    // 10. 创建自动选择组
    // =================================================
    const autoGroup = {
        name: autoGroupName,
        type: "url-test",
        proxies: [...nodeTargets],
        url: testUrl,
        interval: interval
    };

    // =================================================
    // 11. 创建故障转移组
    // =================================================
    const fallbackGroup = {
        name: fallbackGroupName,
        type: "fallback",
        proxies: [...nodeTargets],
        url: testUrl,
        interval: interval
    };

    // =================================================
    // 12. 创建 Proxy 主选择组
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
    // 13. 公共代理选项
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

    // =================================================
    // 14. 创建服务分流代理组
    // =================================================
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
    // 15. 整体替换原始代理组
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
    // 16. 分流规则
    // =================================================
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

        // Meta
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

        // PlayStation 连通性测试
        "DOMAIN,ena.net.playstation.net,🕹️ PlayStation-基础服务",

        // PlayStation NAT 类型检测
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

    // =================================================
    // 17. DNS 配置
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

    // =================================================
    // 18. Fake-IP 配置
    // =================================================
    // 上游未设置 enhanced-mode 时，默认启用 Fake-IP；
    // 如果上游明确指定 redir-host，则尊重上游设置。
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
    // 19. 重建配置对象，统一 YAML 输出顺序
    // =================================================
    const orderedConfig = {};

    // 第一部分：Mihomo 基础配置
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

    // 第二部分：DNS 配置
    if (Object.prototype.hasOwnProperty.call(config, "dns")) {
        orderedConfig.dns = config.dns;
    }

    // 保留其他上游根级配置，放在 DNS 与 proxies 之间，避免丢失字段。
    // 如 tun、sniffer、profile、geodata-mode 等。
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

    // 第三部分：代理节点
    orderedConfig.proxies = Array.isArray(config.proxies)
        ? config.proxies
        : [];

    // 第四部分：代理策略组
    orderedConfig["proxy-groups"] = Array.isArray(config["proxy-groups"])
        ? config["proxy-groups"]
        : [];

    // 第五部分：分流规则，确保 rules 是最后一个根级配置
    orderedConfig.rules = Array.isArray(config.rules)
        ? config.rules
        : [];

    // =================================================
    // 21. 地区代理组最终关键词复核
    // =================================================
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

    for (const group of orderedConfig["proxy-groups"]) {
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
        orderedConfig["proxy-groups"] = orderedConfig["proxy-groups"].filter(group =>
            !(group && removedRegionGroups.has(group.name))
        );

        for (const group of orderedConfig["proxy-groups"]) {
            if (group && Array.isArray(group.proxies)) {
                group.proxies = group.proxies.filter(proxyName =>
                    !removedRegionGroups.has(proxyName)
                );
            }
        }
    }

    return orderedConfig;
}

// =====================================================
// 20. Sub-Store 文件脚本适配入口
// =====================================================
const source = $content ?? $files?.[0];

if (!source) {
    throw new Error(
        "[Mihomo Override] 未获取到输入内容，请检查前置「从订阅添加节点」操作"
    );
}

let config;

try {
    config = typeof source === "string"
        ? ProxyUtils.yaml.safeLoad(source)
        : source;
} catch (error) {
    throw new Error(
        `[Mihomo Override] YAML 解析失败：${error.message}`
    );
}

if (!config || typeof config !== "object" || Array.isArray(config)) {
    throw new Error("[Mihomo Override] 输入不是有效的 Mihomo 配置");
}

if (!Array.isArray(config.proxies)) {
    config.proxies = [];
}

const result = main(config);

if (!result || typeof result !== "object") {
    throw new Error("[Mihomo Override] 配置生成失败");
}

$content = ProxyUtils.yaml.safeDump(result);




console.log("[Mihomo Override] 配置生成成功");
console.log(`[Mihomo Override] 节点数量：${(result.proxies || []).length}`);
console.log(`[Mihomo Override] 策略组数量：${(result["proxy-groups"] || []).length}`);
console.log(`[Mihomo Override] 规则数量：${(result.rules || []).length}`);
