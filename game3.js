// ===== Tiga bangunan mercu tanda Batu Pahat =====
const MERCU = [
  {id:'old', at:[102.95388, 1.86398], len:60, wid:20, nama:'OLD STREET 老街坊', warna:'#374151'},
  {id:'mpbp', at:[102.92637, 1.85354], len:45, wid:30, nama:'MENARA MPBP', warna:'#c62828'},
  {id:'mall', at:[102.96285, 1.86381], len:110, wid:70, nama:'BATU PAHAT MALL', warna:'#ad1457'}
];
// BP Mall: bucu sebenar daripada pemilik game (lon, lat), bucu D melengkung
function mallRing() {
  const F=[102.9616852,1.8643353], A=[102.9626166,1.8643152], Bb=[102.9625908,1.8648781],
    C=[102.9639282,1.8650262], D=[102.9639892,1.8640367], E=[102.9637854,1.8638333];
  const G=[F[0], E[1]];   // bucu kiri bawah: ANGGARAN, ganti dengan koordinat sebenar
  const ke = (a, b, d) => move(a, bearingOf(a, b), d);
  const p = ke(D, C, 20), q = ke(D, E, 15), lengkung = [];
  for (let i = 0; i <= 8; i++) {
    const t = i/8;
    lengkung.push([0,1].map(k => (1-t)*(1-t)*p[k] + 2*(1-t)*t*D[k] + t*t*q[k]));
  }
  // Tanda huruf bucu, hanya pada link ?edit (G merah = anggaran)
  if (new URLSearchParams(location.search).has('edit') && !map.hasImage('bucu-A')) {
    for (const [n, at] of Object.entries({A, B:Bb, C, D, E, F, G})) {
      const c = document.createElement('canvas'); c.width = c.height = 48;
      const g = c.getContext('2d');
      g.beginPath(); g.arc(24,24,21,0,7); g.fillStyle = n === 'G' ? '#d32f2f' : '#10365c'; g.fill();
      g.fillStyle = '#fff'; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(n, 24, 25);
      map.addImage('bucu-' + n, g.getImageData(0,0,48,48), {pixelRatio: 1.5});
      map.addSource('bucu-' + n, {type:'geojson', data:{type:'Feature', properties:{}, geometry:{type:'Point', coordinates:at}}});
      map.addLayer({id:'bucu-' + n, type:'symbol', source:'bucu-' + n,
        layout:{'icon-image':'bucu-' + n, 'icon-allow-overlap':true}});
    }
  }
  return [F, A, Bb, C, ...lengkung, E, G, F];
}
let dindingMall = null;
const hidden = [], made = [], baseFilters = {};

const slab = (ring, base, top, color) =>
  ({type:'Feature', properties:{base, top, color}, geometry:{type:'Polygon', coordinates:[ring]}});
const middle = r => [r.reduce((s,p) => s+p[0], 0)/r.length, r.reduce((s,p) => s+p[1], 0)/r.length];
const grow = (ring, d) => {
  const c = middle(ring);
  return ring.map(p => move(p, bearingOf(c, p), d));
};
// Panggil fn pada setiap jarak "gap" meter di sepanjang dinding
function along(ring, gap, fn) {
  let n = 0;
  for (let i = 1; i < ring.length; i++) {
    const a = ring[i-1], len = metres(a, ring[i]), dir = bearingOf(a, ring[i]), k = Math.round(len/gap);
    for (let j = 0; j < k; j++) fn(move(a, dir, (j+0.5)*len/k), dir, n++);
  }
}

