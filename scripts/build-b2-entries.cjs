/* Build the first B2 bilingual task/material entries from the existing source records. */
const fs = require('node:fs');
const path = require('node:path');
const { renderSiteFooter } = require('./render-site-footer.cjs');

const root = path.resolve(__dirname, '..');
const config = require('../data/b2-entry-pages.json');
const questsData = require('../data/quests.json');
const materialsData = require('../data/materials.json');
const resourceData = require('../data/build-resources.json');
const buildingEntries = require('../data/building-entries.json');
const shops = require('../data/build-shops.json');
const recipeData = require('../data/build-recipes.json');
const miscItems = require('../data/build-misc-items.json');
const dialogueScenes = require('../data/dialogue-scenes.json');
const materials = materialsData.materials;
const quests = questsData.quests;
const routeContract = questsData.routeContract?.entries || [];
const materialRoutes = {
  ressource_wood: 'wood-log',
  ressource_rock_simple: 'stone',
  ressource_straw: 'hay',
  ressource_coal: 'charcoal',
  ressource_zerkonite: 'zirconite',
};
const recipes = recipeData.recipes || [];
const sceneNpcIds = new Set((dialogueScenes.scenes || []).map(scene => scene && scene.npcId).filter(Boolean));
const esc = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const prefixFor = locale => locale === 'zh' ? '/zh' : '';
const copy = (locale, en, zh) => locale === 'zh' ? zh : en;

function localizeRoute(route, locale) {
  if (locale !== 'zh') return route;
  if (route === '/community') return '/zh/community';
  if (route.startsWith('/database/') || route.startsWith('/guides/') || route.startsWith('/map')) return `/zh${route}`;
  return route;
}

function sourceHtml(data, ids, locale) {
  return ids.map(id => {
    const source = data.sources[id];
    if (!source) throw new Error(`Missing source ${id}`);
    const label = esc(source.title);
    return source.url ? `<a href="${esc(source.url)}" rel="noopener noreferrer">${label}</a>` : `<span>${label} · ${locale === 'zh' ? '本地留档' : 'local archive'}</span>`;
  }).join(' · ');
}

function evidenceClass(fact) {
  if (fact.validity === 'historical') return 'historical';
  if (fact.evidenceLevel === 'official') return 'evidence-official';
  if (fact.evidenceLevel === 'video-observed') return 'evidence-video';
  if (fact.evidenceLevel === 'community-confirmed') return 'evidence-corroborated';
  return 'evidence-lead';
}

function evidenceLabel(fact, locale) {
  const labels = {
    '/guides/beginners-guide': ['Beginner route', '新手路线'],
    '/guides/money-making#cashin': ['Cash-In route', 'Cash-In 路线'],
    '/guides/money-making': ['Money-making guide', '收入指南'],
    '/guides/electricity-power#two-paths': ['Electricity guide', '电力攻略'],
    '/guides/electricity-power#solar-quest': ['Solar objective', '太阳能板目标'],
    '/guides/building-construction': ['Building guide', '建造指南'],
    '/guides/crafting-guide#recipe-red_tent': ['Red Tent recipe', '红色帐篷配方'],
    '/guides/crafting-guide#recipes-tools': ['Tool recipes', '工具配方'],
    '/problems/vehicle-recovery': ['Vehicle recovery', '车辆找回'],
    '/guides/roof-quest-stuck#flow': ['Roof objective flow', '屋顶目标排查'],
    '/problems/failed-quest-replay': ['Quest recovery', '任务恢复'],
    '/guides/vehicles-transport': ['Vehicles & transport', '交通与车辆'],
    '/guides/animal-guide#getting': ['Animal guide', '动物攻略'],
    '/tools/chicken-troubleshooter': ['Chicken troubleshooter', '鸡排查器'],
    '/guides/gigi-large-egg-quest': ['Large-egg route', '大鸡蛋路线'],
    '/guides/police-wanted-levels': ['Wanted-level guide', '警星攻略'],
    '/database/materials#charcoal': ['Charcoal details', '木炭资料'],
    '/database/animals#chicken': ['Chicken evidence', '鸡的证据条目'],
    '/database/animals#cow': ['Cow evidence', '牛的证据条目'],
    official: ['Official', '官方'],
    'video-observed': ['Video-observed', '视频观测'],
    'community-confirmed': ['Community-confirmed', '社区互证'],
    'unverified-lead': ['Single-source lead', '单一线索'],
    'build-observed': ['Game-build configuration', '游戏构建配置'],
  };
  return labels[fact.evidenceLevel]?.[locale === 'zh' ? 1 : 0] || fact.evidenceLevel;
}

