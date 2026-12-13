// The source entry owns its position. Only a one-use, tab-local token crosses documents.
(() => {
  const back = document.querySelector('#rz-about-header .rz-back');
  const home = new URL('index.html', location.href);
  const about = new URL('about.html', location.href);
  const language = () => document.documentElement.lang === 'en' ? 'en' : 'ru';
  const key = id => 'rz-trip:' + id;
  function read(id) {
    try { return id && JSON.parse(sessionStorage.getItem(key(id))); } catch { return null; }
  }
  function save(id, data) {
    try { sessionStorage.setItem(key(id), JSON.stringify(data)); } catch {}
  }
  function normal(e) {
    return !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
  }
  if (back) {
    const id = location.hash.match(/^#rz-([a-z0-9-]+)$/)?.[1];
    if (id && read(id)?.pending) {
      history.replaceState({...history.state, rzAboutSource:id}, '', location.href.split('#')[0]);
      save(id, {language:language()});
    }
    function localize() {
      const lang = language(), source = history.state?.rzAboutSource;
      home.searchParams.set('lang', lang);
      back.href = home.href;
      back.setAttribute('aria-label', source ? (lang === 'en' ? 'Back' : 'Назад')
        : (lang === 'en' ? 'Back to home' : 'Назад на главную'));
      if (source) save(source, {language:lang});
    }
    localize();
    new MutationObserver(localize).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    back.addEventListener('click', event => {
      if (!normal(event) || !history.state?.rzAboutSource || history.length < 2) return;
      event.preventDefault();
      history.back();
    });
    return;
  }

  const project = window.rzCasePosition;
  const embedded = project && window.parent !== window && window.name === 'rz-portfolio-case';
  const trustedOrigin = origin => location.protocol === 'file:'
    ? origin === 'null' || origin === 'file://' : origin === location.origin;
  const parentOrigin = location.protocol === 'file:' ? '*' : location.origin;
  // Same-origin frames can hand off during the native activation itself.
  // Local files may have opaque origins, so retain the checked message path.
  function tellParent(data) {
    if (window.frameElement) window.frameElement.dispatchEvent(new CustomEvent('rz-case-event', {detail:data,bubbles:true}));
    else window.parent.postMessage(data, parentOrigin);
  }
  const currentFrame = () => document.getElementById('hyundai-frame');
  // Start the foreground navigation on activation. A low-priority prefetch on
  // pointerdown could own the response when the user released the same link.
  function visit(position) {
    const id = Array.from(crypto.getRandomValues(new Uint32Array(2)), n => n.toString(36)).join('-');
    const lang = language();
    save(id, {language:lang, pending:true});
    const state = {...history.state, rzTrip:id, rzPosition:position};
    if (!project && !state.case) state.rzCatalog = catalogPoint();
    history.replaceState(state, '');
    history.scrollRestoration = 'manual';
    about.searchParams.set('lang', lang);
    about.hash = 'rz-' + id;
    location.assign(about.href);
  }
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href]');
    if (!link || !normal(event) || !['','_self','_top'].includes(link.target)) return;
    const url = new URL(link.href);
    if (url.origin !== about.origin || url.pathname !== about.pathname) return;
    if (!embedded && window.parent !== window) return;
    event.preventDefault();
    const position = project?.capture();
    if (embedded) tellParent({type:'rz-visit-about',position});
    else visit(position);
  });

  function restoreProject(position, lang, done) {
    if (lang !== language()) {
      // Existing case translators process the language event before measurement.
      function translated(e) {
        if (e.source !== window || e.data?.type !== 'portfolio-language' || e.data.lang !== lang) return;
        window.removeEventListener('message', translated);
        requestAnimationFrame(() => { project.restore(position); done?.(); });
      }
      window.addEventListener('message', translated);
      document.documentElement.lang = lang;
      window.postMessage({type:'portfolio-language',lang},parentOrigin);
    } else {
      project.restore(position);
      done?.();
    }
  }
  if (embedded) {
    const ready = () => tellParent({type:'rz-case-ready'});
    addEventListener('message', e => {
      if (e.source !== window.parent || !trustedOrigin(e.origin) || e.data?.type !== 'rz-restore-case') return;
      restoreProject(e.data.position, e.data.lang, ready);
    });
    // The initial layout and navigation are usable independently of offscreen media.
    document.addEventListener('DOMContentLoaded', () => {
      tellParent({type:'rz-case-mounted'});
    },{once:true});
    return;
  }

  function resumeFrame(frame) {
    const pos = history.state?.rzPosition;
    if (pos) frame.contentWindow.postMessage({type:'rz-restore-case',position:pos,lang:language()},parentOrigin);
    else window.rzShowCase(frame);
  }
  function fromCase(frame, data) {
    if (data?.type === 'rz-visit-about' && Number.isFinite(data.position?.y)) visit(data.position);
    if (data?.type === 'rz-case-mounted') resumeFrame(frame);
    if (data?.type === 'rz-case-ready') window.rzShowCase(frame);
  }
  if (!project) {
    document.addEventListener('rz-case-event', e => {
      if (e.target === currentFrame()) fromCase(e.target, e.detail);
    });
    addEventListener('message', e => {
      const frame = currentFrame();
      if (frame && e.source === frame.contentWindow && trustedOrigin(e.origin)) fromCase(frame, e.data);
    });
  }

  function restore() {
    const state = history.state;
    if (!state?.rzTrip) return;
    const lang = read(state.rzTrip)?.language || language();
    if (project) restoreProject(state.rzPosition, lang);
    else {
      window.rzRestoreCatalog(state.rzCatalog, lang);
      const frame = currentFrame();
      if (state.case && frame && !frame.classList.contains('is-loading')) resumeFrame(frame);
    }
  }
  if (performance.getEntriesByType('navigation')[0]?.type === 'back_forward') {
    document.addEventListener('DOMContentLoaded', restore, {once:true});
  }
  addEventListener('pageshow', event => { if (event.persisted) restore(); });
})();
