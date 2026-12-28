// Keep screenshot links usable when JavaScript or native dialogs are unavailable.
(() => {
  const dialog = document.querySelector('dialog');
  if (!dialog?.showModal) return;
  const viewer = dialog.querySelector('.viewer');
  const zoom = dialog.querySelector('#zoom');
  function setZoom(large) {
    viewer.classList.toggle('large', large);
    zoom.textContent = large ? zoom.dataset.out : zoom.dataset.in;
    viewer.scrollTo(0, 0);
  }
  zoom.addEventListener('click', () => setZoom(!viewer.classList.contains('large')));
  document.querySelectorAll('a.zoom').forEach(link => {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const source = link.querySelector('img') || link.querySelector('template').content.querySelector('img');
      const image = source.cloneNode();
      image.loading = 'eager';
      viewer.replaceChildren(image);
      dialog.showModal();
      setZoom(false);
    });
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
})();
