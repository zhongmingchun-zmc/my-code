/**
 * Surge Common Initialization Template
 * Version: 1.1.0
 * Runtime: Sub-Store File Script
 *
 * Input: Sub-Store generic YAML containing `proxies: []`
 * Output: Surge profile text (.conf)
 *
 * Functions aligned with sub_store_mihomo_config_init.js:
 * - normalize / deduplicate proxy names
 * - build main, manual, auto-test and fallback policy groups
 * - build 25 service policy groups
 * - build region + multiplier url-test groups
 * - convert Mihomo GEOSITE/GEOIP routes to Surge RULE-SETs
 * - output Surge [General], [Proxy], [Proxy Group], [Rule]
 *
 * Compatibility note:
 * Surge has no Mieru proxy implementation. Mieru nodes are intentionally
 * skipped and reported; they are not emitted as unusable fake proxies.
 */

(function () {
    "use strict";

    // ============================================================
    // 1. Read Sub-Store file input
    // ============================================================
    const source =
        (typeof $content === "string" && $content.trim())
            ? $content
            : (Array.isArray($files) && $files.length > 0 ? $files[0] : $content);

    if (source === undefined || source === null || source === "") {
        throw new Error("[Surge Init] 未读取到输入内容，请确认前置操作已输出通用节点 YAML");
    }

    let input;
    try {
        input = typeof source === "string"
            ? ProxyUtils.yaml.safeLoad(source)
            : source;
    } catch (error) {
        throw new Error(`[Surge Init] YAML 解析失败：${error && error.message ? error.message : error}`);
    }

    if (!input || typeof input !== "object" || Array.isArray(input)) {
        throw new Error("[Surge Init] 输入必须是包含 proxies 数组的 YAML 对象");
    }

    const sourceProxies = Array.isArray(input.proxies) ? input.proxies : [];

    // ============================================================
    // 2. Global settings and names (kept aligned with Mihomo)
    // ============================================================
    const TEST_URL = "https://www.gstatic.com/generate_204";
    const DIRECT_TEST_URL = "https://www.baidu.com";
    const TEST_INTERVAL = 180;
    const RULESET_UPDATE_INTERVAL = 86400;

    const GROUP = {
        proxy: "🚀 Proxy",
        direct: "➡️直连",
        manual: "🎛️ 手动选择",
        auto: "⚡ 自动选择",
        fallback: "🔁 故障转移"
    };

    // Surge client feature gates. Unsupported protocols/parameters make Surge
    // reject the whole profile, so keep the defaults conservative.
    // - anytls:            iOS 5.17.0+ / Mac 6.4.3+ (set false for older
    //                      clients or when the AnyTLS feature is unavailable)
    // - ip-version:        prefer-v4/prefer-v6: iOS 5.21.0+ / Mac 6.8.0+
    // - alpn:              iOS 5.20.0+ / Mac 6.7.0+
    // - client-fingerprint: iOS 6.1.0+ / Mac 6.13.0+
    const SURGE_FEATURES = {
        anytls: true,
        ipVersion: false,
        alpn: false,
        clientFingerprint: false
    };

    // Original six regions + Germany/Korea, which are present in the
    // generic node names supplied for this Surge conversion.
    const REGION_CONFIGS = [
        { label: "🇭🇰 香港", pattern: /香港|港|hong[\s_-]*kong|\bHK\b/i },
        { label: "🇯🇵 日本", pattern: /日本|japan|\bJP\b/i },
        { label: "🇸🇬 新加坡", pattern: /新加坡|singapore|\bSG\b/i },
        { label: "🇹🇼 台湾", pattern: /台湾|台灣|taiwan|\bTW\b/i },
        { label: "🇺🇸 美国", pattern: /美国|美國|united[\s_-]*states|\bUSA?\b/i },
        { label: "🇬🇧 英国", pattern: /英国|英國|united[\s_-]*kingdom|\bUK\b|london/i },
        { label: "🇩🇪 德国", pattern: /德国|德國|germany|german|\bDE\b/i },
        { label: "🇰🇷 韩国", pattern: /韩国|韓國|south[\s_-]*korea|\bkorea\b|\bKR\b|seoul/i }
    ];

    const REGION_VALIDATION_CONFIGS = [
        { name: "香港", keywords: ["香港", "HK"] },
        { name: "日本", keywords: ["日本", "JP"] },
        { name: "新加坡", keywords: ["新加坡", "SG"] },
        { name: "台湾", keywords: ["台湾", "TW"] },
        { name: "美国", keywords: ["美国", "US"] },
        { name: "英国", keywords: ["英国", "UK"] },
        { name: "德国", keywords: ["德国", "DE"] },
        { name: "韩国", keywords: ["韩国", "KR"] }
    ];

    // Keep all 25 service policy groups and their original default policies.
    const SERVICE_GROUPS = [
        { name: "🤖 AI" },
        { name: "▶️ YouTube" },
        { name: "🎵 TikTok", defaultSelected: GROUP.proxy },
        { name: "🎬 Netflix", defaultSelected: GROUP.proxy },
        { name: "🔎 Google" },
        { name: "🅾️ Oracle" },
        { name: "🐙 GitHub" },
        { name: "🍎 Apple-基础服务", defaultSelected: GROUP.direct },
        { name: "🍎 Apple-APNs", defaultSelected: GROUP.proxy },
        { name: "🍎 Apple" },
        { name: "💻 Microsoft" },
        { name: "✈️ Telegram" },
        { name: "🐦 Twitter" },
        { name: "📘 Meta" },
        { name: "🎮 Steam-基础服务", defaultSelected: GROUP.direct },
        { name: "🎮 Steam" },
        { name: "🛍️ Ubisoft-商城" },
        { name: "🎮 Ubisoft", defaultSelected: GROUP.direct },
        { name: "🕹️ PlayStation-基础服务", defaultSelected: GROUP.direct },
        { name: "🕹️ PlayStation", defaultSelected: GROUP.proxy },
        { name: "⏱️ SpeedTest", defaultSelected: GROUP.direct },
        { name: "☁️ CDN", defaultSelected: GROUP.proxy },
        { name: "🌐 国外", defaultSelected: GROUP.proxy },
        { name: "🇨🇳 国内", defaultSelected: GROUP.direct },
        { name: "🐟 漏网之鱼", defaultSelected: GROUP.proxy }
    ];

    const RESERVED_POLICY_NAMES = new Set([
        GROUP.proxy,
        GROUP.direct,
        GROUP.manual,
        GROUP.auto,
        GROUP.fallback,
        "DIRECT",
        "REJECT",
        "REJECT-TINYGIF",
        "REJECT-DROP",
        "PASS",
        "SYSTEM",
        ...SERVICE_GROUPS.map(item => item.name),
        ...REGION_CONFIGS.map(item => item.label)
    ]);

    // ============================================================
    // 3. Helpers
    // ============================================================
    function cleanName(value) {
        return String(value === undefined || value === null ? "" : value)
            .replace(/[\r\n,]/g, " ")
            .replace(/[=#]/g, "－")
            .trim();
    }

    function quoteValue(value) {
        const text = String(value === undefined || value === null ? "" : value);
        if (/[\r\n]/.test(text)) {
            throw new Error("[Surge Init] 节点参数中包含换行符，无法安全生成 Surge 配置");
        }
        if (/[",#\s]/.test(text)) {
            return `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
        }
        return text;
    }

    function addParam(params, key, value) {
        if (value === undefined || value === null || value === "") return;
        params.push(`${key}=${quoteValue(value)}`);
    }

    function firstDefined(object, keys) {
        for (const key of keys) {
            if (object && object[key] !== undefined && object[key] !== null && object[key] !== "") {
                return object[key];
            }
        }
        return undefined;
    }

    function asBoolean(value) {
        return value === true || value === 1 || ["true", "1", "on", "yes"].includes(String(value).toLowerCase());
    }

    function normalizeIpVersion(value) {
        const key = String(value || "").toLowerCase();
        const mapping = {
            "ipv4": "v4-only",
            "ipv4-only": "v4-only",
            "ipv4-prefer": "prefer-v4",
            "ipv4-preferred": "prefer-v4",
            "ipv6": "v6-only",
            "ipv6-only": "v6-only",
            "ipv6-prefer": "prefer-v6",
            "ipv6-preferred": "prefer-v6",
            "dual": "dual"
        };
        return mapping[key] || undefined;
    }

    function addCommonTlsParams(params, proxy, isReality) {
        const sni = firstDefined(proxy, ["sni", "servername", "serverName"]);
        if (sni) addParam(params, "sni", sni);

        if (!isReality && asBoolean(proxy["skip-cert-verify"])) {
            addParam(params, "skip-cert-verify", "true");
        }

        if (SURGE_FEATURES.alpn && proxy.alpn) {
            const alpn = Array.isArray(proxy.alpn) ? proxy.alpn.join(",") : proxy.alpn;
            addParam(params, "alpn", alpn);
        }

        if (SURGE_FEATURES.clientFingerprint && proxy["client-fingerprint"]) {
            const fp = String(proxy["client-fingerprint"]).toLowerCase();
            // Surge exposes Apple/Chromium fingerprints rather than the
            // generic Clash label "safari".
            const mapped = fp === "safari" ? "apple-26" : fp;
            if (["auto", "apple-26", "chromium-155", "none"].includes(mapped)) {
                addParam(params, "client-fingerprint", mapped);
            }
        }

        const ipVersion = SURGE_FEATURES.ipVersion
            ? normalizeIpVersion(proxy["ip-version"])
            : undefined;
        if (ipVersion) addParam(params, "ip-version", ipVersion);
    }

    function getWsOptions(proxy) {
        return proxy["ws-opts"] || proxy["ws-options"] || {};
    }

    function addTransportParams(params, proxy, protocol) {
        const network = String(proxy.network || "tcp").toLowerCase();
        const ws = getWsOptions(proxy);
        const wsPath = firstDefined(ws, ["path", "ws-path"]) || proxy.path;
        const wsHeaders = ws.headers || ws["headers"] || {};

        if (network === "ws" || network === "websocket" || network === "httpupgrade") {
            addParam(params, "ws", "true");
            if (wsPath) addParam(params, "ws-path", wsPath);
            const headerParts = [];
            for (const [key, value] of Object.entries(wsHeaders)) {
                if (value !== undefined && value !== null && value !== "") {
                    headerParts.push(`${key}:${value}`);
                }
            }
            const wsHost = firstDefined(ws, ["host"]) || proxy["ws-host"];
            if (wsHost && !Object.keys(wsHeaders).some(key => key.toLowerCase() === "host")) {
                headerParts.push(`Host:${wsHost}`);
            }
            if (headerParts.length) addParam(params, "ws-headers", headerParts.join("|"));
            if (network === "httpupgrade") addParam(params, "ws-http-upgrade", "true");
            return;
        }

        if (network === "grpc") {
            if (protocol !== "vless") return;
            const grpc = proxy["grpc-opts"] || {};
            addParam(params, "grpc", "true");
            addParam(params, "grpc-service-name", firstDefined(grpc, ["grpc-service-name", "serviceName", "service-name"]) || proxy["grpc-service-name"]);
            addParam(params, "grpc-authority", firstDefined(grpc, ["authority"]) || proxy["grpc-authority"]);
            return;
        }

        if (network === "xhttp" || network === "splithttp") {
            if (protocol !== "vless") return;
            const xhttp = proxy["xhttp-opts"] || proxy["splithttp-opts"] || {};
            addParam(params, "xhttp", "true");
            addParam(params, "xhttp-path", firstDefined(xhttp, ["path"]) || proxy.path);
            addParam(params, "xhttp-host", firstDefined(xhttp, ["host"]));
            addParam(params, "xhttp-mode", firstDefined(xhttp, ["mode"]));
        }
    }

    function convertProxy(proxy) {
        if (!proxy || typeof proxy !== "object") return { ok: false, reason: "invalid-proxy" };

        const name = cleanName(proxy.name);
        const host = String(firstDefined(proxy, ["server", "address", "host"]) || "").trim();
        const port = Number(proxy.port);
        const type = String(proxy.type || "").toLowerCase();

        if (!name || !host || !Number.isInteger(port) || port < 1 || port > 65535) {
            return { ok: false, reason: "missing-required-field", name, type };
        }

        const params = [];
        let surgeType = type;
        const password = firstDefined(proxy, ["password", "token"]);
        const uuid = firstDefined(proxy, ["uuid", "id", "username"]);

        switch (type) {
            case "trojan": {
                if (!password) return { ok: false, reason: "missing-password", name, type };
                surgeType = "trojan";
                addParam(params, "password", password);
                addCommonTlsParams(params, proxy, false);
                addTransportParams(params, proxy, surgeType);
                break;
            }

            case "anytls": {
                if (!SURGE_FEATURES.anytls) {
                    return { ok: false, reason: "anytls-disabled-for-surge-version", name, type };
                }
                if (!password) return { ok: false, reason: "missing-password", name, type };
                surgeType = "anytls";
                addParam(params, "password", password);
                if (proxy.reuse !== undefined) addParam(params, "reuse", asBoolean(proxy.reuse) ? "true" : "false");
                addCommonTlsParams(params, proxy, false);
                break;
            }

            case "vless": {
                if (!uuid) return { ok: false, reason: "missing-uuid", name, type };
                surgeType = "vless";
                addParam(params, "username", uuid);
                if (proxy.flow) addParam(params, "flow", proxy.flow);
                if (proxy.encryption && proxy.encryption !== "none") addParam(params, "encryption", proxy.encryption);

                const reality = proxy["reality-opts"] || proxy["reality"] || {};
                const publicKey = firstDefined(reality, ["public-key", "publicKey", "public_key"]);
                const shortId = firstDefined(reality, ["short-id", "shortId", "short_id"]);
                if (publicKey) addParam(params, "reality-public-key", publicKey);
                if (shortId) addParam(params, "reality-short-id", shortId);

                addCommonTlsParams(params, proxy, Boolean(publicKey));
                if (!publicKey && asBoolean(proxy.tls)) addParam(params, "tls", "true");
                addTransportParams(params, proxy, surgeType);
                break;
            }

            case "vmess": {
                if (!uuid) return { ok: false, reason: "missing-uuid", name, type };
                surgeType = "vmess";
                addParam(params, "username", uuid);
                if (proxy.cipher) addParam(params, "encrypt-method", proxy.cipher);
                if (proxy.alterId !== undefined || proxy["alter-id"] !== undefined) {
                    addParam(params, "alter-id", proxy.alterId !== undefined ? proxy.alterId : proxy["alter-id"]);
                }
                if (asBoolean(proxy.tls)) addParam(params, "tls", "true");
                addCommonTlsParams(params, proxy, false);
                addTransportParams(params, proxy, surgeType);
                break;
            }

            case "ss":
            case "shadowsocks": {
                const cipher = firstDefined(proxy, ["cipher", "encrypt-method", "method"]);
                if (!password || !cipher) return { ok: false, reason: "missing-ss-auth", name, type };
                surgeType = "ss";
                addParam(params, "encrypt-method", cipher);
                addParam(params, "password", password);
                if (asBoolean(proxy.udp)) addParam(params, "udp-relay", "true");
                const ssPlugin = String(proxy.plugin || "").toLowerCase();
                const ssPluginOpts = proxy["plugin-opts"] || proxy["plugin_opts"] || {};
                if (ssPlugin === "obfs") {
                    const obfsMode = firstDefined(ssPluginOpts, ["mode", "obfs"]);
                    const obfsHost = firstDefined(ssPluginOpts, ["host", "obfs-host"]);
                    const obfsPath = firstDefined(ssPluginOpts, ["path", "obfs-uri"]);
                    if (obfsMode === "http" || obfsMode === "tls") addParam(params, "obfs", obfsMode);
                    if (obfsHost) addParam(params, "obfs-host", obfsHost);
                    if (obfsPath) addParam(params, "obfs-uri", obfsPath);
                }
                break;
            }

            case "socks5":
            case "socks": {
                surgeType = "socks5";
                if (proxy.username) params.push(quoteValue(proxy.username));
                if (proxy.password) params.push(quoteValue(proxy.password));
                if (asBoolean(proxy.udp)) addParam(params, "udp-relay", "true");
                if (asBoolean(proxy.tls)) surgeType = "socks5-tls";
                addCommonTlsParams(params, proxy, false);
                break;
            }

            case "http":
            case "https": {
                surgeType = type;
                if (proxy.username) params.push(quoteValue(proxy.username));
                if (proxy.password) params.push(quoteValue(proxy.password));
                if (type === "https") addCommonTlsParams(params, proxy, false);
                break;
            }

            case "hysteria2":
            case "hy2": {
                if (!password) return { ok: false, reason: "missing-password", name, type };
                surgeType = "hysteria2";
                addParam(params, "password", password);
                addCommonTlsParams(params, proxy, false);
                const obfs = proxy.obfs || {};
                const obfsType = typeof obfs === "string" ? obfs : obfs.type;
                const obfsPassword = firstDefined(proxy, ["obfs-password"]) || (typeof obfs === "object" ? obfs.password : undefined);
                if (String(obfsType || "").toLowerCase() === "salamander" && obfsPassword) {
                    addParam(params, "salamander-password", obfsPassword);
                }
                if (proxy["download-bandwidth"] !== undefined) addParam(params, "download-bandwidth", proxy["download-bandwidth"]);
                if (proxy["port-hopping"]) addParam(params, "port-hopping", proxy["port-hopping"]);
                break;
            }

            case "tuic":
            case "tuic-v5": {
                surgeType = (proxy.token && !proxy.uuid) ? "tuic" : "tuic-v5";
                if (surgeType === "tuic") {
                    addParam(params, "token", proxy.token);
                } else {
                    if (!uuid || !password) return { ok: false, reason: "missing-tuic-auth", name, type };
                    addParam(params, "uuid", uuid);
                    addParam(params, "password", password);
                }
                addCommonTlsParams(params, proxy, false);
                const congestionController = firstDefined(proxy, ["congestion-controller", "congestion_controller"]);
                if (congestionController) addParam(params, "congestion-controller", congestionController);
                break;
            }

            case "snell": {
                const psk = firstDefined(proxy, ["psk", "password"]);
                if (!psk) return { ok: false, reason: "missing-psk", name, type };
                surgeType = "snell";
                addParam(params, "psk", psk);
                addParam(params, "version", proxy.version || 5);
                if (proxy.obfs) addParam(params, "obfs", proxy.obfs);
                if (proxy["obfs-host"]) addParam(params, "obfs-host", proxy["obfs-host"]);
                break;
            }

            // Surge currently has no Mieru implementation. Do not emit an
            // invalid proxy declaration: report it in the generated header.
            case "mieru":
                return { ok: false, reason: "unsupported-protocol", name, type };

            default:
                return { ok: false, reason: "unsupported-protocol", name, type };
        }

        // Mihomo's ipv6-prefer / ipv4-prefer are mapped to Surge's
        // prefer-v6 / prefer-v4 proxy connection preference.
        const ipVersion = SURGE_FEATURES.ipVersion
            ? normalizeIpVersion(proxy["ip-version"])
            : undefined;
        if (ipVersion && !params.some(item => item.startsWith("ip-version="))) {
            addParam(params, "ip-version", ipVersion);
        }

        if (asBoolean(proxy["block-quic"])) addParam(params, "block-quic", "true");

        const line = `${name} = ${surgeType}, ${host}, ${port}${params.length ? ", " + params.join(", ") : ""}`;
        return { ok: true, name, line, type };
    }

    function parseMultiplier(name) {
        const match = String(name).match(/(?:倍率|rate)\s*[:：=]\s*(\d+(?:\.\d+)?)/i);
        if (!match) return "1";
        const value = Number(match[1]);
        if (!Number.isFinite(value) || value <= 0) return "1";
        return String(Number(value.toFixed(4)));
    }

    function ruleSet(url, policy, options) {
        const extra = options ? `,${options}` : "";
        return `RULE-SET,${url},${policy}${extra},update-interval=${RULESET_UPDATE_INTERVAL}`;
    }

    // ============================================================
    // 4. Convert generic proxy objects to Surge [Proxy] lines
    // ============================================================
    const usedNames = new Set();
    const convertedProxies = [];
    const skippedProxies = [];

    function uniqueName(name) {
        let base = RESERVED_POLICY_NAMES.has(name) ? `${name} (节点)` : name;
        let output = base;
        let suffix = 2;
        while (usedNames.has(output)) {
            output = `${base} (${suffix})`;
            suffix += 1;
        }
        usedNames.add(output);
        return output;
    }

    for (const proxy of sourceProxies) {
        const converted = convertProxy(proxy);
        if (!converted.ok) {
            skippedProxies.push({
                name: cleanName(proxy && proxy.name) || "(unnamed)",
                type: String((proxy && proxy.type) || "unknown"),
                reason: converted.reason
            });
            continue;
        }

        const finalName = uniqueName(converted.name);
        let line = converted.line;
        if (finalName !== converted.name) {
            line = `${finalName}${line.slice(converted.name.length)}`;
        }

        convertedProxies.push({
            name: finalName,
            line,
            originalName: cleanName(proxy.name),
            multiplier: parseMultiplier(proxy.name)
        });
    }

    const proxyNames = convertedProxies.map(item => item.name);
    const nodeTargets = proxyNames.length ? proxyNames : ["DIRECT"];

    // ============================================================
    // 5. Region + multiplier groups
    // ============================================================
    const regionBuckets = new Map();

    for (const item of convertedProxies) {
        const region = REGION_CONFIGS.find(entry => entry.pattern.test(item.originalName));
        if (!region) continue;

        const key = `${region.label}||${item.multiplier}`;
        if (!regionBuckets.has(key)) {
            regionBuckets.set(key, {
                region: region.label,
                multiplier: item.multiplier,
                proxies: []
            });
        }
        regionBuckets.get(key).proxies.push(item.name);
    }

    const usedGroupNames = new Set(RESERVED_POLICY_NAMES);
    const regionGroups = Array.from(regionBuckets.values()).sort((a, b) => {
        const regionIndexA = REGION_CONFIGS.findIndex(item => item.label === a.region);
        const regionIndexB = REGION_CONFIGS.findIndex(item => item.label === b.region);
        if (regionIndexA !== regionIndexB) return regionIndexA - regionIndexB;
        return Number(a.multiplier) - Number(b.multiplier);
    }).map(bucket => {
        let name = `${bucket.region} [倍率:${bucket.multiplier}]`;
        while (usedNames.has(name) || usedGroupNames.has(name)) {
            name = `${name} 组`;
        }
        usedGroupNames.add(name);
        return { name, proxies: bucket.proxies };
    });

    for (const regionGroup of regionGroups) {
        const validation = REGION_VALIDATION_CONFIGS.find(item =>
            regionGroup.name.includes(item.name)
        );

        if (!validation) {
            continue;
        }

        regionGroup.proxies = regionGroup.proxies.filter(proxyName =>
            validation.keywords.some(keyword =>
                proxyName.toLowerCase().includes(keyword.toLowerCase())
            )
        );
    }

    const validRegionGroups = regionGroups.filter(item => item.proxies.length > 0);
    const regionGroupNames = validRegionGroups.map(item => item.name);

    // ============================================================
    // 6. Proxy groups (same group inventory/defaults as Mihomo)
    // ============================================================
    const allCommonTargets = [
        GROUP.proxy,
        GROUP.direct,
        GROUP.manual,
        GROUP.auto,
        GROUP.fallback,
        "REJECT",
        ...regionGroupNames
    ];

    function reorderWithDefault(defaultPolicy, entries) {
        const unique = [];
        for (const value of entries) {
            if (!unique.includes(value)) unique.push(value);
        }
        if (!defaultPolicy || !unique.includes(defaultPolicy)) return unique;
        return [defaultPolicy, ...unique.filter(value => value !== defaultPolicy)];
    }

    const proxyGroupLines = [];
    proxyGroupLines.push(`${GROUP.proxy} = select, ${reorderWithDefault(GROUP.auto, [
        GROUP.direct, GROUP.manual, GROUP.auto, GROUP.fallback, "REJECT", ...regionGroupNames
    ]).join(", ")}`);
    proxyGroupLines.push(`${GROUP.direct} = select, DIRECT`);
    proxyGroupLines.push(`${GROUP.manual} = select, ${nodeTargets.join(", ")}`);
    proxyGroupLines.push(`${GROUP.auto} = url-test, ${nodeTargets.join(", ")}, interval=${TEST_INTERVAL}`);
    proxyGroupLines.push(`${GROUP.fallback} = fallback, ${nodeTargets.join(", ")}, interval=${TEST_INTERVAL}`);

    for (const service of SERVICE_GROUPS) {
        const defaultPolicy = service.defaultSelected || GROUP.proxy;
        const members = reorderWithDefault(defaultPolicy, allCommonTargets);
        proxyGroupLines.push(`${service.name} = select, ${members.join(", ")}`);
    }

    for (const regionGroup of validRegionGroups) {
        proxyGroupLines.push(`${regionGroup.name} = url-test, ${regionGroup.proxies.join(", ")}, interval=${TEST_INTERVAL}`);
    }

    // ============================================================
    // 7. Surge [General] and DNS
    // ============================================================
    // Surge does not implement Mihomo's nameserver-policy/geosite split DNS
    // as a direct profile option. Preserve the same bootstrap DNS and main
    // DoH resolvers; encrypted DNS follows the policy/rule outbound mode.
    // always-real-ip approximates a subset of Mihomo's fake-ip-filter.
    const generalLines = [
        "[General]",
        "dns-server = 223.5.5.5, 119.29.29.29",
        "encrypted-dns-server = https://dns.google/dns-query, https://cloudflare-dns.com/dns-query",
        "encrypted-dns-follow-outbound-mode = true",
        "ipv6 = true",
        "allow-wifi-access = false",
        `internet-test-url = ${DIRECT_TEST_URL}`,
        `proxy-test-url = ${TEST_URL}`,
        "test-timeout = 5",
        "always-real-ip = *.lan, *.local, *.home.arpa, localhost, *.stun.playstation.net, *.turn.playstation.net, *.sonyentertainmentnetwork.com, *.msftncsi.com, *.msftconnecttest.com"
    ];

    // ============================================================
    // 8. Surge [Rule] - preserve original rule order and policies
    // ============================================================
    const geo = name => `https://surge.bojin.co/geosite/${name}`;
    const bm = name => `https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Surge/${name}/${name}.list`;

    const rules = [
        // Private / LAN (built-in LAN + GeoSite private list)
        "RULE-SET,LAN,DIRECT,no-resolve",
        ruleSet(geo("private"), "DIRECT", "no-resolve"),

        // AI
        ruleSet(geo("category-ai-!cn"), "🤖 AI"),

        // YouTube
        ruleSet(geo("youtube"), "▶️ YouTube"),

        // TikTok
        ruleSet(geo("tiktok"), "🎵 TikTok"),

        // Netflix (GeoSite + IP/domain list to cover Mihomo's GEOIP intent)
        ruleSet(geo("netflix"), "🎬 Netflix"),
        ruleSet(bm("Netflix"), "🎬 Netflix"),

        // Google
        ruleSet(geo("google"), "🔎 Google"),
        ruleSet(bm("Google"), "🔎 Google"),

        // Oracle
        ruleSet(geo("oracle"), "🅾️ Oracle"),

        // GitHub
        ruleSet(geo("github"), "🐙 GitHub"),

        // Apple APNs
        "DOMAIN-SUFFIX,push.apple.com,🍎 Apple-APNs",
        "DOMAIN-SUFFIX,push-apple.com,🍎 Apple-APNs",
        "DOMAIN-SUFFIX,courier-push-apple.com,🍎 Apple-APNs",
        "DOMAIN-SUFFIX,courier-push-apple.com.akadns.net,🍎 Apple-APNs",

        // Apple - system / China services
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
        ruleSet(geo("microsoft"), "💻 Microsoft"),

        // Telegram (GeoSite + maintained Surge rule list + explicit original CIDRs)
        ruleSet(geo("telegram"), "✈️ Telegram"),
        ruleSet(bm("Telegram"), "✈️ Telegram"),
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
        ruleSet(geo("twitter"), "🐦 Twitter"),
        ruleSet(bm("Twitter"), "🐦 Twitter"),

        // Meta / Facebook
        ruleSet(geo("meta"), "📘 Meta"),
        ruleSet(bm("Facebook"), "📘 Meta"),

        // Steam basic services
        "DOMAIN,steamcdn-a.akamaihd.net,🎮 Steam-基础服务",
        "DOMAIN-SUFFIX,steamcontent.com,🎮 Steam-基础服务",
        "DOMAIN-SUFFIX,steamserver.net,🎮 Steam-基础服务",
        "DOMAIN-SUFFIX,oss-accelerate.aliyuncs.com,🎮 Steam-基础服务",

        // Steam
        ruleSet(geo("steam"), "🎮 Steam"),
        "DOMAIN-KEYWORD,steam,🎮 Steam",

        // Ubisoft Store
        "DOMAIN,store.ubi.com,🛍️ Ubisoft-商城",
        "DOMAIN,store.ubisoft.com,🛍️ Ubisoft-商城",
        "DOMAIN,store-sessions.ecom.ubi.com,🛍️ Ubisoft-商城",
        "DOMAIN-KEYWORD,uplay-savegames,🛍️ Ubisoft-商城",

        // Ubisoft
        "DOMAIN-KEYWORD,ubi,🎮 Ubisoft",
        "DOMAIN-KEYWORD,ubisoft,🎮 Ubisoft",

        // PlayStation base services / NAT connectivity
        "DOMAIN,ena.net.playstation.net,🕹️ PlayStation-基础服务",
        "DOMAIN-SUFFIX,stun.playstation.net,🕹️ PlayStation-基础服务",

        // PlayStation
        "DOMAIN-KEYWORD,playstation,🕹️ PlayStation",

        // SpeedTest
        ruleSet(geo("speedtest"), "⏱️ SpeedTest"),
        "DOMAIN-KEYWORD,speedtest,⏱️ SpeedTest",

        // DNS leak / IP check services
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

        // CDN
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

        // Non-CN geolocation domains (GeoSite-compatible rule bundle)
        ruleSet(geo("geolocation-!cn"), "🌐 国外"),

        // China
        ruleSet(geo("cn"), "🇨🇳 国内"),
        "GEOIP,CN,🇨🇳 国内,no-resolve",

        // Final fallback
        "FINAL,🐟 漏网之鱼"
    ];

    // ============================================================
    // 9. Compose complete Surge profile
    // ============================================================
    const output = [];

    output.push(
        "# ============================================================",
        "# Surge profile generated by Sub-Store",
        "# Template: sub_store_surge_config_init.js",
        "# Version: 1.1.0",
        `# Supported proxies: ${convertedProxies.length}`,
        `# Skipped proxies: ${skippedProxies.length}`,
        "# Client compatibility: AnyTLS needs Surge iOS 5.17.0+ / Mac 6.4.3+.",
        "# Set SURGE_FEATURES.ipVersion=true only on Surge iOS 5.21.0+ / Mac 6.8.0+.",
        "# Region groups are split by region + multiplier.",
        "# ============================================================",
        ""
    );

    if (skippedProxies.length > 0) {
        output.push("# Unsupported / invalid proxies (not imported):");
        for (const item of skippedProxies) {
            output.push(`# - ${item.name} (type=${item.type}, reason=${item.reason})`);
        }
        output.push("");
    }

    output.push(...generalLines, "");

    output.push("[Proxy]");
    if (convertedProxies.length > 0) {
        for (const item of convertedProxies) output.push(item.line);
    } else {
        output.push("# No Surge-supported proxy nodes were found.");
    }
    output.push("");

    output.push("[Proxy Group]");
    output.push(...proxyGroupLines, "");

    output.push("[Rule]");
    output.push(...rules, "");

    $content = output.join("\n");

    console.log("[Surge Init] Surge profile generated");
    console.log(`[Surge Init] Input proxies: ${sourceProxies.length}`);
    console.log(`[Surge Init] Supported proxies: ${convertedProxies.length}`);
    console.log(`[Surge Init] Skipped proxies: ${skippedProxies.length}`);
    console.log(`[Surge Init] Region + multiplier groups: ${validRegionGroups.length}`);
    console.log(`[Surge Init] Service groups: ${SERVICE_GROUPS.length}`);
    console.log(`[Surge Init] Routing rules: ${rules.length}`);
})();
