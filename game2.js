// ===== Perlanggaran, mercu tanda, NPC dan kokpit =====
let solids = [], streets = [], cacheAt = null, cacheTime = 0, cockpit = false, people = [], npcTime = 0;
const mx = 111320 * Math.cos(3.15 * Math.PI / 180), my = 110574;
const metres = (a, b) => Math.hypot((a[0]-b[0])*mx, (a[1]-b[1])*my);
const move = (p, deg, d) => [p[0] + d*Math.sin(deg*Math.PI/180)/mx, p[1] + d*Math.cos(deg*Math.PI/180)/my];

// Data berdekatan, berfungsi walaupun titik di luar skrin
function refreshCache() {
  if (cacheAt && metres(pos, cacheAt) < 40 && Date.now() - cacheTime < 3000) return;
  cacheAt = pos; cacheTime = Date.now(); solids = []; streets = [];
  const src = l => l === 'building' ? map.querySourceFeatures(B.source, {sourceLayer: 'building'})
    : map.querySourceFeatures('openmaptiles', {sourceLayer: l});
  for (const f of src('building')) {
    if ((f.properties.min_height || f.properties.render_min_height) > 0) continue;
    const g = f.geometry;
    for (const poly of g.type === 'Polygon' ? [g.coordinates] : g.coordinates)
      if (poly[0].some(p => metres(p, pos) < 200)) solids.push(poly);
  }
  for (const f of src('transportation')) {
    const c = f.properties.class, g = f.geometry;
    if (!['motorway','trunk','primary','secondary','tertiary','minor','service','path'].includes(c) || f.properties.brunnel === 'tunnel') continue;
    for (const l of g.type === 'LineString' ? [g.coordinates] : g.coordinates)
      for (let i = 1; i < l.length; i++)
        if (metres(l[i], pos) < 150) streets.push({a: l[i-1], b: l[i], c, o: f.properties.oneway});
  }
}
function segDist(p, s) {
  const ax = (s.a[0]-p[0])*mx, ay = (s.a[1]-p[1])*my, dx = (s.b[0]-s.a[0])*mx, dy = (s.b[1]-s.a[1])*my;
  const t = Math.max(0, Math.min(1, -(ax*dx + ay*dy) / (dx*dx + dy*dy || 1)));
  return Math.hypot(ax + t*dx, ay + t*dy);
}
function inside(p, ring) {
  let r = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1]) + a[0]) r = !r;
  }
  return r;
}
function hit(p) {
  refreshCache();
  if (streets.some(s => s.c !== 'path' && segDist(p, s) < 4)) return false;
  return solids.some(poly => inside(p, poly[0]) && !poly.slice(1).some(h => inside(p, h)));
}

const shape = (at, r, sides, base, top, color) => {
  const ring = [];
  for (let i = 0; i <= sides; i++) ring.push(move(at, 45 + 360*i/sides, r));
  return {type:'Feature', properties:{base, top, color}, geometry:{type:'Polygon', coordinates:[ring]}};
};
const extrude = (id, features) => {
  map.addSource(id, {type:'geojson', data:{type:'FeatureCollection', features}});
  map.addLayer({id, type:'fill-extrusion', source:id, paint:{'fill-extrusion-color':['get','color'],
    'fill-extrusion-base':['get','base'], 'fill-extrusion-height':['get','top']}});
};

