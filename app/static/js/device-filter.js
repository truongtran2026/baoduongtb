// Instant, in-browser filtering of a device table (Devices page and a
// station's own page). Every device is already on the page, one
// <tbody class="device-item" data-station data-category data-search> each
// (its row + its hidden edit-form row), so filtering just hides tbodies:
// typing filters as you go, and ticks on rows hidden by a filter are kept -
// the old reload-on-filter dropped them.
//
// Controls inside [data-device-filter]:
//   <select|input data-filter="station|category|q">   value-based control
//   <button data-filter-btn="category" data-value="">  button group
// The current filter is mirrored into the URL (?station_id=&category_id=&q=)
// and into every input.keep-filter-back, so after an edit/delete/bulk action
// the server redirects back to the same filtered view.
(() => {
  const root = document.querySelector("[data-device-filter]");
  if (!root) return;

  const PARAM = { station: "station_id", category: "category_id", q: "q" };
  const items = Array.from(document.querySelectorAll("tbody.device-item"));
  const emptyRow = document.querySelector("[data-filter-empty]");
  const countEls = document.querySelectorAll("[data-visible-count]");
  const controls = Array.from(root.querySelectorAll("[data-filter]"));
  const buttons = Array.from(root.querySelectorAll("[data-filter-btn]"));

  // Accent-insensitive: "dong bo" finds "Đồng bộ".
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").trim();

  items.forEach((it) => (it.dataset.searchNorm = norm(it.dataset.search)));

  // Coming back from a device action on a long page (a station's page has its
  // info + employees above the device table): jump back to the devices and
  // repeat the flash message there. Device actions always redirect with the
  // filter params, which is how they're told apart from employee/station ones.
  const initial = new URLSearchParams(location.search);
  if (root.hasAttribute("data-scroll-on-return") && (initial.has("ok") || initial.has("error"))
      && (initial.has("category_id") || initial.has("q"))) {
    const flash = document.querySelector("main .flash");
    if (flash) root.prepend(flash.cloneNode(true));
    root.scrollIntoView({ block: "start" });
  }

  const state = {};
  controls.forEach((c) => (state[c.dataset.filter] = c.value));
  buttons.forEach((b) => {
    if (b.classList.contains("btn-primary")) state[b.dataset.filterBtn] = b.dataset.value;
  });

  function apply() {
    const words = norm(state.q).split(/\s+/).filter(Boolean);
    let visible = 0;
    items.forEach((it) => {
      const show =
        (!state.station || it.dataset.station === state.station) &&
        (!state.category || it.dataset.category === state.category) &&
        words.every((w) => it.dataset.searchNorm.includes(w));
      it.hidden = !show;
      if (show) visible++;
    });
    if (emptyRow) emptyRow.hidden = visible > 0;
    countEls.forEach((el) => (el.textContent = visible));
    buttons.forEach((b) => {
      const on = (state[b.dataset.filterBtn] || "") === b.dataset.value;
      b.classList.toggle("btn-primary", on);
      b.classList.toggle("btn-secondary", !on);
    });

    const params = new URLSearchParams(location.search);
    ["ok", "error"].forEach((k) => params.delete(k));  // don't replay a flash message
    Object.keys(state).forEach((k) => params.set(PARAM[k] || k, state[k] || ""));
    const url = location.pathname + "?" + params.toString();
    history.replaceState(null, "", url);
    document.querySelectorAll("input.keep-filter-back").forEach((i) => (i.value = url));

    document.dispatchEvent(new CustomEvent("device-filter-change"));
  }

  controls.forEach((c) => {
    c.addEventListener(c.tagName === "SELECT" ? "change" : "input", () => {
      state[c.dataset.filter] = c.value;
      apply();
    });
  });
  buttons.forEach((b) => {
    b.addEventListener("click", () => {
      state[b.dataset.filterBtn] = b.dataset.value;
      apply();
    });
  });

  apply();
})();
