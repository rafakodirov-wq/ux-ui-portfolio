// The page owns URLs, translations and actions. All three rails share one renderer.
(() => {
  const track = document.querySelector('[data-portfolio-nav]');
  if (!track) return;
  const project = document.getElementById('rz-case-header');
  const bar = track.parentElement;
  const about = document.querySelector('.about-shell');
  const shell = project || (about && bar.parentElement) || document.createElement('div');
  if (!project && !about) {
    bar.before(shell);
    shell.append(bar);
  }
  shell.className = 'rz-shell';
  bar.className = 'rz-bar rz-nav';
  if (project) bar.setAttribute('role','group');
  const brand = bar.firstElementChild;
  brand.className = 'rz-brand';
  const actions = bar.querySelector('.nav-actions');
  const language = actions.querySelector('button');
  const back = shell.querySelector('.rz-back');
  if (back) back.className = 'rz-back';
  const anchors = bar.querySelector('.rz-segments');
  const chooser = document.getElementById('contact-options');
  const contact = actions.querySelector('.portfolio-contact');
  const links = [...track.querySelectorAll('a')];
  const work = document.querySelector('.stage #work');
  if (work) shell.classList.add('rz-home');
  if (about) shell.classList.add('rz-about');
  const container = work?.querySelector('.section-heading') || about;
  const english = () => document.documentElement.lang === 'en';

  function rail(group, global) {
    const dock = document.createElement('div');
    dock.className = 'rz-glass';
    dock.innerHTML = '<div class="rz-optics"><canvas aria-hidden="true"></canvas></div><nav></nav>';
    group.before(dock);
    const viewport = dock.lastElementChild;
    if (global) {
      dock.dataset.global = '';
      if (!work) dock.dataset.current = 'page';
      group.className = '';
    } else {
      dock.classList.add('rz-filters');
      viewport.setAttribute('role','presentation');
    }
    viewport.append(group);
    const items = [...group.children];
    return {dock, viewport, mount:() => window.mountLiquidNavigation(dock, i => items[i].click())};
  }
  // Use a neutral track inside the labelled landmark.
  const row = project ? null : document.createElement('div');
  if (project) track.remove();
  else {
    row.setAttribute('data-portfolio-nav','');
    row.append(...links);
    track.replaceWith(row);
  }
  const global = project ? null : rail(row,true);
  const filters = document.querySelector('.project-filter');
  const catalog = filters && rail(filters,false);

  let burger, menu, toggle, connect;
  if (project) {
    burger = document.createElement('button');
    burger.type = 'button';
    burger.className = 'rz-burger';
    burger.setAttribute('aria-controls','rz-menu');
    burger.setAttribute('aria-expanded','false');
    burger.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 6h18"/><path d="M3 12h18"/><path d="M3 18h18"/></svg>';
    actions.append(burger);
    menu = document.createElement('nav');
    menu.id = 'rz-menu';
    menu.inert = true;
    menu.innerHTML = '<div class="rz-menu-actions nav-actions"><button type="button"></button></div>';
    shell.append(menu);
    toggle = menu.querySelector('button');
    connect = contact.cloneNode(true);
    connect.removeAttribute('href');
    connect.setAttribute('role','button');
    connect.tabIndex = 0;
    menu.lastElementChild.append(connect);
    for (const link of links) menu.lastElementChild.before(link);
  }

  // One overlay stays mounted across both views, including the return transition.
  const shade = document.createElement('div');
  shade.className = 'rz-shade';
  shade.setAttribute('aria-hidden','true');
  shell.before(shade);
  const control = document.createElement('button');
  control.type = 'button';
  control.className = 'rz-contact-control';
  control.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14.5 5.5-6.5 6.5 6.5 6.5"/><path d="M6 6l12 12M18 6 6 18"/></svg>';
  chooser.prepend(control);
  const heading = chooser.querySelector('.contact-chooser-heading');
  heading.id = 'rz-contact-heading';
  chooser.setAttribute('aria-labelledby',heading.id);

  let view = '';
  let cleanup;
  const blocked = [];
  function blockPage() {
    document.documentElement.classList.add('rz-overlay-open');
    for (const el of document.body.children) {
      if (el === shell || el === shade || el === chooser || el.inert || el.matches('script,style,link')) continue;
      blocked.push(el);
      el.inert = true;
    }
  }
  function positionChooser() {
    const rect = shell.getBoundingClientRect();
    chooser.style.setProperty('--rz-top',rect.bottom + 10 + 'px');
    chooser.style.setProperty('--rz-right',document.documentElement.clientWidth - rect.right + 'px');
    chooser.style.setProperty('--rz-width',Math.min(rect.width,360) + 'px');
  }
  function labelControl() {
    const backLabel = english() ? 'Back to menu' : 'Назад в меню';
    control.setAttribute('aria-label',view === 'contacts' ? backLabel : english() ? 'Close' : 'Закрыть');
  }
  function show(next) {
    clearTimeout(cleanup);
    const returning = view === 'contacts';
    if (!view) blockPage();
    view = next;
    const inMenu = view === 'menu';
    const direct = view === 'direct';
    shell.classList.add('rz-overlay-layer');
    shell.dataset.view = view;
    shade.classList.add('open');
    burger?.setAttribute('aria-expanded',String(!direct));
    contact.setAttribute('aria-expanded',String(direct));
    connect?.setAttribute('aria-expanded',String(view === 'contacts'));
    if (menu) menu.inert = !inMenu;
    chooser.inert = inMenu;
    chooser.setAttribute('aria-hidden',String(inMenu));
    positionChooser();
    labelControl();
    chooser.dataset.mobileView = view;
    chooser.classList.toggle('is-open',!inMenu);
    const target = inMenu ? (returning ? connect : links[0]) : control;
    target.focus({preventScroll:true});
  }
  function finishClose() {
    shell.classList.remove('rz-overlay-layer');
    delete chooser.dataset.mobileView;
  }
  function close(restore=true) {
    if (!view) return;
    const target = view === 'direct' ? contact : burger;
    view = '';
    delete shell.dataset.view;
    shade.classList.remove('open');
    document.documentElement.classList.remove('rz-overlay-open');
    for (const el of blocked.splice(0)) el.inert = false;
    for (const button of [burger,contact,connect]) button?.setAttribute('aria-expanded','false');
    if (menu) menu.inert = true;
    chooser.inert = true;
    chooser.classList.remove('is-open');
    chooser.setAttribute('aria-hidden','true');
    cleanup = setTimeout(finishClose,250);
    if (restore) target.focus({preventScroll:true});
  }
  control.onclick = () => view === 'contacts' ? show('menu') : close();
  shade.onclick = () => close();
  if (project) {
    burger.onclick = () => view ? close() : show('menu');
    menu.addEventListener('click', e => { if (links.includes(e.target)) close(); });
    toggle.onclick = () => { close(); language.click(); };
    connect.onclick = () => show('contacts');
    if (connect.matches('a')) connect.onkeydown = e => {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); connect.click(); }
    };
  }
  contact.addEventListener('click', e => {
    if (!shell.classList.contains('compact')) return;
    e.preventDefault();
    if (view) close();
    else show('direct');
  });
  document.addEventListener('pointerdown', e => {
    if (!view || e.target === shade || chooser.contains(e.target) || menu?.contains(e.target) || burger?.contains(e.target) || contact.contains(e.target)) return;
    close();
  },true);
  window.addEventListener('keydown', e => {
    if (!view) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key !== 'Tab') return;
    const items = view === 'menu' ? [burger,...links,toggle,connect]
      : [view === 'direct' ? contact : burger,control,...chooser.querySelectorAll('a')];
    const index = items.indexOf(document.activeElement);
    e.preventDefault();
    items[(index + (e.shiftKey ? -1 : 1) + items.length) % items.length].focus();
  },true);
  window.addEventListener('pagehide',()=>{
    close(false);
    clearTimeout(cleanup);
    finishClose();
  });
  let selected = -1;
  function updateActive() {
    const active = work ? links.findIndex(a=>a.hash === (work.getBoundingClientRect().top <= innerHeight*.32 ? '#work' : '#intro'))
                        : links.findIndex(a=>a.hasAttribute('aria-current'));
    if (active < 0 || selected === active) return;
    selected = active;
    global?.engine.activate(active);
  }
  function fit() {
    if (container) {
      const box = container.getBoundingClientRect();
      shell.style.left = box.left+'px';
      shell.style.width = box.width+'px';
    }
    // Keep the compact breakpoint independent of the collapsed controls.
    // Use the original content width for breakpoints even when mobile gutters override it.
    const width = parseFloat(shell.style.width) || shell.clientWidth;
    const available = Math.round(width);
    const compact = available < 660;
    const active = document.activeElement;
    const restore = !compact && (view || active === burger);
    if (restore) close(false);
    shell.classList.toggle('compact',compact);
    for (const limit of [365,310,295,275]) {
      shell.classList.toggle('rz-fit-'+limit,compact && width <= limit);
    }
    if (back) back.style.setProperty('--diameter', bar.getBoundingClientRect().height + 'px');
    if (restore) (global ? links[selected] : contact).focus({preventScroll:true});
    if (burger && compact && active === language) burger.focus({preventScroll:true});
    if (view) positionChooser();
  }
  function translate() {
    const en = english();
    const label = en?'Portfolio navigation':'Навигация по портфолио';
    global?.viewport.setAttribute('aria-label',label);
    const contactLabel = en?'Contact':'Связаться';
    contact.setAttribute('aria-label',contactLabel);
    if (project) {
      menu.setAttribute('aria-label',label);
      burger.setAttribute('aria-label',en?'Menu':'Меню');
      toggle.textContent = en?'RU':'EN';
      toggle.setAttribute('aria-label',en?'Switch to Russian':'Переключить на английский');
      connect.setAttribute('aria-label',contactLabel);
      connect.querySelector('.portfolio-contact-label').textContent = contactLabel;
    }
    if (view) labelControl();
    fit();
    for (const rail of [global,catalog]) {
      if (!rail) continue;
      if (rail.engine) rail.engine.refresh();
      else rail.engine = rail.mount();
    }
    updateActive();
  }
  // The project aligner can change its inline width while the compact shell stays fixed.
  if (project) new MutationObserver(fit).observe(shell,{attributes:true,attributeFilter:['style']});
  const sizes = new ResizeObserver(fit);
  for (const el of [container,bar,brand,row,actions,anchors,contact,shell]) if (el) sizes.observe(el);
  const changes = new MutationObserver(translate);
  if (global) changes.observe(row,{subtree:true,characterData:true,childList:true,attributes:true,attributeFilter:['href']});
  if (filters) changes.observe(filters,{subtree:true,characterData:true,childList:true});
  changes.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  if (work) window.addEventListener('scroll',updateActive,{passive:true});
  window.addEventListener('resize',fit);
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    selected = -1;
    updateActive();
  });
  translate();
})();
