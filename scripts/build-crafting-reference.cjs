const fs = require('node:fs');
const path = require('node:path');
const data = require('../data/build-recipes.json');
const shops = require('../data/build-shops.json');
const farmEquipment = require('../data/build-farm-equipment.json').equipment;
const placeables = require('../data/build-placeables.json');
const miscItems = require('../data/build-misc-items.json');
const projectiles = require('../data/build-projectiles.json');
const icons = require('../data/item-icons.json').icons;
const root = path.resolve(__dirname, '..');
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const groups = {essentials:['Essentials', '基础制作'], farming:['Farming', '农场设施'], building:['Building parts', '建筑部件'], furniture:['Furniture', '家具'], decoration:['Decoration', '装饰'], tools:['Tools & equipment', '工具与装备'], native:['Source-only placeables', '仅源内可放置物']};
const materialRoutes = {ressource_wood:'wood-log', ressource_rock_simple:'stone', ressource_straw:'hay', ressource_coal:'charcoal', ressource_zerkonite:'zirconite'};
const standaloneMaterials = new Set(require('../data/b2-entry-pages.json').materials);
const materialHref = (prefix, id) => `${prefix}/database/materials${standaloneMaterials.has(id) ? `/${id}` : `#${id}`}`;
const heldSlots = {Left_Hand_Weapon:['Left hand','左手'],Right_Hand_Weapon:['Right hand','右手'],TwoHandHolder:['Two-hand holder','双手持物']};

