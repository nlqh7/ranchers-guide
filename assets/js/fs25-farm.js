(function () {
  'use strict';
  function calculate(mode, v) {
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
    const valid = form.matches(':valid') && results.every(Number.isFinite);
    page.querySelectorAll('dd').forEach((el,i)=>{
      const n = results[i];
      if (!valid) el.textContent='—';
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
    if (!entry || mode!=='crop-profit') return;
    const {values:v,results:r}=entry;
    const row=document.createElement('li');
    row.dataset.net=r[0];
    row.textContent=find('[data-current]').textContent+' · '+fmt(r[0])+'/ha · '+fmt(v.area)+' ha · '+fmt(v.yieldRate)+' L/ha × '+fmt(v.price)+'/1,000 L · '+(zh?'成本 ':'cost ')+fmt(v.cost*v.area+v.extra);
    const list=find('ol');
    list.insertBefore(row,Array.from(list.children).find(item=>Number(item.dataset.net)<r[0])||null);
    find('[data-list]').hidden=false;
  });
  if (mode==='crop-profit') {
    const drafts=new Map();
    const inputs=['yieldRate','price','cost','extra'];
    page.querySelectorAll('[data-key]').forEach(button=>button.addEventListener('click',()=>{
      const old=find('[aria-pressed="true"]');
      if (old===button) return;
      drafts.set(old,inputs.map(key=>form.elements[key].value));
      old.setAttribute('aria-pressed','false');
      button.setAttribute('aria-pressed','true');
      const draft=drafts.get(button)||[button.dataset.yield,'',0,0];
      inputs.forEach((key,i)=>form.elements[key].value=draft[i]);
      find('[data-current]').textContent=button.textContent;
      find('[data-month]').hash='crop-'+button.dataset.key;
      update();
    }));
    find('[data-clear]').addEventListener('click',()=>{
      find('ol').replaceChildren();
      find('[data-list]').hidden=true;
      form.elements.price.focus();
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
