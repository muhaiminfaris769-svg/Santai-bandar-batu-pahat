// ===== SK Bukit Soga (seberang jalan dari Old Street) =====
const SEKOLAH = [102.9559509, 1.8633974];

// Tulisan pada tembok, dilukis petak demi petak
function tulisan(teks, tengah, arah, muka, lebar, bawah, atas, warna, out) {
  const W = 96, H = 11, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', {willReadFrequently:true});
  g.font = 'bold 11px monospace'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(teks, W/2, H/2 + 1, W);
  const d = g.getImageData(0, 0, W, H).data, t = (atas - bawah)/H;
  for (let y = 0; y < H; y++) for (let x = 0, mula = -1; x <= W; x++) {
    const isi = x < W && d[(y*W + x)*4 + 3] > 110;
    if (isi && mula < 0) mula = x;
    if (!isi && mula >= 0) {      // x=0 di sebelah kiri penonton
      const p = move(move(tengah, arah, muka), arah - 90, 0);
      out.push(rect(p, arah - 90, (mula - W/2)*lebar/W, (x - W/2)*lebar/W, 0.08, atas - (y+1)*t, atas - y*t, warna));
      mula = -1;
    }
  }
}
// Tembok nama, pagar biru dan pokok pagar di tepi jalan; d = arah menghadap jalan
function pintuSekolah(c, d) {
  const out = [], tepi = d + 90, at = (f, r) => move(move(c, d, f), tepi, r);
  const R = (p, p1, p2, w, base, top, col) => out.push(rect(p, tepi, p1, p2, w, base, top, col));
  R(c, -7, 7, 0.35, 0, 2.8, '#a4572f');                                // tembok bata
  R(c, -7.2, 7.2, 0.45, 2.8, 3.15, '#f0d98a'); R(c, -4.5, 4.5, 0.4, 3.15, 3.55, '#f0d98a');
  tulisan('SK BUKIT SOGA', c, d, 0.45, 12, 0.9, 2.5, '#ffffff', out);
  for (const s of [-1, 1]) {                                           // pagar biru tiang merah
    for (let x = 8; x <= 26; x += 3) R(at(0, s*x), -0.25, 0.25, 0.25, 0, 2.1, '#a8392c');
    R(at(0, s*17), -9, 9, 0.08, 1.5, 1.7, '#1f4fa8'); R(at(0, s*17), -9, 9, 0.08, 0.4, 0.6, '#1f4fa8');
    for (let x = 8.6; x < 26; x += 0.6) R(at(0, s*x), -0.05, 0.05, 0.05, 0.4, 1.7, '#1f4fa8');
  }
  for (const r of [-13, -8, -3, 3, 8, 13]) out.push(rect(at(3.5, r), d + r*2, -2.2, 2.2, 0.7, 0, 0.9, '#3f6b2a'));
  return out;
}
function blok(k, gaya) {
  const out = [], hw = k.lebar/2, hl = k.len/2;
  const [H, dinding, atap] = [[14, '#e3a05c', '#7a2e2a'], [4.5, '#c8322c', '#a82a24'], [6.5, '#8e2f2b', '#6d2522'], [4, '#7fb6d9', '#8a3a30']][gaya];
  const R = (p, l, w, base, top, col) => out.push(rect(p, k.dir, -l, l, w, base, top, col));
  R(k.c, hl, hw, 0, H, dinding);
  for (let t = 0; t < 4; t++) R(k.c, hl + 0.4 - t*0.2, (hw + 0.5)*(1 - t*0.24), H + t*0.8, H + (t+1)*0.8, atap);
  for (const s of [-1, 1]) for (let x = -hl + 2; x < hl - 1; x += 3.5) {
    const p = move(move(k.c, k.dir, x), k.dir + 90, s*hw);
    if (gaya === 0) {                                                  // asrama: tiang merah dan tingkap
      R(move(p, k.dir, 1.75), 0.2, 0.2, 0, H, '#8e2f2b');
      for (let h = 1; h < H - 1.5; h += 3.3) { R(p, 0.8, 0.12, h, h + 1.6, '#4a3a38'); R(p, 1.75, 0.25, h + 2.1, h + 2.4, '#f3d9a8'); }
    } else {
      R(p, 0.7, 0.1, 1, 2.4, '#33404a');
      if (gaya === 3) for (let j = 0; j < 4; j++)                      // mozek berwarna
        R(move(p, k.dir, 1.2), 0.45, 0.14, j*0.9 + 0.2, j*0.9 + 1, ['#e53935','#fdd835','#43a047','#ffffff'][(j + Math.round(x)) & 3]);
    }
  }
  return out;
}

function buildSekolah() {
  if (!ready || made.includes('soga') || metres(pos, SEKOLAH) > 400) return;
  let jauh = 1e9, q = null;
  for (const f of map.querySourceFeatures('openmaptiles', {sourceLayer:'transportation'})) {
    if (!['trunk','primary','secondary','tertiary'].includes(f.properties.class)) continue;
    const g = f.geometry;
    for (const l of g.type === 'LineString' ? [g.coordinates] : g.coordinates)
      for (let i = 1; i < l.length; i++) for (let t = 0; t <= 1; t += 0.1) {
        const p = [l[i-1][0] + (l[i][0]-l[i-1][0])*t, l[i-1][1] + (l[i][1]-l[i-1][1])*t], d = metres(p, SEKOLAH);
        if (d < jauh) { jauh = d; q = p; }
      }
  }
  if (!q) return;
  const d = bearingOf(SEKOLAH, q), pintu = move(SEKOLAH, d, Math.max(0, jauh - 16));
  const tapak = [], ada = new Set();
  for (const f of map.querySourceFeatures(B.source, {sourceLayer:'building'})) {
    const g = f.geometry, key = String(f.properties.id ?? f.id);
    if (hidden.includes(key) || ada.has(key)) continue;
    for (const poly of g.type === 'Polygon' ? [g.coordinates] : g.coordinates)
      if (metres(middle(poly[0]), SEKOLAH) < 90 && !ada.has(key)) { ada.add(key); tapak.push({k: kotak(poly[0]), key}); }
  }
  tapak.sort((a, b) => b.k.len*b.k.lebar - a.k.len*a.k.lebar);
  let bangunan = tapak.map((t, i) => blok(t.k, i === 0 ? 0 : 1 + (i - 1) % 3));
  tapak.forEach(t => hideGeneric(t.key));
  if (!tapak.length) bangunan = [[-42, 0, 30, 14, 0], [-20, -16, 20, 10, 1], [-20, 17, 18, 11, 2]].map(
    ([f, r, len, lebar, gaya]) => blok({c: move(move(pintu, d, f), d + 90, r), dir: d + 90, len, lebar}, gaya));
  extrude('mercu-soga', [...bangunan.flat(), ...pintuSekolah(pintu, d)]);
  label({id:'soga', at:SEKOLAH, nama:'SK BUKIT SOGA'});
  made.push('soga');
}
setInterval(buildSekolah, 1500);
