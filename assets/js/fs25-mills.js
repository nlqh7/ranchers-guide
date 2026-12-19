(function () {
  'use strict';
  const data = typeof module !== 'undefined' ? require('./fs25-planner-data.js') : window.FS25PlannerData;
  const [bakery, mill] = data.SOURCE_DATA.chain.steps;
  const oil = data.SOURCE_DATA.additionalChains.find(c => c.id === 'canola-oil').steps[0];
  function recipe(step) {
    const {inputPerCycle: input, outputPerCycle: output} = step.inputPerOutput.evidence;
    return {input, output, cycles: step.outputCapacityPerMonth.evidence.cyclesPerMonth};
  }
  function count(n) { return Number.isSafeInteger(n) && n >= 0; }
  function bread({wheat, flour, mills, bakeries}) {
    if (![wheat, flour, mills, bakeries].every(count)) return null;
    const m = recipe(mill), b = recipe(bakery);
    const turns = Math.min(Math.floor(wheat / m.input), mills * m.cycles);
    const made = turns * m.output;
    const demand = bakeries * b.cycles * b.input;
    if (![made + flour, demand].every(count)) return null;
    const batches = Math.floor(Math.min(made + flour, demand) / b.input);
    return {bread: batches * b.output, made, short: Math.max(0, demand - made - flour),
      flourLeft: made + flour - batches * b.input, wheatLeft: wheat - turns * m.input};
  }
  function canola({seed, mills, raw, price, fees}) {
    if (![seed, mills].every(count) || ![raw, price, fees].every(n => Number.isFinite(n) && n >= 0)) return null;
    const r = recipe(oil);
    const turns = Math.min(Math.floor(seed / r.input), mills * r.cycles);
    const used = turns * r.input, litres = turns * r.output;
    // Compare only the processed portion. Unused seed is identical in both cases.
    const delta = (litres * price - used * raw) / 1000 - fees;
    const threshold = litres ? (used * raw + 1000 * fees) / litres : null;
    if (Math.abs(delta) > Number.MAX_SAFE_INTEGER || threshold > Number.MAX_SAFE_INTEGER) return null;
    return {litres, leftover: seed - used, delta: litres ? delta : null, threshold};
  }
  if (typeof module !== 'undefined') { module.exports = {bread, canola}; return; }
  const form = document.querySelector('[data-mill-guide]');
  const t = (en, zh) => document.documentElement.lang.startsWith('zh') ? zh : en;
  const isBread = form.dataset.millGuide === 'bread';
  const fields = Array.from(form.querySelectorAll('input'));
  const output = form.querySelector('output'), initial = output.textContent;
  const fmt = n => n.toLocaleString('en-US', {maximumFractionDigits: 2});
  function render() {
    const bad = fields.find(el => el.validity.badInput || (el.value && !el.validity.valid));
    if (bad) { output.textContent = bad.labels[0].textContent + ' · ' + bad.validationMessage; return; }
    if (fields.some(el => !el.value)) { output.textContent = initial; return; }
    const args = Object.fromEntries(fields.map(el => [el.name, el.valueAsNumber]));
    const p = isBread ? bread(args) : canola(args);
    if (!p) { output.textContent = t('Check the size of your inputs.', '请检查输入的数值大小。'); return; }
    const L = n => fmt(n) + ' L';
    const lines = isBread ? [
      t('Bread this month', '本月面包') + ' ' + L(p.bread),
      t('Flour milled', '新磨面粉') + ' ' + L(p.made),
      t('Flour short of full capacity', '满产还缺面粉') + ' ' + L(p.short),
      t('Left over', '剩余') + ' · ' + L(p.wheatLeft) + t(' wheat, ', ' 小麦，') + L(p.flourLeft) + t(' flour', ' 面粉')
    ] : [
      t('Canola oil this month', '本月菜籽油') + ' ' + L(p.litres),
      t('Unprocessed canola', '剩余油菜籽') + ' ' + L(p.leftover)
    ];
    if (!isBread && p.litres) {
      lines.push(t('Break-even oil price ≈ ', '保本油价约 ') + fmt(p.threshold) + ' / 1,000 L');
      const cents = Math.round(p.delta * 100);
      lines.push(cents === 0 ? t('Same return', '收益相同') :
        (cents > 0 ? t('Processing earns more by ', '榨油多赚 ') : t('Selling raw earns more by ', '直接卖多赚 ')) + fmt(Math.abs(cents) / 100));
    } else if (!isBread) lines.push(t('One cycle needs 20 L of canola and an oil mill.', '一轮需要 20 升油菜籽和一座油厂。'));
    output.replaceChildren(...lines.map(line => {
      const span = document.createElement('span'); span.textContent = line; return span;
    }));
  }
  form.addEventListener('input', render);
  form.addEventListener('reset', () => { output.textContent = initial; });
  form.addEventListener('submit', e => e.preventDefault());
  form.querySelector('[data-example]').addEventListener('click', () => {
    fields.forEach(el => { el.value = el.placeholder; });
    render();
  });
  render();
})();
