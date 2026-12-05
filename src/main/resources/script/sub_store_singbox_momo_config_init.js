/**
 * Sing-box Momo Init (sing-box 1.14.7)
 *
 * Version: 1.0.0
 * Runtime: Sub-Store
 *
 * 目标内核：OpenWrt Momo + sing-box 1.14.7
 * 输入：Sub-Store 分享链接（sing-box 格式），包含 `outbounds` 数组
 * 输出：可直接导入 OpenWrt Momo 的 JSON 配置
 *
 * 与通用 sing-box 初始化脚本保持一致的分组和分流逻辑，额外提供 Momo
 * 约定的透明代理入站：
 * - dns-in：direct，供 Momo DNS 劫持
 * - redirect-in：redirect，供 Momo TCP redirect 模式
 * - tproxy-in：tproxy，供 Momo TPROXY 模式
 * - tun-in：tun，固定 interface_name，供 Momo TUN 模式
 * - fake-ip-dns-server：与 Momo Fake-IP Ping 劫持的默认 tag 对齐
 *
 * 节点为 sing-box 原生格式，直接透传；仅移除 1.14.7 不支持的
 * tls.certificate_sha256。节点标签和其他节点字段不做改动。
 *
 * 注意：如果 Momo 的 UCI 中修改了 core.*_inbound_tag 或
 * core.fake_ip_dns_server_tag，需要同步修改本脚本中的对应 tag。
 */
