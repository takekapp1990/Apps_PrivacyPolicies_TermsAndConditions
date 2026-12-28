// Reuse each landing page's localized badges and destinations, including after a store update.
(() => {
  const hero = document.querySelector('.hero');
  const stores = hero?.querySelector('.stores');
  const download = document.getElementById('download');
  if (!stores || !download || !('IntersectionObserver' in window)) return;

  const dock = stores.cloneNode(true);
  dock.className = 'store-dock';
  dock.hidden = true;
  for (const link of dock.querySelectorAll('a')) link.dataset.analyticsPosition = 'mobile_dock';
  download.before(dock);

  // A jump to the section after the hero can leave the two edges exactly touching.
  const observer = new IntersectionObserver(() => {
    dock.hidden = hero.getBoundingClientRect().bottom >= 1 ||
      download.getBoundingClientRect().top <= document.documentElement.clientHeight;
  }, {root: document, rootMargin: '-1px 0px 0px'});
  observer.observe(hero);
  observer.observe(download);
})();
