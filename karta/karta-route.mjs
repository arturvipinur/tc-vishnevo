/**
 * Маршруты по коридорам 1 этажа (three-pathfinding). Точки входа/туалетов — route-points.json.
 */
import * as THREE from './vendor/three.module.min.js';
import { Pathfinding } from './vendor/three-pathfinding.esm.min.js';

const ZONE = 'floor1';
const GRID = 36;

let api = null;
let pathfinding = null;
let zoneReady = false;
let routePoints = { vhody: [], tualety: [] };
let activePath = null;
let toastEl = null;
let svgRouteEl = null;
let pendingRoute = null;

function parsePoints(str) {
  const nums = String(str).trim().split(/[\s,]+/).map(Number);
  const pts = [];
  for (let i = 0; i + 1 < nums.length; i += 2) pts.push([nums[i], nums[i + 1]]);
  return pts;
}

function pointInPoly(pt, poly) {
  const x = pt[0];
  const y = pt[1];
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const inter = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (inter) inside = !inside;
  }
  return inside;
}

function buildNavMeshFromSvg(svgText) {
  const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
  const bld = doc.querySelector('polygon.bld');
  if (!bld) return null;
  const bldPoly = parsePoints(bld.getAttribute('points'));
  const shops = [...doc.querySelectorAll('polygon.shop')].map((el) => parsePoints(el.getAttribute('points')));

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  bldPoly.forEach(([x, y]) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  });

  const walkable = new Set();
  const key = (ix, iy) => ix + ',' + iy;
  for (let x = minX; x <= maxX; x += GRID) {
    for (let y = minY; y <= maxY; y += GRID) {
      const p = [x, y];
      if (!pointInPoly(p, bldPoly)) continue;
      if (shops.some((sp) => pointInPoly(p, sp))) continue;
      walkable.add(key(Math.round(x / GRID), Math.round(y / GRID)));
    }
  }

  const positions = [];
  const idxMap = new Map();
  let vi = 0;
  function vtx(x, y) {
    const k = x + ',' + y;
    if (!idxMap.has(k)) {
      idxMap.set(k, vi);
      positions.push(x, 0, y);
      vi += 1;
    }
    return idxMap.get(k);
  }

  const indices = [];
  walkable.forEach((k) => {
    const [ix, iy] = k.split(',').map(Number);
    const c = walkable.has(key(ix, iy));
    const r = walkable.has(key(ix + 1, iy));
    const u = walkable.has(key(ix, iy + 1));
    const ru = walkable.has(key(ix + 1, iy + 1));
    if (!(c && (r || u))) return;
    const x0 = ix * GRID;
    const y0 = iy * GRID;
    const x1 = x0 + GRID;
    const y1 = y0 + GRID;
    if (c && r && ru) {
      const a = vtx(x0, y0);
      const b = vtx(x1, y0);
      const c2 = vtx(x1, y1);
      indices.push(a, b, c2);
    }
    if (c && u && ru) {
      const a = vtx(x0, y0);
      const b = vtx(x1, y1);
      const c2 = vtx(x0, y1);
      indices.push(a, b, c2);
    }
    if (c && r && u && !ru) {
      const a = vtx(x0, y0);
      const b = vtx(x1, y0);
      const c2 = vtx(x0, y1);
      indices.push(a, b, c2);
    }
  });

  if (indices.length < 3) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function ensureSvgRouteLayer() {
  const svg = document.querySelector('#kt-stage svg');
  if (!svg) return null;
  let g = svg.querySelector('#kt-route-layer');
  if (!g) {
    g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.id = 'kt-route-layer';
    g.setAttribute('pointer-events', 'none');
    const pl = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
    pl.id = 'kt-route-line';
    pl.setAttribute('fill', 'none');
    pl.setAttribute('stroke', '#e53935');
    pl.setAttribute('stroke-width', '10');
    pl.setAttribute('stroke-linecap', 'round');
    pl.setAttribute('stroke-linejoin', 'round');
    pl.setAttribute('opacity', '0.95');
    g.appendChild(pl);
    svg.appendChild(g);
  }
  return g.querySelector('#kt-route-line');
}

function showToast(msg) {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.id = 'kt-route-toast';
    toastEl.className = 'kt-route-toast';
    toastEl.setAttribute('role', 'status');
    document.querySelector('.kt-map')?.appendChild(toastEl);
  }
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(showToast.t);
  showToast.t = setTimeout(() => { toastEl.hidden = true; }, 4200);
}

function roomCentroid(roomId) {
  const el = document.getElementById('shop-' + roomId);
  if (!el || !api?.getShopWorldCenter) return null;
  return api.getShopWorldCenter(roomId);
}