// Kecutkan tapak d meter ke dalam supaya tidak makan jalan
function inset(ring, d) {
  const c = middle(ring), r = ring.slice(0, -1).map(p => [(p[0]-c[0])*mx, (p[1]-c[1])*my]), N = r.length;
  const luas = r.reduce((s,p,i) => s + p[0]*r[(i+1)%N][1] - r[(i+1)%N][0]*p[1], 0), sg = luas > 0 ? 1 : -1;
  const normal = (a, b) => { const x = b[0]-a[0], y = b[1]-a[1], l = Math.hypot(x,y) || 1; return [-y/l*sg, x/l*sg]; };
  const out = r.map((p, i) => {
    const a = normal(r[(i+N-1)%N], p), b = normal(p, r[(i+1)%N]), k = 1 + a[0]*b[0] + a[1]*b[1];
    const n = k < 0.3 ? a : [(a[0]+b[0])/k, (a[1]+b[1])/k];
    return [c[0] + (p[0] + n[0]*d)/mx, c[1] + (p[1] + n[1]*d)/my];
  });
  return [...out, out[0]];
}
function oldStreet(ring) {
  const out = [slab(ring, 0, 4, '#2f3a44'), slab(ring, 4, 12.5, '#f7f6f2')];
  for (const h of [4, 8, 12]) out.push(slab(grow(ring, 0.3), h, h+0.5, '#ffffff'));
  along(ring, 4.5, (p, dir) => {
    out.push(rect(p, dir, -0.35, 0.35, 0.7, 0, 13.6, '#ffffff'));
    const m = move(p, dir, 2.25);
    for (const h of [5, 9]) out.push(rect(m, dir, -1.2, 1.2, 0.18, h, h+2.4, '#27313a'),
      rect(m, dir, -1.9, 1.9, 0.6, h-0.5, h+0.3, '#d9d9d4'));
  });
  along(ring, 9, p => out.push(shape(p, 0.9, 8, 13.6, 15, '#3f7d3a')));   // pokok atas bumbung
  return out;
}
const MENARA_ARAH = 225;   // bucu menara: 45 timur laut, 135 tenggara, 225 barat daya, 315 barat laut
function menara(ring) {
  const r = ring.slice(0, -1), N = r.length, c = middle(r), a = MENARA_ARAH*Math.PI/180;
  const skor = p => (p[0]-c[0])*mx*Math.sin(a) + (p[1]-c[1])*my*Math.cos(a);
  const i = r.reduce((best, p, j) => skor(p) > skor(r[best]) ? j : best, 0), bucu = r[i];
  // jiran sekurang-kurangnya 15 m, pilih dinding yang lebih panjang
  const jiran = step => { let j = i; for (let k = 0; k < N; k++) { j = (j+step+N)%N; if (metres(r[j], bucu) > 15) break; } return r[j]; };
  const p1 = jiran(1), p2 = jiran(-1), dir = bearingOf(bucu, metres(bucu,p1) > metres(bucu,p2) ? p1 : p2);
  const tegak = Math.cos((bearingOf(bucu, c) - dir - 90)*Math.PI/180) > 0 ? dir + 90 : dir - 90;
  const at = move(move(move(bucu, dir, 10.5), tegak, 10.5), dir, 8);
  const out = [slab(ring, 0, 15, '#ece9e4')];
  for (const h of [5, 10]) out.push(slab(grow(ring, 0.3), h, h+0.7, '#4db6ac'));
  along(ring, 5, (p, d) => out.push(rect(p, d, -1.4, 1.4, 0.15, 6.5, 9, '#3b4650')));
  const end = move(at, dir, -8);
  out.push(rect(at, dir, -8, 12, 7, 15, 56, '#eeeeec'), rect(at, dir, -2, 12.2, 7.2, 15, 54, '#9ca3a8'),
    shape(end, 9, 20, 15, 56, '#f4f4f2'));
  for (let h = 17; h < 56; h += 3.3) {
    out.push(shape(end, 9.15, 20, h, h+1.7, '#2f4858'), shape(end, 9.5, 20, h+1.7, h+2.1, '#d32f2f'));
    for (const f of [2, 6, 10]) out.push(rect(move(at, dir, f), dir, -0.6, 0.6, 7.35, h, h+1.3, '#2b333b'));
  }
  out.push(shape(end, 10, 20, 56, 57.5, '#e53935'), rect(at, dir, -8, 12.5, 7.6, 56, 57.5, '#e53935'));
  return out;
}
function mall(ring) {
  const out = [slab(ring, 0, 5, '#33373d'), slab(ring, 5, 22, '#eef0f2'),
    slab(grow(ring, 0.5), 22, 23, '#4b5058')];
  along(ring, 4, (p, dir, n) => {
    const tone = ['#c3c8ce','#eef0f2','#9aa0a8','#eef0f2','#d7dade'][n % 5];
    out.push(rect(p, dir, -1.2, 1.2, 0.2, 7 + n%3*2, 20 - n%4, tone));
    out.push(rect(p, dir, -1.5, 1.5, 0.3, 1, 3.8, '#7fb8d0'));
    if (n % 6 === 0) out.push(rect(p, dir, -1.6, 1.6, 0.35, 12, 15, '#b0185a'));
  });
  return out;
}