function nav(locale) {
  const zh = locale === 'zh';
  const links = zh
    ? [['/zh/guides/beginners-guide', '攻略'], ['/zh/database', '资料库'], ['/zh/map', '地图'], ['/zh/problems', '问题'], ['/research', '研究'], ['/zh/search', '搜索'], ['/contribute', '投稿']]
    : [['/guides/beginners-guide', 'Guides'], ['/database', 'Database'], ['/map', 'Map'], ['/problems', 'Problems'], ['/research', 'Research'], ['/search', 'Search'], ['/contribute', 'Contribute']];
  return links.map(([href, label]) => `<li><a href="${href}">${label}</a></li>`).join('');
}

function shell(locale, route, title, description, body) {
  const zh = locale === 'zh';
  const canonical = `https://theranchersguide.com${route}`;
  const alternate = zh ? route.replace(/^\/zh/, '') : `/zh${route}`;
  const normalized = body;
  return `<!DOCTYPE html>
<!-- GENERATED by scripts/build-b2-entries.cjs from data/quests.json and data/materials.json — do not edit directly. -->
<html lang="${zh ? 'zh-CN' : 'en'}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title><meta name="description" content="${esc(description)}"><link rel="canonical" href="${canonical}"><link rel="alternate" hreflang="en" href="https://theranchersguide.com${zh ? alternate : route}"><link rel="alternate" hreflang="zh-CN" href="https://theranchersguide.com${zh ? route : alternate}"><link rel="alternate" hreflang="x-default" href="https://theranchersguide.com${zh ? alternate : route}"><meta property="og:type" content="website"><meta property="og:site_name" content="The Ranchers Guide"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${canonical}"><link rel="icon" type="image/png" sizes="32x32" href="/assets/img/favicon-32.png"><link rel="stylesheet" href="/assets/css/style.css?v=20261003-r15"><link rel="stylesheet" href="/assets/css/database-browser.css?v=20261221-answers"><script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4804883741146501" crossorigin="anonymous"></script></head><body class="database-surface">
<header class="site-header"><nav class="nav-inner" aria-label="${zh ? '主导航' : 'Main navigation'}"><a class="logo" href="${zh ? '/zh/' : '/'}"><span class="logo-mark"><img src="/assets/img/logo.png" alt="" width="34" height="34"></span><span>The Ranchers Guide</span></a><button class="nav-toggle" aria-expanded="false" aria-label="${zh ? '打开导航' : 'Toggle navigation'}">☰</button><ul class="nav-links">${nav(locale)}</ul></nav></header>
<main><article class="article database-page b2-entry-page" style="max-width: 980px">${normalized}</article></main>${renderSiteFooter(locale)}<script src="/assets/js/main.js?v=20261003-r15" defer></script></body></html>`;
}

