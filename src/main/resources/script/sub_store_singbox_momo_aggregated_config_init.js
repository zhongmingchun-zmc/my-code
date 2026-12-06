/**
 * Sing-box Momo Aggregated Init (sing-box 1.14.7)
 *
 * Version: 1.0.0
 * Runtime: Sub-Store
 *
 * 目标内核：OpenWrt Momo + sing-box 1.14.7
 * 输入：Sub-Store 分享链接（sing-box 格式），包含 `outbounds` 数组
 * 输出：可直接导入 OpenWrt Momo 的 JSON 配置
 *
 * 地区组构建逻辑与 sub_store_singbox_aggregated_config_init.js 一致：
 * - 按「机场 + 地区 + 等级」分桶，机场之间不串组
 * - 良心云：🇭🇰良心云-香港、🇯🇵良心云-日本 等
 * - 老狗：🇭🇰老狗-[精品]香港、🇭🇰老狗-[优选]香港 等
 * - 按各机场的 regionOrder 排序
 *
 * Momo 额外提供固定 tag 的透明代理入站：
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

    // =================================================
    // 2. 机场与地区配置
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
    // 3. 节点识别工具
    // =================================================
    function escapeRegExp(value) {
        return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }

    function buildKeywordRegex(keyword) {
        const escaped = escapeRegExp(keyword);
        const normalized = String(keyword).toLowerCase();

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
    // 4. 分析源节点，机场和地区各自隔离
    // =================================================
    const nodeRecords = [];
    const groupBuckets = new Map();

    for (const outbound of sourceOutbounds) {
        if (!outbound || typeof outbound !== "object") {
            continue;
        }

        const name = typeof outbound.tag === "string"
            ? outbound.tag.trim()
            : "";

        if (!name) {
            continue;
        }

        const record = {
            outbound: outbound,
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
    const orderedBuckets = [...groupBuckets.values()];

    function getRegionSortIndex(airport, regionName) {
        const order = regionOrderByAirport.get(airport.name);
        const index = order ? order.get(regionName) : undefined;

        return index === undefined ? regionConfigs.length : index;
    }

    orderedBuckets.sort((left, right) => {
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

    // =================================================
    // 5. 服务分流代理组配置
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
        { name: "🛰️ DNS与IP检测" },
        { name: "☁️ CDN", defaultSelected: proxyGroupName },
        { name: "🌐 国外", defaultSelected: proxyGroupName },
        { name: "🇨🇳 国内", defaultSelected: directGroupName },
        { name: "🐟 漏网之鱼", defaultSelected: proxyGroupName }
    ];

    // =================================================
    // 6. 节点标签原样保留，策略组标签按需避让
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

    for (const record of nodeRecords) {
        registerNodeTag(record.originalName);
        record.name = record.originalName;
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
    // 7. Sing-box outbound 直通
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

    // =================================================
    // 8. 创建机场地区代理组
    // =================================================
    const regionGroups = [];
    const regionGroupMeta = new Map();
    const nodeTagSet = new Set(allNodeTags);

    for (const bucket of orderedBuckets) {
        const outboundTags = bucket.records
            .map(record => record.name)
            .filter(tag => nodeTagSet.has(tag));

        if (outboundTags.length === 0) {
            continue;
        }

        const group = {
            type: "urltest",
            tag: uniqueGroupTag(bucket.groupName),
            outbounds: outboundTags,
            url: testUrl,
            interval: interval,
            tolerance: 50,
            interrupt_exist_connections: true
        };

        regionGroups.push(group);
        regionGroupMeta.set(group.tag, {
            airport: bucket.airport,
            region: bucket.region
        });
    }

    const regionTags = regionGroups.map(group => group.tag);

    // =================================================
    // 9. 创建基础代理组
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

    const rejectOutbound = {
        type: "block",
        tag: rejectTag
    };

    // =================================================
    // 10. 创建服务分流代理组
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
    // 11. 规则集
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
    // 12. 分流规则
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
        return routeRule({ rule_set: tags }, outbound);
    }

    const route = {
        rules: [
            { action: "sniff" },
            { protocol: "dns", action: "hijack-dns" },

            routeRule({ clash_mode: "Direct" }, directGroupName),
            routeRule({ clash_mode: "Global" }, groups.leak),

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
            }, groups.dnsIpCheck),
            routeRule({ domain_keyword: ["browserleaks"] }, groups.dnsIpCheck),

            routeRule({
                domain_suffix: ["ip.sb", "ipwho.is", "ipapi.is"]
            }, groups.dnsIpCheck),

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
    // 13. DNS 配置
    // DNS 查询与 route.rules 的域名分流保持同一策略组：
    // 每条域名类 route rule 都会生成同条件的 DNS rule，
    // 并指向 detour 为该 route rule 策略组的 DNS server。
    // =================================================
    const usesFakeIp = true;
    const dnsServerTags = {
        local: "dns-local",
        bootstrap: "dns-bootstrap",
        // 与 Momo 的 fake_ip_dns_server_tag 默认值保持一致，
        // 否则 Momo 的 Fake-IP Ping 劫持无法读取到 Fake-IP 地址段。
        fakeip: "fake-ip-dns-server"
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
            domain_resolver: {
                server: dnsServerTags.bootstrap
            }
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
        {
            clash_mode: "Direct",
            action: "route",
            server: dnsServerTagForOutbound(directGroupName)
        },
        {
            clash_mode: "Global",
            action: "route",
            server: dnsServerTagForOutbound(groups.leak)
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

    if (usesFakeIp) {
        dnsServers.push({
            type: "fakeip",
            tag: dnsServerTags.fakeip,
            inet4_range: "198.18.0.0/15"
        });
    }

    // =================================================
    // 14. 地区代理组最终关键词复核
    // =================================================
    const removedRegionTags = new Set();

    for (const group of regionGroups) {
        const meta = regionGroupMeta.get(group.tag);

        if (!meta || !Array.isArray(group.outbounds)) {
            continue;
        }

        group.outbounds = group.outbounds.filter(tag =>
            typeof tag === "string" &&
            matchesRegion(tag, meta.region)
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
    // 15. 汇总输出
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

    const config = {
        log: {
            level: "info",
            timestamp: true
        },
        dns: {
            servers: dnsServers,
            rules: dnsRules,
            final: dnsFinalServerTag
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
                // Momo 会用 UCI 的 external_control_api_secret 覆盖此值。
                // 这里留空，避免把面板密码写死在配置模板中。
                secret: ""
            },
            cache_file: {
                enabled: true
            }
        }
    };

    return {
        config: config,
        stats: {
            nodes: nodeOutbounds.length,
            skipped: skippedNodes,
            regionGroups: finalRegionTags.length
        }
    };
}

// =====================================================
// 16. Sub-Store 文件脚本适配入口
// =====================================================
const source = $content ?? $files?.[0];

if (!source) {
    throw new Error(
        "[Momo Sing-box Init] 未获取到输入内容，请检查前置「从订阅添加节点」是否以 sing-box 格式输出"
    );
}

let input;

try {
    if (typeof source === "string") {
        try {
            input = JSON.parse(source);
        } catch (jsonError) {
            input = ProxyUtils.yaml.safeLoad(source);
        }
    } else {
        input = source;
    }
} catch (error) {
    throw new Error(
        `[Momo Sing-box Init] 输入解析失败：${error.message}`
    );
}

const result = main(input);

if (!result || !result.config) {
    throw new Error("[Momo Sing-box Init] 配置生成失败");
}

$content = JSON.stringify(result.config, null, 2);

console.log("[Momo Sing-box Init] 配置生成成功");
console.log(`[Momo Sing-box Init] 节点数量：${result.stats.nodes}`);
console.log(`[Momo Sing-box Init] 地区组数量：${result.stats.regionGroups}`);

if (result.stats.skipped.length > 0) {
    console.log(
        `[Momo Sing-box Init] 跳过节点：${result.stats.skipped.length}`
    );

    for (const item of result.stats.skipped) {
        console.log(`  - ${item.name}: ${item.reason}`);
    }
}
