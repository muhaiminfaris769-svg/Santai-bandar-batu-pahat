const $ = id => document.getElementById(id);
let pos = [102.9325, 1.8494], heading = 90, v = 0, ready = false, last = 0;
const key = {L:false, R:false, G:false, B:false};

const map = new maplibregl.Map({
  container: 'map', style: 'https://tiles.openfreemap.org/styles/liberty',
  center: pos, zoom: 18.8, pitch: 68, maxPitch: 85, maxZoom: 24, bearing: heading,
  interactive: false, pixelRatio: Math.min(devicePixelRatio, 1.5)
});

// Tukar meter (ke depan, ke kanan) kepada koordinat
function offset(f, r) {
  const h = heading * Math.PI / 180;
  const x = f * Math.sin(h) + r * Math.cos(h);
  const y = f * Math.cos(h) - r * Math.sin(h);
  return [pos[0] + x / (111320 * Math.cos(pos[1] * Math.PI / 180)), pos[1] + y / 110574];
}

// Kereta 3D dibina daripada kotak
function box(f1, f2, w, base, top, color) {
  const p = [offset(f1,-w), offset(f2,-w), offset(f2,w), offset(f1,w), offset(f1,-w)];
  return {type:'Feature', properties:{base, top, color}, geometry:{type:'Polygon', coordinates:[p]}};
}
function car() {
  return {type:'FeatureCollection', features:[
    box(-2.2, 2.2, 0.95, 0.3, 1.0, '#e0282e'),
    box(-1.3, 0.8, 0.85, 1.0, 1.6, '#17263a'),
    box(2.2, 2.35, 0.8, 0.5, 0.8, '#fff3a0')
  ]};
}

// Letak kereta di atas jalan yang paling dekat
function snapToRoad() {
  const ok = ['trunk','primary','secondary','tertiary','minor'];
  const k = Math.cos(pos[1] * Math.PI / 180);
  let best = Infinity, spot, dir;
  for (const f of map.querySourceFeatures('openmaptiles', {sourceLayer:'transportation'})) {
    if (!ok.includes(f.properties.class) || f.properties.brunnel) continue;
    const g = f.geometry;
    const lines = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
    for (const line of lines) for (let i = 0; i < line.length - 1; i++) {
      const a = line[i], b = line[i+1];
      const m = [(a[0]+b[0])/2, (a[1]+b[1])/2];
      const d = Math.hypot((m[0]-pos[0])*k, m[1]-pos[1]);
      if (d < best) { best = d; spot = m; dir = Math.atan2((b[0]-a[0])*k, b[1]-a[1]) * 180 / Math.PI; }
    }
  }
  if (spot) { pos = spot; heading = dir; }
}

let roads = [];

function draw() {
  if (cockpit) cockpitView();
  else if (!free) map.jumpTo({center: pos, bearing: heading + cam.yaw, pitch: cam.pitch,
    zoom: cam.zoom, padding: {top: innerHeight * 0.3}});
  map.getSource('car').setData(car());
}

function spawn() {
  ready = false; v = 0; cacheAt = null; people = []; traffic = [];
  setCockpit(false); setFree(false); cam.yaw = 0;
  $('msg').hidden = false;
  map.jumpTo({center: pos, padding: {top: 0}});
  map.once('idle', () => { snapToRoad(); draw(); ready = true; $('msg').hidden = true; });
  map.triggerRepaint();
}

// ===== Grafik bangunan =====
function tex(w, h, paint) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  paint((col, x, y, W, H) => { g.fillStyle = col; g.fillRect(x, y, W, H); });
  return g.getImageData(0, 0, w, h);
}

// Dinding: 4 tingkat x 4 tingkap
function wall(bg, frame, glass, type) {
  return tex(128, 128, r => {
    r(bg, 0, 0, 128, 128);
    for (let y = 0; y < 128; y += 32) {
      if (type === 'pejabat') { r(frame,0,y+7,128,20); r(glass,0,y+9,128,16); }
      for (let x = 0; x < 128; x += 32) {
        if (type === 'kaca') { r(glass,x+2,y+2,28,28); r('#ffffff44',x+5,y+4,6,24); }
        else if (type === 'pejabat') r(bg, x, y+7, 3, 20);
        else {
          r(frame,x+7,y+6,18,20); r(glass,x+9,y+8,14,16);
          r(frame,x+15,y+8,2,16); r('#ffffff55',x+10,y+9,4,6);
          if (type === 'balkoni') { r('#eee6d8',x+3,y+23,26,3); for (let i=4;i<29;i+=5) r('#eee6d8',x+i,y+23,2,8); }
        }
      }
      r('#00000030', 0, y+30, 128, 2);          // garisan lantai
    }
  });
}

