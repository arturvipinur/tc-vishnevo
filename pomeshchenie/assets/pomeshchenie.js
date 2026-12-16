/* pomeshchenie/<slug>/ — PhotoSwipe, Plyr, мини-план. Данные: window.PM_ROOM, media.json */
const VENDOR = new URL('../../common/vendor/', import.meta.url);

const room = window.PM_ROOM;
if (!room || !room.id) {
  throw new Error('PM_ROOM missing');
}

const ST = { free: 'Свободно', occupied: 'Занято', unknown: 'Уточняется' };

function $(id) {
  return document.getElementById(id);
}

function stubTitle() {
  if (room.floor === 'p') return room.label || `Пом. ${room.number}`;
  return `Помещение ${room.number}`;
}

function fillHeader() {
  const title = $('pm-title');
  if (title) title.textContent = room.tenant || stubTitle();
  const num = $('pm-num');
  if (num) num.textContent = room.floor === 'p' ? stubTitle() : `№ ${room.number}`;
  const fl = $('pm-floor');
  if (fl) fl.textContent = room.floor === 'p' ? 'Павильоны' : '1 этаж';
  const st = $('pm-status');
  if (st) {
    st.textContent = ST[room.status] || ST.unknown;
    st.className = `pm-badge pm-status st-${room.status || 'unknown'}`;
  }
  if ($('pm-area')) {
    $('pm-area').textContent =
      room.area_m2 != null ? `${String(room.area_m2).replace('.', ',')} м²` : '—';
  }
  if ($('pm-vhod')) $('pm-vhod').textContent = '[уточняется]';
  if ($('pm-price')) $('pm-price').textContent = '[уточняется]';
  const popup = encodeURIComponent(room.id);
  const mapBtn = $('pm-onmap');
  if (mapBtn) mapBtn.href = `../../karta/?popup=${popup}`;
  const rv = $('pm-route-vhod');
  if (rv) rv.href = `../../karta/?popup=${popup}&route=vhod`;
  const rw = $('pm-route-wc');
  if (rw) rw.href = `../../karta/?popup=${popup}&route=wc`;
}

function applyPlanStatus(host) {
  if (!room.status) return;
  const occ = room.status === 'occupied';
  const unk = room.status === 'unknown';
  host.querySelectorAll('.shop').forEach((n) => {
    if (n.classList.contains('pm-hl')) return;
    if (occ) n.classList.add('is-occupied');
    else if (unk) n.classList.add('is-unknown');
  });
}

function centerPlanOnRoom(svg, shop) {
  try {
    const bb = shop.getBBox();
    const pad = Math.max(bb.width, bb.height, 40) * 1.1;
    const x = bb.x - pad;
    const y = bb.y - pad;
    const w = bb.width + pad * 2;
    const h = bb.height + pad * 2;
    svg.setAttribute('viewBox', `${x} ${y} ${w} ${h}`);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  } catch (e) {
    /* ignore */
  }
}

function loadPlan() {
  const host = $('pm-plan');
  if (!host || !room.planSvg) return;
  fetch(`../../karta/${room.planSvg}`)
    .then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
    .then((svgText) => {
      host.innerHTML = svgText;
      const svg = host.querySelector('svg');
      if (!svg) return;
      svg.removeAttribute('width');
      svg.removeAttribute('height');
      const shop =
        host.querySelector(`#shop-${room.id}`) || host.querySelector(`[data-shop="${room.id}"]`);
      applyPlanStatus(host);
      if (shop) {
        shop.classList.add('pm-hl');
        centerPlanOnRoom(svg, shop);
      }
    })
    .catch(() => {
      host.innerHTML = '<p class="pm-gal__empty">Схема временно недоступна</p>';
    });
}

const EMPTY_MEDIA = {
  foto_pomeshchenie: [],
  foto_vhodnaya_gruppa: [],
  foto_vhod: [],
  video_ot_vhoda: '',
  video_do_tualetov: '',
};

