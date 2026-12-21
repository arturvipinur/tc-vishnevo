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
  var fuseIndex = null;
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
    getVisibleMapRect: function () { return visibleMapRect(); },
    getShopScreenPoint: function (id) {
      var el = $('shop-' + id);
      if (!el || !svgEl || window.KartaAPI.is3d()) return null;
      var wm = shopWorldMetrics(el);
      return worldToScreen(wm.cx, wm.cy);
    },
    measureRoomCenter2d: function (id) {
      var sc = window.KartaAPI.getShopScreenPoint(id);
      if (!sc) return null;
      var fa = freeArea();
      var vc = [fa.x + fa.w / 2, fa.y + fa.h / 2];
      return { roomX: sc[0], roomY: sc[1], visX: vc[0], visY: vc[1], dx: sc[0] - vc[0], dy: sc[1] - vc[1] };
    },
    /** Центр помещения в координатах SVG (как shopWorldMetrics), для 3D на этажах 1 и П. */
    getShopWorldCenter: function (id) {
      var el = $('shop-' + id);
      if (!el || !svgEl) return null;
      return shopWorldMetrics(el);
    },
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
  function worldToScreen(wx, wy) {
    var p = rot(wx * v.s, wy * v.s, v.r);
    return [v.tx + p[0], v.ty + p[1]];
  }
  function clampPan() {
    if (!svgEl || window.KartaAPI.is3d()) return;
    var a = freeArea(), pad = 32;
    var pts = [[0, 0], [W, 0], [W, H], [0, H]].map(function (q) { return worldToScreen(q[0], q[1]); });
    var minX = Math.min(pts[0][0], pts[1][0], pts[2][0], pts[3][0]);
    var maxX = Math.max(pts[0][0], pts[1][0], pts[2][0], pts[3][0]);
    var minY = Math.min(pts[0][1], pts[1][1], pts[2][1], pts[3][1]);
    var maxY = Math.max(pts[0][1], pts[1][1], pts[2][1], pts[3][1]);
    var dx = 0, dy = 0, mapW = maxX - minX, mapH = maxY - minY;
    if (mapW <= a.w) {
      var minXOk = a.x + pad, maxXOk = a.x + a.w - pad - mapW;
      if (maxXOk < minXOk) dx = minXOk + (maxXOk - minXOk) / 2 - minX;
      else if (minX < minXOk) dx = minXOk - minX;
      else if (minX > maxXOk) dx = maxXOk - minX;
    } else {
      if (minX > a.x + pad) dx = a.x + pad - minX;
      else if (maxX < a.x + a.w - pad) dx = a.x + a.w - pad - maxX;
    }
    if (mapH <= a.h) {
      var minYOk = a.y + pad, maxYOk = a.y + a.h - pad - mapH;
      if (maxYOk < minYOk) dy = minYOk + (maxYOk - minYOk) / 2 - minY;
      else if (minY < minYOk) dy = minYOk - minY;
      else if (minY > maxYOk) dy = maxYOk - minY;
    } else {
      if (minY > a.y + pad) dy = a.y + pad - minY;
      else if (maxY < a.y + a.h - pad) dy = a.y + a.h - pad - maxY;
    }
    v.tx += dx; v.ty += dy;
  }
  function apply() {
    clampPan();
    stage.style.transform = 'translate(' + v.tx + 'px,' + v.ty + 'px) rotate(' + v.r + 'deg) scale(' + v.s + ')';
    $('kt-north-arrow').style.transform = 'rotate(' + v.r + 'deg)';
    uprightLabels();
  updateMapRoomBtn();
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
  function rectsOverlap(a, b) {
    return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  }
  /** Видимая область схемы в координатах #kt-viewport (список слева, карточка справа/снизу). */
  function freeArea() {
    var b = vpRect();
    var pad = 10;
    var left = pad, top = pad, right = pad, bottom = pad;
    var wrap = $('kt-card-wrap');
    var cardMax = wrap && !wrap.hidden && wrap.classList.contains('kt-card-wrap--max');
    if (cardMax || !mapBox || !mapBox.classList.contains('kt-map--card') || !wrap || wrap.hidden) {
      if (!cardMax && (!wrap || wrap.hidden)) {
        /* карточка закрыта — вся схема в viewport, кроме перекрытий */
      } else if (cardMax) {
        return { x: pad, y: pad, w: Math.max(80, b.width - pad * 2), h: Math.max(80, b.height - pad * 2) };
      }
    }
    if (!mob() && mapBox && !mapBox.classList.contains('side-hidden')) {
      var side = $('kt-side');
      if (side) {
        var sr = side.getBoundingClientRect();
        if (sr.width > 4 && sr.height > 4 && rectsOverlap(sr, b)) {
          left = Math.max(left, sr.right - b.left + pad);
        }
      }
    }
    var tb = document.querySelector('.kt-toolbar');
    if (tb) {
      var tr = tb.getBoundingClientRect();
      if (rectsOverlap(tr, b)) top = Math.max(top, tr.bottom - b.top + pad);
    }
    if (mob()) {
      right = Math.max(right, 78);
      bottom = Math.max(bottom, 56);
    }
    if (mapBox && mapBox.classList.contains('kt-map--card') && wrap && !wrap.hidden && !cardMax) {
      var cr = wrap.getBoundingClientRect();
      if (cr.width > 8 && cr.height > 8 && rectsOverlap(cr, b)) {
        if (mob()) {
          bottom = Math.max(bottom, b.bottom - cr.top + pad);
        } else {
          if (cr.left < b.right - 48) right = Math.max(right, b.right - cr.left + pad);
          var midX = cr.left + cr.width / 2;
          if (midX < b.left + b.width * 0.45) {
            left = Math.max(left, cr.right - b.left + pad);
          }
        }
      }
    }
    return { x: left, y: top, w: Math.max(80, b.width - left - right), h: Math.max(80, b.height - top - bottom) };
  }
  function visibleMapRect() {
    var fa = freeArea();
    var b = vpRect();
    return {
      left: fa.x, top: fa.y, width: fa.w, height: fa.h,
      centerX: fa.x + fa.w / 2, centerY: fa.y + fa.h / 2,
      vpW: b.width, vpH: b.height
    };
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
    clearTimeout(animate.t); animate.t = setTimeout(function () { stage.classList.remove('is-anim'); }, 520);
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
  var ptrs = new Map(), gest = null, moved = 0, panBtn = 0, tapSelect = false;
  var PAN_TAP = 6;
  function gestureState() {
    var a = Array.from(ptrs.values());
    if (a.length === 1) return { cx: a[0][0], cy: a[0][1] };
    var dx = a[1][0] - a[0][0], dy = a[1][1] - a[0][1];
    return { cx: (a[0][0] + a[1][0]) / 2, cy: (a[0][1] + a[1][1]) / 2, d: Math.hypot(dx, dy), ang: Math.atan2(dy, dx) * 180 / Math.PI };
  }
  function mapPointerStartsPan(e) {
    if (e.pointerType === 'touch') return true;
    if (e.button === 1 || e.button === 2) return true;
    if (e.button === 0 && (e.shiftKey || e.ctrlKey || e.metaKey || e.altKey)) return true;
    if (e.button === 0) return true;
    return false;
  }
  vp.addEventListener('contextmenu', function (e) {
    if (window.KartaAPI.is3d()) return;
    e.preventDefault();
  });
  vp.addEventListener('pointerdown', function (e) {
    if (e.target && e.target.closest && (e.target.closest('.kt-toolbar') || e.target.closest('.kt-legend') || e.target.closest('#kt-card-wrap'))) return;
    if (window.KartaAPI.is3d()) return;
    if (!mapPointerStartsPan(e)) return;
    if (e.button === 1 || e.button === 2) e.preventDefault();
    vp.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, local(e));
    if (ptrs.size === 1) {
      moved = 0;
      panBtn = e.button;
      tapSelect = e.pointerType === 'mouse' && e.button === 0 && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey;
    }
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
      if (tapSelect && panBtn === 0 && moved < PAN_TAP) {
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
    cardWin.onResize();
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

  /* ---------- кнопка на схеме: «Информация по помещению» ---------- */
  var mapRoomUi = $('kt-map-room-ui');
  var mapRoomBtn = $('kt-map-room-btn');
  var mapRoomLead = mapRoomUi ? mapRoomUi.querySelector('.kt-map-room-lead') : null;
  var mapRoomLeadLine = mapRoomLead ? mapRoomLead.querySelector('polyline') : null;
  function leadIsHidden() {
    return !mapRoomLead || mapRoomLead.hasAttribute('hidden');
  }
  function setLeadHidden(hide) {
    if (!mapRoomLead) return;
    if (hide) mapRoomLead.setAttribute('hidden', '');
    else mapRoomLead.removeAttribute('hidden');
  }
  var mapBtnDrag = null;
  var mapBtnSuppressClick = false;
  function pomHref(r) {
    return '../pomeshchenie/' + encodeURIComponent(roomSlug(r)) + '/';
  }
  function findLabelGroup(r) {
    if (!svgEl || !r) return null;
    var want = String(r.number || '').trim();
    var groups = svgEl.querySelectorAll('.lbl');
    for (var i = 0; i < groups.length; i++) {
      var rn = groups[i].querySelector('.rn');
      if (rn && String(rn.textContent).trim() === want) return groups[i];
    }
    return null;
  }
  function shopScreenBox(id) {
    var el = $('shop-' + id);
    if (!el || !svgEl || window.KartaAPI.is3d()) return null;
    var bb = el.getBBox();
    var pts = [[bb.x, bb.y], [bb.x + bb.width, bb.y], [bb.x + bb.width, bb.y + bb.height], [bb.x, bb.y + bb.height]];
    var ctm = el.getCTM();
    var pt = svgEl.createSVGPoint ? svgEl.createSVGPoint() : null;
    function tr(x, y) {
      if (!pt) return worldToScreen(x, y);
      pt.x = x; pt.y = y;
      var p = ctm ? pt.matrixTransform(ctm) : pt;
      return worldToScreen(p.x, p.y);
    }
    var scr = pts.map(function (q) { return tr(q[0], q[1]); });
    var minX = Math.min(scr[0][0], scr[1][0], scr[2][0], scr[3][0]);
    var maxX = Math.max(scr[0][0], scr[1][0], scr[2][0], scr[3][0]);
    var minY = Math.min(scr[0][1], scr[1][1], scr[2][1], scr[3][1]);
    var maxY = Math.max(scr[0][1], scr[1][1], scr[2][1], scr[3][1]);
    return { minX: minX, minY: minY, maxX: maxX, maxY: maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, w: maxX - minX, h: maxY - minY };
  }
  function clampBtnRect(cx, cy, bw, bh) {
    var fa = freeArea();
    var x = cx - bw / 2, y = cy - bh / 2;
    x = Math.max(fa.x + 4, Math.min(x, fa.x + fa.w - bw - 4));
    y = Math.max(fa.y + 4, Math.min(y, fa.y + fa.h - bh - 4));
    return { x: x, y: y, w: bw, h: bh, cx: x + bw / 2, cy: y + bh / 2 };
  }
  function aabbRayExtent(halfW, halfH, dx, dy) {
    var ax = Math.abs(dx), ay = Math.abs(dy);
    if (ax < 1e-6 && ay < 1e-6) return Math.min(halfW, halfH);
    if (ax < 1e-6) return halfH;
    if (ay < 1e-6) return halfW;
    return Math.min(halfW / ax, halfH / ay);
  }
  function rectInsideScreenBox(rect, box, pad) {
    pad = pad == null ? 2 : pad;
    return rect.x >= box.minX + pad && rect.y >= box.minY + pad &&
      rect.x + rect.w <= box.maxX - pad && rect.y + rect.h <= box.maxY - pad;
  }
  function placeCalloutNear(rcx, rcy, rhw, rhh, btnW, btnH) {
    var gap = mob() ? 7 : 9;
    var cardDirs = [[0, -1], [0, 1], [1, 0], [-1, 0], [0.75, -0.75], [-0.75, -0.75], [0.75, 0.75], [-0.75, 0.75]];
    var best = null, bestScore = Infinity, bestMeta = null;
    for (var i = 0; i < cardDirs.length; i++) {
      var dx = cardDirs[i][0], dy = cardDirs[i][1];
      var dl = Math.hypot(dx, dy) || 1;
      dx /= dl; dy /= dl;
      var edgeDist = aabbRayExtent(rhw, rhh, dx, dy);
      var idealNear = edgeDist + gap + btnH / 2;
      var idealCx = rcx + dx * idealNear, idealCy = rcy + dy * idealNear;
      var rect = clampBtnRect(idealCx, idealCy, btnW, btnH);
      var drift = Math.hypot(rect.cx - idealCx, rect.cy - idealCy);
      var nearRoom = Math.hypot(rect.cx - rcx, rect.cy - rcy);
      var overlapRoom = !(rect.x + rect.w < rcx - rhw || rect.x > rcx + rhw ||
        rect.y + rect.h < rcy - rhh || rect.y > rcy + rhh);
      var gapSlack = Math.max(0, nearRoom - idealNear - 6);
      var score = drift + i * 0.5 + (overlapRoom ? 24 : 0) + gapSlack * 4;
      if (score < bestScore) {
        bestScore = score;
        best = rect;
        bestMeta = { leadX: rcx, leadY: rcy, halfW: rhw, halfH: rhh };
      }
    }
    return { rect: best || clampBtnRect(rcx, rcy + rhh + gap + btnH / 2, btnW, btnH), meta: bestMeta };
  }
  /** 3D: короткая ножка, плашка рядом с крышей (без ухода далеко от здания). */
  function placeCalloutNear3d(rcx, rcy, rhw, rhh, btnW, btnH) {
    var gap = mob() ? 8 : 10;
    var maxReach = mob() ? 96 : 84;
    var cardDirs = [[0, -1], [0, 1], [1, 0], [-1, 0], [0.75, -0.75], [-0.75, -0.75], [0.7, 0.65], [-0.7, 0.65]];
    var best = null, bestScore = Infinity;
    for (var i = 0; i < cardDirs.length; i++) {
      var dx = cardDirs[i][0], dy = cardDirs[i][1];
      var dl = Math.hypot(dx, dy) || 1;
      dx /= dl; dy /= dl;
      var edgeDist = aabbRayExtent(rhw, rhh, dx, dy);
      var idealNear = Math.min(edgeDist + gap + btnH / 2, maxReach);
      var idealCx = rcx + dx * idealNear, idealCy = rcy + dy * idealNear;
      var rect = clampBtnRect(idealCx, idealCy, btnW, btnH);
      var drift = Math.hypot(rect.cx - idealCx, rect.cy - idealCy);
      var nearRoom = Math.hypot(rect.cx - rcx, rect.cy - rcy);
      var overlapRoom = !(rect.x + rect.w < rcx - rhw || rect.x > rcx + rhw ||
        rect.y + rect.h < rcy - rhh || rect.y > rcy + rhh);
      var gapSlack = Math.max(0, nearRoom - idealNear - 5);
      var farPenalty = Math.max(0, nearRoom - maxReach - 4) * 10;
      var score = drift + i * 0.35 + (overlapRoom ? 22 : 0) + gapSlack * 3 + farPenalty;
      if (score < bestScore) { bestScore = score; best = rect; }
    }
    return { rect: best || clampBtnRect(rcx, rcy - rhh - gap - btnH / 2, btnW, btnH) };
  }
  var _insideBtnMeasureCtx;
  function insideBtnHorizPad() {
    if (!mapRoomBtn) return mob() ? 19 : 17;
    var cs = getComputedStyle(mapRoomBtn);
    return parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) +
      parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth);
  }
  var MAP_ROOM_BTN_TEXT = 'Информация по помещению';
  var MAP_ROOM_BTN_LINE1 = 'Информация';
  var MAP_ROOM_BTN_LINE2 = 'по помещению';
  var MAP_ROOM_BTN_LINES = [MAP_ROOM_BTN_LINE1, MAP_ROOM_BTN_LINE2];
  function mapRoomBtnLetterSpacingPx(fs) {
    if (!mapRoomBtn) return 0.02 * fs;
    var ls = getComputedStyle(mapRoomBtn).letterSpacing;
    if (!ls || ls === 'normal') return 0.02 * fs;
    if (String(ls).indexOf('em') >= 0) return parseFloat(ls) * fs;
    return parseFloat(ls) || 0;
  }
  function measureMapRoomBtnLinePx(fs, lineText) {
    if (!_insideBtnMeasureCtx) {
      var c = document.createElement('canvas');
      _insideBtnMeasureCtx = c.getContext('2d');
    }
    var fam = mapRoomBtn ? getComputedStyle(mapRoomBtn).fontFamily : 'system-ui,sans-serif';
    _insideBtnMeasureCtx.font = '700 ' + fs + 'px ' + fam;
    var base = _insideBtnMeasureCtx.measureText(lineText).width;
    var n = lineText.length;
    return base + mapRoomBtnLetterSpacingPx(fs) * Math.max(0, n - 1);
  }
  function measureMapRoomBtnTwoLineTextPx(fs) {
    var w = 0;
    for (var i = 0; i < MAP_ROOM_BTN_LINES.length; i++) {
      w = Math.max(w, measureMapRoomBtnLinePx(fs, MAP_ROOM_BTN_LINES[i]));
    }
    return w;
  }
  function mapRoomBtnTwoLineDomMetrics(fs) {
    if (!mapRoomBtn) return null;
    ensureMapRoomBtnTwoLineMarkup();
    mapRoomBtn.style.fontSize = fs + 'px';
    mapRoomBtn.classList.add('kt-map-room-btn--twoline');
    mapRoomBtn.classList.remove('kt-map-room-btn--wrap');
    var lines = mapRoomBtn.querySelectorAll('.kt-map-room-btn__ln');
    if (!lines.length) return null;
    var textW = 0;
    for (var j = 0; j < lines.length; j++) {
      textW = Math.max(textW, lines[j].getBoundingClientRect().width);
    }
    var cs = getComputedStyle(mapRoomBtn);
    var borderH = parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
    var padT = parseFloat(cs.paddingTop);
    var padB = parseFloat(cs.paddingBottom);
    var lineH = fs * 1.12;
    var textBlockH = lineH * MAP_ROOM_BTN_LINES.length;
    return {
      textW: textW,
      btnH: Math.ceil(padT + padB + borderH + textBlockH)
    };
  }
  function ensureMapRoomBtnTwoLineMarkup() {
    if (!mapRoomBtn) return;
    if (mapRoomBtn.querySelector('.kt-map-room-btn__ln')) return;
    mapRoomBtn.innerHTML =
      '<span class="kt-map-room-btn__ln">' + MAP_ROOM_BTN_LINE1 + '</span>' +
      '<span class="kt-map-room-btn__ln">' + MAP_ROOM_BTN_LINE2 + '</span>';
    mapRoomBtn.classList.add('kt-map-room-btn--twoline');
  }
  function calloutBtnHorizMinPad() { return mob() ? 12 : 14; }
  function mapRoomBtnVertMetrics(fs, cs) {
    var borderV = parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
    var padT = parseFloat(cs.paddingTop);
    var padB = parseFloat(cs.paddingBottom);
    var lineH = fs * 1.12;
    var textBlockH = lineH * MAP_ROOM_BTN_LINES.length;
    var btnH = Math.ceil(padT + padB + borderV + textBlockH);
    if (mob()) btnH = Math.max(36, btnH);
    return { btnH: btnH };
  }
  function calloutBtnMetrics() {
    var fs = mob() ? 12 : 13;
    if (!mapRoomBtn) {
      return { fs: fs, btnW: mob() ? 120 : 128, btnH: mob() ? 40 : 38, twoLine: true };
    }
    ensureMapRoomBtnTwoLineMarkup();
    if (!mapRoomBtn.hidden) {
      mapRoomBtn.style.width = '';
      mapRoomBtn.style.height = '';
    }
    mapRoomBtn.style.fontSize = fs + 'px';
    mapRoomBtn.classList.add('kt-map-room-btn--twoline');
    mapRoomBtn.classList.remove('kt-map-room-btn--wrap');
    var cs = getComputedStyle(mapRoomBtn);
    var border = parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth);
    var padL = parseFloat(cs.paddingLeft);
    var padR = parseFloat(cs.paddingRight);
    var minSide = calloutBtnHorizMinPad();
    var sideL = Math.max(minSide, padL);
    var sideR = Math.max(minSide, padR);
    var domM = mapRoomBtnTwoLineDomMetrics(fs);
    var canvasW = measureMapRoomBtnTwoLineTextPx(fs);
    var domW = domM && domM.textW > 0 ? domM.textW : 0;
    var textW = Math.max(canvasW, domW);
    var btnW = Math.ceil(textW + border + sideL + sideR);
    var vert = mapRoomBtnVertMetrics(fs, cs);
    var btnH = domM && domM.btnH > 0 ? Math.max(vert.btnH, domM.btnH) : vert.btnH;
    return { fs: fs, btnW: btnW, btnH: btnH, twoLine: true };
  }
  function calloutBtnRectFromCenter(cx, cy, cm) {
    var rect = clampBtnRect(cx, cy, cm.btnW, cm.btnH);
    return rect;
  }
  function insideBtnMetrics(roomBox) {
    var roomW = Math.max(0, roomBox.w);
    var fsMin = 12, fsMax = mob() ? 14 : 16;
    var minSide = calloutBtnHorizMinPad();
    ensureMapRoomBtnTwoLineMarkup();
    var cs = mapRoomBtn ? getComputedStyle(mapRoomBtn) : null;
    var border = cs ? parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth) : 3;
    var fs = fsMin, btnW = roomW;
    var needWMin = Math.ceil(measureMapRoomBtnTwoLineTextPx(fsMin)) + border + minSide * 2;
    var fitsText = needWMin <= roomW + 0.5;
    for (var tryFs = fsMax; tryFs >= fsMin; tryFs--) {
      var tw = measureMapRoomBtnTwoLineTextPx(tryFs);
      var needW = Math.ceil(tw) + border + minSide * 2;
      if (needW <= roomW + 0.5) {
        fs = tryFs;
        btnW = needW;
        break;
      }
    }
    if (!fitsText) {
      fs = fsMin;
      btnW = roomW;
    }
    mapRoomBtn.style.fontSize = fs + 'px';
    var vert = cs ? mapRoomBtnVertMetrics(fs, cs) : { btnH: Math.max(mob() ? 38 : 34, fs * 2 + 12) };
    var domM = mapRoomBtnTwoLineDomMetrics(fs);
    var btnH = domM && domM.btnH > 0 ? Math.max(vert.btnH, domM.btnH) : vert.btnH;
    return { fs: fs, twoLine: true, btnH: btnH, btnW: btnW, fitsText: fitsText, needW: needWMin };
  }
  function hideMapRoomBtn() {
    if (mapRoomUi) mapRoomUi.hidden = true;
    if (mapRoomBtn) mapRoomBtn.hidden = true;
    setLeadHidden(true);
    if (mapRoomBtn) {
      mapRoomBtn.style.fontSize = '';
      mapRoomBtn.classList.remove('kt-map-room-btn--wrap');
      ensureMapRoomBtnTwoLineMarkup();
    }
    window.KartaAPI._mapRoomState = { visible: false };
  }
  function applyMapRoomBtnLayout(rect, mode, leadX, leadY, r, leadHalfW, leadHalfH, leadAtCenter) {
    if (!mapRoomUi || !mapRoomBtn) return;
    mapRoomBtn.href = pomHref(r);
    ensureMapRoomBtnTwoLineMarkup();
    mapRoomBtn.setAttribute('aria-label', 'Информация по помещению ' + roomTitle(r));
    mapRoomBtn.setAttribute('title', MAP_ROOM_BTN_TEXT);
    mapRoomUi.classList.toggle('kt-map-room-ui--callout', mode === 'callout');
    mapRoomUi.classList.toggle('kt-map-room-ui--inside', mode === 'inside');
    var btnTypo = { fontSizePx: 0, textLines: 2 };
    mapRoomBtn.classList.add('kt-map-room-btn--twoline');
    mapRoomBtn.classList.remove('kt-map-room-btn--wrap');
    if (mode === 'inside') {
      var cmIn = insideBtnMetrics({ w: rect.w, h: rect.h });
      mapRoomBtn.style.fontSize = cmIn.fs + 'px';
      btnTypo.fontSizePx = cmIn.fs;
      btnTypo.textLines = 2;
    } else {
      mapRoomBtn.style.width = '';
      mapRoomBtn.style.height = '';
      var cmOut = calloutBtnMetrics();
      mapRoomBtn.style.fontSize = cmOut.fs + 'px';
      if (Math.abs(rect.w - cmOut.btnW) > 0.5 || Math.abs(rect.h - cmOut.btnH) > 0.5) {
        var keepCx = rect.cx, keepCy = rect.cy;
        rect = calloutBtnRectFromCenter(keepCx, keepCy, cmOut);
      } else {
        rect.w = cmOut.btnW;
        rect.h = cmOut.btnH;
      }
      btnTypo.fontSizePx = cmOut.fs;
      btnTypo.textLines = 2;
    }
    mapRoomBtn.style.left = rect.x + 'px';
    mapRoomBtn.style.top = rect.y + 'px';
    mapRoomBtn.style.width = rect.w + 'px';
    mapRoomBtn.style.height = rect.h + 'px';
    if (mode === 'callout' && leadAtCenter && window.KartaAPI.is3d() && window.Karta3D && window.Karta3D.measureRoomRoofCenter) {
      var rf = window.Karta3D.measureRoomRoofCenter(r.id || selected);
      if (rf) { leadX = rf.x; leadY = rf.y; }
    }
    if (mode === 'callout' && mapRoomLeadLine && mapRoomLead) {
      var vb = vpRect();
      var vw = Math.max(1, Math.round(vb.width)), vh = Math.max(1, Math.round(vb.height));
      mapRoomLead.setAttribute('viewBox', '0 0 ' + vw + ' ' + vh);
      mapRoomLead.setAttribute('preserveAspectRatio', 'none');
      var rhw = leadHalfW > 0 ? leadHalfW : 10, rhh = leadHalfH > 0 ? leadHalfH : 8;
      var bx = rect.cx, by = rect.cy;
      var toRoomX = leadX - bx, toRoomY = leadY - by;
      var tl = Math.hypot(toRoomX, toRoomY) || 1;
      var tdx = toRoomX / tl, tdy = toRoomY / tl;
      var sx, sy;
      if (leadAtCenter) {
        sx = leadX;
        sy = leadY;
      } else {
        var edgeDist = aabbRayExtent(rhw, rhh, tdx, tdy);
        sx = leadX + tdx * edgeDist;
        sy = leadY + tdy * edgeDist;
      }
      var bhw = rect.w / 2, bhh = rect.h / 2;
      var btnEdge = aabbRayExtent(bhw, bhh, tdx, tdy);
      var leadPad = 1.5;
      var ex = bx + tdx * (btnEdge + leadPad);
      var ey = by + tdy * (btnEdge + leadPad);
      mapRoomLeadLine.setAttribute('points', sx + ',' + sy + ' ' + ex + ',' + ey);
      setLeadHidden(false);
    } else setLeadHidden(true);
    mapRoomUi.hidden = false;
    mapRoomBtn.hidden = false;
    var leadInfo = { leadVisible: false, leadLen: 0, calloutGap: 0 };
    if (mode === 'callout' && mapRoomLead && !leadIsHidden() && mapRoomLeadLine) {
      leadInfo.leadVisible = true;
      var pts = mapRoomLeadLine.getAttribute('points') || '';
      var nums = pts.trim().split(/[\s,]+/).map(Number).filter(function (n) { return !isNaN(n); });
      if (nums.length >= 4) leadInfo.leadLen = Math.round(Math.hypot(nums[2] - nums[0], nums[3] - nums[1]));
      var toRoomX = leadX - rect.cx, toRoomY = leadY - rect.cy;
      var tln = Math.hypot(toRoomX, toRoomY) || 1;
      var rhwL = leadHalfW > 0 ? leadHalfW : 10;
      var edgeD = aabbRayExtent(rhwL, leadHalfH > 0 ? leadHalfH : 8, toRoomX / tln, toRoomY / tln);
      var btnHalf = aabbRayExtent(rect.w / 2, rect.h / 2, toRoomX / tln, toRoomY / tln);
      leadInfo.calloutGap = Math.round(Math.max(0, tln - edgeD - btnHalf - 1.5));
    }
    window.KartaAPI._mapRoomState = Object.assign({ visible: true, href: mapRoomBtn.href, mode: mode }, leadInfo, btnTypo);
  }
  function clampBtnInsideBox(cx, cy, bw, bh, box) {
    var x = cx - bw / 2, y = cy - bh / 2;
    x = Math.max(box.minX + 2, Math.min(x, box.maxX - bw - 2));
    y = Math.max(box.minY + 2, Math.min(y, box.maxY - bh - 2));
    return { x: x, y: y, w: bw, h: bh, cx: x + bw / 2, cy: y + bh / 2 };
  }
  function layoutMapRoomBtn2d(r) {
    var box = shopScreenBox(selected);
    if (!box) { hideMapRoomBtn(); return; }
    var lbl = findLabelGroup(r);
    var anchorSx = box.cx, anchorSy = box.cy;
    if (lbl) {
      var lx = +lbl.getAttribute('data-x'), ly = +lbl.getAttribute('data-y');
      var rs = lbl.querySelector('.rs');
      var belowSvg = ly + (rs ? 20 : 10);
      var p = worldToScreen(lx, belowSvg);
      anchorSx = p[0]; anchorSy = p[1];
    }
    var wm = shopWorldMetrics($('shop-' + selected));
    var rhw = Math.max(4, box.w / 2), rhh = Math.max(4, box.h / 2);
    var roomBtnW = Math.max(0, box.w - 4);
    var insideProbe = insideBtnMetrics({ w: roomBtnW, h: box.h });
    var btnH = insideProbe.btnH;
    var btnW = insideProbe.btnW;
    var inside = wm.w >= 62 && wm.h >= 36;
    if (inside && (btnW < 56 || box.h < btnH + 4 || !insideProbe.fitsText)) inside = false;
    var mode = inside ? 'inside' : 'callout';
    var rect;
    if (mode === 'inside') {
      btnH = insideProbe.btnH;
      btnW = insideProbe.btnW;
      var cy = Math.min(anchorSy + btnH / 2 + 3, box.maxY - btnH / 2 - 2);
      rect = clampBtnInsideBox(anchorSx, cy, btnW, btnH, box);
      if (!rectInsideScreenBox(rect, box, 2)) mode = 'callout';
    }
    if (mode === 'callout') {
      var cm2d = calloutBtnMetrics();
      btnW = cm2d.btnW;
      btnH = cm2d.btnH;
      rect = placeCalloutNear(box.cx, box.cy, rhw, rhh, btnW, btnH).rect;
    }
    applyMapRoomBtnLayout(rect, mode, box.cx, box.cy, r, rhw, rhh);
  }
  function layoutMapRoomBtn3d(r) {
    var m = window.Karta3D && window.Karta3D.measureRoomScreenBox ? window.Karta3D.measureRoomScreenBox(selected) : null;
    var roof = window.Karta3D && window.Karta3D.measureRoomRoofCenter ? window.Karta3D.measureRoomRoofCenter(selected) : null;
    if (!m && window.Karta3D && window.Karta3D.measureRoomCenter) {
      var c = window.Karta3D.measureRoomCenter(selected);
      if (c) m = { cx: c.roomX, cy: c.roomY, halfW: 18, halfH: 12 };
    }
    if (!m && !roof) { hideMapRoomBtn(); return; }
    var rcx = roof ? roof.x : m.cx, rcy = roof ? roof.y : m.cy;
    var cm3d = calloutBtnMetrics();
    var btnW = cm3d.btnW;
    var btnH = cm3d.btnH;
    var screenH = m ? Math.max(m.halfW, m.halfH) : 24;
    var placeCap = screenH > 90 ? 36 : 56;
    var rhw = Math.min(Math.max(6, m ? m.halfW : 18), placeCap);
    var rhh = Math.min(Math.max(5, m ? m.halfH : 12), Math.min(42, placeCap));
    var po = placeCalloutNear3d(rcx, rcy, rhw, rhh, btnW, btnH);
    applyMapRoomBtnLayout(po.rect, 'callout', rcx, rcy, r, rhw, rhh, true);
  }
  function updateMapRoomBtn() {
    if (!mapRoomUi || !mapRoomBtn) return;
    if (!selected || !cardWrap || cardWrap.hidden) { hideMapRoomBtn(); return; }
    var r = byId[selected];
    if (!r) { hideMapRoomBtn(); return; }
    if (window.KartaAPI.is3d()) layoutMapRoomBtn3d(r);
    else layoutMapRoomBtn2d(r);
  }
  function forwardPtrToCanvas(e, type) {
    var canvas = vp && vp.querySelector('.kt-canvas3d');
    if (!canvas) return;
    try {
      canvas.dispatchEvent(new PointerEvent(type, {
        bubbles: true, cancelable: true,
        clientX: e.clientX, clientY: e.clientY,
        pointerId: e.pointerId, pointerType: e.pointerType,
        button: e.button, buttons: e.buttons, isPrimary: e.isPrimary
      }));
    } catch (err) { /* старые браузеры */ }
  }
  function startMapBtnDrag(e, href) {
    if (mapBtnDrag) return;
    mapBtnDrag = { x: e.clientX, y: e.clientY, moved: 0, last: local(e), href: href || mapRoomBtn.href };
  }
  function moveMapBtnDrag(e) {
    if (!mapBtnDrag) return;
    mapBtnDrag.moved += Math.abs(e.clientX - mapBtnDrag.x) + Math.abs(e.clientY - mapBtnDrag.y);
    mapBtnDrag.x = e.clientX; mapBtnDrag.y = e.clientY;
    if (window.KartaAPI.is3d()) {
      forwardPtrToCanvas(e, 'pointermove');
      return;
    }
    var p = local(e);
    v.tx += p[0] - mapBtnDrag.last[0];
    v.ty += p[1] - mapBtnDrag.last[1];
    mapBtnDrag.last = p;
    apply();
  }
  function endMapBtnDrag(e, usePointer) {
    if (!mapBtnDrag) return;
    if (mapBtnDrag.moved >= PAN_TAP) mapBtnSuppressClick = true;
    if (usePointer && e.pointerId != null) {
      try { mapRoomBtn.releasePointerCapture(e.pointerId); } catch (err) { /* noop */ }
      if (window.KartaAPI.is3d()) forwardPtrToCanvas(e, 'pointerup');
    }
    mapBtnDrag = null;
  }
  if (mapRoomBtn) {
    mapRoomBtn.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      e.stopPropagation();
      startMapBtnDrag(e);
      mapRoomBtn.setPointerCapture(e.pointerId);
      if (window.KartaAPI.is3d()) forwardPtrToCanvas(e, 'pointerdown');
    });
    mapRoomBtn.addEventListener('pointermove', function (e) {
      if (!mapBtnDrag) return;
      moveMapBtnDrag(e);
    });
    mapRoomBtn.addEventListener('pointerup', function (e) { endMapBtnDrag(e, true); });
    mapRoomBtn.addEventListener('pointercancel', function (e) { endMapBtnDrag(e, true); });
    function onDocMouseMove(e) {
      if (!mapBtnDrag || e.buttons !== 1) return;
      moveMapBtnDrag(e);
    }
    function onDocMouseUp(e) {
      document.removeEventListener('mousemove', onDocMouseMove);
      document.removeEventListener('mouseup', onDocMouseUp);
      if (e.button !== 0) return;
      endMapBtnDrag(e, false);
    }
    mapRoomBtn.addEventListener('mousedown', function (e) {
      if (e.button !== 0 || window.PointerEvent) return;
      e.preventDefault();
      startMapBtnDrag(e);
      document.addEventListener('mousemove', onDocMouseMove);
      document.addEventListener('mouseup', onDocMouseUp);
    });
    mapRoomBtn.addEventListener('wheel', function (e) {
      e.preventDefault();
      if (window.KartaAPI.is3d()) {
        var canvas = vp && vp.querySelector('.kt-canvas3d');
        if (canvas) {
          try {
            canvas.dispatchEvent(new WheelEvent('wheel', {
              bubbles: true, cancelable: true,
              clientX: e.clientX, clientY: e.clientY,
              deltaY: e.deltaY, deltaMode: e.deltaMode
            }));
          } catch (err) { /* noop */ }
        }
        return;
      }
      var p = local(e);
      zoomAt(Math.exp(-e.deltaY * 0.0015), p[0], p[1]);
      apply();
    }, { passive: false });
    mapRoomBtn.addEventListener('click', function (e) {
      if (mapBtnSuppressClick) {
        e.preventDefault();
        mapBtnSuppressClick = false;
      }
    });
  }
  window.KartaAPI.updateMapRoomBtn = updateMapRoomBtn;
  window.KartaAPI.getMapRoomBtnState = function () {
    return window.KartaAPI._mapRoomState || { visible: false };
  };
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { updateMapRoomBtn(); }).catch(function () { /* noop */ });
  }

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
      if (window.KartaRoute && window.KartaRoute.clearRoute) window.KartaRoute.clearRoute();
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

  /** Центр и размер помещения в координатах SVG (учёт transform группы на виде «Все»). */
  function shopWorldMetrics(el) {
    var bb = el.getBBox();
    var ctm = el.getCTM();
    var pt = svgEl && svgEl.createSVGPoint ? svgEl.createSVGPoint() : null;
    function tr(x, y) {
      if (!pt) return [x, y];
      pt.x = x; pt.y = y;
      var p = ctm ? pt.matrixTransform(ctm) : pt;
      return [p.x, p.y];
    }
    var cs = [tr(bb.x, bb.y), tr(bb.x + bb.width, bb.y), tr(bb.x + bb.width, bb.y + bb.height), tr(bb.x, bb.y + bb.height)];
    var minX = cs[0][0], maxX = cs[0][0], minY = cs[0][1], maxY = cs[0][1];
    for (var i = 1; i < cs.length; i++) {
      minX = Math.min(minX, cs[i][0]); maxX = Math.max(maxX, cs[i][0]);
      minY = Math.min(minY, cs[i][1]); maxY = Math.max(maxY, cs[i][1]);
    }
    return { cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, w: Math.max(0.5, maxX - minX), h: Math.max(0.5, maxY - minY) };
  }
  /* ---------- приблизить выбранное помещение ---------- */
  function zoomTo(id, anim) {
    var el = $('shop-' + id); if (!el || !svgEl) return;
    var wm = shopWorldMetrics(el);
    var fn = function () {
      var fa = freeArea();
      var rw = wm.w, rh = wm.h;
      var frac = 0.42;
      var sWant = Math.min(fa.w / (rw * frac), fa.h / (rh * frac));
      var sFit = Math.min(fa.w / rw, fa.h / rh) * 0.92;
      sWant = Math.min(sWant, sFit);
      v.s = Math.max(fitS * 1.12, Math.min(sWant, fitS * 4, maxS));
      centerOn(wm.cx, wm.cy);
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
  var CARD_WIN_KEY = 'vishnevo-karta-card-win-v1';
  var cardWin = (function () {
    var dragEl = $('kt-card-drag'), resizeEl = $('kt-card-resize'), mobResize = $('kt-card-mob-resize');
    var btnMax = $('kt-card-max'), btnRestore = $('kt-card-restore');
    var state = null, beforeMax = null, dragging = null, pendingMove = null;
    var DEF_W = 450, MIN_W = 300, MIN_H = 220, PAD = 12, KEEP = 80, MOVE_THRESH = 4;

    function bounds() {
      if (!vp) return { w: 800, h: 600 };
      var r = vp.getBoundingClientRect();
      return { w: r.width, h: r.height };
    }
    function defDesktop() {
      var b = bounds();
      var w = Math.min(DEF_W, Math.max(MIN_W, b.w - 360));
      var h = Math.min(Math.round(b.h * 0.7), b.h - 80);
      h = Math.max(MIN_H, h);
      return { x: Math.max(PAD, b.w - w - 20), y: Math.max(PAD, b.h - h - 72), w: w, h: h, mobH: null, max: false };
    }
    function defMobile() {
      var b = bounds();
      return { x: 0, y: 0, w: b.w, h: Math.round(b.h * 0.38), mobH: Math.round(b.h * 0.38), max: false };
    }
    function clamp(st) {
      var b = bounds();
      if (mob()) {
        var mh = st.mobH != null ? st.mobH : st.h;
        mh = Math.max(Math.round(b.h * 0.22), Math.min(Math.round(b.h * 0.85), mh));
        return { x: 0, y: 0, w: b.w, h: mh, mobH: mh, max: false };
      }
      if (st.max) return { x: PAD, y: PAD, w: Math.max(MIN_W, b.w - PAD * 2), h: Math.max(MIN_H, b.h - PAD * 2), mobH: null, max: true };
      var w = Math.max(MIN_W, Math.min(st.w, b.w - PAD * 2));
      var h = Math.max(MIN_H, Math.min(st.h, b.h - PAD * 2));
      var minX = -(w - KEEP);
      var maxX = b.w - KEEP;
      var minY = 0;
      var maxY = b.h - KEEP;
      var x = Math.max(minX, Math.min(st.x, maxX));
      var y = Math.max(minY, Math.min(st.y, maxY));
      return { x: x, y: y, w: w, h: h, mobH: null, max: false };
    }
    function apply(st) {
      state = clamp(st);
      if (!cardWrap) return;
      if (mob()) {
        cardWrap.style.left = '0';
        cardWrap.style.right = '0';
        cardWrap.style.top = 'auto';
        cardWrap.style.bottom = '0';
        cardWrap.style.width = 'auto';
        cardWrap.style.height = state.h + 'px';
      } else {
        cardWrap.style.left = state.x + 'px';
        cardWrap.style.top = state.y + 'px';
        cardWrap.style.width = state.w + 'px';
        cardWrap.style.height = state.h + 'px';
        cardWrap.style.right = 'auto';
        cardWrap.style.bottom = 'auto';
        cardWrap.classList.toggle('kt-card-wrap--max', !!state.max);
      }
      if (btnMax) btnMax.hidden = !!state.max || mob();
      if (btnRestore) btnRestore.hidden = !state.max || mob();
    }
    function persist() {
      if (!state) return;
      try { localStorage.setItem(CARD_WIN_KEY, JSON.stringify(state)); } catch (e) { /* квота */ }
    }
    function load() {
      try {
        var raw = localStorage.getItem(CARD_WIN_KEY);
        if (raw) return clamp(JSON.parse(raw));
      } catch (e) { /* битый JSON */ }
      return clamp(mob() ? defMobile() : defDesktop());
    }
    function onOpen() {
      if (!state) state = load();
      else state = clamp(state);
      apply(state);
    }
    function onResize() {
      if (!cardWrap || cardWrap.hidden || !state) return;
      apply(state);
      persist();
      if (selected) refocusRoomForCard(false);
    }
    function ptFrom(e) {
      if (!mapBox) return [0, 0];
      var r = mapBox.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    }
    function dragExempt(t) {
      if (!t || !t.closest) return true;
      return !!t.closest('button,a,input,textarea,select,label,.kt-star,.kt-card__winbtns,.kt-card__close,.kt-card__resize,.kt-card__mob-resize,.kt-card__go,[contenteditable]');
    }
    function bodyScrollbarHit(e) {
      var body = e.target.closest ? e.target.closest('.kt-card__body') : null;
      if (!body || body.scrollHeight <= body.clientHeight + 2) return false;
      var br = body.getBoundingClientRect();
      return e.clientX > br.right - 18;
    }
    function setGrabbing(on) {
      if (cardWrap) cardWrap.classList.toggle('kt-card--grabbing', !!on);
    }
    function startDrag(e) {
      if (mob() || !state || state.max) return;
      if (dragExempt(e.target)) return;
      if (bodyScrollbarHit(e)) return;
      pendingMove = { sx: e.clientX, sy: e.clientY, ox: state.x, oy: state.y, pid: e.pointerId };
      if (cardEl) cardEl.setPointerCapture(e.pointerId);
      e.preventDefault();
      e.stopPropagation();
    }
    function startResize(e) {
      if (mob() || !state || state.max) return;
      dragging = { kind: 'resize', sx: e.clientX, sy: e.clientY, ow: state.w, oh: state.h, ox: state.x, oy: state.y };
      resizeEl.setPointerCapture(e.pointerId);
      e.preventDefault();
      e.stopPropagation();
    }
    function startMobResize(e) {
      if (!mob() || !state) return;
      dragging = { kind: 'mob', sy: e.clientY, oh: state.h };
      mobResize.setPointerCapture(e.pointerId);
      e.preventDefault();
    }
    function moveDrag(e) {
      if (!dragging || !state) return;
      var b = bounds();
      if (dragging.kind === 'move') {
        var dx = e.clientX - dragging.sx, dy = e.clientY - dragging.sy;
        apply(clamp({ x: dragging.ox + dx, y: dragging.oy + dy, w: state.w, h: state.h, max: false }));
      } else if (dragging.kind === 'resize') {
        var dw = e.clientX - dragging.sx, dh = e.clientY - dragging.sy;
        apply(clamp({ x: dragging.ox, y: dragging.oy, w: dragging.ow + dw, h: dragging.oh + dh, max: false }));
      } else if (dragging.kind === 'mob') {
        var dh2 = dragging.sy - e.clientY;
        apply(clamp({ x: 0, y: 0, w: b.w, h: dragging.oh + dh2, mobH: dragging.oh + dh2, max: false }));
      }
    }
    function endDrag() {
      pendingMove = null;
      setGrabbing(false);
      if (!dragging) return;
      var wasMove = dragging.kind === 'move';
      dragging = null;
      persist();
      if (wasMove && selected) requestAnimationFrame(function () { refocusRoomForCard(false); });
    }
    function onCardPtrMove(e) {
      if (!state) return;
      if (pendingMove && pendingMove.pid === e.pointerId) {
        var dx0 = e.clientX - pendingMove.sx, dy0 = e.clientY - pendingMove.sy;
        if (!dragging) {
          if (Math.hypot(dx0, dy0) < MOVE_THRESH) return;
          dragging = { kind: 'move', sx: pendingMove.sx, sy: pendingMove.sy, ox: pendingMove.ox, oy: pendingMove.oy };
          pendingMove = null;
          setGrabbing(true);
        }
      }
      if (dragging && dragging.kind === 'move') {
        moveDrag(e);
        e.stopPropagation();
      }
    }
    /* interact.js отключён (правка 2): e.dx/e.dy — приращение за кадр, а не от старта жеста — карточка «залипала».
       Свои pointer-обработчики (clientX/Y от точки нажатия) работают стабильно на ПК и touch. */
    if (cardEl) {
      cardEl.addEventListener('pointerdown', startDrag);
      cardEl.addEventListener('pointermove', onCardPtrMove);
      cardEl.addEventListener('pointerup', function (e) { endDrag(); e.stopPropagation(); });
      cardEl.addEventListener('pointercancel', endDrag);
    }
    if (resizeEl) {
      resizeEl.addEventListener('pointerdown', startResize);
      resizeEl.addEventListener('pointermove', function (e) { if (dragging && dragging.kind === 'resize') moveDrag(e); });
      resizeEl.addEventListener('pointerup', endDrag);
      resizeEl.addEventListener('pointercancel', endDrag);
    }
    if (mobResize) {
      mobResize.addEventListener('pointerdown', startMobResize);
      mobResize.addEventListener('pointermove', function (e) { if (dragging && dragging.kind === 'mob') moveDrag(e); });
      mobResize.addEventListener('pointerup', endDrag);
      mobResize.addEventListener('pointercancel', endDrag);
    }
    if (btnMax) btnMax.onclick = function () {
      if (!state || mob()) return;
      beforeMax = Object.assign({}, state);
      apply(clamp({ x: PAD, y: PAD, w: bounds().w - PAD * 2, h: bounds().h - PAD * 2, max: true }));
      persist();
      refocusRoomForCard(false);
    };
    if (btnRestore) btnRestore.onclick = function () {
      if (!beforeMax) { apply(clamp(defDesktop())); } else apply(clamp(Object.assign({}, beforeMax, { max: false })));
      beforeMax = null;
      persist();
      refocusRoomForCard(false);
    };
    return { onOpen: onOpen, onResize: onResize };
  })();
  function refocusRoomForCard(anim) {
    if (!selected) return;
    if (window.KartaAPI.is3d()) {
      if (window.Karta3D) {
        window.Karta3D.syncViewportInsets();
        window.Karta3D.focusShop(selected);
      }
      return;
    }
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
  function prosmotrPomParam(r) {
    return String(r.floor === 'p' ? r.id : r.number);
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
    var needFloor = !opt.keepAllView && (opt.forceFloor || (opt.fromPopup && r.floor !== floor));
    var go = (r.floor !== floor && (floor !== 'all' || needFloor)) ? loadFloor(r.floor) : Promise.resolve();
    return go.then(function () {
      if (window.KartaAPI.is3d() && window.Karta3D) {
        selected = id;
        window.Karta3D.setSelectedVisual(id, true);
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
      updateMapRoomBtn();
    });
  }
  function openCard(r, opt) {
    opt = opt || {};
    $('kt-c-logo-num').textContent = r.floor === 'p' ? roomTitle(r).replace(/^(Пом\.|Отсек)\s*/, '') : r.number;
    $('kt-c-title').textContent = r.tenant ? r.tenant : stub(r);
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
    var prosm = $('kt-c-prosmotr');
    if (prosm) {
      prosm.href = '../arenda/prosmotr/?pom=' + encodeURIComponent(prosmotrPomParam(r));
      prosm.setAttribute('aria-label', 'Записаться на просмотр помещения ' + roomTitle(r));
    }
    $('kt-c-copied').hidden = true;
    var hk = $('kt-hk');
    if (hk && window.HK) {
      window.HK.render(hk, r, { base: '../', compact: true, roomLabel: roomTitle(r) + (r.floor === 'p' ? ' (павильоны)' : ', 1 этаж'), rulesHref: '../pravila/' });
    }
    cardWrap.hidden = false;
    if (mapBox) mapBox.classList.add('kt-map--card');
    cardWin.onOpen();
    if (cardEl) cardEl.classList.remove('kt-card--expanded');
    var moreBtn = $('kt-c-more');
    if (moreBtn) moreBtn.setAttribute('aria-expanded', 'false');
    updateCardStar(r.id);
    ensureMapVisibleForCard(!!opt.fromPopup);
    requestAnimationFrame(function () {
      setTimeout(function () { refocusRoomForCard(!!opt.anim); }, 48);
    });
    if (window.KartaRoute && window.KartaRoute.tryPendingRoute) window.KartaRoute.tryPendingRoute();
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
    updateMapRoomBtn();
    if (window.KartaRoute && window.KartaRoute.clearRoute) window.KartaRoute.clearRoute();
  }
  $('kt-card-close').onclick = function () { closeCard({ url: true, zoomOut: true }); };
  var routeVhod = $('kt-c-route-vhod');
  var routeWc = $('kt-c-route-wc');
  if (routeVhod) routeVhod.onclick = function () {
    if (selected && window.KartaRoute) window.KartaRoute.showRoute(selected, 'vhod');
  };
  if (routeWc) routeWc.onclick = function () {
    if (selected && window.KartaRoute) window.KartaRoute.showRoute(selected, 'wc');
  };
  if ($('kt-route-clear')) $('kt-route-clear').onclick = function () {
    if (window.KartaRoute) window.KartaRoute.clearRoute();
  };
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
  if ($('kt-saved-pdf')) $('kt-saved-pdf').onclick = function () {
    var rows = [];
    savedIds.forEach(function (id) {
      var r = byId[id]; if (!r) return;
      rows.push([
        roomNumLabel(r),
        r.area_m2 != null ? fmt(r.area_m2) + ' м²' : '—',
        ST[r.status],
        '[уточняется]',
        '[уточняется]'
      ]);
    });
    if (!rows.length) return;
    if (window.kartaDownloadSavedPdf) {
      window.kartaDownloadSavedPdf(rows).catch(function (e) { console.error('PDF', e); });
    }
  };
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
  function normSearch(s) {
    return String(s).toLowerCase().replace(/\s+/g, '').replace(/^(пом(ещение)?\.?|№)/, '');
  }
  function matches(r) {
    if (fStatus && r.status !== fStatus) return false;
    if (!query) return true;
    var s = query.toLowerCase().replace(/^(пом(ещение)?\.?|№)\s*/, '');
    if (!s) return true;
    if (fuseIndex) {
      var hits = fuseIndex.search(query);
      for (var hi = 0; hi < hits.length; hi++) if (hits[hi].item.id === r.id) return true;
    }
    var hay = normSearch(r.number + ' ' + roomTitle(r) + ' ' + (r.tenant || '') + ' ' + stub(r) + ' ' + fmt(r.area_m2));
    return hay.indexOf(normSearch(s)) >= 0 || hay.indexOf(s.replace(/\s+/g, '')) >= 0;
  }
  function initFuseSearch() {
    import('./vendor/fuse.basic.min.mjs').then(function (mod) {
      var Fuse = mod.default;
      fuseIndex = new Fuse(rooms, {
        threshold: 0.38,
        ignoreLocation: true,
        keys: [
          { name: 'number', getFn: function (r) { return normSearch(r.number); } },
          'tenant',
          'label',
          { name: 'status', getFn: function (r) { return ST[r.status]; } }
        ]
      });
    }).catch(function (e) { console.warn('Fuse.js не загрузился', e); });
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
    var savedProsm = $('kt-saved-prosmotr');
    if (savedProsm) {
      if (has) {
        var parts = savedIds.map(function (id) {
          var rr = byId[id];
          return rr ? prosmotrPomParam(rr) : null;
        }).filter(Boolean);
        savedProsm.href = '../arenda/prosmotr/?pom=' + encodeURIComponent(parts.join(','));
        savedProsm.hidden = false;
        savedProsm.removeAttribute('aria-disabled');
      } else {
        savedProsm.hidden = true;
        savedProsm.setAttribute('aria-disabled', 'true');
      }
    }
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
    if (window.KartaAPI.is3d()) {
      if (window.Karta3D) {
        window.Karta3D.syncViewportInsets();
        if (selected) window.Karta3D.focusShop(selected); else window.Karta3D.centerAll();
      }
      return;
    }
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
    if (id && byId[id] && !qs.has('floor')) {
      f = qs.get('view') === '3d' ? 'all' : byId[id].floor;
    }
    loadSavedFromStorage();
    initFuseSearch();
    window.KartaAPI.selectShop = function (rid, o) { return select(rid, o); };
    return loadFloor(f).then(function () {
      var rr = parseFloat(qs.get('rotate') || '0');
      if (qs.has('rotate')) { fit(false, rr); apply(); }
      window.KartaAPI.ready = true;
      window.dispatchEvent(new CustomEvent('karta:ready'));
      if (id) return select(id, {
        zoom: true,
        anim: false,
        fromPopup: true,
        forceFloor: qs.get('view') !== '3d',
        keepAllView: qs.get('view') === '3d'
      });
    });
  }).catch(function (e) { console.error('Карта: не загрузились данные', e); });
})();
