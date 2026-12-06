function main(config) {
    if (!config || typeof config !== "object") {
        return config;
    }

    // =========================
    // 1. 基础配置
    // =========================

    const testUrl = "https://www.gstatic.com/generate_204";
    const directTestUrl = "https://www.baidu.com";
    const interval = "180s";
    const ruleSetHttpClientTag = "rule-set-download";

    const nonNodeTypes = {
        direct: true,
        block: true,
        dns: true,
        selector: true,
        urltest: true
    };

    const sourceOutbounds = Array.isArray(config.outbounds)
        ? config.outbounds
        : [];

    const nodeOutbounds = [];
    const allNodeNames = [];
    const nodeNameSet = new Set();

    for (const outbound of sourceOutbounds) {
        if (!outbound || typeof outbound !== "object") {
            continue;
        }

        const type = String(outbound.type || "").toLowerCase();
        const tag = outbound.tag;

        if (nonNodeTypes[type] || !tag || nodeNameSet.has(tag)) {
            continue;
        }

        nodeNameSet.add(tag);
        allNodeNames.push(tag);
        nodeOutbounds.push(outbound);
    }

    // =========================
    // 2. 生成唯一组名
    // =========================

    const usedTags = new Set(allNodeNames);

    function uniqueTag(base) {
        let tag = base;
        let index = 2;

        while (usedTags.has(tag)) {
            tag = `${base} (${index})`;
            index += 1;
        }

        usedTags.add(tag);
        return tag;
    }

    const directGroupName = uniqueTag("➡️直连");
    const manualGroupName = uniqueTag("🎛️ 手动选择");
    const proxyGroupName = uniqueTag("🚀 Proxy");
    const rejectTag = uniqueTag("REJECT");
    const directOutboundTag = uniqueTag("DIRECT");

    // =========================
    // 3. 创建地区代理组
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

    const regionGroups = [];
    const regionNames = [];

    function createRegionGroup(region) {
        const matchedNodes = allNodeNames.filter(nodeName =>
            region.keywords.some(keyword =>
                nodeName.toLowerCase().includes(keyword.toLowerCase())
            )
        );

        // 原始配置中没有该地区节点时不创建代理组，避免引用不存在的出站
        if (matchedNodes.length === 0) {
            return null;
        }

        const name = uniqueTag(region.name);

        return {
            name: name,
            group: {
                type: "urltest",
                tag: name,
                outbounds: matchedNodes,
                url: testUrl,
                interval: interval,
                interrupt_exist_connections: true
            }
        };
    }

    for (const region of regionConfigs) {
        const created = createRegionGroup(region);

        if (!created) {
            continue;
        }

        regionGroups.push(created.group);
        regionNames.push(created.name);
    }

    // =========================
    // 4. 创建基础代理组
    // =========================

    const nodeTargets = allNodeNames.length > 0
        ? [...allNodeNames]
        : [directGroupName];

    const directOutbound = {
        type: "direct",
        tag: directOutboundTag
    };

    const directGroup = {
        type: "urltest",
        tag: directGroupName,
        outbounds: [directOutboundTag],
        url: directTestUrl,
        interval: interval,
        tolerance: 50,
        interrupt_exist_connections: true
    };

    const manualGroup = {
        type: "selector",
        tag: manualGroupName,
        outbounds: [...nodeTargets],
        default: nodeTargets[0],
        interrupt_exist_connections: true
    };

    const commonProxies = [
        proxyGroupName,
        directGroupName,
        manualGroupName,
        rejectTag,
        ...regionNames
    ];

    const defaultProxyTarget = regionNames[0] || manualGroupName;

    const proxyGroup = {
        type: "selector",
        tag: proxyGroupName,
        outbounds: [
            directGroupName,
            manualGroupName,
            rejectTag,
            ...regionNames
        ],
        default: defaultProxyTarget,
        interrupt_exist_connections: true
    };

    const rejectOutbound = {
        type: "block",
        tag: rejectTag
    };

    // =========================
    // 5. 创建服务分流代理组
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

    const serviceGroups = [];
    const serviceGroupNames = {};

    for (const item of serviceGroupConfigs) {
        const name = uniqueTag(item.name);
        const defaultTag = item.defaultSelected || proxyGroupName;

        serviceGroupNames[item.name] = name;

        serviceGroups.push({
            type: "selector",
            tag: name,
            outbounds: [
                defaultTag,
                ...commonProxies.filter(tag => tag !== defaultTag)
            ],
            default: defaultTag,
            interrupt_exist_connections: true
        });
    }

    // =========================
    // 6. 整体替换原始代理组
    // =========================

    config.outbounds = [
        proxyGroup,
        directGroup,
        manualGroup,
        ...regionGroups,
        ...serviceGroups,
        rejectOutbound,
        directOutbound,
        ...nodeOutbounds
    ];

    // =========================
    // 7. 规则集
    // =========================

    const geositeBase =
        "https://testingcf.jsdelivr.net/gh/SagerNet/sing-geosite@rule-set/";
    const geoipBase =
        "https://testingcf.jsdelivr.net/gh/Loyalsoldier/geoip@release/srs/";

    function geositeRuleSet(tag, name) {
        return {
            tag: tag,
            type: "remote",
            format: "binary",
            url: `${geositeBase}${name}.srs`
        };
    }

    function geoipRuleSet(tag, name) {
        return {
            tag: tag,
            type: "remote",
            format: "binary",
            url: `${geoipBase}${name}.srs`
        };
    }

    const ruleSets = [
        geositeRuleSet("geosite-private", "geosite-private"),
        geositeRuleSet("geosite-category-ai-!cn", "geosite-category-ai-!cn"),
        geositeRuleSet("geosite-youtube", "geosite-youtube"),
        geositeRuleSet("geosite-tiktok", "geosite-tiktok"),
        geositeRuleSet("geosite-netflix", "geosite-netflix"),
        geositeRuleSet("geosite-google", "geosite-google"),
        geositeRuleSet("geosite-oracle", "geosite-oracle"),
        geositeRuleSet("geosite-github", "geosite-github"),
        geositeRuleSet("geosite-microsoft", "geosite-microsoft"),
        geositeRuleSet("geosite-telegram", "geosite-telegram"),
        geositeRuleSet("geosite-twitter", "geosite-twitter"),
        geositeRuleSet("geosite-meta", "geosite-meta"),
        geositeRuleSet("geosite-speedtest", "geosite-speedtest"),
        geositeRuleSet("geosite-playstation", "geosite-playstation"),
        geositeRuleSet("geosite-geolocation-!cn", "geosite-geolocation-!cn"),
        geositeRuleSet("geosite-cn", "geosite-cn"),
        geoipRuleSet("geoip-netflix", "netflix"),
        geoipRuleSet("geoip-google", "google"),
        geoipRuleSet("geoip-telegram", "telegram"),
        geoipRuleSet("geoip-twitter", "twitter"),
        geoipRuleSet("geoip-facebook", "facebook"),
        geoipRuleSet("geoip-cn", "cn")
    ];

    // =========================
    // 8. 全量替换分流规则
    // =========================

    const groups = {
        ai: serviceGroupNames["🤖 AI"],
        youtube: serviceGroupNames["▶️ YouTube"],
        tiktok: serviceGroupNames["🎵 TikTok"],
        netflix: serviceGroupNames["🎬 Netflix"],
        google: serviceGroupNames["🔎 Google"],
        oracle: serviceGroupNames["🅾️ Oracle"],
        github: serviceGroupNames["🐙 GitHub"],
        appleBase: serviceGroupNames["🍎 Apple-基础服务"],
        appleApns: serviceGroupNames["🍎 Apple-APNs"],
        apple: serviceGroupNames["🍎 Apple"],
        microsoft: serviceGroupNames["💻 Microsoft"],
        telegram: serviceGroupNames["✈️ Telegram"],
        twitter: serviceGroupNames["🐦 Twitter"],
        meta: serviceGroupNames["📘 Meta"],
        steamBase: serviceGroupNames["🎮 Steam-基础服务"],
        steam: serviceGroupNames["🎮 Steam"],
        ubisoftStore: serviceGroupNames["🛍️ Ubisoft-商城"],
        ubisoft: serviceGroupNames["🎮 Ubisoft"],
        playstationBase: serviceGroupNames["🕹️ PlayStation-基础服务"],
        playstation: serviceGroupNames["🕹️ PlayStation"],
        speedtest: serviceGroupNames["⏱️ SpeedTest"],
        dnsIpCheck: serviceGroupNames["🛰️ DNS与IP检测"],
        cdn: serviceGroupNames["☁️ CDN"],
        foreign: serviceGroupNames["🌐 国外"],
        cn: serviceGroupNames["🇨🇳 国内"],
        leak: serviceGroupNames["🐟 漏网之鱼"]
    };

    function routeRule(matcher, outbound) {
        return {
            ...matcher,
            action: "route",
            outbound: outbound
        };
    }

    function ruleSetRule(tags, outbound) {
        return routeRule({rule_set: tags}, outbound);
    }

    const route = config.route && typeof config.route === "object"
        ? config.route
        : {};

    route.rules = [
        {action: "sniff"},
        {protocol: "dns", action: "hijack-dns"},

        // 私有网络
        routeRule({ip_is_private: true}, directGroupName),
        ruleSetRule(["geosite-private"], directGroupName),

        // AI
        ruleSetRule(["geosite-category-ai-!cn"], groups.ai),

        // YouTube
        ruleSetRule(["geosite-youtube"], groups.youtube),

        // TikTok
        ruleSetRule(["geosite-tiktok"], groups.tiktok),

        // Netflix
        ruleSetRule(["geosite-netflix"], groups.netflix),
        ruleSetRule(["geoip-netflix"], groups.netflix),

        // Google
        ruleSetRule(["geosite-google"], groups.google),
        ruleSetRule(["geoip-google"], groups.google),

        // Oracle
        ruleSetRule(["geosite-oracle"], groups.oracle),

        // GitHub
        ruleSetRule(["geosite-github"], groups.github),

        // Apple APNs
        routeRule({
            domain_suffix: [
                "push.apple.com",
                "push-apple.com",
                "courier-push-apple.com",
                "courier-push-apple.com.akadns.net"
            ]
        }, groups.appleApns),

        // Apple 基础服务
        routeRule({
            domain_suffix: [
                "apple.com.cn",
                "cdn-apple.com",
                "icloud.com.cn",
                "icloud-content.com.cn",
                "icloud.net.cn",
                "time.apple.com",
                "time-macos.apple.com"
            ]
        }, groups.appleBase),
        routeRule({domain_keyword: ["iosapps"]}, groups.appleBase),

        // Apple
        routeRule({domain_keyword: ["apple"]}, groups.apple),

        // Microsoft
        ruleSetRule(["geosite-microsoft"], groups.microsoft),

        // Telegram
        ruleSetRule(["geosite-telegram"], groups.telegram),
        ruleSetRule(["geoip-telegram"], groups.telegram),
        routeRule({
            ip_cidr: [
                "91.105.192.0/23",
                "91.108.4.0/22",
                "91.108.8.0/22",
                "91.108.12.0/22",
                "91.108.16.0/22",
                "91.108.20.0/22",
                "91.108.56.0/22",
                "149.154.160.0/20",
                "185.76.151.0/24",
                "2001:67c:4e8::/48",
                "2001:b28:f23c::/48",
                "2001:b28:f23d::/48",
                "2001:b28:f23f::/48",
                "2a0a:f280::/32"
            ]
        }, groups.telegram),

        // Twitter / X
        ruleSetRule(["geosite-twitter"], groups.twitter),
        ruleSetRule(["geoip-twitter"], groups.twitter),

        // Meta（Facebook / Instagram / WhatsApp / Threads）
        ruleSetRule(["geosite-meta"], groups.meta),
        ruleSetRule(["geoip-facebook"], groups.meta),

        // Steam 基础服务
        routeRule({domain: ["steamcdn-a.akamaihd.net"]}, groups.steamBase),
        routeRule({
            domain_suffix: [
                "steamcontent.com",
                "steamserver.net",
                "oss-accelerate.aliyuncs.com"
            ]
        }, groups.steamBase),

        // Steam
        routeRule({domain_keyword: ["steam"]}, groups.steam),

        // Ubisoft 商城
        routeRule({
            domain: [
                "store.ubi.com",
                "store.ubisoft.com",
                "store-sessions.ecom.ubi.com"
            ]
        }, groups.ubisoftStore),
        routeRule({domain_keyword: ["uplay-savegames"]}, groups.ubisoftStore),

        // Ubisoft
        routeRule({domain_keyword: ["ubi", "ubisoft"]}, groups.ubisoft),

        // PlayStation 连通性测试
        routeRule({domain: ["ena.net.playstation.net"]}, groups.playstationBase),
        routeRule({
            domain_suffix: ["stun.playstation.net"]
        }, groups.playstationBase),

        // PlayStation
        routeRule({domain_keyword: ["playstation"]}, groups.playstation),

        // SpeedTest
        ruleSetRule(["geosite-speedtest"], groups.speedtest),
        routeRule({domain_keyword: ["speedtest"]}, groups.speedtest),

        // DNS 泄露检测网站
        routeRule({
            domain_suffix: [
                "browserleaks.com",
                "browserleaks.org",
                "dnsleaktest.com",
                "dnsleak.com",
                "ipleak.net",
                "whoer.net",
                "dnscheck.tools"
            ]
        }, groups.dnsIpCheck),
        routeRule({domain_keyword: ["browserleaks"]}, groups.dnsIpCheck),

        // 国际 IP 检测网站
        routeRule({
            domain_suffix: ["ip.sb", "ipwho.is", "ipapi.is"]
        }, groups.dnsIpCheck),

        // 国外 CDN
        routeRule({
            domain_suffix: [
                "akamai.net",
                "akamaihd.net",
                "akamaized.net",
                "akamaiedge.net",
                "edgekey.net",
                "edgesuite.net",
                "cloudflare.com",
                "cloudflare.net",
                "cloudfront.net",
                "fastly.net",
                "fastlylb.net",
                "jsdelivr.net",
                "unpkg.com",
                "bunnycdn.com",
                "bunny.net",
                "b-cdn.net",
                "azureedge.net",
                "msecnd.net",
                "cloudinary.com",
                "imgix.net",
                "kxcdn.com",
                "stackpathdns.com",
                "stackpathcdn.com",
                "bootstrapcdn.com",
                "incapsula.com",
                "impervadns.net",
                "sucuri.net",
                "netlify.app",
                "netlify.com",
                "vercel.app",
                "vercel.com",
                "now.sh",
                "cdn77.org",
                "hwcdn.net"
            ]
        }, groups.cdn),

        // 国外
        ruleSetRule(["geosite-geolocation-!cn"], groups.foreign),

        // 国内
        ruleSetRule(["geosite-cn"], groups.cn),
        ruleSetRule(["geoip-cn"], groups.cn)
    ];

    route.final = groups.leak;
    route.rule_set = ruleSets;
    route.default_http_client = ruleSetHttpClientTag;
    route.default_domain_resolver = {server: "dns-bootstrap"};
    config.route = route;

    const httpClients = Array.isArray(config.http_clients)
        ? config.http_clients
        : [];
    const httpClientIndex = httpClients.findIndex(client =>
        client && client.tag === ruleSetHttpClientTag
    );
    const ruleSetHttpClient = {
        tag: ruleSetHttpClientTag,
        detour: proxyGroupName
    };

    if (httpClientIndex >= 0) {
        httpClients[httpClientIndex] = {
            ...httpClients[httpClientIndex],
            ...ruleSetHttpClient
        };
    } else {
        httpClients.push(ruleSetHttpClient);
    }

    config.http_clients = httpClients;

    // =========================
    // 9. DNS 配置
    // =========================

    const dns = config.dns && typeof config.dns === "object"
        ? config.dns
        : {};

    // 判断原始配置是否使用 fake-ip：sing-box 1.12+ 使用 fakeip DNS server，
    // 旧版本使用 dns.fakeip.enabled。只有原始配置本身是 fake-ip 时才覆写相关配置。
    const originalDnsServers = Array.isArray(dns.servers)
        ? dns.servers
        : [];
    const usesFakeIp =
        originalDnsServers.some(server =>
            server && typeof server === "object" &&
            String(server.type || "").toLowerCase() === "fakeip"
        ) ||
        (dns.fakeip && typeof dns.fakeip === "object" && dns.fakeip.enabled === true);

    // 旧版 dns.fakeip 在 sing-box 1.14 中已被移除，使用新的 fakeip server 时一并清理
    if (usesFakeIp && dns.fakeip) {
        delete dns.fakeip;
    }

    const dnsServerTags = {
        local: "dns-local",
        bootstrap: "dns-bootstrap",
        fakeip: "dns-fakeip"
    };

    const directDefaultOutbounds = new Set([
        directGroupName,
        ...serviceGroupConfigs
            .filter(item => item.defaultSelected === directGroupName)
            .map(item => serviceGroupNames[item.name])
    ]);

    const dnsRouteServers = [];
    const dnsRouteServerByOutbound = new Map();
    let dnsRouteServerIndex = 0;

    function isDomainRuleSetTag(tag) {
        return typeof tag === "string" && tag.startsWith("geosite-");
    }

    function dnsMatcherFromRouteRule(rule) {
        if (!rule || rule.action !== "route" || !rule.outbound) {
            return null;
        }

        const matcher = {};

        if (Array.isArray(rule.domain) && rule.domain.length > 0) {
            matcher.domain = [...rule.domain];
        }

        if (Array.isArray(rule.domain_suffix) && rule.domain_suffix.length > 0) {
            matcher.domain_suffix = [...rule.domain_suffix];
        }

        if (Array.isArray(rule.domain_keyword) && rule.domain_keyword.length > 0) {
            matcher.domain_keyword = [...rule.domain_keyword];
        }

        if (Array.isArray(rule.rule_set)) {
            const domainRuleSets = rule.rule_set.filter(isDomainRuleSetTag);
            if (domainRuleSets.length > 0) {
                matcher.rule_set = domainRuleSets;
            }
        }

        if (
            !matcher.domain &&
            !matcher.domain_suffix &&
            !matcher.domain_keyword &&
            !matcher.rule_set
        ) {
            return null;
        }

        // 私有域名继续使用本地 DNS，不映射到直连组。
        if (
            Array.isArray(matcher.rule_set) &&
            matcher.rule_set.length === 1 &&
            matcher.rule_set[0] === "geosite-private"
        ) {
            return null;
        }

        return matcher;
    }

    function dnsServerTagForOutbound(outbound) {
        if (dnsRouteServerByOutbound.has(outbound)) {
            return dnsRouteServerByOutbound.get(outbound);
        }

        let tag;

        if (outbound === directGroupName) {
            tag = "dns-direct";
        } else if (outbound === groups.cn) {
            tag = "dns-cn";
        } else if (outbound === groups.foreign) {
            tag = "dns-foreign";
        } else if (outbound === groups.leak) {
            tag = "dns-leak";
        } else {
            dnsRouteServerIndex += 1;
            tag = `dns-group-${dnsRouteServerIndex}`;
        }

        const useDirectResolver = directDefaultOutbounds.has(outbound);

        dnsRouteServerByOutbound.set(outbound, tag);
        dnsRouteServers.push({
            type: "https",
            tag: tag,
            server: useDirectResolver ? "dns.alidns.com" : "dns.google",
            path: "/dns-query",
            detour: outbound,
            domain_resolver: {server: dnsServerTags.bootstrap}
        });

        return tag;
    }

    const dnsMirrorRules = [];

    for (const routeRule of route.rules) {
        const matcher = dnsMatcherFromRouteRule(routeRule);

        if (!matcher) {
            continue;
        }

        dnsMirrorRules.push({
            ...matcher,
            action: "route",
            server: dnsServerTagForOutbound(routeRule.outbound)
        });
    }

    const dnsRules = [
        {
            preferred_by: [dnsServerTags.local],
            action: "route",
            server: dnsServerTags.local
        },
        {
            domain: ["localhost"],
            action: "route",
            server: dnsServerTags.local
        },
        {
            domain_suffix: ["lan", "local", "home.arpa"],
            action: "route",
            server: dnsServerTags.local
        },
        {
            rule_set: ["geosite-private"],
            action: "route",
            server: dnsServerTags.local
        },
        ...dnsMirrorRules
    ];

    if (usesFakeIp) {
        dnsRules.push({
            query_type: ["A", "AAAA"],
            action: "route",
            server: dnsServerTags.fakeip
        });
    }

    const dnsFinalServerTag = dnsServerTagForOutbound(groups.leak);
    const dnsServers = [
        {
            type: "local",
            tag: dnsServerTags.local
        },
        {
            type: "udp",
            tag: dnsServerTags.bootstrap,
            server: "223.5.5.5"
        },
        ...dnsRouteServers
    ];

    // 仅当原始配置本身就是 fake-ip 模式时才启用 fakeip 服务器
    if (usesFakeIp) {
        dnsServers.push({
            type: "fakeip",
            tag: dnsServerTags.fakeip,
            inet4_range: "198.18.0.0/15"
        });
    }

    dns.servers = dnsServers;
    dns.rules = dnsRules;
    dns.final = dnsFinalServerTag;
    config.dns = dns;

    // =========================
    // 10. Fake-IP 持久化与节点解析
    // =========================

    const experimental = config.experimental && typeof config.experimental === "object"
        ? config.experimental
        : {};
    const cacheFile = experimental.cache_file && typeof experimental.cache_file === "object"
        ? experimental.cache_file
        : {};

    cacheFile.enabled = true;
    experimental.cache_file = cacheFile;
    config.experimental = experimental;

    const dnsServerTagSet = new Set(
        dns.servers
            .map(server => server && server.tag)
            .filter(Boolean)
    );

    for (const outbound of nodeOutbounds) {
        const resolver = outbound.domain_resolver;

        if (typeof resolver === "string" && !dnsServerTagSet.has(resolver)) {
            outbound.domain_resolver = {server: dnsServerTags.bootstrap};
        } else if (resolver &&
            typeof resolver === "object" &&
            resolver.server &&
            !dnsServerTagSet.has(resolver.server)) {
            outbound.domain_resolver = {server: dnsServerTags.bootstrap};
        }
    }

    // =========================
    // 11. 地区代理组最终关键词复核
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
    const removedRegionTags = new Set();

    for (const outbound of config.outbounds) {
        if (!outbound || outbound.type !== "urltest" ||
            typeof outbound.tag !== "string" ||
            !Array.isArray(outbound.outbounds)) {
            continue;
        }

        const region = regionValidationConfigs.find(item =>
            outbound.tag.includes(item.name)
        );

        if (!region) {
            continue;
        }

        outbound.outbounds = outbound.outbounds.filter(tag =>
            typeof tag === "string" &&
            region.keywords.some(keyword =>
                tag.toLowerCase().includes(keyword.toLowerCase())
            )
        );

        if (outbound.outbounds.length === 0) {
            removedRegionTags.add(outbound.tag);
        }
    }

    if (removedRegionTags.size > 0) {
        config.outbounds = config.outbounds.filter(outbound =>
            !(outbound && removedRegionTags.has(outbound.tag))
        );

        for (const outbound of config.outbounds) {
            if (outbound && Array.isArray(outbound.outbounds)) {
                outbound.outbounds = outbound.outbounds.filter(tag =>
                    !removedRegionTags.has(tag)
                );
            }
        }
    }

    // 地区组被复核移除后，确保 Proxy 默认项仍然存在
    const defaultProxyGroup = config.outbounds.find(outbound =>
        outbound && outbound.tag === proxyGroupName
    );
    if (defaultProxyGroup && Array.isArray(defaultProxyGroup.outbounds)) {
        const availableRegionTags = config.outbounds
            .filter(outbound =>
                outbound && outbound.type === "urltest" &&
                typeof outbound.tag === "string" &&
                regionValidationConfigs.some(item => outbound.tag.includes(item.name))
            )
            .map(outbound => outbound.tag);
        const firstAvailableRegion = defaultProxyGroup.outbounds.find(tag =>
            availableRegionTags.includes(tag)
        );
        defaultProxyGroup.default = firstAvailableRegion || manualGroupName;
    }

    return config;
}
