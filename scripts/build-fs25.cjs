const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const sourcePath = path.join(root, 'data', 'fs25', 'production.json');
const outputPath = path.join(root, 'assets', 'js', 'fs25-planner-data.js');
const source = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));

function fail(message) {
  throw new Error(`FS25 data contract: ${message}`);
}

if (source.schemaVersion !== 'fs25-production-v3') fail('unexpected schema version');
if (source.game?.id !== 'fs25') fail('game id must be fs25');
if (source.chain?.id !== 'bread') fail('only the bread chain is in this pilot');
if (!Array.isArray(source.chain.steps) || source.chain.steps.length !== 2) fail('bread chain must contain exactly bakery and mill');
if (source.chain.steps.map(step => step.id).join(',') !== 'bakery,mill') fail('chain order must stay bakery,mill');
for (const step of source.chain.steps) {
  if (!(step.inputPerOutput?.value > 0)) fail(`${step.id} input ratio must be positive`);
  if (!(step.outputCapacityPerMonth?.value > 0)) fail(`${step.id} capacity must be positive`);
  if (!['divided', 'independent'].includes(step.sharingRule?.default)) fail(`${step.id} has no valid editable sharing default`);
  for (const field of ['inputPerOutput', 'outputCapacityPerMonth']) {
    const fact = step[field];
    if (!Number.isFinite(fact.value)) fail(`${step.id} ${field} must be finite`);
    if (!['community-reference', 'sample-assumption'].includes(fact.status)) fail(`${step.id} ${field} status is missing`);
    if (fact.status === 'community-reference' && !source.sources.some(item => item.id === fact.sourceId)) fail(`${step.id} ${field} reference needs a source`);
    if (fact.status === 'sample-assumption' && fact.sourceId !== null) fail(`${step.id} ${field} example must not claim a source`);
  }
}
if (source.additionalChains?.map(chain => chain.id).join(',') !== 'canola-oil,greenhouse-lettuce') fail('additional scope is canola oil and greenhouse lettuce only');
const oil = source.additionalChains[0];
const greenhouse = source.additionalChains[1];
if (greenhouse.steps?.length !== 1 || greenhouse.steps[0].id !== 'greenhouse') fail('greenhouse needs one facility');
if (greenhouse.variants?.map(v => v.id).join(',') !== 'small,medium,large') fail('only sourced small, medium and large greenhouse variants');
for (const variant of greenhouse.variants) {
  const e = variant.evidence;
  if (variant.status !== 'community-reference' || variant.sourceId !== 'greenhouses-guide-v143' || variant.runtimeConfirmed !== false || e.gameBuild !== null || variant.inputPerOutput !== e.inputPerCycle / e.outputPerCycle || variant.outputCapacityPerMonth !== e.outputPerCycle * e.cyclesPerMonth) fail(`invalid greenhouse ${variant.id} source arithmetic`);
}
const defaultGreenhouse = greenhouse.variants.find(v => v.id === greenhouse.defaultVariant);
if (!defaultGreenhouse || greenhouse.steps[0].inputPerOutput.value !== defaultGreenhouse.inputPerOutput || greenhouse.steps[0].outputCapacityPerMonth.value !== defaultGreenhouse.outputCapacityPerMonth) fail('greenhouse default must match its scoped variant');
if (oil.steps.length !== 1 || oil.steps[0].id !== 'oil-mill') fail('oil chain must contain one Oil Mill');
for (const field of ['inputPerOutput', 'outputCapacityPerMonth']) {
  const fact = oil.steps[0][field];
  const e = fact.evidence;
  const expected = field === 'inputPerOutput' ? e.inputPerCycle / e.outputPerCycle : e.cyclesPerMonth * e.outputPerCycle;
  if (fact.value !== expected || fact.status !== 'community-reference' || fact.sourceId !== 'productions-guide-v143' || fact.runtimeConfirmed !== false || e.facilityVariant !== 'standard-not-shed' || e.gameBuild !== null) fail(`oil ${field} lacks scoped reference evidence`);
}
if (oil.crop.yieldPerHaPerHarvest.value !== null) fail('unknown canola yield must not have an invented default');
if (!(source.chain.crop.yieldPerHaPerHarvest?.value > 0)) fail('wheat yield must be positive');
if (source.chain.crop.yieldPerHaPerHarvest.runtimeConfirmed === true) fail('pilot must not claim runtime-confirmed yield');
if (source.chain.crop.yieldPerHaPerHarvest.status !== 'sample-assumption') fail('wheat yield must remain a sample assumption until directly sourced');
if (source.chain.crop.yieldPerHaPerHarvest.sourceId !== null) fail('wheat yield must not claim a source id for the 11800 sample');