function normalizePhotoList(arr) {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((item) => {
      if (typeof item === 'string') {
        const s = item.trim();
        return s ? { src: s, w: 0, h: 0 } : null;
      }
      if (item && typeof item === 'object') {
        const src = (item.src || item.url || '').trim();
        if (!src) return null;
        return {
          src,
          w: Number(item.width || item.w) || 0,
          h: Number(item.height || item.h) || 0,
        };
      }
      return null;
    })
    .filter(Boolean);
}

let pswpCssLoaded = false;
function ensurePswpCss() {
  if (pswpCssLoaded) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = new URL('photoswipe.css', VENDOR).href;
  document.head.appendChild(link);
  pswpCssLoaded = true;
}

const lightboxByGallery = new Map();
let lightboxModule;

async function getLightboxClass() {
  if (!lightboxModule) {
    lightboxModule = await import(new URL('photoswipe-lightbox.esm.min.js', VENDOR).href);
  }
  return lightboxModule.default;
}

async function ensureGalleryLightbox(galleryEl) {
  if (lightboxByGallery.has(galleryEl)) return lightboxByGallery.get(galleryEl);
  ensurePswpCss();
  const PhotoSwipeLightbox = await getLightboxClass();
  const lb = new PhotoSwipeLightbox({
    gallery: galleryEl,
    children: 'a',
    pswpModule: () => import(new URL('photoswipe.esm.min.js', VENDOR).href),
  });
  lb.init();
  lightboxByGallery.set(galleryEl, lb);
  return lb;
}

function loadImageSize(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth || 800, h: img.naturalHeight || 600 });
    img.onerror = () => resolve({ w: 800, h: 600 });
    img.src = src;
  });
}

async function renderPhotoGallery(section, photos, emptyText) {
  const frame = section.querySelector('.pm-gal__frame');
  if (!frame) return;
  const empty = emptyText || frame.dataset.galEmpty || 'Фото скоро';
  frame.innerHTML = '';
  if (!photos.length) {
    frame.innerHTML = `<p class="pm-gal__empty">${empty}</p>`;
    return;
  }
  const grid = document.createElement('div');
  grid.className = 'pm-gal__grid';
  grid.setAttribute('role', 'list');
  frame.appendChild(grid);

  const sized = await Promise.all(
    photos.map(async (p) => {
      let w = p.w;
      let h = p.h;
      if (!w || !h) {
        const dim = await loadImageSize(p.src);
        w = dim.w;
        h = dim.h;
      }
      return { src: p.src, w, h };
    }),
  );

  sized.forEach((p, i) => {
    const a = document.createElement('a');
    a.href = p.src;
    a.setAttribute('data-pswp-width', String(p.w));
    a.setAttribute('data-pswp-height', String(p.h));
    a.setAttribute('role', 'listitem');
    a.setAttribute('aria-label', `Фото ${i + 1} из ${sized.length}, открыть крупно`);
    const img = document.createElement('img');
    img.src = p.src;
    img.alt = '';
    img.loading = i === 0 ? 'eager' : 'lazy';
    a.appendChild(img);
    grid.appendChild(a);
  });

  let opening = false;
  grid.addEventListener(
    'click',
    async (e) => {
      const link = e.target.closest('a');
      if (!link || opening) return;
      e.preventDefault();
      opening = true;
      try {
        const lb = await ensureGalleryLightbox(grid);
        const index = [...grid.querySelectorAll('a')].indexOf(link);
        if (index >= 0) lb.loadAndOpen(index, { gallery: grid });
      } finally {
        opening = false;
      }
    },
    true,
  );
}

