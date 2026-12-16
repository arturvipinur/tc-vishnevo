(function () {
  var head = document.querySelector('.mg-head');
  if (!head) return;
  var nav = head.querySelector('.mg-head__nav');
  var toolbar = document.querySelector('.kt-map .kt-toolbar');
  var mq = window.matchMedia('(max-width:900px)');

  function clearOffset() {
    document.documentElement.style.setProperty('--karta-toolbar-extra-top', '0px');
  }

  function updateToolbarOffset() {
    if (!toolbar || !mq.matches || !head.classList.contains('is-nav-open') || !nav) {
      clearOffset();
      return;
    }
    var navRect = nav.getBoundingClientRect();
    var tbRect = toolbar.getBoundingClientRect();
    var gap = 8;
    var overlap = navRect.bottom - tbRect.top + gap;
    var extra = overlap > 0 ? overlap : 0;
    document.documentElement.style.setProperty('--karta-toolbar-extra-top', extra + 'px');
  }

  var obs = new MutationObserver(function () {
    requestAnimationFrame(updateToolbarOffset);
  });
  obs.observe(head, { attributes: true, attributeFilter: ['class'] });

  window.addEventListener('resize', updateToolbarOffset);
  mq.addEventListener('change', updateToolbarOffset);
})();