const generated = `/* GENERATED from data/fs25/production.json — do not edit manually. */
(function () {
  "use strict";
  var SOURCE_DATA = ${JSON.stringify(source, null, 2)};
  var bakery = SOURCE_DATA.chain.steps[0];
  var mill = SOURCE_DATA.chain.steps[1];
  var CHAIN = {
    product: { id: SOURCE_DATA.chain.id, name: SOURCE_DATA.chain.name, zhName: SOURCE_DATA.chain.zhName, unit: SOURCE_DATA.chain.unit },
    steps: [
      {
        id: bakery.id,
        facility: bakery.facility,
        zhFacility: bakery.zhFacility,
        inputId: bakery.inputId,
        inputPerOutput: bakery.inputPerOutput.value,
        inputPerOutputMeta: bakery.inputPerOutput,
        outputCapacityPerMonth: bakery.outputCapacityPerMonth.value,
        outputCapacityMeta: bakery.outputCapacityPerMonth,
        sharingRule: bakery.sharingRule.default,
        sharingRuleMeta: bakery.sharingRule
      },
      {
        id: mill.id,
        facility: mill.facility,
        zhFacility: mill.zhFacility,
        inputId: mill.inputId,
        inputPerOutput: mill.inputPerOutput.value,
        inputPerOutputMeta: mill.inputPerOutput,
        outputCapacityPerMonth: mill.outputCapacityPerMonth.value,
        outputCapacityMeta: mill.outputCapacityPerMonth,
        sharingRule: mill.sharingRule.default,
        sharingRuleMeta: mill.sharingRule
      }
    ],
    crop: {
      id: SOURCE_DATA.chain.crop.id,
      name: SOURCE_DATA.chain.crop.name,
      zhName: SOURCE_DATA.chain.crop.zhName,
      yieldPerHa: SOURCE_DATA.chain.crop.yieldPerHaPerHarvest.value,
      yieldMeta: SOURCE_DATA.chain.crop.yieldPerHaPerHarvest
    }
  };

  function finiteProduct(a, b) {
    if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
    var result = a * b;
    return Number.isFinite(result) ? result : null;
  }

  function litersNeeded(ratios, targetPerMonth) {
    var flourPerMonth = finiteProduct(targetPerMonth, ratios.flourPerBread);
    var wheatPerMonth = finiteProduct(flourPerMonth, ratios.wheatPerFlour);
    return { flourPerMonth: flourPerMonth, wheatPerMonth: wheatPerMonth };
  }

  function effectiveCapacity(capacityPerMonth, lines, rule) {
    if (!Number.isFinite(capacityPerMonth) || !(capacityPerMonth > 0) ||
      !Number.isInteger(lines) || lines < 1 || !["independent", "divided"].includes(rule)) return null;
    if (rule === "independent") return capacityPerMonth;
    return capacityPerMonth / Math.max(1, lines);
  }

  function facilitiesNeeded(throughputPerMonth, capacityPerMonth, lines, rule) {
    var effective = effectiveCapacity(capacityPerMonth, lines, rule);
    if (!Number.isFinite(throughputPerMonth) || throughputPerMonth < 0 || !(effective > 0)) return null;
    var count = Math.ceil(throughputPerMonth / effective);
    var totalCapacity = finiteProduct(count, effective);
    if (!Number.isFinite(count) || totalCapacity === null) return null;
    return {
      count: count,
      effective: effective,
      shortfall: Math.max(0, throughputPerMonth - effective),
      singleFacilityShort: throughputPerMonth > effective,
      headroom: Math.max(0, totalCapacity - throughputPerMonth)
    };
  }

  function facilityPlan(throughputPerMonth, capacityPerMonth, lines, rule, existingCount) {
    if (existingCount !== null && existingCount !== undefined &&
      (!Number.isFinite(existingCount) || existingCount < 0 || existingCount % 1 !== 0)) return null;
    var plan = facilitiesNeeded(throughputPerMonth, capacityPerMonth, lines, rule);
    if (!plan) return null;
    var hasExisting = existingCount !== null && existingCount !== undefined;
    var currentCapacity = hasExisting ? finiteProduct(existingCount, plan.effective) : null;
    if (hasExisting && currentCapacity === null) return null;
    return {
      totalNeeded: plan.count,
      effective: plan.effective,
      additionalNeeded: hasExisting ? Math.max(0, plan.count - existingCount) : null,
      shortfall: hasExisting ? Math.max(0, throughputPerMonth - currentCapacity) : null,
      existingCount: hasExisting ? existingCount : null,
      headroom: plan.headroom
    };
  }

  function areaHa(wheatPerMonth, runMonths, yieldPerHa, harvestsPerYear) {
    if (!(yieldPerHa > 0) || !(runMonths > 0) || !(harvestsPerYear > 0)) return null;
    var annualDemand = finiteProduct(wheatPerMonth, runMonths);
    var annualYield = finiteProduct(yieldPerHa, harvestsPerYear);
    if (annualDemand === null || annualYield === null || !(annualYield > 0)) return null;
    var area = annualDemand / annualYield;
    return Number.isFinite(area) ? area : null;
  }

  function singleStepPlan(input) {
    var required = [input.target, input.ratio, input.capacity];
    if (!required.every(function (n) { return Number.isFinite(n) && n > 0; })) return null;
    var demand = finiteProduct(input.target, input.ratio);
    var facility = facilityPlan(input.target, input.capacity, input.lines, input.rule, input.owned);
    if (demand === null || !facility) return null;
    var area = null;
    if (input.yieldHa != null && input.months != null && input.harvests != null) {
      if (![input.yieldHa, input.months, input.harvests].every(function (n) { return Number.isFinite(n) && n > 0; })) return null;
      area = areaHa(demand, input.months, input.yieldHa, input.harvests);
      if (area === null) return null;
    }
    return { inputPerMonth: demand, facility: facility, areaHa: area };
  }

  function transportLoads(requiredLitres, capacityLitres) {
    if (!Number.isFinite(requiredLitres) || requiredLitres < 0 || !Number.isFinite(capacityLitres) || capacityLitres <= 0) return null;
    var loads = Math.ceil(requiredLitres / capacityLitres);
    return Number.isSafeInteger(loads) ? loads : null;
  }
  function waterDeliveryPlan(requiredLitres, availableStock, tankerCapacity) {
    if (!Number.isFinite(requiredLitres) || requiredLitres < 0) return null;
    var knownStock = availableStock !== null && availableStock !== undefined;
    if (knownStock && (!Number.isFinite(availableStock) || availableStock < 0)) return null;
    var toDeliver = knownStock ? Math.max(0, requiredLitres - availableStock) : requiredLitres;
    return { requiredLitres: requiredLitres, availableStock: knownStock ? availableStock : null,
      stockCredited: knownStock, litresToDeliver: toDeliver, trips: transportLoads(toDeliver, tankerCapacity) };
  }
  var api = {
    SOURCE_DATA: SOURCE_DATA,
    CHAIN: CHAIN,
    finiteProduct: finiteProduct,
    litersNeeded: litersNeeded,
    effectiveCapacity: effectiveCapacity,
    facilitiesNeeded: facilitiesNeeded,
    facilityPlan: facilityPlan,
    areaHa: areaHa,
    singleStepPlan: singleStepPlan,
    transportLoads: transportLoads,
    waterDeliveryPlan: waterDeliveryPlan
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.FS25PlannerData = api;
})();
`;

if (process.argv.includes('--check')) {
  const current = fs.readFileSync(outputPath, 'utf8');
  if (current !== generated) {
    console.error(`FAIL: ${path.relative(root, outputPath)} is out of sync with ${path.relative(root, sourcePath)}`);
    process.exit(1);
  }
} else {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, generated);
}