// Tingkat bawah: cermin kedai, pintu, bumbung awning
function ground(bg, a, b) {
  return tex(64, 32, r => {
    r(bg,0,0,64,32);
    for (let x = 0; x < 64; x += 8) r(x % 16 ? b : a, x, 3, 8, 7);   // awning
    r('#2b2b2b',3,12,34,17); r('#8fd3e8',5,14,14,13); r('#8fd3e8',21,14,14,13);
    r('#4a2c1a',43,11,15,21); r('#a9dcea',46,14,9,9); r('#f2c14e',53,24,2,2);
    r('#777',0,30,42,2);
  });
}

// ===== Bangunan: Overture Maps (lebih lengkap), jika gagal guna OSM =====
let B = {source:'openmaptiles', 'source-layer':'building'};
async function cariBangunan() {
  try {
    let rel = '2026-12-16.0';
    try { rel = (await (await fetch('https://stac.overturemaps.org/catalog.json')).json()).latest || rel; } catch (e) {}
    const url = `https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles/${rel}/buildings.pmtiles`;
    const protocol = new pmtiles.Protocol(), arkib = new pmtiles.PMTiles(url);
    protocol.add(arkib); maplibregl.addProtocol('pmtiles', protocol.tile);
    await Promise.race([arkib.getHeader(), new Promise((_, no) => setTimeout(() => no(new Error('lambat')), 10000))]);
    map.addSource('ovt', {type:'vector', url:'pmtiles://' + url, attribution:'© Overture Maps'});
    B = {source:'ovt', 'source-layer':'building'};
  } catch (e) { console.warn('Overture gagal, guna OSM', e); }
}

function addBuildings() {
  const img = {
    w0: wall('#f1dfb5','#7a4a2a','#3d6f8e'), w1: wall('#c9735a','#f4ead9','#2f4f66','balkoni'),
    w2: wall('#dfe6e0','#5d7d74','#35677a','pejabat'), w3: wall('#9fb6c4','#9fb6c4','#2d6c93','kaca'),
    w4: wall('#8ec3d9','#ffffff','#2b5670'), w5: wall('#a9d08e','#f7f3e3','#3b5f6b'),
    w6: wall('#f2a7a0','#ffffff','#44607a','balkoni'), w7: wall('#f7d154','#8a5a1f','#35607d'),
    g0: ground('#e8d3a8','#c8342b','#fff4dc'), g1: ground('#b9c4c9','#14716a','#e6f2ef'),
    g2: ground('#f3efe6','#1e5aa8','#f5c518')
  };
  for (const n in img) map.addImage(n, img[n], {pixelRatio: 2});
  ['building', 'building-3d'].forEach(id => map.getLayer(id) && map.removeLayer(id));
  map.getStyle().layers.filter(l => l.type === 'background')
    .forEach(l => map.setPaintProperty(l.id, 'background-color', '#cbd5b4'));

  // v = nombor 0-15 bagi setiap bangunan, untuk pelbagaikan warna
  const v = ['case', ['has','id'],
    ['max', 0, ['index-of', ['slice', ['to-string', ['get','id']], -1], '0123456789abcdef']],
    ['%', ['to-number', ['id'], 0], 16]];
  const pick = list => ['match', ['%', v, list.length], ...list.slice(1).flatMap((x, i) => [i+1, x]), list[0]];
  const guess = ['case', ['has','num_floors'], ['*', ['to-number', ['get','num_floors']], 3.5],
    ['match', v, [0,1,2,3], 7, [4,5,6,7,8], 8.5, [9,10,11], 10, [12,13], 12, 9]];
  const h = ['max', 7, ['to-number', ['coalesce', ['get','height'], ['get','render_height'], guess]]];
  const low = ['to-number', ['coalesce', ['get','min_height'], ['get','render_min_height'], 0]];
  const before = (map.getStyle().layers.find(l => l.type === 'symbol') || {}).id;
  const add = (id, filter, paint) => map.addLayer({id, type:'fill-extrusion', ...B, minzoom:14, filter, paint}, before);
  const show = ['!=', ['get','hide_3d'], true];

  add('dinding', show, {
    'fill-extrusion-pattern': ['step', h, pick(['w0','w4','w5','w6','w7','w1']), 15, pick(['w1','w2','w6']), 45, pick(['w2','w3'])],
    'fill-extrusion-base': ['case', ['>', low, 0], low, ['min', 4, h]],
    'fill-extrusion-height': h});
  add('pintu', ['all', show, ['<=', low, 0]], {
    'fill-extrusion-pattern': pick(['g0','g1','g2']),
    'fill-extrusion-height': ['min', 4, h]});
  add('bumbung', show, {
    'fill-extrusion-color': pick(['#a8452f','#2f6f8f','#4f7a4a','#8b5a44','#7d8590','#c98b3c','#b33a3a']),
    'fill-extrusion-base': h,
    'fill-extrusion-height': ['+', h, 0.8]});
  map.setLight({anchor:'map', position:[1.5, 210, 35], intensity:0.35});
}

