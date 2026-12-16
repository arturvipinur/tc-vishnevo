/* Страница помещения: magazin/?id=<номер или id>. Данные — общие (magaziny/dannye.js). */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var BASE = '../', M = window.MG;
  var SOC = { vk: 'ВКонтакте', telegram: 'Telegram', tg: 'Telegram', ok: 'Одноклассники', max: 'Max', youtube: 'YouTube' };

  function safeUrl(u) { return typeof u === 'string' && /^https?:\/\//i.test(u.trim()) ? u.trim() : null; }
  function cats(r) { var t = M.tenant(r); return t && t.categories ? t.categories : []; }

  function fill(r) {
    var t = M.tenant(r) || {}, title = M.name(r);
    document.title = title + ' — ТЦ «Вишневый»';
    $('mg-crumb').textContent = M.roomTitle(r);
    $('mg-title').textContent = title;
    var cn = M.catNames(r);
    $('mg-cat').textContent = cn.length ? cn.join(', ') : (r.status === 'free' ? 'Помещение свободно, сдаётся в аренду' : 'Категория появится, когда будет готов список арендаторов');
    $('mg-floor').textContent = M.FLOORS[r.floor].badge;
    $('mg-num').textContent = M.roomTitle(r);
    var st = $('mg-status'); st.textContent = M.ST[r.status]; st.className = 'mg-badge mg-status st-' + r.status;
    $('mg-onmap').href = M.mapUrl(r, BASE);
    $('mg-map-btn').href = M.mapUrl(r, BASE);

    var box = $('mg-text'); box.innerHTML = '';
    var desc = t.description;
    if (Array.isArray(desc) ? desc.length : desc) {
      (Array.isArray(desc) ? desc : [desc]).forEach(function (p) { box.appendChild(M.el('p', null, p)); });
    } else {
      box.appendChild(M.el('p', null, r.status === 'free'
        ? 'Помещение свободно и сдаётся в аренду. Условия аренды можно узнать в разделе «Арендаторам» или оставить заявку.'
        : 'Описание магазина появится здесь, когда будет готов список арендаторов.'));
    }

    var lb = M.logoBox(r, 'mg-contacts__logo', BASE);
    var logo = $('mg-logo'); logo.innerHTML = ''; while (lb.firstChild) logo.appendChild(lb.firstChild);
    $('mg-area').textContent = M.fmt(r.area_m2) + ' м²';
    $('mg-hours').textContent = t.hours || 'уточняются';
    /* контакты арендатора показываем, только если они заданы; иначе заглушки ТЦ */
    if (t.phone) { $('mg-phone').textContent = t.phone; $('mg-phone').href = 'tel:' + String(t.phone).replace(/[^\d+]/g, ''); }
    if (t.email) { $('mg-mail').textContent = t.email; $('mg-mail').href = 'mailto:' + t.email; }
    var site = safeUrl(t.site);
    if (site) { $('mg-site').href = site; $('mg-site').textContent = t.site_label || site.replace(/^https?:\/\//i, '').replace(/\/$/, ''); $('mg-site-row').hidden = false; }
    var soc = t.social || {}, keys = Object.keys(soc).filter(function (k) { return safeUrl(soc[k]); });
    if (keys.length) {
      var s = $('mg-social'); s.innerHTML = '';
      keys.forEach(function (k) { var a = M.el('a', null, SOC[k] || k); a.href = safeUrl(soc[k]); a.target = '_blank'; a.rel = 'noopener'; s.appendChild(a); });
      $('mg-social-row').hidden = false;
    }
    $('mg-rent').hidden = r.status !== 'free';
    similar(r);
    var hk = $('mg-hk');
    if (hk && window.HK) {
      window.HK.render(hk, r, { base: BASE, roomLabel: M.roomTitle(r) + (r.floor === 'p' ? ' (павильоны)' : ', 1 этаж'), rulesHref: BASE + 'pravila/' })
        .then(function () { hk.hidden = false; });
    }
    $('mg-shop').hidden = false;
  }

  /* похожие: та же категория арендатора, иначе тот же этаж и статус; берём ближайшие по порядку списка */
  function similar(r) {
    var all = M.rooms(), i0 = all.indexOf(r), my = cats(r);
    var pool = [];
    if (my.length) pool = all.filter(function (x) { return x !== r && cats(x).some(function (c) { return my.indexOf(c) >= 0; }); });
    if (pool.length < 3) {
      all.forEach(function (x) { if (x !== r && x.floor === r.floor && x.status === r.status && pool.indexOf(x) < 0) pool.push(x); });
    }
    function sameCat(x) { return my.length && cats(x).some(function (c) { return my.indexOf(c) >= 0; }) ? 0 : 1; }
    pool.sort(function (a, b) { return sameCat(a) - sameCat(b) || Math.abs(all.indexOf(a) - i0) - Math.abs(all.indexOf(b) - i0); });
    var ul = $('mg-sim'); ul.innerHTML = '';
    pool.slice(0, 3).forEach(function (x) {
      var li = M.el('li');
      var h = M.el('h3', 'mg-card__name'), a = M.el('a', null, M.name(x)); a.href = M.pageUrl(x, BASE); h.appendChild(a); li.appendChild(h);
      var cn = M.catNames(x);
      li.appendChild(M.el('p', 'mg-card__cat', cn.length ? cn.join(', ') : (M.roomTitle(x) + ' · ' + M.fmt(x.area_m2) + ' м²')));
      var row = M.el('div', 'mg-card__row');
      row.appendChild(M.el('span', 'mg-badge mg-badge--floor', M.FLOORS[x.floor].badge));
      var m = M.el('a', 'mg-onmap', 'Показать на карте'); m.href = M.mapUrl(x, BASE); row.appendChild(m);
      li.appendChild(row); ul.appendChild(li);
    });
  }

  function notFound() { $('mg-notfound').hidden = false; document.title = 'Помещение не найдено — ТЦ «Вишневый»'; }

  M.load(BASE).then(function () {
    var qs = new URLSearchParams(location.search);
    var raw = qs.get('id') || qs.get('popup') || qs.get('room');
    if (!raw) { location.replace(BASE + 'magaziny/'); return; }
    var id = M.resolveId(raw);
    if (id) fill(M.byId(id)); else notFound();
  }).catch(function (e) { console.error('Помещение: не загрузились данные', e); notFound(); });
})();
