const {crops}=require('../data/fs25/crops.json');
const {animals,machines}=require('../data/fs25/farm.json');
module.exports=function wholeFarm(zh) {
  const t=(a,b)=>zh?b:a;
  const root=(zh?'/zh':'')+'/games/fs25/';
  const fields={};
  for (const c of crops.filter(c=>c.litresPerHa)) {
    const [,a,b,d,e]=machines.find(row=>row[0].split(' ').includes(c.id));
    fields[c.id]={name:t(c.name,c.zh),yieldRate:c.litresPerHa,sow:c.sow,harvest:c.harvest,machine:t(a,b)+' → '+t(d,e)};
  }
  const herds={};
  const ids=['chickens','sheep','goats','cows','buffalo','pigs','horses'];
  const options=['wheat barley sorghum','grass','grass','grass','grass','corn sorghum','oat sorghum'];
  animals.forEach(([en,cn],i)=>herds[ids[i]]={name:t(en,cn),feeds:options[i].split(' ')});
  const {whole,mill,oil}=require('./render-fs25-farm.cjs').batches();
  const lines={
    bread:{name:t('Wheat → bread','小麦 → 面包'),crop:'wheat',input:whole.inputPerCycle,output:whole.outputPerCycle},
    flour:{name:t('Wheat → flour','小麦 → 面粉'),crop:'wheat',input:mill.inputPerCycle,output:mill.outputPerCycle},
    oil:{name:t('Canola → oil','油菜籽 → 菜籽油'),crop:'canola',input:oil.inputPerCycle,output:oil.outputPerCycle}
  };
  const catalog={fields,herds,lines};
  const field=(name,label,min=0,attrs='')=>`<label>${label}<input name="${name}" type="number" required min="${min}" inputmode="decimal" ${attrs||'step="any"'}></label>`;
  const block=(group,title,action,tip,url,link)=>`<section class="plan-box">
      <h2>${title}</h2><div data-group="${group}"></div>
      <details><summary>${action}</summary><div class="farm-picks">${Object.entries(catalog[group]).map(([k,c])=>`<button type="button" data-add="${group}" data-key="${k}">${c.name}</button>`).join('')}</div></details>
      <p>${tip} <a href="${root+url}/">${link}</a></p></section>`;
  const heads=labels=>'<thead><tr>'+labels.split('|').map(l=>'<th scope="col">'+l+'</th>').join('')+'</tr></thead>';
  const heading=t('Whole farm planner','全年农场规划');
  const desc=t('Allocate harvests across animal feed, production and sales. Compare equipment costs and check cash before each payday.','把收成分给养殖、加工和出售，比较租买方案，查未来十二个月的资金缺口。');
  return {title:'FS25 '+heading+' | Farming Simulator 25',desc,main:`  <main><div class="container section gt-page farm whole" data-whole-farm>
    <nav class="breadcrumb"><a href="${root}">Farming Simulator 25</a></nav>
    <h1>${heading}</h1>
    <div class="plan-bar"><a hidden href="#cash-flow" data-jump>${t("Cash flow ↓","现金流 ↓")}</a><button type="button" data-demo>${t('Example','小麦示例')}</button><button type="button" data-reset>${t('Clear plan','清空规划')}</button></div>
    <noscript>${t('Enable JavaScript for calculations.','请启用 JavaScript 计算。')}</noscript>
    <form>
    <div class="plan-columns">
      <section class="plan-box"><h2>${t('Starting funds','起始资金')}</h2><div class="farm-inputs">
      ${field('cash',t('Cash on hand','可用现金'))}${field('start',t('Start month (1–12)','起始月份（1–12）'),1,'max="12" step="1"')}
      ${field('fixed',t('Land, buildings, animals','土地、设施、牲畜'))}${field('bills',t('Fixed costs / month','每月固定支出'))}</div>
      <h3>${t('Equipment','农机')}</h3><div class="farm-picks" data-choice="rent"><button type="button" data-option="false">${t('Buy','买断')}</button><button type="button" data-option="true">${t('Lease','租用')}</button></div>
      <div class="farm-inputs">${field('purchase',t('Purchase total','买入总价'))}${field('lease',t('Monthly lease','每月租金'))}</div>
      <p><a href="${root}machinery/">${t('Compare equipment','查看农机搭配')}</a></p></section>
      <div>${block('fields',t('Fields','种植'),t('Add crop','添加作物'),t('One harvest per crop. Field costs paid up front.','同种作物合计一季，种植费期初扣除。'),'crop-calendar',t('Calendar','种植日历'))}
      ${block('herds',t('Livestock','养殖'),t('Add animals','添加牲畜'),t('Buy shortfalls monthly. Include supplements in other costs.','缺料按月买，补充饲料计入其他支出。'),'livestock',t('Feed guide','饲料表'))}
      ${block('lines',t('Processing','加工'),t('Add production','添加产线'),t('After feed, allocate whole batches in listed order. Sell the rest at harvest.','先留足年内饲料，再按添加顺序分配整批原料，余量当月卖出。'),'production-profit',t('Batch margins','加工增收'))}</div>
    </div>
    <button class="btn" type="submit">${t('View cash flow','查看现金流')}</button>
    </form>
    <p hidden data-save-error>${t('Browser storage unavailable.','浏览器无法保存规划。')}</p>
    <p data-incomplete>${t('Fill in empty fields or try the example.','填完空白项，或试算示例。')}</p>
    <section data-report hidden id="cash-flow">
      <h2>${t('12-month outlook','未来 12 个月')}</h2>
      <dl aria-live="polite">${t('Closing cash|Cash change|Funding gap|Feed bought (L)','期末现金|现金净变化|最大缺口|外购饲料（升）').split('|').map(l=>'<div><dt>'+l+'</dt><dd></dd></div>').join('')}</dl>
      <p data-idle></p><p data-feed-total></p>
      <div data-split class="plan-scroll"><table><caption>${t('Harvest allocation (L)','收成分配（升）')}</caption>${heads(t('Crop|Harvest|Feed|Process|Sell','作物|收成|留饲料|加工|直卖'))}<tbody></tbody></table></div>
      <div class="plan-scroll" tabindex="0"><table><caption>${t('Monthly cash flow · costs before sales','月度现金流 · 先扣款，后回款')}</caption>${heads(t('Month|Paid|Before sales|Crops|Products|Livestock|Closing','月份|支出|回款前|作物|加工|养殖|月末'))}<tbody data-ledger></tbody></table></div>
    </section>
    <script type="application/json" data-catalog>${JSON.stringify(catalog)}</script>
  </div></main>`};
};
