(function () {
  'use strict';
  const quote=(f,m)=>f['price'+m] === '' || f['price'+m] == null ? f.price : f['price'+m];
  function saleOptions(f) {
    return Array.from({length:12},(_,wait)=>{
      const month=(f.month-1+wait)%12+1;
      return {month,net:quote(f,month)-wait*(f.storage||0),wait};
    });
  }
  function rotate(plan) {
    const order=plan.order.filter(k=>Object.hasOwn(plan.fields,k));
    if(order.length<2 || !plan.direction) return;
    const areas=order.map(k=>plan.fields[k].area);
    order.forEach((k,i)=>plan.fields[k].area=areas[(i+areas.length-plan.direction)%areas.length]);
  }
  function forecast(plan,recipes,direction) {
    let next=annualPlan({...plan,direction});
    const years=[];
    for(let i=0;i<3;i++) {
      const r=project(next,recipes);
      years.push({balance:r.balance,low:r.low,operating:r.operating,storage:r.storage,
        stock:Object.values(r.closing).reduce((a,b)=>a+b,0),debt:r.debt,
        areas:Object.fromEntries(Object.entries(next.fields).map(([k,f])=>[k,f.area]))});
      if(i<2) next=roll(next,r,true);
    }
    return years;
  }
  function annualPlan(p) {
    const plan={debt:0,draw:0,apr:0,term:12,extra:0,order:[],direction:0,...p};
    plan.fields=Object.fromEntries(Object.entries(p.fields).map(([k,f])=>
      [k,{opening:0,carry:0,sale:0,storage:0,...f}]));
    return plan;
  }
  function roll(p,r,preview=false) {
    if (!preview && r.balance<0) throw Error('Negative closing balance');
    const next=annualPlan(JSON.parse(JSON.stringify(p)));
    next.cash=r.balance;
    next.fixed=next.purchase=next.draw=0;
    next.debt=r.debt;
    next.term=r.debt?Math.max(1,next.term-12):12;
    for(const [k,f] of Object.entries(next.fields)) f.opening=r.closing[k];
    rotate(next);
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
        row.raw+=sold*quote(f,month)/1000;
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
      row.storage=0;
      for(const [k,item] of Object.entries(row.inventory)) {
        item.left=(months.at(-1)?.inventory[k].left||0)+item.incoming-item.sold-item.feed-item.processed;
        item.fee=Math.max(0,item.left)*fields[k].storage/1000;
        row.storage+=item.fee;
      }
      row.costs+=row.storage;
      row.revenue=row.raw+row.animals+row.processed;
      // Exclude capital purchases, financing and principal, retain field inputs.
      row.operating=row.revenue-row.costs+(i===0?fixed+(rent?0:purchase):0);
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
    return {operating:months.reduce((sum,m)=>sum+m.operating,0),storage:months.reduce((sum,m)=>sum+m.storage,0),debt,closing,interest:months.reduce((sum,m)=>sum+m.interest,0),months,split,allocations,low,worst,balance,change:balance-cash};
  }
  if (typeof module!=='undefined') module.exports=Object.assign(project,{roll,annualPlan,forecast,saleOptions});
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
    plan=annualPlan(plan);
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
          field('sale',t('Sale month · 0 = immediate','出售月（0 即卖）'),0,1,12)+field('storage',t('Month-end fee / 1,000 L','月末仓储费（每千升）'))+'</div>'+
          '<h3>'+t('Monthly prices / 1,000 L','月度售价（每千升）')+'</h3><div class="price-grid">'+
          Array.from({length:12},(_,i)=>field('price'+(i+1),month(i+1)).replace('required','')).join('')+
          '</div><p data-best></p><div data-price-bars></div><p>'+t('Blank months use the base price.','空白月份沿用基础售价。')+'</p></details>';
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
    form.querySelectorAll('input').forEach(el=>el.value=scope(el)[el.name]??'');
    orderButtons();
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
  const short=n=>Intl.NumberFormat(zh?'zh-CN':'en-US',{notation:'compact',maximumFractionDigits:1}).format(n);
  function prices() {
    page.querySelectorAll('[data-group="fields"] [data-id]').forEach(card=>{
      const f=plan.fields[card.dataset.id];
      const label=card.querySelector('[data-best]');
      const bars=card.querySelector('[data-price-bars]');
      if(f.price==='' || !f.month || f.month>12 || card.querySelector(':invalid')) {
        label.textContent=t('Add a base price first.','请先填基础售价。');
        bars.replaceChildren();
        return;
      }
      const choices=saleOptions(f);
      const top=choices.reduce((a,b)=>a.net>=b.net?a:b);
      label.textContent=t('Best net per 1,000 L after harvest · ','收获后每千升净售价最高 · ')+month(top.month)+' · '+fmt(top.net);
      if (f.sale && (f.sale-plan.start+12)%12 < (f.month-plan.start+12)%12) {
        label.textContent+=t(' · Sale falls next year',' · 本季收成下年出售');
      }
      const ceiling=Math.max(1,...choices.map(c=>quote(f,c.month)));
      bars.innerHTML=choices.map(c=>`<span class="${c===top?'peak':''}" title="${month(c.month)} · ${fmt(quote(f,c.month))}"><i style="height:${Math.max(2,quote(f,c.month)*50/ceiling)}px"></i>${c.month}</span>`).join('');
    });
  }
  function orderButtons() {
    const holder=q('[data-order]');
    const keys=Object.keys(plan.fields);
    if(plan.order.length===2 && plan.direction===-1) plan.direction=1;
    q('[data-option="-1"]').hidden=plan.order.length<3;
    holder.innerHTML=keys.map(k=>{
      const i=plan.order.indexOf(k);
      return `<button type="button" data-rotate="${k}" aria-pressed="${i>=0}">${i>=0?(i+1)+' · ':''}${cfg.fields[k].name}</button>`;
    }).join('');
    q('[data-order-hint]').hidden=plan.order.length>=2;
    q('[data-modes]').hidden=plan.order.length<2;
    q('[data-sequence]').textContent=plan.order.map(k=>cfg.fields[k].name).join(' → ');
  }
  function rotationResults() {
    const holder=q('[data-years]');
    holder.hidden=plan.order.length<2;
    if (holder.hidden) return;
    const options=[[0,t('Same fields','连作')],[1,t('Forward','顺轮')]];
    if (plan.order.length>2) options.push([-1,t('Reverse','逆轮')]);
    const results=options.map(([direction,label])=>{
      const years=forecast(plan,cfg.lines,direction);
      const sum=years.reduce((n,y)=>n+y.operating,0);
      const gap=Math.max(0,...years.map(y=>-y.low));
      return {direction,label,years,values:[...years.map(y=>y.operating),sum,gap,years[2].stock]};
    });
    const active=results.find(c=>c.direction===plan.direction)||results[0];
    holder.querySelector('thead').innerHTML='<tr><th>'+t('Plan','方案')+'</th>'+results.map(c=>'<th>'+c.label+'</th>').join('')+'</tr>';
    holder.querySelector('tbody').innerHTML=t('Year 1|Year 2|Year 3|Total|Cash gap|Stock (L)','首年|次年|第三年|合计|缺口|库存（升）').split('|').map((label,i)=>
      '<tr><th>'+label+'</th>'+results.map(c=>'<td'+(c===active?' class="chosen"':'')+'>'+fmt(c.values[i])+'</td>').join('')+'</tr>').join('');
    const years=active.years;
    q('[data-path]').textContent=years.map((y,i)=>(zh?'第'+(i+1)+'年':'Year '+(i+1))+' · '+plan.order.filter(k=>y.areas[k]>0).map(k=>cfg.fields[k].name+' '+fmt(y.areas[k])+' ha').join(' / ')).join('\n');
  }
  let metric='operating', selected=0, latest;
  function selectMonth(e) {
    if(!latest) return;
    const box=e.currentTarget.getBoundingClientRect();
    const index=Math.min(11,Math.max(0,Math.floor((e.clientX-box.left)*12/box.width)));
    if(index!==selected){selected=index;chart(latest);}
  }
  q('[data-plot]').addEventListener('click',selectMonth);
  q('[data-plot]').addEventListener('pointermove',e=>{if(e.pointerType==='mouse')selectMonth(e);});
  function chart(r) {
    latest=r;
    const values=r.months.map(m=>m[metric]);
    const high=Math.max(0,...values), low=Math.min(0,...values);
    const y=v=>8+(high-v)*144/((high-low)||1);
    const points=values.map((v,i)=>(i*50+25)+','+y(v)).join(' ');
    q('[data-plot]').innerHTML=`<svg viewBox="0 0 600 160" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 ${y(0)} H600" stroke="#bda77c" stroke-dasharray="5 3"/>
      <polygon points="25,${y(0)} ${points} 575,${y(0)}" fill="#608544" opacity=".15"/>
      <polyline points="${points}" stroke="#396532" fill="none" stroke-width="3" vector-effect="non-scaling-stroke"/>
      </svg>`+values.map((n,i)=>`<i class="${i===selected?'picked':''}" style="left:${(i+.5)*100/12}%;top:${y(n)*100/160}%;background:${n<0?'#a03421':'#396532'}"></i>`).join('');
    const buttons=q('[data-months]');
    if(!buttons.children.length) buttons.innerHTML=values.map((_,i)=>'<button type="button" data-point="'+i+'"></button>').join('');
    Array.from(buttons.children).forEach((b,i)=>{
      const text=month(r.months[i].month)+' · '+fmt(values[i]);
      b.textContent=r.months[i].month;
      b.title=text;b.setAttribute('aria-label',text);
      b.setAttribute('aria-pressed',selected===i);
    });
    page.querySelectorAll('[data-metric]').forEach(b=>b.setAttribute('aria-pressed',metric===b.dataset.metric));
    q('[data-value]').textContent=month(r.months[selected].month)+' · '+fmt(values[selected]);
    q('[data-range]').textContent=t('Low / high ','最低 / 最高 ')+short(Math.min(...values))+' / '+short(Math.max(...values));
    q('[data-annual]').textContent=t('Operating result ','经营净收益 ')+fmt(r.operating)+' · '+t('Storage ','仓储费 ')+fmt(r.storage);
  }
  function update() {
    prices();
    const valid=form.matches(':valid');
    q('[data-save-plan]').disabled=!valid;
    q('[data-report]').hidden=!valid;
    q('[data-jump]').hidden=!valid;
    q('[data-incomplete]').hidden=valid;
    const r=valid?project(plan,cfg.lines):null;
    compare(r);
    if (!valid) return;
    chart(r);rotationResults();
    const cell=n=>'<td'+(n<0?' class="farm-loss"':'')+'>'+fmt(n)+'</td>';
    q('[data-loans]').hidden=!(plan.debt+plan.draw);
    q('[data-interest]').textContent=t('Interest ','利息 ')+fmt(r.interest)+t(' · Remaining debt ',' · 剩余本金 ')+fmt(r.debt);
    q('[data-payments]').innerHTML=r.months.map(m=>'<tr><th scope="row">'+month(m.month)+'</th>'+
      [m.draw,m.principal,m.interest,m.payment,m.debt].map(cell).join('')+'</tr>').join('');
    q('[data-warehouse]').hidden=!Object.keys(plan.fields).length;
    q('[data-inventory]').innerHTML=Object.keys(plan.fields).map(k=>'<tr><th scope="row">'+cfg.fields[k].name+'</th>'+
      r.months.map(m=>cell(m.inventory[k].left)).join('')+'</tr>').join('');
    q('[data-inventory]').innerHTML+='<tr><th>'+t('Storage cost','仓储费')+'</th>'+r.months.map(m=>cell(m.storage)).join('')+'</tr>';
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
    if (b.dataset.rotate) {
      const k=b.dataset.rotate;
      plan.order=plan.order.includes(k)?plan.order.filter(id=>id!==k):[...plan.order,k];
        orderButtons();sync();update();
      q('[data-rotate="'+k+'"]').focus();
      return;
    }
    if (b.dataset.metric || b.hasAttribute('data-point')) {
      if (b.dataset.metric) metric=b.dataset.metric;
      else selected=Number(b.dataset.point);
      chart(latest);
      return;
    }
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
      scope(b)[k]=k==='rent'?option==='true':k==='direction'?Number(option):option;
      sync();update();
    } else if (add) {
      const c=cfg[add][id];
      plan[add][id]=add==='fields'?{opening:0,carry:0,sale:0,storage:0,area:1,yieldRate:c.yieldRate,month:c.harvest[0],cost:0,price:''}
        :add==='lines'?{limit:1,fee:0,price:''}:{heads:1,rate:'',price:'',other:0,sales:'',feed:c.feeds[0]};
      b.closest('details').open=false;
      render();
      q('[data-group='+add+'] [data-id="'+id+'"] input').focus();
    } else if (b.hasAttribute('data-remove')) {
      const card=b.closest('[data-id]');
      const group=card.parentElement.dataset.group;
      delete plan[group][card.dataset.id];
      if(group==='fields') plan.order=plan.order.filter(k=>k!==card.dataset.id);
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
        fields:{wheat:{opening:0,carry:0,sale:0,storage:0,area:2,yieldRate:cfg.fields.wheat.yieldRate,month:7,cost:800,price:400}},
        lines:{bread:{limit:10,price:1500,fee:9}},
        herds:{chickens:{heads:50,feed:'wheat',rate:5,price:500,other:30,sales:300}}};
      render();
    }
  });
  render();
})();
