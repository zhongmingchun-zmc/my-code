/**
 * Surge Common Override
 *
 * Runtime: Sub-Store
 *
 * 功能：
 * 1. 节点去重、冲突规避与重命名（对齐 Mihomo 模板）
 * 2. 自动识别 6 个地区节点并创建地区策略组
 * 3. 创建 🚀 Proxy 主策略组、➡️直连、🎛️ 手动选择、⚡ 自动选择、🔁 故障转移
 * 4. 创建全部 23 个服务分流策略组
 * 5. 生成完整 Surge [General] / [Proxy] / [Proxy Group] / [Rule] / [Host] / [MITM] 配置
 *
 * Sub-Store 文件脚本：
 * 前置操作：从订阅添加节点
 * 当前操作：引用本 Surge 初始化脚本
 */

const TEST_URL = "https://www.gstatic.com/generate_204";
const INTERVAL = 180;

const PROXY_GROUP_NAME = "🚀 Proxy";
const DIRECT_GROUP_NAME = "➡️直连";
const MANUAL_GROUP_NAME = "🎛️ 手动选择";
const AUTO_GROUP_NAME = "⚡ 自动选择";
const FALLBACK_GROUP_NAME = "🔁 故障转移";

const REGION_CONFIGS = [
    { name: "🇭🇰 香港", keywords: ["香港", "HK", "Hong Kong"] },
    { name: "🇯🇵 日本", keywords: ["日本", "JP", "Japan"] },
    { name: "🇸🇬 新加坡", keywords: ["新加坡", "SG", "Singapore"] },
    { name: "🇹🇼 台湾", keywords: ["台湾", "TW", "Taiwan"] },
    { name: "🇺🇸 美国", keywords: ["美国", "US", "United States"] },
    { name: "🇬🇧 英国", keywords: ["英国", "UK", "United Kingdom", "London"] }
];

const SERVICE_GROUP_CONFIGS = [
    { name: "🤖 AI" },
    { name: "▶️ YouTube" },
    { name: "🎵 TikTok", defaultSelected: PROXY_GROUP_NAME },
    { name: "🎬 Netflix", defaultSelected: PROXY_GROUP_NAME },
    { name: "🔎 Google" },
    { name: "🐙 GitHub" },
    { name: "🍎 Apple-基础服务", defaultSelected: DIRECT_GROUP_NAME },
    { name: "🍎 Apple" },
    { name: "💻 Microsoft" },
    { name: "✈️ Telegram" },
    { name: "🐦 Twitter" },
    { name: "📘 Meta" },
    { name: "🎮 Steam-基础服务", defaultSelected: DIRECT_GROUP_NAME },
    { name: "🎮 Steam" },
    { name: "🛍️ Ubisoft-商城" },
    { name: "🎮 Ubisoft", defaultSelected: DIRECT_GROUP_NAME },
    { name: "🕹️ PlayStation-基础服务", defaultSelected: PROXY_GROUP_NAME },
    { name: "🕹️ PlayStation", defaultSelected: PROXY_GROUP_NAME },
    { name: "⏱️ SpeedTest", defaultSelected: DIRECT_GROUP_NAME },
    { name: "☁️ CDN", defaultSelected: PROXY_GROUP_NAME },
    { name: "🌐 国外", defaultSelected: PROXY_GROUP_NAME },
    { name: "🇨🇳 国内", defaultSelected: DIRECT_GROUP_NAME },
    { name: "🐟 漏网之鱼", defaultSelected: PROXY_GROUP_NAME }
];

const RESERVED_GROUP_NAMES = new Set([
    PROXY_GROUP_NAME,
    DIRECT_GROUP_NAME,
    MANUAL_GROUP_NAME,
    AUTO_GROUP_NAME,
    FALLBACK_GROUP_NAME,
    "DIRECT",
    "REJECT",
    "REJECT-TINYGIF",
    "REJECT-DROP",
    "PASS",
    ...SERVICE_GROUP_CONFIGS.map(item => item.name),
    ...REGION_CONFIGS.map(region => region.name)
]);

