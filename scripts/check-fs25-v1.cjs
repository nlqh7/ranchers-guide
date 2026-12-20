const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const read = (relative) => fs.readFileSync(path.join(root, relative), "utf8");
const fail = (message) => {
  throw new Error(`FAIL: ${message}`);
};
const assert = (condition, message) => {
  if (!condition) fail(message);
};

const routes = [
  { route: "/games/fs25/", file: "games/fs25/index.html", lang: "en", title: "Farming Simulator 25" },
  { route: "/games/fs25/tools/production-planner/", file: "games/fs25/tools/production-planner/index.html", lang: "en", title: "FS25 Production Planner" },
  { route: "/zh/games/fs25/", file: "zh/games/fs25/index.html", lang: "zh-CN", title: "Farming Simulator 25" },
  { route: "/zh/games/fs25/tools/production-planner/", file: "zh/games/fs25/tools/production-planner/index.html", lang: "zh-CN", title: "FS25 生产规划器" },
];

const source = JSON.parse(read("data/fs25/production.json"));
const catalog = JSON.parse(read("data/game-catalog.json"));
assert(source.schemaVersion === "fs25-production-v3", "unexpected FS25 source schema");
assert(source.game.id === "fs25" && source.game.status === "pilot", "FS25 catalog identity is not pilot-scoped");
const fs25Catalog = catalog.games.find((game) => game.id === "fs25");
const publicCandidate = ['fs25-bread-v1', 'fs25-production-v2', 'fs25-production-v3'].includes(catalog.releaseProfile);
assert(fs25Catalog && fs25Catalog.hubRoute === "/games/fs25/" && fs25Catalog.zhHubRoute === "/zh/games/fs25/", "FS25 game catalog routes are incomplete");

for (const item of routes) {
  const html = read(item.file);
  assert(html.includes(`<html lang="${item.lang}">`), `${item.file} has the wrong language`);
  assert(html.includes(`<meta name="robots" content="${publicCandidate ? 'index' : 'noindex'},follow">`), `${item.file} indexability must match the explicitly declared release profile`);
  if (publicCandidate) assert(html.includes('search?game=fs25'), `${item.file} needs game-scoped search navigation`);
  assert(html.includes('rel="canonical"'), `${item.file} is missing canonical metadata`);
  assert(html.includes('hreflang="en"') && html.includes('hreflang="zh-CN"') && html.includes('hreflang="x-default"'), `${item.file} is missing bilingual hreflang metadata`);
  assert(html.includes('/assets/css/game-tools.css'), `${item.file} is missing scoped game-tool CSS`);
  assert(html.includes('class="footer-grid"'), `${item.file} is missing the shared four-column footer`);
  const footer = html.match(/<footer[\s\S]*?<\/footer>/i)?.[0] || "";
  assert(/Farming Simulator 25|FS25/.test(footer), `${item.file} footer does not identify the FS25 pilot`);
  assert(/community reference|社区参考/.test(footer), `${item.file} footer is missing the reference-data boundary`);
  assert(!/\bpilot\b|试点|not yet runtime-confirmed|尚未实机确认/.test(footer), `${item.file} footer must not repeat internal project status or field-level caveats`);
  assert((footer.match(/community reference|社区参考/g) || []).length === 1, `${item.file} needs one concise reference cue, not repeated disclaimers`);
  assert(html.includes(item.title), `${item.file} is missing its expected title identity`);
  if (item.file.includes("production-planner")) {
    assert(html.includes('id="fs25-planner"'), `${item.file} is missing planner mount`);
    assert(html.includes('/assets/js/fs25-planner-data.js') && html.includes('/assets/js/fs25-planner.js'), `${item.file} is missing planner scripts`);
    assert(html.includes('1KBP3QLKgKboofOCFQnM2gedq75pu7ugzm960FQDb3EM') && html.includes('1.4.3'), `${item.file} must identify the actual historical reference setup, not imply universal facilities`);
  } else {
    assert(html.includes("production-planner"), `${item.file} is missing the planner entry link`);
    const answer = html.match(/<section\b[^>]*id="shared-capacity"[\s\S]*?<\/section>/)?.[0];
    assert(answer && answer.includes('data-search-entry'), `${item.file} needs a directly searchable shared-capacity answer`);
    assert(!/<details|\bhidden\b/.test(answer), `${item.file} mechanism answer must not require a particular planner mode`);
    assert(answer.includes('sharedThroughputCapacity') && answer.includes('gdn.giants-software.com'), `${item.file} needs the actual mechanism field and official source`);
    assert(answer.includes('production-planner/#fs25-planner') && answer.includes('6,000') && answer.includes('3,000'), `${item.file} needs a supported product handoff and explicit example`);
  }
}