function main(input) {
    const sourceOutbounds = Array.isArray(input)
        ? input
        : (input && typeof input === "object" && Array.isArray(input.outbounds)
            ? input.outbounds
            : []);

    if (sourceOutbounds.length === 0) {
        throw new Error(
            "[Momo Sing-box Init] 输入未包含 outbounds 节点，请确认前置步骤输出的是 sing-box 格式（outbounds），而不是 Mihomo 的 proxies。"
        );
    }

    const testUrl = "https://www.gstatic.com/generate_204";
    const directTestUrl = "https://www.baidu.com";
    const interval = "180s";
    const ruleSetHttpClientTag = "rule-set-download";
    // sing-box 1.14.7 不认识 1.15.0 新增的 tls.certificate_sha256，
    // 保留会导致整份配置解码失败，因此输出前移除。
    const dropUnsupportedTlsFields = true;

    // =================================================
    // 1. 基础名称
    // =================================================
    const proxyGroupName = "🚀 Proxy";
    const directGroupName = "➡️直连";
    const manualGroupName = "🎛️ 手动选择";
    const rejectTag = "REJECT";
    const deepHongKongGroupName = "🇭🇰深港专线";
    const deepHongKongPattern = /^深港专线\d*(?:\[[^\]]+\])+$/;

    // =================================================
    // 2. 地区配置
    // 与 Mihomo 初始化脚本保持完全相同的顺序和关键词。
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
    // 3. 服务分流代理组配置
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
    // 4. 节点标签原样保留，策略组标签按需避让
    // =================================================
    const usedTags = new Set();

    function uniqueGroupTag(base) {
        let tag = base;
        let index = 2;

        while (usedTags.has(tag)) {
            tag = `${base} (${index})`;
            index += 1;
        }

        usedTags.add(tag);
        return tag;
    }

    function registerNodeTag(tag) {
        if (usedTags.has(tag)) {
            throw new Error(
                `[Momo Sing-box Init] 输入节点标签重复：${tag}。` +
                "为避免修改节点信息，脚本不会自动重命名，请先在前置订阅中处理重复标签。"
            );
        }

        usedTags.add(tag);
    }

    function matchesRegion(nodeName, region) {
        const lowerName = nodeName.toLowerCase();

        return region.keywords.some(keyword =>
            lowerName.includes(keyword.toLowerCase())
        );
    }

    const nodeRecords = [];

    for (const outbound of sourceOutbounds) {
        if (!outbound || typeof outbound !== "object") {
            continue;
        }

        const originalName = typeof outbound.tag === "string"
            ? outbound.tag.trim()
            : "";

        if (!originalName) {
            continue;
        }

        const isDeepHongKong = deepHongKongPattern.test(originalName);
        registerNodeTag(originalName);

        nodeRecords.push({
            outbound: outbound,
            originalName: originalName,
            name: originalName,
            isDeepHongKong: isDeepHongKong
        });
    }

    for (const fixedTag of [
        proxyGroupName,
        directGroupName,
        manualGroupName,
        rejectTag
    ]) {
        if (usedTags.has(fixedTag)) {
            throw new Error(
                `[Momo Sing-box Init] 节点标签与内置策略组冲突：${fixedTag}。` +
                "为避免修改节点信息，请先在前置订阅中重命名该节点。"
            );
        }

        usedTags.add(fixedTag);
    }

    // 内部直连出站，供 ➡️直连 选择器组引用
    const directOutboundTag = uniqueGroupTag("DIRECT");

    // =================================================
    // 5. Sing-box outbound 直通
    // 输入已是 sing-box 格式 outbounds，原样保留节点字段；
    // 仅移除 1.14.7 不支持的 tls.certificate_sha256。
    // =================================================
    const nonProxyOutboundTypes = new Set([
        "direct",
        "block",
        "dns",
        "selector",
        "urltest"
    ]);

    function buildNodeOutbound(outbound) {
        const type = String(outbound.type || "").toLowerCase();

        if (nonProxyOutboundTypes.has(type)) {
            return null;
        }

        const node = JSON.parse(JSON.stringify(outbound));

        if (dropUnsupportedTlsFields &&
            node.tls &&
            typeof node.tls === "object" &&
            Object.prototype.hasOwnProperty.call(node.tls, "certificate_sha256")) {
            delete node.tls.certificate_sha256;
        }

        return node;
    }

    const nodeOutbounds = [];
    const allNodeTags = [];
    const skippedNodes = [];

    for (const record of nodeRecords) {
        const node = buildNodeOutbound(record.outbound);

        if (!node) {
            skippedNodes.push({
                name: record.name,
                reason: "非代理节点类型，已跳过"
            });
            continue;
        }

        nodeOutbounds.push(node);
        allNodeTags.push(record.name);
    }

    const nodeTagSet = new Set(allNodeTags);

    // =================================================
    // 6. 创建地区代理组
    // 深港专线固定紧跟香港组之后。
    // =================================================
    const regionGroups = [];
    const regionTags = [];

    for (const region of regionConfigs) {
        const outboundTags = nodeRecords
            .filter(record =>
                matchesRegion(record.name, region) &&
                !record.isDeepHongKong &&
                nodeTagSet.has(record.name)
            )
            .map(record => record.name);

        if (outboundTags.length > 0) {
            const group = {
                type: "urltest",
                tag: uniqueGroupTag(region.name),
                outbounds: outboundTags,
                url: testUrl,
                interval: interval,
                tolerance: 50,
                interrupt_exist_connections: true
            };

            regionGroups.push(group);
            regionTags.push(group.tag);
        }

        if (region.name === "🇭🇰 香港") {
            const deepHongKongTags = nodeRecords
                .filter(record =>
                    record.isDeepHongKong &&
                    nodeTagSet.has(record.name)
                )
                .map(record => record.name);

            if (deepHongKongTags.length > 0) {
                const deepHongKongGroup = {
                    type: "urltest",
                    tag: uniqueGroupTag(deepHongKongGroupName),
                    outbounds: deepHongKongTags,
                    url: testUrl,
                    interval: interval,
                    tolerance: 50,
                    interrupt_exist_connections: true
                };

                regionGroups.push(deepHongKongGroup);
                regionTags.push(deepHongKongGroup.tag);
            }
        }
    }

    // =================================================
    // 7. 创建基础代理组
    // =================================================
    const nodeTargets = allNodeTags.length > 0
        ? [...allNodeTags]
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

    const rejectOutbound = {
        type: "block",
        tag: rejectTag
    };

    const defaultProxyTarget = regionTags[0] || manualGroupName;

    const proxyGroup = {
        type: "selector",
        tag: proxyGroupName,
        outbounds: [
            directGroupName,
            manualGroupName,
            rejectTag,
            ...regionTags
        ],
        default: defaultProxyTarget,
        interrupt_exist_connections: true
    };

    // =================================================
    // 8. 创建服务分流代理组
    // =================================================
    const commonOutbounds = [
        proxyGroupName,
        directGroupName,
        manualGroupName,
        rejectTag,
        ...regionTags
    ];
    const serviceGroups = [];
    const serviceGroupNames = {};

    for (const item of serviceGroupConfigs) {
        const tag = uniqueGroupTag(item.name);
        const defaultTag = item.defaultSelected || proxyGroupName;

        serviceGroupNames[item.name] = tag;
        serviceGroups.push({
            type: "selector",
            tag: tag,
            outbounds: [
                defaultTag,
                ...commonOutbounds.filter(outboundTag =>
                    outboundTag !== defaultTag
                )
            ],
            default: defaultTag,
            interrupt_exist_connections: true
        });
    }

    // =================================================
    // 9. 规则集
    // =================================================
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

    // =================================================
    // 10. 分流规则
    // =================================================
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
        return routeRule({ rule_set: tags }, outbound);
    }

    const route = {
        rules: [
            { action: "sniff" },
            { protocol: "dns", action: "hijack-dns" },

            routeRule({ clash_mode: "Direct" }, directGroupName),
            routeRule({ clash_mode: "Global" }, proxyGroupName),

            routeRule({ ip_is_private: true }, directGroupName),
            ruleSetRule(["geosite-private"], directGroupName),

            ruleSetRule(["geosite-category-ai-!cn"], groups.ai),

            ruleSetRule(["geosite-youtube"], groups.youtube),

            ruleSetRule(["geosite-tiktok"], groups.tiktok),

            ruleSetRule(["geosite-netflix"], groups.netflix),
            ruleSetRule(["geoip-netflix"], groups.netflix),

            ruleSetRule(["geosite-google"], groups.google),
            ruleSetRule(["geoip-google"], groups.google),

            ruleSetRule(["geosite-oracle"], groups.oracle),

            ruleSetRule(["geosite-github"], groups.github),

            routeRule({
                domain_suffix: [
                    "push.apple.com",
                    "push-apple.com",
                    "courier-push-apple.com",
                    "courier-push-apple.com.akadns.net"
                ]
            }, groups.appleApns),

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
            routeRule({ domain_keyword: ["iosapps"] }, groups.appleBase),

            routeRule({ domain_keyword: ["apple"] }, groups.apple),

            ruleSetRule(["geosite-microsoft"], groups.microsoft),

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

            ruleSetRule(["geosite-twitter"], groups.twitter),
            ruleSetRule(["geoip-twitter"], groups.twitter),

            ruleSetRule(["geosite-meta"], groups.meta),
            ruleSetRule(["geoip-facebook"], groups.meta),

            routeRule({ domain: ["steamcdn-a.akamaihd.net"] }, groups.steamBase),
            routeRule({
                domain_suffix: [
                    "steamcontent.com",
                    "steamserver.net",
                    "oss-accelerate.aliyuncs.com"
                ]
            }, groups.steamBase),

            routeRule({ domain_keyword: ["steam"] }, groups.steam),

            routeRule({
                domain: [
                    "store.ubi.com",
                    "store.ubisoft.com",
                    "store-sessions.ecom.ubi.com"
                ]
            }, groups.ubisoftStore),
            routeRule({ domain_keyword: ["uplay-savegames"] }, groups.ubisoftStore),

            routeRule({ domain_keyword: ["ubi", "ubisoft"] }, groups.ubisoft),

            routeRule({ domain: ["ena.net.playstation.net"] }, groups.playstationBase),
            routeRule({
                domain_suffix: ["stun.playstation.net"]
            }, groups.playstationBase),

            routeRule({ domain_keyword: ["playstation"] }, groups.playstation),

            ruleSetRule(["geosite-speedtest"], groups.speedtest),
            routeRule({ domain_keyword: ["speedtest"] }, groups.speedtest),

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
            }, groups.foreign),
            routeRule({ domain_keyword: ["browserleaks"] }, groups.foreign),

            routeRule({
                domain_suffix: ["ip.sb", "ipwho.is", "ipapi.is"]
            }, groups.foreign),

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

            ruleSetRule(["geosite-geolocation-!cn"], groups.foreign),

            ruleSetRule(["geosite-cn"], groups.cn),
            ruleSetRule(["geoip-cn"], groups.cn)
        ],
        final: groups.leak,
        auto_detect_interface: true,
        rule_set: ruleSets,
        default_http_client: ruleSetHttpClientTag,
        default_domain_resolver: {
            server: "dns-bootstrap"
        }
    };

    // =================================================
    // 11. DNS 配置
    // init 脚本输入只有 outbounds 节点列表，不包含 DNS 配置；
    // 固定启用 Fake-IP，与 Mihomo 初始化脚本保持一致。
    // =================================================
    const usesFakeIp = true;
    const dnsServerTags = {
        local: "dns-local",
        bootstrap: "dns-bootstrap",
        foreign: "dns-foreign",
        foreignBackup: "dns-foreign-backup",
        cn: "dns-cn",
        cnBackup: "dns-cn-backup",
        // 与 Momo 的 fake_ip_dns_server_tag 默认值保持一致，
        // 否则 Momo 的 Fake-IP Ping 劫持无法读取到 Fake-IP 地址段。
        fakeip: "fake-ip-dns-server"
    };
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
        {
            type: "https",
            tag: dnsServerTags.foreign,
            server: "dns.google",
            path: "/dns-query",
            detour: proxyGroupName,
            domain_resolver: {
                server: dnsServerTags.bootstrap
            }
        },
        {
            type: "https",
            tag: dnsServerTags.foreignBackup,
            server: "cloudflare-dns.com",
            path: "/dns-query",
            detour: proxyGroupName,
            domain_resolver: {
                server: dnsServerTags.bootstrap
            }
        },
        {
            type: "https",
            tag: dnsServerTags.cn,
            server: "dns.alidns.com",
            path: "/dns-query",
            domain_resolver: {
                server: dnsServerTags.bootstrap
            }
        },
        {
            type: "https",
            tag: dnsServerTags.cnBackup,
            server: "doh.pub",
            path: "/dns-query",
            domain_resolver: {
                server: dnsServerTags.bootstrap
            }
        }
    ];

    if (usesFakeIp) {
        dnsServers.push({
            type: "fakeip",
            tag: dnsServerTags.fakeip,
            inet4_range: "198.18.0.0/15"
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
        {
            clash_mode: "Direct",
            action: "route",
            server: dnsServerTags.bootstrap
        },
        {
            clash_mode: "Global",
            action: "route",
            server: dnsServerTags.foreign
        },
        {
            rule_set: ["geosite-cn"],
            action: "route",
            server: dnsServerTags.cn
        },
        {
            rule_set: ["geosite-playstation"],
            action: "route",
            server: dnsServerTags.foreign
        },
        {
            domain_suffix: [
                "stun.playstation.net",
                "turn.playstation.net",
                "sonyentertainmentnetwork.com"
            ],
            action: "route",
            server: dnsServerTags.foreign
        },
        {
            domain_suffix: [
                "msftncsi.com",
                "msftconnecttest.com"
            ],
            action: "route",
            server: dnsServerTags.foreign
        }
    ];

    if (usesFakeIp) {
        dnsRules.push({
            query_type: ["A", "AAAA"],
            action: "route",
            server: dnsServerTags.fakeip
        });
    }

    // =================================================
    // 12. 地区代理组最终关键词复核
    // =================================================
    const regionValidationConfigs = [
        { name: "香港", keywords: ["香港", "HK"] },
        { name: "日本", keywords: ["日本", "JP"] },
        { name: "新加坡", keywords: ["新加坡", "SG"] },
        { name: "台湾", keywords: ["台湾", "TW"] },
        { name: "美国", keywords: ["美国", "US"] },
        { name: "英国", keywords: ["英国", "UK"] },
        { name: "德国", keywords: ["德国", "DE"] }
    ];
    const removedRegionTags = new Set();

    for (const group of regionGroups) {
        const region = regionValidationConfigs.find(item =>
            group.tag.includes(item.name)
        );

        if (!region) {
            continue;
        }

        group.outbounds = group.outbounds.filter(tag =>
            typeof tag === "string" &&
            region.keywords.some(keyword =>
                tag.toLowerCase().includes(keyword.toLowerCase())
            )
        );

        if (group.outbounds.length === 0) {
            removedRegionTags.add(group.tag);
        }
    }

    const finalRegionGroups = regionGroups.filter(group =>
        !removedRegionTags.has(group.tag)
    );
    const finalRegionTags = finalRegionGroups.map(group => group.tag);

    if (removedRegionTags.size > 0) {
        for (const group of [
            proxyGroup,
            manualGroup,
            ...serviceGroups
        ]) {
            if (group && Array.isArray(group.outbounds)) {
                group.outbounds = group.outbounds.filter(tag =>
                    !removedRegionTags.has(tag)
                );
            }
        }
    }

    proxyGroup.default = finalRegionTags.includes(proxyGroup.default)
        ? proxyGroup.default
        : (finalRegionTags[0] || manualGroupName);

    // =================================================
    // 13. 汇总输出
    // =================================================
    // Momo 通过固定 tag 读取透明代理入站参数：
    // - dns-in: direct + listen_port
    // - redirect-in: redirect + listen_port
    // - tproxy-in: tproxy + listen_port
    // - tun-in: tun + interface_name
    // 同时提供三种代理模式所需的入站，Momo 只会使用当前选中的模式。
    const inbounds = [
        {
            type: "mixed",
            tag: "mixed-in",
            listen: "127.0.0.1",
            listen_port: 7890
        },
        {
            type: "direct",
            tag: "dns-in",
            listen: "0.0.0.0",
            listen_port: 1053
        },
        {
            type: "redirect",
            tag: "redirect-in",
            listen: "0.0.0.0",
            listen_port: 7892
        },
        {
            type: "tproxy",
            tag: "tproxy-in",
            listen: "0.0.0.0",
            listen_port: 7893
        },
        {
            type: "tun",
            tag: "tun-in",
            interface_name: "momo0",
            address: ["172.19.0.1/30"],
            auto_route: false,
            strict_route: false
        }
    ];

    const result = {
        log: {
            level: "info",
            timestamp: true
        },
        dns: {
            servers: dnsServers,
            rules: dnsRules,
            final: dnsServerTags.foreign
        },
        http_clients: [
            {
                tag: ruleSetHttpClientTag,
                detour: proxyGroupName
            }
        ],
        inbounds: inbounds,
        outbounds: [
            proxyGroup,
            directGroup,
            manualGroup,
            ...finalRegionGroups,
            ...serviceGroups,
            rejectOutbound,
            directOutbound,
            ...nodeOutbounds
        ],
        route: route,
        experimental: {
            clash_api: {
                // Momo 面板通常从局域网访问，不能只监听 127.0.0.1。
                // 如果 Momo UCI 设置了 external_control_api_listen，
                // 该值会被 Momo 的 mixin 覆盖。
                external_controller: "0.0.0.0:9090",
                external_ui: "ui",
                secret: ""
            },
            cache_file: {
                enabled: true
            }
        }
    };

    console.log(`[Momo Sing-box Init] 节点数量：${nodeOutbounds.length}`);
    console.log(`[Momo Sing-box Init] 地区组数量：${finalRegionTags.length}`);

    if (skippedNodes.length > 0) {
        console.log(`[Momo Sing-box Init] 跳过节点：${skippedNodes.length}`);

        for (const item of skippedNodes) {
            console.log(`  - ${item.name}: ${item.reason}`);
        }
    }

    return result;
}

// =====================================================
// 14. Sub-Store 文件脚本适配入口
// =====================================================
const source = $content ?? $files?.[0];

if (!source) {
    throw new Error(
        "[Momo Sing-box Init] 未获取到输入内容，请检查前置「从订阅添加节点」是否以 sing-box 格式输出"
    );
}

let config;

try {
    if (typeof source === "string") {
        try {
            config = JSON.parse(source);
        } catch (jsonError) {
            config = ProxyUtils.yaml.safeLoad(source);
        }
    } else {
        config = source;
    }
} catch (error) {
    throw new Error(
        `[Momo Sing-box Init] 输入解析失败：${error.message}`
    );
}

if (!config || typeof config !== "object" || Array.isArray(config)) {
    throw new Error("[Momo Sing-box Init] 输入不是有效的订阅配置");
}

const result = main(config);

if (!result || typeof result !== "object") {
    throw new Error("[Momo Sing-box Init] 配置生成失败");
}

$content = JSON.stringify(result, null, 2);
console.log("[Momo Sing-box Init] 配置生成成功");
