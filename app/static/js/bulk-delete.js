// Bulk actions on ticked table rows. One hidden <form class="bulk-form"> per
// table; row checkboxes (.bulk-item) and action buttons (.bulk-submit) attach
// to it via the HTML `form` attribute. A form can have several actions:
// the default one is "delete", others are marked with data-bulk-action on the
// button (and point at their own URL via `formaction`).
(() => {
  document.querySelectorAll(".bulk-form").forEach((form) => {
    const formId = form.id;
    const items = () => Array.from(document.querySelectorAll(`.bulk-item[data-form="${formId}"]`));
    const selectAll = document.querySelector(`.bulk-select-all[data-form="${formId}"]`);
    const submitBtns = Array.from(document.querySelectorAll(`.bulk-submit[form="${formId}"]`));
    const countEls = Array.from(document.querySelectorAll(`[data-bulk-count="${formId}"], .bulk-submit[form="${formId}"] .bulk-count`));
    const recordInput = document.querySelector(`.bulk-record-input[form="${formId}"]`);
    const itemLabel = form.dataset.itemLabel || "mục";

    function refresh() {
      const all = items();
      const checked = all.filter((i) => i.checked);
      countEls.forEach((el) => (el.textContent = checked.length));
      submitBtns.forEach((btn) => (btn.disabled = checked.length === 0));
      if (selectAll) {
        selectAll.checked = all.length > 0 && checked.length === all.length;
        selectAll.indeterminate = checked.length > 0 && checked.length < all.length;
      }
    }

    items().forEach((cb) => cb.addEventListener("change", refresh));
    if (selectAll) {
      selectAll.addEventListener("change", () => {
        items().forEach((cb) => (cb.checked = selectAll.checked));
        refresh();
      });
    }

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
