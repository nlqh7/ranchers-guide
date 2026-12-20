(function () {
  'use strict';
  function annualPlan(p) {
    const plan={debt:0,draw:0,apr:0,term:12,extra:0,...p};
    plan.fields=Object.fromEntries(Object.entries(p.fields).map(([k,f])=>
      [k,{opening:0,carry:0,sale:0,...f}]));
    return plan;
  }
  function roll(p,r) {
    if (r.balance<0) throw Error('Negative closing balance');
    const next=annualPlan(JSON.parse(JSON.stringify(p)));
    next.cash=r.balance;
    next.fixed=next.purchase=next.draw=0;
    next.debt=r.debt;
    next.term=r.debt?Math.max(1,next.term-12):12;
    for(const [k,f] of Object.entries(next.fields)) f.opening=r.closing[k];
    return next;
  }
  // Feed is reserved for remaining months only. A processed batch consumes
  // its inputs once, even when two production stages are combined.
  function project(plan, recipes) {
    plan=annualPlan(plan);
    const {draw,apr,term,extra}=plan;
    let debt=plan.debt+draw;
    const installment=debt/term,closing={};
    const { start, cash, fixed, purchase, lease, rent, bills, fields, herds, lines } = plan;
    const upfront = fixed + (rent ? 0 : purchase) + Object.values(fields).reduce((n,f)=>n+f.area*f.cost,0);
    const recurring = bills + (rent ? lease : 0);
    let balance = cash + draw - upfront, low = balance, worst = start;
    const months=[], stock={}, queue={}, split={}, allocations={};
    const feeds=Object.values(herds);
    const pipeline=Object.entries(lines);
    for (let i=0; i<12; i++) {
      const month=(start+i-1)%12+1;
      const row={month, costs:recurring+(i===0?upfront:0), feedCost:0, raw:0, processed:0, animals:0, bought:0};
      row.inventory={};
      for (const [key,f] of Object.entries(fields)) {
        const harvest=month===f.month?f.area*f.yieldRate:0;
        const incoming=harvest+(i===0?f.opening:0);
        const s=split[key]??={harvest:0,feed:0,used:0,sold:0};
        s.harvest+=harvest;
        const need=feeds.filter(h=>h.feed===key).reduce((n,h)=>n+h.heads*h.rate,0);
        const total=(stock[key]||0)+incoming;
        stock[key]=Math.min(total,need*(12-i));
        s.feed+=stock[key]-(total-incoming);
        let free=total-stock[key];
        for (const [id,line] of pipeline) {
          const recipe=recipes[id];
          if (recipe.crop!==key) continue;
          const batches=Math.min(Math.floor(free/recipe.input),line.limit*(12-i)-(queue[id]||0));
          allocations[id]=(allocations[id]||0)+batches;
          queue[id]=(queue[id]||0)+batches;
          s.used+=batches*recipe.input;
          free-=batches*recipe.input;
        }
        const held=(closing[key]||0)+free;
        const sold=(!f.sale || f.sale===month)?Math.max(0,held-f.carry):0;
        closing[key]=held-sold;
        s.sold+=sold;
        row.raw+=sold*f.price/1000;
        row.inventory[key]={incoming,sold,feed:0,processed:0};
      }
      for (const h of feeds) {
        const demand=h.heads*h.rate;
        const take=Math.min(stock[h.feed]||0,demand);
        stock[h.feed]=(stock[h.feed]||0)-take;
        if (take) row.inventory[h.feed].feed+=take;
        row.bought+=demand-take;
        row.feedCost+=(demand-take)*h.price/1000;
        row.animals+=h.sales;
        row.costs+=h.other;
      }
      for (const [id,line] of pipeline) {
        const batches=Math.min(queue[id]||0,line.limit);
        queue[id]=(queue[id]||0)-batches;
        if (batches) row.inventory[recipes[id].crop].processed+=batches*recipes[id].input;
        row.processed+=batches*recipes[id].output*line.price/1000;
        row.costs+=batches*line.fee;
      }
      for(const [k,item] of Object.entries(row.inventory)) {
        item.left=(months.at(-1)?.inventory[k].left||0)+item.incoming-item.sold-item.feed-item.processed;
      }
      row.interest=debt*apr/1200;
      row.principal=i+1>=term || debt<=installment+extra+1e-9?debt:installment+extra;
      debt=Math.max(0,debt-row.principal);
      row.debt=debt;
      row.payment=row.principal+row.interest;
      row.costs+=row.feedCost+row.payment;
      row.draw=i===0?draw:0;
      balance-=row.costs-(i===0?upfront:0);
      row.before=balance;
      if (balance<low) {low=balance;worst=month;}
      balance+=row.raw+row.processed+row.animals;
      row.balance=balance;
      months.push(row);
    }
    return {debt,closing,interest:months.reduce((sum,m)=>sum+m.interest,0),months,split,allocations,low,worst,balance,change:balance-cash};
  }
  if (typeof module!=='undefined') module.exports=Object.assign(project,{roll,annualPlan});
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
  const snapshotsKey=key+'-scenarios';
  const validPlan=p=>p && ['fields','lines','herds'].every(g=>p[g] && Object.keys(p[g]).every(k=>Object.hasOwn(cfg[g],k)));
  function savedPlans() {
    try {return JSON.parse(localStorage.getItem(snapshotsKey)||'[]').filter(s=>validPlan(s.plan));}
    catch {return [];}
  }
  function storePlans(items) {
    try {localStorage.setItem(snapshotsKey,JSON.stringify(items));return true;}
    catch {q('[data-save-error]').hidden=false;return false;}
  }
  function saveSnapshot(name) {
    const items=savedPlans();
    const title=name.trim() || t('Plan ','方案 ')+(items.length+1);
    let label=title, suffix=2;
    while (items.some(s=>s.name===label)) label=title+' ('+(suffix++)+')';
    return storePlans([...items,{name:label,plan}]);
  }
  function compare(current) {
    const table=q('[data-compare]');
    const items=savedPlans();
    table.hidden=!items.length;
    const body=table.querySelector('tbody');
    body.replaceChildren();
    const row=(name,r,index)=>{
      const tr=body.insertRow();
      tr.insertCell().textContent=name;
      for (const n of [r.balance,r.debt,r.balance-r.debt,r.interest,Math.max(0,-r.low),Object.values(r.closing).reduce((a,b)=>a+b,0)]) {
        const cell=tr.insertCell();
        cell.dataset.label=table.querySelectorAll("th")[cell.cellIndex].textContent;
        cell.textContent=fmt(n);
        if(n<0) cell.className='farm-loss';
      }
      const actions=tr.insertCell();
      if (index===undefined) return;
      for(const [code,label] of [['load',t('Load','载入')],['delete',t('Delete','删除')]]) {
        const btn=document.createElement('button');
        btn.type='button';
        btn.textContent=label;
        btn.dataset.action=code;
        btn.dataset.snapshot=name;
        actions.append(btn);
      }
    };
    if(current) row(t('Current','当前'),current);
    items.forEach((item,i)=>row(item.name,project(item.plan,cfg.lines),i));
  }
  let plan=annualPlan(base());
  try {
    const saved=JSON.parse(localStorage.getItem(key));
    if (validPlan(saved)) plan=annualPlan(saved);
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
          '<div class="farm-inputs">'+field('area',t('Area (ha)','面积（公顷）'),0)+field('yieldRate',t('Yield (L/ha)','产量（升/公顷）'),0.001)+field('month',t('Harvest month','收获月份'),1,1,12)+field('cost',t('Costs / ha','每公顷投入'))+field('price',t('Sale price','售价')+money)+'</div>'+
          '<details><summary>'+t('Storage and sale month','仓储与出售月份')+'</summary><div class="farm-inputs">'+
          field('opening',t('Opening stock (L)','期初库存（升）'))+field('carry',t('Keep unsold (L)','保留余粮（升）'))+
          field('sale',t('Sale month · 0 = immediate','出售月（0 即卖）'),0,1,12)+'</div></details>';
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
    q('[data-save-plan]').disabled=!valid;
    q('[data-report]').hidden=!valid;
    q('[data-jump]').hidden=!valid;
    q('[data-incomplete]').hidden=valid;
    const r=valid?project(plan,cfg.lines):null;
    compare(r);
    if (!valid) return;
    const cell=n=>'<td'+(n<0?' class="farm-loss"':'')+'>'+fmt(n)+'</td>';
    q('[data-loans]').hidden=!(plan.debt+plan.draw);
    q('[data-interest]').textContent=t('Interest ','利息 ')+fmt(r.interest)+t(' · Remaining debt ',' · 剩余本金 ')+fmt(r.debt);
    q('[data-payments]').innerHTML=r.months.map(m=>'<tr><th scope="row">'+month(m.month)+'</th>'+
      [m.draw,m.principal,m.interest,m.payment,m.debt].map(cell).join('')+'</tr>').join('');
    q('[data-warehouse]').hidden=!Object.keys(plan.fields).length;
    q('[data-inventory]').innerHTML=Object.keys(plan.fields).map(k=>'<tr><th scope="row">'+cfg.fields[k].name+'</th>'+
      r.months.map(m=>cell(m.inventory[k].left)).join('')+'</tr>').join('');
    q('[data-periods]').innerHTML='<th>'+t('Crop','作物')+'</th>'+r.months.map(m=>'<th>'+month(m.month)+'</th>').join('');
    q('[data-next]').disabled=r.balance<0;
    q('[data-deficit]').hidden=r.balance>=0;

    const sum=k=>r.months.reduce((n,m)=>n+m[k],0);
    const stats=[r.balance,r.change,Math.max(0,-r.low),sum('bought')];
    page.querySelectorAll('dd').forEach((e,i)=>{
      e.classList.toggle('farm-loss',stats[i]<0 || (i===2 && stats[i]>0));
      e.textContent=fmt(stats[i])+(i===2 && stats[i]>0?' · '+month(r.worst):'');
    });
    const table=q('[data-split]');
    table.hidden=!Object.keys(r.split).length;
    table.querySelector('tbody').innerHTML=Object.entries(r.split).map(([k,s])=>
      '<tr><th scope="row">'+cfg.fields[k].name+'</th>'+[plan.fields[k].opening,s.harvest,s.feed,s.used,s.sold,r.closing[k]].map(cell).join('')+'</tr>').join('');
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
  function ask(message) {
    const dialog=q('[data-confirm]');
    dialog.querySelector('p').textContent=message;
    return new Promise(resolve=>{
      const finish=value=>{
        dialog.close();
        resolve(value);
      };
      q('[data-accept]').onclick=()=>finish(true);
      q('[data-cancel]').onclick=()=>finish(false);
      dialog.oncancel=()=>resolve(false);
      dialog.showModal();
    });
  }
  page.addEventListener('click',async e=>{
    const b=e.target.closest('button');
    if (!b) return;
    if (b.matches('[data-save-plan],[data-next]')) {
      if(!form.checkValidity()) {
        form.querySelector('input:invalid')?.closest('details')?.setAttribute('open','');
        form.reportValidity();
        return;
      }
      const name=q('[data-plan-name]');
      const advance=b.hasAttribute('data-next');
      if (advance && !await ask(t('Save this year and carry cash, stock and debt forward? Purchase costs will reset.','保存本年并结转现金、库存和欠款？一次性购置费将归零。'))) return;
      if (!saveSnapshot(name.value)) return;
      name.value='';
      if (advance) {
        plan=roll(plan,project(plan,cfg.lines));
        render();
        q('[data-scenarios]').open=true;
        q('[data-scenarios]').scrollIntoView();
      } else update();
      return;
    }
    if (b.dataset.action) {
      const items=savedPlans(),item=items.find(x=>x.name===b.dataset.snapshot);
      if (!item) return update();
      if (b.dataset.action==='delete') {
        if(await ask(t('Delete saved plan ','删除已存方案 ')+item.name+'?') && storePlans(items.filter(x=>x!==item))) update();
      } else if (await ask(t('Replace the current draft with ','替换当前草稿，载入 ')+item.name+'?')) {
        plan=annualPlan(item.plan);
        render();
      }
      return;
    }
    const {option,add,key:id}=b.dataset;
    if (option!==undefined) {
      const k=b.parentElement.dataset.choice;
      scope(b)[k]=k==='rent'?option==='true':option;
      sync();update();
    } else if (add) {
      const c=cfg[add][id];
      plan[add][id]=add==='fields'?{opening:0,carry:0,sale:0,area:1,yieldRate:c.yieldRate,month:c.harvest[0],cost:0,price:''}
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
    } else if (b.hasAttribute('data-reset') && await ask(t('Clear this farm plan?','清空本次农场规划？'))) {
      plan=annualPlan(base());
      try {localStorage.removeItem(key);} catch {}
      render();
    } else if (b.hasAttribute('data-demo')) {
      if ((plan.cash!=='' || Object.keys(plan.fields).length || Object.keys(plan.lines).length || Object.keys(plan.herds).length) &&
          !await ask(t('Replace your plan with example values?','用示例替换当前规划？'))) return;
      plan={...annualPlan(base()),cash:40000,start:3,fixed:13000,bills:350,purchase:24000,lease:1200,
        fields:{wheat:{opening:0,carry:0,sale:0,area:2,yieldRate:cfg.fields.wheat.yieldRate,month:7,cost:800,price:400}},
        lines:{bread:{limit:10,price:1500,fee:9}},
        herds:{chickens:{heads:50,feed:'wheat',rate:5,price:500,other:30,sales:300}}};
      render();
    }
  });
  render();
})();
