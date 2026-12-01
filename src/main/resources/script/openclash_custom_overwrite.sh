#!/bin/sh
#
# OpenClash 旧版自定义覆写脚本
#
# 安装位置（OpenClash 只会从这里自动调用）：
#   /etc/openclash/custom/openclash_custom_overwrite.sh
#
# 注意：
#   1. 这不是覆写模块（[YAML]/[Overwrite]）文件，不能放进 /etc/openclash/overwrite。
#   2. OpenClash 在自身覆写之后调用本脚本，并把临时配置文件路径作为 $1 传入。
#   3. 本脚本会完整替换 proxy-groups、rules 和 dns，并按实际节点裁剪缺失地区。
#

[ -f /usr/share/openclash/ruby.sh ] && . /usr/share/openclash/ruby.sh
[ -f /usr/share/openclash/log.sh ] && . /usr/share/openclash/log.sh
[ -f /lib/functions.sh ] && . /lib/functions.sh

CONFIG_FILE="${1:-}"

if [ -z "$CONFIG_FILE" ]; then
    if command -v uci_get_config >/dev/null 2>&1; then
        CONFIG_FILE=$(uci_get_config "config_path" 2>/dev/null)
    fi
fi

if [ -z "$CONFIG_FILE" ] || [ ! -f "$CONFIG_FILE" ]; then
    echo "OpenClash custom overwrite: config file not found" >&2
    exit 0
fi

LOG_FILE="${LOG_FILE:-/tmp/openclash.log}"

ruby -ryaml -E UTF-8 - "$CONFIG_FILE" >> "$LOG_FILE" 2>&1 <<'RUBY'
require 'yaml'

config_file = ARGV[0]

begin
    config = if YAML.respond_to?(:unsafe_load_file)
                 YAML.unsafe_load_file(config_file)
             else
                 YAML.load_file(config_file)
             end
rescue => e
    warn "OpenClash custom overwrite: load failed: #{e.class}: #{e.message}"
    exit 1
end

unless config.is_a?(Hash)
    warn "OpenClash custom overwrite: config root is not a hash"
    exit 1
end

TEST_URL = 'https://www.gstatic.com/generate_204'.freeze
DIRECT_TEST_URL = 'https://www.baidu.com'.freeze
INTERVAL = 180

source_proxies = config['proxies'].is_a?(Array) ? config['proxies'] : []
node_names = []
node_name_set = {}

source_proxies.each do |proxy|
    next unless proxy.is_a?(Hash)

    name = proxy['name']
    next unless name.is_a?(String) && !name.empty?
    next if node_name_set[name]

    node_name_set[name] = true
    node_names << name
end

has_providers = config['proxy-providers'].is_a?(Hash) &&
                !config['proxy-providers'].empty?

def unique_region_name(base, used_names)
    name = base
    index = 2

    while used_names[name]
        name = "#{base} (#{index})"
        index += 1
    end

    used_names[name] = true
    name
end

region_configs = [
    {
        name: '🇭🇰 香港',
        keywords: ['香港', 'HK', 'Hong Kong']
    },
    {
        name: '🇯🇵 日本',
        keywords: ['日本', 'JP', 'Japan']
    },
    {
        name: '🇸🇬 新加坡',
        keywords: ['新加坡', 'SG', 'Singapore']
    },
    {
        name: '🇹🇼 台湾',
        keywords: ['台湾', 'TW', 'Taiwan']
    },
    {
        name: '🇺🇸 美国',
        keywords: ['美国', 'US', 'United States']
    },
    {
        name: '🇬🇧 英国',
        keywords: ['英国', 'UK', 'United Kingdom', 'London']
    }
]

region_groups = []
region_names = []

