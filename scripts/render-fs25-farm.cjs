const { crops, sources: cropSources } = require('../data/fs25/crops.json');
const { machines, animals, sources } = require('../data/fs25/farm.json');

module.exports = function farmGuide(slug, zh) {
  const t = (en, cn) => zh ? cn : en;
  const root = (zh ? '/zh' : '') + '/games/fs25/';
  const name = c => t(c.name,c.zh);
  const field = (key,label,value='',min=0,step='any') =>
    `<label>${label}<input name="${key}" type="number" required min="${min}" step="${step}" value="${value}" inputmode="${step===1?'numeric':'decimal'}"></label>`;
  const calculator = (inputs, labels, action='') =>
    `<form class="farm-form"><div class="farm-inputs">${inputs.join('')}</div>
    <dl aria-live="polite">${labels.map(label=>`<div><dt>${label}</dt><dd>—</dd></div>`).join('')}</dl>${action}</form>`;
  const link = (url,label)=>`<a href="${url.replaceAll('&','&amp;')}">${label}</a>`;
  let heading,desc,body,refs;
  const choices = rows => `<div class="farm-picks" role="group" aria-label="${heading}">${rows.map(([label,values],i)=>
    `<button type="button" aria-pressed="${i===0}" data-plan="${i}" data-values='${JSON.stringify(values)}'>${label}</button>`).join('')}</div>`;
  const compare = `<button class="btn" type="submit">${t('Compare scenarios','加入对比')}</button>`;
  const snapshots = title => `<section hidden data-list><h2>${title}</h2><ol></ol><button type="button" data-clear>${t('Clear comparison','清空对比')}</button></section>`;
  if (slug === 'livestock-profit') {
    heading=t('Livestock profit comparison','牲畜盈利对比');
    desc=t('Compare livestock by monthly net income, profit per animal and months to recover setup costs.','按月净收益、单只收益和回本时间，比较不同规模的养殖方案。');
    const scenarios=animals.map(([a,b])=>[t(a,b),{}]);
    body=choices(scenarios)+`<h2><span data-current>${scenarios[0][0]}</span> · ${t('One month','一个月')}</h2>`+
      calculator([
        field('heads',t('Animals','饲养数量'),1,1,1),
        field('sales',t('Total sales / month','全群月销售额')),
        field('feed',t('Feed cost / month','月饲料成本')),
        field('overhead',t('Other costs / month','其他月支出'),0),
        field('setup',t('Housing + initial herd','畜舍和首批购入成本'),0)
      ],[t('Monthly net','月净收益'),t('Net per animal','每只月净收益'),t('Annualized net','年化净收益'),t('Payback (months)','回本月数')],compare)+
      `<p>${t('Use monthly averages for irregular sales. Value homegrown feed at its sale price.','分批出售按月均收入填，自产饲料按直接出售的价值计。')}
      ${link(root+'livestock/',t('Plan feed reserves','算饲料库存'))}</p>`+
      snapshots(t('Monthly net, highest first','按月净收益排序'));
    refs=link(sources[1],t('Animal products','牲畜产物'));
  } else if (slug === 'production-profit') {
    heading=t('Production chain profit','生产链利润');
    desc=t('Compare selling inputs with processing flour, bread, canola oil or lettuce. Find the break-even selling price.','比较原料直卖与加工收入，计算面粉、面包、菜籽油和生菜的保本售价。');
    const data=require('../data/fs25/production.json');
    const {bakery,mill,oil,lettuce,whole}=module.exports.batches();
    const scenarios=[
      [t('Wheat → bread','小麦 → 面包'),whole],
      [t('Wheat → flour','小麦 → 面粉'),mill],
      [t('Flour → bread','面粉 → 面包'),bakery],
      [t('Canola → oil','油菜籽 → 菜籽油'),oil],
      [t('Water → lettuce','水 → 生菜'),lettuce]
    ].map(([name,r])=>[name,{raw:r.inputPerCycle,product:r.outputPerCycle}]);
    body=choices(scenarios)+`<h2><span data-current>${scenarios[0][0]}</span></h2>`+
      calculator([
        field('raw',t('Input per batch (L)','每批原料（升）'),whole.inputPerCycle,0.0001),
        field('product',t('Output per batch (L)','每批成品（升）'),whole.outputPerCycle,0.0001),
        field('batches',t('Batches','批数'),1,1,1),
        field('rawPrice',t('Input value / 1,000 L','原料价值（每千升）')),
        field('productPrice',t('Product price / 1,000 L','成品售价（每千升）')),
        field('fees',t('Total processing + freight','全部加工及额外运费'),0)
      ],[t('Processing advantage','加工增收'),t('Input value','原料价值'),t('Product sales','成品销售额'),t('Break-even / 1,000 L','保本价（每千升）')],compare)+
      `<p>${t('Use the same period for batches and fees. For bread from wheat, include both the mill and bakery.','批数和支出按同一时段填。小麦做面包要合计磨坊和面包房的费用。')}
      ${link(root+'tools/production-planner/',t('Check capacity','核对产能'))}</p>`+
      snapshots(t('Gain over selling inputs','按加工增收排序'));
    refs=[1,0].map(i=>link(data.sources[i].url,i?t('Standard recipes','普通设施配方'):t('Large greenhouse','大型温室'))).join(' · ')+' · v1.4.3';
  } else if (slug === 'starting-budget') {
    heading=t('Starting farm budget','农场开局预算');
    desc=t('Plan a first harvest with land, equipment, seeds and monthly bills. Compare buying machinery with leasing it.','把买地、农机、种子和月支出算到首次回款，比较购机和租机的资金缺口。');
    body=calculator([
      field('cash',t('Starting cash','可用资金')),
      field('land',t('Land + buildings','土地与建筑'),0),
      field('supplies',t('Seed, fertilizer, fuel','种子、化肥和燃油'),0),
      field('monthly',t('Monthly bills','每月固定支出'),0),
      field('wait',t('Months to first sale','首次回款前月数'),1,0,1),
      field('reserve',t('Emergency reserve','应急预留'),0),
      field('purchase',t('Buy equipment','设备买入总价')),
      field('lease',t('Lease until first sale','回款前总租金'))
    ],[t('Equipment budget','可用设备预算'),t('Balance if buying','买断后结余'),t('Balance if leasing','租用后结余'),t('Minimum cash needed','最低开局资金')],compare)+
      `<p>${t('Negative balances show the shortfall before the first sale. Include the reserve once.','负数表示首次回款前的资金缺口，结余已扣除应急预留。')}
      ${link(root+'machinery/#lease',t('Long-term lease vs buy','算长期租买成本'))} · ${link(root+'crop-calendar/',t('Harvest dates','查收获月份'))}</p>`+
      snapshots(t('Lowest starting cash first','按最低开局资金排序'));
    refs='';
  } else if (slug === 'crop-profit') {
    heading=t('Crop profit calculator','作物利润计算器');
    desc=t('Compare net profit per hectare and break-even prices using your own field size, sale price and costs.','用地块面积、售价和成本，对比每公顷净收益与保本价。');
    const options=crops.filter(c=>c.litresPerHa).map(c=>
      `<button type="button" data-key="${c.id}" data-yield="${c.litresPerHa}" aria-pressed="${c.id==='wheat'}">${name(c)}</button>`).join('');
    body=`<div class="farm-picks" role="group" aria-label="${t('Crop','作物')}">${options}</div>
      <h2><span data-current>${name(crops[0])}</span> · ${t('One harvest','单次收获')}</h2>
      ${calculator([
        field('area',t('Area (ha)','面积（公顷）'),1,0.0001),
        field('yieldRate',t('Yield (L/ha)','产量（升/公顷）'),crops[0].litresPerHa,0.0001),
        field('price',t('Sale price / 1,000 L','售价（每千升）')),
        field('cost',t('Field costs / ha','种植成本（每公顷）'),0),
        field('extra',t('Other costs, total','租机等额外总支出'),0)
      ],[t('Net / ha','每公顷净收益'),t('Net profit','净收益'),t('Revenue','销售收入'),t('Break-even / 1,000 L','保本价（每千升）')],
      `<button class="btn" type="submit">${t('Add to comparison','加入对比')}</button>`)}
      <p>${t('Use your harvest yield. Include seed, fertilizer and fuel once. Straw sales are excluded.','产量可按实收修改。种子、肥料、燃油各计一次，不含秸秆收入。')}
      ${link(root+'crop-calendar/#crop-wheat',t('Sale months','出售月份')).replace('<a ','<a data-month ')}</p>
      <section hidden data-list><h2>${t('Ranked by net profit per hectare','按每公顷净收益排序')}</h2><ol></ol><button type="button" data-clear>${t('Clear comparison','清空对比')}</button></section>`;
    refs=link(cropSources.manual,t('Reference yields','参考产量'));
  } else if (slug === 'machinery') {
    heading=t('Machinery by crop','按作物选农机');
    desc=t('Find compatible planting and harvesting equipment, then compare renting with buying.','按作物查播种机、收割机和割台，算出买断比租用划算的作业次数。');
    const rows=machines.map(([ids,en,cn,a,b])=>{
      const labels=ids.split(' ').map(id=>name(crops.find(c=>c.id===id)));
      return `<tr><th scope="row">${labels.join(t(', ','、'))}</th><td>${t(en,cn)}</td><td>${t(a,b)}</td></tr>`;
    }).join('');
    body=`<label>${t('Find a crop or attachment','查作物或机具')}<input type="search" placeholder="${t('Corn, grain header…','玉米、谷物割台…')}"></label>
      <p>${t('Match crop icons and tractor power in the shop. Corn and sunflowers can share a corn header.','在商店核对作物图标和拖拉机功率。玉米和向日葵可共用玉米割台。')} <a href="#lease">${t('Compare costs','比较租买成本')}</a></p>
      <table><thead><tr><th>${t('Crop','作物')}</th><th>${t('Plant','种植')}</th><th>${t('Harvest','收获')}</th></tr></thead><tbody>${rows}</tbody></table>
      <p hidden data-empty>${t('No matches. Clear the search to see all crops.','未匹配，清空搜索查看全部。')}</p>
      <h2 id="lease">${t('Lease or buy?','租用还是买断？')}</h2>
      ${calculator([field('buy',t('Purchase price','买入价'),'',0.01),field('resale',t('Expected resale','预计转售价'),0),field('rent',t('Full lease cost per job','每次租用总费用'),'',0.01),field('jobs',t('Jobs planned','预计作业次数'),1,1,1)],
        [t('Jobs to break even','回本次数'),t('Total leasing','总租金'),t('Buy less resale','买入减转售'),t('Cheaper option','更省钱')])}
      <p>${t('Include daily and hourly lease fees. Excludes repairs and interest.','租金含日费和时费，不计维修和利息。')}</p>`;
    refs=link(sources[3],t('Seeders and planters','播种设备'))+' · '+link(sources[2],t('Crop guides','作物指南'));
  } else {
    heading=t('Livestock feed planner','畜牧饲料规划');
    desc=t('Check feed and products by animal, then work out how much feed to store for winter.','查各类牲畜的饲料和产物，按每月用量算越冬备料。');
    body=`<h2>${t('Winter feed','越冬要备多少料？')}</h2>
      ${calculator([field('count',t('Animals','数量（只）'),1,1,1),field('rate',t('L per animal per month','每只月耗料（升）'),'',0.0001),field('months',t('Months','备料月数'),3,1,1),field('stock',t('In stock (L)','现有饲料（升）'),0)],
      [t('Shortfall (L)','还缺（升）'),t('Total (L)','总需求（升）'),t('Monthly (L)','每月用量（升）'),t('Months covered','库存可用（月）')])}
      <p>${t('For a stable herd, divide one month’s feed use by the head count. Calculate each feed separately.','数量不变时，用整群月耗料量除以只数。每种饲料单独算。')}</p>
      <h2>${t('Feed and products','饲料与产物')}</h2>
      <table><thead><tr><th>${t('Animal','动物')}</th><th>${t('Feed','饲料')}</th><th>${t('Product','产物')}</th></tr></thead><tbody>${animals.map(([a,b,c,d,e,f])=>`<tr><th scope="row">${t(a,b)}</th><td>${t(c,d)}</td><td>${t(e,f)}</td></tr>`).join('')}</tbody></table>
      <p>${t('For dairy cows, mix hay, silage, straw and mineral feed in a mixer wagon. Keep the mix indicators in range before unloading.','给奶牛配全混合日粮时，用搅拌车混合干草、青贮、秸秆和矿物饲料，配比条达标再卸料。')}</p>`;
    refs=link(sources[1],t('Animal care and TMR','养殖与日粮配制'));
  }
  return { title:'FS25 '+heading+' | Farming Simulator 25', desc,
    main:`  <main><div class="container section gt-page farm" data-farm="${slug}">
      <nav class="breadcrumb">${link(root,'Farming Simulator 25')}</nav>
      <h1>${heading}</h1>${body}${refs ? '<p class="farm-source">'+(slug==='production-profit'?'':'GIANTS · ')+refs+'</p>' : ''}</div></main>` };
};

module.exports.batches=function batches(){
    const data=require('../data/fs25/production.json');
    const [bakery,mill]=data.chain.steps.map(s=>s.inputPerOutput.evidence);
    const [oil,lettuce]=data.additionalChains.map(c=>c.steps[0].inputPerOutput.evidence);
    // Combine whole batches with no intermediate flour left over.
    const gcd=(a,b)=>b?gcd(b,a%b):a;
    const divisor=gcd(bakery.inputPerCycle,mill.outputPerCycle);
    const whole={inputPerCycle:mill.inputPerCycle*bakery.inputPerCycle/divisor,outputPerCycle:bakery.outputPerCycle*mill.outputPerCycle/divisor};
    return {bakery,mill,oil,lettuce,whole};
};