function renderRecipePlan(locale) {
  const zh = locale === 'zh';
  const prefix = zh ? '/zh' : '';
  const payload = {
    buildings: shops.offers.filter(offer => offer.materials.length).map(offer => {
      const item = shops.items.find(item => item.id === offer.itemId);
      return { id: offer.id, name: item.name, zhName: item.zhName, materials: offer.materials, quest: offer.questRequirements.length > 0 };
    }),
    shops: shops.shops.map(({id, name, zhName}) => ({id, name, zhName})),
    offers: shops.offers.filter(offer => materialRoutes[offer.itemId]).map(({id, itemId, shopId, season, questRequirements}) =>
      ({id, itemId, shopId, season, quest: questRequirements.length > 0})),
    recipes: data.recipes.map(({ id, name, zhName, materials, category, workbench, questRequirements }) =>
      ({ id, name, zhName, materials, category, workbench, quest: questRequirements.length > 0 })),
    ingredients: data.ingredients.filter(item => materialRoutes[item.id]).map(item => ({
      ...item, href: materialHref(prefix, materialRoutes[item.id]),
      icon: icons.find(icon => icon.sourceItemId === item.id)?.src || ''
    })),
    groups: Object.fromEntries(Object.entries(groups).map(([id, names]) => [id, names[zh ? 1 : 0]]))
  };
  return `<!-- BEGIN RECIPE PLAN -->
<section class="recipe-plan" id="recipe-material-plan" data-recipe-plan aria-labelledby="recipe-plan-title">
  <h2 id="recipe-plan-title">${zh ? '材料准备清单' : 'Material preparation planner'}</h2>
  <div data-recipe-plan-ui hidden>
    <div class="recipe-plan-modes" role="group" aria-label="${zh ? '备料方式' : 'Preparation type'}">
      <button type="button" data-plan-mode="recipes" aria-pressed="true">${zh ? '制作配方' : 'Crafting recipes'}</button>
      <button type="button" data-plan-mode="building" aria-pressed="false">${zh ? '建筑备料' : 'Building preparation'}</button>
    </div>
    <div data-plan-recipes>
    <p>${zh ? '添加配方和份数，自动合并用料、扣除已有材料。' : 'Add recipes and batch counts to combine materials and deduct your stock.'}</p>
    <form class="recipe-plan-picker" data-plan-picker>
      <div class="recipe-plan-combobox" data-plan-combobox>
        <label for="recipe-plan-query">${zh ? '找配方或材料' : 'Find a recipe or material'}</label>
        <input id="recipe-plan-query" type="search" data-plan-search role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="recipe-plan-options" aria-describedby="recipe-plan-matches" autocomplete="off" placeholder="${zh ? '例如：水井、栅栏、干草' : 'e.g. Well, Fence, Hay'}">
        <input type="hidden" data-plan-select>
        <div class="recipe-plan-results" data-plan-results hidden>
          <ul id="recipe-plan-options" role="listbox" aria-label="${zh ? '配方候选' : 'Recipe suggestions'}" data-plan-options></ul>
          <p id="recipe-plan-matches" class="recipe-plan-note" data-plan-matches role="status" aria-live="polite"></p>
        </div>
      </div>
      <button type="submit" data-plan-add disabled>${zh ? '加入计划' : 'Add to plan'}</button>
    </form>
    <p class="recipe-plan-note" data-plan-entry role="status"></p>
    <ul class="recipe-plan-selection" data-plan-selections></ul>
    <p class="recipe-plan-note" data-plan-empty>${zh ? '先添加一项配方，合计会显示在这里。' : 'Add a recipe to start your material list.'}</p>
    </div>
    <div class="recipe-plan-building" data-plan-building hidden>
      <label>${zh ? '选择建筑' : 'Choose a building'}<select data-building-select aria-label="${zh ? '选择建筑' : 'Choose a building'}">
        <option value="">${zh ? '选择鸡舍、温室或其他建筑' : 'Choose a coop, greenhouse or another building'}</option>
        ${payload.buildings.map(item => `<option value="${esc(item.id)}">${esc(zh ? item.zhName : item.name)}</option>`).join('')}
      </select></label>
      <p class="recipe-plan-note">${zh ? '建筑单独备料，不与制作配方合并；售价另计。' : 'Plan building materials separately from crafting recipes; purchase prices are extra.'}</p>
      <div class="recipe-plan-building-info" data-building-info></div>
    </div>
    <p class="recipe-plan-error" id="recipe-plan-error" data-plan-error role="status" hidden>${zh ? '份数请填 0–999 的整数，已有材料请填 0–999999 的整数。修正后合计会恢复。' : 'Use whole numbers: 0–999 batches and 0–999999 on hand. Correct the marked fields to restore totals.'}</p>
    <div class="recipe-plan-totals" data-plan-totals hidden>
      <div class="recipe-plan-heading"><h3 data-plan-total-title>${zh ? '合并材料清单' : 'Combined material list'}</h3><button type="button" data-plan-copy>${zh ? '复制缺料清单' : 'Copy missing-material list'}</button></div>
      <p class="recipe-plan-note" data-plan-copy-status role="status"></p>
      <div class="recipe-plan-copy-fallback" data-plan-copy-fallback hidden><label>${zh ? '手动复制清单' : 'Copy this list manually'}<textarea data-plan-copy-text readonly rows="7"></textarea></label></div>
      <ul class="recipe-plan-supplies" data-plan-supplies></ul>
    </div>
    <details class="recipe-plan-shopping" data-purchase-plan hidden>
      <summary>${zh ? '按商店整理缺料' : 'Group missing materials by shop'}</summary>
      <p class="recipe-plan-note">${zh ? '按缺料分组，多家商店可切换。库存与价格请在游戏内确认。' : 'Group shortages by shop and choose a seller where available. Check stock and prices in-game.'}</p>
      <div class="recipe-plan-shop-choices" data-purchase-choices></div>
      <div data-purchase-groups></div>
      <p class="recipe-plan-unlisted" data-purchase-unlisted hidden></p>
    </details>
    <p class="recipe-plan-note" data-plan-status role="status"></p>
    <p class="recipe-plan-note recipe-plan-return" data-plan-return hidden><a href="#recipe-material-plan" data-plan-return-link></a></p>
    <p class="recipe-plan-note" data-plan-save-note>${zh ? '计划自动保存在此浏览器。' : 'Plans save automatically in this browser.'}</p>
  </div>
  <noscript><p>${zh ? '启用 JavaScript 可计算合并用料；下方配方与材料表仍可直接查看。' : 'Enable JavaScript to combine materials. The recipe and material tables below remain available.'}</p></noscript>
  <p class="recipe-plan-note" data-plan-recipe-note>${zh ? '工作台与解锁条件以存档为准。' : 'Check workbench and unlock requirements in your save.'} <a href="${prefix}/guides/crafting-guide">${zh ? '配方详情' : 'Recipe details'}</a></p>
  <script src="/assets/js/recipe-plan-text.js?v=20260914-copy1" defer></script>
  <script type="application/json" data-plan-data>${JSON.stringify(payload).replace(/</g, '\\u003c')}</script>
</section>
<!-- END RECIPE PLAN -->`;
}

