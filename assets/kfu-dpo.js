(() => {
  function translate() {
    const lang = document.documentElement.lang === 'en' ? 'en' : 'ru';
    for (const element of document.querySelectorAll('main [data-ru]')) {
      element.textContent = element.dataset[lang];
    }
    document.title = document.querySelector('h1').textContent + ' · RZ.';
  }
  window.addEventListener('message', event => {
    if (event.source !== parent || (location.protocol !== 'file:' && event.origin !== location.origin)) return;
    if (event.data?.type === 'portfolio-language' && ['ru','en'].includes(event.data.lang)) {
      document.documentElement.lang = event.data.lang;
    }
  });
  new MutationObserver(translate).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
  document.querySelector('.go').addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    document.getElementById('redesign').scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    });
  });
  const traveller = document.querySelector('.traveller');
  window.addEventListener('scroll', () => {
    traveller.classList.toggle('stride', Math.floor(scrollY / 58) % 2 === 1);
  }, {passive:true});
  translate();
})();
