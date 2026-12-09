/**
 * Mihomo DNS override for FlClash / Clash Verge and compatible clients.
 *
 * The client calls main(config) with the parsed Mihomo YAML object and writes
 * the returned object back as the effective configuration.
 *
 * Edit the three append lists below to customise the generated configuration.
 */

// 指定域名使用指定DNS
const NAMESERVER_POLICY_APPENDS = [
    {
        domain: [
            '+.corp.kuaishou.com',
            '+.prt.kuaishou.com',
            '+.staging.kuaishou.com',
            '+.kwaitalk.com',
            '+.gifshow.com',
            '+.internal',
        ],
        dns: ['172.22.235.199'],
        insertPosition: 'prepend',
    }
];

// 指定域名不使用fake-ip
const FAKE_IP_FILTER_APPENDS = [
    {domain: '', insertPosition: 'prepend'},
    {domain: '', insertPosition: 'append'},
];

// 追加rules
const RULES_APPENDS = [
    {
        rules: [
            'DOMAIN-SUFFIX,corp.kuaishou.com,DIRECT',
            'DOMAIN-SUFFIX,prt.kuaishou.com,DIRECT',
            'DOMAIN-SUFFIX,staging.kuaishou.com,DIRECT',
            'DOMAIN-SUFFIX,kwaitalk.com,DIRECT',
            'DOMAIN-SUFFIX,gifshow.com,DIRECT',
            'DOMAIN-SUFFIX,corp.kuaishou.com,DIRECT',
            'DOMAIN-SUFFIX,internal,DIRECT',
            "IP-CIDR,10.0.0.0/8,DIRECT,no-resolve",
            "IP-CIDR,172.16.0.0/12,DIRECT,no-resolve"
        ],
        insertPosition: 'prepend',
    },
];

function isRecord(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function normalizePosition(value) {
    const position = String(value || '').trim().toLowerCase();
    return position === 'prepend' ? 'prepend' : 'append';
}

function normalizeDomains(value) {
    const values = Array.isArray(value) ? value : [value];
    const domains = [];
    const seen = new Set();

    for (const entry of values) {
        if (typeof entry !== 'string') continue;

        const domain = entry.trim();
        if (!domain || seen.has(domain)) continue;

        seen.add(domain);
        domains.push(domain);
    }

    return domains;
}

function normalizeDns(value) {
    const values = Array.isArray(value) ? value : [value];
    return values.filter(
        (entry) => entry !== null && entry !== undefined && String(entry).trim(),
    );
}

function normalizeRules(value) {
    const values = Array.isArray(value) ? value : [value];
    const rules = [];
    const seen = new Set();

    for (const entry of values) {
        if (typeof entry !== 'string') continue;

        const rule = entry.trim();
        if (!rule || seen.has(rule)) continue;

        seen.add(rule);
        rules.push(rule);
    }

    return rules;
}

function normalizePolicyUpdates(rules) {
    const order = [];
    const updates = new Map();

    for (const rule of Array.isArray(rules) ? rules : []) {
        if (!isRecord(rule)) continue;

        const domains = normalizeDomains(rule.domain);
        const dns = normalizeDns(rule.dns);
        if (!domains.length || !dns.length) continue;

        const position = normalizePosition(rule.insertPosition);
        for (const domain of domains) {
            if (!updates.has(domain)) order.push(domain);
            updates.set(domain, {dns, position});
        }
    }

    return order.map((domain) => ({domain, ...updates.get(domain)}));
}

function normalizeFilterUpdates(rules) {
    const order = [];
    const updates = new Map();

    for (const rule of Array.isArray(rules) ? rules : []) {
        if (!isRecord(rule)) continue;

        const domains = normalizeDomains(rule.domain);
        if (!domains.length) continue;

        const position = normalizePosition(rule.insertPosition);
        for (const domain of domains) {
            if (!updates.has(domain)) order.push(domain);
            updates.set(domain, {domain, position});
        }
    }

    return order.map((domain) => updates.get(domain));
}

function normalizeRuleUpdates(entries) {
    const order = [];
    const updates = new Map();

    for (const entry of Array.isArray(entries) ? entries : []) {
        if (!isRecord(entry)) continue;

        const rules = normalizeRules(entry.rules);
        if (!rules.length) continue;

        const position = normalizePosition(entry.insertPosition);
        for (const rule of rules) {
            if (!updates.has(rule)) order.push(rule);
            updates.set(rule, {rule, position});
        }
    }

    return order.map((rule) => updates.get(rule));
}

function applyNameserverPolicy(dns, rules) {
    const updates = normalizePolicyUpdates(rules);
    if (!updates.length) return dns;

    const updateByDomain = new Map(
        updates.map((update) => [update.domain, update]),
    );
    const original = isRecord(dns['nameserver-policy'])
        ? dns['nameserver-policy']
        : {};
    const result = {};

    for (const update of updates) {
        if (update.position === 'prepend') result[update.domain] = update.dns;
    }

    for (const domain of Object.keys(original)) {
        if (!updateByDomain.has(domain)) result[domain] = original[domain];
    }

    for (const update of updates) {
        if (update.position === 'append') result[update.domain] = update.dns;
    }

    return {...dns, 'nameserver-policy': result};
}

function shouldOverrideFakeIpFilter(dns) {
    const enhancedMode = String(dns['enhanced-mode'] || '')
        .trim()
        .toLowerCase();
    if (enhancedMode !== 'fake-ip') return false;

    const filterMode = String(dns['fake-ip-filter-mode'] || '')
        .trim()
        .toLowerCase();
    return !filterMode || filterMode === 'blacklist';
}

function applyFakeIpFilter(dns, rules) {
    if (!shouldOverrideFakeIpFilter(dns)) return dns;

    const updates = normalizeFilterUpdates(rules);
    if (!updates.length) return dns;

    const original = Array.isArray(dns['fake-ip-filter'])
        ? dns['fake-ip-filter']
        : [];
    const existingDomains = new Set(original.map((domain) => String(domain)));
    const prepend = [];
    const append = [];

    for (const update of updates) {
        if (existingDomains.has(update.domain)) continue;

        existingDomains.add(update.domain);
        if (update.position === 'prepend') {
            prepend.push(update.domain);
        } else {
            append.push(update.domain);
        }
    }

    if (!prepend.length && !append.length) return dns;
    return {...dns, 'fake-ip-filter': [...prepend, ...original, ...append]};
}

function applyRules(currentRules, entries) {
    const updates = normalizeRuleUpdates(entries);
    const original = Array.isArray(currentRules) ? currentRules : [];
    if (!updates.length) return original;

    const existingRules = new Set(
        original.filter((rule) => typeof rule === 'string'),
    );
    const prepend = [];
    const append = [];

    for (const update of updates) {
        if (existingRules.has(update.rule)) continue;

        existingRules.add(update.rule);
        if (update.position === 'prepend') {
            prepend.push(update.rule);
        } else {
            append.push(update.rule);
        }
    }

    if (!prepend.length && !append.length) return original;
    return [...prepend, ...original, ...append];
}

const main = (config) => {
    const result = isRecord(config) ? {...config} : {};
    let dns = isRecord(config && config.dns) ? {...config.dns} : {};

    dns = applyNameserverPolicy(dns, NAMESERVER_POLICY_APPENDS);
    dns = applyFakeIpFilter(dns, FAKE_IP_FILTER_APPENDS);

    if (Object.keys(dns).length) result.dns = dns;
    const rules = applyRules(config && config.rules, RULES_APPENDS);
    if (Array.isArray(config && config.rules) || rules.length) {
        result.rules = rules;
    }
    return result;
};
