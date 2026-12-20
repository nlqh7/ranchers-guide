/* Build bilingual, player-facing animal detail routes from data/animals.json. */
const fs = require('node:fs');
const path = require('node:path');
const { renderSiteFooter } = require('./render-site-footer.cjs');

const root = path.resolve(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data/animals.json'), 'utf8'));
const checkOnly = process.argv.includes('--check');
let activeSlug = 'chicken';
const animal = data.species.find(item => item.id === 'chicken');
if (!animal || !animal.zh) throw new Error('Chicken entry needs existing English and Chinese source records.');

const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const sourceLinks = (ids, locale = 'en') => (ids || []).map(id => {
  const source = data.sources[id];
  if (!source) throw new Error(`Unknown chicken source: ${id}`);
  const zhLabels = {
    'owned-build-animals': '游戏文件：动物定义',
    'owned-build-cattle-shop': '游戏文件：牛类商店目录',
    'owned-build-animal-products': '游戏文件：消耗品定义',
    'owned-build-animal-guidance': '游戏文件：双语物品名与畜牧教程',
    'owned-build-animal-diets': '游戏文件：动物饲料配置',
    'owned-build-animal-delivery': '游戏文件：动物取货教程',
    'games-station-video': 'Games Station 游戏实录 V0.8.10.455（本地视频存档，03:15–03:45 货架画面）',
  };
  const title = locale === 'zh' ? (zhLabels[id] || source.title) : source.title;
  return source.url ? `<a href="${escape(source.url)}" rel="noopener noreferrer">${escape(title)}</a>` : escape(title);
}).join(' · ');

const levels = {
  official: ['Official', '官方'],
  'video-observed': ['Video-observed', '视频观测'],
  'community-confirmed': ['Community-confirmed', '社区互证'],
  'unverified-lead': ['Single-source lead', '单一线索'],
  'player-tested': ['Player-tested', '玩家实测'],
  'build-observed': ['Game-build configuration', '游戏构建配置'],
};
const enGroups = [
  { title: 'Get a chicken home', keys: ['acquisition'], omit: [2] },
  { title: 'Housing, feeding & water', keys: ['housing', 'feed', 'water'], omit: { housing: [3], feed: [4, 5] } },
  { title: 'Eggs, products & the Gigi route', keys: ['products', 'quests'], omit: { products: [3], quests: [2] } },
  { title: 'If a chicken is sick or missing', keys: ['sickness', 'bugs'], omit: { sickness: [2, 3], bugs: [0, 2, 5, 6] } },
];
const zhGroups = new Set(['喂食与饮水', '鸡舍与温控', '鸡蛋、大鸡蛋与肉', '生病与兽医', '鸡不见时先检查']);

function enFacts(keys, omit = {}) {
  return keys.flatMap(key => {
    const field = animal.fields.find(item => item.key === key);
    if (!field) throw new Error(`Chicken field missing: ${key}`);
    const indexes = Array.isArray(omit) ? omit : omit[key] || [];
    return field.facts.filter((fact, index) => !indexes.includes(index) && fact.validity !== 'obsolete' && fact.validity !== 'historical');
  });
}

function renderEnFact(fact) {
  const label = levels[fact.evidenceLevel]?.[0];
  if (!label) throw new Error(`Unknown evidence level: ${fact.evidenceLevel}`);
  const validity = fact.validity === 'unknown' ? ' · Unknown' : fact.validity === 'historical' ? ' · Historical' : '';
  const version = fact.build ? ` · ${escape(fact.build)}` : '';
  return `<li>${escape(fact.text)} <span class="tag">${label}${validity}${version}</span>${fact.sourceIds?.length ? `<span class="fact-source">${sourceLinks(fact.sourceIds)}</span>` : ''}</li>`;
}

function renderZhFact(fact) {
  const labels = { official: '官方', 'official-warn': '官方·历史边界', community: '社区互证', video: '视频观测', lead: '单一线索', model: '游戏构建配置', unknown: '未知', historical: '历史资料' };
  const label = labels[fact.badge] || '已记录';
  const version = fact.build ? ` · ${escape(fact.build)}` : '';
  return `<li>${escape(fact.text)} <span class="tag">${label}${version}</span>${fact.sourceIds?.length ? `<span class="fact-source">${sourceLinks(fact.sourceIds)}</span>` : ''}</li>`;
}

function renderConfiguredCare(locale, speciesIds) {
  const ref = data.nativeAnimalCareReference;
  const zh = locale === 'zh';
  if (!ref) return '';
  const foods = new Map(ref.foods.map(item => [item.id, item]));
  const cards = ref.diets.filter(diet => speciesIds.includes(diet.id)).map(diet => {
    const species = data.species.find(item => item.id === diet.speciesId);
    const name = zh ? (species?.zh?.tocLabel || species?.name || diet.id) : (species?.name || diet.id);
    const foodNames = diet.foodIds.map(id => foods.get(id)).filter(Boolean).map(item => escape(zh ? item.zhName : item.name));
    const waterNames = diet.waterIds.map(id => foods.get(id)).filter(Boolean).map(item => escape(zh ? item.zhName : item.name));
    const title = zh ? `${name}：食物与饮水配置` : `${name}: food and water configuration`;
    return `<article class="native-animal-care-card" id="${escape(diet.id)}-diet" data-search-entry data-search-title="${escape(title)}" data-search-tags="${escape(`${name} diet feed food water 饲料 食物 水`)}" data-search-status="${zh ? '游戏构建配置' : 'Game-build configuration'}"><h3>${escape(name)}</h3><p><strong>${zh ? '食物：' : 'Food: '}</strong>${foodNames.join(zh ? '、' : ', ')} · <strong>${zh ? '饮水：' : 'Water: '}</strong>${waterNames.join(zh ? '、' : ', ')}</p></article>`;
  }).join('');
  return `<section class="evidence-ledger native-animal-care-reference" data-animal-care-config aria-labelledby="livestock-care-config-title"><div class="section-heading-row"><div><h2 id="livestock-care-config-title">${zh ? '饲料和饮水' : 'Feed and water'}</h2></div></div><div class="native-animal-care-grid">${cards}</div><details class="database-reference-notes"><summary>${zh ? '饲料表来源' : 'Feed sources'}</summary><p>${escape(ref.build)} · ${zh ? '游戏配置，食量和间隔不是实测值。' : 'Feed list from serialized configuration. Portions and frequency are unknown.'}</p><p class="fact-source">${sourceLinks(ref.sourceIds, locale)}</p></details></section>`;
}

function related(locale) {
  const links = locale === 'zh' ? [
    ['/zh/guides/animal-guide#getting', '购买与带回牧场'],
    ['/zh/guides/animal-guide#feeding', '喂水与自动化步骤'],
    ['/zh/database/buildings/coop', '查看鸡舍材料'],
    ['/zh/database/quests#chicken-coop-mission', '鸡舍任务记录'],
    ['/zh/guides/gigi-large-egg-quest', '大鸡蛋任务路线'],
    ['/zh/guides/animal-guide#fertility', '未受精蛋：繁殖条件检查'],
    ['/zh/tools/chicken-troubleshooter', '鸡消失或生病排查'],
    ['/zh/database/npcs#angela', 'Angela 商人条目'],
  ] : [
    ['/guides/animal-guide#getting', 'Buying and bringing chickens home'],
    ['/guides/animal-guide#feeding', 'Feeding, water and automation'],
    ['/database/buildings/coop', 'Coop material list'],
    ['/database/quests#chicken-coop-mission', 'Chicken Coop Mission record'],
    ['/guides/gigi-large-egg-quest', 'Large-egg quest route'],
    ['/guides/animal-guide#fertility', 'Infertile eggs: breeding checks'],
    ['/tools/chicken-troubleshooter', 'Missing or sick chicken checklist'],
    ['/database/npcs#angela', 'Angela seller profile'],
  ];
  return `<nav class="animal-next-steps" aria-label="${locale === 'zh' ? '下一步' : 'Next steps'}"><h2>${locale === 'zh' ? '常见问题' : 'Common questions'}</h2><ul>${links.map(([href, label]) => `<li><a href="${href}">${label}</a></li>`).join('')}</ul></nav>`;
}

function renderBody(locale) {
  if (activeSlug === 'livestock') return renderLivestockBody(locale);
  const zh = locale === 'zh';
  const prefix = zh ? '/zh' : '';
  const facts = zh ? animal.zh.groups.filter(group => zhGroups.has(group.heading)).map(group => `<section class="evidence-ledger"><h2>${escape(group.heading)}</h2><ul class="evidence-list">${group.facts.filter(fact => fact.badge !== 'historical').map(renderZhFact).join('')}</ul></section>`).join('') : enGroups.map(group => `<section class="evidence-ledger"><h2>${escape(group.title)}</h2><ul class="evidence-list">${enFacts(group.keys, group.omit).map(renderEnFact).join('')}</ul></section>`).join('');
  const intro = zh
    ? '买完鸡没看到？去 Angela 家后面的围栏取鸡，再带回牧场。'
    : 'Bought chickens but can’t find them? Pick them up in the pen behind Angela’s house and bring them back to your ranch.';
  return `<nav class="breadcrumb" aria-label="${zh ? '面包屑' : 'Breadcrumb'}"><a href="${prefix}/">${zh ? '首页' : 'Home'}</a> / <a href="${prefix}/database">${zh ? '资料库' : 'Database'}</a> / <a href="${prefix}/database/animals">${zh ? '动物' : 'Animals'}</a> / ${zh ? '鸡' : 'Chicken'} / <a class="language-switch" href="${zh ? '/database/animals/chicken' : '/zh/database/animals/chicken'}">${zh ? 'English' : '中文'}</a></nav>
    <header class="animal-entry-header" id="chicken-profile" data-search-entry data-search-title="${zh ? '鸡的照料词条' : 'Chicken care profile'}" data-search-aliases="Chicken|Hen|Rooster|Chicken care|Chicken feed|鸡|母鸡|公鸡|鸡舍" data-search-text="${escape(`${animal.summary} ${animal.zh.summary}`)}" data-search-tags="${escape(`${animal.searchTags} ${animal.zh.searchTags}`)}"><h1>${zh ? '鸡：购买、鸡舍照料与鸡蛋' : 'Chicken: buying, coop care and eggs'}</h1><p class="lead">${intro}</p></header>
    <section class="animal-entry-answer" aria-labelledby="chicken-start"><h2 id="chicken-start">${zh ? '带回牧场后' : 'Back at the ranch'}</h2><ol>${zh ? '<li>把鸡安置到鸡舍，检查入口的围栏有没有缺口。</li><li>在鸡舍内的食槽补干草和水。</li><li>供暖要用鸡舍专用暖气，住宅装饰款无效。</li><li>要交大鸡蛋，先看鸡蛋尺寸。普通蛋不能替代大鸡蛋。</li>' : '<li>Assign the chickens to a coop and check the fence around the entrance for gaps.</li><li>Supply hay and water to the indoor trough. Coop heating equipment is separate from house-decor heaters.</li><li>Check egg size before delivery. Regular eggs won’t count toward the large egg objective.</li>'}</ol></section>
    ${related(locale)}
    ${facts}`;
}

function renderLivestockBody(locale) {
  const zh = locale === 'zh';
  const prefix = zh ? '/zh' : '';
  const cow = data.species.find(item => item.id === 'cow');
  const goat = data.species.find(item => item.id === 'goat');
  const cowIllness = cow.fields.find(field => field.key === 'sickness').facts.find(fact => fact.sourceIds.includes('update-0-8-10-858'));
  const goatIllness = goat.fields.find(field => field.key === 'sickness').facts.find(fact => fact.sourceIds.includes('update-0-8-10-858'));
  const cowIllnessZh = cow.zh.groups.flatMap(group => group.facts).find(fact => fact.sourceIds?.includes('update-0-8-10-858'));
  const goatIllnessZh = goat.zh.groups.flatMap(group => group.facts).find(fact => fact.sourceIds?.includes('update-0-8-10-858'));
  const careConfig = renderConfiguredCare(locale, ['cow', 'goat']);
  const breeds = cow.buildReference.breeds.map(breed => {
    const variants = breed.sexes.length > 1 ? (zh ? '成年雌牛与雄牛定义' : 'Adult cow and bull definitions') : (zh ? '成年雌牛定义' : 'Adult cow definition');
    return `<li><strong>${escape(zh ? breed.zhName : breed.name)}</strong> — ${variants}</li>`;
  }).join('');
  const goatEntries = goat.buildReference.entries.map(entry => `<tr><th scope="row">${escape(zh ? entry.zhName : entry.name)}</th><td>${entry.stage === 'young' ? (zh ? '幼年定义' : 'Young definition') : (zh ? '成年定义' : 'Adult definition')}</td><td>${entry.shopListed ? (zh ? '列在商店表' : 'Listed in shop table') : (zh ? '未列入商店表' : 'Not listed in shop table')}</td></tr>`).join('');
  const productNote = zh
    ? '这些是已记录的物品名，不代表动物产出周期、数量或牧场收入。中份牛肉 672C 是 Leafy Market 货架购买价，不是玩家出售所得。'
    : 'These are recorded item names, not proof of production timing, yield or ranch income. Cow Meat - Medium at 672C is a Leafy Market shelf purchase price, not player sale value.';
  const lead = zh
    ? '两种动物一起养，先备好干草和水。'
    : 'Keeping both animals? Stock hay and water for the pair.';
  const links = zh ? [
    ['/zh/guides/animal-guide', '动物照料与症状指南'],
    ['/zh/database/npcs', '已记录的人物与服务'],
    ['/zh/database/animals', '返回动物目录'],
  ] : [
    ['/guides/animal-guide', 'Animal care and symptom guide'],
    ['/database/npcs', 'Recorded people and services'],
    ['/database/animals', 'Back to the animal directory'],
  ];
  const next = `<nav class="animal-next-steps"><h2>${zh ? '相关攻略' : 'Related guides'}</h2><ul>${links.map(([href, label]) => `<li><a href="${href}">${label}</a></li>`).join('')}</ul></nav>`;
  const cowSummary = zh
    ? '0.8.10.842 的商店目录引用五个牛品种。Bretonne Pie Noire、Maine-Anjou 含成年雌雄定义；Angeln、Deutsche Rotbunte、Gascon 仅列成年雌牛定义。该目录不能证明当前存档可购买。'
    : 'The 0.8.10.842 shop directory references five cattle breeds. Bretonne Pie Noire and Maine-Anjou have adult cow and bull definitions; Angeln, Deutsche Rotbunte and Gascon have adult cow definitions. The directory does not prove purchase in a current save.';
  const goatSummary = zh
    ? '成年母羊与成年公羊定义出现在商店表，幼年母羊与幼年公羊只出现在动物定义中。幼年定义不等于存在单独购买入口；下方单独列出山羊的构建饲料配置，但它不是当前存档实测。'
    : 'Adult doe and buck definitions appear in a shop table; young doeling and buckling appear only in animal definitions. Young entries do not establish a separate purchase route. The build care configuration is listed below, but it is not a current-save test.';
  const cowSection = `<section class="evidence-ledger" id="cow" data-search-entry data-search-title="${zh ? '牛品种与物品记录' : 'Cow breeds and recorded items'}" data-search-aliases="cattle|牛|奶牛|牛肉" data-search-tags="cow cattle breeds milk meat illness 7 days 牛 品种 牛奶 牛肉 病程 7天"><h2>${zh ? '牛：五个品种名' : 'Cow: five breed names'}</h2><p>${cowSummary}</p><ul>${breeds}</ul><p class="fact-source"><span class="tag">${zh ? '游戏文件配置 · 0.8.10.842' : 'Game-file configuration · 0.8.10.842'}</span> ${sourceLinks(cow.buildReference.sourceIds, locale)}</p></section>`;
  const goatSection = `<section class="evidence-ledger" id="goat" data-search-entry data-search-title="${zh ? '山羊成年与幼年定义' : 'Goat adult and young definitions'}" data-search-aliases="Buck|Doe|山羊|公羊|母羊|幼羊" data-search-tags="goat adult young diet feed illness 8 days 山羊 成年 幼年 饲料 病程 8天"><h2>${zh ? '山羊：成年商店引用与幼年定义' : 'Goat: adult shop references and young definitions'}</h2><p>${goatSummary}</p><div class="data-table-wrap"><table class="data-table"><thead><tr><th>${zh ? '名称' : 'Name'}</th><th>${zh ? '阶段' : 'Stage'}</th><th>${zh ? '商店目录' : 'Shop directory'}</th></tr></thead><tbody>${goatEntries}</tbody></table></div><p class="fact-source"><span class="tag">${zh ? '游戏文件配置 · 0.8.10.842' : 'Game-file configuration · 0.8.10.842'}</span> ${sourceLinks(goat.buildReference.sourceIds, locale)}</p></section>`;
  const illnessFacts = zh ? `${renderZhFact(cowIllnessZh)}${renderZhFact(goatIllnessZh)}` : `${renderEnFact(cowIllness)}${renderEnFact(goatIllness)}`;
  const title = zh ? '牛与山羊：品种、物品和病程' : 'Cows and Goats: Feed, Illness & Breeds';
  return `<nav class="breadcrumb" aria-label="${zh ? '面包屑' : 'Breadcrumb'}"><a href="${prefix}/">${zh ? '首页' : 'Home'}</a> / <a href="${prefix}/database">${zh ? '资料库' : 'Database'}</a> / <a href="${prefix}/database/animals">${zh ? '动物' : 'Animals'}</a> / ${zh ? '牛与山羊' : 'Cows & goats'} / <a class="language-switch" href="${zh ? '/database/animals/livestock' : '/zh/database/animals/livestock'}">${zh ? 'English' : '中文'}</a></nav>
    <header class="animal-entry-header" id="livestock-profile" data-search-entry data-search-title="${title}" data-search-aliases="Cow|cattle|Goat|牛|山羊|牛奶|牛肉|羊奶" data-search-text="${escape(`${cow.summary} ${goat.summary} ${cow.zh.summary} ${goat.zh.summary}`)}" data-search-tags="${escape(`${cow.searchTags} ${goat.searchTags} ${cow.zh.searchTags} ${goat.zh.searchTags}`)}"><h1>${zh ? '牛与山羊照料指南' : 'Cows and Goats: Breeds, Items & Sickness'}</h1><p class="lead">${lead}</p></header>
    <section class="animal-entry-answer"><h2>${zh ? '生病多久？' : 'How long does illness last?'}</h2><p>${zh ? '牛 7 天，山羊 8 天。每天结算时查看生病提醒。' : 'Cows: 7 days. Goats: 8 days. Check the end-of-day report for sickness alerts.'}</p></section>
    ${careConfig}
    <p><a href="${prefix}/database/materials/hay">${zh ? '干草去哪找？' : 'Where to find hay'}</a></p>${next}
    ${cowSection}${goatSection}<section class="evidence-ledger"><h2>${zh ? '已记录的牛奶与肉类名称' : 'Recorded milk and meat names'}</h2><p><strong>${zh ? '牛：' : 'Cow: '}</strong>${cow.buildReference.products.map(item => escape(zh ? item.zhName : item.name)).join(zh ? '、' : ', ')}</p><p><strong>${zh ? '山羊：' : 'Goat: '}</strong>${goat.buildReference.products.map(item => escape(zh ? item.zhName : item.name)).join(zh ? '、' : ', ')}</p><p>${productNote}</p><p class="fact-source">${sourceLinks(['owned-build-animal-products', 'games-station-video'], locale)}</p></section>
    <section class="evidence-ledger"><h2>${zh ? '生病提醒与病程' : 'Sickness alerts and duration'}</h2><ul class="evidence-list">${illnessFacts}</ul><p>${zh ? '日终报告会提示生病。遇到症状时按动物照料指南处理，并记录当前版本。' : 'The end-of-day report flags sickness. Use the animal care guide for symptom handling and record the current game version.'}</p><a href="${prefix}/guides/animal-guide">${zh ? '打开动物照料指南' : 'Open the animal care guide'}</a></section>`;
}

function shell(locale, slug = 'chicken') {
  activeSlug = slug;
  const zh = locale === 'zh';
  const route = `${zh ? '/zh' : ''}/database/animals/${slug}`;
  const englishRoute = `/database/animals/${slug}`;
  const chineseRoute = `/zh/database/animals/${slug}`;
  const title = slug === 'chicken' ? (zh ? '鸡的照料指南：购买、喂养与鸡蛋 | The Ranchers Guide' : 'Chicken Care: Buying, Feeding & Eggs | The Ranchers Guide') : (zh ? '牛与山羊：吃什么、病多久 | The Ranchers Guide' : 'Cow and Goat Care: Feed, Water & Illness | The Ranchers Guide');
  const description = slug === 'chicken' ? (zh ? '从 Angela 购买并运回鸡，了解鸡舍、干草与饮水、大鸡蛋任务和鸡只排查。' : 'Follow the documented chicken route from Angela to coop care, hay and water, eggs, quests, and missing or sick bird checks.') : (zh ? '牛和山羊吃什么？查看饲料、饮水、病程和品种，按每日结算提示排查。' : 'What can cows and goats eat? Compare feed, water, illness duration and breed names.');
  const body = slug === 'chicken' ? renderBody(locale) : renderLivestockBody(locale);
  const html = `<!doctype html>
<!-- GENERATED by scripts/build-animal-entries.cjs from data/animals.json — do not edit directly. -->
<html lang="${zh ? 'zh-CN' : 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title><meta name="description" content="${escape(description)}"><link rel="canonical" href="https://theranchersguide.com${route}"><link rel="alternate" hreflang="en" href="https://theranchersguide.com${englishRoute}"><link rel="alternate" hreflang="zh-CN" href="https://theranchersguide.com${chineseRoute}"><link rel="alternate" hreflang="x-default" href="https://theranchersguide.com${englishRoute}"><meta property="og:type" content="article"><meta property="og:site_name" content="The Ranchers Guide"><meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(description)}"><meta property="og:url" content="https://theranchersguide.com${route}"><link rel="icon" type="image/png" sizes="32x32" href="/assets/img/favicon-32.png"><link rel="stylesheet" href="/assets/css/style.css?v=20261003-r15"><script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4804883741146501" crossorigin="anonymous"></script><link rel="stylesheet" href="/assets/css/database-browser.css?v=20261221-fields"></head><body><header class="site-header"><nav class="nav-inner" aria-label="${zh ? '主导航' : 'Main navigation'}"><a class="logo" href="${zh ? '/zh/' : '/'}"><span class="logo-mark"><img src="/assets/img/logo.png" alt="" width="34" height="34"></span><span>The Ranchers Guide</span></a><button class="nav-toggle" aria-expanded="false" aria-label="${zh ? '展开导航' : 'Toggle navigation'}">☰</button><ul class="nav-links"><li><a href="${zh ? '/zh/guides/beginners-guide' : '/guides/beginners-guide'}">${zh ? '攻略' : 'Guides'}</a></li><li><a class="active" href="${zh ? '/zh/database' : '/database'}">${zh ? '资料库' : 'Database'}</a></li><li><a href="${zh ? '/zh/map' : '/map'}">${zh ? '地图' : 'Map'}</a></li><li><a href="${zh ? '/zh/problems' : '/problems'}">${zh ? '问题' : 'Problems'}</a></li><li><a href="${zh ? '/zh/search' : '/search'}">${zh ? '搜索' : 'Search'}</a></li></ul></nav></header><main><article class="article database-page animal-detail-page" style="max-width:980px">${renderBody(locale)}</article></main>${renderSiteFooter(locale)}<script src="/assets/js/main.js?v=20261003-r15" defer></script></body></html>`;
  return html.replace(`<li><a href="${zh ? '/zh/search' : '/search'}">${zh ? '搜索' : 'Search'}</a></li></ul>`, `<li><a href="${zh ? '/zh/search' : '/search'}">${zh ? '搜索' : 'Search'}</a></li><li><a href="/research">${zh ? '研究' : 'Research'}</a></li><li><a href="/contribute">${zh ? '投稿' : 'Contribute'}</a></li></ul>`);
}

const outputs = [
  ['database/animals/chicken.html', shell('en')],
  ['zh/database/animals/chicken.html', shell('zh')],
  ['database/animals/livestock.html', shell('en', 'livestock')],
  ['zh/database/animals/livestock.html', shell('zh', 'livestock')],
];
let failed = false;
for (const [relative, expected] of outputs) {
  const target = path.join(root, relative);
  if (checkOnly) {
    if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== expected) {
      console.error(`FAIL: ${relative} is missing or out of sync. Re-run node scripts/build-animal-entries.cjs`);
      failed = true;
    }
  } else {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, expected);
  }
}
if (failed) process.exit(1);
console.log(`${checkOnly ? 'PASS' : 'Wrote'}: bilingual chicken detail routes from data/animals.json.`);