function render(locale, compact = false, checklist = false) {
  const zh = locale === 'zh';
  const prefix = zh ? '/zh' : '';
  const name = row => zh ? row.zhName : row.name;
  const title = zh ? '制作配方与工具' : 'Recipes & tools';
  const rowId = row => `${row.materials ? 'recipe' : 'tool'}-${row.id}`;
  const materials = recipe => `<ul class="recipe-ingredients">${recipe.materials.map(m => {
    const entry = data.ingredients.find(i => i.id === m.id);
    const icon = icons.find(i => i.sourceItemId === m.id);
    return `<li><a href="${materialHref(prefix, materialRoutes[m.id])}">${icon ? `<img src="${icon.src}" width="28" height="28" alt="" loading="lazy" decoding="async">` : ''}<span>${esc(name(entry))}</span><strong data-recipe-base-quantity="${m.quantity}">× ${m.quantity}</strong></a></li>`;
  }).join('')}</ul>`;
  const placeableSettings = item => {
    if (!item) return '';
    const building = item.building;
    const sleep = building.sleep ? `<br>${zh ? '睡眠恢复配置' : 'Sleep restore settings'}: ${zh ? '体力' : 'Energy'} ${building.sleep.energyRestorePercent}% · ${zh ? '生命' : 'Health'} ${building.sleep.healthRestorePercent}%` : '';
    const utilities = item.utilities ? `<br>${zh ? '四季耗水/补水配置' : 'Seasonal water use/restore'} ${item.utilities.water.consumption.join('/')} · ${item.utilities.water.restore.join('/')}<br>${zh ? '四季耗电/供电配置' : 'Seasonal power use/supply'} ${item.utilities.electricity.consumption.join('/')} · ${item.utilities.electricity.restore.join('/')}` : '';
    const grid = item.grid ? `<br>${zh ? '格网参数 X/Y/Z' : 'Grid parameters X/Y/Z'}: ${item.grid.x}/${item.grid.y}/${item.grid.z} · ${zh ? '显示格网标志' : 'Show-grid flag'}: ${item.grid.showGrid ? (zh ? '是' : 'Yes') : (zh ? '否' : 'No')}` : '';
    const source = placeables.sources[item.sourceId]?.title;
    return `<details class="recipe-item-settings" data-placeable-id="${item.id}"><summary>${zh ? '原生物品配置' : 'Native item settings'}</summary><p class="recipe-muted">${source ? `${zh ? '来源表' : 'Source table'}: ${esc(source)}<br>` : ''}${zh ? '建造步数字段' : 'Build-step field'}: ${building.buildSteps} · ${zh ? '默认健康字段' : 'Default-health field'}: ${building.defaultHealth}<br>${zh ? '可堆叠' : 'Stackable'}: ${item.stackable ? (zh ? '是' : 'Yes') : (zh ? '否' : 'No')} · ${zh ? '可丢弃' : 'Droppable'}: ${item.droppable ? (zh ? '是' : 'Yes') : (zh ? '否' : 'No')} · ${zh ? '可出售标志' : 'Sellable flag'}: ${item.sellable ? (zh ? '是' : 'Yes') : (zh ? '否' : 'No')}${sleep}${utilities}${grid}</p><p class="recipe-muted">${zh ? '这些是游戏文件字段，不是已实测耐久、施工次数、睡眠效果、用量单位、格网尺寸、覆盖范围或售价。' : 'These are game-file fields, not measured durability, construction actions, sleep effects, utility units, grid dimensions, coverage or prices.'}</p></details>`;
  };
  const renderUnmatchedPlaceable = item => `<tr id="placeable-${item.id}" data-recipe-row data-query="${esc(`${item.name} ${item.zhName}`)}"${compact ? '' : ` data-search-entry data-search-title="${esc(name(item))}" data-search-tags="${esc(`${item.name} ${item.zhName} placeable building configuration 可放置 建造 配置`)}" data-search-status="${zh ? '游戏构建配置' : 'Game-build configuration'}"`}><th scope="row"><a href="${compact ? `${prefix}/guides/crafting-guide` : ''}#placeable-${item.id}">${esc(name(item))}</a><small>${zh ? '配方表未收录' : 'No recipe in the extracted tables'}</small></th><td>${placeableSettings(item)}</td></tr>`;
  const projectileReference = `<details class="recipe-sources" data-projectile-reference><summary>${zh ? '来源表中的发射物名称' : 'Projectile names retained in the source table'}</summary><p>${zh ? '两个英文名称是构建中的标识符式原文，本站不将它们改写成无证据的玩家界面名。I2 说明栏均为空。' : 'Both English names are identifier-like strings retained by this build; they are not rewritten as unverified player-facing labels. Both I2 description slots are empty.'}</p><ul class="evidence-list">${projectiles.items.map(item => `<li id="projectile-${esc(item.id)}" data-search-entry data-search-title="${esc(zh ? item.zhName : item.name)}" data-search-tags="${esc(`${item.name} ${item.zhName} projectile missile weapon 发射物 导弹 武器`)}" data-search-status="${zh ? '构建名称（未实测）' : 'Build name (not gameplay-tested)'}"><strong><a href="#projectile-${esc(item.id)}">${esc(zh ? item.zhName : item.name)}</a></strong>${zh ? ` · 原生英文 ${esc(item.name)}` : ''} · ${esc(item.rarity)} ${zh ? '字段（含义未解码）' : 'field (meaning not decoded)'}</li>`).join('')}</ul><p><a href="${prefix}/guides/crafting-guide#tool-weapon_Ammo_01">${zh ? '查看 Devil Kiss - Cartridge 原生物品配置' : 'Open the Devil Kiss - Cartridge native item settings'} →</a></p><p class="recipe-muted">${zh ? '相互链接只为了查找相关装备资料。标识符式名称、Weapon 类型与物品标志不证明武器可用性、弹药兼容、伤害、射速、容量、掉落或当前运行时实现。' : 'The cross-link is only a related-equipment lookup. Identifier-like names, the Weapon type and item flags do not establish weapon availability, ammunition compatibility, damage, fire rate, capacity, drops or current runtime implementation.'}</p></details>`;
  const renderRow = (row, isTool = false) => {
    const recipe = isTool ? data.recipes.find(r => r.id === row.id) : row;
    const offer = isTool ? shops.offers.find(o => o.itemId === row.id) : null;
    const seller = offer ? shops.shops.find(s=>s.id===offer.shopId) : null;
    const farmItem = !isTool && farmEquipment.some(i=>i.id===row.id);
    const placeable = !isTool ? placeables.items.find(i=>i.id===row.id) : null;
    const farmLink = farmItem ? `<a class="shop-recipe-link" href="${prefix}/guides/farming-fields#farm-${row.id}">${zh?'查看设施资料':'Equipment details'} →</a>` : '';
    const toolLink = !isTool && data.tools.some(t=>t.id===row.id) ? `<a class="shop-recipe-link" href="${compact?`${prefix}/guides/crafting-guide`:''}#tool-${row.id}">${zh?'查看工具属性':'Tool settings'} →</a>` : '';
    const shopLink = offer ? `<a class="shop-recipe-link" href="${prefix}/guides/resources-and-materials#offer-${offer.id}">${zh ? '商店配置：' : 'Shop listing: '}${esc(name(seller))} →</a>` : '';
    const miscItem = isTool ? miscItems.items.find(item => item.id === row.id) : null;
    const sourceConfig = data.toolSourceConfiguration;
    const sourceType = sourceConfig?.types.Weapon.includes(row.id) ? 'Weapon' : 'Tools';
    const equippable = sourceConfig?.equippable.exceptions[row.id] ?? sourceConfig?.equippable.default;
    const sellable = sourceConfig?.sellableFlag.exceptions[row.id] ?? sourceConfig?.sellableFlag.default;
    const intent = sourceConfig?.sourceIntents[row.id];
    const nativeToolSettings = isTool && !miscItem ? `<details class="recipe-item-settings tool-settings"><summary>${zh?'原生物品配置':'Native item settings'}</summary><p class="recipe-muted">${row.energy ? `<span data-energy-consumption="${row.energy.consumption}">${zh?'耗能配置':'Energy use setting'}: ${row.energy.consumption}</span>${row.energy.supply ? ` · ${zh?'恢复配置':'Restore setting'}: ${row.energy.supply}` : ''}` : `<span data-energy-missing>${zh?'耗能字段未收录':'Energy field not listed'}</span>`}<br>${zh?'来源类型':'Source type'}: ${sourceType} · ${zh?'来源分类':'Source classification'}: ${sourceConfig.shared.classification} · ${zh?'来源稀有度':'Source rarity'}: ${sourceConfig.shared.rarity}<br>${zh?'可装备':'Equippable'}: ${equippable?(zh?'是':'Yes'):(zh?'否':'No')} · ${zh?'可堆叠':'Stackable'}: ${row.stackable?(zh?'是':'Yes'):(zh?'否':'No')} · ${zh?'可出售标志':'Sellable flag'}: ${sellable?(zh?'是':'Yes'):(zh?'否':'No')} · ${zh?'可丢弃字段：未收录':'Droppable field: not listed'}<br>${heldSlots[row.bodySlot][zh?1:0]}</p>${intent?`<p class="recipe-muted">${esc(zh?intent.zh:intent.en)} <strong>${zh?'来源用途线索，不是运行时验证':'Source-use clue, not runtime verification'}</strong></p>`:''}<p class="recipe-muted">${zh?'耗能、类型、稀有度与物品标志不证明每次动作消耗、伤害、可购买性、堆叠上限、实际售价或当前实现。':'Energy, type, rarity and item flags do not establish per-action cost, damage, acquisition, stack limit, actual price or current implementation.'}</p></details>` : '';
    const settings = isTool ? (miscItem ? `<details class="recipe-item-settings" data-misc-item-id="${row.id}"><summary>${zh?'原生物品配置':'Native item settings'}</summary><p class="recipe-muted">${zh?'体力配置':'Energy settings'}: ${row.energy.consumption}/${row.energy.supply} · ${zh?'生命配置':'Health settings'}: ${row.health.consumption}/${row.health.supply}<br>${zh?'可装备':'Equippable'}: ${row.equippable?(zh?'是':'Yes'):(zh?'否':'No')} · ${zh?'可堆叠':'Stackable'}: ${row.stackable?(zh?'是':'Yes'):(zh?'否':'No')} · ${zh?'可丢弃':'Droppable'}: ${row.droppable?(zh?'是':'Yes'):(zh?'否':'No')} · ${zh?'可出售标志':'Sellable flag'}: ${row.sellable?(zh?'是':'Yes'):(zh?'否':'No')}<br>${heldSlots[row.bodySlot][zh?1:0]}${row.disableHoldingAnimation?` · ${zh?'双手持握动画禁用标志开启':'two-hand holding-animation disable flag enabled'}`:''}</p><p class="recipe-muted">${zh?'零值与标志不证明运行时行为、弹药数量、购买途径或真实售价。':'Zero values and flags do not establish runtime behavior, ammunition count, acquisition or price.'}</p></details>` : nativeToolSettings) : '';
    const planLink = recipe ? `<a class="shop-recipe-link" href="${prefix}/tools/ranch-checklist?recipe=${encodeURIComponent(recipe.id)}#recipe-material-plan">${zh ? '准备材料' : 'Plan materials'}</a>` : '';
    const actions = planLink + shopLink + toolLink + farmLink;
    const requirement = (recipe ? materials(recipe) : `<span class="recipe-muted">${zh ? '配方表未收录' : 'No recipe in the extracted tables'}</span>`) + (actions ? `<div class="recipe-actions">${actions}</div>` : '') + settings + placeableSettings(placeable);
    const workbench = recipe ? (recipe.workbench ? (zh ? '需要工作台' : 'Workbench required') : (zh ? '不要求工作台' : 'No workbench required')) : '';
    const quest = recipe?.questRequirements.length ? `<small>${zh ? '有任务条件，解锁时机未确认' : 'Quest condition; unlock timing unverified'}</small>` : '';
    return `<tr id="${rowId(row)}" data-recipe-row data-query="${esc(`${row.name} ${row.zhName} ${(recipe?.materials || []).map(m => { const i = data.ingredients.find(i => i.id === m.id); return `${i.name} ${i.zhName}`; }).join(' ')}`)}"${compact || (isTool && recipe) || farmItem ? '' : ` data-search-entry data-search-title="${esc(name(row))}" data-search-tags="${esc(`${row.name} ${row.zhName} crafting recipe tools 制作 配方 工具`)}" data-search-status="${zh ? '游戏构建配置' : 'Game-build configuration'}"`}><th scope="row"><a href="${compact ? `${prefix}/guides/crafting-guide` : ''}#${rowId(row)}">${esc(name(row))}</a>${workbench ? `<small>${workbench}</small>` : ''}${quest}</th><td>${requirement}</td></tr>`;
  };
  const selectedGroups = Object.entries(groups).filter(([id]) => !compact || ['essentials', 'farming', 'building'].includes(id));
  const wallPlan = [['house_wall_exterior_01', 4], ['house_wall_exterior_Door_01', 1], ['house_wall_exterior_window_01', 1]].map(([id, count]) => ({ recipe: data.recipes.find(r => r.id === id), count }));
  const planTotals = new Map();
  wallPlan.forEach(({ recipe, count }) => recipe.materials.forEach(m => planTotals.set(m.id, (planTotals.get(m.id) || 0) + m.quantity * count)));
  const planExample = compact ? `<section class="answer-box" id="wall-material-plan" data-wall-plan><h2>${zh ? '墙体备料表' : 'Wall material planner'}</h2>
  <p>${zh ? '先选部件，再把各配方的材料乘以份数并相加。下面按已收录的游戏文件配方计算，示范怎样避免漏算和重复采购。' : 'Choose the parts first, multiply each recipe by its batch count, then add the materials together. This worked example uses the recorded game-file recipes.'}</p>
  <p>${zh ? '修改各部件数量，合计自动更新；不需要的部件填 0。下方单配方份数不会改变这份备料表。' : 'Change each part count to update the total; enter 0 for parts you do not need. The recipe batch field below does not change this plan.'}</p>
  <ul class="wall-plan-rows">${wallPlan.map(({ recipe, count }) => `<li data-plan-row><label class="wall-plan-field">${esc(name(recipe))}<input type="number" data-plan-count min="0" max="999" step="1" value="${count}" required></label><span>${recipe.materials.map(m => { const item = data.ingredients.find(i => i.id === m.id); return `${esc(name(item))} × <span data-plan-ingredient="${m.id}" data-plan-base="${m.quantity}">${m.quantity * count}</span>`; }).join(' + ')}</span> <a href="${prefix}/guides/crafting-guide#recipe-${recipe.id}">${zh ? '配方' : 'Recipe'}</a></li>`).join('')}</ul>
  <p data-plan-error role="status" hidden>${zh ? '每项请输入 0–999 的整数。修正后再读取合计。' : 'Enter a whole number from 0 to 999 for each part to calculate the total.'}</p>
  <p><strong>${zh ? '合计：' : 'Total: '}${Array.from(planTotals, ([id, quantity]) => { const item = data.ingredients.find(i => i.id === id); return `<span data-plan-total="${id}:${quantity}">${esc(name(item))} × <span data-plan-total-value="${id}">${quantity}</span></span>`; }).join(' + ')}</strong></p>
  <div class="wall-plan-stock">${Array.from(planTotals, ([id, quantity]) => { const item = data.ingredients.find(i => i.id === id); return `<label class="wall-plan-field">${esc(name(item))}${zh ? '已有' : ' on hand'}<input type="number" data-plan-owned="${id}" min="0" max="999999" step="1" value="0" required></label>`; }).join('')}</div>
  <p data-plan-stock-error role="status" hidden>${zh ? '已有材料请填写 0–999999 的整数。' : 'Enter a whole number from 0 to 999999 for materials on hand.'}</p>
  <p><strong>${zh ? '还需收集：' : 'Still to collect: '}${Array.from(planTotals, ([id, quantity]) => { const item = data.ingredients.find(i => i.id === id); return `${esc(name(item))} × <span data-plan-missing="${id}">${quantity}</span>`; }).join(' + ')}</strong></p>
  <p>${zh ? '这只是上述墙体的用料，不是完整房屋清单；不含地基、屋顶或独立门窗，也不证明能完成房屋任务。三种配方均要求工作台，并带有尚未确认解锁时机的任务条件。' : 'This covers only the listed walls, not a complete house: no foundation, roof or separate doors/windows. All three recipes require a workbench and include quest conditions with unverified unlock timing.'}</p>
  <ol><li>${zh ? '先确认存档中这三种蓝图可用，并核对当前画面的材料数量。' : 'Check that these three plans are available in your save and compare their displayed ingredient quantities.'}</li><li>${zh ? '从合计中减去背包已有材料，再查' : 'Subtract what you already have, then check the '}<a href="${prefix}/database/materials/stone">${zh ? '石头' : 'Stone'}</a>${zh ? '和' : ' and '}<a href="${prefix}/database/materials/wood-log">${zh ? '原木获取途径' : 'Wood Log supply routes'}</a>。</li><li>${zh ? '按上方蓝图步骤放置、使用锤子完成施工，再核对任务目标；不要用材料齐全代替任务已完成的判断。' : 'Place the blueprints and finish their hammer build steps, then check the quest objectives separately. Having the materials is not the same as completing the quest.'}</li></ol></section>` : '';
  return `<!-- BEGIN CRAFTING REFERENCE -->
${checklist ? `<p id="wall-material-plan"><a class="recipe-more" href="${prefix}/guides/building-construction#wall-material-plan">${zh ? '查看三种墙体的备料示例（不是完整房屋清单）' : 'See the three-part wall example (not a complete house)'}</a></p>` : planExample}
<section class="crafting-reference" data-crafting-reference data-result-label="${zh ? '{count} 个条目' : 'Results: {count}'}" aria-label="${title}">
  <label class="calc-field recipe-batch-control">${zh ? '配方份数（每份按单次材料计算）' : 'Recipe batches (repeat the listed ingredients)'}<input type="number" data-recipe-batches min="1" max="999" step="1" value="1" required></label>
  <p data-recipe-batch-error role="status" hidden>${zh ? '请输入 1–999 的整数份数。' : 'Enter a whole number from 1 to 999.'}</p>
  <p class="recipe-boundary">${zh ? '材料与工作台：游戏文件记录。解锁以存档为准。' : 'Ingredients and workbenches from game files; unlocks depend on your save.'}</p>
  <div class="recipe-controls"><label>${zh ? '查找物品或材料' : 'Find an item or material'}<input type="search" data-recipe-query placeholder="${zh ? '例如：水井、干草、木栅栏' : 'e.g. Well, Hay, Wood Fence'}"></label><label>${zh ? '分类' : 'Category'}<select data-recipe-category><option value="all">${zh ? '全部' : 'All'}</option>${selectedGroups.map(([id, labels]) => `<option value="${id}">${labels[zh ? 1 : 0]}</option>`).join('')}</select></label></div>
  <div class="recipe-filter-feedback"><span data-recipe-count role="status" aria-live="polite"></span><button type="button" data-recipe-reset hidden>${zh ? '清除筛选' : 'Clear filters'}</button></div>
  <p data-recipe-empty hidden>${zh ? '没有匹配的条目，试试其他名称或分类。' : 'No matching entries. Try another name or category.'}</p>
  ${selectedGroups.map(([id, labels]) => `<section data-recipe-group="${id}"><h2 id="recipes-${id}">${labels[zh ? 1 : 0]}</h2>${id==='tools'?`<p class="recipe-boundary">${zh?'工具属性为游戏文件配置。耗能值不是已实测的每次操作消耗，也不是牧场用电；未收录不等于零消耗。堆叠上限未验证。':'Tool attributes are game-file settings. Energy values are not measured per-action costs or ranch electricity use; an absent field is not zero consumption. Stack limits are unverified.'}</p>`:''}${id==='native'?`<p class="recipe-boundary">${zh?'这些条目存在于原生可放置物表，但未匹配到已提取的制作配方。这里仅提供名称与配置检索，不据此断言当前可建造或可购买。':'These entries exist in native placeable tables but have no match in the extracted recipes. This is a name and configuration lookup, not proof that they are currently buildable or purchasable.'}</p>`:''}<div class="recipe-table-wrap" role="region" aria-label="${labels[zh ? 1 : 0]}" tabindex="0"><table class="recipe-table"><thead><tr><th scope="col">${zh ? '物品' : 'Item'}</th><th scope="col">${id==='tools'?(zh?'材料、商店与属性':'Materials, shop & settings'):(id==='native'?(zh?'原生配置':'Native settings'):(zh ? '所需材料与配置' : 'Materials & settings'))}</th></tr></thead><tbody>${(id === 'tools' ? [...data.tools, ...miscItems.items] : id === 'native' ? placeables.items.filter(item => !item.recipeId) : data.recipes.filter(r => r.category === id)).map(r => id === 'native' ? renderUnmatchedPlaceable(r) : renderRow(r, id === 'tools')).join('\n')}</tbody></table></div>${id === 'tools' && !compact ? projectileReference : ''}</section>`).join('\n')}
  ${compact ? `<p><a class="recipe-more" href="${prefix}/guides/crafting-guide">${zh ? '查看全部配方、家具、装饰与工具 →' : 'All recipes, furniture, decoration & tools →'}</a></p>` : ''}
  <details class="recipe-sources"><summary>${zh ? '资料来源与可用性' : 'Sources & availability'}</summary><p>${zh ? '非官方资料。名称逐项匹配游戏的中英文文本，配方按原始物品 ID 对应材料。' : 'Unofficial reference. Names are matched to the game’s English and Chinese text; ingredients are linked by their original item IDs.'} ${esc(data.build)} · Steam ${esc(data.steamBuild)}.</p><p>${zh ? 'Demo 标记不代表现版本可获得；任务条件的状态值尚未解码，因此不推导解锁时机。配方表未收录不代表物品不存在或无法获得。' : 'Demo flags do not establish current availability. Quest-state values are not decoded, so no unlock order is inferred. An absent recipe does not mean an item is unavailable.'}</p><p>${zh ? '来源：' : 'Sources: '}${Object.values(data.sources).map(s => esc(s.title)).join(', ')}. <a href="${prefix}/methodology">${zh ? '验证方法' : 'Verification method'}</a></p></details>
</section>
<!-- END CRAFTING REFERENCE -->`.replace(/[ \t]+$/gm, '');
}

