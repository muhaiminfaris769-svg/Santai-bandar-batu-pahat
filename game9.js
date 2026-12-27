// ===== Masjid Jamek Sultan Ismail, Square One dan AEON Big =====
const MASJID = [102.9461978, 1.8560462], SQUARE = [102.9493062, 1.8651238], AEON = [102.9484663, 1.8655125];

function titikJalan(dari) {                       // titik jalan terdekat
  let jauh = 1e9, q = null;
  for (const f of map.querySourceFeatures('openmaptiles', {sourceLayer:'transportation'})) {
    if (!['trunk','primary','secondary','tertiary','minor'].includes(f.properties.class)) continue;
    const g = f.geometry;
    for (const l of g.type === 'LineString' ? [g.coordinates] : g.coordinates)
      for (let i = 1; i < l.length; i++) for (let t = 0; t <= 1; t += 0.1) {
        const p = [l[i-1][0] + (l[i][0]-l[i-1][0])*t, l[i-1][1] + (l[i][1]-l[i-1][1])*t], d = metres(p, dari);
        if (d < jauh) { jauh = d; q = p; }
      }
  }
  return q;
}
function semuaTapak() {
  const out = [];
  for (const f of map.querySourceFeatures(B.source, {sourceLayer:'building'})) {
    const g = f.geometry, key = String(f.properties.id ?? f.id);
    for (const poly of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) out.push({ring:poly[0], key});
  }
  return out;
}

function masjid(c, d) {
  const out = [], at = (f, r) => move(move(c, d, f), d + 90, r);
  const R = (p, l, w, base, top, col) => out.push(rect(p, d, -l, l, w, base, top, col));
  const krim = '#efe2a4', putih = '#f7f3dc', atap = '#3f444c', kaca = '#4c5a66';
  R(c, 24, 26, 0, 9, krim); R(c, 24.5, 26.5, 4.4, 5, putih); R(c, 24.5, 26.5, 9, 9.8, putih);
  R(c, 19, 21, 9.8, 13.5, krim);
  for (let i = 0; i < 4; i++) R(c, 19.5 - i*2.2, 21.5 - i*2.2, 13.5 + i*0.9, 14.4 + i*0.9, atap);
  for (const s of [-1, 1]) {                               // tingkap gerbang
    for (let x = -22; x <= 22; x += 4) {
      for (const [p, muka] of [[at(s*24, x), d], [at(x, s*26), d + 90]]) {
        out.push(rect(p, muka, -0.12, 0.12, 1, 1, 3.2, kaca), rect(p, muka, -0.14, 0.14, 0.6, 3.2, 3.9, kaca),
          rect(p, muka, -0.12, 0.12, 0.7, 6, 7.8, kaca), rect(p, muka, -0.14, 0.14, 0.4, 7.8, 8.4, kaca));
      }
    }
  }
  out.push(shape(c, 12, 16, 17, 20, krim), shape(c, 12.4, 16, 20, 20.6, putih));
  for (let i = 0; i < 14; i++) {                           // kubah berjalur
    const a = i/14*Math.PI/2, r = 11.5*Math.cos(a) * (i < 4 ? 1 + i*0.015 : 1.05);
    out.push(shape(c, r, 24, 20.6 + i*0.85, 21.45 + i*0.85, i % 2 ? '#8fc3cc' : '#d9eef0'));
  }
  out.push(shape(c, 0.9, 8, 32.5, 34, '#5f9ea0'), shape(c, 0.3, 6, 34, 37, '#d4af37'));
  for (const [f, r] of [[22, 24], [-22, -24]]) {          // dua menara
    const p = at(f, r);
    R(p, 3.6, 3.6, 0, 16, krim); R(p, 4, 4, 16, 16.8, putih);
    out.push(shape(p, 1.9, 8, 16.8, 30, krim), shape(p, 2.9, 8, 30, 31.4, putih), shape(p, 1.6, 8, 31.4, 42, krim),
      shape(p, 2.5, 8, 42, 43.2, putih), shape(p, 1.2, 8, 43.2, 46, krim));
    for (let i = 0; i < 6; i++) out.push(shape(p, 1.3 - i*0.2, 8, 46 + i*1.6, 47.6 + i*1.6, '#4f9a94'));
  }
  for (const r of [-18, -6, 9, 19]) {                      // pokok tirus di depan
    const p = at(31, r);
    for (let i = 0; i < 7; i++) out.push(shape(p, [1.1,1.6,1.7,1.5,1.2,0.8,0.4][i], 8, 0.8 + i*1.6, 2.4 + i*1.6, '#2f5d34'));
  }
  for (let r = -28; r <= 28; r += 14) out.push(shape(at(36, r), 0.12, 6, 0, 3.6, '#6b7076'), shape(at(36, r), 0.45, 8, 3.6, 4.4, '#fff4c8'));
  return out;
}

