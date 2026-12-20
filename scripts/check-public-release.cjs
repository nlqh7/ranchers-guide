// Inspect the actual Ranchers-only artifact, not robots metadata or Git intent.
const fs = require('node:fs');
const path = require('node:path');

const FS25_PUBLIC_FILES = [
  'games/fs25/index.html', 'games/fs25/tools/production-planner/index.html',
  'zh/games/fs25/index.html', 'zh/games/fs25/tools/production-planner/index.html',
  'assets/js/fs25-planner.js', 'assets/js/fs25-planner-data.js', 'assets/css/game-tools.css',
  'data/fs25/production.json', 'data/game-catalog.json',
  'scripts/build-fs25.cjs', 'scripts/check-fs25-planner.cjs', 'scripts/check-fs25-planner-ui.cjs', 'scripts/check-fs25-v1.cjs'
];
const FS25_PUBLIC_ROUTES = FS25_PUBLIC_FILES.filter(file => file.endsWith('index.html')).map(file => '/' + file.slice(0, -10));

const FS25_GUIDES = [
    ...['greenhouse-lettuce','bread','oil-mill','crop-calendar','crop-profit','machinery','livestock','livestock-profit','production-profit','starting-budget','farm-planner'].flatMap(slug => ['', 'zh/'].map(p => p+'games/fs25/'+slug+'/index.html')),
    'assets/js/fs25-lettuce.js', 'assets/js/fs25-mills.js', 'assets/js/fs25-calendar.js', 'assets/js/fs25-farm.js','assets/js/fs25-whole.js','scripts/render-fs25-whole.cjs','data/fs25/farm.json','scripts/render-fs25-farm.cjs', 'data/fs25/crops.json'
  ];
const publishedFiles = FS25_PUBLIC_FILES.concat(FS25_GUIDES);

