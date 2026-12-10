const SHARE_URL = 'http://substore.zhongmingchun.site/substore/api/file/singbox_template';
const outboundsUrl = 'http://substore.zhongmingchun.site/substore/download/collection/%E9%92%9F%E6%98%8E%E6%98%A5%E7%9A%84%E7%BB%84%E5%90%88%E8%AE%A2%E9%98%85?target=sing-box';

const {body: template} = await $substore.http.get({
    url: SHARE_URL,
});
const config = JSON.parse(template);

const {body: outboundsObject} = await $substore.http.get({
    url: outboundsUrl,
});
const outbounds = JSON.parse(outboundsObject);

config.outbounds = outbounds.outbounds;
$content = JSON.stringify(config, null, 2);