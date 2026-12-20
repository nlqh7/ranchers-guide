(function () {
  'use strict';
  // Feed is reserved for remaining months only. A processed batch consumes
  // its inputs once, even when two production stages are combined.
  function project(plan, recipes) {
    const { start, cash, fixed, purchase, lease, rent, bills, fields, herds, lines } = plan;
    const upfront = fixed + (rent ? 0 : purchase) + Object.values(fields).reduce((n,f)=>n+f.area*f.cost,0);
    const recurring = bills + (rent ? lease : 0);
    let balance = cash - upfront, low = balance, worst = start;
    const months=[], stock={}, queue={}, split={}, allocations={};
    const feeds=Object.values(herds);
    const pipeline=Object.entries(lines);
    for (let i=0; i<12; i++) {
      const month=(start+i-1)%12+1;
      const row={month, costs:recurring+(i===0?upfront:0), feedCost:0, raw:0, processed:0, animals:0, bought:0};
      for (const [key,f] of Object.entries(fields)) {
        if (month!==f.month) continue;
        const harvest=f.area*f.yieldRate;
        const need=feeds.filter(h=>h.feed===key).reduce((n,h)=>n+h.heads*h.rate,0);
        stock[key]=Math.min(harvest,need*(12-i));
        let free=harvest-stock[key];
        for (const [id,line] of pipeline) {
          const recipe=recipes[id];
          if (recipe.crop!==key) continue;
          const batches=Math.min(Math.floor(free/recipe.input),line.limit*(12-i));
          allocations[id]=queue[id]=batches;
          free-=batches*recipe.input;
        }
        split[key]={harvest,feed:stock[key],used:harvest-stock[key]-free,sold:free};
        row.raw+=free*f.price/1000;
      }
      for (const h of feeds) {
        const demand=h.heads*h.rate;
        const take=Math.min(stock[h.feed]||0,demand);
        stock[h.feed]=(stock[h.feed]||0)-take;
        row.bought+=demand-take;
        row.feedCost+=(demand-take)*h.price/1000;
        row.animals+=h.sales;
        row.costs+=h.other;
      }
      for (const [id,line] of pipeline) {
        const batches=Math.min(queue[id]||0,line.limit);
        queue[id]=(queue[id]||0)-batches;
        row.processed+=batches*recipes[id].output*line.price/1000;
        row.costs+=batches*line.fee;
      }
      row.costs+=row.feedCost;
      balance-=row.costs-(i===0?upfront:0);
      row.before=balance;
      if (balance<low) {low=balance;worst=month;}
      balance+=row.raw+row.processed+row.animals;
      row.balance=balance;
      months.push(row);
    }
    return {months,split,allocations,low,worst,balance,change:balance-cash};
  }
  if (typeof module!=='undefined') module.exports=project;
  if (typeof document==='undefined') return;
  const page=document.querySelector('[data-whole-farm]');
  if (!page) return;
  const zh=document.documentElement.lang.startsWith('zh');
  const t=(en,cn)=>zh?cn:en;
  const form=page.querySelector('form');
  const q=s=>page.querySelector(s);
  const cfg=JSON.parse(q('[data-catalog]').textContent);
  const fmt=n=>n.toLocaleString(zh?'zh-CN':'en-US',{maximumFractionDigits:2});
  const month=n=>zh?n+'月':'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[n-1];
  const key='fs25-farm-v1';
  const base=()=>({cash:'',start:1,fixed:0,bills:0,rent:false,purchase:0,lease:0,fields:{},lines:{},herds:{}});
  let plan=base();
  try {
    const saved=JSON.parse(localStorage.getItem(key));
    if (saved && ['fields','lines','herds'].every(g=>saved[g] && Object.keys(saved[g]).every(k=>Object.hasOwn(cfg[g],k)))) plan=saved;
  } catch {}
  const field=(k,label,min=0,step='any',max='')=>`<label>${label}<input name="${k}" type="number" min="${min}" step="${step}" max="${max}" inputmode="${step===1?'numeric':'decimal'}" required></label>`;
  const money=t(' / 1,000 L','（每千升）');
  const pick=(k,opts)=>`<div class="farm-picks" data-choice="${k}">${opts.map(([id,name])=>`<button type="button" data-option="${id}">${name}</button>`).join('')}</div>`;
  function render() {
    for (const group of ['fields','lines','herds']) {
      const target=q('[data-group='+group+']');
      const rows=Object.entries(plan[group]);
      target.innerHTML=rows.map(([id])=>{
        const c=cfg[group][id];
        let body;
        if (group==='fields') {
          body=`<p>${c.machine} · ${t('Sow','播种')} ${c.sow.map(month).join('–')} · ${t('Harvest','收获')} ${c.harvest.map(month).join('–')}</p>`+
          '<div class="farm-inputs">'+field('area',t('Area (ha)','面积（公顷）'),0.0001)+field('yieldRate',t('Yield (L/ha)','产量（升/公顷）'),0.001)+field('month',t('Harvest month','收获月份'),1,1,12)+field('cost',t('Costs / ha','每公顷投入'))+field('price',t('Sale price','售价')+money)+'</div>';
        } else if (group==='lines') {
          body=`<p>${c.input} L → ${c.output} L / ${t('batch','批')}</p><div class="farm-inputs">`+
          field('limit',t('Max batches / month','每月最多批数'),1,1)+field('fee',t('Cost / batch','每批费用'))+field('price',t('Product price','成品售价')+money)+'</div>';
        } else {
          body='<p>'+t('Feed from fields','自种饲料')+'</p>'+pick('feed',c.feeds.map(k=>[k,cfg.fields[k].name]))+
          '<div class="farm-inputs">'+field('heads',t('Animals','数量'),1,1)+field('rate',t('L / animal / month','每只月耗料（升）'))+field('price',t('Feed price','外购价')+money)+field('other',t('Other feed + costs / month','其他饲料和月支出'))+field('sales',t('Herd sales / month','全群月销售额'))+'</div>';
        }
        return `<section data-id="${id}"><div class="plan-heading"><h3>${c.name}</h3><button type="button" data-remove>${t('Remove','移除')}</button></div>${body}</section>`;
      }).join('');
      page.querySelectorAll('[data-add='+group+']').forEach(b=>b.disabled=!!plan[group][b.dataset.key]);
    }
    form.querySelectorAll('input').forEach(el=>el.value=scope(el)[el.name]);
    sync();
    update();
  }
  function scope(el) {
    const card=el.closest('[data-id]');
    return card?plan[card.parentElement.dataset.group][card.dataset.id]:plan;
  }
  function sync() {
    form.querySelectorAll('[data-option]').forEach(b=>b.setAttribute('aria-pressed',String(scope(b)[b.parentElement.dataset.choice])===b.dataset.option));
    form.elements.purchase.disabled=plan.rent;
    form.elements.lease.disabled=!plan.rent;
  }
  function update() {
    const valid=form.matches(':valid');
    q('[data-report]').hidden=!valid;
    q('[data-jump]').hidden=!valid;
    q('[data-incomplete]').hidden=valid;
    if (!valid) return;
    const r=project(plan,cfg.lines);
    const sum=k=>r.months.reduce((n,m)=>n+m[k],0);
    const stats=[r.balance,r.change,Math.max(0,-r.low),sum('bought')];
    page.querySelectorAll('dd').forEach((e,i)=>{
      e.classList.toggle('farm-loss',stats[i]<0 || (i===2 && stats[i]>0));
      e.textContent=fmt(stats[i])+(i===2 && stats[i]>0?' · '+month(r.worst):'');
    });
    const cell=n=>'<td'+(n<0?' class="farm-loss"':'')+'>'+fmt(n)+'</td>';
    const table=q('[data-split]');
    table.hidden=!Object.keys(r.split).length;
    table.querySelector('tbody').innerHTML=Object.entries(r.split).map(([k,s])=>
      '<tr><th scope="row">'+cfg.fields[k].name+'</th>'+[s.harvest,s.feed,s.used,s.sold].map(cell).join('')+'</tr>').join('');
    q('[data-ledger]').innerHTML=r.months.map(m=>'<tr><th scope="row">'+month(m.month)+'</th>'+
      [m.costs,m.before,m.raw,m.processed,m.animals,m.balance].map(cell).join('')+'</tr>').join('');
    q('[data-feed-total]').textContent=t('Feed purchases ','外购饲料支出 ')+fmt(sum('feedCost'));
    q('[data-idle]').textContent=Object.keys(plan.lines).filter(k=>!r.allocations[k]).map(k=>cfg.lines[k].name+t(' · No input available',' · 无可用原料')).join(' / ');
    try {localStorage.setItem(key,JSON.stringify(plan));} catch {q('[data-save-error]').hidden=false;}
  }
  form.addEventListener('input',e=>{
    const el=e.target;
    if (el.tagName==='INPUT') scope(el)[el.name]=el.value===''?'':Number(el.value);
    update();
  });
  form.addEventListener('submit',e=>{e.preventDefault();q('[data-report]').scrollIntoView();});
  page.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if (!b) return;
    const {option,add,key:id}=b.dataset;
    if (option!==undefined) {
      const k=b.parentElement.dataset.choice;
      scope(b)[k]=k==='rent'?option==='true':option;
      sync();update();
    } else if (add) {
      const c=cfg[add][id];
      plan[add][id]=add==='fields'?{area:1,yieldRate:c.yieldRate,month:c.harvest[0],cost:0,price:''}
        :add==='lines'?{limit:1,fee:0,price:''}:{heads:1,rate:'',price:'',other:0,sales:'',feed:c.feeds[0]};
      b.closest('details').open=false;
      render();
      q('[data-group='+add+'] [data-id="'+id+'"] input').focus();
    } else if (b.hasAttribute('data-remove')) {
      const card=b.closest('[data-id]');
      const group=card.parentElement.dataset.group;
      delete plan[group][card.dataset.id];
      render();
      q('[data-add='+group+']').closest('details').querySelector('summary').focus();
    } else if (b.hasAttribute('data-reset') && confirm(t('Clear this farm plan?','清空本次农场规划？'))) {
      plan=base();
      try {localStorage.removeItem(key);} catch {}
      render();
    } else if (b.hasAttribute('data-demo')) {
      if ((plan.cash!=='' || Object.keys(plan.fields).length || Object.keys(plan.lines).length || Object.keys(plan.herds).length) &&
          !confirm(t('Replace your plan with example values?','用示例替换当前规划？'))) return;
      plan={...base(),cash:40000,start:3,fixed:13000,bills:350,purchase:24000,lease:1200,
        fields:{wheat:{area:2,yieldRate:cfg.fields.wheat.yieldRate,month:7,cost:800,price:400}},
        lines:{bread:{limit:10,price:1500,fee:9}},
        herds:{chickens:{heads:50,feed:'wheat',rate:5,price:500,other:30,sales:300}}};
      render();
    }
  });
  render();
})();
