(function () {
  'use strict';
  const panel = document.getElementById('calendar-controls');
  const table = document.getElementById('crop-calendar');
  const body = table.tBodies[0];
  const rows = Array.from(body.rows);
  const area = document.getElementById('crop-area');
  const query = document.getElementById('crop-query');
  const sort = document.getElementById('crop-sort');
  const zh = document.documentElement.lang.startsWith('zh');
  let month = 0, task = 'sow', descending = false;
  function matches(row) {
    if (!row.dataset.searchAliases.toLowerCase().includes(query.value.trim().toLowerCase())) return false;
    const periods = row.dataset[task];
    if (!month) return task === 'sow' || !!periods;
    if (!periods) return false;
    const dates = periods.split(',').map(Number);
    return task === 'sell' ? dates.includes(month) : month >= dates[0] && month <= dates[1];
  }
  function render() {
    const size = area.valueAsNumber;
    const valid = size > 0 && rows.every(row => size * Number(row.dataset.yield) <= Number.MAX_SAFE_INTEGER);
    area.setAttribute('aria-invalid', String(!valid));
    panel.querySelectorAll('[data-month]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.month === month)));
    panel.querySelectorAll('[data-activity]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.activity === task)));
    sort.setAttribute('aria-pressed', String(descending));
    table.dataset.active = task;
    let count = 0;
    for (const row of rows) {
      row.hidden = !matches(row);
      if (!row.hidden) count++;
      row.cells[5].textContent = valid && row.dataset.yield ? (size * Number(row.dataset.yield)).toLocaleString('en-US',{maximumFractionDigits:2}) : '—';
    }
    document.getElementById('crop-count').textContent = !valid ? (zh ? '请输入有效的正面积。' : 'Enter a valid area above zero.') :
      count ? (zh ? count+' 种作物' : count+(count===1?' crop':' crops')) :
        (zh ? '没有匹配作物，试试全年或重置。' : 'No matches. Try Year or reset.');
  }
  function reorder() {
    const ordered = descending ? rows.slice().sort((a,b)=>Number(b.dataset.yield)-Number(a.dataset.yield)) : rows;
    body.append(...ordered);
  }
  function clear() {
    month = 0; task = 'sow'; descending = false;
    area.value = '1'; query.value = ''; reorder(); render();
  }
  panel.addEventListener('click', event => {
    const b = event.target.closest('button');
    if (!b) return;
    if (b.id === 'crop-clear') return clear();
    if (b.id === 'crop-sort') { descending = !descending; reorder(); }
    if (b.dataset.month !== undefined) month = Number(b.dataset.month);
    if (b.dataset.activity) task = b.dataset.activity;
    render();
  });
  panel.addEventListener('input', render);
  function reveal() {
    const target = rows.find(row => '#' + row.id === location.hash);
    if (!target) return;
    if (target.hidden) { month = 0; task = 'sow'; query.value = ''; render(); }
    target.scrollIntoView({block:'center',behavior:'instant'});
  }
  panel.hidden = false;
  render();
  window.addEventListener('hashchange', reveal);
  if (location.hash) requestAnimationFrame(reveal);
})();
