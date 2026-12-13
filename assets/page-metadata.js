// Read the page language after the case copy is ready. Do not select or persist a language.
(() => {
  const root = document.documentElement;
  const description = document.head.querySelector('meta[name="description"]');
  const title = document.head.querySelector('title');
  const setMeta = (key, value) => {
    const meta = document.head.querySelector(`meta[property="${key}"], meta[name="${key}"]`);
    if (meta && meta.content !== value) meta.content = value;
  };

  function updateMetadata() {
    const english = root.lang.startsWith('en');
    const text = english ? description.dataset.descriptionEn : description.dataset.descriptionRu;
    if (text) setMeta('description', text);
    setMeta('og:locale', english ? 'en_US' : 'ru_RU');
    for (const prefix of ['og', 'twitter']) {
      setMeta(prefix + ':title', document.title);
      setMeta(prefix + ':description', description.content);
    }
    for (const image of document.querySelectorAll('img[data-content-alt-en]')) {
      image.alt = english ? image.dataset.contentAltEn : image.dataset.contentAltRu;
    }
  }

  updateMetadata();
  const observer = new MutationObserver(updateMetadata);
  observer.observe(root, {attributes: true, attributeFilter: ['lang']});
  observer.observe(title, {childList: true, characterData: true, subtree: true});
  observer.observe(description, {attributes: true, attributeFilter: ['content']});
})();