// ===== Jalan raya, parking dan tanda =====
const W = ['match', ['get','class'], 'motorway',14, 'trunk',13, 'primary',12, 'secondary',10, 'tertiary',8, 'minor',6.5, 4];
const MAJOR = ['motorway','trunk','primary','secondary'];
// meter sebenar -> piksel mengikut zoom
const m = x => ['interpolate', ['exponential',2], ['zoom'], 14, ['*', x, 0.2093], 22, ['*', x, 53.6]];
const cls = list => ['all', ['match', ['get','class'], list, true, false], ['!=', ['get','brunnel'], 'tunnel']];
const is = t => ['==', ['get','t'], t];

function icon(name, size, paint) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); paint(g);
  map.addImage(name, g.getImageData(0,0,size,size), {pixelRatio: 2});
}
function sign(name, bg, border, text, color, round) {
  icon(name, 56, g => {
    g.beginPath(); round ? g.arc(28,28,24,0,7) : g.rect(4,4,48,48);
    g.fillStyle = bg; g.fill(); g.lineWidth = 6; g.strokeStyle = border; g.stroke();
    g.fillStyle = color; g.font = 'bold ' + (text.length > 2 ? 15 : 26) + 'px sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text,28,29);
  });
}

// Jalan lama: kelabu cair, ada tampalan dan retak (x = sepanjang jalan)
function asfaltLama() {
  const W = 512, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), R = (a, b) => a + Math.random()*(b - a);
  g.fillStyle = '#7b7d80'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 5000; i++) {                                  // batu kerikil
    g.fillStyle = ['#66686b','#8d8f91','#9a9b9c','#5d5f62'][i % 4];
    g.fillRect(R(0,W), R(0,H), 2, 2);
  }
  g.fillStyle = 'rgba(55,56,58,0.18)';                              // kesan tayar
  for (const y of [22, 46, 82, 106]) g.fillRect(0, y - 6, W, 12);
  for (const [x, y, w, h, col] of [[30,14,90,44,'#4a4c50'], [190,70,60,40,'#55575a'], [300,20,46,30,'#96989a'], [390,62,100,50,'#46484c']]) {
    g.fillStyle = col; g.fillRect(x, y, w, h);                      // tampalan
    g.strokeStyle = '#2c2d30'; g.lineWidth = 2; g.strokeRect(x, y, w, h);
    for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(R(x,x+w), R(y,y+h), 2, 2); }
  }
  g.strokeStyle = '#333437'; g.lineCap = 'round';                   // retak
  for (const [x, y, dx, dy] of [[130,10,4,9], [150,95,13,1], [260,8,6,10], [350,100,11,-4], [5,90,12,2]]) {
    let px = x, py = y; g.lineWidth = 2; g.beginPath(); g.moveTo(px, py);
    for (let i = 0; i < 10; i++) {
      px += dx + R(-5,5); py = Math.max(3, Math.min(H-3, py + dy + R(-6,6))); g.lineTo(px, py);
      if (i % 4 === 2) { g.lineTo(px + R(-14,14), py + R(-14,14)); g.moveTo(px, py); }
    }
    g.stroke();
  }
  map.addImage('asfalt', g.getImageData(0, 0, W, H), {pixelRatio: 2});
}