const PLYR_RU = {
  restart: 'Сначала',
  rewind: 'Назад на {seektime} с',
  play: 'Воспроизвести',
  pause: 'Пауза',
  fastForward: 'Вперёд на {seektime} с',
  seek: 'Перемотка',
  seekLabel: '{currentTime} из {duration}',
  played: 'Просмотрено',
  buffered: 'Буфер',
  currentTime: 'Текущее время',
  duration: 'Длительность',
  volume: 'Громкость',
  mute: 'Без звука',
  unmute: 'Со звуком',
  enableCaptions: 'Включить субтитры',
  disableCaptions: 'Выключить субтитры',
  download: 'Скачать',
  enterFullscreen: 'На весь экран',
  exitFullscreen: 'Выйти из полноэкранного режима',
  frameTitle: 'Плеер {title}',
  captions: 'Субтитры',
  settings: 'Настройки',
  pip: 'Картинка в картинке',
  menuBack: 'Назад',
  speed: 'Скорость',
  normal: 'Обычная',
  quality: 'Качество',
  loop: 'Повтор',
  start: 'Начало',
  end: 'Конец',
  all: 'Все',
  reset: 'Сброс',
  disabled: 'Выключено',
  enabled: 'Включено',
  advertisement: 'Реклама',
  qualityBadge: { 2160: '4K', 1440: 'HD', 1080: 'HD', 720: 'HD', 576: 'SD', 480: 'SD' },
};

let plyrCssLoaded = false;
let plyrCtor;

async function getPlyr() {
  if (plyrCtor) return plyrCtor;
  await import(new URL('plyr.min.js', VENDOR).href);
  plyrCtor = window.Plyr;
  if (!plyrCtor) throw new Error('Plyr not loaded');
  return plyrCtor;
}

function ensurePlyrCss() {
  if (plyrCssLoaded) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = new URL('plyr.css', VENDOR).href;
  document.head.appendChild(link);
  plyrCssLoaded = true;
}

async function initVideoPlayer(wrapId, src, emptyText) {
  const wrap = $(wrapId);
  if (!wrap) return;
  if (!src) {
    wrap.innerHTML = `<p class="pm-video__empty">${emptyText}</p>`;
    return;
  }
  const safe = src.replace(/"/g, '&quot;');
  wrap.innerHTML = `<video playsinline controls preload="metadata" src="${safe}"></video>`;
  const video = wrap.querySelector('video');
  if (!video) return;
  ensurePlyrCss();
  const Plyr = await getPlyr();
  new Plyr(video, {
    iconUrl: '../../common/vendor/plyr.svg',
    blankVideo: '',
    ads: { enabled: false },
    i18n: PLYR_RU,
  });
}

function loadMedia() {
  return fetch('media.json')
    .then((r) => (r.ok ? r.json() : EMPTY_MEDIA))
    .catch(() => EMPTY_MEDIA)
    .then(async (media) => {
      media = media || EMPTY_MEDIA;
      await renderPhotoGallery(
        $('pm-sec-room'),
        normalizePhotoList(media.foto_pomeshchenie),
        'Фото скоро',
      );
      await renderPhotoGallery(
        $('pm-sec-vg'),
        normalizePhotoList(media.foto_vhodnaya_gruppa),
        'Фото скоро',
      );
      await renderPhotoGallery($('pm-sec-vhod'), normalizePhotoList(media.foto_vhod), 'Фото скоро');
      const vIn = (media.video_vhod || media.video_ot_vhoda || '').trim();
      const vT = (media.video_tualet || media.video_do_tualetov || '').trim();
      await initVideoPlayer('pm-video-in', vIn, 'Видео скоро');
      await initVideoPlayer('pm-video-wc', vT, 'Видео скоро');
    });
}

function initHk() {
  const hk = $('pm-hk');
  if (!hk || !window.HK) return;
  const label = `${stubTitle()}${room.floor === 'p' ? ' (павильоны)' : ', 1 этаж'}`;
  window.HK.render(hk, room, {
    base: '../../',
    compact: false,
    roomLabel: label,
    rulesHref: '../../pravila/',
  });
}

fillHeader();
loadPlan();
loadMedia();
initHk();