function pickRoutePoint(kind, room) {
  const list = kind === 'wc' ? routePoints.tualety : routePoints.vhody;
  if (!list || !list.length) return null;
  const floor = room?.floor || '1';
  const cand = list.filter((p) => !p.floor || p.floor === floor || p.floor === 'all');
  if (!cand.length) return null;
  return cand[0];
}

function vec3FromSvg(x, y) {
  return new THREE.Vector3(x, 0, y);
}

function computePath(roomId, kind) {
  const room = api.getById(roomId);
  if (!room) return { error: 'no-room' };
  const dest = pickRoutePoint(kind, room);
  if (!dest || dest.x == null || dest.y == null) {
    return { error: 'no-point', message: 'Расположение входа/туалетов уточняется' };
  }
  if (!zoneReady || !pathfinding) {
    return { error: 'no-mesh', message: 'Маршрут по коридорам готовится. Попробуйте через несколько секунд.' };
  }
  const cen = roomCentroid(roomId);
  if (!cen) return { error: 'no-room' };
  const a = vec3FromSvg(dest.x, dest.y);
  const b = vec3FromSvg(cen.cx, cen.cy);
  const group = pathfinding.getGroup(ZONE, a);
  const path = pathfinding.findPath(a, b, ZONE, group);
  if (!path || path.length < 2) {
    const group2 = pathfinding.getGroup(ZONE, b);
    const path2 = pathfinding.findPath(a, b, ZONE, group2);
    if (!path2 || path2.length < 2) {
      return { error: 'no-path', message: 'Не удалось построить маршрут по коридорам. Уточните точки входа у владельца.' };
    }
    return { points: path2 };
  }
  return { points: path };
}

function draw2d(points) {
  svgRouteEl = ensureSvgRouteLayer();
  if (!svgRouteEl || !points?.length) return;
  const pts = points.map((p) => p.x + ',' + p.y).join(' ');
  svgRouteEl.setAttribute('points', pts);
  svgRouteEl.parentElement.hidden = false;
}

function clear2d() {
  const pl = document.querySelector('#kt-route-line');
  if (pl) pl.setAttribute('points', '');
  const wrap = document.getElementById('kt-route-bar');
  if (wrap) wrap.hidden = true;
}

export function clearRoute() {
  activePath = null;
  pendingRoute = null;
  clear2d();
  if (window.Karta3D?.setRoutePath) window.Karta3D.setRoutePath(null);
  const u = new URL(location.href);
  u.searchParams.delete('route');
  history.replaceState(history.state, '', u.pathname + u.search + u.hash);
}

export function showRoute(roomId, kind) {
  const res = computePath(roomId, kind);
  if (res.error) {
    clearRoute();
    showToast(res.message || 'Расположение входа/туалетов уточняется');
    return false;
  }
  activePath = { roomId, kind, points: res.points };
  draw2d(res.points);
  const bar = document.getElementById('kt-route-bar');
  if (bar) bar.hidden = false;
  if (window.Karta3D?.setRoutePath) window.Karta3D.setRoutePath(res.points);
  const u = new URL(location.href);
  u.searchParams.set('route', kind === 'wc' ? 'wc' : 'vhod');
  if (roomId) u.searchParams.set('popup', roomId);
  history.replaceState(history.state, '', u.pathname + u.search + u.hash);
  return true;
}

export function tryPendingRoute() {
  if (!pendingRoute || !api?.getSelected()) return;
  const { kind } = pendingRoute;
  const id = api.getSelected();
  pendingRoute = null;
  showRoute(id, kind);
}

export function queueRouteFromUrl(kind) {
  if (kind === 'vhod' || kind === 'wc') pendingRoute = { kind: kind === 'wc' ? 'wc' : 'vhod' };
}

export async function initKartaRoute(kartaApi) {
  api = kartaApi;
  pathfinding = new Pathfinding();
  try {
    const rp = await fetch('route-points.json').then((r) => r.json());
    routePoints = { vhody: rp.vhody || [], tualety: rp.tualety || [] };
  } catch (e) {
    routePoints = { vhody: [], tualety: [] };
  }
  const svgText = await fetch('plan-floor-1.svg').then((r) => r.text());
  const geo = buildNavMeshFromSvg(svgText);
  if (geo) {
    pathfinding.setZoneData(ZONE, Pathfinding.createZone(geo));
    zoneReady = true;
  }
  window.KartaRoute = { showRoute, clearRoute, queueRouteFromUrl, tryPendingRoute };
}