// Only these marked additions are generated; the established bread UI stays intact.
function oilMarkup(zh) {
  const t = (en, cn) => zh ? cn : en;
  const field = (id, label, extra = '') => `<div class="calc-field"><label for="fo-${id}">${label}</label><input id="fo-${id}" type="number" ${/\bmin=/.test(extra) ? '' : 'min="0"'} ${/\bstep=/.test(extra) ? '' : 'step="any"'} inputmode="decimal" ${extra}></div>`;
  return `<!-- FS25-OIL:START -->
      <form id="fo-form" hidden novalidate>
        <div class="fp-layout">
          <section class="calc-panel fp-target" aria-labelledby="fo-title">
            <h3 id="fo-title">${t('Your monthly canola oil target', '每月菜籽油目标')}</h3>
            ${field('target', t('Canola oil per month (L)', '菜籽油目标（L/月）'), `placeholder="${oil.sampleTarget}"`)}
            ${field('owned', t('Oil Mills you already own (optional)', '已拥有的油坊（可不填）'), 'step="1"')}
            <p class="fp-src-note">${t('Leave owned count blank for total need only; enter 0 if you have none.', '现有数量空白时只算总需求；没有油坊请填 0。')}</p>
            <div class="fp-actions"><button class="btn" type="submit">${t('Generate plan', '生成计划')}</button><button class="btn btn-outline" id="fo-reference" type="button">${t('Load Oil Mill reference', '载入油坊参考值')}</button><button class="btn btn-outline" id="fo-save" type="button" disabled>${t('Save settings', '保存设置')}</button></div>
            <p id="fo-status" class="fp-status" role="status"></p>
          </section>
          <section class="calc-panel fp-results" id="fo-result-panel" data-plan-state="empty" aria-labelledby="fo-results-title">
            <h3 id="fo-results-title">${t('Your oil plan', '菜籽油计划')}</h3>
            <div id="fo-results" aria-live="polite"><p class="fp-empty">${t('Enter a target, then enter your facility values or load the Oil Mill reference.', '先填写目标，再填写设施参数或载入油坊参考值。')}</p></div>
            <div class="fp-actions"><button class="btn btn-outline" id="fo-copy" type="button" disabled>${t('Copy plan', '复制计划')}</button></div>
            <p id="fo-copy-status" class="fp-status" role="status"></p>
            <textarea id="fo-manual" class="fp-copy-manual" hidden readonly aria-label="${t('Plan text for manual copy', '手动复制计划文本')}"></textarea>
          </section>
          <details class="calc-panel fp-advanced" id="fo-parameters">
            <summary>${t('Oil Mill capacity, recipe & optional field area', '油坊产能、配比与可选耕地面积')}</summary>
            <p class="fp-src-note">${t('Historical author sheet v1.4.3, row 40, standard Oil Mill (not shed). Recipe and capacity are references, not a current-build test. Sharing rule is an editable assumption; canola yield is your own input.', '原作者表 v1.4.3 第40行，普通油坊（不是棚屋）。配比和产能为历史参考，非当前实机测试。共享规则可自行调整；菜籽单产需自己填写。')}</p>
            <div class="fp-grid">
              ${field('ratio', t('Canola per 1 L oil', '每 1 L 油需要的菜籽（L）'))}
              ${field('capacity', t('Oil output per production month (L)', '每生产运行月的油产量（L）'))}
              <div class="calc-field"><label for="fo-rule">${t('Recipe capacity rule', '配方产能规则')}</label><select id="fo-rule"><option value="divided">${t('Active recipes share capacity', '启用的配方平分产能')}</option><option value="independent">${t('Other recipes do not reduce this recipe', '其他配方不减少本配方产能')}</option></select></div>
              ${field('lines', t('Active recipes in each Oil Mill', '每座油坊启用的配方数'), 'min="1" max="8" step="1" value="1"')}
              ${field('months', t('Production run months per year (area only)', '每年生产运行月数（仅影响面积）'), 'min="1" max="12" step="1"')}
              ${field('harvests', t('Canola harvests per year (area only)', '每年菜籽收获次数（仅影响面积）'), 'min="1" max="12" step="1"')}
              ${field('yield', t('Your canola yield (L / ha / harvest, optional)', '你的菜籽单产（L/公顷/次，可不填）'))}
            </div>
            <p class="fp-src-note">${t('No assumed crop yield. Without your yield, materials and facilities still calculate. Independent recipes keep the selected recipe’s capacity; selecting two recipes never doubles it.', '不预填菜籽单产；缺少单产仍可计算原料和设施。独立配方保持本配方原产能，选两条配方不代表产能翻倍。')}</p>
          </details>
        </div>
      </form>
      <section class="calc-panel" id="oil-supply" data-search-entry data-search-title="${t('FS25 canola oil: how many Oil Mills do I need?', 'FS25 菜籽油需要多少油坊？')}" data-search-aliases="${t('canola oil shortage|oil mill capacity|canola needed|canola oil production', '菜籽油不够|油坊产能|菜籽需求|菜籽油生产')}" data-search-status="${t('Historical community reference', '历史社区参考')}">
        <h2>${t('Plan canola supply and the extra Oil Mills you need', '先算菜籽供应，再决定添几座油坊')}</h2>
        <p>${t('Using the standard Oil Mill reference, 20 L canola makes 10 L oil, with 480 cycles per month: 4,800 L oil/month. A 6,000 L oil target needs 12,000 L canola and 2 Oil Mills in total. If you own 1, its monthly shortfall is 1,200 L oil: add 1 identical mill.', '普通油坊参考配方为 20 L 菜籽产 10 L 油，每月 480 轮，即 4,800 L 油。目标每月 6,000 L 油时，需要 12,000 L 菜籽和共 2 座油坊；已有 1 座时，月产能差 1,200 L 油，还需同规格油坊 1 座。')}</p>
        <p>${t('If two recipes share that budget, each gets 2,400 L/month and this target needs 3 mills. If they run independently, this recipe stays at 4,800 L/month and needs 2 mills—not one. Set the rule to match your building. The sheet’s shed variant is 480 L/month and is not the reference used here.', '若两条配方平分该产能，每条为 2,400 L/月，此目标共需 3 座；若独立运行，本配方仍为 4,800 L/月，共需 2 座，而不是 1 座。请按自己设施选择规则。表中棚屋版为 480 L/月，不是本工具载入的规格。')}</p>
        <p><a href="${zh ? '/zh' : ''}/games/fs25/oil-mill/">${t('Compare selling canola with making oil', '比较直卖油菜籽和榨油的收益')}</a></p>
        <p><a href="#fo-form" data-fs25-product="canola-oil">${t('Calculate with your Oil Mill', '用自己的油坊参数计算')}</a> · <a href="${source.sources.find(s => s.id === 'productions-guide-v143').url}" rel="noopener noreferrer">${t('Original author sheet, row 40', '原作者表，第40行')}</a></p>
      </section>
      <!-- FS25-OIL:END -->`;
}
function greenhouseMarkup(zh) {
  const t = (en, cn) => zh ? cn : en;
  const field = (id, label, attrs = '') => `<div class="calc-field"><label for="fg-${id}">${label}</label><input id="fg-${id}" type="number" inputmode="decimal" ${/min=/.test(attrs) ? '' : 'min="0"'} ${/step=/.test(attrs) ? '' : 'step="any"'} ${attrs}></div>`;
  const sourceUrl = source.sources.find(s => s.id === 'greenhouses-guide-v143').url;
  return `<!-- FS25-GREENHOUSE:START -->
      <form id="fg-form" hidden novalidate>
        <div class="fp-layout">
          <section class="calc-panel fp-target" aria-labelledby="fg-title">
            <h3 id="fg-title">${t('Your greenhouse lettuce target', '温室生菜目标')}</h3>
            <div class="calc-field"><label for="fg-variant">${t('Reference size — changing size loads its recipe', '参考型号——切换型号会载入对应参数')}</label><select id="fg-variant">${greenhouse.variants.map(v => `<option value="${v.id}"${v.id === greenhouse.defaultVariant ? ' selected' : ''}>${zh ? v.zhName : v.name} · ${v.outputCapacityPerMonth.toLocaleString('en-US')} L/${t('month', '月')}</option>`).join('')}</select></div>
            ${field('target', t('Lettuce target per month (L)', '每月生菜目标（L）'), `placeholder="${greenhouse.sampleTarget}"`)}
            ${field('owned', t('Matching greenhouses already owned (optional)', '已有同规格温室（可不填）'), 'step="1"')}
            ${field('tanker', t('Your water tanker capacity (L, optional)', '你的水车容量（L，可不填）'))}
            <p class="fp-src-note">${t('Blank owned count is unknown, not zero. Tanker capacity adds minimum delivery trips for this target; it is not water-storage capacity.', '现有数量空白不等于 0。填写水车容量后计算满足目标至少要运几趟；这里不是温室储水上限。')}</p>
            <div class="fp-actions"><button class="btn" type="submit">${t('Generate plan', '生成计划')}</button><button id="fg-reference" class="btn btn-outline" type="button">${t('Load greenhouse reference', '载入温室参考值')}</button><button id="fg-save" class="btn btn-outline" type="button" disabled>${t('Save settings', '保存设置')}</button></div>
            <p id="fg-status" class="fp-status" role="status"></p>
          </section>
          <section class="calc-panel fp-results" id="fg-result-panel" data-plan-state="empty" aria-labelledby="fg-results-title"><h3 id="fg-results-title">${t('Water & greenhouse plan', '供水与温室计划')}</h3><div id="fg-results" aria-live="polite"><p class="fp-empty">${t('Enter your target and facility values, or load a reference size.', '填写目标与设施参数，或载入对应型号的参考值。')}</p></div><div class="fp-actions"><button id="fg-copy" class="btn btn-outline" type="button" disabled>${t('Copy plan', '复制计划')}</button></div><p id="fg-copy-status" class="fp-status" role="status"></p><textarea id="fg-manual" class="fp-copy-manual" hidden readonly aria-label="${t('Plan text for manual copy', '手动复制计划文本')}"></textarea></section>
          <details id="fg-parameters" class="calc-panel fp-advanced"><summary>${t('Greenhouse recipe & capacity', '温室配比与产能')}</summary>
            <p class="fp-src-note">${t('Historical author sheet v1.4.3, Greenhouses tab, rows 6 / 15 / 24. Size changes output per cycle; these are not hydroponic or modded facilities. Replace the values if your save differs.', '历史原作者表 v1.4.3，Greenhouses 第6／15／24行。型号改变每轮产出；不包括水培或模组温室，存档数值不同时可修改。')}</p>
            <div class="fp-grid">${field('stock', t('Water already available for this production month (L, optional)', '本生产月可用存水（L，可不填）'))}${field('ratio', t('Water per 1 L lettuce (L)', '每 1 L 生菜需水（L）'))}${field('capacity', t('Lettuce output per production month (L)', '每生产运行月的生菜产量（L）'))}
            <div class="calc-field"><label for="fg-rule">${t('Capacity rule', '产能规则')}</label><select id="fg-rule"><option value="divided">${t('Active recipes share capacity', '启用的配方平分产能')}</option><option value="independent">${t('Other recipes do not reduce this recipe', '其他配方不减少本配方产能')}</option></select></div>
            ${field('lines', t('Active recipes per greenhouse', '每座温室启用的配方数'), 'min="1" max="8" step="1" value="1"')}</div>
            <p class="fp-src-note">${t('Water demand is for your lettuce target, not every crop or full-speed production. Enter available water to subtract it for this one month; blank means no stock has been credited, while 0 means you have none. Trips round upward. Water is not assumed free or automatically supplied.', '需水量按生菜目标计算，不是全部作物或全速运转总量。填写可用存水后仅抵扣本生产月；空白表示尚未抵扣，0 表示没有存水。运输趟数向上取整；不假定水源免费或自动补给。')}</p>
            <p><a href="${sourceUrl}" rel="noopener noreferrer">${t('Check the original greenhouse data', '核对原始温室数据')}</a></p>
          </details>
        </div>
      </form>
      <section class="calc-panel" id="greenhouse-water" data-search-entry data-search-title="${t('FS25 greenhouse water calculator: lettuce and tanker trips', 'FS25 温室生菜需水量与水车运输计算')}" data-search-aliases="${t('greenhouse water needed|lettuce production|greenhouse capacity|water tanker trips', '温室缺水|生菜需水|温室产能|水车几趟')}" data-search-status="${t('Historical community reference', '历史社区参考')}">
        <h2>${t('Size the greenhouse and the water deliveries together', '温室数量与送水次数一起算')}</h2>
        <p>${t('The author sheet records lettuce at 1,008 / 2,016 / 4,032 L per month in small / medium / large greenhouses, at 2 L water per 1 L lettuce. A 6,000 L lettuce target needs 12,000 L water and 2 large greenhouses in total. With one large greenhouse owned, the lettuce capacity gap is 1,968 L/month: add one matching building.', '原作者表记录小／中／大温室每月生菜产出为 1,008／2,016／4,032 L，配比为每 1 L 生菜需 2 L 水。目标每月 6,000 L 生菜，需要 12,000 L 水及共 2 座大型温室；已有 1 座时，生菜月产能差 1,968 L，还需同规格温室 1 座。')}</p>
        <p>${t('For an explicitly entered 5,000 L tanker with no water credited, that target takes at least 3 deliveries. With 3,000 L already available for this month, only 9,000 L remains to deliver: 2 trips. These are transport examples, not default vehicle or storage sizes. Two large greenhouses running the lettuce recipe at full speed instead produce 8,064 L lettuce and use 16,128 L water. Other active recipes are not included.', '假设填入 5,000 L 水车且未抵扣存水，这个目标至少需送 3 趟；本月已有 3,000 L 可用水时，只需再运 9,000 L，向上取整为 2 趟。这些是运输算例，不是默认车辆或储水容量。两座大型温室若生菜全速运行，则产 8,064 L 生菜、需 16,128 L 水；其他启用配方不在此计算内。')}</p>
        <p><a href="${zh ? '/zh' : ''}/games/fs25/greenhouse-lettuce/">${t('Combine small, medium and large greenhouses', '合算不同尺寸温室的产量和用水')}</a></p>
        <p><a href="#fg-form" data-fs25-product="greenhouse-lettuce">${t('Plan your water deliveries', '计算自己的供水计划')}</a> · <a href="${sourceUrl}" rel="noopener noreferrer">${t('Author source: Greenhouses tab', '原作者 Greenhouses 数据表')}</a></p>
      </section>
      <!-- FS25-GREENHOUSE:END -->`;
}
function orderSetupBeforeResults(html) {
  for (const prefix of ['fp', 'fo', 'fg']) {
    const settings = html.match(new RegExp('<details\\b[^>]*\\bid="'+prefix+'-parameters"[^>]*>[\\s\\S]*?<\\/details>'));
    const results = html.match(new RegExp('<section\\b[^>]*aria-labelledby="'+prefix+'-results-title"[^>]*>[\\s\\S]*?<\\/section>'));
    if (!settings || !results) fail(prefix+' setup/results section missing');
    if (settings.index > results.index) {
      html = html.replace(settings[0], '');
      html = html.replace(results[0], settings[0]+'\n          '+results[0]);
    }
    if (!html.includes('id="'+prefix+'-inputs"')) {
      const targetId = prefix === 'fp' ? 'fp-target-title' : prefix+'-title';
      const target = html.match(new RegExp('<section\\b[^>]*aria-labelledby="'+targetId+'"[^>]*>[\\s\\S]*?<\\/section>'));
      if (!target) fail(prefix+' target section missing');
      html = html.replace(target[0], '').replace(settings[0], '');
      html = html.replace(results[0], '<div class="fp-inputs" id="'+prefix+'-inputs">\n'+target[0]+'\n'+settings[0]+'\n</div>\n'+results[0]);
    }
  }
  return html;
}
for (const locale of ['', 'zh/']) {
  const file = path.join(root, locale, 'games/fs25/tools/production-planner/index.html');
  const current = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const selector = `<!-- FS25-PRODUCT:START --><div class="calc-field fp-product-picker"><label for="fp-product">${locale ? '选择目标产品' : 'Choose your target product'}</label><select id="fp-product"><option value="bread">${locale ? '面包：小麦 → 面粉 → 面包' : 'Bread: wheat → flour → bread'}</option><option value="canola-oil">${locale ? '菜籽油：菜籽 → 油' : 'Canola oil: canola → oil'}</option><option value="greenhouse-lettuce">${locale ? '温室生菜：水 → 生菜' : 'Greenhouse lettuce: water → lettuce'}</option></select></div><!-- FS25-PRODUCT:END -->`;
  let next = /<!-- FS25-PRODUCT:START -->/.test(current)
    ? current.replace(/<!-- FS25-PRODUCT:START -->[\s\S]*?<!-- FS25-PRODUCT:END -->/, selector)
    : current.replace('      <form id="fp-form"', `      ${selector}\n      <form id="fp-form"`);
  next = /<!-- FS25-OIL:START -->/.test(next)
    ? next.replace(/<!-- FS25-OIL:START -->[\s\S]*?<!-- FS25-OIL:END -->/, oilMarkup(Boolean(locale)))
    : next.replace('      </form>', `      </form>\n      ${oilMarkup(Boolean(locale))}`);
  next = /<!-- FS25-GREENHOUSE:START -->/.test(next)
    ? next.replace(/<!-- FS25-GREENHOUSE:START -->[\s\S]*?<!-- FS25-GREENHOUSE:END -->/, greenhouseMarkup(Boolean(locale)))
    : next.replace('<!-- FS25-OIL:END -->', `<!-- FS25-OIL:END -->\n      ${greenhouseMarkup(Boolean(locale))}`);
  next = orderSetupBeforeResults(next).replace(/^[\t ]+$/gm, '');
  if (process.argv.includes('--check')) {
    if (next !== current) fail(`${locale}planner oil markup is out of sync`);
  } else fs.writeFileSync(file, next);
}
console.log(`PASS: FS25 planner data and bilingual production sections ${process.argv.includes('--check') ? 'match' : 'generated from'} ${path.relative(root, sourcePath)}.`);

