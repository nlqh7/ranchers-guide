(function () {
  "use strict";

  var EN_PAGE_PATHS = [
    "/",
    "/games/",
    "/games/the-ranchers/",
    "/games/fs25/bread/",
    "/games/fs25/oil-mill/",
    "/games/fs25/crop-calendar/",
    "/games/fs25/crop-profit/",
    "/games/fs25/machinery/",
    "/games/fs25/livestock/",
    "/games/fs25/livestock-profit/",
    "/games/fs25/production-profit/",
    "/games/fs25/starting-budget/",
    "/games/fs25/farm-planner/",
    "/games/fs25/greenhouse-lettuce/",
    "/games/fs25/",
    "/games/fs25/tools/production-planner/",
    "/guides/release-time-checklist",
    "/guides/beginner-mistakes",
    "/guides/beginners-guide",
    "/guides/story",
    "/guides/money-making",
    "/guides/multiplayer-coop",
    "/guides/animal-guide",
    "/guides/electricity-power",
    "/guides/building-construction",
    "/guides/crafting-guide",
    "/guides/vehicles-transport",
    "/guides/roof-quest-stuck",
    "/guides/gigi-large-egg-quest",
    "/guides/police-wanted-levels",
    "/guides/farming-fields",
    "/guides/resources-and-materials",
    "/guides/controls-camera-settings",
    "/database",
    "/database/crops",
    "/database/crops/red-lettuce",
    "/database/crops/garlic",
    "/database/crops/strawberry",
    "/database/animals",
    "/database/animals/chicken",
    "/database/animals/livestock",
    "/database/materials/stone",
    "/database/materials/wood-log",
    "/database/materials/hay",
    "/database/materials/charcoal",
    "/database/materials/zirconite",
    "/database/materials",
    "/database/buildings",
    "/database/buildings/coop",
    "/database/npcs",
    "/database/npcs/meriam",
    "/database/npcs/victor",
    "/database/npcs/angela",
    "/database/npcs/gigi",
    "/database/quests",
    "/database/quests/meet-meriem",
    "/database/quests/a-new-beginning",
    "/database/quests/from-blueprint-to-bed",
    "/database/quests/axe-pick-and-welcome",
    "/database/quests/drop-and-earn",
    "/database/quests/next-door-neighbors",
    "/database/quests/seeds-of-success",
    "/database/quests/feathered-foes",
    "/database/quests/rust-to-rumbling",
    "/database/quests/power-to-the-bench",
    "/database/quests/roof-building",
    "/database/quests/a-ride-and-a-revelation",
    "/database/quests/seed-capital",
    "/database/quests/chicken-coop-mission",
    "/database/quests/solar-panel-objective",
    "/database/quests/real-eggs-real-evidence",
    "/database/quests/coal-delivery-dialogue",
    "/database/quests/farm-products-dialogue",
    "/database/customization",
    "/map",
    "/problems",
    "/problems/offline-mode-loading",
    "/problems/friend-session-join",
    "/problems/vehicle-recovery",
    "/problems/fast-travel-subway",
    "/problems/failed-quest-replay",
    "/community",
    "/creator-notes",
    "/updates",
    "/updates/launch-hotfix-0-8-10-455",
    "/updates/transport-update",
    "/research",
    "/tools/profit-calculator",
    "/tools/field-notes",
    "/tools/chicken-troubleshooter",
    "/methodology",
    "/about",
    "/contact",
    "/privacy"
  ];
  var ZH_PAGE_PATHS = [
    "/zh/",
    "/zh/games/",
    "/zh/games/the-ranchers/",
    "/zh/games/fs25/bread/",
    "/zh/games/fs25/oil-mill/",
    "/zh/games/fs25/crop-calendar/",
    "/zh/games/fs25/crop-profit/",
    "/zh/games/fs25/machinery/",
    "/zh/games/fs25/livestock/",
    "/zh/games/fs25/livestock-profit/",
    "/zh/games/fs25/production-profit/",
    "/zh/games/fs25/starting-budget/",
    "/zh/games/fs25/farm-planner/",
    "/zh/games/fs25/greenhouse-lettuce/",
    "/zh/games/fs25/",
    "/zh/games/fs25/tools/production-planner/",
    "/zh/guides/beginners-guide",
    "/zh/guides/story",
    "/zh/guides/animal-guide",
    "/zh/guides/gigi-large-egg-quest",
    "/zh/guides/roof-quest-stuck",
    "/zh/guides/money-making",
    "/zh/guides/police-wanted-levels",
    "/zh/guides/farming-fields",
    "/zh/guides/resources-and-materials",
    "/zh/guides/electricity-power",
    "/zh/problems/vehicle-recovery",
    "/zh/database",
    "/zh/database/crops",
    "/zh/database/crops/red-lettuce",
    "/zh/database/crops/garlic",
    "/zh/database/crops/strawberry",
    "/zh/database/animals",
    "/zh/database/animals/chicken",
    "/zh/database/animals/livestock",
    "/zh/database/materials/stone",
    "/zh/database/materials/wood-log",
    "/zh/database/materials/hay",
    "/zh/database/materials/charcoal",
    "/zh/database/materials/zirconite",
    "/zh/database/materials",
    "/zh/database/buildings",
    "/zh/database/buildings/coop",
    "/zh/database/npcs",
    "/zh/database/npcs/meriam",
    "/zh/database/npcs/victor",
    "/zh/database/npcs/angela",
    "/zh/database/npcs/gigi",
    "/zh/database/quests",
    "/zh/database/quests/meet-meriem",
    "/zh/database/quests/a-new-beginning",
    "/zh/database/quests/from-blueprint-to-bed",
    "/zh/database/quests/axe-pick-and-welcome",
    "/zh/database/quests/drop-and-earn",
    "/zh/database/quests/next-door-neighbors",
    "/zh/database/quests/seeds-of-success",
    "/zh/database/quests/feathered-foes",
    "/zh/database/quests/rust-to-rumbling",
    "/zh/database/quests/power-to-the-bench",
    "/zh/database/quests/roof-building",
    "/zh/database/quests/a-ride-and-a-revelation",
    "/zh/database/quests/seed-capital",
    "/zh/database/quests/chicken-coop-mission",
    "/zh/database/quests/solar-panel-objective",
    "/zh/database/quests/real-eggs-real-evidence",
    "/zh/database/quests/coal-delivery-dialogue",
    "/zh/database/quests/farm-products-dialogue",
    "/zh/database/customization",
    "/zh/map",
    "/zh/problems",
    "/zh/community",
    "/zh/creator-notes",
    "/zh/methodology",
    "/zh/updates",
    "/zh/updates/launch-hotfix-0-8-10-455",
    "/zh/updates/transport-update",
    "/zh/guides/building-construction",
    "/zh/guides/crafting-guide",
    "/zh/guides/vehicles-transport",
    "/zh/guides/multiplayer-coop",
    "/zh/problems/fast-travel-subway",
    "/zh/tools/chicken-troubleshooter"
  ];
  var IS_ZH = document.documentElement.lang.toLowerCase() === "zh-cn";
  var PAGE_PATHS = IS_ZH ? ZH_PAGE_PATHS : EN_PAGE_PATHS;
  var SEARCH_ROUTE = IS_ZH ? "/zh/search" : "/search";
  var CACHE_KEY = IS_ZH ? "ranchers-search-index-zh-v60" : "ranchers-search-index-v74";
  var documents = [];
  var form = document.querySelector("[data-search-form]");
  var input = document.querySelector("[data-search-input]");
  var clearButton = document.querySelector("[data-search-clear]");
  var results = document.querySelector("[data-search-results]");
  var dossier = document.querySelector("[data-knowledge-dossier]");
  var status = document.querySelector("[data-search-status]");
  var suggestions = document.querySelectorAll("[data-search-suggestion]");
  var entityFilterButtons = Array.from(document.querySelectorAll("[data-entity-filter]"));
  var knowledgeEntities = [];
  var activeEntityFilter = "all";
  var gameScope = window.RanchersSearchScope;
  var gameSelect = document.querySelector("[data-search-game]");
  var activeGame = gameScope ? gameScope.normalize(new URLSearchParams(location.search).get("game")) : "all";

  function currentSearchUrl(query) {
    return gameScope ? gameScope.searchUrl(SEARCH_ROUTE, query, activeGame)
      : SEARCH_ROUTE + (query.trim() ? "?q=" + encodeURIComponent(query.trim()) : "");
  }
  function syncSearchLanguage(query) {
    var counterpart = document.querySelector('.nav-language-link');
    if (!gameScope || !counterpart) return;
    // Search owns the new game context; keep this scoped to search pages,
    // after shared navigation's history synchronization has run.
    var base = counterpart.href.split(/[?#]/)[0];
    counterpart.href = gameScope.searchUrl(base, query, activeGame);
  }
  function syncGameScope() {
    if (gameSelect) {
      gameSelect.value = activeGame;
      gameSelect.disabled = !gameScope;
    }
    [document.querySelector("[data-entity-filters]"), document.querySelector(".search-suggestions")].forEach(function (node) {
      if (node) node.hidden = activeGame === "fs25";
    });
  }

  function cleanTitle(title) {
    return String(title || "").replace(/\s*[|—]\s*(?:The Ranchers Guide|牧场主指南)\s*$/i, "").trim();
  }

  function pageType(path) {
    if (/^\/(?:zh\/)?games\/fs25\//.test(path)) return IS_ZH ? "FS25 工具" : "FS25 tool";
    if (path.indexOf("/zh/") === 0) {
      if (path.indexOf("/zh/guides/") === 0) return "攻略";
      if (path === "/zh/database") return "知识库";
      if (path.indexOf("/zh/database/") === 0) return "数据库";
    if (path === "/zh/map") return "地图";
    if (path === "/zh/problems") return "问题排查";
    if (path === "/zh/updates") return "更新";
    if (path.indexOf("/zh/updates/") === 0) return "更新";
    if (path === "/zh/creator-notes") return "来源笔记";
    if (path === "/zh/methodology") return "验证方法";
    if (path.indexOf("/zh/tools/") === 0) return "工具";
      if (path === "/zh/") return "首页";
      return "站点";
    }
    if (path.indexOf("/guides/") === 0) return "Guide";
    if (path === "/database") return "Knowledge Base";
    if (path.indexOf("/database/") === 0) return "Database";
    if (path === "/map") return "Map";
    if (path.indexOf("/problems/") === 0 || path === "/problems") return "Problem";
    if (path === "/community") return "Community";
    if (path === "/creator-notes") return "Creator Notes";
    if (path === "/updates") return "Updates";
    if (path.indexOf("/updates/") === 0) return "Updates";
    if (path === "/research") return "Research";
    if (path.indexOf("/tools/") === 0) return "Tool";
    if (path === "/") return "Home";
    return "Site";
  }

  function extractDocument(html, path) {
    var parsed = new DOMParser().parseFromString(html, "text/html");
    var main = parsed.querySelector("main");
    var description = parsed.querySelector('meta[name="description"]');
    var sections = [];
    var seen = new Set();
    var heading = IS_ZH ? "概览" : "Overview";
    var headingId = "";
    var entries = [];

    parsed.querySelectorAll("[data-search-entry][id]").forEach(function (node) {
      if (node.dataset.searchSuppress === "standalone") return;
      var entryHeading = node.querySelector("h2, h3");
      entries.push({
        id: node.id,
        aliases: (node.dataset.searchAliases || "").split("|").map(function (name) { return name.trim(); }).filter(Boolean),
        title: node.dataset.searchTitle || (entryHeading ? entryHeading.textContent.trim() : (node.cells && node.cells[0] ? node.cells[0].textContent.trim() : node.id)),
        text: node.dataset.searchText || (node.cells
          ? Array.from(node.cells).map(function (cell) { return cell.textContent.replace(/\s+/g, " ").trim(); }).join(" · ")
          : node.textContent.replace(/\s+/g, " ").trim()),
        tags: node.dataset.searchTags || "",
        status: node.dataset.searchStatus || (IS_ZH ? "社区资料" : "Community data")
      });
    });

    if (main) {
      main.querySelectorAll("form, script, style, noscript, .ad-slot, .field-note-list, .map-task-relations, .database-browser, [data-search-entry]").forEach(function (node) {
        node.remove();
      });
      main.querySelectorAll("h1, h2, h3, p, li, summary, th, td").forEach(function (node) {
        var text = node.textContent.replace(/\s+/g, " ").trim();
        if (/^H[1-3]$/.test(node.tagName)) {
          heading = text || heading;
          if (node.id) headingId = node.id;
          else if (node.tagName !== "H3") headingId = "";
          return;
        }
        if (text.length < 18 || seen.has(text)) return;
        seen.add(text);
        sections.push({ id: headingId, heading: heading, text: text.slice(0, 520) });
      });
    }

    return {
      aliases: (parsed.querySelector("main[data-search-aliases]")?.dataset.searchAliases || "").split("|").filter(Boolean),
      title: cleanTitle(parsed.title),
      url: path,
      type: pageType(path),
      sectionAnswers: ["/", "/database", "/problems", "/research"].indexOf(path) === -1,
      description: description ? description.content : "",
      sections: sections,
      entries: entries
    };
  }

  function loadCachedIndex() {
    try {
      var cached = JSON.parse(sessionStorage.getItem(CACHE_KEY));
      return Array.isArray(cached) && cached.length >= PAGE_PATHS.length ? cached : null;
    } catch (_) {
      return null;
    }
  }

  function loadIndex() {
    var cached = loadCachedIndex();
    if (cached) return Promise.resolve(cached);

    function buildLiveIndex() {
      return Promise.all(PAGE_PATHS.map(function (path) {
        return fetch(path, { credentials: "same-origin" }).then(function (response) {
          if (!response.ok) throw new Error(path + " returned " + response.status);
          return response.text();
        }).then(function (html) {
          return extractDocument(html, path);
        });
      })).then(function (pages) {
        return pages.reduce(function (all, page) {
          return all.concat(RanchersSearch.expandEntryDocuments(page));
        }, []);
      });
    }

    /* Prefer the prebuilt index (scripts/build-search-index.cjs); fall back to live fetching. */
    var indexPath = IS_ZH ? "/zh/search-index.json" : "/search-index.json";
    return fetch(indexPath, { credentials: "same-origin" }).then(function (response) {
      if (!response.ok) throw new Error(indexPath + " returned " + response.status);
      return response.json();
    }).then(function (index) {
      if (!Array.isArray(index) || index.length < PAGE_PATHS.length) throw new Error("search-index.json is incomplete");
      return index;
    }).catch(function () {
      return buildLiveIndex();
    }).then(function (index) {
      try { sessionStorage.setItem(CACHE_KEY, JSON.stringify(index)); } catch (_) { /* Search still works without cache. */ }
      return index;
    });
  }

  function loadKnowledgeIndex() {
    var indexPath = IS_ZH ? "/zh/knowledge-index.json" : "/knowledge-index.json";
    return fetch(indexPath, { credentials: "same-origin", cache: "no-cache" }).then(function (response) {
      if (!response.ok) throw new Error(indexPath + " returned " + response.status);
      return response.json();
    }).then(function (payload) {
      if (!payload || !Array.isArray(payload.entities)) throw new Error("knowledge-index.json is incomplete");
      return payload.entities;
    });
  }

  function setStatus(message) {
    status.textContent = message;
  }

  function syncClearButton() {
    if (clearButton) clearButton.hidden = !input.value.trim();
  }

  function resultElement(item) {
    var article = document.createElement("article");
    article.className = "search-result";

    var meta = document.createElement("p");
    meta.className = "search-result-type";
    meta.textContent = item.parentTitle ? item.type + " · " + item.parentTitle : item.type;

    var heading = document.createElement("h2");
    var link = document.createElement("a");
    link.href = item.url;
    link.textContent = item.title;
    heading.appendChild(link);

    var snippet = document.createElement("p");
    snippet.className = "search-result-snippet";
    snippet.textContent = item.snippet;

    var path = document.createElement("span");
    path.className = "search-result-path";
    path.textContent = item.url.indexOf("#") === -1 ? (IS_ZH ? "打开页面" : "Open page") : (IS_ZH ? "直达答案" : "Jump to answer");

    article.append(meta, heading, snippet, path);
    return article;
  }

  function escapeHtml(value) {
    return String(value || "").replace(/[&<>"']/g, function (character) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character];
    });
  }

  function dossierEntity(query) {
    var sharedTokens = RanchersSearch.sharedEntityLabelTokens(knowledgeEntities);
    var eligibleEntities = activeEntityFilter === "all" ? knowledgeEntities : knowledgeEntities.filter(function (entity) {
      return entity.type === activeEntityFilter;
    });
    return RanchersSearch.selectDossierEntities(eligibleEntities, query, sharedTokens).slice(0, 3).map(function (item) { return item.entity; });
  }

  function dossierRelated(entity, matches) {
    var links = (entity.relatedRoutes || []).slice();
    matches.forEach(function (match) {
      if (match.url === entity.route || links.some(function (link) { return link.href === match.url; })) return;
      links.push({ href: match.url, label: match.title, kind: match.type });
    });
    var seen = new Set();
    return links.filter(function (link) {
      if (!link || !link.href || seen.has(link.href)) return false;
      seen.add(link.href);
      return true;
    }).slice(0, 8);
  }

  function dossierJourney(entity) {
    return (entity.journey || []).slice(0, 6).map(function (step, index) {
      return '<a class="knowledge-dossier-journey-link" href="' + escapeHtml(step.href) + '"><span class="knowledge-dossier-journey-number">' + (index + 1) + '</span><span><strong>' + escapeHtml(step.label) + '</strong><small>' + escapeHtml(step.reason) + '</small></span></a>';
    }).join("");
  }

  function renderDossier(query, matches) {
    if (!dossier) return;
    dossier.replaceChildren();
    var entities = dossierEntity(query).filter(function (entity) {
      return activeEntityFilter !== "all" || window.RanchersSearch.dossierSupportsExactAnswer(entity, query, matches);
    });
    if (!entities.length) {
      dossier.hidden = true;
      return;
    }
    dossier.hidden = false;
    dossier.innerHTML = entities.map(function (entity) {
      var facts = window.RanchersSearch.dossierFacts(entity).map(function (fact) {
        var evidence = window.RanchersSearch.evidencePresentation(fact.evidenceLevel, IS_ZH ? 'zh' : 'en');
        var status = '<span class="evidence-badge evidence-' + evidence.className + '">' + escapeHtml(evidence.label) + '</span>';
        var build = fact.build ? ' <span class="knowledge-dossier-build">' + escapeHtml(fact.build) + '</span>' : "";
        return '<li><span>' + escapeHtml(fact.text) + '</span> ' + status + build + '</li>';
      }).join("");
      var relatedLinks = dossierRelated(entity, matches).map(function (link) {
        return '<a class="knowledge-dossier-link" href="' + escapeHtml(link.href) + '"><span>' + escapeHtml(link.kind || (IS_ZH ? "关联答案" : "Related answer")) + '</span><strong>' + escapeHtml(link.label) + '</strong></a>';
      });
      var related = relatedLinks.slice(0, 3).join("");
      var moreRelated = relatedLinks.slice(3).join("");
      var journey = dossierJourney(entity);
      var sources = (entity.sources || []).slice(0, 4).map(function (source) {
        return source.url
          ? '<a href="' + escapeHtml(source.url) + '" rel="noopener noreferrer">' + escapeHtml(source.title) + '</a>'
          : '<span>' + escapeHtml(source.title) + '</span>';
      }).join(" · ");
      var supplemental = (facts ? '<div class="knowledge-dossier-facts"><strong>' + (IS_ZH ? "参考资料" : "Reference facts") + '</strong><ul>' + facts + '</ul></div>' : "") + (journey ? '<div class="knowledge-dossier-journey"><strong>' + (IS_ZH ? "完整操作路线" : "Full walkthrough") + '</strong><div>' + journey + '</div></div>' : "") + (moreRelated ? '<div class="knowledge-dossier-related"><div>' + moreRelated + '</div></div>' : "") + (sources ? '<p class="knowledge-dossier-sources"><strong>' + (IS_ZH ? "证据来源" : "Sources") + ':</strong> ' + sources + '</p>' : "");
      return '<article class="knowledge-dossier-card"><div class="knowledge-dossier-heading"><div><span class="kicker">' + escapeHtml(entity.typeLabel) + '</span><h2>' + escapeHtml(entity.label) + '</h2></div><a class="btn btn-outline btn-compact" href="' + escapeHtml(entity.route) + '">' + (IS_ZH ? "打开完整条目" : "Open full entry") + '</a></div><p class="knowledge-dossier-summary">' + escapeHtml(entity.summary) + '</p>' + (related ? '<div class="knowledge-dossier-related"><strong>' + (IS_ZH ? "直接查看" : "Jump to an answer") + '</strong><div>' + related + '</div></div>' : "") + (supplemental ? '<details class="knowledge-dossier-more"><summary>' + (IS_ZH ? "更多资料与相关攻略" : "More facts and related guides") + '</summary>' + supplemental + '</details>' : "") + '</article>';
    }).join("");
  }

  function render(query, updateUrl) {
    var trimmed = query.trim();
    results.replaceChildren();
    if (dossier) {
      dossier.replaceChildren();
      dossier.hidden = true;
    }
    if (!trimmed) {
      setStatus(IS_ZH ? "输入物品、任务、地点或问题。" : "Enter a topic to search the guide.");
      if (updateUrl) history.replaceState(null, "", currentSearchUrl(""));
      syncSearchLanguage("");
      return;
    }

    var scopedDocuments = gameScope ? gameScope.filterDocuments(documents, activeGame) : documents;
    var matches = RanchersSearch.searchDocuments(scopedDocuments, trimmed, 12);
    if (!gameScope || gameScope.allowsDossier(activeGame)) renderDossier(trimmed, matches);
    setStatus(IS_ZH ? matches.length + " 条结果" : (matches.length === 1 ? "1 result" : matches.length + " results"));
    matches.forEach(function (item) { results.appendChild(resultElement(item)); });

    if (!matches.length) {
      var empty = document.createElement("div");
      empty.className = "search-empty";
      empty.innerHTML = activeGame === "fs25"
        ? (IS_ZH ? '<h2>未找到匹配的 FS25 工具</h2><p>当前只提供面包生产规划；试试“面包”或“磨坊”。</p>'
          : '<h2>No matching FS25 tool</h2><p>This section currently covers bread production planning. Try “bread” or “mill”.</p>')
        : IS_ZH
        ? '<h2>暂时没有匹配答案</h2><p>试试只输入物品名或任务名，也可以<a href="/zh/database">浏览知识库</a>，或<a href="/zh/community">查看社区雷达</a>寻找正在调查的问题。</p>'
        : '<h2>No matching answer yet</h2><p>Try the item or quest name on its own, <a href="/database">browse the knowledge base</a>, or <a href="/contribute">send the missing question</a>.</p>';
      results.appendChild(empty);
    }
    if (updateUrl) history.replaceState(null, "", currentSearchUrl(trimmed));
    syncSearchLanguage(trimmed);
  }

  function setEntityFilter(value) {
    activeEntityFilter = value;
    entityFilterButtons.forEach(function (button) {
      var active = button.dataset.entityFilter === value;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });
    if (input.value.trim()) render(input.value, false);
  }

  function runSearch(query, updateUrl) {
    if (!documents.length) return;
    render(query, updateUrl);
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    runSearch(input.value, true);
  });

  var timer;
  input.addEventListener("input", function () {
    syncClearButton();
    clearTimeout(timer);
    timer = setTimeout(function () { runSearch(input.value, true); }, 120);
  });

  if (clearButton) {
    clearButton.addEventListener("click", function () {
      input.value = "";
      syncClearButton();
      runSearch("", true);
      input.focus();
    });
  }

  suggestions.forEach(function (button) {
    button.addEventListener("click", function () {
      input.value = button.dataset.searchSuggestion;
      input.focus();
      runSearch(input.value, true);
    });
  });

  entityFilterButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      setEntityFilter(button.dataset.entityFilter || "all");
    });
  });

  if (gameSelect) gameSelect.addEventListener("change", function () {
    activeGame = gameScope.normalize(gameSelect.value);
    syncGameScope();
    setEntityFilter("all");
    runSearch(input.value, false);
    history.pushState(null, "", currentSearchUrl(input.value));
    syncSearchLanguage(input.value);
  });
  window.addEventListener("popstate", function () {
    var params = new URLSearchParams(location.search);
    activeGame = gameScope ? gameScope.normalize(params.get("game")) : "all";
    input.value = params.get("q") || "";
    syncGameScope();
    syncClearButton();
    runSearch(input.value, false);
  });
  syncGameScope();

  setStatus(IS_ZH ? "正在加载中文索引..." : "Loading guide index...");
  Promise.all([loadIndex(), loadKnowledgeIndex().catch(function () { return []; })]).then(function (loaded) {
    documents = loaded[0];
    knowledgeEntities = loaded[1];
    var initial = new URLSearchParams(location.search).get("q") || "";
    input.value = initial;
    syncClearButton();
    render(initial, false);
  }).catch(function () {
    setStatus(IS_ZH ? "搜索索引加载失败，请刷新后重试。" : "Search could not load. Refresh the page and try again.");
  });
})();
