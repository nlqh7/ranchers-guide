const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const sourceData = JSON.parse(fs.readFileSync(path.join(root, "data", "community.json"), "utf8"));
const materialSources = JSON.parse(fs.readFileSync(path.join(root, "data", "materials.json"), "utf8")).sources;
const animalSources = JSON.parse(fs.readFileSync(path.join(root, "data", "animals.json"), "utf8")).sources;
const npcSources = JSON.parse(fs.readFileSync(path.join(root, "data", "npcs.json"), "utf8")).sources;
const officialUpdates = JSON.parse(fs.readFileSync(path.join(root, "data", "updates.json"), "utf8")).updates;
for (const entry of sourceData.sources) {
  if (entry.mergedInto && !sourceData.sources.some(target => target.id === entry.mergedInto && !target.mergedInto)) throw new Error(`Invalid community merge target: ${entry.id}`);
  if (entry.answer?.sourceLinks?.some(source => !/^https:\/\//.test(source.url) || !source.label || !source.labelZh)) throw new Error(`Invalid answer source link: ${entry.id}`);
}
const data = { ...sourceData, sources: sourceData.sources.filter(entry => !entry.mergedInto) };

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function externalLink(url, label) {
  return `<a class="btn btn-outline btn-compact" href="${escapeHtml(url)}" rel="noopener noreferrer">${escapeHtml(label)}</a>`;
}

function releaseCheck(zh) {
  const r = data.releaseCheck;
  if (!r) return '';
  return `<p class="community-release-check"><strong>${zh ? '版本动态' : 'Release status'}</strong> · ${escapeHtml(r.checkedAt)}${zh ? '：最近正式公告仍为' : ': Latest release announcement remains'} <strong>${escapeHtml(r.version)}</strong>${zh ? '（' : ' ('}${escapeHtml(r.releasedAt)}${zh ? '）。冬季大更新尚未公布具体月份。' : '). The planned winter content update has no announced month.'} <a href="${escapeHtml(r.url)}" rel="noopener noreferrer">${zh ? '官方公告' : 'Official announcements'}</a> · <a href="${zh ? '/zh' : ''}/community#sinking-after-exiting-car">${zh ? '下车陷地跟进' : 'Terrain-report follow-up'}</a></p>`;
}

function routeFor(route, zh) {
  if (!zh || !route) return route;
  if (route === "/guides/release-time-checklist#roadmap") return "/zh/updates#roadmap-reading";
  if (route === "/database/animals#chicken-selling") return "/zh/database/animals#chicken";
  if (route === "/community") return "/zh/community";
  if (route === "/map") return "/zh/map";
  if (route === "/database") return "/zh/database";
  if (route.startsWith("/database/")) return `/zh${route}`;
  if (route.startsWith("/guides/")) return `/zh${route}`;
  if (route.startsWith("/problems/")) return `/zh${route}`;
  if (route === "/problems") return "/zh/problems";
  if (route.startsWith("/tools/")) return `/zh${route}`;
  if (route === "/updates") return "/zh/updates";
  if (route.startsWith("/updates/")) return `/zh${route}`;
  return route;
}

function sourceAction(entry, zh) {
  return /\/discussions\/?$/.test(entry.url)
    ? (zh ? "打开讨论区" : "Open discussions")
    : (zh ? "查看原讨论" : "View original");
}

function renderExternalResourceCard(resource, zh) {
  const title = zh ? resource.titleZh : resource.title;
  const description = zh ? resource.descriptionZh : resource.description;
  const status = zh ? resource.statusZh : resource.status;
  const action = zh ? resource.actionZh : resource.action;
  const kindLabel = zh ? { official: "官方", community: "玩家线索", asset: "素材参考" }[resource.kind] : { official: "Official", community: "Community lead", asset: "Asset reference" }[resource.kind];
  const kindClass = resource.kind === "official" ? "evidence-official" : resource.kind === "asset" ? "evidence-lead" : "evidence-corroborated";
  return `<article class="community-reference-card">
    <div class="community-card-top"><span class="evidence-badge ${kindClass}">${escapeHtml(status)}</span><span class="community-card-meta">${escapeHtml(kindLabel)}</span></div>
    <h3>${escapeHtml(title)}</h3>
    <p>${escapeHtml(description)}</p>
    <a class="btn btn-outline btn-compact" href="${escapeHtml(resource.url)}" rel="noopener noreferrer">${escapeHtml(action)} →</a>
  </article>`;
}

function statusLabel(entry, zh) {
  if (entry.status === "official") return zh ? "官方答复" : "Official reply";
  if (entry.status === "reported") return zh ? "玩家报告" : "Reported lead";
  if (entry.status === "question") return zh ? "开放问题" : "Open question";
  return zh ? "社区入口" : "Community hub";
}

function statusClass(entry) {
  if (entry.status === "official") return "evidence-official";
  if (entry.status === "reported") return "evidence-lead";
  if (entry.status === "question") return "evidence-corroborated";
  return "evidence-corroborated";
}

function renderCard(entry, zh) {
  const merged = sourceData.sources.filter(record => record.mergedInto === entry.id);
  const aliases = merged.map(record => `<span class="community-legacy-anchor" id="${escapeHtml(record.id)}" aria-hidden="true"></span>`).join("");
  if (entry.answer) return renderAnswerCard(entry, merged, aliases, zh);
  const title = zh ? entry.titleZh : entry.title;
  const summary = zh ? entry.summaryZh : entry.summary;
  const sourceLabel = zh ? entry.sourceLabelZh : entry.sourceLabel;
  const relatedLabel = zh ? entry.relatedLabelZh : entry.relatedLabel;
  const build = zh ? (entry.buildZh || entry.build || data.build) : (entry.build || data.build);
  const dateLabel = entry.status === "official"
    ? (zh ? "来源日期" : "Source date")
    : (zh ? "最后报告" : "Last reported");
  const additionalSources = (entry.sourceLinks || []).map((source) => externalLink(source.url, zh ? source.labelZh : source.label)).join("");
  return `<article class="community-radar-card" data-community-card data-topic="${escapeHtml(entry.topic)}" data-search-entry data-search-title="${escapeHtml(title)}" data-search-tags="${escapeHtml(entry.topic)} ${escapeHtml(entry.platform)} ${escapeHtml(statusLabel(entry, zh))}" id="${escapeHtml(entry.id)}">
        ${aliases}<div class="community-card-top"><span class="evidence-badge ${statusClass(entry)}">${escapeHtml(statusLabel(entry, zh))}</span><span class="community-card-meta">${escapeHtml(entry.platform)} · ${escapeHtml(dateLabel)}: ${escapeHtml([entry, ...merged].map(record => record.date).sort().at(-1))}</span></div>
        <h3>${escapeHtml(title)}</h3>
        <p>${escapeHtml(summary)}</p>
        <div class="community-card-actions">${externalLink(entry.url, sourceAction(entry, zh))}${additionalSources}${externalLink(routeFor(entry.relatedRoute, zh), relatedLabel)}${entry.relatedEntityRoute && entry.relatedEntityRoute !== entry.relatedRoute ? externalLink(routeFor(entry.relatedEntityRoute, zh), zh ? entry.relatedEntityZh : entry.relatedEntity) : ''}</div>
        <p class="source-note">${escapeHtml(sourceLabel)} · ${escapeHtml(build)}</p>
      </article>`;
}

function renderAnswerCard(entry, merged, aliases, zh) {
  const answer = entry.answer;
  const records = [entry, ...merged];
  const title = zh ? answer.titleZh : answer.title;
  const oldTitles = records.map(record => zh ? record.titleZh : record.title);
  const history = records.map(record => `<li>${escapeHtml(record.date)} — ${escapeHtml(zh ? record.titleZh : record.title)}</li>`).join("");
  const actions = answer.links.map(link => externalLink(routeFor(link.route, zh), zh ? link.labelZh : link.label)).join("");
  if ([answer.evidenceSourceId, answer.animalSourceId, answer.npcSourceId].filter(Boolean).length > 1) throw new Error(`Ambiguous answer source: ${entry.id}`);
  const sourceId = answer.evidenceSourceId || answer.animalSourceId || answer.npcSourceId;
  const evidence = answer.npcSourceId ? npcSources[sourceId] : answer.animalSourceId ? animalSources[sourceId] : sourceId ? materialSources[sourceId] : null;
  if (sourceId && !/^https:\/\//.test(evidence?.url || "")) throw new Error(`Missing answer source: ${sourceId}`);
  const evidenceLabel = zh ? (answer.evidenceLabelZh || "工作人员原答复（未注明版本）") : (answer.evidenceLabel || "Staff answer (build not stated)");
  const evidenceLink = evidence ? externalLink(evidence.url, evidenceLabel) : "";
  const update = answer.officialUpdateId ? officialUpdates.find(item => item.id === answer.officialUpdateId) : null;
  if (answer.officialUpdateId && (!update || update.source?.kind !== "official" || !/^https:\/\//.test(update.source.url))) throw new Error(`Missing official answer update: ${answer.officialUpdateId}`);
  const updateLink = update ? externalLink(update.source.url, zh ? `${update.version} 官方更新` : `${update.version} official update`) : "";
  const originalLinks = [...(answer.sourceLinks || []), ...(entry.sourceLinks || [])].map(source => externalLink(source.url, zh ? source.labelZh : source.label)).join("");
  const status = (zh ? answer.statusLabelZh : answer.statusLabel) || (zh ? "部分已有答案" : "Known routes available");
  return `<article class="community-radar-card community-answer-card" data-community-card data-topic="${escapeHtml(entry.topic)}" data-search-entry data-search-title="${escapeHtml(title)}" data-search-aliases="${escapeHtml(oldTitles.join("|"))}" data-search-text="${escapeHtml((zh ? answer.summaryZh : answer.summary) + " " + (zh ? answer.unresolvedZh : answer.unresolved))}" data-search-status="${escapeHtml(status)}" data-search-tags="${escapeHtml(answer.searchTags || "materials coal charcoal zirconite zerkonite 煤 木炭 锆矿")}" id="${escapeHtml(entry.id)}">
        ${aliases}<div class="community-card-top"><span class="evidence-badge ${statusClass(entry)}">${escapeHtml(status)}</span><span class="community-card-meta">${zh ? "收录日期" : "Scan dates"}: ${records.map(record => escapeHtml(record.date)).join(" / ")}</span></div>
        <h3>${escapeHtml(title)}</h3>
        <p>${escapeHtml(zh ? answer.summaryZh : answer.summary)}</p>
        <div class="community-card-actions">${actions}</div>
        <p>${escapeHtml(zh ? answer.unresolvedZh : answer.unresolved)}</p>
        <details><summary>${zh ? "来源" : "Sources"}</summary>
          <p>${escapeHtml(zh ? answer.historyNoteZh : answer.historyNote)}</p>
          <ul>${history}</ul>
          <div class="community-card-actions">${evidenceLink}${updateLink}${externalLink(entry.url, sourceAction(entry, zh))}${originalLinks}</div>
          <p class="source-note">${zh ? "本条答案整理" : "Answer reviewed"}: ${escapeHtml(answer.reviewedAt)}</p>
        </details>
      </article>`;
}

function renderQuestionBuilder(zh) {
  const copy = zh ? "复制问题" : "Copy question";
  const open = zh ? "打开 Steam 讨论区" : "Open Steam Discussions";
  const send = zh ? "发给本站审核" : "Send for guide review";
  return `<section class="section alt" id="ask" aria-labelledby="ask-title"><div class="container community-builder">
    <div class="section-head"><h2 id="ask-title">${zh ? "报告问题" : "Report a problem"}</h2></div>
    <form class="question-builder" data-question-builder>
      <label>${zh ? "主题" : "Topic"}<select name="topic"><option>${zh ? "作物 / 种子" : "Crops / seeds"}</option><option>${zh ? "动物 / 鸡舍" : "Animals / coop"}</option><option>${zh ? "任务" : "Quest"}</option><option>${zh ? "地图 / 材料" : "Map / materials"}</option><option>${zh ? "联机" : "Co-op"}</option><option>${zh ? "建造" : "Building"}</option></select></label>
<div class="form-pair"><label>${zh ? "版本（不清楚可留空）" : "Build (leave blank if unknown)"}<input name="build" value="" maxlength="30" placeholder="${zh ? "填写游戏里显示的版本" : "As shown in your game"}"></label><label>${zh ? "平台" : "Platform"}<select name="platform"><option>Windows</option><option>Steam Deck</option><option>${zh ? "其他 PC 配置" : "Other PC setup"}</option></select></label></div>
      <label>${zh ? "你看到了什么？" : "What happened?"}<textarea name="observation" rows="3" minlength="10" required placeholder="${zh ? "例如：睡觉后，温室里的草莓没有进入下一阶段。" : "Example: after sleeping, the strawberries in my greenhouse did not advance."}"></textarea></label>
      <label>${zh ? "你已经尝试了什么？" : "What did you try?"}<textarea name="tried" rows="3" minlength="10" required placeholder="${zh ? "写清楚季节、地点、步骤和是否重载。" : "Include season, location, steps and whether you reloaded."}"></textarea></label>
      <div class="question-builder-actions"><button class="btn" type="submit" data-copy-question>${copy}</button><button class="btn btn-outline" type="button" data-open-steam>${open}</button><button class="btn btn-outline" type="button" data-send-report>${send}</button></div>
      <p class="form-status" data-question-status aria-live="polite"></p>
      <label class="question-preview-label">${zh ? "问题预览" : "Question preview"}<textarea class="question-preview" data-question-preview readonly rows="9"></textarea></label>
      <p class="tool-crosslink"><a href="${zh ? "/zh/tools/player-report" : "/tools/player-report"}">${zh ? "需要更完整的复现报告？打开玩家问题整理器 →" : "Need a fuller reproduction report? Open the Player Report Builder →"}</a></p>
    </form>
  </div></section>`;
}

function renderPage(zh) {
  const lang = zh ? "zh-CN" : "en";
  const route = zh ? "/zh/community" : "/community";
  const counterpart = zh ? "/community" : "/zh/community";
  const title = zh ? "社区雷达 | 牧场主指南" : "Community Radar | The Ranchers Guide";
  const description = zh ? "整理 The Ranchers 当前 Steam 讨论：官方答复、开放问题、原帖入口和可复现提问工具。" : "A source-linked radar for current The Ranchers discussions: official replies, open questions, original threads and a reproducible question builder.";
  const labels = zh ? {
    home: "首页", community: "社区雷达", source: "来源入口", live: "最新社区信号", intro: "查找玩家问题与答复，或报告你遇到的问题。", answered: "最新社区信号", follow: "值得继续跟踪的问题", filter: "筛选", all: "全部", count: "条记录", search: "搜索问题、平台或主题", empty: "没有匹配记录，换个词或清除筛选。", external: "其他讨论入口", steam: "Steam 讨论区", news: "Steam 官方新闻", reddit: "Reddit 相关讨论", youtube: "YouTube 搜索", wiki: "官方 Wiki（历史分类参考）", build: `历史资料基线：${data.build}`, updated: `最后更新：${data.updatedAt}`
  } : {
    home: "Home", community: "Community Radar", source: "Source-linked community desk", live: "Latest community signals", intro: "Find player questions and answers, or report a problem.", answered: "Latest community signals", follow: "Questions worth following", filter: "Filter", all: "All", count: "records", search: "Search questions, platforms or topics", empty: "No matching records. Clear a filter or try another word.", external: "Other discussion spaces", steam: "Steam Discussions", news: "Steam official news", reddit: "Related Reddit discussion", youtube: "Search YouTube", wiki: "Official Wiki (historical taxonomy only)", build: `Archived source baseline: ${data.build}`, updated: `Last updated: ${data.updatedAt}`
  };
  const official = data.sources.filter((entry) => entry.status === "official");
  const questions = data.sources.filter((entry) => entry.status === "question");
  const reported = data.sources.filter((entry) => entry.status === "reported");
  const topicOrder = ["farming", "animals", "npcs", "materials", "quests", "bugs", "economy", "building", "general"];
  const topicLabels = zh ? { farming: "种田", animals: "动物", npcs: "NPC", materials: "材料", quests: "任务", bugs: "问题 / Bug", economy: "经济", building: "建造", general: "综合" } : { farming: "Farming", animals: "Animals", npcs: "NPCs", materials: "Materials", quests: "Quests", bugs: "Bugs", economy: "Economy", building: "Building", general: "General" };
  const filterOptions = topicOrder.filter((topic) => data.sources.some((entry) => entry.topic === topic)).map((topic) => `<option value="${topic}">${topicLabels[topic]}</option>`).join("");
  const external = [
    ["https://steamcommunity.com/app/1501310/discussions/", labels.steam],
    ["https://steamcommunity.com/app/1501310/allnews/", labels.news],
    ["https://steamcommunity.com/app/1501310/guides/", zh ? "Steam 玩家指南" : "Steam Community Guides"],
    ["https://www.reddit.com/r/CozyGamers/search/?q=The%20Ranchers&restrict_sr=1", labels.reddit],
    ["https://www.youtube.com/results?search_query=The+Ranchers+game", labels.youtube],
    ["https://wiki.ranchers.game/", labels.wiki],
    ["https://www.ranchers.game/presskit", zh ? "官方 Press Kit" : "Official Press Kit"],
  ];
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title><meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="https://theranchersguide.com${route}">
  <link rel="alternate" hreflang="en" href="https://theranchersguide.com/community"><link rel="alternate" hreflang="zh-CN" href="https://theranchersguide.com/zh/community"><link rel="alternate" hreflang="x-default" href="https://theranchersguide.com/community">
  <meta property="og:type" content="website"><meta property="og:site_name" content="The Ranchers Guide"><meta property="og:title" content="${escapeHtml(title)}"><meta property="og:description" content="${escapeHtml(description)}"><meta property="og:url" content="https://theranchersguide.com${route}"><meta property="og:image" content="https://theranchersguide.com/assets/img/og-cover.jpg">
  <link rel="icon" type="image/png" sizes="32x32" href="/assets/img/favicon-32.png"><link rel="stylesheet" href="/assets/css/style.css?v=20261003-r15"><link rel="stylesheet" href="/assets/css/community-answer.css?v=20261206-copy">

  <script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "CollectionPage", name: title, description, url: `https://theranchersguide.com${route}`, inLanguage: lang })}</script>
</head>
<body>
  <header class="site-header"><nav class="nav-inner" aria-label="Main navigation"><a class="logo" href="${zh ? "/zh/" : "/"}"><span class="logo-mark"><img src="/assets/img/logo.png" alt="" width="34" height="34"></span><span>The Ranchers Guide</span></a><button class="nav-toggle" aria-expanded="false" aria-label="Toggle navigation">☰</button><ul class="nav-links"><li><a href="${zh ? "/zh/guides/beginners-guide" : "/guides/beginners-guide"}">${zh ? "攻略" : "Guides"}</a></li><li><a href="${zh ? "/zh/database" : "/database"}">${zh ? "知识库" : "Database"}</a></li><li><a href="${zh ? "/zh/map" : "/map"}">${zh ? "地图" : "Map"}</a></li><li><a href="${zh ? "/zh/problems" : "/problems"}">${zh ? "问题" : "Problems"}</a></li><li><a href="${zh ? "/zh/search" : "/search"}">${zh ? "搜索" : "Search"}</a></li><li><a class="nav-cta active" href="${route}" aria-current="page">${zh ? "社区" : "Community"}</a></li></ul></nav></header>
  <main>
    <section class="knowledge-hero"><div class="container knowledge-hero-inner"><div><nav class="breadcrumb" aria-label="Breadcrumb"><a href="${zh ? "/zh/" : "/"}">${labels.home}</a> / ${labels.community}</nav><span class="kicker">${zh ? "玩家问题与已有答案" : "Player questions and answers"}</span><h1>${labels.community}</h1><p class="lead">${labels.intro}</p><p class="button-stack"><a class="btn" href="#radar">${zh ? "查看社区信号" : "Browse community signals"}</a><a class="btn btn-outline" href="#ask">${zh ? "报告一个问题" : "Report a problem"}</a></p></div><dl class="coverage-summary"><div><dt>${zh ? "跟踪记录" : "Tracked records"}</dt><dd>${data.sources.length}</dd></div><div><dt>${zh ? "官方答复" : "Official replies"}</dt><dd>${official.length}</dd></div><div><dt>${zh ? "玩家报告" : "Reported leads"}</dt><dd>${reported.length}</dd></div><div><dt>${zh ? "最后收录" : "Collection date"}</dt><dd>${escapeHtml(data.updatedAt)}</dd></div></dl></div></section>
    <section class="section" id="radar"><div class="container"><div class="section-head"><h2>${labels.answered}</h2></div>${releaseCheck(zh)}<div class="community-radar-toolbar"><label class="community-search-label">${labels.search}<input type="search" data-community-query placeholder="${labels.search}"></label><label>${labels.filter}<select data-community-filter><option value="all">${labels.all}</option>${filterOptions}</select></label><span class="community-result-count"><strong data-community-count>${data.sources.length}</strong> ${labels.count}</span></div><div class="community-radar-grid">${data.sources.map((entry) => renderCard(entry, zh)).join("\n")}</div><p class="community-empty" data-community-empty hidden>${labels.empty}</p></div></section>
    ${renderQuestionBuilder(zh)}
    <section class="section alt" id="reference-desk"><div class="container"><div class="section-head"><h2>${zh ? "玩家指南与官方资料" : "Guides and official resources"}</h2></div><div class="community-reference-grid">${data.externalResources.map((resource) => renderExternalResourceCard(resource, zh)).join("\n")}</div></div></section>
    <section class="section"><div class="container"><div><div class="section-head"><h2>${zh ? "参与社区讨论" : "Join the discussion"}</h2></div><div class="external-source-list">${external.map(([url, label]) => externalLink(url, label)).join("")}</div></div><p><a href="${counterpart}">${zh ? "English" : "中文"}</a></p></div></section>
  </main>
  <footer class="site-footer"><div class="container"><div class="footer-grid"><div><h4>The Ranchers Guide</h4><p>${zh ? "The Ranchers 攻略与工具。" : "The Ranchers guides and tools."}</p><p class="disclaimer">${zh ? "不隶属于 RedPilz Studio 或 Trophy Games。" : "Not affiliated with RedPilz Studio or Trophy Games."}</p></div><nav aria-label="Footer help"><h4>${zh ? "帮助" : "Help"}</h4><ul><li><a href="${zh ? "/zh/guides/beginners-guide" : "/guides/beginners-guide"}">${zh ? "攻略" : "Guides"}</a></li><li><a href="${zh ? "/zh/map" : "/map"}">${zh ? "地图" : "Map"}</a></li><li><a href="${zh ? "/zh/problems" : "/problems"}">${zh ? "问题排查" : "Problems"}</a></li></ul></nav><nav aria-label="Footer site"><h4>${zh ? "站点" : "Site"}</h4><ul><li><a href="${zh ? "/zh/search" : "/search"}">${zh ? "搜索" : "Search"}</a></li><li><a href="/contribute">${zh ? "投稿" : "Contribute"}</a></li><li><a href="/research">${zh ? "研究队列" : "Research"}</a></li><li><a href="${zh ? "/zh/about" : "/about"}">${zh ? "关于" : "About"}</a></li><li><a href="${zh ? "/zh/contact" : "/contact"}">${zh ? "联系" : "Contact"}</a></li><li><a href="${zh ? "/zh/privacy" : "/privacy"}">${zh ? "隐私" : "Privacy"}</a></li>${zh ? '<li><a href="/zh/terms">服务条款</a></li>' : '<li><a href="/terms">Terms</a></li>'}</ul></nav></div><div class="footer-bottom"><span>&copy; <span data-year></span> The Ranchers Guide</span></div></div></footer>
<script src="/assets/js/main.js?v=20261003-r15" defer></script><script src="/assets/js/community.js?v=20261023-feedback1" defer></script>
</body></html>`;
}

const outputs = [
  ["community.html", renderPage(false)],
  ["zh/community.html", renderPage(true)],
];
for (const [relative, content] of outputs) {
  const target = path.join(root, relative);
  if (process.argv.includes("--check")) {
    if (!fs.existsSync(target) || fs.readFileSync(target, "utf8").replace(/\r\n/g, "\n") !== content.replace(/\r\n/g, "\n")) throw new Error(`${relative} is missing or out of sync; run node scripts/build-community.cjs`);
    console.log(`PASS: ${relative} is in sync.`);
  } else {
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content, "utf8");
    console.log(`Wrote ${relative}.`);
  }
}

// Keep this small current-status strip in sync on the existing update pages.
for (const zh of [false, true]) {
  const file = path.join(root, zh ? 'zh/updates.html' : 'updates.html');
  const before = fs.readFileSync(file, 'utf8');
  const marker = /<!-- COMMUNITY-STATUS:START -->[\s\S]*?<!-- COMMUNITY-STATUS:END -->/;
  if (!marker.test(before)) throw new Error('Missing release-status boundary: ' + file);
  const section = `<section class="section" id="latest-release-check" data-search-entry data-search-title="${zh ? '最新版本与玩家反馈' : 'Latest release and player feedback'}"><div class="container">${releaseCheck(zh)}<p><a href="${zh ? '/zh' : ''}/community#recent-player-experiences-december">${zh ? '阅读近期玩家反馈' : 'Read recent player experiences'} →</a></p></div></section>`;
  const after = before.replace(marker, '<!-- COMMUNITY-STATUS:START -->' + section + '<!-- COMMUNITY-STATUS:END -->');
  if (process.argv.includes('--check')) {
    if (after !== before) throw new Error('Release status strip out of sync: ' + file);
  } else fs.writeFileSync(file, after);
}