// NPC berjalan di kaki lima dan laluan pejalan kaki sebenar
function updatePeople(dt) {
  refreshCache();
  people = people.filter(n => metres(n.p, pos) < 140);
  for (let tries = 0; people.length < 35 && tries < 10 && streets.length; tries++) {
    const s = streets[Math.random()*streets.length | 0];
    if (s.c === 'motorway' || s.c === 'trunk') continue;
    const dir = Math.atan2((s.b[0]-s.a[0])*mx, (s.b[1]-s.a[1])*my) * 180 / Math.PI;
    const side = s.c === 'path' ? 0.5 : ({primary:12, secondary:10, tertiary:8, minor:6.5}[s.c] || 4)/2 + 1.5;
    const len = metres(s.a, s.b), at = Math.random()*len;
    const start = move(s.a, dir + 90, Math.random() < 0.5 ? side : -side);
    const n = {start, dir, len, at, step: 1.2, p: move(start, dir, at),
      shirt: ['#e53935','#1e88e5','#43a047','#fdd835','#8e24aa','#ffffff'][Math.random()*6 | 0]};
    if (metres(n.p, pos) < 140) people.push(n);
  }
  const out = [];
  for (const n of people) {
    n.at += n.step * dt;
    if (n.at < 0 || n.at > n.len) { n.step *= -1; n.at = Math.max(0, Math.min(n.len, n.at)); }
    const q = move(n.start, n.dir, n.at);
    if (metres(q, pos) > 2.5) n.p = q; else n.at -= n.step * dt;
    out.push(shape(n.p, 0.22, 4, 0, 0.85, '#263238'), shape(n.p, 0.35, 4, 0.85, 1.5, n.shirt),
             shape(n.p, 0.2, 8, 1.5, 1.8, '#c68642'));
  }
  updateTraffic(dt, out);
  map.getSource('npc').setData({type:'FeatureCollection', features: out});
}

function setCockpit(on) {
  if (on) setFree(false);
  cockpit = on; cam.yaw = 0;
  $('free').classList.toggle('on', on); $('dash').style.display = on ? 'block' : 'none';
  map.setLayoutProperty('car', 'visibility', on ? 'none' : 'visible');
}
// Mata pemandu 1.5 m dari jalan
function cockpitView() {
  const pitch = 85, rad = pitch*Math.PI/180, dist = 1.5*innerHeight;
  const mpp = 1.5 / (dist*Math.cos(rad)), zoom = 18 + Math.log2(0.298 / mpp);
  map.jumpTo({center: move(move(pos, heading, 0.3), heading + cam.yaw, 1.5*Math.tan(rad)),
    bearing: heading + cam.yaw, pitch, zoom, padding: {top: innerHeight*0.2}});
  $('wheel').style.transform = `rotate(${((key.R?1:0) - (key.L?1:0)) * 70}deg)`;
}


function loop(t) {
  const dt = Math.min((t - last) / 1000, 0.05); last = t;
  if (ready && t - npcTime > 66) { updatePeople(Math.min((t - npcTime)/1000, 0.2)); npcTime = t; }
  if (ready && !free) {
    if (key.G) v += 9 * dt;                       // minyak
    if (key.B) v -= (v > 0 ? 20 : 5) * dt;        // brek / undur
    if (!key.G && !key.B) v *= 1 - 0.8 * dt;      // geseran
    v = Math.max(-6, Math.min(33, v));            // had ~120 km/j
    const steer = (key.R ? 1 : 0) - (key.L ? 1 : 0);
    const turn = steer * Math.min(Math.abs(v) / 6, 1) * 60 * Math.sign(v) * dt;
    heading = (heading + turn + 360) % 360;
    if (Math.abs(v) > 0.1) {
      const d = v * dt, nose = v > 0 ? 2.4 : -2.4;
      if (hit(offset(nose + d, 0)) && !hit(offset(nose, 0))) v = -v * 0.25;  // langgar
      else if (blocked(Math.sign(v))) v = 0;  // berhenti untuk pejalan kaki
      else pos = offset(d, 0);
    }
    draw();
    $('speed').textContent = Math.round(Math.abs(v) * 3.6) + ' km/j';
  }
  requestAnimationFrame(loop);
}

// ===== Kamera =====
const cam = {yaw: 0, pitch: 68, zoom: 18.8};
let free = false;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function setFree(on) {
  if (free === on) return;
  if (on && cockpit) setCockpit(false);
  free = on; v = 0;
  $('speed').textContent = '0 km/j';
  $('free').classList.toggle('on', on);
  for (const id in key) { key[id] = false; $(id).classList.remove('on'); $(id).hidden = on; }
  if (on) map.jumpTo({center: pos, zoom: 16.5, pitch: 60, padding: {top: 0}});
}
function zoomBy(d) {
  if (free) map.jumpTo({zoom: clamp(map.getZoom() + d, 15, 19.5)});
  else cam.zoom = clamp(cam.zoom + d, 16.5, 20);
}
function turnBy(deg, tilt) {
  if (free) map.jumpTo({bearing: map.getBearing() + deg, pitch: clamp(map.getPitch() + tilt, 0, 75)});
  else { cam.yaw = (cam.yaw + deg) % 360; cam.pitch = clamp(cam.pitch + tilt, 30, 75); }
}

