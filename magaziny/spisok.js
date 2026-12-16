/* Список «Магазины»: карточки помещений, поиск, фильтры по категории, этажу и статусу. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var BASE = '../', M = window.MG;
  var q = '', fCat = '', fFloor = '', fStatus = '';

  function cats(r) { var t = M.tenant(r); return t && t.categories ? t.categories : []; }
  function match(r) {
    if (fFloor && r.floor !== fFloor) return false;
    if (fStatus && r.status !== fStatus) return false;
    if (fCat && cats(r).indexOf(fCat) < 0) return false;
    if (!q) return true;
    var s = q.toLowerCase().replace(/^(пом(ещение)?\.?|№)\s*/, '');
    if (!s) return true;
    var hay = (r.number + ' ' + M.roomTitle(r) + ' ' + M.name(r) + ' ' + M.catNames(r).join(' ') + ' ' + M.fmt(r.area_m2)).toLowerCase();
    return hay.indexOf(s) >= 0;
  }
  function card(r) {
    var li = M.el('li', 'mg-card');
    var a = M.logoBox(r, 'mg-card__logo', BASE); a = wrapLink(a, M.pageUrl(r, BASE));
    li.appendChild(a);
    var body = M.el('div', 'mg-card__body');
    var h = M.el('h2', 'mg-card__name'), ha = M.el('a', null, M.name(r)); ha.href = M.pageUrl(r, BASE); h.appendChild(ha);
    body.appendChild(h);
    var cn = M.catNames(r);
    body.appendChild(M.el('p', 'mg-card__cat', cn.length ? cn.join(', ') : (M.fmt(r.area_m2) + ' м²')));
    var row = M.el('div', 'mg-card__row');
    var badges = M.el('span');
    badges.appendChild(M.el('span', 'mg-badge mg-badge--floor', M.FLOORS[r.floor].badge));
    var st = M.el('span', 'mg-badge mg-status st-' + r.status, M.ST[r.status]); st.style.marginLeft = '6px'; badges.appendChild(st);
    row.appendChild(badges);
    var m = M.el('a', 'mg-onmap', 'Показать на карте'); m.href = M.mapUrl(r, BASE); row.appendChild(m);
    body.appendChild(row);
    li.appendChild(body);
    return li;
  }
  function wrapLink(node, href) { var a = document.createElement('a'); a.href = href; a.className = node.className; a.setAttribute('tabindex', '-1'); a.setAttribute('aria-hidden', 'true'); while (node.firstChild) a.appendChild(node.firstChild); return a; }

  function render() {
    var list = M.rooms().filter(match), ul = $('mg-grid');
    ul.innerHTML = '';
    list.forEach(function (r) { ul.appendChild(card(r)); });
    $('mg-empty').hidden = list.length > 0;
    $('mg-count').textContent = 'Показано: ' + list.length + ' из ' + M.rooms().length;
  }
  function fillCats() {
    var sel = $('mg-cat'), c = M.categories(), ids = Object.keys(c);
    if (!ids.length) {
      sel.innerHTML = '';
      var o = M.el('option', null, 'Категории появятся позже'); o.value = ''; sel.appendChild(o); sel.disabled = true;
      return;
    }
    ids.sort(function (a, b) { return c[a].localeCompare(c[b], 'ru'); }).forEach(function (id) {
      var o = M.el('option', null, c[id]); o.value = id; sel.appendChild(o);
    });
  }
  M.load(BASE).then(function () {
    fillCats();
    var qs = new URLSearchParams(location.search);
    if (qs.get('floor') === 'p' || qs.get('floor') === '1') { fFloor = qs.get('floor'); $('mg-floor').value = fFloor; }
    $('mg-q').oninput = function () { q = this.value.trim(); render(); };
    $('mg-cat').onchange = function () { fCat = this.value; render(); };
    $('mg-floor').onchange = function () { fFloor = this.value; render(); };
    $('mg-status').onchange = function () { fStatus = this.value; render(); };
    render();
  }).catch(function (e) { console.error('Магазины: не загрузились данные', e); $('mg-err').hidden = false; });
})();
