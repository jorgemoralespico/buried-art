// Page tabs: switch between the charts on one page (each tab panel holds a chart and its analysis).
// Markup: <div class="view-tabs" role="tablist"> with <button role="tab" aria-controls="panel-id">,
// and <div class="tab-panel" id="panel-id" role="tabpanel">. The tab named in the URL hash
// (e.g. q10.html#acquired) opens first, so other pages can link straight to a tab.
//
// Inactive panels stay laid out but invisible (class "inactive"), so charts that measure their text
// while drawing still draw correctly before the reader opens their tab.

for (const tablist of document.querySelectorAll(".view-tabs")) {
  const tabs = [...tablist.querySelectorAll('[role="tab"]')];
  const panelOf = tab => document.getElementById(tab.getAttribute("aria-controls"));

  function select(tab, {focus = false, updateHash = true} = {}) {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute("aria-selected", on);
      t.tabIndex = on ? 0 : -1;
      panelOf(t).classList.toggle("inactive", !on);
      panelOf(t).toggleAttribute("inert", !on);
    }
    if (focus) tab.focus();
    if (updateHash) history.replaceState(null, "", `#${panelOf(tab).id}`);
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => select(tab));
    tab.addEventListener("keydown", event => {
      const step = {ArrowRight: 1, ArrowLeft: -1}[event.key];
      if (step) select(tabs[(i + step + tabs.length) % tabs.length], {focus: true});
    });
  });

  const fromHash = () => tabs.find(t => `#${t.getAttribute("aria-controls")}` === location.hash);
  select(fromHash() ?? tabs[0], {updateHash: false});
  // a link to another tab on the same page (e.g. <a href="#burdick">) switches tabs too
  window.addEventListener("hashchange", () => { const tab = fromHash(); if (tab) select(tab, {updateHash: false}); });
}