region_configs.each do |region|
    matched_nodes = node_names.select do |node_name|
        region[:keywords].any? do |keyword|
            node_name.downcase.include?(keyword.downcase)
        end
    end

    if has_providers
        # 节点在 provider 中时，覆写阶段拿不到节点名，交给内核按 filter 运行时匹配。
        name = unique_region_name(region[:name], node_name_set)
        region_groups << {
            'name' => name,
            'type' => 'url-test',
            'include-all' => true,
            'filter' => "(?i)#{region[:keywords].join('|')}",
            'url' => TEST_URL,
            'interval' => INTERVAL,
            'empty-fallback' => 'DIRECT'
        }
        region_names << name
    elsif !matched_nodes.empty?
        # 内联节点可以直接判断地区是否存在，不存在就不创建空组。
        name = unique_region_name(region[:name], node_name_set)
        region_groups << {
            'name' => name,
            'type' => 'url-test',
            'proxies' => matched_nodes,
            'url' => TEST_URL,
            'interval' => INTERVAL
        }
        region_names << name
    end
end

direct_group_name = '➡️直连'
manual_group_name = '🎛️ 手动选择'
auto_group_name = '⚡ 自动选择'
fallback_group_name = '🔁 故障转移'
proxy_group_name = '🚀 Proxy'

direct_group = {
    'name' => direct_group_name,
    'type' => 'url-test',
    'proxies' => ['DIRECT'],
    'url' => DIRECT_TEST_URL,
    'interval' => INTERVAL
}

if has_providers
    manual_group = {
        'name' => manual_group_name,
        'type' => 'select',
        'include-all' => true,
        'empty-fallback' => 'DIRECT'
    }

    auto_group = {
        'name' => auto_group_name,
        'type' => 'url-test',
        'include-all' => true,
        'url' => TEST_URL,
        'interval' => INTERVAL,
        'empty-fallback' => 'DIRECT'
    }

    fallback_group = {
        'name' => fallback_group_name,
        'type' => 'fallback',
        'include-all' => true,
        'url' => TEST_URL,
        'interval' => INTERVAL,
        'empty-fallback' => 'DIRECT'
    }
else
    node_targets = node_names.empty? ? ['DIRECT'] : node_names.dup

    manual_group = {
        'name' => manual_group_name,
        'type' => 'select',
        'proxies' => node_targets.dup
    }

    auto_group = {
        'name' => auto_group_name,
        'type' => 'url-test',
        'proxies' => node_targets.dup,
        'url' => TEST_URL,
        'interval' => INTERVAL
    }

    fallback_group = {
        'name' => fallback_group_name,
        'type' => 'fallback',
        'proxies' => node_targets.dup,
        'url' => TEST_URL,
        'interval' => INTERVAL
    }
end

proxy_group = {
    'name' => proxy_group_name,
    'type' => 'select',
    'proxies' => [
        direct_group_name,
        manual_group_name,
        auto_group_name,
        fallback_group_name,
        'REJECT'
    ] + region_names,
    'default-selected' => auto_group_name
}

common_proxies = [
    proxy_group_name,
    direct_group_name,
    manual_group_name,
    auto_group_name,
    fallback_group_name,
    'REJECT'
] + region_names

service_group_configs = [
    { 'name' => '🤖 AI', 'default' => proxy_group_name },
    { 'name' => '▶️ YouTube', 'default' => proxy_group_name },
    { 'name' => '🎵 TikTok', 'default' => proxy_group_name },
    { 'name' => '🎬 Netflix', 'default' => proxy_group_name },
    { 'name' => '🔎 Google', 'default' => proxy_group_name },
    { 'name' => '🐙 GitHub', 'default' => proxy_group_name },
    { 'name' => '🍎 Apple-基础服务', 'default' => direct_group_name },
    { 'name' => '🍎 Apple', 'default' => proxy_group_name },
    { 'name' => '💻 Microsoft', 'default' => proxy_group_name },
    { 'name' => '✈️ Telegram', 'default' => proxy_group_name },
    { 'name' => '🐦 Twitter', 'default' => proxy_group_name },
    { 'name' => '📘 Meta', 'default' => proxy_group_name },
    { 'name' => '🎮 Steam-基础服务', 'default' => direct_group_name },
    { 'name' => '🎮 Steam', 'default' => proxy_group_name },
    { 'name' => '🛍️ Ubisoft-商城', 'default' => proxy_group_name },
    { 'name' => '🎮 Ubisoft', 'default' => direct_group_name },
    { 'name' => '🕹️ PlayStation-基础服务', 'default' => direct_group_name },
    { 'name' => '🕹️ PlayStation', 'default' => proxy_group_name },
    { 'name' => '⏱️ SpeedTest', 'default' => direct_group_name },
    { 'name' => '☁️ CDN', 'default' => proxy_group_name },
    { 'name' => '🌐 国外', 'default' => proxy_group_name },
    { 'name' => '🇨🇳 国内', 'default' => direct_group_name },
    { 'name' => '🐟 漏网之鱼', 'default' => direct_group_name }
]