// The guide and the reverse planner use the same historical greenhouse rows.
function greenhouseGuide(zh) {
  const t = (en, cn) => zh ? cn : en;
  const prefix = zh ? '/zh' : '';

  const chain = source.additionalChains.find(c => c.id === 'greenhouse-lettuce');
  const ref = source.sources.find(s => s.id === chain.variants[0].sourceId);
  const fmt = n => n.toLocaleString('en-US');
  const rows = chain.variants.map(v => {
    const name = t(v.name, v.zhName);
    const water = v.outputCapacityPerMonth * v.inputPerOutput;
    return `        <tr><th scope="row">${name}</th><td>${fmt(v.outputCapacityPerMonth)}</td><td>${fmt(water)}</td><td><input type="number" min="0" step="1" placeholder="0" aria-label="${name} ${t('greenhouses','温室数量')}" data-size="${v.id}"></td></tr>`;
  }).join('\n');
  const title = t('FS25 Lettuce Production Chain – Yield Chart &amp; Water Calculator', '模拟农场 25 生菜产量表与温室用水计算器');
  const desc = t('Compare small, medium and large greenhouses in Farming Simulator 25. Combine different sizes to calculate monthly lettuce, water and tanker trips.', '对比模拟农场 25 小、中、大型温室。输入各尺寸数量、存水和水车容量，计算每月生菜产量、用水量与送水趟数。');
  const main = `  <main>
    <div class="container section gt-page gt-production">
      <nav class="breadcrumb"><a href="${prefix}/games/fs25/">Farming Simulator 25</a> / ${t('Greenhouse lettuce','温室生菜')}</nav>
      <h1>${t('Lettuce production &amp; water','生菜产量与温室用水')}</h1>
      <p>${t('One large greenhouse produces as much lettuce as two medium or four small ones. Each litre of lettuce takes 2 L of water.', '一座大型温室的生菜产量相当于两座中型或四座小型。每产 1 升生菜需要 2 升水。')}</p>
      <form id="lettuce-mix" class="calc-panel" autocomplete="off">
        <table>
          <caption>${t('Litres per month · lettuce only','月产量与用水量（升）· 只种生菜')} · <a href="${ref.url}" rel="noopener noreferrer">${t('Community sheet','社区表')} v${ref.edition}</a></caption>
          <thead><tr><th scope="col">${t('Size','尺寸')}</th><th scope="col">${t('Lettuce','生菜')}</th><th scope="col">${t('Water','用水')}</th><th scope="col">${t('Owned','数量')}</th></tr></thead>
          <tbody>
${rows}
          </tbody>
        </table>
        <div class="calc-row">
          <label class="calc-field">${t('Stored water (L)','已有水量（升）')}<input type="number" name="stock" min="0" step="any" placeholder="0"></label>
          <label class="calc-field">${t('Tanker size (L)','水车容量（升）')}<input type="number" name="tanker" min="0" step="any" placeholder="${t('Optional','选填')}"></label>
        </div>
        <output aria-live="polite">${t('Enter greenhouse counts to total your harvest.','填入温室数量，看每月收成。')}</output>
        <div class="mix-actions"><button type="button" class="btn" id="mix-example">${t('Try 1 large + 1 small','试算一大一小')}</button><button type="reset" class="btn btn-outline">${t('Reset','清空')}</button></div>
      </form>
      <h2>${t('When can you skip a water delivery?', '什么时候能少跑一趟？')}</h2>
      <p>${t('One large and one small greenhouse produce 5,040 L of lettuce at full capacity. They use 10,080 L of water. Two 5,000 L loads leave you just 80 L short. Start with at least 80 L on hand to avoid a third trip.', '一大一小两座温室满产生菜 5,040 升，需水 10,080 升。用 5,000 升的水车送两趟还差 80 升。月初存水至少 80 升，就能省下第三趟。')}</p>
      <p>${t('Allow for extra trips if you cannot unload a full tank. If another crop shares production time, check the','温室装不下一整车水时，实际趟数可能更多。若还种了其他作物，先查')} <a href="${prefix}/games/fs25/#shared-capacity">${t('shared capacity rule','产能分摊方式')}</a>${t('.', '。')}</p>
      <a href="${prefix}/games/fs25/tools/production-planner/#fg-form">${t('Start with a lettuce target instead →','按目标产量反算温室数量 →')}</a>
    </div>
  </main>`;
  return {title, desc, main};
}
function cropCalendar(zh) {
  const {crops, sources} = JSON.parse(fs.readFileSync(path.join(root,'data/fs25/crops.json'),'utf8'));
  const t = (en,cn) => zh ? cn : en;
  const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ').map((m,i)=>t(m,(i+1)+'月'));
  const label = n => months[n-1];
  const span = pair => !pair ? '—' : pair[0]===pair[1] ? label(pair[0]) :
    pair[0]===1 && pair[1]===12 ? t('Once mature','成熟后') : label(pair[0])+'–'+label(pair[1]);
  const title=t('FS25 Crop Calendar – Planting, Harvest, Yields &amp; Best Sell Months','FS25 作物日历｜播种、收获、每公顷产量和最佳出售月份');
  const desc=t('Choose a month to see what to sow, harvest or sell in Farming Simulator 25. Compare 25 crops and estimate litres for your field size.','按月份查看模拟农场 25 能种什么、收什么、什么时候卖，比较 25 种作物，按地块面积估算收成。');
  const columns = [t('Crop','作物'),t('Plant','播种'),t('Harvest','收获'),t('Best sell month','出售高价月'),t('L / ha','升 / 公顷'),t('Field (L)','地块产量（升）')];
  const rows=crops.map(c=>{
    const name=t(c.name,c.zh);
    const aliases=[c.name,c.zh,c.name+' yield',c.name+' planting', 'when to sell '+c.name,c.zh+'播种',c.zh+'收获',c.zh+'几月卖'];
    if(c.id==='corn') aliases.push('玉米','玉米几月收');
    const price=c.sell.length ? c.sell.map(label).join(' / ')+(c.sell.length>1?'*':'') : '—';
    return `          <tr id="crop-${c.id}" data-search-entry data-search-title="FS25 ${name} · ${t('Crop calendar','种植日历')}" data-search-status="${t('GIANTS manual &amp; price guides','官方手册与社区价格表')}" data-search-aliases="${aliases.join('|')}" data-sow="${c.sow}" data-harvest="${c.harvest||''}" data-sell="${c.sell}" data-yield="${c.litresPerHa||''}">
            <th scope="row">${name}</th><td data-label="${columns[1]}">${span(c.sow)}</td><td data-label="${columns[2]}">${span(c.harvest)}</td><td data-label="${columns[3]}">${price}</td><td data-label="${columns[4]}">${c.litresPerHa?.toLocaleString('en-US')||'—'}</td><td data-label="${columns[5]}" data-total>${c.litresPerHa?.toLocaleString('en-US')||'—'}</td>
          </tr>`;
  }).join('\n');
  const main=`  <main>
    <div class="container section gt-page crop-calendar">
      <nav class="breadcrumb"><a href="/${zh?'zh/':''}games/fs25/">Farming Simulator 25</a> / ${t('Field crops','大田作物')}</nav>
      <h1>${t('Crop calendar','作物种植日历')}</h1>
      <div id="calendar-controls" hidden>
        <div class="crop-months" role="group" aria-label="${t('Month','月份')}">${[t('Year','全年'),...months].map((m,i)=>`<button type="button" data-month="${i}" aria-pressed="${i===0}">${m}</button>`).join('')}</div>
        <div class="crop-controls">
          <div role="group" aria-label="${t('Activity','农事')}">${['sow','harvest','sell'].map((k,i)=>`<button type="button" data-activity="${k}" aria-pressed="${!i}">${t(['Plant','Harvest','Sell'][i],['播种','收获','出售'][i])}</button>`).join('')}</div>
          <label>${t('Crop','作物')}<input type="search" id="crop-query" placeholder="${t('Find a crop','查找作物')}"></label>
          <label>${t('Area (ha)','面积（公顷）')}<input id="crop-area" type="number" value="1" min="0" step="any" inputmode="decimal"></label>
          <button type="button" id="crop-sort" aria-pressed="false">${t('Highest yield','按产量排序')}</button>
          <button type="button" id="crop-clear">${t('Reset','重置')}</button>
        </div>
        <p id="crop-count" role="status"></p>
      </div>
      <table id="crop-calendar">
        <caption>${t('Seasonal growth · Manual yields · Check live prices before selling','季节生长 · 手册参考产量 · 出售前查看当日报价')}</caption>
        <thead><tr>${columns.map(v=>'<th scope="col">'+v+'</th>').join('')}</tr></thead>
        <tbody>
${rows}
        </tbody>
      </table>
      <p>${t('Wheat harvested in July can be held for January. Canola harvested in August usually peaks sooner, in December. Compare selling with','7 月收的小麦可留到次年 1 月再比价，8 月收的油菜籽可先看 12 月行情。也可以试算')} <a href="../bread/">${t('making bread','做面包')}</a> ${t('or','或')} <a href="../oil-mill/">${t('pressing oil','榨油')}</a>${t('.', '。')}</p>
      <details><summary>${t('Calendar notes &amp; sources','月份差异与数据来源')}</summary>
        <p>${t('Field totals scale the manual’s litres per hectare by area. Field care can change the result. Oilseed radish is green manure. Poplar has no agreed peak. * Spinach prices differ between guides: check August and October.', '地块产量按手册每公顷产量乘以面积，实际收成受田间管理影响。油萝卜作绿肥，杨树没有一致的高价月。* 菠菜高价月有分歧，8 月、10 月都可看价。')}</p>
        <p>${t('Corn dates are for grain. Chaff is earlier, in August and September. Potato harvest follows the calendar on page 13. Spinach uses the seasonal June–November window.', '玉米按籽粒收获，青贮切碎料可早至 8–9 月。马铃薯按手册第 13 页日历，菠菜按季节收获窗口 6–11 月。')}</p>
        <p><a href="${sources.manual}">GIANTS 9–10</a> · <a href="${sources.chart}">GIANTS 13</a> · <a href="${sources.grain}">FS25 Index</a> · <a href="${sources.prices}">BisectHosting</a> · <a href="${sources.comparison}">Walkthrough Forge</a></p>
      </details>
    </div>
  </main>`;
  return {main,title,desc};
}