function relatedLinks(routes, locale) {
  const labels = {
    '/guides/beginners-guide': ['Beginner route', '新手路线'],
    '/guides/money-making#cashin': ['Cash-In route', 'Cash-In 路线'],
    '/guides/money-making': ['Money-making guide', '收入指南'],
    '/guides/electricity-power#two-paths': ['Electricity guide', '电力攻略'],
    '/guides/electricity-power#solar-quest': ['Solar objective', '太阳能板目标'],
    '/guides/building-construction': ['Building guide', '建造指南'],
    '/guides/crafting-guide#recipe-red_tent': ['Red Tent recipe', '红色帐篷配方'],
    '/guides/crafting-guide#recipes-tools': ['Tool recipes', '工具配方'],
    '/problems/vehicle-recovery': ['Vehicle recovery', '车辆找回'],
    '/guides/roof-quest-stuck#flow': ['Roof objective flow', '屋顶目标排查'],
    '/problems/failed-quest-replay': ['Failed quest recovery', '失败任务恢复'],
    '/guides/vehicles-transport': ['Vehicles & transport', '交通与车辆'],
    '/guides/animal-guide#getting': ['Animal guide', '动物攻略'],
    '/tools/chicken-troubleshooter': ['Chicken troubleshooter', '鸡排查器'],
    '/guides/gigi-large-egg-quest': ['Gigi large-egg route', 'Gigi 大鸡蛋路线'],
    '/guides/police-wanted-levels': ['Wanted-level guide', '警星攻略'],
    '/database/materials#charcoal': ['Charcoal details', '木炭资料'],
    '/database/materials/charcoal': ['Charcoal entry', '木炭词条'],
    '/database/materials/wood-log': ['Wood Log entry', '原木词条'],
    '/database/quests/coal-delivery-dialogue': ['Coal delivery dialogue', '木炭交付对话'],
    '/database/npcs/meriam': ['Meriam NPC entry', 'Meriam 人物词条'],
    '/map#city-hall': ['City Hall map', '市政厅地图'],
    '/database/animals#chicken': ['Chicken evidence', '鸡的证据条目'],
    '/database/animals#cow': ['Cow evidence', '牛的证据条目'],
    '/guides/farming-fields': ['Planting & watering', '播种与浇水'],
    '/guides/crafting-guide#recipe-prop_Scarecrow_00': ['Scarecrow materials', '稻草人材料'],
    '/guides/crafting-guide': ['Crafting guide', '制作指南'],
    '/community': ['Community Radar', '社区雷达'],
    '/guides/building-construction#materials': ['Building materials', '建造材料'],
    '/guides/resources-and-materials': ['Resources guide', '资源材料指南'],
    '/guides/animal-guide#feeding': ['Chicken feeding', '鸡的喂养'],
    '/database/animals#chicken': ['Chicken evidence', '鸡的证据条目'],
    '/database/quests#seeds-of-success': ['Quest record', '任务记录'],
  };
  return routes.map(route => {
    const label = labels[route] || [route, route];
    return `<a class="btn btn-outline btn-compact" href="${localizeRoute(route, locale)}">${esc(label[locale === 'zh' ? 1 : 0])}</a>`;
  }).join('');
}