service_groups = service_group_configs.map do |item|
    {
        'name' => item['name'],
        'type' => 'select',
        'proxies' => common_proxies.dup,
        'default-selected' => item['default'] || proxy_group_name
    }
end

rules = [
    # 私有网络域名
    'GEOSITE,private,DIRECT',

    # AI
    'GEOSITE,category-ai-!cn,🤖 AI',

    # YouTube
    'GEOSITE,youtube,▶️ YouTube',

    # TikTok
    'GEOSITE,tiktok,🎵 TikTok',

    # Netflix
    'GEOSITE,netflix,🎬 Netflix',
    'GEOIP,netflix,🎬 Netflix,no-resolve',

    # Google
    'GEOSITE,google,🔎 Google',
    'GEOIP,google,🔎 Google,no-resolve',

    # GitHub
    'GEOSITE,github,🐙 GitHub',

    # Apple 基础服务
    'DOMAIN-SUFFIX,push.apple.com,🍎 Apple-基础服务',
    'DOMAIN-SUFFIX,push-apple.com,🍎 Apple-基础服务',
    'DOMAIN-SUFFIX,apple.com.cn,🍎 Apple-基础服务',
    'DOMAIN-SUFFIX,cdn-apple.com,🍎 Apple-基础服务',
    'DOMAIN-SUFFIX,icloud.com.cn,🍎 Apple-基础服务',
    'DOMAIN-SUFFIX,icloud-content.com.cn,🍎 Apple-基础服务',
    'DOMAIN-SUFFIX,icloud.net.cn,🍎 Apple-基础服务',
    'DOMAIN-SUFFIX,time.apple.com,🍎 Apple-基础服务',
    'DOMAIN-SUFFIX,time-macos.apple.com,🍎 Apple-基础服务',
    'DOMAIN-KEYWORD,iosapps,🍎 Apple-基础服务',

    # Apple
    'DOMAIN-KEYWORD,apple,🍎 Apple',

    # Microsoft
    'GEOSITE,microsoft,💻 Microsoft',

    # Telegram
    'GEOSITE,telegram,✈️ Telegram',
    'GEOIP,telegram,✈️ Telegram,no-resolve',
    'IP-CIDR,91.105.192.0/23,✈️ Telegram,no-resolve',
    'IP-CIDR,91.108.4.0/22,✈️ Telegram,no-resolve',
    'IP-CIDR,91.108.8.0/22,✈️ Telegram,no-resolve',
    'IP-CIDR,91.108.12.0/22,✈️ Telegram,no-resolve',
    'IP-CIDR,91.108.16.0/22,✈️ Telegram,no-resolve',
    'IP-CIDR,91.108.20.0/22,✈️ Telegram,no-resolve',
    'IP-CIDR,91.108.56.0/22,✈️ Telegram,no-resolve',
    'IP-CIDR,149.154.160.0/20,✈️ Telegram,no-resolve',
    'IP-CIDR,185.76.151.0/24,✈️ Telegram,no-resolve',
    'IP-CIDR6,2001:67c:4e8::/48,✈️ Telegram,no-resolve',
    'IP-CIDR6,2001:b28:f23c::/48,✈️ Telegram,no-resolve',
    'IP-CIDR6,2001:b28:f23d::/48,✈️ Telegram,no-resolve',
    'IP-CIDR6,2001:b28:f23f::/48,✈️ Telegram,no-resolve',
    'IP-CIDR6,2a0a:f280::/32,✈️ Telegram,no-resolve',

    # Twitter / X
    'GEOSITE,twitter,🐦 Twitter',
    'GEOIP,twitter,🐦 Twitter,no-resolve',

    # Meta（Facebook / Instagram / WhatsApp / Threads）
    'GEOSITE,meta,📘 Meta',
    'GEOIP,facebook,📘 Meta,no-resolve',

    # Steam 基础服务
    'DOMAIN,steamcdn-a.akamaihd.net,🎮 Steam-基础服务',
    'DOMAIN-SUFFIX,steamcontent.com,🎮 Steam-基础服务',
    'DOMAIN-SUFFIX,steamserver.net,🎮 Steam-基础服务',
    'DOMAIN-SUFFIX,oss-accelerate.aliyuncs.com,🎮 Steam-基础服务',

    # Steam
    'DOMAIN-KEYWORD,steam,🎮 Steam',

    # Ubisoft 商城
    'DOMAIN,store.ubi.com,🛍️ Ubisoft-商城',
    'DOMAIN,store.ubisoft.com,🛍️ Ubisoft-商城',
    'DOMAIN,store-sessions.ecom.ubi.com,🛍️ Ubisoft-商城',
    'DOMAIN-KEYWORD,uplay-savegames,🛍️ Ubisoft-商城',

    # Ubisoft
    'DOMAIN-KEYWORD,ubi,🎮 Ubisoft',
    'DOMAIN-KEYWORD,ubisoft,🎮 Ubisoft',

    # PlayStation 连通性测试 -> 直连
    'DOMAIN,ena.net.playstation.net,🕹️ PlayStation-基础服务',
    # PlayStation NAT 类型检测 -> 直连
    'DOMAIN-SUFFIX,stun.playstation.net,🕹️ PlayStation-基础服务',

    # PlayStation
    'DOMAIN-KEYWORD,playstation,🕹️ PlayStation',

    # SpeedTest
    'GEOSITE,speedtest,⏱️ SpeedTest',
    'DOMAIN-KEYWORD,speedtest,⏱️ SpeedTest',

    # DNS 泄露检测网站
    'DOMAIN-SUFFIX,browserleaks.com,🌐 国外',
    'DOMAIN-SUFFIX,browserleaks.org,🌐 国外',
    'DOMAIN-KEYWORD,browserleaks,🌐 国外',
    'DOMAIN-SUFFIX,dnsleaktest.com,🌐 国外',
    'DOMAIN-SUFFIX,dnsleak.com,🌐 国外',
    'DOMAIN-SUFFIX,ipleak.net,🌐 国外',
    'DOMAIN-SUFFIX,whoer.net,🌐 国外',
    'DOMAIN-SUFFIX,dnscheck.tools,🌐 国外',

    # 国际 IP 检测网站
    'DOMAIN-SUFFIX,ip.sb,🌐 国外',
    'DOMAIN-SUFFIX,ipwho.is,🌐 国外',
    'DOMAIN-SUFFIX,ipapi.is,🌐 国外',

    # 国外 CDN
    'DOMAIN-SUFFIX,akamai.net,☁️ CDN',
    'DOMAIN-SUFFIX,akamaihd.net,☁️ CDN',
    'DOMAIN-SUFFIX,akamaized.net,☁️ CDN',
    'DOMAIN-SUFFIX,akamaiedge.net,☁️ CDN',
    'DOMAIN-SUFFIX,edgekey.net,☁️ CDN',
    'DOMAIN-SUFFIX,edgesuite.net,☁️ CDN',
    'DOMAIN-SUFFIX,cloudflare.com,☁️ CDN',
    'DOMAIN-SUFFIX,cloudflare.net,☁️ CDN',
    'DOMAIN-SUFFIX,cloudfront.net,☁️ CDN',
    'DOMAIN-SUFFIX,fastly.net,☁️ CDN',
    'DOMAIN-SUFFIX,fastlylb.net,☁️ CDN',
    'DOMAIN-SUFFIX,jsdelivr.net,☁️ CDN',
    'DOMAIN-SUFFIX,unpkg.com,☁️ CDN',
    'DOMAIN-SUFFIX,bunnycdn.com,☁️ CDN',
    'DOMAIN-SUFFIX,bunny.net,☁️ CDN',
    'DOMAIN-SUFFIX,b-cdn.net,☁️ CDN',
    'DOMAIN-SUFFIX,azureedge.net,☁️ CDN',
    'DOMAIN-SUFFIX,msecnd.net,☁️ CDN',
    'DOMAIN-SUFFIX,cloudinary.com,☁️ CDN',
    'DOMAIN-SUFFIX,imgix.net,☁️ CDN',
    'DOMAIN-SUFFIX,kxcdn.com,☁️ CDN',
    'DOMAIN-SUFFIX,stackpathdns.com,☁️ CDN',
    'DOMAIN-SUFFIX,stackpathcdn.com,☁️ CDN',
    'DOMAIN-SUFFIX,bootstrapcdn.com,☁️ CDN',
    'DOMAIN-SUFFIX,incapsula.com,☁️ CDN',
    'DOMAIN-SUFFIX,impervadns.net,☁️ CDN',
    'DOMAIN-SUFFIX,sucuri.net,☁️ CDN',
    'DOMAIN-SUFFIX,netlify.app,☁️ CDN',
    'DOMAIN-SUFFIX,netlify.com,☁️ CDN',
    'DOMAIN-SUFFIX,vercel.app,☁️ CDN',
    'DOMAIN-SUFFIX,vercel.com,☁️ CDN',
    'DOMAIN-SUFFIX,now.sh,☁️ CDN',
    'DOMAIN-SUFFIX,cdn77.org,☁️ CDN',
    'DOMAIN-SUFFIX,hwcdn.net,☁️ CDN',

    # 国外
    'GEOSITE,geolocation-!cn,🌐 国外',

    # 国内
    'GEOSITE,cn,🇨🇳 国内',
    'GEOIP,CN,🇨🇳 国内,no-resolve',

    # 最终兜底
    'MATCH,🐟 漏网之鱼'
]