let stale = false;
for (const locale of ['en', 'zh']) {
  for (const route of ['guides/crafting-guide.html', 'guides/building-construction.html', 'tools/ranch-checklist.html']) {
    const file = path.join(root, locale === 'zh' ? 'zh' : '', route);
    const before = fs.readFileSync(file, 'utf8');
    if (!before.includes('<!-- BEGIN CRAFTING REFERENCE -->')) throw new Error(`Missing crafting block: ${file}`);
    const checklist = route.includes('ranch-checklist');
    let after = before.replace(/<!-- BEGIN CRAFTING REFERENCE -->[\s\S]*?<!-- END CRAFTING REFERENCE -->/, render(locale, !route.includes('crafting-guide'), checklist))
      .replace(/crafting-reference\.(css|js)\?v=[^"']+/g, 'crafting-reference.$1?v=20260914-entry1');
    if (checklist) {
      if (!after.includes('<!-- BEGIN RECIPE PLAN -->')) throw new Error('Missing recipe plan marker: ' + file);
      after = after.replace(/<!-- BEGIN RECIPE PLAN -->[\s\S]*?<!-- END RECIPE PLAN -->/, renderRecipePlan(locale));
      after = after.replace(/recipe-plan\.(css|js)\?v=[^"']+/g, (_, ext) => ext === 'js' ? 'recipe-plan.js?v=20261221-buildings' : 'recipe-plan.css?v=20261025-picker1');
    }
    if (before !== after) {
      if (process.argv.includes('--check')) { console.error(`STALE: ${file}`); stale = true; }
      else fs.writeFileSync(file, after);
    }
  }
}
if (stale) process.exitCode = 1;
else console.log('PASS: bilingual native recipe and tool tables are synchronized.');
