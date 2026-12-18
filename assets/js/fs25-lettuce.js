(function () {
  'use strict';
  const data = typeof module !== 'undefined' ? require('./fs25-planner-data.js') : window.FS25PlannerData;
  const sizes = data.SOURCE_DATA.additionalChains.find(c => c.id === 'greenhouse-lettuce').variants;
  function calculate(counts, stock, tanker) {
    if (!Number.isFinite(stock) || stock < 0 || (tanker !== null && !(Number.isFinite(tanker) && tanker > 0))) return null;
    let lettuce = 0, water = 0;
    for (const size of sizes) {
      const count = counts[size.id];
      if (!Number.isSafeInteger(count) || count < 0) return null;
      const harvest = size.outputCapacityPerMonth * count;
      lettuce += harvest;
      water += harvest * size.inputPerOutput;
    }
    if (!Number.isSafeInteger(water) || !Number.isSafeInteger(lettuce)) return null;
    const delivery = data.waterDeliveryPlan(water, stock, tanker);
    if (!delivery || (tanker !== null && delivery.trips === null)) return null;
    return { lettuce, water, remaining: delivery.litresToDeliver, trips: delivery.trips };
  }
  if (typeof module !== 'undefined') { module.exports = calculate; return; }
  const form = document.getElementById('lettuce-mix');
  const output = form.querySelector('output');
  const prompt = output.textContent;
  const fields = Array.from(form.querySelectorAll('[data-size]'));
  const { stock, tanker } = form.elements;
  const t = (en, cn) => document.documentElement.lang.startsWith('zh') ? cn : en;
  const fmt = n => n.toLocaleString('en-US', {maximumFractionDigits: 3});
  function render() {
    const counts = Object.fromEntries(fields.map(input => [input.dataset.size, Number(input.value)]));
    const plan = calculate(counts, Number(stock.value), tanker.value === '' ? null : Number(tanker.value));
    if (!plan || form.querySelector('input:invalid')) {
      output.textContent = t('Use whole counts, nonnegative stock and a positive tanker size.', '数量填非负整数，存水不能为负，水车容量须大于零。');
      return;
    }
    if (!plan.lettuce) { output.textContent = prompt; return; }
    const lines = [t('Lettuce ', '生菜 ') + fmt(plan.lettuce) + ' L', t('Water ', '需水 ') + fmt(plan.water) + ' L',
      t('To deliver ', '还需送水 ') + fmt(plan.remaining) + ' L'];
    if (plan.trips !== null) lines.push(t('Minimum trips ', '最少趟数 ') + fmt(plan.trips));
    output.textContent = lines.join(' · ');
  }
  form.addEventListener('input', render);
  form.addEventListener('reset', () => { output.textContent = prompt; });
  form.addEventListener('submit', event => event.preventDefault());
  document.getElementById('mix-example').addEventListener('click', () => {
    for (const field of fields) field.value = field.dataset.size === 'medium' ? '0' : '1';
    stock.value = '0';
    tanker.value = '5000';
    render();
  });
  render();
})();
