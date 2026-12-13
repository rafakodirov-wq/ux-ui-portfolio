(() => {
  const translations = [...document.querySelectorAll('[data-en], [data-alt-en]')].map(node => {
    const attr = node.matches('meta') ? 'content' : node.hasAttribute('data-alt-en') ? 'alt' : null;
    return {node, attr, ru:attr ? node.getAttribute(attr) : node.textContent, en:node.dataset.altEn || node.dataset.en};
  });
  function renderLanguage(lang) {
    if (document.documentElement.lang !== lang) document.documentElement.lang = lang;
    for (const {node,attr,ru,en} of translations) {
      const value = lang === 'en' ? en : ru;
      if (attr) {
        if (node.getAttribute(attr) !== value) node.setAttribute(attr, value);
      } else if (node.textContent !== value) node.textContent = value;
    }
  }
  function syncLanguage(lang) {
    renderLanguage(lang);
    const url = new URL(location.href);
    if (url.protocol !== 'file:' && url.searchParams.get('lang') !== lang) {
      url.searchParams.set('lang', lang);
      history.replaceState(history.state, '', url);
    }
  }
  renderLanguage(document.documentElement.lang);
  window.addEventListener('message', event => {
    if (event.source !== window || event.data?.type !== 'portfolio-language') return;
    const lang = event.data.lang;
    if (lang !== 'en' && lang !== 'ru') return;
    syncLanguage(lang);
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) syncLanguage(localStorage.getItem('portfolio-lang') === 'en' ? 'en' : 'ru');
  });
})();