function addRoads() {
  asfaltLama();
  icon('anak', 48, g => {
    g.fillStyle = '#fff'; g.beginPath();
    [[4,20],[26,20],[26,10],[45,24],[26,38],[26,28],[4,28]].forEach(p => g.lineTo(p[0],p[1])); g.fill();
  });
  icon('lampu', 56, g => {
    g.fillStyle = '#111'; g.fillRect(17,2,22,52);
    ['#ff3b30','#ffcc00','#34c759'].forEach((c,i) => { g.fillStyle = c; g.beginPath(); g.arc(28,12+i*16,6,0,7); g.fill(); });
  });
  sign('stop', '#d21f26', '#fff', 'STOP', '#fff', true);
  sign('laluan', '#fff', '#d21f26', '▽', '#d21f26', true);
  sign('parkir', '#1565c0', '#fff', 'P', '#fff', false);

  map.getStyle().layers.filter(l => /one_?way/.test(l.id)).forEach(l => map.removeLayer(l.id));
  map.addSource('osm', {type:'geojson', data:{type:'FeatureCollection', features:[]}});

  const line = (id, source, filter, paint) => {
    const l = {id, type:'line', source, filter, paint, minzoom:14};
    if (source === 'openmaptiles') l['source-layer'] = 'transportation';
    map.addLayer(l, 'dinding');
  };
  const road = cls(['motorway','trunk','primary','secondary','tertiary','minor','service']);
  const two = ['all', road, ['!=', ['get','oneway'], 1], ['!=', ['get','oneway'], -1]];

  // Kaki lima dan laluan pejalan kaki
  line('kakilima', 'openmaptiles', cls(['primary','secondary','tertiary','minor']),
    {'line-color':'#c4beb3', 'line-width': m(['+', W, 5])});
  line('laluan', 'openmaptiles', cls(['path']), {'line-color':'#c9a98a', 'line-width': m(2)});
  // Kawasan parking terbuka (sempadan sebenar OSM)
  map.addLayer({id:'lot', type:'fill', source:'osm', filter: is('lot'),
    paint:{'fill-color':'#55585e'}}, 'dinding');
  line('lot-tepi', 'osm', is('lot'), {'line-color':'#4da3ff', 'line-width': m(0.4)});
  line('petak', 'osm', is('bay'), {'line-color':'#fff', 'line-width': m(0.12)});

  line('asfalt', 'openmaptiles', road, {'line-pattern':'asfalt', 'line-width': m(W)});

  // Tepi kuning
  for (const s of [1,-1]) line('kuning'+s, 'openmaptiles', cls(MAJOR),
    {'line-color':'#f5c518', 'line-width': m(0.18), 'line-offset': m(['*', s, ['-', ['/', W, 2], 0.45]])});
  // Dua garisan putih di jalan besar dua hala, putus-putus di jalan lain
  for (const s of [1,-1]) line('tengah'+s, 'openmaptiles', ['all', two, cls(MAJOR)],
    {'line-color':'#fff', 'line-width': m(0.13), 'line-offset': m(s * 0.15)});
  line('putus', 'openmaptiles', ['all', two, cls(['tertiary','minor'])],
    {'line-color':'#fff', 'line-width': m(0.15), 'line-dasharray':[20,30]});
  line('lorong', 'openmaptiles', ['all', cls(MAJOR), ['==', ['get','oneway'], 1]],
    {'line-color':'#fff', 'line-width': m(0.15), 'line-dasharray':[20,30]});

  // Parking tepi jalan: petak setiap ~5 m
  const off = m(['get','off']);
  line('tepi', 'osm', is('side'), {'line-color':'#4a5f7a', 'line-width': m(2.2), 'line-offset': off});
  line('tepi-petak', 'osm', is('side'), {'line-color':'#fff', 'line-width': m(2.2), 'line-offset': off,
    'line-dasharray':[0.06, 2.3]});
  line('jalur', 'osm', is('lanes'), {'line-pattern':'asfalt', 'line-width': m(['get','w'])});
  line('jalur-putus', 'osm', is('dash'), {'line-color':'#fff', 'line-width': m(0.15),
    'line-offset': m(['get','off']), 'line-dasharray':[20,30]});
  line('jalur-padu', 'osm', is('solid'), {'line-color':['get','color'], 'line-width': m(0.18),
    'line-offset': m(['get','off'])});
  line('zebra', 'osm', is('zebra'), {'line-color':'#fff', 'line-width': m(3.5), 'line-dasharray':[0.15, 0.15]});

  map.addLayer({id:'arah', type:'symbol', source:'openmaptiles', 'source-layer':'transportation', minzoom:16,
    filter: ['all', road, ['match', ['get','oneway'], [1,-1], true, false]],
    layout:{'symbol-placement':'line', 'symbol-spacing':180, 'icon-image':'anak',
      'icon-rotate':['match', ['get','oneway'], -1, 180, 0],
      'icon-rotation-alignment':'map', 'icon-pitch-alignment':'map'}});
  // Sorok nama kedai dan bangunan pada paparan utama
  map.getStyle().layers.filter(l => l['source-layer'] === 'poi')
    .forEach(l => map.setLayoutProperty(l.id, 'visibility', 'none'));
  map.addLayer({id:'tanda', type:'symbol', source:'osm', filter: is('sign'), minzoom:16,
    layout:{'icon-image':['get','icon'], 'icon-anchor':'bottom'}});
}