const guides = [
  ['farm-planner','Farm planner','全年农场规划'],
  ['crop-profit','Crop profit','作物利润'],
  ['machinery','Machinery','农机选择'],
  ['livestock','Livestock','畜牧饲料'],
  ['livestock-profit','Livestock profit','牲畜盈利'],
  ['production-profit','Production profit','生产链利润'],
  ['starting-budget','Starting budget','开局预算'],
  ['crop-calendar', 'Crop calendar', '种植日历'],
  ['bread', 'Bread & flour', '面包与面粉'],
  ['oil-mill', 'Canola oil mill', '菜籽油厂'],
  ['greenhouse-lettuce', 'Greenhouse lettuce', '温室生菜']
];
function productionChart(zh) {
  const t = (en, cn) => zh ? cn : en;
  const base = zh ? '/zh/games/fs25/' : '/games/fs25/';
  const [bakery, mill] = source.chain.steps;
  const oil = source.additionalChains.find(c => c.id === 'canola-oil').steps[0];
  const house = source.additionalChains.find(c => c.id === 'greenhouse-lettuce').variants.find(v => v.id === 'large');
  const flour = bakery.inputPerOutput.value * bakery.outputCapacityPerMonth.value;
  const shortage = flour - mill.outputCapacityPerMonth.value;
  const units = n => n.toLocaleString('en-US') + ' L';
  const rows = [
    ['bread','fs25-planner',t('Bread','面包'),bakery.outputCapacityPerMonth.value,
      t('Flour','面粉'),flour,
      t('One wheat mill falls short by ','一座小麦磨坊还缺 ') + units(shortage) + t(' of flour.',' 面粉。')],
    ['oil-mill','fo-form',t('Canola oil','菜籽油'),oil.outputCapacityPerMonth.value,
      t('Canola','油菜籽'),oil.outputCapacityPerMonth.value * oil.inputPerOutput.value,
      t('Running sunflower oil too? Check shared capacity below.','同时榨葵花籽油？先看下方的产能分摊。')],
    ['greenhouse-lettuce','fg-form',t('Lettuce','生菜'),house.outputCapacityPerMonth,
      t('Water','水'),house.outputCapacityPerMonth * house.inputPerOutput,
      t('A 4,000 L tanker needs ','用 4,000 L 水车要送 ') + Math.ceil(house.outputCapacityPerMonth * house.inputPerOutput / 4000) + t(' trips.',' 趟。')]
  ];
  const title = t('FS25 production chart','FS25 生产链对照表');
  return `<div id="production-chart" class="gt-output" data-search-entry data-search-title="${title}" data-search-aliases="${t('FS25 production spreadsheet|lettuce production|flour shortage','生菜用水|面粉缺口|生产表')}">
        <h2>${title}</h2>
        <p>${t('Monthly output → input · Standard facilities, large greenhouse · Community sheet v1.4.3','单配方月产量 · 普通设施、大型温室 · 社区表 v1.4.3')}</p>
        ${rows.map(([slug,anchor,label,output,input,amount,note]) => `<div class="gt-flow">
          <a href="${base}${slug}/"><strong>${label}</strong> ${units(output)}</a>
          <span>${zh ? '需' + input + ' ' + units(amount) : units(amount) + ' ' + input.toLowerCase()}</span>
          <span>${note}</span>
          <a href="${base}tools/production-planner/#${anchor}" aria-label="${t('Calculate ','计算')}${label}">${t('Calculate','换算')}</a>
        </div>`).join('')}
      </div>`;
}