// Gerak isyarat pada peta: 1 jari pusing/alih, 2 jari zoom dan pusing
const fingers = new Map(), area = $('map');
area.onpointerdown = e => {
  area.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, {x: e.clientX, y: e.clientY});
};
area.onpointerup = area.onpointercancel = area.onlostpointercapture = e => fingers.delete(e.pointerId);
area.onpointermove = e => {
  const f = fingers.get(e.pointerId);
  if (!f || !ready) return;
  const two = () => {
    const [a, b] = [...fingers.values()];
    return {d: Math.hypot(b.x-a.x, b.y-a.y), a: Math.atan2(b.y-a.y, b.x-a.x) * 180 / Math.PI, y: (a.y+b.y)/2};
  };
  const old = {x: f.x, y: f.y}, p = fingers.size === 2 ? two() : null;
  f.x = e.clientX; f.y = e.clientY;
  const dx = f.x - old.x, dy = f.y - old.y;
  if (p) {
    const n = two();
    if (p.d > 10 && n.d > 10) zoomBy(Math.log2(n.d / p.d));
    turnBy(-((n.a - p.a + 540) % 360 - 180), -(n.y - p.y) * 0.3);
  } else if (fingers.size === 1) {
    if (free) map.panBy([-dx, -dy], {duration: 0});
    else turnBy(-dx * 0.4, -dy * 0.3);
  }
};
area.oncontextmenu = e => e.preventDefault();
$('zin').onclick = () => zoomBy(0.4);
$('zout').onclick = () => zoomBy(-0.4);
$('start').onclick = () => { $('start').remove(); $('full').click(); };
$('full').onclick = async () => {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
    await screen.orientation.lock('landscape');
  } catch (e) { console.warn(e); }
};
$('reset').onclick = () => { setCockpit(false); setFree(false); cam.yaw = 0; cam.pitch = 68; cam.zoom = 18.8; };
$('free').onclick = () => {
  if (free) setFree(false);
  else if (cockpit) { setCockpit(false); setFree(true); }
  else setCockpit(true);
};

for (const id in key) {
  const el = $(id);
  const set = on => { key[id] = on; el.classList.toggle('on', on); };
  el.onpointerdown = e => { el.setPointerCapture(e.pointerId); set(true); };
  el.onpointerup = el.onpointercancel = el.onlostpointercapture = () => set(false);
  el.oncontextmenu = e => e.preventDefault();
}
const keys = {ArrowLeft:'L', ArrowRight:'R', ArrowUp:'G', ArrowDown:'B'};
onkeydown = e => { if (keys[e.key]) { key[keys[e.key]] = true; e.preventDefault(); } };
onkeyup = e => { if (keys[e.key]) key[keys[e.key]] = false; };
$('go').onchange = e => { pos = e.target.value.split(',').map(Number); spawn(); e.target.blur(); };
map.on('load', async () => {
  await cariBangunan();
  addBuildings();
  roads = map.getStyle().layers.filter(l => l.type === 'line' && l['source-layer'] === 'transportation'
    && !/tunnel|rail|path|pedestrian/.test(l.id)).map(l => l.id);
  addRoads();
  map.addLayer({id:'hit', type:'fill', ...B,
    filter: ['<=', ['to-number', ['coalesce', ['get','min_height'], ['get','render_min_height'], 0]], 0],
    paint:{'fill-opacity': 0.01}});
  map.addSource('car', {type:'geojson', data: car()});
  map.addLayer({id:'car', type:'fill-extrusion', source:'car', paint:{
    'fill-extrusion-color':['get','color'],
    'fill-extrusion-base':['get','base'],
    'fill-extrusion-height':['get','top']}});
  extrude('npc', []);
  spawn();
  requestAnimationFrame(loop);
});

