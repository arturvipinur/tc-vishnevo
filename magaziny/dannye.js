/* Общие данные для списка «Магазины» и страницы помещения.
   Помещения берутся из karta/rooms.json и karta/pavilony.json (только чтение),
   арендаторы — из magaziny/arendatory.json. Настоящих арендаторов пока нет: заглушки. */
window.MG = (function () {
  'use strict';
  var FLOORS = { '1': { name: '1 этаж', short: '1 ЭТАЖ', badge: '1 этаж' }, p: { name: 'Павильоны', short: 'ПАВИЛЬОНЫ', badge: 'Павильоны' } };
  var ST = { free: 'Свободно', occupied: 'Занято', unknown: 'Статус уточняется' };
  var PHONE = '8 (4012) 00-00-00', PHONE_TEL = '+74012000000', MAIL = 'mail@почта.рф';
  var rooms = [], byId = {}, pavNames = {}, tenants = {}, categories = {};

  function fmt(a) { return a == null ? '—' : String(a).replace('.', ','); }
  function roomTitle(r) {
    if (r.floor === 'p') return pavNames[r.id] || r.label || ('Пом. ' + r.number);
    return 'Помещение ' + r.number;
  }
  function numLabel(r) { return r.floor === 'p' ? roomTitle(r).replace(/^(Пом\.|Отсек)\s*/, '') : r.number; }
  function tenant(r) { return tenants[r.id] || null; }
  function name(r) {
    var t = tenant(r);
    if (t && t.name) return t.name;
    return roomTitle(r) + (r.status === 'free' ? ', свободно' : ', арендатор уточняется');
  }
  function catNames(r) {
    var t = tenant(r), ids = t && t.categories ? t.categories : [];
    return ids.map(function (c) { return categories[c] || c; });
  }
  function pageId(r) { return r.floor === '1' ? r.number : r.id; }
  function pageUrl(r, base) { return base + 'magazin/?id=' + encodeURIComponent(pageId(r)); }
  function mapUrl(r, base) { return base + 'karta/?popup=' + encodeURIComponent(r.id); }
  function sortRooms(a, b) {
    if (a.floor !== b.floor) return a.floor === '1' ? -1 : 1;
    if (a.floor === 'p') {
      var na = +String(a.id).replace(/\D/g, ''), nb = +String(b.id).replace(/\D/g, '');
      if (na !== nb) return na - nb;
    }
    return String(a.number).localeCompare(String(b.number), 'ru', { numeric: true });
  }
  function resolveId(raw) {
    if (!raw) return null;
    var s = String(raw).trim().toLowerCase();
    if (byId[s]) return s;
    var cyr = { 'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g' };
    var lat = s.replace(/[абвг]/g, function (c) { return cyr[c]; });
    if (byId['f1-' + lat]) return 'f1-' + lat;
    if (byId['p-' + lat]) return 'p-' + lat;
    for (var i = 0; i < rooms.length; i++) if (String(rooms[i].number).toLowerCase() === s && rooms[i].floor === '1') return rooms[i].id;
    return null;
  }
  function getJSON(u, soft) {
    return fetch(u).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); })
      .catch(function (e) { if (soft) return soft; throw e; });
  }
  function load(base) {
    return Promise.all([
      getJSON(base + 'karta/rooms.json'),
      getJSON(base + 'karta/pavilony.json', { sections: [] }),
      getJSON(base + 'magaziny/arendatory.json', { tenants: {}, categories: [] })
    ]).then(function (d) {
      rooms = d[0].rooms.filter(function (r) { return r.clickable !== false; });
      rooms.forEach(function (r) { byId[r.id] = r; });
      rooms.sort(sortRooms);
      (d[1].sections || []).forEach(function (s) { pavNames[s.id] = s.name; });
      tenants = d[2].tenants || {};
      (d[2].categories || []).forEach(function (c) { if (c && c.id) categories[c.id] = c.name || c.id; });
      return rooms;
    });
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  /* блок с логотипом арендатора или номером помещения вместо логотипа */
  function logoBox(r, cls, base) {
    var box = el('div', cls), t = tenant(r);
    if (t && t.logo) {
      var img = document.createElement('img'); img.src = /^(https?:)?\//.test(t.logo) ? t.logo : base + t.logo;
      img.alt = (t.name || roomTitle(r)) + ' — логотип'; img.loading = 'lazy'; box.appendChild(img);
    } else {
      var n = numLabel(r), sp = el('span', cls + '-num', n);
      if (n.length > 4) sp.classList.add('is-long');
      if (n.length > 10) sp.classList.add('is-xlong');
      box.appendChild(sp);
      box.appendChild(el('small', null, 'логотип'));
    }
    return box;
  }
  return {
    FLOORS: FLOORS, ST: ST, PHONE: PHONE, PHONE_TEL: PHONE_TEL, MAIL: MAIL,
    load: load, rooms: function () { return rooms; }, byId: function (id) { return byId[id]; },
    fmt: fmt, roomTitle: roomTitle, numLabel: numLabel, tenant: tenant, name: name, catNames: catNames,
    pageUrl: pageUrl, mapUrl: mapUrl, resolveId: resolveId, sortRooms: sortRooms, el: el, logoBox: logoBox,
    categories: function () { return categories; }, hasTenants: function () { return Object.keys(tenants).some(function (k) { return tenants[k] && tenants[k].name; }); }
  };
})();