function uniqueName(baseName, usedSet) {
    let candidate = baseName;
    let index = 2;
    while (usedSet.has(candidate)) {
        candidate = `${baseName} (${index})`;
        index++;
    }
    usedSet.add(candidate);
    return candidate;
}

function normalizeNodeName(rawName, usedSet) {
    const trimmed = String(rawName || "").trim();
    if (!trimmed) return "";
    const withSuffix = RESERVED_GROUP_NAMES.has(trimmed) ? `${trimmed} (节点)` : trimmed;
    return uniqueName(withSuffix, usedSet);
}

function parseProxyLinesFromText(text) {
    if (typeof text !== "string" || !text.trim()) return [];
    const lines = text.split(/\r?\n/);
    const result = [];
    let inProxySection = false;

    for (const line of lines) {
        const s = line.trim();
        if (!s || s.startsWith("#") || s.startsWith("//") || s.startsWith(";")) continue;
        if (s.startsWith("[") && s.endsWith("]")) {
            inProxySection = s.toLowerCase() === "[proxy]";
            continue;
        }
        if (inProxySection && s.includes("=")) {
            const eqIdx = s.indexOf("=");
            const name = s.slice(0, eqIdx).trim();
            const rest = s.slice(eqIdx + 1).trim();
            if (name && rest) {
                result.push({ name, rest });
            }
        }
    }
    return result;
}

function extractProxies() {
    const usedNames = new Set();
    const entries = [];

    // 1. 优先使用 Sub-Store 注入的 $proxies，通过 ProxyUtils.produce 转为 Surge 节点行
    if (typeof $proxies !== "undefined" && Array.isArray($proxies) && $proxies.length > 0) {
        let producedText = "";
        try {
            if (typeof ProxyUtils !== "undefined" && typeof ProxyUtils.produce === "function") {
                producedText = ProxyUtils.produce($proxies, "Surge") || "";
            }
        } catch (e) {
            console.log(`[Surge Override] ProxyUtils.produce 转换异常：${e.message}`);
        }

        const parsed = parseProxyLinesFromText(producedText);
        if (parsed.length > 0) {
            for (const item of parsed) {
                const finalName = normalizeNodeName(item.name, usedNames);
                if (finalName) {
                    entries.push(`${finalName} = ${item.rest}`);
                }
            }
            return entries;
        }

        // 回退：直接从 $proxies 读取 name
        for (const p of $proxies) {
            if (!p || typeof p !== "object" || !p.name) continue;
            const finalName = normalizeNodeName(p.name, usedNames);
            if (!finalName) continue;
            if (p.type === "ss" && p.server && p.port && p.cipher && p.password) {
                entries.push(`${finalName} = ss, ${p.server}, ${p.port}, encrypt-method=${p.cipher}, password=${p.password}, udp-relay=true`);
            }
        }
        if (entries.length > 0) return entries;
    }

    // 2. 若前置内容已是包含 [Proxy] 的 Surge 文本，则提取其中的节点
    const rawContent = typeof $content !== "undefined" && $content ? $content : (typeof $files !== "undefined" && $files?.[0] ? $files[0] : "");
    const textParsed = parseProxyLinesFromText(typeof rawContent === "string" ? rawContent : "");
    for (const item of textParsed) {
        const finalName = normalizeNodeName(item.name, usedNames);
        if (finalName) {
            entries.push(`${finalName} = ${item.rest}`);
        }
    }
    return entries;
}

function buildSelectOrder(preferred, baseList) {
    const ordered = [];
    if (preferred && baseList.includes(preferred)) {
        ordered.push(preferred);
    }
    for (const item of baseList) {
        if (!ordered.includes(item)) {
            ordered.push(item);
        }
    }
    return ordered;
}

