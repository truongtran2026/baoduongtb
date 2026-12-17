// Bulk actions on ticked table rows. One hidden <form class="bulk-form"> per
// table; row checkboxes (.bulk-item) and action buttons (.bulk-submit) attach
// to it via the HTML `form` attribute. A form can have several actions:
// the default one is "delete", others are marked with data-bulk-action on the
// button (and point at their own URL via `formaction`).
//
// Rows can be hidden by an in-page filter (device-filter.js). Ticks on hidden
// rows are kept on purpose (tick some, change the filter, tick more), so the
// header checkbox only acts on visible rows and the toolbar says how many
// ticked rows are currently hidden.
(() => {
  document.querySelectorAll(".bulk-form").forEach((form) => {
    const formId = form.id;
    const items = () => Array.from(document.querySelectorAll(`.bulk-item[data-form="${formId}"]`));
    const selectAll = document.querySelector(`.bulk-select-all[data-form="${formId}"]`);
    const submitBtns = Array.from(document.querySelectorAll(`.bulk-submit[form="${formId}"]`));
    const countEls = Array.from(document.querySelectorAll(`[data-bulk-count="${formId}"], .bulk-submit[form="${formId}"] .bulk-count`));
    const recordInput = document.querySelector(`.bulk-record-input[form="${formId}"]`);
    const hiddenNote = document.querySelector(`[data-bulk-hidden="${formId}"]`);
    const clearBtn = document.querySelector(`[data-bulk-clear="${formId}"]`);
    const isVisible = (cb) => !cb.closest("[hidden]");
    const itemLabel = form.dataset.itemLabel || "mục";

    function refresh() {
      const all = items();
      const checked = all.filter((i) => i.checked);
      countEls.forEach((el) => (el.textContent = checked.length));
      submitBtns.forEach((btn) => (btn.disabled = checked.length === 0));
      if (clearBtn) clearBtn.hidden = checked.length === 0;
      const hiddenChecked = checked.filter((i) => !isVisible(i)).length;
      if (hiddenNote) {
        hiddenNote.hidden = hiddenChecked === 0;
        hiddenNote.textContent = ` (${hiddenChecked} đang bị bộ lọc ẩn)`;
      }
      if (selectAll) {
        const shown = all.filter(isVisible);
        const shownChecked = shown.filter((i) => i.checked).length;
        selectAll.checked = shown.length > 0 && shownChecked === shown.length;
        selectAll.indeterminate = shownChecked > 0 && shownChecked < shown.length;
      }
    }

    items().forEach((cb) => cb.addEventListener("change", refresh));
    if (selectAll) {
      selectAll.addEventListener("change", () => {
        items().filter(isVisible).forEach((cb) => (cb.checked = selectAll.checked));
        refresh();
      });
    }
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        items().forEach((cb) => (cb.checked = false));
        refresh();
      });
    }
    document.addEventListener("device-filter-change", refresh);

    form.addEventListener("submit", (e) => {
      const checked = items().filter((i) => i.checked);
      const action = e.submitter ? e.submitter.dataset.bulkAction || "delete" : null;
      if (checked.length === 0 || action === null) {
        e.preventDefault();
        return;
      }
      if (action === "record-no") {
        const value = recordInput ? recordInput.value.trim() : "";
        if (!value) {
          e.preventDefault();
          alert("Hãy nhập số hồ sơ mới (VD: TD-02).");
          if (recordInput) recordInput.focus();
          return;
        }
        if (!confirm(`Đổi số hồ sơ của ${checked.length} ${itemLabel} đã chọn thành "${value}"?`)) {
          e.preventDefault();
        }
        return;
      }
      if (!confirm(`Xoá ${checked.length} ${itemLabel} đã chọn? Không thể hoàn tác.`)) {
        e.preventDefault();
      }
    });

    refresh();
  });
})();
