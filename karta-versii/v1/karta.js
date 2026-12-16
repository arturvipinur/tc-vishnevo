/* Карта ТЦ «Вишневый» — стиль РИО: чистая векторная схема, зум, сдвиг, поворот. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var app = $('karta-app'), vp = $('kt-viewport'), stage = $('kt-stage');
  var panel = $('kt-panel');
  var FLOORS = { '1': { svg: 'plan-floor-1.svg', name: '1 этаж' }, p: { svg: 'plan-floor-p.svg', name: 'Павильоны' } };
  var ST = { free: 'Свободно', occupied: 'Занято', unknown: 'Уточняется' };
  var rooms = [], byId = {}, pavNames = {}, svgCache = {};
  var floor = '1', svgEl = null, W = 1, H = 1, selected = null;
  var v = { s: 1, r: 0, tx: 0, ty: 0 };
  var minS = 0.1, maxS = 8;

  function fmt(a) { return String(a).replace('.', ','); }
  function roomTitle(r) {
    if (r.floor === 'p') return pavNames[r.id] || r.label || ('Пом. ' + r.number);
    return 'Помещение ' + r.number;
  }

  /* ---------- преобразование вида: экран = t + R(r)·s·мир ---------- */
  function apply() {
    stage.style.transform = 'translate(' + v.tx + 'px,' + v.ty + 'px) rotate(' + v.r + 'deg) scale(' + v.s + ')';
    $('kt-north-arrow').style.transform = 'rotate(' + v.r + 'deg)';
    uprightLabels();
  }
  function rot(x, y, deg) { var a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; }
  function toScreen(x, y) { var p = rot(x * v.s, y * v.s, v.r); return [p[0] + v.tx, p[1] + v.ty]; }
  function vpRect() { return vp.getBoundingClientRect(); }
  function local(e) { var b = vpRect(); return [e.clientX - b.left, e.clientY - b.top]; }
  function zoomAt(k, px, py) {
    var ns = Math.max(minS, Math.min(maxS, v.s * k)); k = ns / v.s;
    v.tx = px - k * (px - v.tx); v.ty = py - k * (py - v.ty); v.s = ns;
  }
  function rotateAt(d, px, py) {
    var p = rot(v.tx - px, v.ty - py, d); v.tx = px + p[0]; v.ty = py + p[1]; v.r += d;
  }
  function freeArea() {
    var b = vpRect(), mob = window.innerWidth <= 760, top = mob ? 100 : 130, right = mob ? 62 : 20, bottom = 60;
    if (!panel.hidden && !mob) right = panel.offsetWidth + 20;
    if (!panel.hidden && mob) bottom = panel.offsetHeight + 10;
    return { x: 20, y: top, w: b.width - 20 - right, h: b.height - top - bottom };
  }
  var fitS = 1;
  function defaultRot() { return (window.innerWidth <= 760 && window.innerHeight > window.innerWidth && W / H > 1.5) ? 90 : 0; }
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

  /* подписи всегда читаемы: выравниваем по оси помещения, но не вверх ногами */
  function uprightLabels() {
    if (!svgEl) return;
    var ls = svgEl.querySelectorAll('.lbl');
    for (var i = 0; i < ls.length; i++) {
      var g = ls[i], base = +g.getAttribute('data-base') || 0, a;
      if (!base) a = -v.r; // обычные подписи всегда горизонтальны на экране
      else { a = base; var scr = ((a + v.r) % 360 + 540) % 360 - 180; if (scr > 90 || scr <= -90) a += 180; }
      if (g._a !== a) { g._a = a; g.setAttribute('transform', 'rotate(' + a + ' ' + g.getAttribute('data-x') + ' ' + g.getAttribute('data-y') + ')'); }
    }
  }

  /* ---------- жесты ---------- */
  var ptrs = new Map(), gest = null, moved = 0, downTarget = null;
  function gestureState() {
    var a = Array.from(ptrs.values());
    if (a.length === 1) return { cx: a[0][0], cy: a[0][1] };
    var dx = a[1][0] - a[0][0], dy = a[1][1] - a[0][1];
    return { cx: (a[0][0] + a[1][0]) / 2, cy: (a[0][1] + a[1][1]) / 2, d: Math.hypot(dx, dy), ang: Math.atan2(dy, dx) * 180 / Math.PI };
  }
  vp.addEventListener('pointerdown', function (e) {
    if (e.button !== undefined && e.button > 0) return;
    vp.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, local(e));
    if (ptrs.size === 1) { moved = 0; downTarget = e.target; }
    gest = gestureState();
    vp.classList.add('is-drag');
  });
  vp.addEventListener('pointermove', function (e) {
    if (!ptrs.has(e.pointerId)) return;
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
        if (shop) select(shop.getAttribute('data-shop'), false); else if (el && el.closest && el.closest('svg')) closePanel();
      }
      gest = null;
    } else gest = gestureState();
  }
  vp.addEventListener('pointerup', up);
  vp.addEventListener('pointercancel', up);
  vp.addEventListener('wheel', function (e) {
    e.preventDefault();
    var p = local(e); zoomAt(Math.exp(-e.deltaY * 0.0015), p[0], p[1]); apply();
  }, { passive: false });
  vp.addEventListener('keydown', function (e) {
    var b = vpRect(), cx = b.width / 2, cy = b.height / 2, k = { '+': 1.25, '=': 1.25, '-': 0.8 }[e.key];
    if (k) { zoomAt(k, cx, cy); apply(); }
    else if (e.key === 'r' || e.key === 'R') rotate90();
    else if (e.key.indexOf('Arrow') === 0) { var d = 40; v.tx += e.key === 'ArrowLeft' ? d : e.key === 'ArrowRight' ? -d : 0; v.ty += e.key === 'ArrowUp' ? d : e.key === 'ArrowDown' ? -d : 0; apply(); }
    else if (e.key === 'Escape') closePanel();
  });
  function vpCenter() { var b = vpRect(); return [b.width / 2, b.height / 2]; }
  $('kt-zoom-in').onclick = function () { var c = vpCenter(); animate(function () { zoomAt(1.4, c[0], c[1]); }); };
  $('kt-zoom-out').onclick = function () { var c = vpCenter(); animate(function () { zoomAt(1 / 1.4, c[0], c[1]); }); };
  function rotate90() { var c = vpCenter(), atFit = v.s <= fitS * 1.05; animate(function () { rotateAt(90, c[0], c[1]); if (atFit) fit(true); }); }
  $('kt-rotate').onclick = rotate90;
  $('kt-north').onclick = function () { stage.classList.remove('is-anim'); var c = vpCenter(); var n = ((v.r % 360) + 360) % 360; if (n > 180) n -= 360; rotateAt(n - v.r, c[0], c[1]); apply(); void stage.offsetWidth; animate(function () { fit(false, 0); }); };
  window.addEventListener('resize', function () { fit(true); apply(); });

  /* ---------- этажи ---------- */
  function loadFloor(f) {
    floor = f;
    document.querySelectorAll('.kt-floor').forEach(function (b) { b.setAttribute('aria-selected', String(b.getAttribute('data-floor') === f)); });
    var url = FLOORS[f].svg;
    var p = svgCache[url] ? Promise.resolve(svgCache[url]) : fetch(url).then(function (r) { if (!r.ok) throw new Error(url + ' ' + r.status); return r.text(); });
    return p.then(function (t) {
      svgCache[url] = t;
      stage.innerHTML = t;
      svgEl = stage.querySelector('svg');
      var vb = svgEl.viewBox.baseVal; W = vb.width; H = vb.height;
      if (selected) { var el = $('shop-' + selected); if (el) el.classList.add('is-selected'); }
      fit(false); apply();
    });
  }
  document.querySelectorAll('.kt-floor').forEach(function (b) {
    b.onclick = function () { var f = b.getAttribute('data-floor'); if (f !== floor) { closePanel(); loadFloor(f); } };
  });

  /* ---------- выбор помещения и карточка ---------- */
  function select(id, focus) {
    var r = byId[id]; if (!r) return;
    var go = r.floor !== floor ? loadFloor(r.floor) : Promise.resolve();
    return go.then(function () {
      if (svgEl) svgEl.querySelectorAll('.shop.is-selected').forEach(function (n) { n.classList.remove('is-selected'); });
      selected = id;
      var el = $('shop-' + id); if (el) el.classList.add('is-selected');
      openPanel(r);
      if (focus && el) {
        var bb = el.getBBox();
        animate(function () {
          var fa = freeArea(), want = Math.min(fa.w, fa.h) / Math.max(bb.width, bb.height) / 3;
          v.s = Math.max(fitS, Math.min(want, fitS * 4));
          centerOn(bb.x + bb.width / 2, bb.y + bb.height / 2);
        });
      }
      $('kt-live').textContent = roomTitle(r) + ', ' + ST[r.status];
    });
  }
  function openPanel(r) {
    $('kt-p-kind').textContent = r.floor === 'p' ? 'Павильоны' : 'Помещение';
    $('kt-p-title').textContent = roomTitle(r);
    var tn = $('kt-p-tenant'); tn.hidden = !r.tenant; tn.textContent = r.tenant || '';
    $('kt-p-floor').textContent = FLOORS[r.floor].name;
    $('kt-p-area').textContent = r.area_m2 != null ? fmt(r.area_m2) + ' м²' : '—';
    var st = $('kt-p-status'); st.textContent = ST[r.status]; st.className = 'kt-status st-' + r.status;
    $('kt-p-rent').hidden = r.status !== 'free';
    var note = $('kt-p-note');
    note.hidden = r.status === 'free';
    note.textContent = r.status === 'occupied' ? 'Помещение занято. Чтобы узнать о других свободных площадях, откройте «Магазины» → «Свободные».' : 'Статус помещения уточняется у администрации.';
    var was = panel.hidden;
    panel.hidden = false; app.classList.add('has-panel');
    if (was) { /* не двигаем карту, только кнопки */ }
  }
  function closePanel() {
    panel.hidden = true; app.classList.remove('has-panel');
    if (svgEl) svgEl.querySelectorAll('.shop.is-selected').forEach(function (n) { n.classList.remove('is-selected'); });
    selected = null;
  }
  $('kt-panel-close').onclick = closePanel;

  /* ---------- поиск / магазины / категории ---------- */
  var ov = $('kt-overlay'), oq = $('kt-o-q'), olist = $('kt-o-list'), ochips = $('kt-o-chips');
  var mode = 'search', fStatus = '', fFloor = '';
  function openOverlay(m, st) {
    mode = m; fStatus = st || ''; fFloor = '';
    $('kt-o-title').textContent = { search: 'Поиск', shops: 'Магазины и помещения', categories: 'Категории' }[m];
    oq.value = ''; oq.hidden = m === 'categories';
    ov.hidden = false; render();
    if (!oq.hidden) setTimeout(function () { oq.focus(); }, 30);
  }
  function chip(label, on, fn) { var b = document.createElement('button'); b.type = 'button'; b.className = 'kt-chip' + (on ? ' is-on' : ''); b.textContent = label; b.onclick = fn; return b; }
  function render() {
    olist.innerHTML = ''; ochips.innerHTML = '';
    if (mode === 'categories') {
      var cats = [['free', 'Свободные помещения'], ['occupied', 'Занятые помещения'], ['unknown', 'Статус уточняется']];
      cats.forEach(function (c) {
        var n = rooms.filter(function (r) { return r.status === c[0]; }).length;
        var li = document.createElement('li'), b = document.createElement('button');
        b.type = 'button'; b.innerHTML = '<span></span><small></small>';
        b.firstChild.textContent = c[1]; b.lastChild.textContent = n + ' шт.';
        b.onclick = function () { openOverlay('shops', c[0]); };
        li.appendChild(b); olist.appendChild(li);
      });
      var p = document.createElement('li'); p.className = 'kt-empty'; p.style.padding = '10px 4px';
      p.textContent = 'Категории магазинов появятся, когда будет готов список арендаторов.';
      olist.appendChild(p); $('kt-o-empty').hidden = true; return;
    }
    if (mode === 'shops') {
      [['', 'Все'], ['free', 'Свободные'], ['occupied', 'Занятые']].forEach(function (c) {
        ochips.appendChild(chip(c[1], fStatus === c[0], function () { fStatus = c[0]; render(); }));
      });
      [['', 'Все этажи'], ['1', '1 этаж'], ['p', 'Павильоны']].forEach(function (c) {
        ochips.appendChild(chip(c[1], fFloor === c[0], function () { fFloor = c[0]; render(); }));
      });
    }
    var q = oq.value.trim().toLowerCase().replace(/^(пом(ещение)?\.?|№)\s*/, '');
    var list = rooms.filter(function (r) {
      if (fStatus && r.status !== fStatus) return false;
      if (fFloor && r.floor !== fFloor) return false;
      if (!q) return mode === 'shops';
      var hay = (r.number + ' ' + roomTitle(r) + ' ' + (r.tenant || '') + ' ' + fmt(r.area_m2)).toLowerCase();
      return r.number.toLowerCase() === q || hay.indexOf(q) >= 0;
    });
    list.sort(function (a, b) {
      if (q && (a.number.toLowerCase() === q) !== (b.number.toLowerCase() === q)) return a.number.toLowerCase() === q ? -1 : 1;
      return a.floor === b.floor ? a.number.localeCompare(b.number, 'ru', { numeric: true }) : (a.floor === '1' ? -1 : 1);
    });
    list.forEach(function (r) {
      var li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.innerHTML = '<span></span><small></small>';
      b.firstChild.textContent = roomTitle(r) + (r.tenant ? ' — ' + r.tenant : '');
      b.lastChild.textContent = FLOORS[r.floor].name + ' · ' + fmt(r.area_m2) + ' м² · ' + ST[r.status];
      b.onclick = function () { ov.hidden = true; select(r.id, true); };
      li.appendChild(b); olist.appendChild(li);
    });
    $('kt-o-empty').hidden = !(list.length === 0 && (q || mode === 'shops'));
  }
  oq.addEventListener('input', render);
  oq.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var b = olist.querySelector('button'); if (b) b.click(); } });
  ov.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) ov.hidden = true; });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !ov.hidden) ov.hidden = true; });
  document.querySelectorAll('[data-open]').forEach(function (b) { b.onclick = function () { openOverlay(b.getAttribute('data-open')); }; });

  /* ---------- старт ---------- */
  Promise.all([
    fetch('rooms.json').then(function (r) { return r.json(); }),
    fetch('pavilony.json').then(function (r) { return r.json(); }).catch(function () { return { sections: [] }; })
  ]).then(function (d) {
    rooms = d[0].rooms.filter(function (r) { return r.clickable !== false; });
    rooms.forEach(function (r) { byId[r.id] = r; });
    (d[1].sections || []).forEach(function (s) { pavNames[s.id] = s.name; });
    var qs = new URLSearchParams(location.search);
    var f = qs.get('floor') === 'p' ? 'p' : '1', room = qs.get('room');
    if (room && byId[room]) f = byId[room].floor;
    return loadFloor(f).then(function () {
      if (room && byId[room]) select(room, false);
      var rr = parseFloat(qs.get('rotate') || '0');
      if (qs.has('rotate')) { fit(false, rr); apply(); }
    });
  }).catch(function (e) { console.error('Карта: не загрузились данные', e); });
})();
