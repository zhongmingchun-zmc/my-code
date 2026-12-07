// mihomo 覆写脚本：快手内网域名直连 + 内网 DNS
// 用法：配置 → 右上角 "+" → 覆写 → 选择本地文件 → 选中本文件；
//      再打开目标配置 → 编辑 → 覆写 → 勾选本脚本 → 重新启用配置。
//
// 逻辑：
//   1. 原配置是 fake-ip + 黑名单模式时，把内网域名追加到 fake-ip-filter
//   2. nameserver-policy 存在则追加内网 DNS，不存在则新建
//   3. rules 最上方插入内网直连规则
// 脚本可重复执行，不会产生重复项。

function main(config) {
    // =========================
    // 可调参数
    // =========================
    const INTERNAL_SUFFIXES = [
        "corp.kuaishou.com",
        "kwaitalk.com",
        "qingque.cn"
    ];

    // 公司内网 DNS，如需备用 DNS 可加 "172.22.233.199"
    const INTERNAL_DNS = ["172.22.235.199"];

    const INTERNAL_RULES = [
        "DOMAIN-SUFFIX,corp.kuaishou.com,DIRECT",
        "DOMAIN-SUFFIX,kwaitalk.com,DIRECT",
        "DOMAIN-SUFFIX,qingque.cn,DIRECT",
        "IP-CIDR,10.0.0.0/8,DIRECT,no-resolve",
        "IP-CIDR,172.16.0.0/12,DIRECT,no-resolve"
    ];

    config = config || {};
    config.dns = config.dns || {};
    const dns = config.dns;

    const normalizeRule = (rule) =>
        String(rule == null ? "" : rule).replace(/\s+/g, "").toUpperCase();

    // =========================
    // 1. fake-ip 黑名单模式：排除内网域名
    // =========================
    const isFakeIp = dns["enhanced-mode"] === "fake-ip";
    const isBlacklist = dns["fake-ip-filter-mode"] !== "whitelist"; // 未指定时默认 blacklist
    if (isFakeIp && isBlacklist) {
        let filter = dns["fake-ip-filter"];
        if (!Array.isArray(filter)) {
            filter = dns["fake-ip-filter"] = [];
        }
        const existing = new Set(filter.map((item) => String(item).trim().toLowerCase()));
        INTERNAL_SUFFIXES.forEach((suffix) => {
            const pattern = "+." + suffix;
            if (!existing.has(pattern.toLowerCase())) {
                filter.push(pattern);
                existing.add(pattern.toLowerCase());
            }
        });
    }

    // =========================
    // 2. nameserver-policy：内网域名走公司 DNS
    // =========================
    let policy = dns["nameserver-policy"];
    if (!policy || typeof policy !== "object" || Array.isArray(policy)) {
        policy = dns["nameserver-policy"] = {};
    }
    INTERNAL_SUFFIXES.forEach((suffix) => {
        const pattern = "+." + suffix;
        let current = policy[pattern];
        let list;
        if (Array.isArray(current)) {
            list = current;
        } else if (typeof current === "string" && current.trim() !== "") {
            list = policy[pattern] = [current.trim()];
        } else {
            list = policy[pattern] = [];
        }
        INTERNAL_DNS.forEach((ip) => {
            if (!list.some((item) => String(item).trim() === ip)) {
                list.push(ip);
            }
        });
    });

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