// Cari tapak bangunan sebenar di lokasi itu
function footprint(spot) {
  let best = null, score = 60;
  for (const f of map.querySourceFeatures(B.source, {sourceLayer:'building'})) {
    const g = f.geometry;
    for (const poly of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) {
      const ring = poly[0], c = middle(ring), d = inside(spot, ring) ? 0 : metres(c, spot);
      const big = Math.max(...ring.map(p => metres(p, c))) > 12;
      if (big && d < score) { score = d; best = {ring, key: String(f.properties.id ?? f.id)}; }
    }
  }
  return best;
}
function hideGeneric(key) {
  hidden.push(key);
  const k = ['coalesce', ['get','id'], ['to-string', ['id']]];
  for (const l of ['dinding','pintu','bumbung']) {
    baseFilters[l] ??= map.getFilter(l);
    map.setFilter(l, ['all', baseFilters[l], ['!', ['in', k, ['literal', hidden]]]]);
  }
}

// Sorok bangunan asal peta yang berada dalam tapak mall
function sorokDalam(ring) {
  for (const f of map.querySourceFeatures(B.source, {sourceLayer:'building'})) {
    const g = f.geometry;
    for (const poly of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) {
      const key = String(f.properties.id ?? f.id);
      if (inside(middle(poly[0]), ring) && !hidden.includes(key)) hideGeneric(key);
    }
  }
}
const hitSebelum = hit;
hit = p => hitSebelum(p) || (dindingMall !== null && inside(p, dindingMall));

// Bangunan terbesar berhampiran titik (mall boleh terbahagi kepada beberapa keping)
function tapakBesar(spot) {
  const luas = r => Math.abs(r.reduce((s,p,i) => {
    const q = r[(i+1) % r.length];
    return s + (p[0]-spot[0])*mx*(q[1]-spot[1])*my - (q[0]-spot[0])*mx*(p[1]-spot[1])*my;
  }, 0)) / 2;
  const semuaTapak = [];
  for (const f of map.querySourceFeatures(B.source, {sourceLayer:'building'})) {
    const g = f.geometry;
    for (const poly of g.type === 'Polygon' ? [g.coordinates] : g.coordinates)
      semuaTapak.push({ring:poly[0], key:String(f.properties.id ?? f.id), luas:luas(poly[0])});
  }
  const dekat = semuaTapak.filter(t => t.luas > 3000 && (inside(spot, t.ring) || metres(middle(t.ring), spot) < 150))
    .sort((a,b) => b.luas - a.luas)[0];
  if (!dekat) return null;
  return {...dekat, semua: semuaTapak.filter(t => t.key === dekat.key).map(t => t.ring)};
}

const NAMA = [];
function label(m) { if (!NAMA.some(n => n.nama === m.nama)) NAMA.push(m); }   // dipapar pada peta mini sahaja

function buildMercu() {
  if (!ready) return;
  for (const m of MERCU) {
    if (made.includes(m.id) || metres(pos, m.at) > 400) continue;
    m.since ??= Date.now();
    // Mall: guna tapak sebenar pada peta; koordinat manual hanya sandaran
    let tapak = null;
    if (m.id === 'mall') {
      m.since ??= Date.now();
      tapak = tapakBesar([102.9628, 1.8643]);
      if (!tapak && Date.now() - m.since < 8000) continue;
    }
    const tepat = m.id === 'mall' && !tapak ? mallRing() : null;
    let found = tapak || (tepat ? null : footprint(m.at));
    if (!tepat && !found && Date.now() - m.since < 6000) continue;
    refreshCache();
    let dir = 90, ring = found && found.ring;
    if (tepat) { ring = dindingMall = tepat; m.at = middle(tepat); sorokDalam(tepat); }
    if (found) {                      // arah ikut dinding paling panjang
      let longest = 0;
      for (let i = 1; i < ring.length; i++) {
        const d = metres(ring[i-1], ring[i]);
        if (d > longest) { longest = d; dir = bearingOf(ring[i-1], ring[i]); }
      }
      hideGeneric(found.key);
    } else if (!ring) {               // tiada data tapak: guna saiz anggaran
      const a = (f, r) => move(move(m.at, dir, f), dir + 90, r), l = m.len/2, w = m.wid/2;
      ring = [a(l,-w), a(-l,-w), a(-l,w), a(l,w), a(l,-w)];
    }
    const at = ring ? middle(ring) : m.at;
    extrude('mercu-' + m.id, m.id === 'old' ? oldStreet(inset(ring, 2)) : m.id === 'mpbp' ? menara(ring)
      : (tapak ? tapak.semua : [ring]).flatMap(mall));
    if (tapak) { dindingMall = ring; m.at = middle(ring); }
    label(m);
    for (const n of 'ABCDEFG') if (map.getLayer('bucu-' + n)) map.moveLayer('bucu-' + n);  // huruf di atas bangunan
    made.push(m.id);
  }
}
setInterval(buildMercu, 1000);