const searchJs = read("assets/js/search.js");
for (const route of routes.map((item) => item.route)) {
  assert(searchJs.includes(`"${route}"`) === publicCandidate, `FS25 page list must match its release profile: ${route}`);
}
require('./search-cache-contract.cjs')(searchJs, publicCandidate ? { en: 48, zh: 34 } : { en: 45, zh: 31 });
for (const file of ["search-index.json", "zh/search-index.json"]) {
  const index = JSON.parse(read(file));
  assert(index.some((entry) => entry.url.includes("games/fs25")) === publicCandidate, `${file} FS25 entries must match its release profile`);
}
assert(read("search-index.json").includes("/guides/beginners-guide"), "English Ranchers search route was lost");
assert(read("zh/search-index.json").includes("/zh/guides/beginners-guide"), "Chinese Ranchers search route was lost");
if (publicCandidate) {
  assert(read("index.html").includes('href="/games/fs25/"') && read("zh/index.html").includes('href="/zh/games/fs25/"'), "explicit public tool scope needs a clearly labelled home entry");
  for (const file of ['index.html', 'zh/index.html']) {
    const main = read(file).match(/<main\b[^>]*>[\s\S]*?<\/main>/)?.[0] || '';
    assert(main.includes('id="fs25-tools-title"'), `${file}: the new game entry must be inside main, never head or before doctype`);
  }
  assert(read("sitemap.xml").includes("/games/fs25/"), "public tool scope must be discoverable in sitemap");
  const search = require('../assets/js/search-core.js');
  const scope = require('../assets/js/search-game-scope.js');
  for (const [file, queries] of [['search-index.json', ['flour shortage', 'one grain mill supply bakery', 'canola oil shortage', 'oil mill capacity', 'greenhouse water needed', 'water tanker trips', 'shared production capacity', 'enabled recipes slow down']], ['zh/search-index.json', ['面粉不够', '一个磨坊够吗', '菜籽油不够', '油坊产能', '温室缺水', '水车几趟', '多开配方产量不增加', '共享产能怎么设置']]]) {
    const docs = scope.filterDocuments(JSON.parse(read(file)), 'fs25');
    if (catalog.releaseProfile === 'fs25-production-v3') {
      const zh = file.startsWith('zh/');
      const cropRoute = (zh ? '/zh' : '') + '/games/fs25/crop-calendar/';
      const { crops } = JSON.parse(read('data/fs25/crops.json'));
      assert(crops.length === 25 && new Set(crops.map(c=>c.id)).size === crops.length, 'Missing or duplicate field crop');
      const calendar = read(cropRoute.slice(1) + 'index.html');
      for (const c of crops) {
        assert(calendar.includes('id="crop-' + c.id + '"') && docs.some(d => d.url === cropRoute + '#crop-' + c.id), 'Missing crop row or search anchor ' + c.id);
        for (const dates of [c.sow, c.harvest, c.sell].filter(Boolean)) {
          assert(dates.every(m => Number.isInteger(m) && m >= 1 && m <= 12), c.id + ' has an invalid month');
        }
        assert(c.id === 'oilseed-radish' ? !c.harvest && !c.sell.length && c.litresPerHa === null : c.litresPerHa > 0, c.id + ' has invalid yield');
      }
      assert(search.searchDocuments(docs, zh ? '大豆几月卖' : 'when to sell soybeans', 1)[0]?.url === cropRoute + '#crop-soybeans', 'Soybean deep link');

      for (const [term, slug] of Object.entries(zh ? {'农场规划器':'farm-planner','牲畜盈利':'livestock-profit','生产链利润':'production-profit','开局预算':'starting-budget','作物利润':'crop-profit','农机选择':'machinery','畜牧养殖':'livestock','面包':'bread','菜籽油':'oil-mill','温室生菜':'greenhouse-lettuce'} : {'farm planner':'farm-planner','livestock profit':'livestock-profit','production chain profit':'production-profit','starting budget':'starting-budget','crop profit':'crop-profit','machinery':'machinery','livestock':'livestock','bread':'bread','oil mill':'oil-mill','lettuce':'greenhouse-lettuce'})) {
        const route = (zh ? '/zh' : '') + '/games/fs25/' + slug + '/';
        assert(search.searchDocuments(docs, term, 1)[0]?.url === route, term + ' must open its own guide');
        const html = read(route.slice(1) + 'index.html');
        assert(html.includes('rel="canonical" href="https://theranchersguide.com' + route + '"'), route);
        assert(read((zh ? 'zh/' : '') + 'games/fs25/index.html').includes('href="' + route + '"'), 'Missing hub link to ' + route);
      }
      for (const term of zh ? ['FS25 生产链对照表'] : ['fs25 production chart', 'fs25 production spreadsheet']) {
        assert(search.searchDocuments(docs, term, 1)[0]?.url === (zh ? '/zh' : '') + '/games/fs25/#production-chart', term);
      }
      for (const term of zh ? ['温室生菜产量表'] : ['fs25 lettuce production chain', 'fs25 lettuce production']) {
        assert(search.searchDocuments(docs, term, 1)[0]?.url === (zh ? '/zh' : '') + '/games/fs25/greenhouse-lettuce/', term);
      }
    }
    for (const query of queries) {
      const matches = search.searchDocuments(docs, query, 8);
      if (/shared|enabled|多开|共享/.test(query)) {
        assert(matches.some(item => /games\/fs25\/#shared-capacity$/.test(item.url)), `${file}: ${query} must reach the mechanism answer, not a bread-only example`);
        continue;
      }
      const anchor = /greenhouse|tanker|温室|水车/.test(query) ? 'greenhouse-water' : /oil|canola|菜籽|油坊/.test(query) ? 'oil-supply' : 'mill-supply';
      assert(matches.some(item => item.url.includes('production-planner/#' + anchor)), `${file}: ${query} must reach the actual conditional capacity answer`);
    }
  }
} else {
  assert(!/fs25|farming simulator/i.test(read("index.html")) && !/fs25|farming simulator/i.test(read("zh/index.html")), "FS25 pilot leaked into a public homepage");
  assert(!read("sitemap.xml").includes("/games/fs25/"), "noindex FS25 pilot must not be published in sitemap yet");
}
const gameCss = read("assets/css/game-tools.css");
assert(gameCss.includes("min-height: 44px") && gameCss.includes("grid-template-columns: minmax(0, 1fr)"), "FS25 mobile control/grid contract is missing");

console.log(`PASS: FS25 routes, bilingual metadata, shared footers and ${publicCandidate ? catalog.releaseProfile : 'private noindex'} discovery boundary are consistent.`);