function guideLinks(zh, current) {
  const links = guides.filter(([slug]) => current ? slug !== current : !['farm-planner', 'crop-profit', 'crop-calendar', 'bread', 'oil-mill', 'greenhouse-lettuce'].includes(slug)).map(([slug, en, cn]) =>
    `<a href="/${zh ? 'zh/' : ''}games/fs25/${slug}/">${zh ? cn : en}</a>`);
  return `<nav class="gt-guide-links" aria-label="${zh ? '农场攻略' : 'Farm guides'}"><strong>${zh ? '农场攻略' : 'Farm guides'}</strong>${links.join('')}</nav>`;
}

function millGuide(zh, slug) {
  const t = (en, cn) => zh ? cn : en;
  const bread = slug === 'bread';
  const ref = source.sources.find(s => s.id === 'productions-guide-v143');
  const title = bread ? t('FS25 Bread Production – Wheat, Flour &amp; Bakery Calculator', 'FS25 面包生产攻略｜小麦、面粉与面包房产量计算') :
    t('FS25 Oil Mill – Canola Oil vs Selling Canola Calculator', 'FS25 油厂攻略｜油菜籽直接卖还是榨油？');
  const desc = bread ? t('Calculate bread from your wheat, stored flour, grain mills and bakeries. Check the 720 L flour gap and compare topping up with adding another mill.', '用库存小麦、面粉、磨坊和面包房数量算本月能做多少面包，查满产缺口和剩余原料。') :
    t('Enter your canola and oil prices to find the break-even selling price, monthly output and extra income from processing at an FS25 Oil Mill.', '输入油菜籽和菜籽油报价、加工费，比较两种卖法的收入，算出保本油价、当月产量和剩余油菜籽。');
  const fields = bread ? [
    ['wheat', 'Wheat (L)', '小麦（升）', 12600], ['flour', 'Stored flour (L)', '已有面粉（升）', 0],
    ['mills', 'Grain mills', '谷物磨坊（座）', 1], ['bakeries', 'Bakeries', '面包房（座）', 1]
  ] : [
    ['seed', 'Canola (L)', '油菜籽（升）', 12000], ['mills', 'Oil mills', '油厂（座）', 1],
    ['raw', 'Canola price / 1,000 L', '油菜籽每千升售价', 1000, true], ['price', 'Oil price / 1,000 L', '菜籽油每千升售价', 2200, true],
    ['fees', 'Total extra cost this month', '本月额外总成本', 480, true]
  ];
  const inputs = fields.map(([key, en, cn, example, money]) =>
    `<label class="calc-field">${t(en, cn)}<input name="${key}" type="number" required min="0" step="${money ? '0.01' : '1'}" placeholder="${example}"></label>`).join('\n          ');
  const main = `  <main>
    <div class="container section gt-page gt-production">
      <nav class="breadcrumb"><a href="/${zh ? 'zh/' : ''}games/fs25/">Farming Simulator 25</a> / ${bread ? t('Bakery','面包房') : t('Oil mill','油厂')}</nav>
      <h1>${bread ? t('How much bread can you bake?', '库存够做多少面包？') : t('Sell canola or make oil?', '油菜籽直接卖还是榨油？')}</h1>
      <p>${bread ? t('One wheat mill supplies 5,040 L of bread a month. Another 720 L of flour brings one bakery to its 5,400 L limit.', '一座磨坊每月磨出的小麦粉够做 5,040 升面包。再补 720 升面粉，一座面包房就能满产 5,400 升。') :
        t('At equal volume, oil must sell for more than twice the canola price to cover any processing costs. One mill takes up to 9,600 L of canola a month.', '同样按千升报价，油价要超过油菜籽价格的两倍，才有余钱支付加工费。一座油厂每月最多处理 9,600 升油菜籽。')}</p>
      <form class="calc-panel" data-mill-guide="${slug}" autocomplete="off">
        <p class="gt-reference"><a href="${ref.url}" rel="noopener noreferrer">${t('Community sheet','社区表')} v${ref.edition}</a> · ${t('Standard buildings, one recipe per building','普通设施，每座只开一种配方')}</p>
        <div class="calc-row">
          ${inputs}
        </div>
        <output aria-live="polite">${t('Fill in all fields or try the example.', '填完各项或载入示例。')}</output>
        <div class="mix-actions"><button type="button" class="btn" data-example>${t('Try example','载入示例')}</button><button type="reset" class="btn btn-outline">${t('Reset','清空')}</button></div>
      </form>
      ${bread ? `<h2>${t('Where the 720 L gap comes from', '为什么差 720 升面粉？')}</h2>
      <ol>
        <li>${t('Mill 12,600 L of wheat. Each 5 L makes 4 L of flour. After 2,520 cycles the mill stops at 10,080 L of flour for the month.', '投入 12,600 升小麦。每 5 升磨出 4 升面粉，每月最多磨 2,520 轮，得到 10,080 升面粉。')}</li>
        <li>${t('Each bakery cycle uses 90 L of flour for 45 L of bread. The mill covers 112 of 120 cycles. The last eight need 720 L of flour.', '面包房每轮消耗 90 升面粉，做出 45 升面包。磨坊够供 112 轮，剩下 8 轮还要 720 升面粉。')}</li>
        <li>${t('For one month, use stored flour. For a recurring shortfall, a second mill needs another 900 L of wheat each month to close the gap.', '只差这一个月，用库存面粉补齐。若每月都缺，第二座磨坊每月还要多吃进 900 升小麦才能补足。')}</li>
      </ol>
      <p>${t('Less than 90 L of flour left? It carries over until the next complete batch. This calculation assumes flour reaches the bakery in time.', '不足 90 升的面粉留到下一轮。以上计算按面粉及时送达面包房估算。')}</p>` :
        `<h2>${t('What happens to a 12,000 L harvest?', '收获 12,000 升油菜籽能榨多少油？')}</h2>
      <p>${t('One cycle turns 20 L of canola into 10 L of oil. In 480 cycles one mill makes 4,800 L of oil and leaves 2,400 L of seed. A second mill can process that remainder in 120 cycles, or keep it for next month.', '每轮 20 升油菜籽榨出 10 升油。一座油厂一个月运行 480 轮，产油 4,800 升，剩下 2,400 升油菜籽。第二座油厂再跑 120 轮就能榨完，也可以留到下月。')}</p>
      <h2>${t('What price makes oil worthwhile?', '卖到多少才划算？')}</h2>
      <p>${t('Example prices per 1,000 L: canola 1,000, oil 2,200. Selling the processed portion raw brings in 9,600. Selling the oil brings in 10,560. After 480 in extra costs, processing earns 480 more. The break-even oil price is 2,100.', '举例，每千升油菜籽卖 1,000，油卖 2,200。拿去加工的那部分油菜籽直接卖能收 9,600，榨油后卖得 10,560。扣掉 480 额外成本，净多赚 480，保本油价是每千升 2,100。')}</p>
      <p>${t('Count only extra expenses such as processing and additional hauling. The unused seed stays yours in both cases.', '只填榨油、额外运输等新增费用。两种方案都保留未加工的油菜籽。')}</p>`}
      <a href="/${zh ? 'zh/' : ''}games/fs25/tools/production-planner/#${bread ? 'fs25-planner' : 'fo-form'}">${t('Plan from a target or change recipe rates →','按目标反算或调整配方参数 →')}</a>
    </div>
  </main>`;
  return {title, desc, main};
}

