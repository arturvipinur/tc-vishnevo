(function () {
  function init(head, burgerSelector, navSelector) {
    var burger = head.querySelector(burgerSelector);
    var nav = head.querySelector(navSelector);
    if (!burger || !nav) return;
    burger.addEventListener('click', function () {
      var open = head.classList.toggle('is-nav-open');
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      document.body.classList.toggle('mg-nav-open', open);
    });
    nav.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () {
        head.classList.remove('is-nav-open');
        burger.setAttribute('aria-expanded', 'false');
        document.body.classList.remove('mg-nav-open');
      });
    });
  }
  document.querySelectorAll('.mg-head').forEach(function (head) {
    init(head, '.mg-burger', '.mg-head__nav');
  });
  document.querySelectorAll('.site-header').forEach(function (head) {
    init(head, '.site-burger', '.site-nav');
  });
})();