// Ambil butiran OpenStreetMap di sekitar pemain (Overpass API)
let osmAt = null, osmBusy = false, osmWait = 0;
async function loadOSM() {
  if (!ready || osmBusy || Date.now() < osmWait) return;
  const c = free ? map.getCenter().toArray() : pos;
  if (osmAt && Math.hypot(c[0]-osmAt[0], c[1]-osmAt[1]) * 111000 < 300) return;
  osmBusy = true; osmWait = Date.now() + 15000;
  const a = `(around:500,${c[1]},${c[0]})`;
  const q = `[out:json][timeout:20];(
    way[amenity=parking][parking!~"underground|multi-storey|rooftop"]${a};
    way[amenity=parking_space]${a};
    way[footway=crossing]${a};
    way[highway][maxspeed]${a};
    way[highway][lanes]${a};
    way[highway][~"^parking:"~"lane|street_side|on_kerb|parallel|diagonal|perpendicular"]${a};
    node[highway~"^(traffic_signals|stop|give_way)$"]${a};
  );out geom;`;
  try {
    const res = await fetch('https://overpass-api.de/api/interpreter',
      {method:'POST', body: new URLSearchParams({data: q})});
    if (!res.ok) throw new Error(res.status);
    map.getSource('osm').setData({type:'FeatureCollection', features: convert((await res.json()).elements)});
    osmAt = c;
  } catch (e) {
    console.warn('Overpass gagal', e); osmWait = Date.now() + 30000;
  }
  osmBusy = false;
}

function convert(elements) {
  const out = [];
  lights = [];
  const add = (type, coordinates, properties) =>
    out.push({type:'Feature', properties, geometry:{type, coordinates}});
  const mark = (p, name) => add('Point', p, {t:'sign', icon:name});
  const widths = {motorway:14, trunk:13, primary:12, secondary:10, tertiary:8, residential:6.5, unclassified:6.5};
  for (const e of elements) {
    const t = e.tags || {};
    if (e.type === 'node') {
      if (t.highway === 'traffic_signals') lights.push([e.lon, e.lat]);
      else mark([e.lon, e.lat], {stop:'stop', give_way:'laluan'}[t.highway]);
      continue;
    }
    if (!e.geometry) continue;
    const g = e.geometry.map(p => [p.lon, p.lat]), mid = g[Math.floor(g.length/2)];
    if (t.amenity === 'parking_space') add('LineString', g, {t:'bay'});
    else if (t.amenity === 'parking' && g.length > 3) {
      add('Polygon', [g], {t:'lot'});
      mark([g.reduce((s,p) => s+p[0], 0)/g.length, g.reduce((s,p) => s+p[1], 0)/g.length], 'parkir');
    }
    if (t.footway === 'crossing') add('LineString', g, {t:'zebra'});
    if (!t.highway) continue;
    if (+t.lanes >= 2) addLanes(add, g, t);
    for (const [side, dir] of [['left',-1], ['right',1]]) {
      const v = [side, 'both'].map(k => t['parking:'+k] || t['parking:lane:'+k]).find(Boolean);
      if (/lane|street_side|on_kerb|parallel|diagonal|perpendicular/.test(v || ''))
        add('LineString', g, {t:'side', off: dir * ((widths[t.highway] || 5) / 2 - 1.1)});
    }
  }
  return out;
}
setInterval(loadOSM, 3000);

