/* One owner for anchor navigation. Language/contact dropdowns are supplied by
   case-runtime.js; existing page translators remain responsible for content. */
(() => {
  const root = document.getElementById('rz-case-header');
  if (!root || root.dataset.navigationReady) return;
  root.dataset.navigationReady = 'true';
  const links = [...root.querySelectorAll('.rz-link')];
  const currentLanguage = () => document.documentElement.lang.startsWith('en') ? 'en' : 'ru';
  const targetFor = link => document.getElementById(link.hash.slice(1));
  const bar = root.querySelector('.rz-nav');
  const main = document.querySelector('main');
  const track = root.querySelector('.rz-segments');
  const oldStrip = track.parentElement;
  const dock = document.createElement('div');
  dock.className = 'rz-local rz-glass';
  dock.innerHTML = '<div class="rz-optics"><canvas aria-hidden="true"></canvas></div><nav></nav>';
  const viewport = dock.querySelector('nav');
  viewport.append(track);
  oldStrip.replaceWith(dock);
  const routes = [...root.querySelectorAll('[data-portfolio-nav] a')];
  for (const link of links) {
    link.className = 'rz-link';
    link.dataset.targetRu = link.getAttribute('href');
  }
  let content, navigation, frame, pending;
  let thresholds = [], pageHeight = 0, layoutWidth = 0;
  const maxScroll = () => Math.max(0, pageHeight - innerHeight);

  // Section positions change with page layout. Vertical scrolling only changes scrollY.
  function measureSections() {
    const inset = bar.getBoundingClientRect().bottom + 16;
    const y = scrollY;
    thresholds = links.map(link => {
      const section = targetFor(link);
      return section?.getClientRects().length ? section.getBoundingClientRect().top + y - inset : Infinity;
    });
    pageHeight = document.scrollingElement.scrollHeight;
    queueSpy();
  }

  // A cold return can precede the intrinsic size of media above the anchor.
  // Correct layout shifts during that restoration only, never after user input.
  let restoring;
  function releasePosition() { restoring = null; }
  for (const type of ['pointerdown','touchstart','wheel','keydown','pagehide']) {
    window.addEventListener(type, releasePosition, {capture:true, passive:true});
  }
  function align() {
    if (layoutWidth !== innerWidth) releasePosition();
    layoutWidth = innerWidth;
    const rect = content.getBoundingClientRect();
    const style = getComputedStyle(content);
    const contentWidth = rect.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    // On narrow nested wrappers use the container edge before its internal text inset.
    const useOuter = contentWidth < 280 && rect.left >= 8;
    const left = rect.left + (useOuter ? 0 : parseFloat(style.paddingLeft));
    const right = rect.right - (useOuter ? 0 : parseFloat(style.paddingRight));
    root.style.left = left + 'px';
    root.style.width = (right - left) + 'px';
    measureSections();
    if (restoring) applyPosition(restoring);
  }
  const sizes = new ResizeObserver(align);
  function translateControls() {
    const language = currentLanguage();
    const brand = root.querySelector('.rz-brand');
    brand.setAttribute('aria-label', language === 'en' ? 'RZ. / design practice — Home' : 'RZ. / design practice — Главная');
    for (const link of [brand, ...routes]) {
      const url = new URL(link.href);
      url.searchParams.set('lang', language);
      link.href = url.href;
      if (link.dataset[language] && link.textContent !== link.dataset[language]) link.textContent = link.dataset[language];
    }
    root.querySelector('.rz-back').setAttribute('aria-label', language === 'en' ? 'Back to projects' : 'Назад к проектам');
    root.querySelector('.rz-contact').setAttribute('aria-label', language === 'en' ? 'Contact' : 'Связаться');
    root.querySelector('.rz-nav').setAttribute('aria-label', language === 'en' ? 'Portfolio navigation' : 'Навигация по портфолио');
    const container = main.querySelector(':scope > [lang="' + language + '"]') || main;
    const second = container.querySelectorAll(':scope > :not(script,style)')[1];
    content = second.querySelector(':scope > :is(.wrap,.container,[class$="-wrap"],[class*="-wrap "])') || second;
    sizes.disconnect();
    for (const element of [bar, content, container, document.body, ...container.children]) sizes.observe(element);
    viewport.setAttribute('aria-label', language === 'en' ? 'Project sections' : 'Разделы проекта');
    for (const link of links) {
      link.textContent = link.dataset[language];
      link.setAttribute('href', language === 'en' && link.dataset.targetEn || link.dataset.targetRu);
    }
    pending = null;
    align();
    navigation?.refresh();
  }
  function navigate(index) {
    releasePosition();
    const section = targetFor(links[index]);
    if (!section) return;
    measureSections();
    const goal = index === 0 ? 0 : thresholds[index];
    pending = Math.max(0, Math.min(goal, maxScroll()));
    window.scrollTo({top:pending, behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
    queueSpy();
  }
  function sync() {
    frame = 0;
    if (pending !== null && Math.abs(scrollY - Math.min(pending,maxScroll())) > 2) return;
    pending = null;
    const y = scrollY;
    let active = 0;
    for (let i=1; i<thresholds.length; i++) {
      if (thresholds[i] <= y + 2) active = i;
    }
    if (y > 0 && y >= maxScroll()-2) active = links.length-1;
    if (!links[active].hasAttribute('aria-current')) navigation.activate(active);
  }
  function queueSpy() {
    if (!frame) frame = requestAnimationFrame(sync);
  }
  function interrupt() {
    if (pending === null) return;
    pending = null;
    queueSpy();
  }
  for (const event of ['wheel','touchstart','pointerdown','keydown','scrollend']) {
    window.addEventListener(event, interrupt, {passive:true});
  }
  window.addEventListener('scroll', queueSpy, {passive:true});
  document.fonts.ready.then(measureSections);
  // Mobile browser chrome changes viewport height during upward scrolling.
  // ResizeObserver handles any resulting changes to the content and bar.
  window.addEventListener('resize', () => {
    if (layoutWidth !== innerWidth) align();
    else queueSpy();
  });
  window.addEventListener('pageshow', align);
  window.addEventListener('click', event => {
    if (!event.target.closest?.('#rz-case-header .rz-back')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (window.parent !== window) window.parent.postMessage({ type: 'portfolio-case-back' }, '*');
    else location.href = 'index.html?lang=' + currentLanguage();
  }, true);
  new MutationObserver(translateControls).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
  translateControls();
  // Preserve exact pixels within a locale and section progress across translations.
  function applyPosition(pos) {
    const i = pos.section;
    let y = pos.y;
    if (pos.lang !== currentLanguage() && Number.isFinite(thresholds[i])) {
      const start = i ? Math.min(thresholds[i],maxScroll()) : 0;
      const end = Math.min(thresholds[i+1] ?? Infinity,maxScroll());
      y = start + Math.max(0,Math.min(1,pos.progress)) * (end-start);
    }
    pending = null;
    if (Math.abs(scrollY-y) >= 0.5 || scrollX !== pos.x) {
      window.scrollTo({left:pos.x,top:y,behavior:'instant'});
    }
  }
  window.rzCasePosition = {
    capture() {
      if (!thresholds.length) measureSections();
      const y = scrollY;
      let section = 0;
      for (let i=1; i<thresholds.length; i++) if (thresholds[i] <= y+2) section=i;
      if (y > 0 && y >= maxScroll()-2) section = links.length-1;
      const start = section ? Math.min(thresholds[section],maxScroll()) : 0;
      const end = Math.min(thresholds[section+1] ?? Infinity,maxScroll());
      return {x:scrollX, y, section, lang:currentLanguage(), progress:(y-start)/Math.max(1,end-start)};
    },
    restore(pos) {
      if (!pos || !Number.isFinite(pos.y)) return;
      measureSections();
      restoring = pos;
      applyPosition(pos);
    }
  };
  links[0].setAttribute('aria-current','location');
  navigation = window.mountLiquidNavigation(dock, navigate);
})();