// ===== Bangunan sebelah Old Street (ada FamilyMart dan +GOALS) =====
function kedaiGoals(ring) {
  const out = oldStreet(ring);
  along(ring, 1.5, (p, d) => out.push(rect(p, d, -0.12, 0.12, 0.12, 12.5, 14.2, '#ffffff')));             // pagar bumbung
  along(ring, 3, (p, d) => out.push(rect(p, d, -1.5, 1.5, 0.2, 14.2, 14.5, '#ffffff')));

  // Tingkat tambahan di bahagian depan (hujung yang dekat jalan besar)
  let dir = 0, longest = 0;
  for (let i = 1; i < ring.length; i++) {
    const d = metres(ring[i-1], ring[i]);
    if (d > longest) { longest = d; dir = bearingOf(ring[i-1], ring[i]); }
  }
  const c = middle(ring), a = dir*Math.PI/180;
  const u = ring.map(p => (p[0]-c[0])*mx*Math.sin(a) + (p[1]-c[1])*my*Math.cos(a));
  const v = ring.map(p => (p[0]-c[0])*mx*Math.cos(a) - (p[1]-c[1])*my*Math.sin(a));
  const u1 = Math.min(...u), u2 = Math.max(...u);
  let len = (u2-u1)*0.22, w = (Math.max(...v)-Math.min(...v))*0.25;
  const toRoad = p => Math.min(1e9, ...streets.filter(s => s.c === 'primary' || s.c === 'trunk').map(s => segDist(p, s)));
  const depan = toRoad(move(c, dir, u1)) < toRoad(move(c, dir, u2)) ? u1 + 3 + len/2 : u2 - 3 - len/2;
  let mid = move(move(c, dir, depan), dir + 90, (Math.max(...v) + Math.min(...v))/2);
  for (let k = 0; k < 8; k++) {
    const muat = [[-1,-1],[-1,1],[1,-1],[1,1]].every(([i,j]) => inside(move(move(mid, dir, i*(len/2+2)), dir+90, j*(w+1.5)), ring));
    if (muat) break;
    len *= 0.9; w *= 0.9; mid = [mid[0] + (c[0]-mid[0])*0.2, mid[1] + (c[1]-mid[1])*0.2];
  }
  out.push(rect(mid, dir, -len/2, len/2, w, 13.6, 17.5, '#2b2f33'),
    rect(mid, dir, -len/2 - 0.8, len/2 + 0.8, w + 0.8, 17.5, 18.1, '#4b5058'));
  for (let f = -len/2 + 3; f < len/2 - 1; f += 4)
    out.push(rect(move(mid, dir, f), dir, -1.3, 1.3, w + 0.15, 14.6, 16.6, '#8fb8c9'));
  return {out, mid};
}

function buildKuning() {
  const old = MERCU[0];
  if (!ready || made.includes('goals') || !made.includes('old') || metres(pos, old.at) > 400) return;
  const poi = map.querySourceFeatures('openmaptiles', {sourceLayer:'poi'})
    .find(f => /family\s*mart/i.test(f.properties.name || '') && metres(f.geometry.coordinates, old.at) < 180);
  if (!poi) return;
  const spot = poi.geometry.coordinates;
  let best = null, score = 40;
  for (const f of map.querySourceFeatures(B.source, {sourceLayer:'building'})) {
    const g = f.geometry, key = String(f.properties.id ?? f.id);
    if (hidden.includes(key)) continue;
    for (const poly of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) {
      const ring = poly[0], d = inside(spot, ring) ? 0 : metres(middle(ring), spot);
      if (d < score) { score = d; best = {ring, key}; }
    }
  }
  if (!best) return;
  refreshCache();
  hideGeneric(best.key);
  const {out, mid} = kedaiGoals(inset(best.ring, 2));
  extrude('mercu-goals', out);
  label({id:'goals', at:mid, nama:'+GOALS', warna:'#1f2933'});
  made.push('goals');
}
setInterval(buildKuning, 1500);
