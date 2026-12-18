/* The Ranchers Guide — Profit Calculator
   Compare crops & livestock by profit-per-day. All values are user-entered. */
(function () {
  "use strict";

  var STORAGE_KEY = "ranchers-calc-entries-v1";

  /* Keep only rows that match the form's min/step contract and can be
     computed without overflow; everything else is skipped (and preserved
     raw by the loader) instead of being silently clamped or rounded.
     Form contract: sellPrice/yieldAmount/seedCost >= 0 (decimals allowed),
     units an integer >= 1, the active type's days an integer >= 1, and the
     inactive type's days = 0 (legitimate legacy record). */
  function sanitizeEntries(list) {
    var valid = [];
    var skipped = 0;
    (Array.isArray(list) ? list : []).forEach(function (entry) {
      if (!entry || typeof entry !== "object") { skipped += 1; return; }
      if (entry.type !== "crop" && entry.type !== "animal") { skipped += 1; return; }
      var numericKeys = ["sellPrice", "yieldAmount", "seedCost", "units", "growthDays", "cycleDays"];
      var usable = numericKeys.every(function (key) {
        return typeof entry[key] === "number" && isFinite(entry[key]);
      });
      if (!usable) { skipped += 1; return; }
      if (entry.sellPrice < 0 || entry.yieldAmount < 0 || entry.seedCost < 0) { skipped += 1; return; }
      if (entry.units < 1 || entry.units % 1 !== 0) { skipped += 1; return; }
      var activeDays = entry.type === "crop" ? entry.growthDays : entry.cycleDays;
      var inactiveDays = entry.type === "crop" ? entry.cycleDays : entry.growthDays;
      if (activeDays < 1 || activeDays % 1 !== 0) { skipped += 1; return; }
      if (inactiveDays < 0 || inactiveDays % 1 !== 0) { skipped += 1; return; }
      /* Finite inputs can still overflow the profit math into Infinity/NaN
         ranking; verify the computation stays finite (formula unchanged). */
      var product = entry.sellPrice * entry.yieldAmount;
      var profit = product - entry.seedCost;
      var perDay = (profit / activeDays) * entry.units;
      var cycleProfit = profit * entry.units;
      if (!isFinite(product) || !isFinite(profit) || !isFinite(perDay) || !isFinite(cycleProfit)) { skipped += 1; return; }
      valid.push({
        type: entry.type,
        name: typeof entry.name === "string" && entry.name.trim() ? entry.name : (entry.type === "crop" ? "Unnamed crop" : "Unnamed animal"),
        sellPrice: entry.sellPrice,
        yieldAmount: entry.yieldAmount,
        seedCost: entry.seedCost,
        units: entry.units,
        growthDays: entry.growthDays,
        cycleDays: entry.cycleDays
      });
    });
    return { valid: valid, skipped: skipped };
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { sanitizeEntries: sanitizeEntries };
  }
  if (typeof document === "undefined") return;

  var form = document.getElementById("calc-form");
  var resultsEl = document.getElementById("calc-results");
  if (!form || !resultsEl) return;

  var entries = [];
  var editingIndex = -1;
  var removedEntries = null;
  var undoBox = document.createElement("div");
  var undoStatus = document.createElement("p");
  undoStatus.setAttribute("role", "status");
  var undoButton = document.createElement("button");
  undoButton.type = "button";
  undoButton.className = "btn btn-outline";
  undoButton.textContent = "Undo removal";
  undoButton.hidden = true;
  undoBox.appendChild(undoStatus);
  undoBox.appendChild(undoButton);
  resultsEl.insertAdjacentElement("beforebegin", undoBox);
  function rememberRemoval() {
    removedEntries = entries.slice();
    undoStatus.textContent = "Entries removed. You can undo this until your next change or page reload.";
    undoButton.hidden = false;
  }
  undoButton.addEventListener("click", function () {
    if (!removedEntries) return;
    entries = removedEntries;
    removedEntries = null;
    resetEditor();
    save(); render();
    undoButton.hidden = true;
    undoStatus.textContent = "Entries restored.";
    form.name.focus();
  });
  var submitButton = form.querySelector('[type="submit"]');
  var cancelEdit = document.createElement("button");
  cancelEdit.type = "button";
  cancelEdit.className = "btn btn-outline";
  cancelEdit.style.marginTop = "8px";
  cancelEdit.textContent = "Cancel editing";
  cancelEdit.hidden = true;
  submitButton.insertAdjacentElement("afterend", cancelEdit);

  function resetEditor() {
    editingIndex = -1;
    form.reset();
    form.units.value = 1;
    submitButton.textContent = "Add & Rank";
    cancelEdit.hidden = true;
    typeFields();
  }
  cancelEdit.addEventListener("click", function () {
    resetEditor();
    form.name.focus();
  });

  /* Storage recovery: unreadable or partially broken data is quarantined —
     the original blob is never overwritten until the player explicitly
     discards it, and can be copied out first. */
  var quarantinedRaw = null;
  var saveFailed = false;

  var saveStatus = document.createElement("p");
  saveStatus.className = "calc-save-status";
  saveStatus.setAttribute("role", "status");
  undoBox.appendChild(saveStatus);

  var noticeBox = document.createElement("div");
  noticeBox.className = "calc-storage-notice notice";
  noticeBox.hidden = true;
  var noticeText = document.createElement("p");
  var rawView = document.createElement("textarea");
  rawView.readOnly = true;
  rawView.setAttribute("aria-label", "Original saved data");
  rawView.style.width = "100%";
  rawView.rows = 3;
  var copyButton = document.createElement("button");
  copyButton.type = "button";
  copyButton.className = "btn btn-outline";
  copyButton.textContent = "Copy original data";
  var discardButton = document.createElement("button");
  discardButton.type = "button";
  discardButton.className = "btn btn-outline";
  discardButton.textContent = "Discard damaged data and keep current list";
  noticeBox.appendChild(noticeText);
  noticeBox.appendChild(rawView);
  noticeBox.appendChild(copyButton);
  noticeBox.appendChild(discardButton);
  resultsEl.insertAdjacentElement("beforebegin", noticeBox);

  function showRecoveryNotice(skipped) {
    noticeText.textContent = skipped > 0
      ? skipped + " saved " + (skipped === 1 ? "entry" : "entries") + " couldn't be read and " + (skipped === 1 ? "was" : "were") + " skipped. The original browser data is kept untouched — copy it below, or discard it to save the current list."
      : "Your saved entries couldn't be read — the stored data is damaged. It has NOT been overwritten: copy the original below, or discard it to start saving again.";
    rawView.value = quarantinedRaw || "";
    noticeBox.hidden = false;
  }
  copyButton.addEventListener("click", function () {
    function manualCopy() {
      rawView.focus();
      rawView.select();
      saveStatus.textContent = "Copy didn't work in this browser — the original data is selected above; copy it manually.";
    }
    if (!navigator.clipboard || !navigator.clipboard.writeText) {
      manualCopy();
      return;
    }
    var write;
    try {
      write = navigator.clipboard.writeText(quarantinedRaw || "");
    } catch (e) {
      manualCopy();
      return;
    }
    if (!write || typeof write.then !== "function") {
      manualCopy();
      return;
    }
    saveStatus.textContent = "Copying original data…";
    write.then(function () {
      saveStatus.textContent = "Original data copied.";
    }, manualCopy);
  });
  discardButton.addEventListener("click", function () {
    quarantinedRaw = null;
    noticeBox.hidden = true;
    if (save()) saveStatus.textContent = "Damaged data discarded. Current list saved in this browser.";
  });

  function load() {
    var raw;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
    } catch (e) {
      saveStatus.textContent = "Browser storage is unavailable. Calculations still work, but your list may be lost when you refresh or leave.";
      return;
    }
    if (!raw) return;
    var parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (e) {
      quarantinedRaw = raw;
      showRecoveryNotice(0);
      return;
    }
    if (!Array.isArray(parsed)) {
      quarantinedRaw = raw;
      showRecoveryNotice(0);
      return;
    }
    var result = sanitizeEntries(parsed);
    entries = result.valid;
    if (result.skipped > 0) {
      quarantinedRaw = raw;
      showRecoveryNotice(result.skipped);
    }
  }
  function save() {
    if (quarantinedRaw !== null) {
      saveStatus.textContent = "Changes are not saved yet — copy or discard the damaged data below first.";
      return false;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
      saveStatus.textContent = saveFailed ? "Entries saved in this browser again." : "";
      saveFailed = false;
      return true;
    } catch (e) {
      saveFailed = true;
      saveStatus.textContent = "Couldn't save to this browser. Calculations on this page still work, but your list may be lost when you refresh or leave.";
      return false;
    }
  }

  function fmt(n) {
    if (!isFinite(n)) return "—";
    var rounded = Math.round(n * 100) / 100;
    return rounded.toLocaleString("en-US", { maximumFractionDigits: 2 }) + "C";
  }

  /* Compute profit-per-day for one entry.
     crop:    (sellPrice*yield - seedCost) / growthDays
     animal:  (productPrice * productsPerCycle - feedCostPerCycle) / cycleDays
     Both then scaled by plotCount / animalCount. */
  function compute(e) {
    if (e.type === "crop") {
      var grow = Math.max(1, e.growthDays);
      var perPlot = e.sellPrice * e.yieldAmount - e.seedCost;
      var perDay = (perPlot / grow) * e.units;
      return { perDay: perDay, cycleProfit: perPlot * e.units, cycleDays: grow };
    }
    var cycle = Math.max(1, e.cycleDays);
    var perCycle = e.sellPrice * e.yieldAmount - e.seedCost; // seedCost reused as feed cost per cycle
    return { perDay: (perCycle / cycle) * e.units, cycleProfit: perCycle * e.units, cycleDays: cycle };
  }

  function typeFields() {
    var isCrop = form.type.value === "crop";
    document.querySelectorAll("[data-when]").forEach(function (el) {
      var active = el.getAttribute("data-when") === form.type.value;
      el.style.display = active ? "" : "none";
      el.querySelectorAll("input, select, textarea").forEach(function (field) { field.disabled = !active; });
    });
    document.getElementById("seed-label").textContent = isCrop
      ? "Seed cost (per plot)"
      : "Feed / upkeep cost (per cycle)";
    document.getElementById("sell-label").textContent = isCrop
      ? "Sell price (per item)"
      : "Product sell price (per item)";
    document.getElementById("yield-label").textContent = isCrop
      ? "Harvest yield (items per plot)"
      : "Products per cycle (per animal)";
    document.getElementById("units-label").textContent = isCrop
      ? "Number of plots"
      : "Number of animals";
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // Keep exact decimal ratios at rounding boundaries, e.g. 0.3 - 0.2.
  function decimal(value) {
    var parts = String(value).split("e");
    var digits = parts[0].split(".");
    var scale = (digits[1] || "").length - Number(parts[1] || 0);
    return { n: BigInt(digits.join("")) * 10n ** BigInt(Math.max(0, -scale)),
             d: 10n ** BigInt(Math.max(0, scale)) };
  }

  function roundUp(n, d) { return (n + d - 1n) / d; }

  function plan(e, days, goal) {
    if (!e.yieldAmount) return "No output this cycle";
    var cost = decimal(e.seedCost), qty = decimal(e.yieldAmount), price = decimal(e.sellPrice);
    var cents = roundUp(100n * cost.n * qty.d, cost.d * qty.n);
    var minimum = (cents / 100n).toLocaleString("en-US") +
      (cents % 100n ? "." + String(cents % 100n).padStart(2, "0") : "");
    var line = "Break-even " + minimum + "C per item";
    if (!goal) return line;
    var denominator = price.d * qty.d * cost.d;
    var net = price.n * qty.n * cost.d - cost.n * price.d * qty.d;
    if (net <= 0n) return line + " · No profit at this price";
    var target = decimal(goal);
    var total = roundUp(target.n * BigInt(days) * denominator, target.d * net);
    var extra = total - BigInt(e.units);
    var unit = e.type === "crop" ? "plot" : "animal";
    return line + "<br><strong>" + total.toLocaleString("en-US") + " " + unit +
      (total === 1n ? "" : "s") + " for goal</strong> · " +
      (extra > 0n ? "add " + extra.toLocaleString("en-US") : "goal met");
  }

  var goalInput = document.getElementById("calc-goal");
  if (goalInput) goalInput.addEventListener("input", render);

  function render() {
    var goal = goalInput && Number(goalInput.value);
    if (goalInput) {
      var invalid = (goalInput.validity && goalInput.validity.badInput) ||
        (goalInput.value !== "" && !(goal > 0 && Number.isFinite(goal)));
      goalInput.setAttribute("aria-invalid", String(invalid));
      document.getElementById("goal-error").hidden = !invalid;
      if (invalid) goal = null;
    }
    if (!entries.length) {
      resultsEl.innerHTML =
        '<div class="calc-empty"><div class="big"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21V9"/><path d="M12 9C12 6 10 4 7.5 4 7.5 6.5 9.5 9 12 9z"/><path d="M12 9c0-3 2-5 4.5-5C16.5 6.5 14.5 9 12 9z"/><path d="M12 14c-2.8 0-5-2-5-4.8C9.8 9.2 12 11.2 12 14z"/><path d="M12 14c2.8 0 5-2 5-4.8C14.2 9.2 12 11.2 12 14z"/><path d="M12 19c-2.8 0-5-2-5-4.8C9.8 14.2 12 16.2 12 19z"/><path d="M12 19c2.8 0 5-2 5-4.8C14.2 14.2 12 16.2 12 19z"/></svg></div>' +
        "<p>Add your first crop or animal to compare returns.</p></div>";
      return;
    }
    var ranked = entries.map(function (e, i) {
      return { e: e, i: i, r: compute(e) };
    }).sort(function (a, b) { return b.r.perDay - a.r.perDay; });

    var max = Math.max.apply(null, ranked.map(function (x) { return Math.max(0, x.r.perDay); })) || 1;

    var html = ranked.map(function (x, idx) {
      var e = x.e, r = x.r;
      var top = idx === 0 ? " top1" : "";
      var width = Math.max(2, Math.round((Math.max(0, r.perDay) / max) * 100));
      var neg = r.perDay < 0 ? " neg" : "";
      var sub = e.type === "crop"
        ? "Crop · " + e.growthDays + "d grow · " + e.units + " plot" + (e.units > 1 ? "s" : "")
        : "Animal · " + e.cycleDays + "d cycle · " + e.units + " animal" + (e.units > 1 ? "s" : "");
      return (
        '<div class="result-card' + top + '">' +
          '<div class="result-rank">#' + (idx + 1) + "</div>" +
          '<div class="result-main">' +
            '<div class="rname">' + esc(e.name) + "</div>" +
            '<div class="rsub">' + sub + " · cycle profit " + fmt(r.cycleProfit) + "</div>" +
            '<div class="rsub" style="overflow-wrap:anywhere">' + plan(e, r.cycleDays, goal) + "</div>" +
          "</div>" +
          '<div class="result-profit">' +
            '<div class="rval' + neg + '">' + fmt(r.perDay) + "</div>" +
            '<div class="rlabel">per day</div>' +
          "</div>" +
          '<div class="result-bar"><div style="width:' + width + '%"></div></div>' +
          '<div class="result-actions">' +
            '<button type="button" class="icon-btn" data-edit="' + x.i + '" aria-label="Edit ' + esc(e.name) + '">Edit</button>' +
            '<button class="icon-btn" data-del="' + x.i + '" title="Remove">✕ remove</button>' +
          "</div>" +
        "</div>"
      );
    }).join("");

    resultsEl.innerHTML = html;
    resultsEl.querySelectorAll("[data-edit]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        editingIndex = parseInt(btn.getAttribute("data-edit"), 10);
        var entry = entries[editingIndex];
        Object.keys(entry).forEach(function (key) {
          var field = form.elements.namedItem(key);
          if (field) field.value = entry[key];
        });
        typeFields();
        submitButton.textContent = "Save changes & Rank";
        cancelEdit.hidden = false;
        form.name.focus();
      });
    });
    resultsEl.querySelectorAll("[data-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        rememberRemoval();
        entries.splice(parseInt(btn.getAttribute("data-del"), 10), 1);
        if (editingIndex !== -1) resetEditor();
        save(); render();
      });
    });
  }

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var isCrop = form.type.value === "crop";
    var entry = {
      type: form.type.value,
      name: form.name.value.trim() || (isCrop ? "Unnamed crop" : "Unnamed animal"),
      sellPrice: parseFloat(form.sellPrice.value) || 0,
      yieldAmount: parseFloat(form.yieldAmount.value) || 0,
      seedCost: parseFloat(form.seedCost.value) || 0,
      units: Math.max(1, parseInt(form.units.value, 10) || 1),
      growthDays: isCrop ? Math.max(1, parseInt(form.growthDays.value, 10) || 1) : 0,
      cycleDays: isCrop ? 0 : Math.max(1, parseInt(form.cycleDays.value, 10) || 1)
    };
    removedEntries = null;
    undoButton.hidden = true;
    undoStatus.textContent = "";
    if (editingIndex === -1) entries.push(entry);
    else entries[editingIndex] = entry;
    save(); render();
    resetEditor();
  });

  form.type.addEventListener("change", typeFields);

  var clearBtn = document.getElementById("calc-clear");
  if (clearBtn) clearBtn.addEventListener("click", function () {
    if (!entries.length) return;
    rememberRemoval();
    entries = []; resetEditor(); save(); render();
  });

  load(); typeFields(); render();
})();
