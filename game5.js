// ===== Tiga deretan kedai sebelah Old Street: AIA, De Dobi, bangunan putih =====
const DERET = [
  {warna:['#efe6c8','#efe6c8','#c0282c','#d9cf9a','#c5cfa8','#efe6c8','#e6d8b4'],
   papan:['#c62828','#c62828','#8e1b1b','#1565c0','#c62828','#2e7d32'], bumbung:'#a8452f', tingkat:3},
  {warna:['#1f3a93','#7c8450','#eed9a0','#e8c56a','#eed9a0','#e8c56a'],
   papan:['#111111','#3f5b3a','#f1e4c3','#c62828','#1565c0'], bumbung:'#d98c2b', tingkat:3},
  {warna:['#f4f4f2','#e6c9a8','#eab0cf','#ddd8cc','#ead9b8','#d8d8d2'],
   papan:['#565b60','#2451b3','#2451b3','#b71c1c','#6d4c33'], bumbung:'#c9c9c4', tingkat:2}
];

// Kotak berorientasi bagi satu tapak
function kotak(ring) {
  let dir = 0, panjang = 0;
  for (let i = 1; i < ring.length; i++) {
    const d = metres(ring[i-1], ring[i]);
    if (d > panjang) { panjang = d; dir = bearingOf(ring[i-1], ring[i]); }
  }
  const c = middle(ring.slice(1)), a = dir*Math.PI/180;
  const u = ring.map(p => (p[0]-c[0])*mx*Math.sin(a) + (p[1]-c[1])*my*Math.cos(a));
  const v = ring.map(p => (p[0]-c[0])*mx*Math.cos(a) - (p[1]-c[1])*my*Math.sin(a));
  const u1 = Math.min(...u), u2 = Math.max(...u), v1 = Math.min(...v), v2 = Math.max(...v);
  return {c: move(move(c, dir, (u1+u2)/2), dir + 90, (v1+v2)/2), dir, len: u2-u1, lebar: v2-v1};
}

function deretan(k, n) {
  const s = DERET[n], out = [], bil = Math.max(1, Math.round(k.len/6.5)), w = k.len/bil;
  const hw = Math.max(3, k.lebar/2 - 1.2);                    // sedikit ke dalam, elak makan jalan
  // unit pertama bermula dari hujung yang menghadap Old Street
  const old = MERCU[0].at, arah = metres(move(k.c, k.dir, k.len/2), old) < metres(move(k.c, k.dir, -k.len/2), old) ? 1 : -1;
  for (let i = 0; i < bil; i++) {
    const p = move(k.c, k.dir, arah*(k.len/2 - (i+0.5)*w));
    const aia = n === 0 && i < 2, H = aia ? 19 : 0.5 + s.tingkat*3.6 + (n === 2 && i === 0 ? 3 : 0);
    const R = (q, h1, h2, lw, base, top, col) => out.push(rect(q, k.dir, -h1, h2, lw, base, top, col));
    R(p, w/2, w/2, hw, 0, H, aia ? '#f7f7f5' : s.warna[i % s.warna.length]);
    if (n === 0 && !aia) for (let t = 0; t < 3; t++) R(p, w/2, w/2, hw*(0.95 - t*0.3), H + t*0.7, H + (t+1)*0.7, s.bumbung);
    else R(p, w/2, w/2, hw + 0.25, H, H + 0.6, aia ? '#d6d6d2' : s.bumbung);
    for (const sisi of [-1, 1]) {                             // muka depan dan belakang
      const m = move(p, k.dir + 90, sisi*hw), kecil = (at, lw, base, top, col, tebal) => R(move(m, k.dir, at), lw, lw, tebal || 0.14, base, top, col);
      kecil(0, w/2 - 0.5, 0.1, 3.1, '#2b3138');                              // pintu kedai
      if (aia) {
        kecil(0, w/2, 3.6, 5.2, '#d0202a', 0.3);                            // jalur merah
        for (let h = 6.2; h < 17; h += 3.2) for (const x of [-w/4, w/4]) kecil(x, w/6, h, h + 2.1, '#2f4f4f');
        if (i === 0) for (const x of [-1.6, 0, 1.6]) kecil(x, 0.55, 17, 18.6, '#d0202a', 0.3);   // papan AIA
      } else {
        kecil(0, w/2 - 0.25, 3.3, 4.6, s.papan[i % s.papan.length], 0.35);  // papan tanda
        for (let t = 1; t < s.tingkat; t++) for (const x of [-w/4, w/4]) {
          const h = 1.6 + t*3.6;
          kecil(x, 1.05, h - 0.15, h + 1.95, '#ffffff', 0.1); kecil(x, 0.85, h, h + 1.8, '#35505f', 0.16);
          if ((i + t) % 2) kecil(x, 0.45, h - 0.8, h - 0.25, '#e5e5e5', 0.4);  // penghawa dingin
        }
        if (n === 1 && i === 0) { kecil(0, w/2, 7.4, 7.8, '#f39c12', 0.25); kecil(0, 2, 3.7, 4.2, '#f7941d', 0.45); }
        if (n === 2 && i === 0) for (let x = -2.5; x <= 2.5; x += 0.9) kecil(x, 0.3, H - 2.4, H - 1.1, '#444a50');
      }
    }
  }
  return out;
}

