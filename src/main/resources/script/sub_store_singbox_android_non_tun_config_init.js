/**
 * Sing-box Android Non-TUN Init
 *
 * Version: 1.0.0
 * Runtime: Sub-Store
 *
 * 输入：Sub-Store 通用 YAML，包含 Mihomo 格式的 `proxies` 数组
 * 输出：仅包含 mixed 本地代理入站的 Sing-box JSON 配置
 *
 * 用途：
 * - Android 官方 Sing-box SFA 的非 TUN 诊断配置
 * - 不创建 Android VPN/TUN，只监听 127.0.0.1:7890
 * - 节点、地区组、服务组、DNS 和分流规则与 sub_store_singbox_config_init.js 保持一致
 */
function main(input) {
    const sourceConfig = input && typeof input === "object" && !Array.isArray(input)
        ? input
        : {};
    const sourceProxies = Array.isArray(input)
        ? input
        : (Array.isArray(sourceConfig.proxies) ? sourceConfig.proxies : []);

    const testUrl = "https://www.gstatic.com/generate_204";
    const interval = "180s";
    const ruleSetHttpClientTag = "rule-set-download";

    // =================================================
    // 1. 基础名称
    // =================================================
    const proxyGroupName = "🚀 Proxy";
    const directGroupName = "➡️直连";
    const manualGroupName = "🎛️ 手动选择";
    const autoGroupName = "⚡ 自动选择";
    const fallbackGroupName = "🔁 故障转移";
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
    // 4. 节点名称预留与去重
    // =================================================
    const reservedTags = new Set([
        proxyGroupName,
        directGroupName,
        manualGroupName,
        autoGroupName,
        fallbackGroupName,
        rejectTag,
        deepHongKongGroupName,
        ...serviceGroupConfigs.map(item => item.name),
        ...regionConfigs.map(region => region.name)
    ]);
    const usedTags = new Set();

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

    function matchesRegion(nodeName, region) {
        const lowerName = nodeName.toLowerCase();

        return region.keywords.some(keyword =>
            lowerName.includes(keyword.toLowerCase())
        );
    }

    const nodeRecords = [];

    for (const proxy of sourceProxies) {
        if (!proxy || typeof proxy !== "object") {
            continue;
        }

        const originalName = typeof proxy.name === "string"
            ? proxy.name.trim()
            : "";

        if (!originalName) {
            continue;
        }

        const isDeepHongKong = deepHongKongPattern.test(originalName);
        const region = isDeepHongKong
            ? null
            : regionConfigs.find(item => matchesRegion(originalName, item)) || null;
        const nameWithSuffix = reservedTags.has(originalName)
            ? `${originalName} (节点)`
            : originalName;
        const name = uniqueTag(nameWithSuffix);

        proxy.name = name;
        nodeRecords.push({
            proxy: proxy,
            originalName: originalName,
            name: name,
            region: region,
            isDeepHongKong: isDeepHongKong
        });
    }

    // =================================================
    // 5. Mihomo proxy 转 Sing-box outbound
    // =================================================
    function asBoolean(value) {
        return value === true ||
            value === 1 ||
            ["true", "1", "on", "yes"].includes(String(value).toLowerCase());
    }

    function firstDefined(object, keys) {
        if (!object || typeof object !== "object") {
            return undefined;
        }

        for (const key of keys) {
            if (object[key] !== undefined && object[key] !== null) {
                return object[key];
            }
        }

        return undefined;
    }

    function isIpAddress(host) {
        const value = String(host || "").trim();

        if (!value) {
            return false;
        }

        if (value.includes(":")) {
            return true;
        }

        return /^(?:\d{1,3}\.){3}\d{1,3}$/.test(value);
    }

    function normalizeAlpn(value) {
        if (Array.isArray(value)) {
            return value.map(item => String(item)).filter(Boolean);
        }

        if (typeof value === "string" && value.trim()) {
            return value.split(",").map(item => item.trim()).filter(Boolean);
        }

        return undefined;
    }

    const supportedUtlsFingerprints = new Set([
        "chrome",
        "firefox",
        "edge",
        "safari",
        "360",
        "qq",
        "ios",
        "android",
        "random",
        "randomized"
    ]);

    function normalizeUtlsFingerprint(value) {
        const fingerprint = String(value ?? "").trim().toLowerCase();

        if (!fingerprint) {
            return "chrome";
        }

        if (supportedUtlsFingerprints.has(fingerprint)) {
            return fingerprint;
        }

        if (/^chrome_/.test(fingerprint)) {
            return "chrome";
        }

        if (fingerprint.includes("firefox")) {
            return "firefox";
        }

        if (fingerprint.includes("safari")) {
            return "safari";
        }

        if (fingerprint.includes("chrome")) {
            return "chrome";
        }

        if (fingerprint.includes("edge")) {
            return "edge";
        }

        if (fingerprint.includes("android")) {
            return "android";
        }

        if (fingerprint.includes("ios")) {
            return "ios";
        }

        if (fingerprint.includes("360")) {
            return "360";
        }

        if (fingerprint.includes("qq")) {
            return "qq";
        }

        return "chrome";
    }

    function buildTls(proxy, forceEnabled) {
        const realityOptions =
            proxy["reality-opts"] ||
            proxy.reality ||
            {};
        const publicKey = firstDefined(realityOptions, [
            "public-key",
            "publicKey",
            "public_key"
        ]);
        const shortId = firstDefined(realityOptions, [
            "short-id",
            "shortId",
            "short_id"
        ]);
        const serverName = firstDefined(proxy, [
            "servername",
            "serverName",
            "sni"
        ]);
        const tlsEnabled =
            forceEnabled ||
            asBoolean(proxy.tls) ||
            Boolean(publicKey) ||
            Boolean(serverName);

        if (!tlsEnabled) {
            return undefined;
        }

        const tls = {
            enabled: true
        };

        if (serverName) {
            tls.server_name = String(serverName);
        }

        if (asBoolean(proxy["skip-cert-verify"])) {
            tls.insecure = true;
        }

        const alpn = normalizeAlpn(proxy.alpn);

        if (alpn && alpn.length > 0) {
            tls.alpn = alpn;
        }

        const fingerprint = firstDefined(proxy, [
            "client-fingerprint",
            "clientFingerprint",
            "fingerprint"
        ]);

        if (fingerprint || publicKey) {
            tls.utls = {
                enabled: true,
                fingerprint: fingerprint
                    ? normalizeUtlsFingerprint(fingerprint)
                    : "chrome"
            };
        }

        if (publicKey) {
            tls.reality = {
                enabled: true,
                public_key: String(publicKey)
            };

            if (shortId) {
                tls.reality.short_id = String(shortId);
            }
        }

        return tls;
    }

    function buildTransport(proxy) {
        const network = String(proxy.network || "tcp").toLowerCase();

        if (network === "ws" || network === "websocket") {
            const wsOptions = proxy["ws-opts"] || proxy["ws-options"] || {};
            const wsPath = firstDefined(wsOptions, ["path", "ws-path"]) ||
                proxy.path;
            const headers = wsOptions.headers &&
                typeof wsOptions.headers === "object"
                ? { ...wsOptions.headers }
                : {};
            const wsHost = firstDefined(wsOptions, ["host"]) ||
                proxy["ws-host"];

            if (wsHost &&
                !Object.keys(headers).some(key =>
                    key.toLowerCase() === "host"
                )) {
                headers.Host = wsHost;
            }

            const transport = {
                type: "ws"
            };

            if (wsPath) {
                transport.path = String(wsPath);
            }

            if (Object.keys(headers).length > 0) {
                transport.headers = headers;
            }

            const maxEarlyData = firstDefined(wsOptions, [
                "max-early-data",
                "maxEarlyData"
            ]);

            if (maxEarlyData !== undefined) {
                transport.max_early_data = Number(maxEarlyData);
            }

            const earlyDataHeaderName = firstDefined(wsOptions, [
                "early-data-header-name",
                "earlyDataHeaderName"
            ]);

            if (earlyDataHeaderName) {
                transport.early_data_header_name = String(
                    earlyDataHeaderName
                );
            }

            return transport;
        }

        if (network === "grpc") {
            const grpcOptions = proxy["grpc-opts"] || {};
            const serviceName = firstDefined(grpcOptions, [
                "grpc-service-name",
                "serviceName",
                "service-name"
            ]) || proxy["grpc-service-name"];
            const transport = {
                type: "grpc"
            };

            if (serviceName) {
                transport.service_name = String(serviceName);
            }

            return transport;
        }

        if (network === "httpupgrade") {
            const options =
                proxy["httpupgrade-opts"] ||
                proxy["ws-opts"] ||
                {};
            const transport = {
                type: "httpupgrade"
            };
            const path = firstDefined(options, ["path"]) || proxy.path;
            const host = firstDefined(options, ["host"]) ||
                proxy["ws-host"];

            if (host) {
                transport.host = String(host);
            }

            if (path) {
                transport.path = String(path);
            }

            return transport;
        }

        return undefined;
    }

    function buildShadowsocksPlugin(proxy) {
        const plugin = String(proxy.plugin || "").toLowerCase();
        const options =
            proxy["plugin-opts"] ||
            proxy["plugin_opts"] ||
            {};

        if (plugin === "obfs") {
            const parts = [];
            const mode = firstDefined(options, ["mode", "obfs"]);
            const host = firstDefined(options, ["host", "obfs-host"]);

            if (mode) {
                parts.push(`obfs=${mode}`);
            }

            if (host) {
                parts.push(`obfs-host=${host}`);
            }

            return {
                plugin: "obfs-local",
                plugin_opts: parts.join(";")
            };
        }

        if (plugin === "v2ray-plugin") {
            const parts = ["mode=websocket"];
            const host = firstDefined(options, ["host"]);
            const path = firstDefined(options, ["path"]);

            if (host) {
                parts.push(`host=${host}`);
            }

            if (path) {
                parts.push(`path=${path}`);
            }

            if (asBoolean(options.tls)) {
                parts.push("tls");
            }

            return {
                plugin: "v2ray-plugin",
                plugin_opts: parts.join(";")
            };
        }

        return {};
    }

    function convertProxy(proxy, tag) {
        const type = String(proxy.type || "").toLowerCase();
        const server = String(
            firstDefined(proxy, ["server", "address", "host"]) || ""
        ).trim();
        const port = Number(proxy.port);

        if (!server ||
            !Number.isInteger(port) ||
            port < 1 ||
            port > 65535) {
            return {
                ok: false,
                reason: "缺少有效的 server 或 port"
            };
        }

        let outbound;
        let forceTls = false;

        switch (type) {
            case "vless": {
                const uuid = firstDefined(proxy, ["uuid", "id"]);

                if (!uuid) {
                    return { ok: false, reason: "缺少 uuid" };
                }

                outbound = {
                    type: "vless",
                    tag: tag,
                    server: server,
                    server_port: port,
                    uuid: String(uuid)
                };

                if (proxy.flow) {
                    outbound.flow = String(proxy.flow);
                }

                if (asBoolean(proxy.udp)) {
                    outbound.packet_encoding = String(
                        firstDefined(proxy, [
                            "packet-encoding",
                            "packetEncoding"
                        ]) || "xudp"
                    );
                }

                break;
            }

            case "vmess": {
                const uuid = firstDefined(proxy, ["uuid", "id"]);

                if (!uuid) {
                    return { ok: false, reason: "缺少 uuid" };
                }

                outbound = {
                    type: "vmess",
                    tag: tag,
                    server: server,
                    server_port: port,
                    uuid: String(uuid),
                    security: String(proxy.cipher || "auto"),
                    alter_id: Number(
                        firstDefined(proxy, ["alterId", "alter-id"]) || 0
                    )
                };

                if (asBoolean(proxy.udp)) {
                    outbound.packet_encoding = String(
                        firstDefined(proxy, [
                            "packet-encoding",
                            "packetEncoding"
                        ]) || "xudp"
                    );
                }

                break;
            }

            case "trojan": {
                const password = firstDefined(proxy, [
                    "password",
                    "token"
                ]);

                if (!password) {
                    return { ok: false, reason: "缺少 password" };
                }

                outbound = {
                    type: "trojan",
                    tag: tag,
                    server: server,
                    server_port: port,
                    password: String(password)
                };
                forceTls = true;
                break;
            }

            case "anytls": {
                const password = firstDefined(proxy, [
                    "password",
                    "token"
                ]);

                if (!password) {
                    return { ok: false, reason: "缺少 password" };
                }

                outbound = {
                    type: "anytls",
                    tag: tag,
                    server: server,
                    server_port: port,
                    password: String(password)
                };
                forceTls = true;
                break;
            }

            case "ss":
            case "shadowsocks": {
                const method = firstDefined(proxy, [
                    "cipher",
                    "encrypt-method",
                    "method"
                ]);
                const password = firstDefined(proxy, [
                    "password",
                    "token"
                ]);

                if (!method || !password) {
                    return { ok: false, reason: "缺少 cipher 或 password" };
                }

                outbound = {
                    type: "shadowsocks",
                    tag: tag,
                    server: server,
                    server_port: port,
                    method: String(method),
                    password: String(password),
                    ...buildShadowsocksPlugin(proxy)
                };
                break;
            }

            case "hysteria2":
            case "hy2": {
                const password = firstDefined(proxy, [
                    "password",
                    "auth"
                ]);

                if (!password) {
                    return { ok: false, reason: "缺少 password" };
                }

                outbound = {
                    type: "hysteria2",
                    tag: tag,
                    server: server,
                    server_port: port,
                    password: String(password)
                };

                const obfs = firstDefined(proxy, ["obfs"]);
                const obfsPassword = firstDefined(proxy, [
                    "obfs-password",
                    "obfsPassword"
                ]);

                if (obfs && obfsPassword) {
                    outbound.obfs = {
                        type: String(obfs),
                        password: String(obfsPassword)
                    };
                }

                const upMbps = firstDefined(proxy, ["up", "up-mbps", "upMbps"]);
                const downMbps = firstDefined(proxy, [
                    "down",
                    "down-mbps",
                    "downMbps"
                ]);

                if (upMbps !== undefined) {
                    outbound.up_mbps = Number(upMbps);
                }

                if (downMbps !== undefined) {
                    outbound.down_mbps = Number(downMbps);
                }

                forceTls = true;
                break;
            }

            case "tuic": {
                const uuid = firstDefined(proxy, ["uuid", "id"]);
                const password = firstDefined(proxy, ["password", "token"]);

                if (!uuid || !password) {
                    return { ok: false, reason: "缺少 uuid 或 password" };
                }

                outbound = {
                    type: "tuic",
                    tag: tag,
                    server: server,
                    server_port: port,
                    uuid: String(uuid),
                    password: String(password)
                };

                const congestionControl = firstDefined(proxy, [
                    "congestion-controller",
                    "congestion_control",
                    "congestionControl"
                ]);
                const udpRelayMode = firstDefined(proxy, [
                    "udp-relay-mode",
                    "udp_relay_mode",
                    "udpRelayMode"
                ]);

                if (congestionControl) {
                    outbound.congestion_control = String(congestionControl);
                }

                if (udpRelayMode) {
                    outbound.udp_relay_mode = String(udpRelayMode);
                }

                forceTls = true;
                break;
            }

            case "socks":
            case "socks5": {
                outbound = {
                    type: "socks",
                    tag: tag,
                    server: server,
                    server_port: port
                };

                const username = firstDefined(proxy, ["username", "user"]);
                const password = firstDefined(proxy, ["password"]);

                if (username) {
                    outbound.username = String(username);
                }

                if (password) {
                    outbound.password = String(password);
                }

                break;
            }

            case "http":
            case "https": {
                outbound = {
                    type: "http",
                    tag: tag,
                    server: server,
                    server_port: port
                };

                const username = firstDefined(proxy, ["username", "user"]);
                const password = firstDefined(proxy, ["password"]);

                if (username) {
                    outbound.username = String(username);
                }

                if (password) {
                    outbound.password = String(password);
                }

                forceTls = type === "https" || asBoolean(proxy.tls);
                break;
            }

            default:
                return {
                    ok: false,
                    reason: `暂不支持的节点类型 ${type || "(空)"}`
                };
        }

        const tls = buildTls(proxy, forceTls);

        if (tls) {
            outbound.tls = tls;
        }

        const transport = buildTransport(proxy);

        if (transport) {
            outbound.transport = transport;
        }

        if (!isIpAddress(server)) {
            outbound.domain_resolver = {
                server: "dns-bootstrap"
            };
        }

        return {
            ok: true,
            outbound: outbound
        };
    }

    const nodeOutbounds = [];
    const allNodeTags = [];
    const skippedNodes = [];

    for (const record of nodeRecords) {
        const converted = convertProxy(record.proxy, record.name);

        if (!converted.ok) {
            skippedNodes.push({
                name: record.name,
                reason: converted.reason
            });
            continue;
        }

        nodeOutbounds.push(converted.outbound);
        allNodeTags.push(record.name);
    }

    const convertedTagSet = new Set(allNodeTags);

    // =================================================
    // 6. 创建地区代理组
    // 深港专线固定紧跟香港组之后。
    // =================================================
    const regionGroups = [];
    const regionTags = [];

    for (const region of regionConfigs) {
        const outboundTags = nodeRecords
            .filter(record =>
                record.region === region &&
                !record.isDeepHongKong &&
                convertedTagSet.has(record.name)
            )
            .map(record => record.name);

        if (outboundTags.length > 0) {
            const group = {
                type: "urltest",
                tag: region.name,
                outbounds: outboundTags,
                url: testUrl,
                interval: interval,
                tolerance: 50
            };

            regionGroups.push(group);
            regionTags.push(group.tag);
        }

        if (region.name === "🇭🇰 香港") {
            const deepHongKongTags = nodeRecords
                .filter(record =>
                    record.isDeepHongKong &&
                    convertedTagSet.has(record.name)
                )
                .map(record => record.name);

            if (deepHongKongTags.length > 0) {
                const deepHongKongGroup = {
                    type: "urltest",
                    tag: deepHongKongGroupName,
                    outbounds: deepHongKongTags,
                    url: testUrl,
                    interval: interval,
                    tolerance: 50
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

    const directGroup = {
        type: "direct",
        tag: directGroupName
    };

    const manualGroup = {
        type: "selector",
        tag: manualGroupName,
        outbounds: [...nodeTargets],
        default: nodeTargets[0]
    };

    const autoGroup = {
        type: "urltest",
        tag: autoGroupName,
        outbounds: [...nodeTargets],
        url: testUrl,
        interval: interval,
        tolerance: 50
    };

    const fallbackGroup = {
        type: "urltest",
        tag: fallbackGroupName,
        outbounds: [...nodeTargets],
        url: testUrl,
        interval: interval,
        tolerance: 0
    };

    const rejectOutbound = {
        type: "block",
        tag: rejectTag
    };

    const proxyGroup = {
        type: "selector",
        tag: proxyGroupName,
        outbounds: [
            autoGroupName,
            directGroupName,
            manualGroupName,
            fallbackGroupName,
            rejectTag,
            ...regionTags
        ],
        default: autoGroupName
    };

    // =================================================
    // 8. 创建服务分流代理组
    // =================================================
    const commonOutbounds = [
        proxyGroupName,
        directGroupName,
        manualGroupName,
        autoGroupName,
        fallbackGroupName,
        rejectTag,
        ...regionTags
    ];
    const serviceGroups = [];
    const serviceGroupNames = {};

    for (const item of serviceGroupConfigs) {
        const tag = uniqueTag(item.name);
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
            default: defaultTag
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
        rule_set: ruleSets,
        default_http_client: ruleSetHttpClientTag,
        default_domain_resolver: {
            server: "dns-bootstrap"
        }
    };

    // =================================================
    // 11. DNS 配置
    // 上游未指定 enhanced-mode 时与 Mihomo 脚本一样默认 Fake-IP。
    // =================================================
    const sourceDns = sourceConfig.dns &&
        typeof sourceConfig.dns === "object"
        ? sourceConfig.dns
        : {};
    const dnsMode = String(sourceDns["enhanced-mode"] || "")
        .trim()
        .toLowerCase();
    const usesFakeIp = !dnsMode || dnsMode === "fake-ip";
    const dnsServerTags = {
        local: "dns-local",
        bootstrap: "dns-bootstrap",
        foreign: "dns-foreign",
        foreignBackup: "dns-foreign-backup",
        cn: "dns-cn",
        cnBackup: "dns-cn-backup",
        fakeip: "dns-fakeip"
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
            autoGroup,
            fallbackGroup,
            ...serviceGroups
        ]) {
            if (group && Array.isArray(group.outbounds)) {
                group.outbounds = group.outbounds.filter(tag =>
                    !removedRegionTags.has(tag)
                );
            }
        }
    }

    // =================================================
    // 13. 汇总输出
    // 非 TUN 模式：只保留本地 HTTP/SOCKS mixed 入站。
    // Android 上需要由浏览器、支持代理的 App 或系统代理手动指向
    // 127.0.0.1:7890；SFA 不会再创建 VPN/TUN。
    // =================================================
    const inbounds = [
        {
            type: "mixed",
            tag: "mixed-in",
            listen: "127.0.0.1",
            listen_port: 7890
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
            autoGroup,
            fallbackGroup,
            ...serviceGroups,
            ...finalRegionGroups,
            rejectOutbound,
            ...nodeOutbounds
        ],
        route: route,
        experimental: {
            cache_file: {
                enabled: true
            }
        }
    };

    console.log(`[Sing-box Android Non-TUN] 节点数量：${nodeOutbounds.length}`);
    console.log(`[Sing-box Android Non-TUN] 地区组数量：${finalRegionTags.length}`);

    if (skippedNodes.length > 0) {
        console.log(`[Sing-box Android Non-TUN] 跳过节点：${skippedNodes.length}`);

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
        "[Sing-box Android Non-TUN] 未获取到输入内容，请检查前置「从订阅添加节点」操作"
    );
}

let config;

try {
    config = typeof source === "string"
        ? ProxyUtils.yaml.safeLoad(source)
        : source;
} catch (error) {
    throw new Error(
        `[Sing-box Android Non-TUN] YAML 解析失败：${error.message}`
    );
}

if (!config || typeof config !== "object" || Array.isArray(config)) {
    throw new Error("[Sing-box Android Non-TUN] 输入不是有效的订阅配置");
}

const result = main(config);

if (!result || typeof result !== "object") {
    throw new Error("[Sing-box Android Non-TUN] 配置生成失败");
}

$content = JSON.stringify(result, null, 2);
console.log("[Sing-box Android Non-TUN] 配置生成成功");
