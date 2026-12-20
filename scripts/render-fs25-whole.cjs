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
  const desc=t('Compare planting plans and equipment returns. Forecast up to ten years of farm earnings, debt and cash flow.','按面积和现金流推荐种植组合，比较农机租买回报，预测未来一至十年的收益和欠款。');
  return {title:'FS25 '+heading+' | Farming Simulator 25',desc,main:`  <main><div class="container section gt-page farm whole" data-whole-farm>
    <nav class="breadcrumb"><a href="${root}">Farming Simulator 25</a></nav>
    <h1>${heading}</h1>
    <div class="plan-bar"><a hidden href="#cash-flow" data-jump>${t("Cash flow ↓","现金流 ↓")}</a><button type="button" data-demo>${t('Example','农场示例')}</button><button type="button" data-reset>${t('Clear plan','清空规划')}</button></div>
    <noscript>${t('Enable JavaScript for calculations.','请启用 JavaScript 计算。')}</noscript>
    <details data-scenarios class="plan-box">
      <summary>${t('Save and compare farms','保存与对比方案')}</summary>
      <div class="plan-bar"><label>${t('Plan name','方案名')}<input data-plan-name maxlength="42" placeholder="${t('e.g. Leased machinery','例如：租机养鸡')}"></label>
      <button type="button" data-save-plan>${t('Save copy','另存方案')}</button></div>
      <div data-compare class="plan-scroll" hidden><table>${heads(t('Plan|Cash|Debt|Cash less debt|Interest|Gap|Stock (L)|Actions','方案|期末现金|欠款|现金减欠款|利息|缺口|库存（升）|操作'))}<tbody></tbody></table></div>
    </details>
    <dialog data-confirm><p></p><button type="button" data-cancel>${t('Cancel','取消')}</button> <button type="button" class="btn" data-accept>${t('Confirm','确认')}</button></dialog>
    <form>
    <div class="plan-columns">
      <section class="plan-box"><h2>${t('Starting funds','起始资金')}</h2><div class="farm-inputs">
      ${field('cash',t('Cash on hand','可用现金'))}${field('start',t('Start month (1–12)','起始月份（1–12）'),1,'max="12" step="1"')}
      ${field('fixed',t('Land, buildings, animals','土地、设施、牲畜'))}${field('bills',t('Fixed costs / month','每月固定支出'))}</div>
      <h3>${t('Equipment','农机')}</h3><div class="farm-picks" data-choice="rent"><button type="button" data-option="false">${t('Buy','买断')}</button><button type="button" data-option="true">${t('Lease','租用')}</button></div>
      <div class="farm-inputs">${field('purchase',t('Purchase total','买入总价'))}${field('lease',t('Monthly lease','每月租金'))}</div>
      <div class="farm-inputs">${field('maintenance',t('Monthly upkeep if owned','自购每月维护费'))}${field('resale',t('End resale estimate','预测期末残值'))}</div>
      <p><a href="${root}machinery/">${t('Compare equipment','查看农机搭配')}</a></p>
      <details data-credit><summary>${t('Loan simulator','贷款还款模拟')}</summary>
      <div class="farm-inputs">
        ${field('debt',t('Existing debt','已有欠款'))}${field('draw',t('New borrowing','本期新借'))}
        ${field('apr',t('Annual rate (%)','年利率（%）'))}${field('term',t('Term (months)','还款月数'),1,'step="1"')}
        ${field('extra',t('Extra principal / month','每月额外还本'))}
      </div>
      <p>${t('Equal monthly principal on combined debt. Interest on the opening balance.','合并欠款按等额本金模拟，利息按月初余额算。')}</p></details></section>
      <div>${block('fields',t('Fields','种植'),t('Add crop','添加作物'),t('One harvest per crop. Field costs paid up front.','同种作物合计一季，种植费期初扣除。'),'crop-calendar',t('Calendar','种植日历'))}
      ${block('herds',t('Livestock','养殖'),t('Add animals','添加牲畜'),t('Buy shortfalls monthly. Include supplements in other costs.','缺料按月买，补充饲料计入其他支出。'),'livestock',t('Feed guide','饲料表'))}
      ${block('lines',t('Processing','加工'),t('Add production','添加产线'),t('After feed, allocate whole batches in listed order. Store surplus until the sale month.','先留足年内饲料，再按添加顺序分配整批原料，余量留到出售月。'),'production-profit',t('Batch margins','加工增收'))}</div>
    </div>
    <details class="plan-box"><summary>${t('Three-year crop rotation','三年轮作方案')}</summary>
      <p data-order-hint>${t('Add at least two crops and choose their order. Use 0 ha for a crop starting next year.','添加至少两种作物，按顺序点选。下年才种的作物填 0 公顷。')}</p>
      <div class="farm-picks" data-order></div><p data-sequence></p>
      <div class="farm-picks" data-modes data-choice="direction"><button type="button" data-option="0">${t('Repeat','连作')}</button><button type="button" data-option="1">${t('Forward','顺轮')}</button><button type="button" data-option="-1">${t('Reverse','逆轮')}</button></div>
      <p>${t('Land moves between crops each year. Prices, costs and yield per hectare stay fixed.','每年按顺序轮换面积，各作物单产、月价和单位成本不变。')}</p>
    </details>
    <section class="plan-box outlook-controls">
      <h2>${t('Farm outlook','经营预测')}</h2>
      <div class="farm-picks" data-choice="horizon">${[1,3,5,10].map(n=>`<button type="button" data-option="${n}">${n}${t(n===1?' year':' years',' 年')}</button>`).join('')}</div>
      <div class="farm-inputs">${field('priceChange',t('Annual change in crop prices (%)','作物售价年变化（%）'),-100,'max="100" step="any"')}</div>
      <p>${t('Only raw crop prices change each year. Costs, yields and other prices stay fixed.','每年仅调整作物直卖价格，单产、成本和其他售价保持不变。')}</p>
    </section>
    <button class="btn" type="submit">${t('View cash flow','查看现金流')}</button>
    </form>
    <p hidden data-save-error>${t('Browser storage unavailable.','浏览器无法保存规划。')}</p>
    <p data-incomplete>${t('Fill in empty fields or try the example.','填完空白项，或试算示例。')}</p>
    <section data-report hidden id="cash-flow">
      <h2>${t('12-month outlook','未来 12 个月')}</h2>
      <dl aria-live="polite">${t('Closing cash|Cash change|Funding gap|Feed bought (L)','期末现金|现金净变化|最大缺口|外购饲料（升）').split('|').map(l=>'<div><dt>'+l+'</dt><dd></dd></div>').join('')}</dl>
      <section class="trend-box">
        <div class="farm-picks">${[['operating',t('Operating net','经营净收益')],['revenue',t('Sales','销售额')],['balance',t('Cash','月末现金')]].map(([key,label])=>`<button type="button" data-metric="${key}">${label}</button>`).join('')}</div>
        <div class="plan-bar"><strong data-value aria-live="polite"></strong><small data-range></small></div>
        <div data-plot></div><div data-months></div>
        <p data-annual></p>
        <small>${t('Operating net excludes capital purchases and financing. Field inputs are paid in month one.','经营净收益不计一次性购置和借还款本息。种植费首月扣除。')}</small>
      </section>
      <section class="investment" data-invest>
        <h3>${t('Equipment return','农机投资回报')} · <span data-period></span></h3>
        <p data-invest-note></p>
        <div data-invest-results>
          <div class="invest-kpis">${t('Buy less resale + upkeep|Lease payments|Return vs leasing|Payback before resale','买入减残值加维护|累计租金|相对租用回报率|不计残值回本期').split('|').map(l=>`<div>${l}<strong></strong></div>`).join('')}</div>
          <small>${t('Resale affects this comparison only. Financing is separate.','残值仅用于租买对比，未计融资费用。')}</small>
        </div>
      </section>
      <section class="forecast">
        <h3>${t('Yearly outlook','逐年经营预测')}</h3>
        <p data-forecast-summary></p>
        <div class="farm-picks outlook-switch"><button type="button" data-columns="income" aria-pressed="true">${t('Income','经营')}</button><button type="button" data-columns="cash" aria-pressed="false">${t('Cash and debt','现金与欠款')}</button></div>
        <div class="plan-scroll" tabindex="0"><table data-annual-table="income">${heads(t('Year|Sales|Operating net|Cumulative net|Cash gap|Closing cash|Debt','年份|销售额|经营净收益|累计净收益|资金缺口|期末现金|欠款'))}<tbody data-forecast></tbody></table></div>
        <div class="recommendation">
          <h3>${t('Planting recommendation','种植方案推荐')}</h3>
          <p data-recommend-hint></p>
          <button type="button" class="btn" data-suggest>${t('Compare planting plans','自动推荐种植方案')}</button>
          <div data-options hidden>
            <p data-reason aria-live="polite"></p>
            <div class="plan-scroll"><table>${heads(t('First-year area|Total net|Cash gap|Stock (L)','首年分配|累计净收益|缺口|库存（升）'))}<tbody data-ranked></tbody></table></div>
            <button type="button" data-apply>${t('Save current plan and apply first choice','保存当前方案并采用首选')}</button>
          </div>
        </div>
      </section>
      <section data-years><h3>${t('Three-year operating net','三年经营净收益')}</h3><div class="plan-scroll"><table><thead></thead><tbody></tbody></table></div><p data-path></p></section>
      <p data-idle></p><p data-feed-total></p>
      <div data-split class="plan-scroll"><table><caption>${t('Crop balance (L)','作物收支（升）')}</caption>${heads(t('Crop|Opening|Harvest|Feed|Process|Sell|Closing','作物|期初|收成|饲料|加工|直卖|期末'))}<tbody></tbody></table></div>
      <details data-warehouse><summary>${t('Month-end stock (L) and storage fees','月末库存（升）与仓储费')}</summary><div class="plan-scroll"><table><thead><tr data-periods></tr></thead><tbody data-inventory></tbody></table></div></details>
      <details data-loans><summary data-interest></summary>
        <div class="plan-scroll"><table>${heads(t('Month|Draw|Principal|Interest|Payment|Debt','月份|借入|本金|利息|还款|剩余欠款'))}<tbody data-payments></tbody></table></div>
      </details>
      <div class="plan-scroll" tabindex="0"><table><caption>${t('Monthly cash flow · costs before sales','月度现金流 · 先扣款，后回款')}</caption>${heads(t('Month|Paid|Before sales|Crops|Products|Livestock|Closing','月份|支出|回款前|作物|加工|养殖|月末'))}<tbody data-ledger></tbody></table></div>
      <button type="button" data-next>${t('Save and start next year','保存并结转下一年')}</button>
      <p hidden data-deficit>${t('Cover the closing deficit before carrying forward.','请先补足期末现金缺口。')}</p>
    </section>
    <script type="application/json" data-catalog>${JSON.stringify(catalog)}</script>
  </div></main>`};
};