// Satu atau dua tapak: gaya dinding ikut titik yang lebih dekat
function mall(ring, H, jalan) {
  const sq = p => metres(p, SQUARE) < metres(p, AEON);
  const out = [slab(ring, 0, H, '#e9e9e6'), slab(grow(ring, 0.4), H, H + 0.8, '#b9bcc0')];
  along(ring, 4, (p, dir, n) => {
    if (sq(p)) {
      for (let h = 5; h < H - 1; h += 5) out.push(rect(p, dir, -2, 2, 0.25, h, h + 1.3, '#d63a2f'), rect(p, dir, -1.3, 1.3, 0.2, h + 1.8, h + 3.6, '#56707f'));
    } else {
      out.push(rect(p, dir, -0.8, 0.8, 0.25, 4, H - 0.3, ['#e2571f','#8b9096','#55595f'][n % 3]), rect(p, dir, -2, 2, 0.35, 3.4, 4.2, '#d9431e'));
    }
    out.push(rect(p, dir, -1.6, 1.6, 0.3, 0.3, 3, '#3a4650'));
  });
  for (const [nama, titik, papan] of [['SQUARE ONE', SQUARE, '#f7f7f5'], ['AEON BIG', AEON, '#e8501f']]) {
    let best = null, skor = 1e9;                           // dinding panjang menghadap jalan
    for (let i = 1; i < ring.length; i++) {
      const a = ring[i-1], b = ring[i], mid = [(a[0]+b[0])/2, (a[1]+b[1])/2];
      if (metres(a, b) < 26 || (sq(mid) ? SQUARE : AEON) !== titik) continue;
      const s = metres(mid, jalan || titik);
      if (s < skor) { skor = s; best = {mid, dir: bearingOf(a, b)}; }
    }
    if (!best) continue;
    const luar = inside(move(best.mid, best.dir + 90, 1), ring) ? best.dir - 90 : best.dir + 90;
    out.push(rect(move(best.mid, luar, 0.45), luar - 90, -13, 13, 0.2, H - 6, H - 0.4, papan));
    tulisan(nama, best.mid, luar, 0.75, 24, H - 5.6, H - 0.8, nama === 'AEON BIG' ? '#ffffff' : '#c62828', out);
  }
  return out;
}

function buildBaharu() {
  if (!ready) return;
  if (!made.includes('masjid') && metres(pos, MASJID) < 500) {
    const q = titikJalan(MASJID);
    if (q) {
      for (const t of semuaTapak()) if (metres(middle(t.ring), MASJID) < 45 && !hidden.includes(t.key)) hideGeneric(t.key);
      extrude('mercu-masjid', masjid(MASJID, bearingOf(MASJID, q)));
      label({id:'masjid', at:MASJID, nama:'MASJID SULTAN ISMAIL'});
      made.push('masjid');
    }
  }
  if (!made.includes('square') && metres(pos, SQUARE) < 500) {
    const tapak = semuaTapak(), pilih = [];
    for (const titik of [SQUARE, AEON]) {
      const t = tapak.filter(t => !hidden.includes(t.key))
        .map(t => ({...t, d: inside(titik, t.ring) ? 0 : metres(middle(t.ring), titik), besar: Math.max(...t.ring.map(p => metres(p, middle(t.ring))))}))
        .filter(t => t.besar > 30 && t.d < 90).sort((a, b) => a.d - b.d)[0];
      if (t && !pilih.some(x => x.key === t.key)) pilih.push(t);
    }
    if (!pilih.length) return;
    const jalan = titikJalan(SQUARE);
    const bahagian = pilih.flatMap(t => mall(t.ring, pilih.length === 1 ? 17 : metres(middle(t.ring), SQUARE) < metres(middle(t.ring), AEON) ? 21 : 12, jalan));
    pilih.forEach(t => hideGeneric(t.key));
    extrude('mercu-square', bahagian);
    label({id:'square', at:SQUARE, nama:'SQUARE ONE'}); label({id:'aeon', at:AEON, nama:'AEON BIG'});
    made.push('square');
  }
}
setInterval(buildBaharu, 1500);
