// mihomo 覆写脚本：快手内网域名直连 + 内网 DNS
// 用法：配置 → 右上角 "+" → 覆写 → 选择本地文件 → 选中本文件；
//      再打开目标配置 → 编辑 → 覆写 → 勾选本脚本 → 重新启用配置。
//
// 逻辑：
//   1. 原配置是 fake-ip + 黑名单模式时，把内网域名插入 fake-ip-filter 顶部
//   2. nameserver-policy 顶部插入内网域名 DNS，原有条目原样保留
//   3. rules 最上方插入内网直连规则
// 脚本可重复执行，不会产生重复项。

function main(config) {
    // =========================
    // 可调参数
    // =========================
    const INTERNAL_SUFFIXES = [
        "corp.kuaishou.com",
        "kwaitalk.com",
        "qingque.cn",
        "gifshow.com",
        "prt.kuaishou.com",
        "staging.kuaishou.com"
    ];

    // 公司内网 DNS，如需备用 DNS 可加 "172.22.233.199"
    const INTERNAL_DNS = ["172.22.235.199"];

    const INTERNAL_RULES = [
        "DOMAIN-SUFFIX,corp.kuaishou.com,DIRECT",
        "DOMAIN-SUFFIX,kwaitalk.com,DIRECT",
        "DOMAIN-SUFFIX,qingque.cn,DIRECT",
        "DOMAIN-SUFFIX,gifshow.com,DIRECT",
        "DOMAIN-SUFFIX,prt.kuaishou.com,DIRECT",
        "DOMAIN-SUFFIX,staging.kuaishou.com,DIRECT",
        "IP-CIDR,10.0.0.0/8,DIRECT,no-resolve",
        "IP-CIDR,172.16.0.0/12,DIRECT,no-resolve"
    ];

    config = config || {};
    config.dns = config.dns || {};
    const dns = config.dns;

    const normalizeRule = (rule) =>
        String(rule == null ? "" : rule).replace(/\s+/g, "").toUpperCase();

    // =========================
    // 1. fake-ip 黑名单模式：内网域名插入过滤列表顶部
    // =========================
    const isFakeIp = dns["enhanced-mode"] === "fake-ip";
    const isBlacklist = dns["fake-ip-filter-mode"] !== "whitelist"; // 未指定时默认 blacklist
    if (isFakeIp && isBlacklist) {
        const internalPatterns = INTERNAL_SUFFIXES.map((suffix) => "+." + suffix);
        const internalSet = new Set(internalPatterns.map((pattern) => pattern.toLowerCase()));
        const filter = Array.isArray(dns["fake-ip-filter"]) ? dns["fake-ip-filter"] : [];
        // 先剔除已有的同名项，再统一放到最上方
        const rest = filter.filter(
            (item) => !internalSet.has(String(item).trim().toLowerCase())
        );
        dns["fake-ip-filter"] = internalPatterns.concat(rest);
    }

    // =========================
    // 2. nameserver-policy：内网域名走公司 DNS（插入顶部）
    // =========================
    const rawPolicy = dns["nameserver-policy"];
    const policy =
        rawPolicy && typeof rawPolicy === "object" && !Array.isArray(rawPolicy)
            ? rawPolicy
            : {};

    const internalPolicy = {};
    INTERNAL_SUFFIXES.forEach((suffix) => {
        const pattern = "+." + suffix;
        const current = policy[pattern];
        let list;
        if (Array.isArray(current)) {
            list = current.slice();
        } else if (typeof current === "string" && current.trim() !== "") {
            list = [current.trim()];
        } else {
            list = [];
        }
        INTERNAL_DNS.forEach((ip) => {
            if (!list.some((item) => String(item).trim() === ip)) {
                list.push(ip);
            }
        });
        internalPolicy[pattern] = list;
    });

    // 内网键在前，其余原有键保持原有顺序
    Object.keys(policy).forEach((key) => {
        if (!Object.prototype.hasOwnProperty.call(internalPolicy, key)) {
            internalPolicy[key] = policy[key];
        }
    });
    dns["nameserver-policy"] = internalPolicy;

    // =========================
    // 3. rules 最上方插入内网直连规则
    // =========================
    let rules = Array.isArray(config.rules) ? config.rules : [];
    const internalSet = new Set(INTERNAL_RULES.map(normalizeRule));
    // 先剔除已存在的同类规则，保证顺序固定且不重复
    const rest = rules.filter((rule) => !internalSet.has(normalizeRule(rule)));
    config.rules = INTERNAL_RULES.concat(rest);

    return config;
}
