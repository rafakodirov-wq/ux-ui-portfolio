// Resolve language before the case's own translation scripts initialize.
(() => {
  const params = new URLSearchParams(location.search);
  let stored;
  try { stored = localStorage.getItem('portfolio-lang'); } catch (_) {}
  // A non-cached history traversal recreates the old URL, including its previous language.
  // Read only this entry's handoff, before the catalog recreates its project iframe.
  let requested = params.get('lang');
  const trip = history.state?.rzTrip;
  if (trip && performance.getEntriesByType('navigation')[0]?.type === 'back_forward') {
    try {
      const language = JSON.parse(sessionStorage.getItem('rz-trip:' + trip))?.language;
      if (language === 'ru' || language === 'en') requested = language;
    } catch {}
  }
  const lang = requested === 'en' || requested === 'ru' ? requested : stored === 'en' ? 'en' : 'ru';
  window.__portfolioInitialLanguage = lang;
  document.documentElement.lang = lang;
  try { localStorage.setItem('portfolio-lang', lang); } catch (_) {}
  if (requested !== lang && !/(?:\/|\/index\.html)$/.test(location.pathname) && location.protocol !== 'file:') {
    params.set('lang', lang);
    history.replaceState(history.state, '', location.pathname + '?' + params + location.hash);
  }
})();

// The destination language is shown on the button. Page translators use <html lang>.
document.addEventListener('DOMContentLoaded', () => {
  const buttons = [...document.querySelectorAll('#language,.case-lang,.travel-lang,.mdr-lang')];
  if (!buttons.length) return;
  const sync = () => {
    const english = document.documentElement.lang === 'en';
    for (const button of buttons) {
      const label = english ? 'RU' : 'EN';
      if (button.textContent !== label) button.textContent = label;
      button.setAttribute('aria-label', english ? 'Switch to Russian' : 'Переключить на английский');
    }
  };
  window.addEventListener('click', event => {
    if (!buttons.some(button => button.contains(event.target))) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const lang = document.documentElement.lang === 'en' ? 'ru' : 'en';
    try { localStorage.setItem('portfolio-lang',lang); } catch (_) {}
    document.documentElement.lang = lang;
    window.postMessage({type:'portfolio-language',lang},'*');
    if (window.parent !== window) window.parent.postMessage({type:'portfolio-language',lang},'*');
    sync();
  },true);
  const observer = new MutationObserver(sync);
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  for (const button of buttons) observer.observe(button,{childList:true});
  if (document.getElementById('language') && typeof updateLang === 'function') updateLang();
  window.postMessage({type:'portfolio-language',lang:window.__portfolioInitialLanguage},'*');
  sync();
});
