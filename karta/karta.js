/* Карта ТЦ «Вишневый» — устройство как у образца ТРЦ «Европейский»:
   боковая панель (поиск, фильтр, список), этажи, зум, подсветка выбранного помещения,
   карточка под схемой, ссылка ?popup=<id помещения>. Стиль и данные — наши. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var mapBox = document.querySelector('.kt-map'), vp = $('kt-viewport'), stage = $('kt-stage');
  var FLOORS = { all: { name: 'Весь комплекс', dir: 'Помещения: 1 этаж и павильоны' }, '1': { svg: 'plan-floor-1.svg', name: '1 этаж', dir: 'Помещения 1 этаж' }, p: { svg: 'plan-floor-p.svg', name: 'Павильоны', dir: 'Помещения: павильоны' } };
  var ST = { free: 'Свободно', occupied: 'Занято', unknown: 'Уточняется' };
  var FILTERS = [['free', 'СВ', 'Свободные'], ['occupied', 'ЗН', 'Занятые'], ['unknown', 'УТ', 'Статус уточняется']];
  var PHONE = '8 (4012) 00-00-00';
  var rooms = [], byId = {}, pavNames = {}, svgCache = {};
  var floor = 'all', svgEl = null, W = 1, H = 1, selected = null;
  var v = { s: 1, r: 0, tx: 0, ty: 0 };
  var minS = 0.1, maxS = 8, fitS = 1;
  var query = '', fStatus = '';
  var SAVED_KEY = 'vishnevo-karta-saved-v1';
  var savedIds = [];

  window.KartaAPI = {
    _3d: false,
    ready: false,
    set3d: function (v) { this._3d = !!v; },
    is3d: function () { return this._3d; },
    getFloor: function () { return floor; },
    getSelected: function () { return selected; },
    getById: function (id) { return byId[id]; },
    matches: function (r) { return matches(r); },
    isHighlightActive: function () { return !!(query || fStatus); },
    getSvgText: function (f) { if (f === 'all') return svgCache['__all'] || null; var u = FLOORS[f] && FLOORS[f].svg; return u ? svgCache[u] || null : null; },
    selectShop: null
  };

  function fmt(a) { return String(a).replace('.', ','); }
  function mob() { return window.innerWidth <= 760; }
  function roomTitle(r) {
    if (r.floor === 'p') return pavNames[r.id] || r.label || ('Пом. ' + r.number);
    return 'Помещение ' + r.number;
  }
  /* заглушка вместо арендатора: настоящих данных об арендаторах пока нет */
  function stub(r) {
    return roomTitle(r) + (r.status === 'free' ? ', свободно' : ', арендатор уточняется');
  }
  function listName(r) { return r.tenant ? r.tenant : stub(r); }
  /* подпись в левом списке по статусу, чтобы совпадала с цветом строки */
  function sideName(r) {
    if (r.tenant) return r.tenant;
    var st = r.status === 'free' ? 'свободно' : (r.status === 'occupied' ? 'занято' : 'арендатор уточняется');
    return roomTitle(r) + ', ' + st;
  }

  /* ---------- преобразование вида: экран = t + R(r)·s·мир ---------- */
  function apply() {
    stage.style.transform = 'translate(' + v.tx + 'px,' + v.ty + 'px) rotate(' + v.r + 'deg) scale(' + v.s + ')';
    $('kt-north-arrow').style.transform = 'rotate(' + v.r + 'deg)';
    uprightLabels();
  }
  function rot(x, y, deg) { var a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; }
  function vpRect() { return vp.getBoundingClientRect(); }
  function local(e) { var b = vpRect(); return [e.clientX - b.left, e.clientY - b.top]; }
  function zoomAt(k, px, py) {
    var ns = Math.max(minS, Math.min(maxS, v.s * k)); k = ns / v.s;
    v.tx = px - k * (px - v.tx); v.ty = py - k * (py - v.ty); v.s = ns;
  }
  function rotateAt(d, px, py) {
    var p = rot(v.tx - px, v.ty - py, d); v.tx = px + p[0]; v.ty = py + p[1]; v.r += d;
  }
  function dockCardInsets() {
    var wrap = $('kt-card-wrap');
    if (!mapBox || !mapBox.classList.contains('kt-map--card') || !wrap || wrap.hidden) {
      return { bottom: 0, right: 0 };
    }
    var cr = wrap.getBoundingClientRect(), vr = vpRect();
    var bottom = 0, right = 0;
    if (cr.height > 8 && cr.top < vr.bottom) bottom = Math.max(0, vr.bottom - cr.top + 12);
    if (cr.width > 8 && cr.left < vr.right) right = Math.max(0, vr.right - cr.left + 16);
    return { bottom: bottom, right: right };
  }
  function freeArea() {
    var b = vpRect(), m = mob();
    var left = m ? 12 : (mapBox.classList.contains('side-hidden') ? 20 : 350);
    var top = m ? 12 : 84, right = m ? 64 : 90, bottom = m ? 56 : 60;
    var dock = dockCardInsets();
    if (m) {
      if (dock.bottom) bottom = Math.max(bottom, dock.bottom);
    } else {
      if (dock.right) right = Math.max(right, dock.right);
      if (dock.bottom) bottom = Math.max(bottom, dock.bottom);
    }
    return { x: left, y: top, w: Math.max(80, b.width - left - right), h: Math.max(80, b.height - top - bottom) };
  }
  function defaultRot() { return (mob() && W / H > 1.5) ? 90 : 0; }
  function fit(keepRot, r0) {
    if (!keepRot) v.r = (r0 === undefined ? defaultRot() : r0);
    var a = freeArea();
    var c = Math.abs(Math.cos(v.r * Math.PI / 180)), s = Math.abs(Math.sin(v.r * Math.PI / 180));
    var bw = W * c + H * s, bh = W * s + H * c;
    v.s = Math.min(a.w / bw, a.h / bh);
    fitS = v.s; minS = v.s * 0.6;
    centerOn(W / 2, H / 2, a);
  }
  function centerOn(x, y, a) {
    a = a || freeArea();
    var p = rot(x * v.s, y * v.s, v.r);
    v.tx = a.x + a.w / 2 - p[0]; v.ty = a.y + a.h / 2 - p[1];
  }
  function animate(fn) {
    stage.classList.add('is-anim'); fn(); apply();
    clearTimeout(animate.t); animate.t = setTimeout(function () { stage.classList.remove('is-anim'); }, 380);
  }
  /* подписи всегда читаемы */
  function uprightLabels() {
    if (!svgEl) return;
    var ls = svgEl.querySelectorAll('.lbl');
    for (var i = 0; i < ls.length; i++) {
      var g = ls[i], base = +g.getAttribute('data-base') || 0, a;
      if (!base) a = -v.r;
      else { a = base; var scr = ((a + v.r) % 360 + 540) % 360 - 180; if (scr > 90 || scr <= -90) a += 180; }
      if (g._a !== a) { g._a = a; g.setAttribute('transform', 'rotate(' + a + ' ' + g.getAttribute('data-x') + ' ' + g.getAttribute('data-y') + ')'); }
    }
  }

  /* ---------- жесты ---------- */
  var ptrs = new Map(), gest = null, moved = 0;
  function gestureState() {
    var a = Array.from(ptrs.values());
    if (a.length === 1) return { cx: a[0][0], cy: a[0][1] };
    var dx = a[1][0] - a[0][0], dy = a[1][1] - a[0][1];
    return { cx: (a[0][0] + a[1][0]) / 2, cy: (a[0][1] + a[1][1]) / 2, d: Math.hypot(dx, dy), ang: Math.atan2(dy, dx) * 180 / Math.PI };
  }
  vp.addEventListener('pointerdown', function (e) {
    if (e.target && e.target.closest && e.target.closest('.kt-toolbar')) return;
    if (window.KartaAPI.is3d()) return;
    if (e.button !== undefined && e.button > 0) return;
    vp.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, local(e));
    if (ptrs.size === 1) moved = 0;
    gest = gestureState();
    vp.classList.add('is-drag');
    hideTip();
  });
  vp.addEventListener('pointermove', function (e) {
    if (!ptrs.has(e.pointerId)) {
      if (e.pointerType === 'mouse') showTip(e);
      return;
    }
    ptrs.set(e.pointerId, local(e));
    var g = gestureState();
    if (ptrs.size >= 2 && gest && gest.d) {
      v.tx += g.cx - gest.cx; v.ty += g.cy - gest.cy;
      zoomAt(g.d / gest.d, g.cx, g.cy);
      var da = g.ang - gest.ang; if (da > 180) da -= 360; if (da < -180) da += 360;
      rotateAt(da, g.cx, g.cy);
      moved += 99;
    } else if (gest) {
      var dx = g.cx - gest.cx, dy = g.cy - gest.cy;
      v.tx += dx; v.ty += dy; moved += Math.abs(dx) + Math.abs(dy);
    }
    gest = g; apply();
  });
  function up(e) {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.delete(e.pointerId);
    if (ptrs.size === 0) {
      vp.classList.remove('is-drag');
      if (moved < 6) {
        var el = document.elementFromPoint(e.clientX, e.clientY);
        var shop = el && el.closest ? el.closest('.shop') : null;
        if (shop && byId[shop.getAttribute('data-shop')]) select(shop.getAttribute('data-shop'), { zoom: true, url: true });
        else if (el && el.closest && el.closest('svg') && selected) closeCard({ url: true, zoomOut: true });
      }
      gest = null;
    } else gest = gestureState();
  }
  vp.addEventListener('pointerup', up);
  vp.addEventListener('pointercancel', up);
  vp.addEventListener('pointerleave', hideTip);
  vp.addEventListener('wheel', function (e) {
    if (window.KartaAPI.is3d()) return;
    e.preventDefault();
    var p = local(e); zoomAt(Math.exp(-e.deltaY * 0.0015), p[0], p[1]); apply();
  }, { passive: false });
  vp.addEventListener('keydown', function (e) {
    var b = vpRect(), cx = b.width / 2, cy = b.height / 2, k = { '+': 1.25, '=': 1.25, '-': 0.8 }[e.key];
    if (k) { zoomAt(k, cx, cy); apply(); }
    else if (e.key === 'r' || e.key === 'R') rotate90();
    else if (e.key.indexOf('Arrow') === 0) { var d = 40; v.tx += e.key === 'ArrowLeft' ? d : e.key === 'ArrowRight' ? -d : 0; v.ty += e.key === 'ArrowUp' ? d : e.key === 'ArrowDown' ? -d : 0; apply(); }
    else if (e.key === 'Escape' && selected) closeCard({ url: true, zoomOut: true });
  });
  function vpCenter() { var b = vpRect(); return [b.width / 2, b.height / 2]; }
  $('kt-zoom-in').onclick = function () { var c = vpCenter(); animate(function () { zoomAt(1.4, c[0], c[1]); }); };
  $('kt-zoom-out').onclick = function () { var c = vpCenter(); animate(function () { zoomAt(1 / 1.4, c[0], c[1]); }); };
  function rotate90() { var c = vpCenter(), atFit = v.s <= fitS * 1.05; animate(function () { rotateAt(90, c[0], c[1]); if (atFit) fit(true); }); }
  $('kt-rotate').onclick = rotate90;
  $('kt-north').onclick = function () { stage.classList.remove('is-anim'); var c = vpCenter(); var n = ((v.r % 360) + 360) % 360; if (n > 180) n -= 360; rotateAt(n - v.r, c[0], c[1]); apply(); void stage.offsetWidth; animate(function () { fit(false, 0); }); };
  /* кнопка «По центру»: весь план; если открыта карточка — сначала выбранное помещение, повторно — весь план */
  var centerRoomNext = true;
  function centerPressed() {
    var toRoom = !!selected && centerRoomNext && !!$('shop-' + selected);
    centerRoomNext = !toRoom;
    if (window.KartaAPI.is3d() && window.Karta3D) {
      if (toRoom) window.Karta3D.focusShop(selected); else window.Karta3D.centerAll();
      return;
    }
    if (!svgEl) return;
    if (toRoom) { zoomTo(selected, true); return; }
    animate(function () { fit(true); });
  }
  if ($('kt-center')) $('kt-center').onclick = centerPressed;
  window.addEventListener('resize', function () {
    if (!svgEl) return;
    if (selected) refocusRoomForCard(false);
    else { fit(true); apply(); }
  });

  /* подсказка при наведении */
  var tip = $('kt-tip');
  function showTip(e) {
    var shop = e.target && e.target.closest ? e.target.closest('.shop') : null;
    var r = shop && byId[shop.getAttribute('data-shop')];
    if (!r) { hideTip(); return; }
    var mb = mapBox.getBoundingClientRect();
    tip.textContent = listName(r);
    tip.style.left = (e.clientX - mb.left) + 'px';
    tip.style.top = (e.clientY - mb.top - 14) + 'px';
    tip.hidden = false;
  }
  function hideTip() { tip.hidden = true; }

  /* ---------- этажи ---------- */
  function fetchText(url) {
    return svgCache[url] ? Promise.resolve(svgCache[url]) : fetch(url).then(function (r) { if (!r.ok) throw new Error(url + ' ' + r.status); return r.text(); }).then(function (t) { svgCache[url] = t; return t; });
  }
  /* ---------- общий вид: 1 этаж + павильоны рядом, как на спутнике ----------
     Масштаб: план 1 этажа ~18,7 ед./м, павильоны 10 ед./м (сверено по площадям помещений).
     Взаимное положение и поворот — по ситуационному плану (экспертное заключение, техплан здания, стр. 18)
     и спутнику: длинная ось здания с ЮЗ на СВ, ~20° от севера; павильоны параллельно, к северо-западу,
     через двор; широкий конец (Пом. 1) на севере — приблизительно. */
  var U1 = 18.7, KP = 18.7 / 10, AXIS = 19.9;
  var TH1 = AXIS - 90, THP = AXIS + 90;
  var BC = [(35.1 + 1963.5) / 2, (29.9 + 927.6) / 2];
  var PC = [(30.0 + 1469.2) / 2, (30.0 + 151.3) / 2];
  var PAV_ALONG = -32, PAV_OFF = 61;
  var ALL_VB = [-3850, -2300, 6200, 7000];
  function mtx(th, k, c, d) {
    var t = th * Math.PI / 180, a = Math.cos(t) * k, b = Math.sin(t) * k;
    var e = d[0] - (a * c[0] - b * c[1]), f = d[1] - (b * c[0] + a * c[1]);
    return { a: a, b: b, c: -b, d: a, e: e, f: f, th: th, k: k };
  }
  function pavCenterWorld() {
    var t = AXIS * Math.PI / 180, ne = [Math.sin(t), -Math.cos(t)], nw = [-Math.cos(t), -Math.sin(t)];
    return [(PAV_ALONG * ne[0] + PAV_OFF * nw[0]) * U1, (PAV_ALONG * ne[1] + PAV_OFF * nw[1]) * U1];
  }
  function tp(m, x, y) { return [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]; }
  function flatGroup(svgText, m, cls) {
    var doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
    var svg = doc.documentElement;
    svg.querySelectorAll('polygon[points]').forEach(function (el) {
      var n = el.getAttribute('points').trim().split(/[\s,]+/).map(Number), out = [];
      for (var i = 0; i + 1 < n.length; i += 2) { var q = tp(m, n[i], n[i + 1]); out.push(q[0].toFixed(1) + ',' + q[1].toFixed(1)); }
      el.setAttribute('points', out.join(' '));
    });
    svg.querySelectorAll('.lbl').forEach(function (g) {
      var x = +g.getAttribute('data-x'), y = +g.getAttribute('data-y'), q = tp(m, x, y);
      var dx = q[0] - x, dy = q[1] - y;
      g.setAttribute('data-x', q[0].toFixed(1)); g.setAttribute('data-y', q[1].toFixed(1));
      var base = +g.getAttribute('data-base') || 0;
      g.setAttribute('data-base', (base - m.th).toFixed(2));
      g.querySelectorAll('text').forEach(function (t) {
        t.setAttribute('x', (+t.getAttribute('x') + dx).toFixed(1));
        t.setAttribute('y', (+t.getAttribute('y') + dy).toFixed(1));
        if (m.k !== 1 && t.style.fontSize) t.style.fontSize = (parseFloat(t.style.fontSize) * m.k).toFixed(1) + 'px';
      });
    });
    return '<g class="' + cls + '">' + svg.innerHTML + '</g>';
  }
  function buildAll() {
    if (svgCache['__all']) return Promise.resolve(svgCache['__all']);
    return Promise.all([fetchText('plan-floor-1.svg'), fetchText('plan-floor-p.svg'), fetchText('genplan-inner.svg').catch(function () { return ''; })]).then(function (t) {
      var m1 = mtx(TH1, 1, BC, [0, 0]);
      var mp = mtx(THP, KP, PC, pavCenterWorld());
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + ALL_VB.join(' ') + '" width="' + ALL_VB[2] + '" height="' + ALL_VB[3] + '" id="plan-all" role="img" aria-label="Весь комплекс: 1 этаж и павильоны">' +
        '<g id="genplan" pointer-events="none">' + t[2] + '</g>' +
        flatGroup(t[0], m1, 'fl-1') + flatGroup(t[1], mp, 'fl-p') + '</svg>';
    }).then(function (t) { svgCache['__all'] = t; return t;
    });
  }
  function setFloorUrl(f) {
    if (!window.history || !history.replaceState) return;
    var u = new URL(location.href);
    if (f === 'all') u.searchParams.delete('floor'); else u.searchParams.set('floor', f);
    history.replaceState(history.state, '', u.pathname + u.search + u.hash);
  }
  function loadFloor(f) {
    floor = f;
    document.querySelectorAll('.kt-floor').forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-floor') === f)); });
    var p = f === 'all' ? buildAll() : fetchText(FLOORS[f].svg);
    return p.then(function (t) {
      stage.innerHTML = t;
      svgEl = stage.querySelector('svg');
      var vb = svgEl.viewBox.baseVal; W = vb.width; H = vb.height;
      if (selected) {
        var el = $('shop-' + selected);
        if (el) el.classList.add('is-selected');
        if (window.KartaAPI.is3d() && window.Karta3D) window.Karta3D.setSelectedVisual(selected, false);
      }
      if (window.KartaAPI.is3d() && window.Karta3D) window.Karta3D.rebuildFromSvg(t, f);
      fit(false); apply();
      renderList(); renderDir(); applyHighlight();
    });
  }
  document.querySelectorAll('.kt-floor').forEach(function (b) {
    b.onclick = function () {
      var f = b.getAttribute('data-floor');
      if (f !== floor) { if (selected) closeCard({ url: true }); loadFloor(f).then(function () { setFloorUrl(f); }); } else if (selected) { closeCard({ url: true }); animate(function () { fit(true); }); }
    };
  });

  /* ---------- приблизить выбранное помещение ---------- */
  function zoomTo(id, anim) {
    var el = $('shop-' + id); if (!el) return;
    var bb = el.getBBox();
    var fn = function () {
      var fa = freeArea(), want = Math.min(fa.w, fa.h) / Math.max(bb.width, bb.height, 1) / 1.7;
      v.s = Math.max(fitS * 1.6, Math.min(want, fitS * 3.4, maxS));
      centerOn(bb.x + bb.width / 2, bb.y + bb.height / 2);
    };
    if (anim) animate(fn); else { fn(); apply(); }
  }

  /* ---------- адрес страницы: ?popup=<id> ---------- */
  function setUrl(id, push) {
    if (!window.history || !history.replaceState) return;
    var u = new URL(location.href);
    if (id) u.searchParams.set('popup', id); else u.searchParams.delete('popup');
    u.searchParams.delete('room');
    if (push) history.pushState({ popup: id || null }, '', u.pathname + u.search + u.hash);
    else history.replaceState({ popup: id || null }, '', u.pathname + u.search + u.hash);
  }
  function resolveId(raw) {
    if (!raw) return null;
    var s = String(raw).trim().toLowerCase();
    if (byId[s]) return s;
    var cyr = { 'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g' };
    var lat = s.replace(/[абвг]/g, function (c) { return cyr[c]; });
    if (byId['f1-' + lat]) return 'f1-' + lat;
    if (byId['p-' + lat]) return 'p-' + lat;
    for (var i = 0; i < rooms.length; i++) if (rooms[i].number.toLowerCase() === s && rooms[i].floor === '1') return rooms[i].id;
    return null;
  }

  /* ---------- выбор помещения и карточка ---------- */
  var cardWrap = $('kt-card-wrap');
  var cardEl = $('kt-card');
  function refocusRoomForCard(anim) {
    if (!selected || window.KartaAPI.is3d()) return;
    if (anim) zoomTo(selected, true);
    else zoomTo(selected, false);
  }
  function scrollListToId(id) {
    if (!list || !id) return;
    var btn = list.querySelector('.kt-list__item button[data-id="' + id + '"]');
    if (!btn) return;
    btn.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    list.querySelectorAll('button.is-list-pulse').forEach(function (n) { n.classList.remove('is-list-pulse'); });
    btn.classList.add('is-list-pulse');
    clearTimeout(scrollListToId.t);
    scrollListToId.t = setTimeout(function () { btn.classList.remove('is-list-pulse'); }, 1400);
  }
  function scrollMapIntoView() {
    if (mob() && vp) vp.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function roomSlug(r) {
    return r.floor === 'p' ? r.id : r.number;
  }
  function ensureMapVisibleForCard(fromPopup) {
    if (!cardWrap || cardWrap.hidden || !mapBox) return;
    requestAnimationFrame(function () {
      if (fromPopup) window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      if (mob() || fromPopup) {
        var m = mapBox.getBoundingClientRect();
        if (m.top < 8 || m.bottom < window.innerHeight * 0.4) {
          mapBox.scrollIntoView({ behavior: fromPopup ? 'auto' : 'smooth', block: 'start' });
        }
      }
    });
  }

  function select(id, opt) {
    opt = opt || {};
    var r = byId[id]; if (!r) return Promise.resolve();
    centerRoomNext = true;
    var needFloor = opt.forceFloor || (opt.fromPopup && r.floor !== floor);
    var go = (r.floor !== floor && (floor !== 'all' || needFloor)) ? loadFloor(r.floor) : Promise.resolve();
    return go.then(function () {
      if (window.KartaAPI.is3d() && window.Karta3D) {
        selected = id;
        window.Karta3D.setSelectedVisual(id, true);
        if (opt.zoom !== false) window.Karta3D.focusShop(id);
      } else {
        if (svgEl) svgEl.querySelectorAll('.shop.is-selected').forEach(function (n) { n.classList.remove('is-selected'); });
        selected = id;
        var el = $('shop-' + id); if (el) el.classList.add('is-selected');
        if (opt.zoom !== false) zoomTo(id, opt.anim !== false);
      }
      openCard(r, opt);
      if (opt.url) setUrl(id, true);
      renderList(); renderDir();
      scrollListToId(id);
      $('kt-live').textContent = listName(r) + ', ' + ST[r.status];
    });
  }
  function openCard(r, opt) {
    opt = opt || {};
    $('kt-c-logo-num').textContent = r.floor === 'p' ? roomTitle(r).replace(/^(Пом\.|Отсек)\s*/, '') : r.number;
    $('kt-c-title').textContent = r.tenant ? r.tenant : stub(r);
    $('kt-c-floor').textContent = FLOORS[r.floor].name;
    $('kt-c-num').textContent = r.floor === 'p' ? roomTitle(r) : '№ ' + r.number;
    $('kt-c-info').textContent = r.category ? r.category : (r.status === 'free' ? 'Помещение свободно, сдаётся в аренду' : 'Категория и описание появятся, когда будет готов список арендаторов');
    var areaTxt = r.area_m2 != null ? fmt(r.area_m2) + ' м²' : '—';
    $('kt-c-area').textContent = areaTxt;
    var areaMini = $('kt-c-area-mini'); if (areaMini) areaMini.textContent = areaTxt;
    var st = $('kt-c-status'); st.textContent = ST[r.status]; st.className = 'kt-status st-' + r.status;
    var stMini = $('kt-c-status-mini');
    if (stMini) { stMini.textContent = ST[r.status]; stMini.className = 'kt-status st-' + r.status; }
    $('kt-c-rent').hidden = r.status !== 'free';
    $('kt-c-rent').href = '../arenda/zayavka/?tip=pomeshcheniya';
    /* жёлтая стрелка ведёт на страницу помещения (как в образце) */
    $('kt-c-go').href = '../magazin/?id=' + encodeURIComponent(r.floor === '1' ? r.number : r.id);
    $('kt-c-go').setAttribute('aria-label', 'Страница: ' + listName(r));
    var pom = $('kt-c-pom');
    if (pom) {
      pom.href = '../pomeshchenie/' + encodeURIComponent(roomSlug(r)) + '/';
      pom.setAttribute('aria-label', 'Данные по помещению ' + roomTitle(r));
    }
    $('kt-c-copied').hidden = true;
    var hk = $('kt-hk');
    if (hk && window.HK) {
      window.HK.render(hk, r, { base: '../', compact: true, roomLabel: roomTitle(r) + (r.floor === 'p' ? ' (павильоны)' : ', 1 этаж'), rulesHref: '../pravila/' });
    }
    cardWrap.hidden = false;
    if (mapBox) mapBox.classList.add('kt-map--card');
    if (cardEl) cardEl.classList.remove('kt-card--expanded');
    var moreBtn = $('kt-c-more');
    if (moreBtn) moreBtn.setAttribute('aria-expanded', 'false');
    updateCardStar(r.id);
    ensureMapVisibleForCard(!!opt.fromPopup);
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { refocusRoomForCard(!!opt.anim); });
    });
  }
  function closeCard(opt) {
    opt = opt || {};
    cardWrap.hidden = true;
    if (mapBox) mapBox.classList.remove('kt-map--card');
    if (cardEl) cardEl.classList.remove('kt-card--expanded');
    if (window.KartaAPI.is3d() && window.Karta3D) window.Karta3D.setSelectedVisual(null, false);
    else if (svgEl) svgEl.querySelectorAll('.shop.is-selected').forEach(function (n) { n.classList.remove('is-selected'); });
    selected = null; centerRoomNext = true;
    if (opt.zoomOut && !window.KartaAPI.is3d()) animate(function () { fit(true); });
    if (opt.url) setUrl(null, true);
    renderList(); renderDir();
  }
  $('kt-card-close').onclick = function () { closeCard({ url: true, zoomOut: true }); };
  var moreToggle = $('kt-c-more');
  if (moreToggle && cardEl) {
    moreToggle.onclick = function () {
      var exp = cardEl.classList.toggle('kt-card--expanded');
      moreToggle.setAttribute('aria-expanded', String(exp));
      moreToggle.textContent = exp ? 'Свернуть' : 'Подробнее';
      requestAnimationFrame(function () { refocusRoomForCard(false); });
    };
  }
  var cardStar = $('kt-c-star');
  if (cardStar) cardStar.onclick = function () { if (selected) toggleSaved(selected); };
  var savedToggle = $('kt-saved-toggle');
  var savedWrap = $('kt-saved-wrap');
  if (savedToggle && savedWrap) {
    savedToggle.onclick = function () {
      var open = savedWrap.hidden;
      savedWrap.hidden = !open;
      savedToggle.setAttribute('aria-expanded', String(open));
      if (open) { renderSavedTable(); savedWrap.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    };
  }
  if ($('kt-saved-print')) $('kt-saved-print').onclick = function () { window.print(); };
  if ($('kt-saved-clear')) $('kt-saved-clear').onclick = function () {
    if (!savedIds.length) return;
    if (!window.confirm('Удалить все сохранённые помещения?')) return;
    savedIds = []; persistSaved(); renderList(); if (selected) updateCardStar(selected);
  };
  $('kt-c-link').onclick = function () {
    if (!selected) return;
    var u = new URL(location.href); u.searchParams.set('popup', selected); u.searchParams.delete('room');
    var done = function () { $('kt-c-copied').hidden = false; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u.href).then(done, done); else done();
  };
  window.addEventListener('popstate', function () {
    var qs = new URLSearchParams(location.search);
    var id = resolveId(qs.get('popup') || qs.get('room'));
    if (id) select(id, { zoom: true, fromPopup: true }); else if (selected) closeCard({ zoomOut: true });
  });

  /* ---------- боковая панель: поиск, фильтр, список ---------- */
  var q = $('kt-q'), list = $('kt-list'), filterBox = $('kt-filter'), filterList = $('kt-filter-list'), tags = $('kt-tags');
  function matches(r) {
    if (fStatus && r.status !== fStatus) return false;
    if (!query) return true;
    var s = query.toLowerCase().replace(/^(пом(ещение)?\.?|№)\s*/, '');
    if (!s) return true;
    var hay = (r.number + ' ' + roomTitle(r) + ' ' + (r.tenant || '') + ' ' + stub(r) + ' ' + fmt(r.area_m2)).toLowerCase();
    return hay.indexOf(s) >= 0;
  }
  function sortRooms(a, b) {
    return a.floor === b.floor ? String(a.number).localeCompare(String(b.number), 'ru', { numeric: true }) : (a.floor === '1' ? -1 : 1);
  }
  function renderFilters() {
    filterList.innerHTML = '';
    FILTERS.forEach(function (f) {
      var n = rooms.filter(function (r) { return r.status === f[0]; }).length;
      var b = document.createElement('button'); b.type = 'button';
      b.className = 'kt-fitem' + (fStatus === f[0] ? ' is-on' : '');
      b.innerHTML = '<i></i><span></span><small></small>';
      b.children[0].textContent = f[1]; b.children[1].textContent = f[2]; b.children[2].textContent = '(' + n + ')';
      b.onclick = function () { fStatus = fStatus === f[0] ? '' : f[0]; renderFilters(); renderTags(); renderList(); applyHighlight(); };
      filterList.appendChild(b);
    });
  }
  function renderTags() {
    tags.innerHTML = '';
    if (!fStatus) { tags.hidden = true; return; }
    var f = FILTERS.filter(function (x) { return x[0] === fStatus; })[0];
    var b = document.createElement('button'); b.type = 'button'; b.className = 'kt-tag';
    b.textContent = f[2] + ' ×'; b.setAttribute('aria-label', 'Снять фильтр: ' + f[2]);
    b.onclick = function () { fStatus = ''; renderFilters(); renderTags(); renderList(); applyHighlight(); };
    tags.appendChild(b); tags.hidden = false;
  }
  function isSaved(id) { return savedIds.indexOf(id) >= 0; }
  function persistSaved() { try { localStorage.setItem(SAVED_KEY, JSON.stringify(savedIds)); } catch (e) { /* квота */ } updateSavedUI(); }
  function toggleSaved(id) {
    if (!byId[id]) return;
    var i = savedIds.indexOf(id);
    if (i >= 0) savedIds.splice(i, 1); else savedIds.push(id);
    persistSaved();
    renderList();
    if (selected === id) updateCardStar(id);
  }
  function updateCardStar(id) {
    var star = $('kt-c-star');
    if (!star) return;
    var on = isSaved(id);
    star.classList.toggle('is-on', on);
    star.setAttribute('aria-pressed', String(on));
    star.textContent = on ? '★' : '☆';
    star.setAttribute('aria-label', on ? 'Убрать из сохранённых' : 'Сохранить помещение');
  }
  function roomNumLabel(r) {
    return r.floor === 'p' ? roomTitle(r).replace(/^(Пом\.|Отсек)\s*/, '') : String(r.number);
  }
  function updateSavedUI() {
    var cnt = $('kt-saved-count');
    if (cnt) cnt.textContent = String(savedIds.length);
    var toggle = $('kt-saved-toggle');
    if (toggle) toggle.setAttribute('aria-expanded', String($('kt-saved-wrap') && !$('kt-saved-wrap').hidden));
    var tbody = $('kt-saved-tbody');
    var empty = $('kt-saved-empty');
    var table = $('kt-saved-table');
    if (!tbody) return;
    tbody.innerHTML = '';
    savedIds.forEach(function (id) {
      var r = byId[id]; if (!r) return;
      var tr = document.createElement('tr');
      var rm = document.createElement('button');
      rm.type = 'button'; rm.className = 'kt-saved-rm kt-saved-no-print'; rm.textContent = '×';
      rm.setAttribute('aria-label', 'Удалить из сохранённых');
      rm.onclick = function () { toggleSaved(id); renderSavedTable(); };
      tr.innerHTML = '<td></td><td></td><td></td><td>[уточняется]</td><td>[уточняется]</td><td class="kt-saved-no-print"></td>';
      tr.children[0].textContent = roomNumLabel(r);
      tr.children[1].textContent = r.area_m2 != null ? fmt(r.area_m2) + ' м²' : '—';
      tr.children[2].textContent = ST[r.status];
      tr.children[5].appendChild(rm);
      tbody.appendChild(tr);
    });
    var has = savedIds.length > 0;
    if (empty) empty.hidden = has;
    if (table) table.hidden = !has;
  }
  function renderSavedTable() { updateSavedUI(); }
  function loadSavedFromStorage() {
    try {
      var raw = localStorage.getItem(SAVED_KEY);
      savedIds = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(savedIds)) savedIds = [];
      savedIds = savedIds.filter(function (id) { return !!byId[id]; });
    } catch (e) { savedIds = []; }
    updateSavedUI();
  }

  function renderList() {
    list.innerHTML = '';
    var items = rooms.filter(function (r) { return (floor === 'all' || r.floor === floor) && matches(r); }).sort(sortRooms);
    items.forEach(function (r) {
      var li = document.createElement('li');
      li.className = 'kt-list__item';
      var star = document.createElement('button');
      star.type = 'button';
      star.className = 'kt-star' + (isSaved(r.id) ? ' is-on' : '');
      star.textContent = isSaved(r.id) ? '★' : '☆';
      star.setAttribute('aria-label', isSaved(r.id) ? 'Убрать из сохранённых' : 'Сохранить');
      star.onclick = function () { toggleSaved(r.id); };
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('data-id', r.id);
      b.innerHTML = '<span></span><small></small>';
      b.firstChild.textContent = sideName(r);
      b.lastChild.textContent = fmt(r.area_m2) + ' м²';
      b.className = 'lst-' + r.status + (r.id === selected ? ' is-active' : '');
      b.onclick = function () { select(r.id, { zoom: true, url: true }); scrollMapIntoView(); };
      li.appendChild(star); li.appendChild(b); list.appendChild(li);
    });
    $('kt-list-empty').hidden = items.length !== 0;
    $('kt-q-clear').hidden = !query;
  }
  function applyHighlight() {
    if (window.KartaAPI.is3d() && window.Karta3D) window.Karta3D.applyHighlightState();
    if (!svgEl) return;
    var active = !!(query || fStatus);
    svgEl.querySelectorAll('.shop').forEach(function (el) {
      var r = byId[el.getAttribute('data-shop')];
      var ok = r && matches(r);
      el.classList.toggle('is-dim', active && !ok);
      el.classList.toggle('is-match', active && !!ok);
    });
  }
  q.addEventListener('input', function () { query = q.value.trim(); renderList(); applyHighlight(); });
  q.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { var b = list.querySelector('button'); if (b) b.click(); }
    if (e.key === 'Escape') { q.value = ''; query = ''; renderList(); applyHighlight(); }
  });
  $('kt-q-clear').onclick = function () { q.value = ''; query = ''; renderList(); applyHighlight(); q.focus(); };
  $('kt-filter-btn').onclick = function () {
    var open = filterBox.hidden; filterBox.hidden = !open;
    this.setAttribute('aria-expanded', String(open));
  };
  $('kt-side-toggle').onclick = function () {
    var hidden = mapBox.classList.toggle('side-hidden');
    this.textContent = hidden ? '›' : '‹';
    this.setAttribute('aria-expanded', String(!hidden));
    if (window.KartaAPI.is3d()) return;
    if (selected) zoomTo(selected, true); else { fit(true); apply(); }
  };

  /* ---------- список помещений этажа под схемой ---------- */
  function renderDir() {
    $('kt-dir-title').textContent = FLOORS[floor].dir;
    var ul = $('kt-dir-list'); ul.innerHTML = '';
    rooms.filter(function (r) { return floor === 'all' || r.floor === floor; }).sort(sortRooms).forEach(function (r) {
      var li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.innerHTML = '<b></b><small></small>';
      b.firstChild.textContent = listName(r);
      b.lastChild.textContent = ST[r.status] + ' · ' + fmt(r.area_m2) + ' м² · ' + FLOORS[r.floor].name;
      if (r.id === selected) b.className = 'is-active';
      b.onclick = function () {
        select(r.id, { zoom: true, url: true });
        mapBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
      li.appendChild(b); ul.appendChild(li);
    });
  }

  /* ---------- старт ---------- */
  Promise.all([
    fetch('rooms.json').then(function (r) { return r.json(); }),
    fetch('pavilony.json').then(function (r) { return r.json(); }).catch(function () { return { sections: [] }; })
  ]).then(function (d) {
    rooms = d[0].rooms.filter(function (r) { return r.clickable !== false; });
    rooms.forEach(function (r) { byId[r.id] = r; });
    (d[1].sections || []).forEach(function (s) { pavNames[s.id] = s.name; });
    renderFilters(); renderTags();
    var qs = new URLSearchParams(location.search);
    var f = qs.get('floor') === 'p' ? 'p' : (qs.get('floor') === '1' ? '1' : 'all');
    var id = resolveId(qs.get('popup') || qs.get('room'));
    if (id && byId[id] && !qs.has('floor')) f = byId[id].floor;
    loadSavedFromStorage();
    window.KartaAPI.selectShop = function (rid, o) { return select(rid, o); };
    return loadFloor(f).then(function () {
      var rr = parseFloat(qs.get('rotate') || '0');
      if (qs.has('rotate')) { fit(false, rr); apply(); }
      window.KartaAPI.ready = true;
      window.dispatchEvent(new CustomEvent('karta:ready'));
      if (id) return select(id, { zoom: true, anim: false, fromPopup: true, forceFloor: true });
    });
  }).catch(function (e) { console.error('Карта: не загрузились данные', e); });
})();