map.on('error', e => lapor('Peta: ' + ((e.error && e.error.message) || 'ralat tidak diketahui')));

// ===== Kereta trafik (memandu di sebelah kiri) =====
let traffic = [];
const bearingOf = (a, b) => Math.atan2((b[0]-a[0])*mx, (b[1]-a[1])*my) * 180 / Math.PI;

// Kedudukan x berbanding kereta pemain: [jarak depan, jarak sisi]
function relative(p) {
  const h = heading*Math.PI/180, x = (p[0]-pos[0])*mx, y = (p[1]-pos[1])*my;
  return [x*Math.sin(h) + y*Math.cos(h), x*Math.cos(h) - y*Math.sin(h)];
}
// Ada orang atau kereta di depan (dir 1) atau belakang (dir -1)?
function blocked(dir) {
  const near = (p, reach, side) => {
    const [f, r] = relative(p);
    return dir*f > 0 && dir*f < reach + Math.abs(v)*0.15 && Math.abs(r) < side;
  };
  return people.some(n => near(n.p, 3.2, 1.3)) || traffic.some(c => near(c.p, 5, 2));
}
function rect(p, deg, f1, f2, w, base, top, color) {
  const at = (f, r) => move(move(p, deg, f), deg + 90, r);
  return {type:'Feature', properties:{base, top, color},
    geometry:{type:'Polygon', coordinates:[[at(f1,-w), at(f2,-w), at(f2,w), at(f1,w), at(f1,-w)]]}};
}
function drive(c, a, b, o) {
  if (o === -1) [a, b] = [b, a];
  c.a = a; c.b = b; c.o = o; c.dir = bearingOf(a, b); c.len = metres(a, b); c.at = 0;
}
function updateTraffic(dt, out) {
  const roads2 = streets.filter(s => s.c !== 'path' && s.c !== 'service');
  traffic = traffic.filter(c => metres(c.p, pos) < 170);
  for (let tries = 0; traffic.length < 8 && tries < 8 && roads2.length; tries++) {
    const s = roads2[Math.random()*roads2.length | 0], c = {speed: 6 + Math.random()*5,
      color: ['#1e5aa8','#f4f4f4','#222831','#f2b705','#2e8b57','#8e8e93'][Math.random()*6 | 0]};
    drive(c, s.a, s.b, s.o || (Math.random() < 0.5 ? 1 : -1));
    if (!s.o && c.o === -1) c.o = 0;
    c.p = c.a;
    if (metres(c.p, pos) > 25 && !traffic.some(t => metres(t.p, c.p) < 12)) traffic.push(c);
  }
  for (const c of traffic) {
    const ahead = q => { const x = metres(c.p, q); return x < 7 && Math.cos((bearingOf(c.p, q) - c.dir)*Math.PI/180) > 0.85; };
    if (!(ahead(pos) || people.some(n => ahead(n.p)) || traffic.some(t => t !== c && t.p && ahead(t.p)))) c.at += c.speed*dt;
    if (c.at > c.len) {                      // sambung ke jalan seterusnya
      const next = [];
      for (const s of roads2) {
        if (s.o !== -1 && metres(s.a, c.b) < 2 && metres(s.b, c.a) > 2) next.push([s.a, s.b, 1, s.o]);
        if (s.o !== 1 && metres(s.b, c.b) < 2 && metres(s.a, c.a) > 2) next.push([s.b, s.a, -1, s.o]);
      }
      if (!next.length) { c.p = [0, 0]; continue; }
      const n = next[Math.random()*next.length | 0];
      drive(c, n[0], n[1], 1); c.o = n[3];
    }
    c.p = move(move(c.a, c.dir, c.at), c.dir - 90, c.o ? 0 : 1.8);
    out.push(rect(c.p, c.dir, -2.2, 2.2, 0.9, 0.3, 1.0, c.color), rect(c.p, c.dir, -1.3, 0.8, 0.8, 1.0, 1.6, '#17263a'));
  }
}