// Cari deretan AIA, kemudian dua deretan selari di belakangnya
function pilihDeretan(tapak, poi, jauhJalan) {
  const panjang = tapak.map(t => ({...t, k: kotak(t.ring)})).filter(t => t.k.len > 40 && t.k.lebar < 45);
  const jarak = (t, p) => inside(p, t.ring) ? 0 : metres(t.k.c, p);
  const satu = panjang.filter(t => jarak(t, poi) < 70).sort((a, b) => jarak(a, poi) - jarak(b, poi))[0];
  if (!satu) return [];
  const {c, dir} = satu.k, sisiJauh = jauhJalan(move(c, dir + 90, 40)) > jauhJalan(move(c, dir - 90, 40)) ? 1 : -1;
  const lain = panjang.filter(t => t.key !== satu.key && Math.abs(Math.sin((t.k.dir - dir)*Math.PI/180)) < 0.35)
    .map(t => {
      const d = metres(c, t.k.c), s = (bearingOf(c, t.k.c) - dir)*Math.PI/180;
      return {...t, tepi: d*Math.sin(s)*sisiJauh, sepanjang: Math.abs(d*Math.cos(s))};
    })
    .filter(t => t.tepi > 10 && t.tepi < 110 && t.sepanjang < 45).sort((a, b) => a.tepi - b.tepi);
  return [satu, ...lain.slice(0, 2)];
}

function buildDeretan() {
  if (!ready || made.includes('deretan') || !made.includes('old') || metres(pos, MERCU[0].at) > 400) return;
  const poi = map.querySourceFeatures('openmaptiles', {sourceLayer:'poi'})
    .find(f => /\bAIA\b|medina/i.test(f.properties.name || '') && metres(f.geometry.coordinates, MERCU[0].at) < 300);
  if (!poi) return;
  const tapak = [], ada = new Set();
  for (const f of map.querySourceFeatures(B.source, {sourceLayer:'building'})) {
    const g = f.geometry, key = String(f.properties.id ?? f.id);
    if (hidden.includes(key)) continue;
    for (const poly of g.type === 'Polygon' ? [g.coordinates] : g.coordinates)
      if (metres(poly[0][0], MERCU[0].at) < 350 && !ada.has(key)) { ada.add(key); tapak.push({ring:poly[0], key}); }
  }
  refreshCache();
  const jauhJalan = p => Math.min(1e9, ...streets.filter(s => s.c === 'primary' || s.c === 'trunk').map(s => segDist(p, s)));
  const pilih = pilihDeretan(tapak, poi.geometry.coordinates, jauhJalan);
  if (!pilih.length) return;
  pilih.forEach(t => hideGeneric(t.key));
  extrude('mercu-deretan', pilih.flatMap((t, n) => deretan(t.k, n)));
  made.push('deretan');
}
setInterval(buildDeretan, 1500);