dns = config['dns'].is_a?(Hash) ? config['dns'] : {}
dns['respect-rules'] = true
dns['default-nameserver'] = ['223.5.5.5', '119.29.29.29']
dns['proxy-server-nameserver'] = ['223.5.5.5', '119.29.29.29']
dns['nameserver'] = [
    'https://dns.google/dns-query',
    'https://cloudflare-dns.com/dns-query'
]
dns['nameserver-policy'] = {
    'geosite:cn' => [
        'https://dns.alidns.com/dns-query',
        'https://doh.pub/dns-query'
    ]
}
dns['fake-ip-filter-mode'] = 'blacklist'

fake_ip_filter = dns['fake-ip-filter'].is_a?(Array) ? dns['fake-ip-filter'] : []

[
    'geosite:cn',
    'geosite:private',
    'geosite:playstation',
    '+.stun.playstation.net',
    '+.turn.playstation.net',
    '+.sonyentertainmentnetwork.com',
    '+.lan',
    '+.local',
    '+.home.arpa',
    'localhost'
].each do |item|
    fake_ip_filter << item unless fake_ip_filter.include?(item)
end

dns['fake-ip-filter'] = fake_ip_filter

config['proxy-groups'] = [
    proxy_group,
    direct_group,
    manual_group,
    auto_group,
    fallback_group
] + service_groups + region_groups

config['rules'] = rules
config['dns'] = dns

tmp_file = "#{config_file}.oc-overwrite.tmp"

begin
    File.open(tmp_file, 'w', 0644) do |file|
        YAML.dump(config, file)
    end

    File.rename(tmp_file, config_file)
rescue => e
    File.delete(tmp_file) if File.exist?(tmp_file)
    warn "OpenClash custom overwrite: write failed: #{e.class}: #{e.message}"
    exit 1
end

puts "OpenClash custom overwrite applied: #{config_file} " \
     "(regions: #{region_names.empty? ? 'none' : region_names.join(', ')})"
RUBY

exit 0
