/**
 * 3D-режим карты ТЦ — отдельный модуль (Three.js r160, локальный vendor).
 */
import * as THREE from './vendor/three.module.min.js';
import { MapControls } from './vendor/MapControls.js';
import { Text, configureTextBuilder } from './vendor/troika-three-text.esm.min.js';

const TROIKA_VENDOR = new URL('./vendor/', import.meta.url).href;
configureTextBuilder({ unicodeFontsURL: TROIKA_VENDOR });
const LABEL_FONT = TROIKA_VENDOR + 'PTSans-Regular.ttf';

const COLORS = {
  free: 0xffffff,
  occupied: 0xf4d9b6,
  unknown: 0xeef0f3,
  selected: 0xffd54f,
  dim: 0x888888,
  edge: 0x3a404b,
  floor1: 0xe9ecf1,
  floorP: 0xc9cdd3,
  matchStroke: 0x2f88cf
};

const TRANS_MS = 600;
const TAP_MOVE_PX = 6;
/** Площадь полигона в координатах SVG (порог «микро-помещения», подпись в 3D) */
const MICRO_POLY_AREA = 3500;
const LABEL_SCALE_MIN = 0.72;

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) {
    return false;
  }
}

function parsePoints(str) {
  const nums = String(str).trim().split(/[\s,]+/).map(Number);
  const pts = [];
  for (let i = 0; i + 1 < nums.length; i += 2) pts.push(nums[i], nums[i + 1]);
  return pts;
}

function shopHeight(room, polyArea) {
  const num = room && room.number ? String(room.number) : '';
  if (/^1\d{2}$/.test(num) && polyArea < 8000) return 28;
  if (polyArea < 2500) return 34;
  return 50;
}

function labelText(room) {
  if (!room) return '';
  if (room.floor === 'p') {
    const t = room.label || room.number || '';
    return t.replace(/^Пом\.?\s*/i, '').replace(/^Отсек\s*/i, '').replace(/\s*\(.*$/, '').slice(0, 8);
  }
  return String(room.number || '');
}

function statusFromClass(cls) {
  if (cls.indexOf('is-occupied') >= 0) return 'occupied';
  if (cls.indexOf('is-unknown') >= 0) return 'unknown';
  return 'free';
}

function polyArea2d(pts) {
  let a = 0;
  const n = pts.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const x1 = pts[i * 2];
    const y1 = pts[i * 2 + 1];
    const x2 = pts[j * 2];
    const y2 = pts[j * 2 + 1];
    a += x1 * y2 - x2 * y1;
  }
  return Math.abs(a) / 2;
}

function centroid2d(pts) {
  let cx = 0;
  let cy = 0;
  const n = pts.length / 2;
  for (let i = 0; i < n; i++) {
    cx += pts[i * 2];
    cy += pts[i * 2 + 1];
  }
  return { x: cx / n, y: cy / n };
}

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