function guidePage(zh, slug) {
  const prefix = zh ? '/zh' : '';
  const route = '/games/fs25/' + slug + '/';
  const hub = fs.readFileSync(path.join(root, prefix.slice(1), 'games/fs25/index.html'), 'utf8').replace(/\r\n/g, '\n');
  const lettuce = slug === 'greenhouse-lettuce';
  const calendar = slug === 'crop-calendar';
  const whole = slug==='farm-planner';
  const farm = whole || ['crop-profit','machinery','livestock','livestock-profit','production-profit','starting-budget'].includes(slug);
  const {title, desc, main} = whole ? require('./render-fs25-whole.cjs')(zh) : farm ? require('./render-fs25-farm.cjs')(slug,zh) : calendar ? cropCalendar(zh) : lettuce ? greenhouseGuide(zh) : millGuide(zh, slug);
  const aliases = {
    'farm-planner': zh ? '种植方案推荐|农机投资回报|多年经营收益预测|季节价格|仓储成本|轮作方案|经营收益走势图|农场方案对比|跨季库存|贷款还款模拟|全年农场规划|完整农场规划|现金流|农场规划器' : 'Planting recommendation|Equipment ROI|Farm profit forecast|Seasonal prices|Storage cost|Crop rotation|Income chart|Loan simulator|Crop storage|Compare farms|Whole farm planner|Farm planner|Monthly cash flow',
    'livestock-profit': zh ? '牲畜盈利|牲畜盈利对比|养殖收益|养鸡利润' : 'Livestock profit|Animal income|Animal profitability',
    'production-profit': zh ? '生产链利润|加工收益|加工利润' : 'Production chain profit|Processing margin|Production profit',
    'starting-budget': zh ? '农场开局预算|开局资金|开局预算' : 'Starting budget|Starting farm budget|Startup costs',
    'crop-profit': zh ? '作物利润|保本价|种地收益' : 'Crop profit|Break even price|Profit per hectare',
    machinery: zh ? '农机选择|租农机|播种机|割台' : 'Machinery|Equipment|Lease or buy|Header',
    livestock: zh ? '畜牧养殖|饲料用量|奶牛|养鸡' : 'Livestock|Animal feed|Cows|Chickens',
    'crop-calendar': zh ? '作物日历|播种月份|最佳出售月份|产量对照|种植日历' : 'Crop calendar|planting calendar|harvest calendar|best sell months|crop yields',
    bread: zh ? '面包|面包房|小麦面包|面包生产' : 'Bread|Bakery|Wheat bread|Bread production',
    'oil-mill': zh ? '油厂|油坊|菜籽油|菜籽油厂' : 'Oil mill|Canola oil|Canola oil mill|Canola vs oil',
    'greenhouse-lettuce': zh ? '温室生菜|生菜|温室生菜产量表' : 'Lettuce|Greenhouse lettuce|Lettuce production chain'
  };
  const script = whole ? 'fs25-whole.js?v=20261220-outlook' : farm ? "fs25-farm.js?v=20261219-income" : calendar ? 'fs25-calendar.js?v=20261219' : lettuce ? 'fs25-lettuce.js?v=20261218' : 'fs25-mills.js?v=20261219';
  return hub.replace(/game-tools[.]css[?]v=[^"]+/, whole ? 'game-tools.css?v=20261220-outlook' : farm ? 'game-tools.css?v=20261219-income' : calendar ? 'game-tools.css?v=20261219-calendar' : 'game-tools.css?v=20261219-guides')
    .replace(/<title>.*?<\/title>/, '<title>' + title + '</title>')
    .replace(/<meta name="description"[^>]+>/, '<meta name="description" content="' + desc + '">')
    .replaceAll('theranchersguide.com/games/fs25/"', 'theranchersguide.com' + route + '"')
    .replaceAll('theranchersguide.com/zh/games/fs25/"', 'theranchersguide.com/zh' + route + '"')
    .replace(/  <main>[\s\S]*?<\/main>/, main.replace('<main>', '<main data-search-aliases="' + aliases[slug] + '">').replace('</main>', guideLinks(zh, slug) + '</main>'))
    .replace('</body>', (calendar || farm ? '' : '  <script src="/assets/js/fs25-planner-data.js?v=20261024-capacity1" defer></script>\n') + '  <script src="/assets/js/' + script + '" defer></script>\n</body>');
}
for (const locale of ['', 'zh/']) {
  const hubFile = path.join(root, locale, 'games/fs25/index.html');
  const hub = fs.readFileSync(hubFile, 'utf8');
  const updated = hub.replace(/<div id="production-chart"[^]*?(?=\n      <\/nav>)/, productionChart(Boolean(locale)))
    .replace(/<nav class="gt-guide-links"[^]*?<\/nav>/, guideLinks(Boolean(locale)));
  if (!hub.includes('class="gt-guide-links"')) fail('Missing guide navigation in ' + hubFile);
  if (process.argv.includes('--check')) {
    if (hub !== updated) fail('Rebuild ' + hubFile);
  } else if (hub !== updated) fs.writeFileSync(hubFile, updated);
  for (const [slug] of guides) {
    const dest = path.join(root, locale, 'games/fs25', slug, 'index.html');
    const html = guidePage(Boolean(locale), slug);
    if (process.argv.includes('--check')) {
      if (!fs.existsSync(dest) || fs.readFileSync(dest, 'utf8').replace(/\r\n/g, '\n') !== html) fail('Rebuild ' + dest);
    } else {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, html);
    }
  }
}
