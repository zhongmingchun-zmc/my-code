/**
 * Sing-box Slim Init
 *
 * Version: 1.0.0
 * Runtime: Sub-Store
 *
 * 目标内核：sing-box 1.14.7
 *
 * 精简策略组：
 * - 🚀 Proxy
 * - 🤖 AI
 * - 🇨🇳 国内
 * - 🌐 国外
 *
 * 保留输入节点，不使用 URL 测速组。
 */
function main(input) {
    const sourceOutbounds = Array.isArray(input)
        ? input
        : (input && typeof input === "object" && Array.isArray(input.outbounds)
            ? input.outbounds
            : []);

    if (sourceOutbounds.length === 0) {
        throw new Error(
            "[Sing-box Slim Init] 输入未包含 outbounds 节点，请确认前置步骤输出的是 sing-box 格式。"
        );
    }

    const proxyGroupName = "🚀 Proxy";
    const aiGroupName = "🤖 AI";
    const cnGroupName = "🇨🇳 国内";
    const foreignGroupName = "🌐 国外";
    const ruleSetHttpClientTag = "rule-set-download";

    const nonProxyOutboundTypes = new Set([
        "direct",
        "block",
        "dns",
        "selector",
        "urltest"
    ]);
    const reservedTags = new Set([
        proxyGroupName,
        aiGroupName,
        cnGroupName,
        foreignGroupName,
        ruleSetHttpClientTag,
        "DIRECT",
        "REJECT"
    ]);
    const usedTags = new Set();
    const nodeOutbounds = [];
    const allNodeTags = [];
    const skippedNodes = [];

    function uniqueTag(base) {
        let tag = base;
        let index = 2;

        while (usedTags.has(tag) || reservedTags.has(tag)) {
            tag = `${base} (${index})`;
            index += 1;
        }

        usedTags.add(tag);
        return tag;
    }

    for (const sourceOutbound of sourceOutbounds) {
        if (!sourceOutbound || typeof sourceOutbound !== "object") {
            continue;
        }

        const type = String(sourceOutbound.type || "").toLowerCase();

        if (nonProxyOutboundTypes.has(type)) {
            skippedNodes.push({
                name: sourceOutbound.tag || type,
                reason: "非代理节点类型"
            });
            continue;
        }

        const outbound = JSON.parse(JSON.stringify(sourceOutbound));
        const sourceTag = typeof outbound.tag === "string" ? outbound.tag : "";

        if (!sourceTag.trim()) {
            skippedNodes.push({
                name: type || "unknown",
                reason: "缺少 tag"
            });
            continue;
        }

        const baseTag = reservedTags.has(sourceTag)
            ? `${sourceTag} (节点)`
            : sourceTag;
        const finalTag = uniqueTag(baseTag);

        if (outbound.tls &&
            typeof outbound.tls === "object" &&
            Object.prototype.hasOwnProperty.call(outbound.tls, "certificate_sha256")) {
            delete outbound.tls.certificate_sha256;
        }

        outbound.tag = finalTag;
        nodeOutbounds.push(outbound);
        allNodeTags.push(finalTag);
    }

    if (nodeOutbounds.length === 0) {
        throw new Error("[Sing-box Slim Init] 输入中没有可用代理节点");
    }

    const directTag = "DIRECT";
    const rejectTag = "REJECT";

    const proxyGroup = {
        type: "selector",
        tag: proxyGroupName,
        outbounds: [...allNodeTags, directTag, rejectTag],
        default: allNodeTags[0],
        interrupt_exist_connections: true
    };

    const aiGroup = {
        type: "selector",
        tag: aiGroupName,
        outbounds: [proxyGroupName, directTag, rejectTag],
        default: proxyGroupName,
        interrupt_exist_connections: true
    };

    const cnGroup = {
        type: "selector",
        tag: cnGroupName,
        outbounds: [directTag, proxyGroupName, rejectTag],
        default: directTag,
        interrupt_exist_connections: true
    };

    const foreignGroup = {
        type: "selector",
        tag: foreignGroupName,
        outbounds: [proxyGroupName, directTag, rejectTag],
        default: proxyGroupName,
        interrupt_exist_connections: true
    };

    const geositeBase =
        "https://testingcf.jsdelivr.net/gh/SagerNet/sing-geosite@rule-set/";
    const geoipBase =
        "https://testingcf.jsdelivr.net/gh/Loyalsoldier/geoip@release/srs/";

    function geositeRuleSet(tag, name) {
        return {
            tag,
            type: "remote",
            format: "binary",
            url: `${geositeBase}${name}.srs`
        };
    }

    function geoipRuleSet(tag, name) {
        return {
            tag,
            type: "remote",
            format: "binary",
            url: `${geoipBase}${name}.srs`
        };
    }

    const ruleSets = [
        geositeRuleSet("geosite-category-ai-!cn", "geosite-category-ai-!cn"),
        geositeRuleSet("geosite-cn", "geosite-cn"),
        geositeRuleSet("geosite-geolocation-!cn", "geosite-geolocation-!cn"),
        geoipRuleSet("geoip-cn", "cn")
    ];

    function routeRule(matcher, outbound) {
        return {
            ...matcher,
            action: "route",
            outbound
        };
    }

    const route = {
        rules: [
            { action: "sniff" },
            { protocol: "dns", action: "hijack-dns" },
            routeRule({ ip_is_private: true }, directTag),
            routeRule(
                { rule_set: ["geosite-category-ai-!cn"] },
                aiGroupName
            ),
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
            }, cnGroupName),
            routeRule({ domain_keyword: ["iosapps"] }, cnGroupName),
            routeRule({ rule_set: ["geosite-cn"] }, cnGroupName),
            routeRule({ rule_set: ["geoip-cn"] }, cnGroupName),
            routeRule(
                { rule_set: ["geosite-geolocation-!cn"] },
                foreignGroupName
            )
        ],
        final: foreignGroupName,
        auto_detect_interface: true,
        rule_set: ruleSets,
        default_http_client: ruleSetHttpClientTag,
        default_domain_resolver: {
            server: "dns-bootstrap"
        }
    };

    const dnsRules = [
        {
            rule_set: ["geosite-cn"],
            action: "route",
            server: "dns-cn-ali",
            race: true
        },
        {
            rule_set: ["geosite-cn"],
            action: "route",
            server: "dns-cn-doh",
            race: true
        },
        {
            query_type: ["A", "AAAA"],
            action: "route",
            server: "dns-fakeip"
        }
    ];

    const dnsServers = [
        {
            type: "udp",
            tag: "dns-bootstrap",
            server: "223.5.5.5"
        },
        {
            type: "https",
            tag: "dns-cn-ali",
            server: "dns.alidns.com",
            path: "/dns-query",
            detour: cnGroupName,
            domain_resolver: {
                server: "dns-bootstrap"
            }
        },
        {
            type: "https",
            tag: "dns-cn-doh",
            server: "doh.pub",
            path: "/dns-query",
            detour: cnGroupName,
            domain_resolver: {
                server: "dns-bootstrap"
            }
        },
        {
            type: "https",
            tag: "dns-google",
            server: "dns.google",
            path: "/dns-query",
            detour: proxyGroupName,
            domain_resolver: {
                server: "dns-bootstrap"
            }
        },
        {
            type: "fakeip",
            tag: "dns-fakeip",
            inet4_range: "198.18.0.0/15"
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
            final: "dns-google"
        },
        http_clients: [
            {
                tag: ruleSetHttpClientTag,
                detour: proxyGroupName
            }
        ],
        inbounds: [
            {
                type: "mixed",
                tag: "mixed-in",
                listen: "127.0.0.1",
                listen_port: 7890
            },
            {
                type: "tun",
                tag: "tun-in",
                address: ["172.19.0.1/30"],
                auto_route: true,
                strict_route: true,
                stack: "system"
            }
        ],
        outbounds: [
            proxyGroup,
            aiGroup,
            cnGroup,
            foreignGroup,
            {
                type: "block",
                tag: rejectTag
            },
            {
                type: "direct",
                tag: directTag
            },
            ...nodeOutbounds
        ],
        route,
        experimental: {
            clash_api: {
                external_controller: "127.0.0.1:9090",
                secret: ""
            },
            cache_file: {
                enabled: true,
                store_fakeip: true
            }
        }
    };

    return {
        config,
        stats: {
            nodes: nodeOutbounds.length,
            skipped: skippedNodes
        }
    };
}

const source = $content ?? $files?.[0];

if (!source) {
    throw new Error(
        "[Sing-box Slim Init] 未获取到输入内容，请检查前置「从订阅添加节点」操作"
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
        `[Sing-box Slim Init] 输入解析失败：${error.message}`
    );
}

const result = main(input);

$content = JSON.stringify(result.config, null, 2);

console.log("[Sing-box Slim Init] 配置生成成功");
console.log(`[Sing-box Slim Init] 节点数量：${result.stats.nodes}`);
console.log("[Sing-box Slim Init] 策略组数量：4");

if (result.stats.skipped.length > 0) {
    console.log(`[Sing-box Slim Init] 跳过节点：${result.stats.skipped.length}`);
}