export function initKarta3D(opts) {
  const vp = opts.viewport;
  const stage = opts.stage;
  const api = opts.api;
  if (!hasWebGL()) return { supported: false };

  const btn2d = document.getElementById('kt-view-2d');
  const btn3d = document.getElementById('kt-view-3d');
  const btnReset = document.getElementById('kt-view-reset');
  if (btn3d) btn3d.hidden = false;

  const canvas = document.createElement('canvas');
  canvas.className = 'kt-canvas3d';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.touchAction = 'none';
  vp.appendChild(canvas);
  canvas.hidden = true;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0xe9ecf1, 1);

  const scene = new THREE.Scene();
  const hemi = new THREE.HemisphereLight(0xffffff, 0xa4acb6, 2.2);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xffffff, 1.0);
  dir.position.set(-300, 1000, 600);
  scene.add(dir);

  const camera = new THREE.PerspectiveCamera(45, 1, 1, 50000);
  const controls = new MapControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.screenSpacePanning = true;
  controls.zoomToCursor = true;
  controls.mouseButtons = {
    LEFT: THREE.MOUSE.ROTATE,
    MIDDLE: THREE.MOUSE.PAN,
    RIGHT: THREE.MOUSE.PAN
  };
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
  canvas.addEventListener('contextmenu', (e) => { if (active) e.preventDefault(); });
  controls.minPolarAngle = 0.05;
  controls.maxPolarAngle = (75 * Math.PI) / 180;
  controls.addEventListener('change', () => {
    needsRender = true;
    if (active && api.updateMapRoomBtn) api.updateMapRoomBtn();
  });

  function syncZoomLimits() {
    const d = fitDist();
    controls.minDistance = Math.max(60, d * 0.22);
    controls.maxDistance = Math.max(controls.minDistance + 100, d * 3.2);
    // Цель камеры — центр сцены (0,0,0) после сдвига root; помещения до ~½ диагонали плана.
    const planReach = Math.hypot(bounds.w, bounds.h) * 0.55;
    controls.maxTargetRadius = Math.max(floorKey === 'all' ? 1200 : 0, planReach, 1100);
  }

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const root = new THREE.Group();
  scene.add(root);

  let active = false;
  let building = null;
  let shopMeshes = new Map();
  let labelSprites = new Map();
  let routeLine = null;
  let bounds = { minX: 0, minY: 0, maxX: 1, maxY: 1, cx: 0, cy: 0, w: 1, h: 1 };
  let floorKey = '1';
  let heightAnim = 1;
  let transitionT = 0;
  let transStart = null; transStart = null;
  let transitioning = false;
  let transitionFrom3d = false;
  let selectedId = null;
  let liftAnim = 0;
  let needsRender = true;
  let raf = 0;
  let camStart = null;
  let camEnd = null;
  let ptrDown = null;
  let ptrMoved = 0;

  function svgY(z) {
    return -z;
  }

  function makeShapeFromPts(pts) {
    const shape = new THREE.Shape();
    shape.moveTo(pts[0], svgY(pts[1]));
    for (let i = 2; i < pts.length; i += 2) shape.lineTo(pts[i], svgY(pts[i + 1]));
    shape.closePath();
    return shape;
  }

  function fitBoundsFromPts(allPts) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    allPts.forEach((pts) => {
      for (let i = 0; i < pts.length; i += 2) {
        minX = Math.min(minX, pts[i]);
        maxX = Math.max(maxX, pts[i]);
        minY = Math.min(minY, pts[i + 1]);
        maxY = Math.max(maxY, pts[i + 1]);
      }
    });
    if (!isFinite(minX)) {
      minX = 0;
      minY = 0;
      maxX = 1000;
      maxY = 500;
    }
    bounds = {
      minX,
      minY,
      maxX,
      maxY,
      cx: (minX + maxX) / 2,
      cy: (minY + maxY) / 2,
      w: maxX - minX,
      h: maxY - minY
    };
  }

  function clearScene() {
    while (root.children.length) {
      const ch = root.children[0];
      root.remove(ch);
      ch.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
          else o.material.dispose();
        }
      });
    }
    shopMeshes.clear();
    labelSprites.forEach((rec) => {
      if (rec.mesh) {
        root.remove(rec.mesh);
        rec.mesh.dispose();
      }
    });
    labelSprites.clear();
  if (routeLine) {
      root.remove(routeLine);
      routeLine.geometry.dispose();
      routeLine.material.dispose();
      routeLine = null;
    }
    building = null;
  }

  function makeLabelText(text, compact) {
    const t = new Text();
    t.text = text;
    t.font = LABEL_FONT;
    t.fontSize = compact ? 11 : 13;
    t.fontWeight = 700;
    t.color = 0x3a404b;
    t.anchorX = 'center';
    t.anchorY = 'middle';
    t.outlineWidth = '8%';
    t.outlineColor = 0xffffff;
    t.outlineOpacity = 0.85;
    t.maxWidth = compact ? 48 : 72;
    t.sync();
    return t;
  }

  /** Микро-помещения: площадь полигона < MICRO_POLY_AREA — подпись только при наведении */
  function isMicroShopArea(area) {
    return area < MICRO_POLY_AREA;
  }

  function baseColor(mesh) {
    if (mesh.userData.selected) return COLORS.selected;
    if (mesh.userData.dimmed) return mesh.userData.baseColor;
    return mesh.userData.baseColor;
  }

  function applyMeshStyle(mesh) {
    const m = mesh.material;
    let c = baseColor(mesh);
    if (mesh.userData.dimmed && !mesh.userData.selected) m.opacity = 0.28;
    else m.opacity = 1;
    m.color.setHex(c);
    if (mesh.userData.matched && !mesh.userData.selected) {
      m.emissive.setHex(COLORS.matchStroke);
      m.emissiveIntensity = 0.22;
    } else {
      m.emissive.setHex(0x000000);
      m.emissiveIntensity = 0;
    }
    needsRender = true;
  }

  function addGenplanGround(gp) {
    const vb = [-3850, -2300, 6200, 7000];
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + vb.join(' ') + '" width="' + vb[2] + '" height="' + vb[3] + '">' + gp.innerHTML + '</svg>';
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    const img = new Image();
    img.onload = () => {
      const k = 0.6; // разрешение текстуры
      const cv = document.createElement('canvas');
      cv.width = Math.round(vb[2] * k); cv.height = Math.round(vb[3] * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      const geo = new THREE.PlaneGeometry(vb[2], vb[3]);
      geo.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex }));
      mesh.position.set(vb[0] + vb[2] / 2, 0, vb[1] + vb[3] / 2);
      root.add(mesh);
      needsRender = true;
    };
    img.src = url;
  }

  function rebuildFromSvg(svgText, floor) {
    clearScene();
    floorKey = floor;
    const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
    const shops = [...doc.querySelectorAll('polygon.shop')];
    const blds = [...doc.querySelectorAll('polygon.bld')];
    const allPts = [];
    shops.forEach((el) => allPts.push(parsePoints(el.getAttribute('points'))));
    blds.forEach((el) => allPts.push(parsePoints(el.getAttribute('points'))));
    fitBoundsFromPts(allPts);

    root.position.set(-bounds.cx, 0, -bounds.cy);

    // общий вид «Все»: подложка генплана лежит на земле, отдельное здание — невысокий блок
    const gp = floor === 'all' ? doc.querySelector('#genplan') : null;
    if (gp) {
      addGenplanGround(gp);
      gp.querySelectorAll('polygon[data-sep]').forEach((el) => {
        const pts = parsePoints(el.getAttribute('points'));
        const geo = new THREE.ExtrudeGeometry(makeShapeFromPts(pts), { depth: 42, bevelEnabled: false });
        geo.rotateX(-Math.PI / 2);
        const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0xECE8DC }));
        mesh.position.y = 0.2;
        root.add(mesh);
      });
    }

    blds.forEach((el) => {
      const pts = parsePoints(el.getAttribute('points'));
      const shape = makeShapeFromPts(pts);
      const g = new THREE.ShapeGeometry(shape);
      const col = floor === 'p' ? COLORS.floorP : COLORS.floor1;
      const mat = new THREE.MeshLambertMaterial({ color: col });
      const floorMesh = new THREE.Mesh(g, mat);
      floorMesh.rotation.x = -Math.PI / 2;
      floorMesh.position.y = 0.2;
      floorMesh.receiveShadow = false;
      root.add(floorMesh);
      building = floorMesh;
    });

    shops.forEach((el) => {
      const id = el.getAttribute('data-shop');
      const pts = parsePoints(el.getAttribute('points'));
      const area = polyArea2d(pts);
      const room = api.getById(id);
      const st = statusFromClass(el.getAttribute('class') || '');
      const fullH = shopHeight(room, area);
      const shape = makeShapeFromPts(pts);
      const geo = new THREE.ExtrudeGeometry(shape, { depth: fullH, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2);
      const col =
        st === 'occupied' ? COLORS.occupied : st === 'unknown' ? COLORS.unknown : COLORS.free;
      const mat = new THREE.MeshLambertMaterial({
        color: col,
        transparent: true,
        opacity: 1
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = 0.2;
      mesh.userData = {
        shopId: id,
        fullH,
        baseColor: col,
        status: st,
        selected: false,
        dimmed: false,
        matched: false
      };
      root.add(mesh);
      shopMeshes.set(id, mesh);

      const c = centroid2d(pts);
      const lbl = labelText(room) || id.split('-').pop();
      const compact = area < 8000;
      const txt = makeLabelText(lbl, compact);
      const isMicro = isMicroShopArea(area);
      if (isMicro) {
        txt.visible = false;
        mesh.userData.microLabel = lbl;
      }
      txt.position.set(c.x, fullH * heightAnim + 22, c.y);
      root.add(txt);
      labelSprites.set(id, { mesh: txt, fullH, micro: isMicro, label: lbl });
    });

    updateExtrudeHeights();
    applyHighlightState();
    if (selectedId) setSelectedVisual(selectedId, false);
    setupCamera(false);
    syncZoomLimits();
    if (active && !transitioning && camEnd && camEnd.pos) {
      controls.target.set(0, 0, 0);
      camera.position.copy(camEnd.pos);
      controls.update();
    }
    needsRender = true;
  }

  function updateExtrudeHeights() {
    shopMeshes.forEach((mesh, id) => {
      const h0 = mesh.userData.fullH * heightAnim;
      mesh.scale.y = Math.max(0.001, heightAnim);
      const lift = mesh.userData.selected ? liftAnim * 14 : 0;
      mesh.position.y = 0.2 + lift;
      const lbl = labelSprites.get(id);
      if (lbl && lbl.mesh) {
        lbl.mesh.position.y = h0 + 18 + lift;
      }
    });
    needsRender = true;
  }

  // павильоны на узком (вертикальном) экране: поворачиваем вид на 90°, чтобы полоса шла вдоль высоты
  function sideView() {
    return floorKey === 'p' && camera.aspect < 0.9;
  }
  function fitDist() {
    const t = Math.tan((camera.fov * Math.PI) / 360);
    const a = camera.aspect || 1;
    const visW = Math.max(0.35, visFracW);
    if (sideView()) {
      // длинная сторона полосы (w) идёт по высоте экрана, короткая (h) — по ширине
      return Math.max((bounds.w * 0.62) / t, (bounds.h * 1.6) / (t * a)) * 1.05;
    }
    return Math.max((bounds.h * 0.75) / t, (bounds.w * 0.56) / (t * a * visW)) * 1.05 * (floorKey === 'all' ? 1.7 : 1);
  }

  // общий вид «Все»: центр территории генплана относительно центра зданий
  function homeTgt() {
    return floorKey === 'all' ? new THREE.Vector3(-175, 0, 920) : new THREE.Vector3(0, 0, 0);
  }
  function setupCamera() {
    if (active) applyViewInsets();
    const tilt = (50 * Math.PI) / 180;
    const dist = fitDist();
    const topPos = new THREE.Vector3(0, dist * 1.05, 0.001);
    const tiltPos = sideView()
      ? new THREE.Vector3(dist * Math.cos(tilt), dist * Math.sin(tilt), 0)
      : new THREE.Vector3(0, dist * Math.sin(tilt), dist * Math.cos(tilt));
    const ht = homeTgt();
    controls.target.copy(ht);
    camEnd = { pos: tiltPos.clone().add(ht), top: topPos.clone().add(ht) };
    controls.update();
  }

  let viewOffX = 0;
  let viewOffY = 0;
  let visFracW = 1;
  let visFracH = 1;
  let vpW = 1;
  function applyViewInsets() {
    const r = vp.getBoundingClientRect();
    const w = Math.max(1, r.width);
    const h = Math.max(1, r.height);
    viewOffX = 0;
    viewOffY = 0;
    visFracW = 1;
    visFracH = 1;
    if (api.getVisibleMapRect) {
      const vr = api.getVisibleMapRect();
      viewOffX = vr.centerX - vr.vpW / 2;
      viewOffY = vr.centerY - vr.vpH / 2;
      visFracW = Math.max(0.28, vr.width / vr.vpW);
      visFracH = Math.max(0.28, vr.height / vr.vpH);
    }
    if (viewOffX || viewOffY) camera.setViewOffset(w, h, -viewOffX, -viewOffY, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  function resize() {
    const r = vp.getBoundingClientRect();
    const w = Math.max(1, r.width);
    const h = Math.max(1, r.height);
    vpW = w;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    applyViewInsets();
    if (active) syncZoomLimits();
    needsRender = true;
  }

  function setViewUrl(on) {
    if (!window.history || !history.replaceState) return;
    const u = new URL(location.href);
    if (on) u.searchParams.set('view', '3d');
    else u.searchParams.delete('view');
    history.replaceState(history.state, '', u.pathname + u.search + u.hash);
  }

  function setActive(on, skipAnim) {
    if (on === active && !transitioning) return;
    if (on) {
      active = true;
      api.set3d(true);
      canvas.hidden = false;
      stage.classList.add('kt-stage--hidden');
      vp.classList.add('kt-viewport--3d');
      btn2d && btn2d.setAttribute('aria-pressed', 'false');
      btn3d && btn3d.setAttribute('aria-pressed', 'true');
      if (btnReset) btnReset.hidden = false;
      setViewUrl(true);
      const svgText = api.getSvgText(api.getFloor());
      if (svgText) rebuildFromSvg(svgText, api.getFloor());
      resize();
      heightAnim = 0;
      transitioning = !skipAnim;
      transitionFrom3d = false;
      transitionT = 0; transStart = null;
      setupCamera();
      camera.position.copy(camEnd.top || new THREE.Vector3(0, Math.max(bounds.w, bounds.h) * 1.2, 0.001));
      controls.update();
      selectedId = api.getSelected();
      if (selectedId) setSelectedVisual(selectedId, false);
      if (skipAnim) {
        heightAnim = 1;
        transitioning = false;
        updateExtrudeHeights();
        camera.position.copy(camEnd.pos);
        controls.update();
      }
    } else {
      api.set3d(false);
      btn2d && btn2d.setAttribute('aria-pressed', 'true');
      btn3d && btn3d.setAttribute('aria-pressed', 'false');
      if (btnReset) btnReset.hidden = true;
      setViewUrl(false);
      if (skipAnim) {
        active = false;
        canvas.hidden = true;
        stage.classList.remove('kt-stage--hidden');
        vp.classList.remove('kt-viewport--3d');
        transitioning = false;
        heightAnim = 0;
      } else {
        transitioning = true;
        transitionFrom3d = true;
        transitionT = 0; transStart = null;
        heightAnim = 1;
        camEnd = {
          pos: camera.position.clone(),
          top: new THREE.Vector3(0, fitDist() * 1.05, 0.001)
        };
      }
    }
    needsRender = true;
  }

  let camTweenId = 0;
  let focusGen = 0;
  let pendingFocusId = null;
  function panByScreenPixels(dx, dy) {
    const el = canvas;
    const dist = camera.position.distanceTo(controls.target);
    const t = Math.tan((camera.fov * Math.PI) / 360);
    const h = Math.max(1, el.clientHeight);
    const scale = (2 * dist * t) / h;
    const pan = new THREE.Vector3(-dx * scale, -dy * scale, 0);
    pan.applyQuaternion(camera.quaternion);
    controls.target.add(pan);
    camera.position.add(pan);
    controls.update();
    needsRender = true;
  }

  function alignFocusToVisible(id, attempt, done) {
    const m = measureRoomCenter3d(id);
    if (!m || attempt > 24) {
      if (done) done();
      return;
    }
    if (Math.abs(m.dx) <= 10 && Math.abs(m.dy) <= 10) {
      if (done) done();
      return;
    }
    const k = 0.88;
    const maxStep = 72;
    const pdx = Math.max(-maxStep, Math.min(maxStep, m.dx * k));
    const pdy = Math.max(-maxStep, Math.min(maxStep, m.dy * k));
    if (Math.abs(pdx) < 0.5 && Math.abs(pdy) < 0.5) {
      if (done) done();
      return;
    }
    panByScreenPixels(pdx, pdy);
    requestAnimationFrame(() => alignFocusToVisible(id, attempt + 1, done));
  }

  function tweenCam(toPos, toTarget, dur, onDone) {
    const fromPos = camera.position.clone();
    const fromTgt = controls.target.clone();
    const my = ++camTweenId;
    const t0 = performance.now();
    const tick = () => {
      if (my !== camTweenId) return;
      const t = Math.min(1, (performance.now() - t0) / (dur || TRANS_MS));
      const e = easeInOut(t);
      camera.position.lerpVectors(fromPos, toPos, e);
      controls.target.lerpVectors(fromTgt, toTarget, e);
      controls.update();
      needsRender = true;
      if (t < 1) requestAnimationFrame(tick);
      else if (onDone) onDone();
    };
    requestAnimationFrame(tick);
  }

  function resetView() {
    const tilt = (50 * Math.PI) / 180;
    const dist = fitDist();
    const tiltPos = sideView()
      ? new THREE.Vector3(dist * Math.cos(tilt), dist * Math.sin(tilt), 0)
      : new THREE.Vector3(0, dist * Math.sin(tilt), dist * Math.cos(tilt));
    tweenCam(tiltPos.add(homeTgt()), homeTgt());
  }

  function setSelectedVisual(id, animateLift) {
    shopMeshes.forEach((mesh, sid) => {
      const sel = sid === id;
      mesh.userData.selected = sel;
      applyMeshStyle(mesh);
    });
    selectedId = id;
    if (animateLift !== false) {
      liftAnim = 0;
      const t0 = performance.now();
      const run = () => {
        const t = Math.min(1, (performance.now() - t0) / 280);
        liftAnim = easeInOut(t);
        updateExtrudeHeights();
        if (t < 1) requestAnimationFrame(run);
      };
      requestAnimationFrame(run);
    } else {
      liftAnim = id ? 1 : 0;
      updateExtrudeHeights();
    }
  }

  function applyHighlightState() {
    const activeFilter = api.isHighlightActive();
    shopMeshes.forEach((mesh, id) => {
      const room = api.getById(id);
      const ok = room && api.matches(room);
      mesh.userData.dimmed = activeFilter && !ok;
      mesh.userData.matched = activeFilter && !!ok;
      applyMeshStyle(mesh);
    });
  }

  function centerAll() {
    if (!active || transitioning) return;
    const dir = camera.position.clone().sub(controls.target);
    if (dir.lengthSq() < 1) dir.set(0, 1, 1);
    dir.normalize().multiplyScalar(fitDist());
    tweenCam(dir, homeTgt());
  }

  /** Центр помещения в мировых XZ сцены (root сдвинут на −bounds.cx / −bounds.cy). */
  function shopFootWorldXZ(id, mesh) {
    if (api.getShopWorldCenter && floorKey !== 'all') {
      const wm = api.getShopWorldCenter(id);
      if (wm) return new THREE.Vector3(wm.cx - bounds.cx, 0, wm.cy - bounds.cy);
    }
    mesh.geometry.computeBoundingBox();
    const center = new THREE.Vector3();
    mesh.geometry.boundingBox.getCenter(center);
    mesh.localToWorld(center);
    return new THREE.Vector3(center.x, 0, center.z);
  }

  function shopWorldProjectPoint(id, mesh) {
    const xz = shopFootWorldXZ(id, mesh);
    mesh.geometry.computeBoundingBox();
    const local = new THREE.Vector3();
    mesh.geometry.boundingBox.getCenter(local);
    const hPt = local.clone();
    mesh.localToWorld(hPt);
    return new THREE.Vector3(xz.x, hPt.y, xz.z);
  }

  let focusShopTimer = 0;
  function focusShop(id) {
    if (!id) return;
    if (transitioning) {
      pendingFocusId = id;
      return;
    }
    pendingFocusId = null;
    clearTimeout(focusShopTimer);
    focusShopTimer = setTimeout(() => focusShopNow(id), 64);
  }
  function focusShopNow(id) {
    const mesh = shopMeshes.get(id);
    if (!mesh || !active || transitioning) return;
    const myGen = ++focusGen;
    applyViewInsets();
    const target = shopFootWorldXZ(id, mesh);
    mesh.geometry.computeBoundingBox();
    const size = new THREE.Vector3();
    mesh.geometry.boundingBox.getSize(size);
    const wm = api.getShopWorldCenter && floorKey !== 'all' ? api.getShopWorldCenter(id) : null;
    const meshSpan = wm
      ? Math.max(wm.w || 1, wm.h || 1)
      : Math.max(size.x, size.z) * Math.max(mesh.scale.x, mesh.scale.z, 1);
    const frac = 0.42;
    const t = Math.tan((camera.fov * Math.PI) / 360);
    const visScale = Math.min(visFracW, visFracH);
    let wantDist = meshSpan / (frac * 2 * t * Math.max(0.35, visScale));
    if (!Number.isFinite(wantDist) || wantDist < 1) wantDist = fitDist() * 0.55;
    const dist = Math.max(fitDist() * 0.28, Math.min(wantDist, fitDist() * 1.05));
    const dir = camera.position.clone().sub(controls.target);
    if (dir.lengthSq() < 1) dir.set(0, 1, 1);
    dir.normalize().multiplyScalar(dist);
    tweenCam(target.clone().add(dir), target, 500, () => {
      if (myGen !== focusGen) return;
      applyViewInsets();
      requestAnimationFrame(() => {
        if (myGen !== focusGen) return;
        alignFocusToVisible(id, 0);
      });
    });
  }

  function projectMeshToViewport(v3) {
    const p = v3.clone().project(camera);
    const cr = canvas.getBoundingClientRect();
    const vr = vp.getBoundingClientRect();
    return {
      x: (p.x * 0.5 + 0.5) * cr.width + (cr.left - vr.left),
      y: (-p.y * 0.5 + 0.5) * cr.height + (cr.top - vr.top)
    };
  }

  /** Центр верхней грани (крыши) помещения в координатах #kt-viewport. */
  function measureRoomRoofCenter3d(id) {
    const mesh = shopMeshes.get(id);
    if (!mesh || !active) return null;
    mesh.updateWorldMatrix(true, false);
    mesh.geometry.computeBoundingBox();
    const bb = mesh.geometry.boundingBox;
    if (!bb) return null;
    const lx = (bb.min.x + bb.max.x) * 0.5;
    const lz = (bb.min.z + bb.max.z) * 0.5;
    const localTop = new THREE.Vector3(lx, bb.max.y, lz);
    const worldTop = localTop.applyMatrix4(mesh.matrixWorld);
    if (api.getShopWorldCenter && floorKey !== 'all') {
      const foot = shopFootWorldXZ(id, mesh);
      worldTop.x = foot.x;
      worldTop.z = foot.z;
    }
    return projectMeshToViewport(worldTop);
  }

  function measureRoomScreenBox3d(id) {
    const mesh = shopMeshes.get(id);
    if (!mesh || !active) return null;
    mesh.updateWorldMatrix(true, false);
    mesh.geometry.computeBoundingBox();
    const bb = mesh.geometry.boundingBox;
    if (!bb) return measureRoomCenter3d(id);
    const corners = [
      new THREE.Vector3(bb.min.x, bb.max.y, bb.min.z),
      new THREE.Vector3(bb.max.x, bb.max.y, bb.min.z),
      new THREE.Vector3(bb.max.x, bb.max.y, bb.max.z),
      new THREE.Vector3(bb.min.x, bb.max.y, bb.max.z)
    ];
    const scr = corners.map((c) => {
      const w = c.clone().applyMatrix4(mesh.matrixWorld);
      return projectMeshToViewport(w);
    });
    let minX = scr[0].x, maxX = scr[0].x, minY = scr[0].y, maxY = scr[0].y;
    for (let i = 1; i < scr.length; i++) {
      minX = Math.min(minX, scr[i].x);
      maxX = Math.max(maxX, scr[i].x);
      minY = Math.min(minY, scr[i].y);
      maxY = Math.max(maxY, scr[i].y);
    }
    const roof = measureRoomRoofCenter3d(id);
    const cx = roof ? roof.x : (minX + maxX) / 2;
    const cy = roof ? roof.y : (minY + maxY) / 2;
    return {
      cx, cy, minX, minY, maxX, maxY,
      halfW: Math.max(6, (maxX - minX) / 2),
      halfH: Math.max(5, (maxY - minY) / 2)
    };
  }

  function measureRoomCenter3d(id) {
    const box = measureRoomScreenBox3d(id);
    if (!box) return null;
    const vr = api.getVisibleMapRect ? api.getVisibleMapRect() : { centerX: vp.getBoundingClientRect().width / 2, centerY: vp.getBoundingClientRect().height / 2 };
    return {
      roomX: box.cx, roomY: box.cy, visX: vr.centerX, visY: vr.centerY,
      dx: box.cx - vr.centerX, dy: box.cy - vr.centerY,
      halfW: box.halfW, halfH: box.halfH
    };
  }

  /** Центр плана в видимой области: на 1/П — origin сцены, на «Все» — homeTgt(). */
  function measureSceneCenter3d() {
    if (!active) return null;
    const pt = projectMeshToViewport(homeTgt());
    const vr = api.getVisibleMapRect ? api.getVisibleMapRect() : { centerX: vp.getBoundingClientRect().width / 2, centerY: vp.getBoundingClientRect().height / 2 };
    return {
      sceneX: pt.x, sceneY: pt.y, visX: vr.centerX, visY: vr.centerY,
      dx: pt.x - vr.centerX, dy: pt.y - vr.centerY
    };
  }

  function pickShop(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    pointer.x = ((clientX - r.left) / r.width) * 2 - 1;
    pointer.y = -((clientY - r.top) / r.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects([...shopMeshes.values()], false);
    if (!hits.length) return null;
    let o = hits[0].object;
    while (o && !o.userData.shopId) o = o.parent;
    return o && o.userData.shopId ? o.userData.shopId : null;
  }

  const tip3d = document.getElementById('kt-tip');
  let hoverShopId = null;

  function show3dTip(id, e) {
    if (!tip3d || !id) return;
    const room = api.getById(id);
    const mesh = shopMeshes.get(id);
    const lbl = (mesh && mesh.userData.microLabel) || (room && labelText(room)) || id.split('-').pop();
    tip3d.textContent = room ? (room.tenant ? room.tenant + ' · №' + room.number : 'Помещение ' + room.number) : lbl;
    if (mesh && mesh.userData.microLabel) tip3d.textContent = 'Помещение ' + (room && room.number ? room.number : lbl);
    const mb = mapBox3d.getBoundingClientRect();
    tip3d.style.left = (e.clientX - mb.left) + 'px';
    tip3d.style.top = (e.clientY - mb.top - 14) + 'px';
    tip3d.hidden = false;
  }
  function hide3dTip() {
    if (tip3d) tip3d.hidden = true;
    hoverShopId = null;
  }
  const mapBox3d = vp;

  canvas.addEventListener('pointerdown', (e) => {
    if (!active) return;
    ptrDown = { x: e.clientX, y: e.clientY };
    ptrMoved = 0;
    hide3dTip();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (ptrDown) {
      ptrMoved += Math.abs(e.clientX - ptrDown.x) + Math.abs(e.clientY - ptrDown.y);
      return;
    }
    if (!active || transitioning) return;
    const id = pickShop(e.clientX, e.clientY);
    if (!id) {
      hide3dTip();
      return;
    }
  const mesh = shopMeshes.get(id);
    const rec = labelSprites.get(id);
    if ((mesh && mesh.userData.microLabel) || (rec && rec.micro)) {
      if (hoverShopId !== id) hoverShopId = id;
      show3dTip(id, e);
    } else if (hoverShopId) hide3dTip();
  });
  canvas.addEventListener('pointerleave', hide3dTip);
  canvas.addEventListener('pointerup', (e) => {
    if (!active || !ptrDown) return;
    if (ptrMoved < TAP_MOVE_PX) {
      const id = pickShop(e.clientX, e.clientY);
      if (id) api.selectShop(id, { zoom: true, url: true, anim: true });
    }
    ptrDown = null;
  });

  function loop() {
    raf = requestAnimationFrame(loop);
    let dirty = false;
    if (transitioning) {
      const now = performance.now();
      if (transStart === null) transStart = now;
      const t = Math.min(1, (now - transStart) / TRANS_MS);
      const e = easeInOut(t);
      if (!transitionFrom3d && active) {
        heightAnim = e;
        updateExtrudeHeights();
        if (camEnd && camEnd.pos) {
          const top = camEnd.top || new THREE.Vector3(0, Math.max(bounds.w, bounds.h) * 1.2, 0);
          camera.position.lerpVectors(top, camEnd.pos, e);
          controls.update();
        }
      } else if (transitionFrom3d) {
        heightAnim = 1 - e;
        updateExtrudeHeights();
        if (camEnd && camEnd.top) {
          camera.position.lerpVectors(camEnd.pos || camera.position, camEnd.top, e);
          controls.update();
        }
        if (t >= 1) {
          transitioning = false;
          transitionFrom3d = false;
          active = false;
          canvas.hidden = true;
          stage.classList.remove('kt-stage--hidden');
          vp.classList.remove('kt-viewport--3d');
        }
      }
      if (t >= 1 && active && !transitionFrom3d) {
        transitioning = false;
        const pid = pendingFocusId || api.getSelected();
        pendingFocusId = null;
        if (pid) {
          applyViewInsets();
          requestAnimationFrame(() => focusShop(pid));
        }
      }
      dirty = true;
    }
    if (controls.enabled) controls.update();
    if (active && api.updateMapRoomBtn) api.updateMapRoomBtn();
    if (needsRender || dirty) {
      renderer.render(scene, camera);
      needsRender = false;
    }
  }

  function setRoutePath(points) {
    if (routeLine) {
      root.remove(routeLine);
      routeLine.geometry.dispose();
      routeLine.material.dispose();
      routeLine = null;
    }
    if (!points || points.length < 2 || !active) return;
    const verts = [];
    points.forEach((p) => {
      verts.push(p.x - bounds.cx, 8 + heightAnim * 12, p.y - bounds.cy);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    routeLine = new THREE.Line(
      geo,
      new THREE.LineBasicMaterial({ color: 0xe53935, linewidth: 3, depthTest: false })
    );
    routeLine.renderOrder = 999;
    root.add(routeLine);
    needsRender = true;
  }

  window.Karta3D = {
    setActive,
    rebuildFromSvg,
    setSelectedVisual,
    applyHighlightState,
    focusShop,
    centerAll,
    syncViewportInsets: applyViewInsets,
    measureRoomCenter: measureRoomCenter3d,
    measureSceneCenter: measureSceneCenter3d,
    measureRoomScreenBox: measureRoomScreenBox3d,
    measureRoomRoofCenter: measureRoomRoofCenter3d,
    setRoutePath,
    isActive: () => active,
    getView: () => ({
      transitioning,
      heightAnim,
      az: controls.getAzimuthalAngle(),
      polar: controls.getPolarAngle(),
      dist: camera.position.distanceTo(controls.target),
      tgt: [controls.target.x, controls.target.y, controls.target.z]
    }),
  };

  btn2d && (btn2d.onclick = () => setActive(false));
  btn3d && (btn3d.onclick = () => setActive(true));
  btnReset && (btnReset.onclick = () => resetView());

  window.addEventListener('resize', resize);
  // кнопки +/−/↻/С в 3D управляют камерой (перехват до обработчиков 2D)
  window.addEventListener('click', (e) => {
    if (!active || transitioning) return;
    const b = e.target && e.target.closest ? e.target.closest('#kt-zoom-in,#kt-zoom-out,#kt-rotate,#kt-north') : null;
    if (!b) return;
    e.stopPropagation();
    e.preventDefault();
    const tgt = controls.target.clone();
    const off = camera.position.clone().sub(tgt);
    if (b.id === 'kt-zoom-in' || b.id === 'kt-zoom-out') {
      const k = b.id === 'kt-zoom-in' ? 1 / 1.4 : 1.4;
      const len = Math.min(Math.max(off.length() * k, 80), fitDist() * 3);
      tweenCam(tgt.clone().add(off.setLength(len)), tgt, 300);
    } else if (b.id === 'kt-rotate') {
      off.applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
      tweenCam(tgt.clone().add(off), tgt, 450);
    } else {
      resetView();
    }
  }, true);
  const sideBtn = document.getElementById('kt-side-toggle');
  if (sideBtn) sideBtn.addEventListener('click', () => { setTimeout(resize, 50); setTimeout(resize, 400); });
  resize();
  loop();

  const qs = new URLSearchParams(location.search);
  if (qs.get('view') === '3d') {
    setTimeout(() => {
      setActive(true);
      const rid = api.getSelected();
      if (rid) {
        api.selectShop(rid, { zoom: true, url: false, anim: true });
      }
    }, 80);
  }

  return { supported: true, setActive };
}

function bootKarta3D() {
  const api = window.KartaAPI;
  if (!api || !api.ready) {
    window.addEventListener('karta:ready', bootKarta3D, { once: true });
    return;
  }
  initKarta3D({
    viewport: document.getElementById('kt-viewport'),
    stage: document.getElementById('kt-stage'),
    api
  });
}

bootKarta3D();