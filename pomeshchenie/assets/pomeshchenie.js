/* pomeshchenie/<slug>/ — галереи, видео, мини-план. Данные: window.PM_ROOM, медиа: media.json или фикс. имена. */
(function () {
  'use strict';
  var room = window.PM_ROOM;
  if (!room || !room.id) return;
  var BASE_ASSETS = document.currentScript && document.currentScript.src.replace(/\/assets\/pomeshchenie\.js.*$/, '/');
  if (!BASE_ASSETS || BASE_ASSETS === document.currentScript.src) BASE_ASSETS = '../';

  function $(id) { return document.getElementById(id); }
  var ST = { free: 'Свободно', occupied: 'Занято', unknown: 'Уточняется' };

  function stubTitle() {
    if (room.floor === 'p') return room.label || ('Пом. ' + room.number);
    return 'Помещение ' + room.number;
  }

  function fillHeader() {
    var title = $('pm-title');
    if (title) title.textContent = room.tenant || stubTitle();
    var num = $('pm-num');
    if (num) num.textContent = room.floor === 'p' ? stubTitle() : ('№ ' + room.number);
    var fl = $('pm-floor');
    if (fl) fl.textContent = room.floor === 'p' ? 'Павильоны' : '1 этаж';
    var st = $('pm-status');
    if (st) { st.textContent = ST[room.status] || ST.unknown; st.className = 'pm-badge pm-status st-' + (room.status || 'unknown'); }
    $('pm-area') && ($('pm-area').textContent = room.area_m2 != null ? String(room.area_m2).replace('.', ',') + ' м²' : '—');
    $('pm-vhod') && ($('pm-vhod').textContent = '[уточняется]');
    $('pm-price') && ($('pm-price').textContent = '[уточняется]');
    var mapBtn = $('pm-onmap');
    if (mapBtn) mapBtn.href = '../../karta/?popup=' + encodeURIComponent(room.id);
  }

  function applyPlanStatus(host) {
    if (!room.status) return;
    var occ = room.status === 'occupied';
    var unk = room.status === 'unknown';
    host.querySelectorAll('.shop').forEach(function (n) {
      if (n.classList.contains('pm-hl')) return;
      if (occ) n.classList.add('is-occupied');
      else if (unk) n.classList.add('is-unknown');
    });
  }

  function centerPlanOnRoom(svg, shop) {
    try {
      var bb = shop.getBBox();
      var pad = Math.max(bb.width, bb.height, 40) * 1.1;
      var x = bb.x - pad, y = bb.y - pad, w = bb.width + pad * 2, h = bb.height + pad * 2;
      svg.setAttribute('viewBox', x + ' ' + y + ' ' + w + ' ' + h);
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    } catch (e) { /* ignore */ }
  }

  function loadPlan() {
    var host = $('pm-plan');
    if (!host || !room.planSvg) return;
    fetch('../../karta/' + room.planSvg)
      .then(function (r) { return r.ok ? r.text() : Promise.reject(r.status); })
      .then(function (svgText) {
        host.innerHTML = svgText;
        var svg = host.querySelector('svg');
        if (!svg) return;
        svg.removeAttribute('width');
        svg.removeAttribute('height');
        var shop = host.querySelector('#shop-' + room.id) || host.querySelector('[data-shop="' + room.id + '"]');
        applyPlanStatus(host);
        if (shop) {
          shop.classList.add('pm-hl');
          centerPlanOnRoom(svg, shop);
        }
      })
      .catch(function () { host.innerHTML = '<p class="pm-gal__empty">Схема временно недоступна</p>'; });
  }

  function resolveList(media, key, fallback) {
    if (media && Array.isArray(media[key]) && media[key].length) return media[key];
    return fallback || [];
  }

  var EMPTY_MEDIA = {
    foto_pomeshchenie: [],
    foto_vhodnaya_gruppa: [],
    foto_vhod: [],
    video_ot_vhoda: '',
    video_do_tualetov: ''
  };

  function initGallery(sectionId, files, emptyText) {
    var sec = $(sectionId);
    if (!sec) return;
    var frame = sec.querySelector('.pm-gal__frame');
    var prev = sec.querySelector('[data-gal-prev]');
    var next = sec.querySelector('[data-gal-next]');
    var counter = sec.querySelector('[data-gal-count]');
  var idx = 0;
    function show() {
      frame.innerHTML = '';
      if (!files.length) {
        frame.innerHTML = '<p class="pm-gal__empty">' + emptyText + '</p>';
        if (prev) prev.disabled = true;
        if (next) next.disabled = true;
        if (counter) counter.textContent = '';
        return;
      }
      var img = document.createElement('img');
      img.src = files[idx];
      img.alt = '';
      img.onclick = function () { openLightbox(files[idx]); };
      frame.appendChild(img);
      if (prev) prev.disabled = idx <= 0;
      if (next) next.disabled = idx >= files.length - 1;
      if (counter) counter.textContent = (idx + 1) + ' / ' + files.length;
    }
    if (prev) prev.onclick = function () { if (idx > 0) { idx--; show(); } };
    if (next) next.onclick = function () { if (idx < files.length - 1) { idx++; show(); } };
    show();
  }

  var lb;
  function openLightbox(src) {
    lb = lb || (function () {
      var el = document.createElement('div');
      el.className = 'pm-lightbox';
      el.hidden = true;
      el.innerHTML = '<button type="button" aria-label="Закрыть">×</button><img alt="">';
      el.querySelector('button').onclick = function () { el.hidden = true; };
      el.onclick = function (e) { if (e.target === el) el.hidden = true; };
      document.body.appendChild(el);
      return el;
    })();
    lb.querySelector('img').src = src;
    lb.hidden = false;
  }

  function initVideo(wrapId, src, emptyText) {
    var wrap = $(wrapId);
    if (!wrap) return;
    if (!src) {
      wrap.innerHTML = '<p class="pm-video__empty">' + emptyText + '</p>';
      return;
    }
    wrap.innerHTML = '<video controls playsinline preload="metadata" src="' + src.replace(/"/g, '&quot;') + '"></video>';
  }

  function loadMedia() {
    fetch('media.json')
      .then(function (r) { return r.ok ? r.json() : EMPTY_MEDIA; })
      .catch(function () { return EMPTY_MEDIA; })
      .then(function (media) {
        media = media || EMPTY_MEDIA;
        var lists = [
          resolveList(media, 'foto_pomeshchenie', []),
          resolveList(media, 'foto_vhodnaya_gruppa', []),
          resolveList(media, 'foto_vhod', [])
        ];
        initGallery('pm-sec-room', lists[0], 'Фото скоро');
        initGallery('pm-sec-vg', lists[1], 'Фото скоро');
        initGallery('pm-sec-vhod', lists[2], 'Фото скоро');
        var vIn = media.video_vhod || media.video_ot_vhoda || '';
        var vT = media.video_tualet || media.video_do_tualetov || '';
        initVideo('pm-video-in', vIn, 'Видео скоро');
        initVideo('pm-video-wc', vT, 'Видео скоро');
      });
  }

  function initHk() {
    var hk = $('pm-hk');
    if (!hk || !window.HK) return;
    var label = stubTitle() + (room.floor === 'p' ? ' (павильоны)' : ', 1 этаж');
    window.HK.render(hk, room, { base: '../../', compact: false, roomLabel: label, rulesHref: '../../pravila/' });
  }

  fillHeader();
  loadPlan();
  loadMedia();
  initHk();
})();