function inspectPublicRelease(root, profile = 'ranchers') {
  const failures = [];
  const files = [];
  if (!['ranchers', 'fs25-bread-v1', 'fs25-production-v2', 'fs25-production-v3'].includes(profile)) failures.push(`Unknown release profile: ${profile}`);
  const breadProfile = ['fs25-bread-v1', 'fs25-production-v2', 'fs25-production-v3'].includes(profile);
  const guideFiles = profile === 'fs25-production-v3' ? FS25_GUIDES : [];
  const profileFiles = FS25_PUBLIC_FILES.concat(guideFiles);
  const profileRoutes = FS25_PUBLIC_ROUTES.concat(guideFiles.filter(file => file.endsWith('index.html')).map(file => '/' + file.slice(0, -10)));
  const allowedFiles = new Set(breadProfile ? profileFiles.concat('assets/img/fs25-steam-header.jpg') : []);
  const allowedReferences = new Set(breadProfile ? [...allowedFiles, ...profileRoutes.map(route => route.slice(1))] : []);
  function walk(directory, prefix = '') {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      if (entry.name === '.git') continue;
      const relative = prefix + entry.name;
      if (entry.isSymbolicLink()) {
        failures.push(`${relative}: symbolic link prevents a self-contained artifact check`);
      } else if (entry.isDirectory()) {
        walk(path.join(directory, entry.name), `${relative}/`);
      } else {
        files.push(relative);
      }
    }
  }
  walk(root);
  for (const required of ['index.html', 'zh/index.html', 'search-index.json', 'zh/search-index.json', 'sitemap.xml', 'assets/js/search.js']) {
    if (!files.includes(required)) failures.push(`${required}: missing required public release file`);
  }
  const forbiddenFile = /(?:^|\/)(?:games\/fs25|data\/fs25)(?:\/|$)|(?:^|\/)(?:fs25[^/]*|game-catalog\.json|game-tools\.css)$|^scripts\/(?:build|check)-fs25[^/]*$/i;
  for (const file of files) {
    if (forbiddenFile.test(file) && !allowedFiles.has(file)) failures.push(`${file}: unpublished FS25 file is in the artifact`);
  }
  function inspectReference(file, value) {
    let decoded = value.replace(/&amp;/gi, '&').replace(/&#(x[0-9a-f]+|\d+);/gi,
      (_, code) => String.fromCodePoint(parseInt(code.replace(/^x/i, ''), /^x/i.test(code) ? 16 : 10)));
    try { decoded = decodeURIComponent(decoded); } catch { /* URL parser still checks the literal path. */ }
    let url;
    try { url = new URL(decoded, `https://theranchersguide.com/${file}`); } catch { return; }
    if (!['theranchersguide.com', 'www.theranchersguide.com'].includes(url.hostname.toLowerCase())) return;
    const referencedPath = url.pathname.replace(/^\/+/, '');
    if (forbiddenFile.test(referencedPath) && !allowedReferences.has(referencedPath)) {
      failures.push(`${file}: unpublished FS25 reference ${value}`);
    }
  }
  for (const file of files) {
    if (file.endsWith('.html')) {
      const html = fs.readFileSync(path.join(root, file), 'utf8');
      for (const match of html.matchAll(/\b(?:href|src|action|poster)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) {
        inspectReference(file, match[1] ?? match[2] ?? match[3]);
      }
    }
    if (/(?:search|knowledge)-index\.json$/.test(file)) {
      const index = JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
      function visit(value) {
        if (Array.isArray(value)) value.forEach(visit);
        else if (value && typeof value === 'object') {
          for (const [key, child] of Object.entries(value)) {
            if (['url', 'href', 'route'].includes(key) && typeof child === 'string') inspectReference(file, child);
            else if (child && typeof child === 'object') visit(child);
          }
        }
      }
      visit(index);
    }
    if (file.endsWith('.xml')) {
      for (const match of fs.readFileSync(path.join(root, file), 'utf8').matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)) {
        inspectReference(file, match[1].trim());
      }
    }
    if (file.startsWith('assets/js/') && file.endsWith('.js')) {
      const js = fs.readFileSync(path.join(root, file), 'utf8');
      for (const match of js.matchAll(/(["'`])((?:\.{0,2}\/|https?:\/\/)[^"'`\r\n]+)\1/g)) {
        inspectReference(file, match[2]);
      }
    }
  }
  if (breadProfile) {
    for (const file of profileFiles.concat(['assets/js/search-game-scope.js', 'assets/css/search-game-scope.css', 'search.html', 'zh/search.html'])) {
      if (!files.includes(file)) failures.push(`${file}: missing required ${profile} file`);
    }
    function read(file) { return files.includes(file) ? fs.readFileSync(path.join(root, file), 'utf8') : ''; }
    for (const file of ['search.html', 'zh/search.html']) {
      if (!read(file).includes('data-search-game') || !read(file).includes('/search-game-scope.js')) failures.push(`${file}: scoped search loader/control missing`);
    }
    try {
      const catalog = JSON.parse(read('data/game-catalog.json'));
      if (catalog.releaseProfile !== profile) failures.push('game-catalog.json: release profile not explicitly declared');
      const data = JSON.parse(read('data/fs25/production.json'));
      if (data.game?.id !== 'fs25' || data.chain?.id !== 'bread' || data.chain.steps?.map(step => step.id).join(',') !== 'bakery,mill') {
        failures.push('production.json: only the agreed bakery/mill bread chain is public');
      }
      if (profile === 'fs25-bread-v1' && (data.additionalChains?.length || data.chains)) failures.push('production.json: bread-only profile rejects additional chains');
      if (profile === 'fs25-production-v2' && (data.schemaVersion !== 'fs25-production-v2' || data.additionalChains?.length !== 1 || data.additionalChains[0].id !== 'canola-oil' || data.additionalChains[0].steps?.map(step => step.id).join(',') !== 'oil-mill' || data.chains)) failures.push('production.json: v2 permits exactly bread and canola oil');
      if (profile === 'fs25-production-v3' && (data.schemaVersion !== 'fs25-production-v3' || data.additionalChains?.map(c => c.id).join(',') !== 'canola-oil,greenhouse-lettuce' || data.additionalChains[0].steps?.map(s => s.id).join(',') !== 'oil-mill' || data.additionalChains[1].steps?.map(s => s.id).join(',') !== 'greenhouse' || data.additionalChains[1].variants?.map(v => v.id).join(',') !== 'small,medium,large' || data.chains)) failures.push('production.json: v3 permits exactly bread, canola oil and scoped greenhouse lettuce');
    } catch (_) { failures.push('FS25 public data must be valid JSON'); }
    for (const route of profileRoutes) {
      const html = read(route.slice(1) + 'index.html');
      if (/\bnoindex\b/i.test(html)) failures.push(`${route}: noindex is incompatible with the public profile`);
      const indexFile = route.startsWith('/zh/') ? 'zh/search-index.json' : 'search-index.json';
      try {
        if (!JSON.parse(read(indexFile)).some(entry => entry.url?.split('#')[0] === route)) failures.push(`${route}: absent from ${indexFile}`);
      } catch (_) { failures.push(`${indexFile}: invalid search index`); }
      if (!read('sitemap.xml').includes(`<loc>https://theranchersguide.com${route}</loc>`)) failures.push(`${route}: absent from sitemap`);
    }
    for (const [home, route] of [['index.html', '/games/fs25/'], ['zh/index.html', '/zh/games/fs25/']]) {
      const main = read(home).match(/<main\b[^>]*>[\s\S]*?<\/main>/)?.[0] || '';
      if (!main.includes(`href="${route}"`)) failures.push(`${home}: explicit FS25 entry must be inside main`);
    }
  }
  return { failures, fileCount: files.length, profile };
}

if (require.main === module) {
  try {
    const args = process.argv.slice(2);
    const options = {};
    for (let i = 0; i < args.length; i += 2) {
      if (!['--root', '--profile'].includes(args[i]) || !args[i + 1] || options[args[i]]) throw new Error('Usage: node scripts/check-public-release.cjs --root <candidate> [--profile ranchers|fs25-bread-v1|fs25-production-v2|fs25-production-v3]');
      options[args[i]] = args[i + 1];
    }
    if (!options['--root']) throw new Error('An explicit candidate --root is required');
    const root = path.resolve(options['--root']);
    const result = inspectPublicRelease(root, options['--profile'] || 'ranchers');
    for (const failure of result.failures) console.error(`FAIL: ${failure}`);
    if (result.failures.length) process.exitCode = 1;
    else console.log(`PASS: ${result.fileCount} artifact files checked under ${result.profile}. This is scope evidence, not full QA or AdSense approval.`);
  } catch (error) {
    console.error(`FAIL: ${error.message}`);
    process.exitCode = 1;
  }
}

module.exports = { inspectPublicRelease, FS25_PUBLIC_FILES: publishedFiles, FS25_PUBLIC_ROUTES: publishedFiles.filter(file => file.endsWith('index.html')).map(file => '/' + file.slice(0, -10)) };
