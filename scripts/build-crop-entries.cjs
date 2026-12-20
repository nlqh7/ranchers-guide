/* Build player-facing crop entries from data/crops.json; do not edit outputs. */
const fs = require('node:fs');
const path = require('node:path');
const { renderSiteFooter } = require('./render-site-footer.cjs');

const root = path.resolve(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data/crops.json'), 'utf8'));
const seedItems = JSON.parse(fs.readFileSync(path.join(root, 'data/build-seeds.json'), 'utf8')).items;
const produceItems = JSON.parse(fs.readFileSync(path.join(root, 'data/build-produce.json'), 'utf8')).items;
const selectedIds = ['red-lettuce', 'garlic', 'strawberry'];
const checkOnly = process.argv.includes('--check');
const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const badges = {
  'official': ['Official', '官方'],
  'video-observed': ['Video-observed', '视频观测'],
  video: ['Video-observed', '视频观测'],
  'unverified-lead': ['Single-source', '单一线索'],
  lead: ['Single-source', '单一线索'],
  'shot-pending': ['Image pending', '待补画面'],
  model: ['Theoretical model', '理论模型'],
  unknown: ['Unknown', '未知'],
  historical: ['Historical lead', '历史线索'],
};

function sourceTitle(id, locale) {
  const source = data.sources[id];
  if (!source) throw new Error(`Unknown crop source: ${id}`);
  if (locale === 'zh') {
    if (id === 'games-station-video') return 'Games Station 游戏实录（V0.8.10.455）';
    if (id === 'farmers-land-fandom') return 'Farmer’s Land 玩家资料（历史线索）';
  }
  return source.title;
}

function sources(ids, locale) {
  return [...new Set(ids || [])].map(id => {
    const source = data.sources[id];
    const title = escape(sourceTitle(id, locale));
    return source.url ? `<a href="${escape(source.url)}" rel="noopener noreferrer">${title}</a>` : title;
  }).join(' · ');
}

function cropFacts(entry, locale, keys = null) {
  const zh = locale === 'zh';
  const fields = keys ? entry.fields.filter(field => keys.includes(field.key)) : entry.fields;
  if (zh) {
    const facts = [...new Map(entry.zh.groups.flatMap(group => group.facts).filter(fact => !keys || keys.includes(fact.fieldKey)).map(fact => [fact.text, fact])).values()];
    return facts.map(fact => `<li>${escape(fact.text)} <span class="tag">${badges[fact.badge]?.[1] || '已记录'}</span></li>`).join('');
  }
  const allowedTexts = new Set(fields.flatMap(field => field.facts).map(fact => fact.text));
  const facts = entry.fields.flatMap(field => field.facts).filter(fact => allowedTexts.has(fact.text) && (fact.validity === 'current' || fact.validity === 'unknown'));
  const seen = new Set();
  return facts.filter(fact => !seen.has(fact.text) && seen.add(fact.text)).map(fact => {
    const label = badges[fact.validity === 'unknown' ? 'unknown' : fact.evidenceLevel]?.[0] || 'Recorded';
    const refs = fact.sourceIds?.length ? `<span class="fact-source">${sources(fact.sourceIds, locale)}</span>` : '';
    return `<li>${escape(fact.text)} <span class="tag">${label}</span>${refs}</li>`;
  }).join('');
}

function harvestGuide(entry, seed, zh) {
  const row = data.buildRoster.entries.find(item => item.id === entry.id);
  const t = (en, cn) => zh ? cn : en;
  const day = row.daysToFirstHarvest;
  const cycle = row.regrowEveryDays;
  const season = t(row.season, row.zhSeason);
  const prefix = zh ? '/zh' : '';
  const name = t(row.name, row.zhName);
  const price = entry.videoRow.price?.display;
  const timing = cycle
    ? t(`Water regularly. First harvest after ${day} days. Pick every ${cycle} days without replanting.`, `保持浇水，${day} 天后首次收获，之后每 ${cycle} 天再收一次，不用补种。`)
    : t(`Water regularly. First harvest after ${day} days. Keep another seed for the next planting.`, `保持浇水，${day} 天后首次收获。想再收一轮，记得预留种子。`);
  const title = t(`The Ranchers ${name} – ${season} planting, harvest and seed cost`, `The Ranchers ${name}｜${season}播种、收获时间与种子价格`);
  const shop = seed.shopOfferId ? `<a href="${prefix}/guides/resources-and-materials#offer-${seed.shopOfferId}">${escape(t(seed.name,seed.zhName))}</a>` : escape(t(seed.name,seed.zhName));
  const timingRows = [1,2,3].map(n => {
    const days = day + (n-1) * (cycle || day);
    const seeds = cycle ? 1 : n;
    return `<tr><th scope="row">${t('Pick ' + n, '第 ' + n + ' 次')}</th><td>${days}${t(' days',' 天')}</td><td>${seeds}</td>${price ? `<td>${seeds * entry.videoRow.price.sort}C</td>` : ''}</tr>`;
  }).join('');
  const trade = price
    ? t(`Basic seed at Leafy Market: ${price}. Check the current price before buying in bulk.`, `绿叶市场普通种子参考价 ${price}，大量购买前先看当天报价。`)
    : t('31C buys harvested garlic in the Vegetables tab. Check Seed & Fertilizer for the seed price.', '蔬菜栏的 31C 是成品大蒜的买价。种子价格要看「种子与肥料」栏。');
  const fields = [[t('Season','季节'),season],[t('Dry tolerance','断水容忍'),row.daysWithoutWater+t(' days',' 天')],[t('After harvest','收获后'),cycle?t('Every '+cycle+' days','每 '+cycle+' 天再生'):t('Replant','重新播种')],[t('Seed','种子'),shop]];
  const panel = `<div class="database-config" data-seed-id="${escape(seed.id)}"><dl class="database-facts">${fields.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl></div>
<section class="harvest-window"><h2>${t('Time and seeds for one plot','前三轮收获')}</h2>
<table><thead><tr><th>${t('Harvest','收获')}</th><th>${t('Days needed','累计天数')}</th><th>${t('Seeds used','累计种子')}</th>${price ? `<th>${t('Seed cost','种子成本')}</th>` : ''}</tr></thead><tbody>${timingRows}</tbody></table>
<p>${cycle ? t('One planting. Allow enough days before the season ends.','只播种一次，按本季剩余天数看能收几轮。') : t('Replant immediately after each harvest. Count only days left this season.','按每次收完当天补种计算，只算本季剩余天数。')}</p></section>`;
  return {name,title,timing,panel,trade};
}

function render(entry, locale) {
  const zh = locale === 'zh';
  const prefix = zh ? '/zh' : '';
  const route = `${prefix}/database/crops/${entry.id}`;
  const counterpart = `${zh ? '' : '/zh'}/database/crops/${entry.id}`;
  const itemSources = entry.fields.flatMap(field => field.facts.flatMap(fact => fact.sourceIds || []));
  const sourceNote = [...new Set(itemSources)];
  const links = zh ? [
    ['/zh/database/crops', '返回作物季节对照'],
    ['/zh/guides/farming-fields', '查看种植与浇水步骤'],
    ['/zh/guides/money-making#cashin', '查看 CashIn 出售与到账'],
    ['/zh/map#leafy-market', '定位 Leafy Market'],
  ] : [
    ['/database/crops', 'Compare crops by season'],
    ['/guides/farming-fields', 'Planting and watering steps'],
    ['/guides/money-making#cashin', 'CashIn selling and settlement'],
    ['/map#leafy-market', 'Find Leafy Market'],
  ];
  const seed = seedItems.find(item => item.cropId === entry.id && item.rosterStatus === 'current-roster');
  if (!seed) throw new Error(`Missing current-roster seed for ${entry.id}`);
  const guide = harvestGuide(entry,seed,zh);
  const { title, name } = guide;
  const summary = guide.timing + ' ' + guide.trade;
  const produceAliases = produceItems.filter(item => item.cropId === entry.id).flatMap(item => [item.name, item.zhName, item.id]);
  const pageHtml = `<!doctype html>
<!-- GENERATED by scripts/build-crop-entries.cjs from data/crops.json. -->
<html lang="${zh ? 'zh-CN' : 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title><meta name="description" content="${escape(summary)}"><link rel="canonical" href="https://theranchersguide.com${route}"><link rel="alternate" hreflang="en" href="https://theranchersguide.com/database/crops/${entry.id}"><link rel="alternate" hreflang="zh-CN" href="https://theranchersguide.com/zh/database/crops/${entry.id}"><link rel="alternate" hreflang="x-default" href="https://theranchersguide.com/database/crops/${entry.id}"><link rel="stylesheet" href="/assets/css/style.css?v=20261003-r15"><link rel="icon" type="image/png" sizes="32x32" href="/assets/img/favicon-32.png"><script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4804883741146501" crossorigin="anonymous"></script><link rel="stylesheet" href="/assets/css/database-browser.css?v=20261221-fields"></head><body><header class="site-header"><nav class="nav-inner" aria-label="${zh ? '主导航' : 'Main navigation'}"><a class="logo" href="${prefix}/"><span class="logo-mark"><img src="/assets/img/logo.png" alt="" width="34" height="34"></span><span>The Ranchers Guide</span></a><button class="nav-toggle" aria-expanded="false" aria-label="${zh ? '展开导航' : 'Toggle navigation'}">☰</button><ul class="nav-links"><li><a href="${prefix}/guides/beginners-guide">${zh ? '攻略' : 'Guides'}</a></li><li><a class="active" href="${prefix}/database">${zh ? '资料库' : 'Database'}</a></li><li><a href="${prefix}/map">${zh ? '地图' : 'Map'}</a></li><li><a href="${prefix}/problems">${zh ? '问题' : 'Problems'}</a></li><li><a href="${prefix}/search">${zh ? '搜索' : 'Search'}</a></li></ul></nav></header><main><article class="article database-page crop-detail-page" style="max-width:980px"><nav class="breadcrumb" aria-label="${zh ? '面包屑' : 'Breadcrumb'}"><a href="${prefix}/">${zh ? '首页' : 'Home'}</a> / <a href="${prefix}/database">${zh ? '资料库' : 'Database'}</a> / <a href="${prefix}/database/crops">${zh ? '作物' : 'Crops'}</a> / ${escape(name)} / <a class="language-switch" href="${counterpart}">${zh ? 'English' : '中文'}</a></nav><header class="animal-entry-header" id="${entry.id}" data-search-entry data-search-title="${escape(name)}" data-search-aliases="${escape(`${entry.name}|${entry.zh.name}|${entry.id}`)}" data-search-status="${zh ? '种植' : 'Growing'}" data-search-text="${escape(summary)}" data-search-tags="${escape(`${entry.searchTags} ${entry.zh.searchTags}`)}"><h1>${escape(name)}</h1><p class="lead">${escape(guide.timing)}</p></header>
${guide.panel}
<section id="price-boundary" data-search-entry data-search-title="${escape(name)} ${zh ? '价格与出售' : 'prices and selling'}"><h2>${zh ? '买种与出售' : 'Buying and selling'}</h2><p>${escape(guide.trade)}</p><p>${zh ? 'CashIn 按农业总额结算。想算单价，单独交一批同品质作物，次日用农业收入除以交货数量。' : 'CashIn groups farming income. To estimate a unit price, ship only one crop of one quality, then divide the next day’s farming payout by the quantity shipped.'}</p></section>
<details class="database-reference-notes"><summary>${zh ? '版本与来源' : 'Versions and sources'}</summary><p>${zh ? '生长配置' : 'Growth settings'} · ${data.meta.build} · ${zh ? '商店画面' : 'Shop footage'} · ${data.meta.videoBuild}</p><ul class="evidence-list">${cropFacts(entry, locale, ['seed','growth','sell'])}</ul><p class="fact-source">${sources(sourceNote, locale)}</p></details><nav class="animal-next-steps"><h2>${zh ? '相关攻略' : 'Related guides'}</h2><ul>${links.map(([href, label]) => `<li><a href="${href}">${label}</a></li>`).join('')}</ul></nav></article></main>${renderSiteFooter(locale)}<script src="/assets/js/main.js?v=20261003-r15" defer></script></body></html>`;
  const searchAliases = escape([entry.name, entry.zh.name, zh ? name + "多久成熟" : "how long does " + name + " take to grow", seed.name, seed.zhName, entry.id, ...produceAliases].join('|'));
  const legacyAliases = escape(`${entry.name}|${entry.zh.name}|${entry.id}`);
  return pageHtml
    .replace(`data-search-aliases="${legacyAliases}"`, `data-search-aliases="${searchAliases}"`)
    .replace(`<li><a href="${prefix}/search">${zh ? '搜索' : 'Search'}</a></li></ul>`, `<li><a href="${prefix}/search">${zh ? '搜索' : 'Search'}</a></li><li><a href="/research">${zh ? '研究' : 'Research'}</a></li><li><a href="/contribute">${zh ? '投稿' : 'Contribute'}</a></li></ul>`);
}

const outputs = selectedIds.flatMap(id => {
  const entry = data.crops.find(crop => crop.id === id);
  if (!entry?.zh) throw new Error(`Missing bilingual crop source: ${id}`);
  return [[`database/crops/${id}.html`, render(entry, 'en')], [`zh/database/crops/${id}.html`, render(entry, 'zh')]];
});
let failed = false;
for (const [relative, expected] of outputs) {
  const target = path.join(root, relative);
  if (checkOnly) {
    if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== expected) {
      console.error(`FAIL: ${relative} is missing or out of sync. Re-run node scripts/build-crop-entries.cjs`);
      failed = true;
    }
  } else {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, expected);
  }
}
if (failed) process.exitCode = 1;
else if (checkOnly) console.log('PASS: bilingual crop detail routes are in sync with data/crops.json.');
else console.log('Wrote: bilingual Red Lettuce, Garlic and Strawberry detail routes from data/crops.json.');
