// One page version: a chapter list fixed to the left side of the screen.
// Built from the page's top-level chapter headings (main.story > h2), each links to its heading,
// and the chapter you are reading is highlighted as you scroll.

const headings = [...document.querySelectorAll("main.story > h2")];

if (headings.length) {
  const nav = document.createElement("nav");
  nav.className = "chapters";
  nav.setAttribute("aria-label", "Chapters");
  nav.innerHTML = `<ol></ol>`;
  const list = nav.querySelector("ol");

  const links = headings.map((h, i) => {
    if (!h.id) h.id = `chapter-${i + 1}`;
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.href = `#${h.id}`;
    a.textContent = h.textContent;
    li.append(a);
    list.append(li);
    return a;
  });
  document.body.append(nav);

  // The current chapter is the last heading that has scrolled past the top third of the screen
  function update() {
    const line = window.innerHeight / 3;
    let current = 0;
    headings.forEach((h, i) => { if (h.getBoundingClientRect().top <= line) current = i; });
    // at the very bottom of the page, the last chapter is the current one even if its heading is low
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) current = headings.length - 1;
    links.forEach((a, i) => {
      a.classList.toggle("active", i === current);
      if (i === current) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
  }

  let queued = false;
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; update(); });
  };
  window.addEventListener("scroll", schedule, {passive: true});
  window.addEventListener("resize", schedule);
  update();
}
