/**
 * Mihomo Slim Init
 *
 * Version: 1.0.0
 * Runtime: Sub-Store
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
    const sourceProxies = Array.isArray(input)
        ? input
        : (input && typeof input === "object" && Array.isArray(input.proxies)
            ? input.proxies
            : []);

    if (sourceProxies.length === 0) {
        throw new Error(
            "[Mihomo Slim Init] 输入未包含 proxies 节点，请确认前置步骤输出的是 Mihomo 配置。"
        );
    }

    const proxyGroupName = "🚀 Proxy";
    const aiGroupName = "🤖 AI";
    const cnGroupName = "🇨🇳 国内";
    const foreignGroupName = "🌐 国外";
    const reservedNames = new Set([
        proxyGroupName,
        aiGroupName,
        cnGroupName,
        foreignGroupName,
        "DIRECT",
        "REJECT",
        "REJECT-DROP",
        "PASS",
        "COMPATIBLE"
    ]);

    const usedNodeNames = new Set();
    const proxies = [];
    const nodeNames = [];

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

    for (const sourceProxy of sourceProxies) {
        if (!sourceProxy || typeof sourceProxy !== "object") {
            continue;
        }

        const proxy = JSON.parse(JSON.stringify(sourceProxy));
        const name = typeof proxy.name === "string" ? proxy.name : "";

        if (!name.trim()) {
            continue;
        }

        const nameWithSuffix = reservedNames.has(name)
            ? `${name} (节点)`
            : name;
        const finalName = uniqueNodeName(nameWithSuffix);

        proxy.name = finalName;
        proxies.push(proxy);
        nodeNames.push(finalName);
    }

    if (proxies.length === 0) {
        throw new Error("[Mihomo Slim Init] 输入中没有可用节点");
    }

    const proxyGroup = {
        name: proxyGroupName,
        type: "select",
        proxies: [...nodeNames, "DIRECT", "REJECT"],
        "default-selected": nodeNames[0]
    };

    const aiGroup = {
        name: aiGroupName,
        type: "select",
        proxies: [proxyGroupName, "DIRECT", "REJECT"],
        "default-selected": proxyGroupName
    };

    const cnGroup = {
        name: cnGroupName,
        type: "select",
        proxies: ["DIRECT", proxyGroupName, "REJECT"],
        "default-selected": "DIRECT"
    };

    const foreignGroup = {
        name: foreignGroupName,
        type: "select",
        proxies: [proxyGroupName, "DIRECT", "REJECT"],
        "default-selected": proxyGroupName
    };

    const config = {
        "mixed-port": 7890,
        "allow-lan": false,
        "bind-address": "*",
        mode: "rule",
        "log-level": "info",
        "external-controller": "127.0.0.1:9090",
        "unified-delay": true,
        "tcp-concurrent": true,
        ipv6: true,
        profile: {
            "store-selected": true,
            "store-fake-ip": true
        },
        dns: {
            "respect-rules": true,
            "default-nameserver": [
                "223.5.5.5",
                "119.29.29.29"
            ],
            "proxy-server-nameserver": [
                "223.5.5.5",
                "119.29.29.29"
            ],
            nameserver: [
                "https://dns.google/dns-query",
                "https://cloudflare-dns.com/dns-query"
            ],
            "nameserver-policy": {
                "geosite:cn": [
                    "https://dns.alidns.com/dns-query",
                    "https://doh.pub/dns-query"
                ]
            },
            "enhanced-mode": "fake-ip",
            "fake-ip-filter-mode": "blacklist",
            "fake-ip-filter": [
                "geosite:cn"
            ]
        },
        proxies,
        "proxy-groups": [
            proxyGroup,
            aiGroup,
            cnGroup,
            foreignGroup
        ],
        rules: [
            "GEOSITE,private,DIRECT",
            "GEOSITE,category-ai-!cn,🤖 AI",
            "DOMAIN-SUFFIX,apple.com.cn,🇨🇳 国内",
            "DOMAIN-SUFFIX,cdn-apple.com,🇨🇳 国内",
            "DOMAIN-SUFFIX,icloud.com.cn,🇨🇳 国内",
            "DOMAIN-SUFFIX,icloud-content.com.cn,🇨🇳 国内",
            "DOMAIN-SUFFIX,icloud.net.cn,🇨🇳 国内",
            "DOMAIN-SUFFIX,time.apple.com,🇨🇳 国内",
            "DOMAIN-SUFFIX,time-macos.apple.com,🇨🇳 国内",
            "DOMAIN-KEYWORD,iosapps,🇨🇳 国内",
            "GEOSITE,cn,🇨🇳 国内",
            "GEOIP,CN,🇨🇳 国内,no-resolve",
            "GEOSITE,geolocation-!cn,🌐 国外",
            "MATCH,🌐 国外"
        ]
    };

    return config;
}

const source = $content ?? $files?.[0];

if (!source) {
    throw new Error(
        "[Mihomo Slim Init] 未获取到输入内容，请检查前置「从订阅添加节点」操作"
    );
}

let input;

try {
    input = typeof source === "string"
        ? ProxyUtils.yaml.safeLoad(source)
        : source;
} catch (error) {
    throw new Error(
        `[Mihomo Slim Init] YAML 解析失败：${error.message}`
    );
}

const result = main(input);

$content = ProxyUtils.yaml.safeDump(result);

console.log("[Mihomo Slim Init] 配置生成成功");
console.log(`[Mihomo Slim Init] 节点数量：${result.proxies.length}`);
console.log(`[Mihomo Slim Init] 策略组数量：${result["proxy-groups"].length}`);
console.log(`[Mihomo Slim Init] 规则数量：${result.rules.length}`);
