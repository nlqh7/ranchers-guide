(function () {
  'use strict';
  function calculate(mode, v) {
    if (mode === 'livestock-profit') {
      const net = v.sales - v.feed - v.overhead;
      return [net, net/v.heads, net*12, v.setup===0 ? 0 : net>0 ? v.setup/net : null];
    }
    if (mode === 'production-profit') {
      const input = v.raw * v.batches * v.rawPrice / 1000;
      const litres = v.product * v.batches;
      const revenue = litres * v.productPrice / 1000;
      return [revenue-input-v.fees, input, revenue, (input+v.fees)*1000/litres];
    }
    if (mode === 'starting-budget') {
      const fixed = v.land + v.supplies + v.wait*v.monthly + v.reserve;
      const available = v.cash-fixed;
      return [Math.max(0,available), available-v.purchase, available-v.lease, fixed+Math.min(v.purchase,v.lease)];
    }
    if (mode === 'crop-profit') {
      const gross = v.area * v.yieldRate * v.price / 1000;
      const costs = v.area * v.cost + v.extra;
      return [(gross-costs)/v.area, gross-costs, gross, costs*1000/(v.area*v.yieldRate)];
    }
    if (mode === 'machinery') {
      const own = v.buy - v.resale;
      const lease = v.rent * v.jobs;
      return [Math.max(0,Math.ceil(own/v.rent-1e-10)), lease, own, Math.round((lease-own)*100)/100];
    }
    const monthly = v.rate * v.count;
    return [Math.max(0,monthly*v.months-v.stock), monthly*v.months, monthly, v.stock/monthly];
  }
  if (typeof module !== 'undefined') module.exports = calculate;
  if (typeof document === 'undefined') return;
  const page = document.querySelector('[data-farm]');
  if (!page) return;
  const mode = page.dataset.farm;
  const zh = document.documentElement.lang.startsWith('zh');
  const form = page.querySelector('form');
  const find = selector => page.querySelector(selector);
  const fmt = n => n.toLocaleString(zh?'zh-CN':'en-US',{maximumFractionDigits:2});
  function update() {
    const values = Object.fromEntries(Array.from(new FormData(form), ([key,val])=>[key,Number(val)]));
    const results = calculate(mode, values);
    const valid = form.matches(':valid') && results.every(n=>n===null || Number.isFinite(n));
    page.querySelectorAll('dd').forEach((el,i)=>{
      const n = results[i];
      el.classList.toggle('farm-loss',valid && n<0 && mode!=='machinery');
      if (!valid) el.textContent='—';
      else if (n===null) el.textContent=zh?'无法回本':'No payback';
      else if (mode==='machinery' && i===3) {
        el.textContent = n===0 ? (zh?'持平':'Tie') :
          (n>0 ? (zh?'买入省 ':'Buy · save ') : (zh?'租用省 ':'Lease · save '))+fmt(Math.abs(n));
      } else el.textContent=fmt(n);
    });
    return valid ? {values,results} : null;
  }
  form.addEventListener('input',update);
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const entry=update();
    if (!entry || !find('[data-list]')) return;
    const {values:v,results:r}=entry;
    const row=document.createElement('li');
    const label=find('[data-current]')?.textContent;
    const score=mode==='starting-budget' ? -r[3] : r[0];
    row.dataset.net=score;
    const columns = Array.from(page.querySelectorAll('dt'),dt=>dt.textContent+' '+dt.nextElementSibling.textContent);
    if (mode==='starting-budget') {
      row.textContent=(zh?'资金 ':'Cash ')+fmt(v.cash)+' · '+fmt(v.wait)+(zh?' 个月':' months')+' · '+columns.slice(1).join(' · ');
    } else if (mode==='production-profit') {
      row.textContent=label+' · '+fmt(v.raw*v.batches)+' L → '+fmt(v.product*v.batches)+' L · '+columns[0]+' · '+columns[3];
    } else if (mode==='livestock-profit') {
      row.textContent=label+' × '+fmt(v.heads)+' · '+columns[0]+' · '+columns[1]+' · '+columns[3];
    } else {
      row.textContent=label+' · '+fmt(r[0])+'/ha · '+fmt(v.area)+' ha · '+fmt(v.yieldRate)+' L/ha × '+fmt(v.price)+'/1,000 L · '+(zh?'成本 ':'cost ')+fmt(v.cost*v.area+v.extra);
    }
    const list=find('[data-list] ol');
    list.insertBefore(row,Array.from(list.children).find(item=>Number(item.dataset.net)<score)||null);
    find('[data-list]').hidden=false;
    row.tabIndex=-1;
    row.focus({preventScroll:true});
    row.scrollIntoView({block:'nearest'});
  });
  if (find('[data-list]')) {
    const drafts=new Map();
    const inputs=Array.from(form.querySelectorAll('input')).filter(input=>input.name!=='area');
    page.querySelectorAll('[data-key],[data-plan]').forEach(button=>button.addEventListener('click',()=>{
      const old=find('.farm-picks [aria-pressed="true"]');
      if (old===button) return;
      drafts.set(old,inputs.map(input=>input.value));
      old.setAttribute('aria-pressed','false');
      button.setAttribute('aria-pressed','true');
      const defaults=button.dataset.key ? {yieldRate:button.dataset.yield} : JSON.parse(button.dataset.values);
      inputs.forEach((input,i)=>input.value=drafts.get(button)?.[i]??defaults[input.name]??input.defaultValue);
      find('[data-current]').textContent=button.textContent;
      if (button.dataset.key) find('[data-month]').hash='crop-'+button.dataset.key;
      update();
    }));
    find('[data-clear]').addEventListener('click',()=>{
      find('[data-list] ol').replaceChildren();
      find('[data-list]').hidden=true;
      (form.elements.price||form.querySelector('input')).focus();
    });
  }
  if (mode==='machinery') {
    const search=find('input[type=search]');
    function filter() {
      const q=search.value.trim().toLowerCase();
      page.querySelectorAll('tbody tr').forEach(row=>row.hidden=!row.textContent.toLowerCase().includes(q));
      find('[data-empty]').hidden=!!find('tbody tr:not([hidden])');
    }
    search.addEventListener('input',filter);
    filter();
  }
  update();
})();
