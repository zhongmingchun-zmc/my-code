const SHARE_URL = 'http://xxxxxx';
const outboundsUrl = 'http://xxxxxx';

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