function buildSurgeConfig(proxyLines) {
    const nodeNames = proxyLines.map(line => {
        const idx = line.indexOf("=");
        return idx > -1 ? line.slice(0, idx).trim() : "";
    }).filter(Boolean);

    const hasNodes = nodeNames.length > 0;
    const nodeTargets = hasNodes ? nodeNames : ["DIRECT"];

    // 1. 地区组
    const regionGroups = [];
    const regionNames = [];
    for (const region of REGION_CONFIGS) {
        const matched = nodeNames.filter(n =>
            region.keywords.some(kw => n.toLowerCase().includes(kw.toLowerCase()))
        );
        if (matched.length === 0) continue;
        regionGroups.push(`${region.name} = url-test, ${matched.join(", ")}, url=${TEST_URL}, interval=${INTERVAL}, tolerance=100`);
        regionNames.push(region.name);
    }

    // 2. 基础策略组
    const directGroupLine = `${DIRECT_GROUP_NAME} = select, DIRECT`;
    const manualGroupLine = `${MANUAL_GROUP_NAME} = select, ${nodeTargets.join(", ")}`;
    const autoGroupLine = hasNodes
        ? `${AUTO_GROUP_NAME} = url-test, ${nodeNames.join(", ")}, url=${TEST_URL}, interval=${INTERVAL}, tolerance=100`
        : `${AUTO_GROUP_NAME} = select, DIRECT`;
    const fallbackGroupLine = hasNodes
        ? `${FALLBACK_GROUP_NAME} = fallback, ${nodeNames.join(", ")}, url=${TEST_URL}, interval=${INTERVAL}`
        : `${FALLBACK_GROUP_NAME} = select, DIRECT`;

    // 3. 主代理组与公共选项
    const proxyChoices = [
        AUTO_GROUP_NAME,
        DIRECT_GROUP_NAME,
        MANUAL_GROUP_NAME,
        FALLBACK_GROUP_NAME,
        "REJECT",
        ...regionNames
    ];
    const proxyGroupLine = `${PROXY_GROUP_NAME} = select, ${proxyChoices.join(", ")}`;

    const commonChoices = [
        PROXY_GROUP_NAME,
        DIRECT_GROUP_NAME,
        MANUAL_GROUP_NAME,
        AUTO_GROUP_NAME,
        FALLBACK_GROUP_NAME,
        "REJECT",
        ...regionNames
    ];

    // 4. 23 个服务分流组
    const serviceGroupLines = SERVICE_GROUP_CONFIGS.map(item => {
        const defaultPolicy = item.defaultSelected || PROXY_GROUP_NAME;
        const choices = buildSelectOrder(defaultPolicy, commonChoices);
        return `${item.name} = select, ${choices.join(", ")}`;
    });

    const proxyGroupSection = [
        proxyGroupLine,
        directGroupLine,
        manualGroupLine,
        autoGroupLine,
        fallbackGroupLine,
        ...serviceGroupLines,
        ...regionGroups
    ].join("\n");

    const proxySection = hasNodes ? proxyLines.join("\n") : "";

    const generalSection = [
        "loglevel = notify",
        "bypass-system = true",
        "skip-proxy = 127.0.0.1, 192.168.0.0/16, 10.0.0.0/8, 172.16.0.0/12, 100.64.0.0/10, localhost, *.local, captive.apple.com",
        "bypass-tun = 10.0.0.0/8, 100.64.0.0/10, 127.0.0.0/8, 169.254.0.0/16, 172.16.0.0/12, 192.168.0.0/16, 224.0.0.0/4, 240.0.0.0/4",
        "dns-server = 223.5.5.5, 119.29.29.29, https://dns.google/dns-query, https://cloudflare-dns.com/dns-query",
        "encrypted-dns-follow-direct = false",
        "hijack-dns = 8.8.8.8:53, 8.8.4.4:53",
        "ipv6 = true",
        "udp-policy-not-supported-behaviour = DIRECT",
        "include-local-net = false",
        "include-all-networks = false"
    ].join("\n");

    const rulesSection = [
        "# 私有网络域名与局域网",
        "DOMAIN-SUFFIX,local,DIRECT",
        "DOMAIN-SUFFIX,lan,DIRECT",
        "IP-CIDR,192.168.0.0/16,DIRECT,no-resolve",
        "IP-CIDR,10.0.0.0/8,DIRECT,no-resolve",
        "IP-CIDR,172.16.0.0/12,DIRECT,no-resolve",
        "IP-CIDR,127.0.0.0/8,DIRECT,no-resolve",
        "IP-CIDR6,fc00::/7,DIRECT,no-resolve",
        "IP-CIDR6,fe80::/10,DIRECT,no-resolve",

        "# AI",
        "DOMAIN-SUFFIX,openai.com,🤖 AI",
        "DOMAIN-SUFFIX,oaistatic.com,🤖 AI",
        "DOMAIN-SUFFIX,oaiusercontent.com,🤖 AI",
        "DOMAIN-SUFFIX,chatgpt.com,🤖 AI",
        "DOMAIN-SUFFIX,claude.ai,🤖 AI",
        "DOMAIN-SUFFIX,anthropic.com,🤖 AI",
        "DOMAIN-SUFFIX,gemini.google.com,🤖 AI",
        "DOMAIN-SUFFIX,aistudio.google.com,🤖 AI",
        "DOMAIN-SUFFIX,perplexity.ai,🤖 AI",
        "DOMAIN-KEYWORD,openai,🤖 AI",

        "# YouTube",
        "DOMAIN-SUFFIX,youtube.com,▶️ YouTube",
        "DOMAIN-SUFFIX,youtu.be,▶️ YouTube",
        "DOMAIN-SUFFIX,googlevideo.com,▶️ YouTube",
        "DOMAIN-SUFFIX,ytimg.com,▶️ YouTube",
        "DOMAIN-SUFFIX,ggpht.com,▶️ YouTube",

        "# TikTok",
        "DOMAIN-SUFFIX,tiktok.com,🎵 TikTok",
        "DOMAIN-SUFFIX,tiktokv.com,🎵 TikTok",
        "DOMAIN-SUFFIX,byteoversea.com,🎵 TikTok",
        "DOMAIN-SUFFIX,ibytedtos.com,🎵 TikTok",
        "DOMAIN-KEYWORD,tiktok,🎵 TikTok",

        "# Netflix",
        "DOMAIN-SUFFIX,netflix.com,🎬 Netflix",
        "DOMAIN-SUFFIX,nflxvideo.net,🎬 Netflix",
        "DOMAIN-SUFFIX,nflxext.com,🎬 Netflix",
        "DOMAIN-SUFFIX,nflxso.net,🎬 Netflix",
        "DOMAIN-KEYWORD,netflix,🎬 Netflix",

        "# Google",
        "DOMAIN-SUFFIX,google.com,🔎 Google",
        "DOMAIN-SUFFIX,googleusercontent.com,🔎 Google",
        "DOMAIN-SUFFIX,gstatic.com,🔎 Google",
        "DOMAIN-SUFFIX,googleapis.com,🔎 Google",
        "DOMAIN-SUFFIX,gvt1.com,🔎 Google",
        "DOMAIN-SUFFIX,gvt2.com,🔎 Google",

        "# GitHub",
        "DOMAIN-SUFFIX,github.com,🐙 GitHub",
        "DOMAIN-SUFFIX,githubusercontent.com,🐙 GitHub",
        "DOMAIN-SUFFIX,githubassets.com,🐙 GitHub",
        "DOMAIN-SUFFIX,ghcr.io,🐙 GitHub",

        "# Apple 基础服务",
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

        "# Apple",
        "DOMAIN-KEYWORD,apple,🍎 Apple",

        "# Microsoft",
        "DOMAIN-SUFFIX,microsoft.com,💻 Microsoft",
        "DOMAIN-SUFFIX,windows.com,💻 Microsoft",
        "DOMAIN-SUFFIX,windowsupdate.com,💻 Microsoft",
        "DOMAIN-SUFFIX,live.com,💻 Microsoft",
        "DOMAIN-SUFFIX,office.com,💻 Microsoft",
        "DOMAIN-SUFFIX,office365.com,💻 Microsoft",
        "DOMAIN-SUFFIX,xboxlive.com,💻 Microsoft",

        "# Telegram",
        "DOMAIN-SUFFIX,telegram.org,✈️ Telegram",
        "DOMAIN-SUFFIX,t.me,✈️ Telegram",
        "DOMAIN-SUFFIX,tdesktop.com,✈️ Telegram",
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

        "# Twitter / X",
        "DOMAIN-SUFFIX,twitter.com,🐦 Twitter",
        "DOMAIN-SUFFIX,x.com,🐦 Twitter",
        "DOMAIN-SUFFIX,twimg.com,🐦 Twitter",
        "DOMAIN-SUFFIX,t.co,🐦 Twitter",

        "# Meta",
        "DOMAIN-SUFFIX,facebook.com,📘 Meta",
        "DOMAIN-SUFFIX,fbcdn.net,📘 Meta",
        "DOMAIN-SUFFIX,instagram.com,📘 Meta",
        "DOMAIN-SUFFIX,cdninstagram.com,📘 Meta",
        "DOMAIN-SUFFIX,whatsapp.com,📘 Meta",
        "DOMAIN-SUFFIX,threads.net,📘 Meta",

        "# Steam 基础服务",
        "DOMAIN,steamcdn-a.akamaihd.net,🎮 Steam-基础服务",
        "DOMAIN-SUFFIX,steamcontent.com,🎮 Steam-基础服务",
        "DOMAIN-SUFFIX,steamserver.net,🎮 Steam-基础服务",
        "DOMAIN-SUFFIX,oss-accelerate.aliyuncs.com,🎮 Steam-基础服务",

        "# Steam",
        "DOMAIN-KEYWORD,steam,🎮 Steam",

        "# Ubisoft 商城",
        "DOMAIN,store.ubi.com,🛍️ Ubisoft-商城",
        "DOMAIN,store.ubisoft.com,🛍️ Ubisoft-商城",
        "DOMAIN,store-sessions.ecom.ubi.com,🛍️ Ubisoft-商城",
        "DOMAIN-KEYWORD,uplay-savegames,🛍️ Ubisoft-商城",

        "# Ubisoft",
        "DOMAIN-KEYWORD,ubi,🎮 Ubisoft",
        "DOMAIN-KEYWORD,ubisoft,🎮 Ubisoft",

        "# PlayStation 基础服务",
        "DOMAIN,ena.net.playstation.net,🕹️ PlayStation-基础服务",
        "DOMAIN-SUFFIX,stun.playstation.net,🕹️ PlayStation-基础服务",

        "# PlayStation",
        "DOMAIN-KEYWORD,playstation,🕹️ PlayStation",

        "# SpeedTest",
        "DOMAIN-SUFFIX,speedtest.net,⏱️ SpeedTest",
        "DOMAIN-SUFFIX,ooklaserver.net,⏱️ SpeedTest",
        "DOMAIN-KEYWORD,speedtest,⏱️ SpeedTest",

        "# DNS 泄露与 IP 检测网站",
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

        "# 国外 CDN",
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

        "# 国内常见域名与 GEOIP",
        "DOMAIN-SUFFIX,cn,🇨🇳 国内",
        "GEOIP,CN,🇨🇳 国内,no-resolve",

        "# 最终兜底",
        `FINAL,${PROXY_GROUP_NAME},dns-failed`
    ].join("\n");

    const hostSection = [
        "# 国内 DNS 解析指定，避免被代理或污染",
        "dns.alidns.com = server:223.5.5.5",
        "doh.pub = server:119.29.29.29",
        "223.5.5.5 = 223.5.5.5",
        "119.29.29.29 = 119.29.29.29"
    ].join("\n");

    const mitmSection = [
        "skip-server-cert-verify = false"
    ].join("\n");

    return [
        "[General]",
        generalSection,
        "",
        "[Proxy]",
        proxySection,
        "",
        "[Proxy Group]",
        proxyGroupSection,
        "",
        "[Rule]",
        rulesSection,
        "",
        "[Host]",
        hostSection,
        "",
        "[MITM]",
        mitmSection,
        ""
    ].join("\n");
}

const proxyLines = extractProxies();
$content = buildSurgeConfig(proxyLines);

console.log("[Surge Override] 配置生成成功");
console.log(`[Surge Override] 节点数量：${proxyLines.length}`);
console.log(`[Surge Override] 策略组数量：${1 + 4 + SERVICE_GROUP_CONFIGS.length}（含地区组见输出）`);
