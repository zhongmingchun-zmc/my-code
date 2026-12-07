// 只重构服务策略组与分流规则
// 服务策略组仅保留 AI / 国外 / 国内 / 漏网之鱼，旧的 select 服务组会被移除
// 地区组（url-test / fallback）、主组 / 直连 / 手动选择、节点、DNS 均保持原样
function main(config) {
    if (!config || typeof config !== "object" || Array.isArray(config)) {
        return config;
    }

    // =========================
    // 1. 代理组名称
    // =========================

    const proxyGroupName = "🚀 Proxy";
    const directGroupName = "➡️直连";
    const manualGroupName = "🎛️ 手动选择";

    // =========================
    // 2. 服务策略组配置
    // =========================

    const serviceGroupConfigs = [
        {name: "🤖 AI", defaultSelected: proxyGroupName},
        {name: "🌐 国外", defaultSelected: proxyGroupName},
        {name: "🇨🇳 国内", defaultSelected: directGroupName},
        {name: "🐟 漏网之鱼", defaultSelected: proxyGroupName}
    ];

    // =========================
    // 3. 计算需要保留的分组
    // =========================

    const coreGroupNames = [proxyGroupName, directGroupName, manualGroupName];
    const serviceGroupNames = new Set(serviceGroupConfigs.map(item => item.name));
    const existingGroups = Array.isArray(config["proxy-groups"]) ? config["proxy-groups"] : [];
    const preservedGroups = [];
    const seenGroupNames = new Set();

    for (const group of existingGroups) {
        if (!group || typeof group.name !== "string" || !group.name.trim()) {
            continue;
        }

        // 旧服务组：select 类型且不是主组 / 直连 / 手动选择，统一丢弃
        const isLegacyServiceGroup = group.type === "select" && !coreGroupNames.includes(group.name);

        if (isLegacyServiceGroup || serviceGroupNames.has(group.name) || seenGroupNames.has(group.name)) {
            continue;
        }

        seenGroupNames.add(group.name);
        preservedGroups.push(group);
    }

    // =========================
    // 4. 服务组成员
    // =========================

    const regionGroupNames = preservedGroups
        .filter(group => group.type !== "select")
        .map(group => group.name);

    const commonProxies = [
        proxyGroupName,
        directGroupName,
        manualGroupName,
        "REJECT",
        ...regionGroupNames
    ];

    const serviceGroups = serviceGroupConfigs.map(item => {
        const defaultSelected = item.defaultSelected;

        return {
            name: item.name,
            type: "select",
            proxies: [
                defaultSelected,
                ...commonProxies.filter(name => name !== defaultSelected)
            ],
            "default-selected": defaultSelected
        };
    });

    // =========================
    // 5. 重建代理组
    // =========================

    config["proxy-groups"] = [...preservedGroups, ...serviceGroups];

    // =========================
    // 6. 重建分流规则
    // =========================

    config.rules = [
        // AI
        "GEOSITE,category-ai-!cn,🤖 AI",

        // 国外
        "GEOSITE,geolocation-!cn,🌐 国外",

        // 国内
        "GEOSITE,cn,🇨🇳 国内",
        "GEOIP,CN,🇨🇳 国内,no-resolve",

        // 最终兜底
        "MATCH,🐟 漏网之鱼"
    ];

    return config;
}
