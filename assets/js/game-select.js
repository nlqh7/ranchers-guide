/* Progressive enhancement of short game selectors. Native form value remains authoritative. */
(function () {
  "use strict";
  document.querySelectorAll('[data-game-select]').forEach(function (select, index) {
    var wrapper = document.createElement('div');
    wrapper.className = 'game-select';
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'game-select-trigger';
    button.setAttribute('role', 'combobox');
    button.setAttribute('aria-haspopup', 'listbox');
    button.setAttribute('aria-expanded', 'false');
    var list = document.createElement('div');
    list.id = 'game-options-' + index;
    list.className = 'game-select-options';
    list.setAttribute('role', 'listbox');
    list.hidden = true;
    var name = select.getAttribute('aria-label') || select.labels?.[0]?.querySelector('span')?.textContent || select.labels?.[0]?.textContent || 'Game';
    list.setAttribute('aria-label', name.trim());
    button.setAttribute('aria-controls', list.id);
    var active = select.selectedIndex;
    var items = Array.from(select.options).map(function (option, i) {
      var row = document.createElement('div');
      row.id = list.id + '-' + i;
      row.className = 'game-select-option';
      row.setAttribute('role', 'option');
      row.textContent = option.textContent;
      row.addEventListener('pointerdown', function (event) { event.preventDefault(); });
      row.addEventListener('click', function (event) { event.preventDefault(); choose(i); });
      list.appendChild(row);
      return row;
    });
    function sync() {
      button.textContent = select.options[select.selectedIndex].textContent;
      button.setAttribute('aria-label', name.trim() + ': ' + button.textContent);
      items.forEach(function (row, i) { row.setAttribute('aria-selected', String(i === select.selectedIndex)); });
    }
    function highlight() {
      items.forEach(function (row, i) { row.classList.toggle('is-active', i === active); });
      list.setAttribute('aria-activedescendant', items[active].id);
      button.setAttribute('aria-activedescendant', items[active].id);
    }
    function close(restore) {
      list.hidden = true;
      button.setAttribute('aria-expanded', 'false');
      button.removeAttribute('aria-activedescendant');
      if (restore) button.focus();
    }
    function open() {
      active = select.selectedIndex;
      list.hidden = false;
      button.setAttribute('aria-expanded', 'true');
      highlight();
    }
    function choose(i) {
      select.selectedIndex = i;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      sync();
      close(true);
    }
    button.addEventListener('click', function (event) {
      event.preventDefault();
      list.hidden ? open() : close(false);
    });
    button.addEventListener('keydown', function (event) {
      if (event.key === 'Tab') { close(false); return; }
      if (event.key === 'Escape') { event.preventDefault(); close(true); return; }
      if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        if (list.hidden) open();
        else active = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : (active + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        if (event.key === 'Home') active = 0;
        if (event.key === 'End') active = items.length - 1;
        highlight();
      } else if (!list.hidden && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault(); choose(active);
      } else if (!list.hidden && event.key.length === 1 && !event.ctrlKey && !event.metaKey) {
        var found = items.findIndex(function (row) { return row.textContent.toLowerCase().startsWith(event.key.toLowerCase()); });
        if (found >= 0) { event.preventDefault(); active = found; highlight(); }
      }
    });
    select.addEventListener('change', sync);
    window.addEventListener('pageshow', sync);
    window.addEventListener('popstate', function () { setTimeout(function () { sync(); close(false); }, 0); });
    Array.from(select.labels || []).forEach(function (label) {
      label.addEventListener('click', function (event) {
        if (!wrapper.contains(event.target)) { event.preventDefault(); button.focus(); }
      });
    });
    select.form?.addEventListener('reset', function () { setTimeout(sync, 0); });
    document.addEventListener('pointerdown', function (event) { if (!wrapper.contains(event.target)) close(false); });
    wrapper.addEventListener('focusout', function (event) { if (!wrapper.contains(event.relatedTarget)) close(false); });
    select.after(wrapper);
    wrapper.append(button, list);
    select.hidden = true;
    sync();
  });
})();
