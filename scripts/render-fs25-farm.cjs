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
  if (slug === 'crop-profit') {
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
      <h1>${heading}</h1>${body}<p class="farm-source">GIANTS · ${refs}</p></div></main>` };
};