function recipeIdsFor(record) {
  return (record.relatedRoutes || []).map(route => {
    const match = route.match(/\/guides\/crafting-guide#recipe-(.+)$/);
    return match ? match[1] : null;
  }).filter(Boolean);
}

function questMaterialLinks(record, locale) {
  const zh = locale === 'zh';
  const prefix = prefixFor(locale);
  const rows = [];
  for (const recipeId of recipeIdsFor(record)) {
    const recipe = recipes.find(item => item.id === recipeId);
    if (!recipe) continue;
    for (const line of recipe.materials || []) {
      const route = materialRoutes[line.id];
      const material = route && materials.find(item => item.id === route);
      if (!material) continue;
      rows.push(`<li><a href="${prefix}/database/materials/${route}#${route}">${esc(zh ? material.zhName.replace(` ${material.name}`, '') : material.name)}</a> × ${line.quantity} <span class="database-browse-note">(${esc(zh ? recipe.zhName : recipe.name)})</span></li>`);
    }
  }
  if (!rows.length) return '';
  return `<div class="entity-related quest-material-links"><h2>${zh ? '关联配方材料' : 'Materials in the linked recipe'}</h2><ul class="evidence-list">${rows.join('')}</ul><p class="database-browse-note">${zh ? '这是现有配方的材料清单，不等同于任务交付数量。' : 'This is the existing recipe material list, not a quest delivery quantity.'}</p></div>`;
}

function routePositionHtml(record, locale) {
  const zh = locale === 'zh';
  const position = routeContract.find(entry => entry.questId === record.id);
  if (!position) throw new Error(`Missing route contract for ${record.id}`);
  const label = id => {
    const target = quests.find(item => item.id === id);
    return target ? (zh ? target.zhName : target.name) : id;
  };
  const before = position.before?.length ? position.before.map(id => `<a href="${zh ? '/zh' : ''}/database/quests/${id}">${esc(label(id))}</a>`).join(zh ? '、' : ', ') : (zh ? '暂无记录' : 'Unknown');
  const followUp = position.followUp
    ? (zh
      ? position.type === 'story-endpoint'
        ? '这是当前已记录的剧情终点；未保留已实现的后续任务。'
        : position.type === 'dialogue-defined'
          ? '触发与可用性仍未知。'
          : /follow-up call/i.test(position.followUp)
            ? '等下一通电话。'
            : /follow-up message/i.test(position.followUp)
              ? '查看新消息。'
              : (position.zhRelation || '后续动作的具体语义仍未知。')
      : position.followUp)
    : (zh ? '尚未记录具名后续任务。' : 'No named successor is recorded.');
  const after = position.after?.length ? position.after.map(id => `<a href="${zh ? '/zh' : ''}/database/quests/${id}">${esc(label(id))}</a>`).join(zh ? '、' : ', ') : followUp;
  return `<div class="quest-route-position" data-quest-route-position="${esc(record.id)}"><h2>${zh ? '任务顺序' : 'Quest order'}</h2><dl><div><dt>${zh ? '之前' : 'Before'}</dt><dd>${before}</dd></div><div><dt>${zh ? '之后' : 'After'}</dt><dd>${after}</dd></div></dl><p>${esc(zh ? position.zhRelation : position.relation)}</p></div>`;
}

function questRelationsHtml(record, locale) {
  const zh = locale === 'zh';
  const links = (record.relations || []).map(relation => {
    const target = relation.target || {};
    const prefix = zh ? '/zh' : '';
    const href = target.type === 'npc'
      ? `${prefix}/database/npcs${sceneNpcIds.has(target.id) ? `/${esc(target.id)}` : `#${esc(target.id)}`}`
      : target.type === 'location'
        ? `${prefix}/map#${esc(target.id)}`
        : null;
    if (!href) return '';
    const labels = {
      victor: ['Victor', 'Victor'],
      'city-hall': ['City Hall', '市政厅'],
      'bykii-terminal': ['Bykii terminal', 'Bykii 终端'],
    };
    const label = labels[target.id]?.[zh ? 1 : 0] || target.id;
    const relationLabel = relation.predicate === 'involves-npc'
      ? (zh ? '关联人物' : 'NPC')
      : (zh ? '地图位置' : 'Map location');
    return `<a class="btn btn-outline btn-compact" href="${href}">${relationLabel}: ${esc(label)}</a>`;
  }).filter(Boolean).join('');
  return links ? `<div class="entity-related quest-entity-relations"><strong>${zh ? '关联人物与地图' : 'People and map links'}</strong><div>${links}</div></div>` : '';
}

function questFlowHtml(record, locale) {
  const zh = locale === 'zh';
  const flow = record.buildGuide?.flow;
  if (!flow) return '';
  const labels = {
    'player-death': zh ? '玩家死亡' : 'Player death',
    'player-imprisonment': zh ? '玩家入狱' : 'Player imprisonment',
    'quest-actor-death': zh ? '任务 NPC 死亡' : 'Quest actor death',
    'quest-vehicle-destroyed': zh ? '任务车辆损坏' : 'Quest vehicle destroyed',
    'game-time-threshold': zh ? `游戏时间达到配置阈值 ${flow.gameTimeThreshold}` : `Game time reaches configured threshold ${flow.gameTimeThreshold}`,
  };
  const failures = flow.failureTriggers?.length ? flow.failureTriggers.map(item => labels[item] || item).join(zh ? '、' : ', ') : '';
  const afterFailure = flow.failureContinuation === 'restart-current'
    ? (zh ? '重新启动当前任务' : 'Restarts the current quest')
    : flow.failureContinuation === 'follow-up-call'
      ? (zh ? '等下一通电话' : 'Wait for the next phone call')
      : '';
  // Named next quests are already linked in the route section.
  const success = flow.successContinuation?.type === 'message'
      ? (zh ? '查看新消息' : 'Check your messages')
      : flow.successContinuation?.type === 'follow-up-call'
        ? (zh ? '等下一通电话' : 'Wait for the next phone call')
        : '';
  if (!failures && !afterFailure && !success) return '';
  return `<div class="quest-route-flow" data-quest-route-flow="${esc(record.id)}"><h2>${zh ? '失败、恢复与后续' : 'Failure, recovery and continuation'}</h2><dl>${failures ? `<div><dt>${zh ? '失败触发' : 'Failure trigger'}</dt><dd>${esc(failures)}</dd></div>` : ''}${afterFailure ? `<div><dt>${zh ? '失败后' : 'How to recover after failure'}</dt><dd>${esc(afterFailure)}</dd></div>` : ''}${success ? `<div><dt>${zh ? "完成后" : "After success"}</dt><dd>${success}</dd></div>` : ""}</dl></div>`;
}

function questPage(locale, record) {
  const zh = locale === 'zh';
  const prefix = prefixFor(locale);
  const guide = record.buildGuide;
  const name = zh ? guide.zhName : guide.name;
  const issue = config.questHelp?.[record.id];
  const help = issue?.[zh ? 'zh' : 'en'];
  const heading = help?.title || name;
  const actions = help ? `<ul class="evidence-list">${help.checks.map(([state,action]) => `<li><strong>${esc(state)}</strong> · ${esc(action)}</li>`).join('')}</ul>
<p>${esc(help.fallback)} <a href="${esc(issue.report)}">${zh ? '玩家原帖' : 'Player report'}</a> · <a href="${prefix}/contact">${zh ? '反馈' : 'Report an issue'}</a></p>` : '';
  const stepRecords = guide.steps.length ? guide.steps : guide.notes.slice(0, 1);
  const noteRecords = guide.steps.length ? guide.notes : guide.notes.slice(1);
  const steps = stepRecords.map(step => `<li>${esc(zh ? step.zhText : step.text)}</li>`).join('');
  const notes = noteRecords.map(note => `<li>${esc(zh ? note.zhText : note.text)}</li>`).join('');
  const facts = record.facts.map(fact => `<li${fact.validity === 'historical' ? ' class="fact-historical"' : ''}><p>${esc(zh ? fact.zhText : fact.text)} <span class="tag ${evidenceClass(fact)}">${evidenceLabel(fact, locale)}</span></p><p class="fact-source"><strong>${zh ? '来源' : 'Source'}:</strong> ${sourceHtml(questsData, fact.sourceIds, locale)} · <strong>${zh ? '版本' : 'Build'}:</strong> ${esc(fact.build || 'not specified')}</p></li>`).join('');
  const configuredRewardActions = guide.configuredRewardActions || [];
  const configuredRewards = guide.configuredRewards || [];
  const rarityLabels = { Bronze: zh ? '铜级' : 'Bronze', Silver: zh ? '银级' : 'Silver', Gold: zh ? '金级' : 'Gold' };
  const rewardActionItems = configuredRewardActions.map((action, index) => {
    const grants = action.grants.map(grant => grant.currency
      ? `${Number(grant.currency).toLocaleString('en-US')} C`
      : `${esc(zh ? grant.zhName : grant.name)} × ${grant.quantity}${grant.rarity ? ` · ${esc(rarityLabels[grant.rarity] || grant.rarity)}` : ''}`).join(zh ? '；' : '; ');
    return `<li data-configured-reward-action="${esc(action.sourceNode || index + 1)}"><strong>${esc(zh ? action.zhTriggerText : action.triggerText)}：</strong> ${grants}</li>`;
  }).join('');
  const currencyItems = configuredRewards.map(reward => `<li><strong>${esc(reward.choice || (zh ? '完成' : 'Completion'))}：</strong> ${Number(reward.currency).toLocaleString('en-US')} C</li>`).join('');
  const rewardHtml = configuredRewardActions.length || configuredRewards.length
    ? `<details class="quest-configured-rewards"><summary>${zh ? '任务奖励' : 'Quest rewards'}</summary><ul class="evidence-list">${rewardActionItems || currencyItems}</ul></details>`
    : '';
  const questVehicle = miscItems.questItems?.find(item => item.relatedQuestId === record.id);
  const questVehicleHtml = questVehicle ? `<aside class="recipe-note" id="quest-vehicle-victor-old-car" data-quest-vehicle-id="${esc(questVehicle.id)}"><strong>${zh ? '任务车辆：' : 'Quest vehicle: '}${esc(zh ? questVehicle.zhName : questVehicle.name)}</strong><p>${zh ? '该名称来自独立 Misc 构建定义，不属于通用车辆目录。I2 说明栏为空，物品标志也不证明当前可驾驶、性能、修理价格或任务奖励。' : 'This name comes from a separate Misc build definition and is not one of the general vehicle catalogue records. Its I2 description slot is empty, and its item flags do not establish current drivability, performance, a repair price or a quest reward.'}</p><a href="${prefix}/guides/vehicles-transport#quest-vehicle-victor-old-car">${zh ? '在车辆指南中查看' : 'Open the vehicle guide'} →</a></aside>` : '';
  const body = `<nav class="breadcrumb" aria-label="${zh ? '面包屑' : 'Breadcrumb'}"><a href="${prefix}/">${zh ? '首页' : 'Home'}</a> / <a href="${prefix}/database">${zh ? '资料库' : 'Database'}</a> / <a href="${prefix}/database/quests">${zh ? '任务' : 'Quests'}</a> / ${esc(name)}</nav>
<h1>${esc(heading)}</h1><section class="evidence-ledger entity-profile" id="${record.id}" data-search-entry data-search-title="${esc(heading)}" data-search-aliases="${esc(`${record.name}|${record.zhName}`)}" data-search-status="${zh ? '任务独立词条' : 'Standalone quest entry'}" data-search-tags="${esc(`${record.searchTags} ${record.zhSearchTags}`)}"><p class="lead">${esc(help?.intro || (zh ? record.zhSummary : record.summary))}</p>${actions}
<h2>${zh ? '任务步骤' : 'Walkthrough'}</h2><ol class="evidence-list">${steps}</ol>${notes ? `<h2>${zh ? '卡关排查' : 'If you get stuck'}</h2><ul class="evidence-list">${notes}</ul>` : ''}${questFlowHtml(record, locale)}${rewardHtml}
${questVehicleHtml}${questRelationsHtml(record, locale)}${questMaterialLinks(record, locale)}${routePositionHtml(record, locale)}<details class="quest-evidence-ledger"><summary>${zh ? '版本与来源' : 'Version and sources'}</summary><p>${esc(name)} · ${zh ? '任务配置' : 'Quest data'} ${esc(guide.build)}</p><ul class="evidence-list">${facts}</ul></details>
<div class="entity-related"><strong>${zh ? '相关攻略与下一步' : 'Related guides and next steps'}</strong><div>${relatedLinks(record.relatedRoutes || [], locale)}<a class="btn btn-outline btn-compact" href="${prefix}/database/quests#${record.id}">${zh ? '任务目录' : 'Quest list'}</a></div></div></section>`;
  return shell(locale, `${prefix}/database/quests/${record.id}`, `The Ranchers ${heading}`, help?.description || copy(locale, `${name}: quick answer, steps & recovery`, `${name}：快速答案、步骤与恢复`), body);
}

function materialObjectiveLinks(material, locale) {
  const zh = locale === 'zh';
  const prefix = prefixFor(locale);
  const patterns = {
    stone: /\bStones?\b/i,
    'wood-log': /\bWood Logs?\b/i,
    hay: /\bHay\b/i,
    charcoal: /\bCharcoal\b/i,
    zirconite: /\b(?:Zirconite|Zerkonite)\b/i,
  };
  const rows = questRecords.flatMap(record => {
    const matchingSteps = record.buildGuide.steps.filter(step => patterns[material.id]?.test(step.text));
    if (!matchingSteps.length) return [];
    const objectives = matchingSteps.map(step => {
      const count = step.text.match(/^(?:Have at least|Collect|Bring at least) (\d+) /)?.[1];
      if (record.id === 'drop-and-earn') return zh ? '把原木和石头放进 CashIn 箱' : 'Put logs and stones in the CashIn chest';
      if (count && record.id === 'axe-pick-and-welcome') return zh ? '背包持有 × ' + count : 'Keep in inventory × ' + count;
      if (count && record.id === 'chicken-coop-mission') return zh ? '收集 × ' + count : 'Gather × ' + count;
      if (count && record.id === 'coal-delivery-dialogue') return zh ? '交付 × ' + count : 'Hand over × ' + count;
      return zh ? step.zhText : step.text;
    });
    return [`<li><a href="${prefix}/database/quests/${record.id}">${esc(zh ? record.buildGuide.zhName : record.buildGuide.name)}</a><span>${esc(objectives.join(zh ? '、' : ', '))}</span></li>`];
  });
  return rows.length ? `<h2>${zh ? '任务用量' : 'Quest requirements'}</h2><ul class="material-needs">${rows.join('')}</ul>` : '';
}

function materialPage(locale, material) {
  const zh = locale === 'zh';
  const prefix = prefixFor(locale);
  const nativeName = zh ? material.zhName.replace(` ${material.name}`, '') : material.name;
  const native = resourceData.items.find(item => item.materialId === material.id);
  const guide = material.playerGuide;
  if (!guide) throw new Error(`Standalone material ${material.id} needs its own playerGuide record`);
  const aliases = [material.name, material.zhName, native?.name, native?.zhName, material.searchTitle, material.zhSearchTitle].filter(Boolean).join('|');
  const facts = material.facts.map(fact => `<li${fact.validity === 'historical' ? ' class="fact-historical"' : ''}><p>${esc(zh ? fact.zhText : fact.text)} <span class="tag ${evidenceClass(fact)}">${evidenceLabel(fact, locale)}</span></p><p class="fact-source"><strong>${zh ? '来源' : 'Source'}:</strong> ${sourceHtml(materialsData, fact.sourceIds, locale)} · <strong>${zh ? '版本' : 'Build'}:</strong> ${esc(fact.build || 'not specified')}</p></li>`).join('');
  const guideText = key => guide[key].map(item => esc(zh ? item.zhText : item.text)).join(zh ? '' : ' ');
  const uses = [];
  for (const entry of buildingEntries.entries) {
    const offer = shops.offers.find(item => item.id === entry.offerId);
    const line = offer?.materials.find(item => materialRoutes[item.id] === material.id);
    if (line) uses.push(`<li><a href="${prefix}/database/buildings/${entry.id}">${zh ? '鸡舍' : 'Coop'}</a> × ${line.quantity} ${zh ? '（商店）' : '(shop)'}</li>`);
  }
  const questUses = [];
  for (const record of questRecords) {
    for (const recipeId of recipeIdsFor(record)) {
      const recipe = recipes.find(item => item.id === recipeId);
      const line = recipe?.materials.find(item => materialRoutes[item.id] === material.id);
      if (line) questUses.push(`<li><a href="${prefix}/database/quests/${record.id}">${esc(zh ? record.zhName : record.name)}</a> · ${esc(zh ? recipe.zhName : recipe.name)} · ${esc(nativeName)} × ${line.quantity}</li>`);
    }
  }
  const related = relatedLinks(material.relatedRoutes || [], locale);
  const body = `<nav class="breadcrumb" aria-label="${zh ? '面包屑' : 'Breadcrumb'}"><a href="${prefix}/">${zh ? '首页' : 'Home'}</a> / <a href="${prefix}/database">${zh ? '资料库' : 'Database'}</a> / <a href="${prefix}/database/materials">${zh ? '材料' : 'Materials'}</a> / ${esc(nativeName)}</nav>
<h1>${esc(nativeName)}</h1><section class="evidence-ledger material-profile" id="${material.id}" data-search-entry data-search-title="${esc(nativeName)}" data-search-aliases="${esc(aliases)}" data-search-status="${zh ? '材料独立词条' : 'Standalone material entry'}" data-search-tags="${esc(`${material.searchTags} ${material.zhSearchTags}`)}">
<p class="lead">${guideText('acquisition')}</p><p>${guideText('locations')}</p><p>${guideText('nextSteps')}</p>${materialObjectiveLinks(material, locale)}${questUses.length ? `<h3>${zh ? '相关任务配方' : 'Linked quest recipes'}</h3><ul class="evidence-list">${questUses.join('')}</ul><p class="database-browse-note">${zh ? '数量按每次制作计算。' : 'Quantities per craft.'}</p>` : ''}${uses.length ? `<h3>${zh ? '建造用量' : 'Building requirements'}</h3><ul class="evidence-list">${uses.join('')}</ul>` : ''}<details class="material-evidence-ledger"><summary>${zh ? '资料来源' : 'Sources'}</summary><ul class="evidence-list">${facts}</ul></details><div class="entity-related"><strong>${zh ? '相关攻略' : 'Related guides'}</strong><div>${related}<a class="btn btn-outline btn-compact" href="${prefix}/database/materials#${material.id}">${zh ? '材料目录' : 'Material list'}</a></div></div></section>`;
  return shell(locale, `${prefix}/database/materials/${material.id}`, `The Ranchers ${nativeName}`, copy(locale, `${nativeName}: how to get it, uses & next steps`, `${nativeName}：获取地点、用途与下一步`), body);
}

const questRecords = config.quests.map(id => quests.find(record => record.id === id));
const materialRecords = config.materials.map(id => materials.find(record => record.id === id));
if (questRecords.some(record => !record) || materialRecords.some(record => !record)) throw new Error('B2 entry config references a missing source record');
let failed = false;
for (const locale of ['en', 'zh']) {
  const prefix = prefixFor(locale);
  for (const record of questRecords) {
    const file = path.join(root, locale === 'zh' ? 'zh' : '', 'database', 'quests', `${record.id}.html`);
    const content = questPage(locale, record);
    if (process.argv.includes('--check')) {
      if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== content) { console.error(`FAIL: ${file} is out of sync`); failed = true; }
    } else { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, content); }
  }
  for (const record of materialRecords) {
    const file = path.join(root, locale === 'zh' ? 'zh' : '', 'database', 'materials', `${record.id}.html`);
    const content = materialPage(locale, record);
    if (process.argv.includes('--check')) {
      if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== content) { console.error(`FAIL: ${file} is out of sync`); failed = true; }
    } else { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, content); }
  }
}
if (failed) process.exit(1);
console.log(`PASS: generated ${questRecords.length} quest and ${materialRecords.length} material B2 entries in English and Chinese.`);
