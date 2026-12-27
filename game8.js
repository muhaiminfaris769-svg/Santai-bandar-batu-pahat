// ===== Mod Edit: perabot jalan (boleh dilengkungkan) =====
const GARIS = {kaki:'Pejalan kaki', kuning:'Pembatas kuning', besi:'Pembatas besi', simen:'Pembatas simen', hiasan:'Pokok hiasan (pagar)'};
const TITIK = {tiang:'Tiang lampu', sawit:'Pokok kelapa sawit'};
let garis = null, lukisLewat = 0;

$('tool').querySelector('option[value="del"]').insertAdjacentHTML('beforebegin',
  Object.entries({...GARIS, ...TITIK, ubah:'✋ Lengkungkan (ketik garisan)'}).map(([v, t]) => `<option value="${v}">${t}</option>`).join(''));
$('undo').insertAdjacentHTML('beforebegin', '<button id="siapGaris">✔ Siap garisan</button>');

// Lengkung licin melalui semua titik
function lengkung(pts) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i-1] || pts[i], b = pts[i], c = pts[i+1], d = pts[i+2] || c;
    const n = Math.max(2, Math.ceil(metres(b, c)/1));
    for (let j = 0; j < n; j++) {
      const t = j/n;
      out.push([0,1].map(k => 0.5*(2*b[k] + (c[k]-a[k])*t + (2*a[k]-5*b[k]+4*c[k]-d[k])*t*t + (3*b[k]-a[k]-3*c[k]+d[k])*t*t*t)));
    }
  }
  if (pts.length > 1) out.push(pts[pts.length-1]);
  return out;
}
// Potong lengkung kepada kepingan sepanjang "panjang" meter
function keping(pts, panjang, fn) {
  const p = lengkung(pts);
  let n = 0, mula = p[0], jarak = 0;
  for (let i = 1; i < p.length; i++) {
    jarak += metres(p[i-1], p[i]);
    if (jarak >= panjang - 0.05 || i === p.length - 1) {
      const l = metres(mula, p[i]);
      if (l > 0.1) fn(mula, bearingOf(mula, p[i]), l, n++);
      mula = p[i]; jarak = 0;
    }
  }
}
function perabot(e) {
  const out = [], R = (p, d, a, b, w, base, top, c) => out.push(rect(p, d, a, b, w, base, top, c));
  if (e.t === 'kaki') keping(e.pts, 1, (p, d, l, n) => R(move(p, d - 90, 1.45), d, 0, l, 0.2, 0, 0.3, n % 2 ? '#efefef' : '#26282b'));
  if (e.t === 'kaki') keping(e.pts, 1, (p, d, l) => out.push(rect(p, d, 0, l, 1.25, 0, 0.1, 'heks')));   // lantai heksagon
  if (e.t === 'kuning') keping(e.pts, 2, (p, d, l) => { R(p, d, 0, l-0.2, 0.32, 0, 0.35, '#e8b923'); R(p, d, 0, l-0.2, 0.2, 0.35, 0.85, '#f2c430'); R(p, d, l-0.2, l, 0.3, 0, 0.87, '#202020'); });
  if (e.t === 'besi') keping(e.pts, 2, (p, d, l) => { R(p, d, 0, 0.14, 0.07, 0, 0.75, '#8d9399'); R(p, d, 0, l, 0.04, 0.45, 0.8, '#b9bfc6'); R(p, d, 0, l, 0.07, 0.58, 0.66, '#99a0a8'); });
  if (e.t === 'simen') keping(e.pts, 3, (p, d, l) => R(p, d, 0, l-0.03, 0.22, 0, 0.35, '#c9c5bb'));
  if (e.t === 'hiasan') keping(e.pts, 1, (p, d, l) => out.push(rect(p, d, 0, l, 0.45, 0, 0.9, 'daun')));
  if (e.t === 'tiang') {
    const d = e.d || 0;
    out.push(shape(e.p, 0.22, 8, 0, 5, '#9aa0a5'), shape(e.p, 0.16, 8, 5, 11, '#a7adb2'), shape(e.p, 0.35, 4, 3.8, 3.95, '#c9912b'));
    for (const s of [-1, 1]) { R(e.p, d, Math.min(0, s), Math.max(0, s), 0.07, 10.85, 11, '#a7adb2'); R(move(e.p, d, s*1.3), d, -0.55, 0.55, 0.24, 10.9, 11.2, '#e8e6da'); }
  }
  if (e.t === 'sawit') {
    out.push(shape(e.p, 0.4, 8, 0, 4.5, '#6b5138'), shape(e.p, 0.6, 8, 4.5, 5.6, '#7a5a30'), shape(e.p, 0.75, 6, 4.8, 5.3, '#c4632a'));
    for (let i = 0; i < 11; i++) {
      const arah = i*360/11 + (e.d || 0), naik = i % 2 ? 0.5 : 0;
      [5.9, 6.3, 6.1, 5.4, 4.6].forEach((h, j) => R(e.p, arah, j*0.8, (j+1)*0.8 + 0.1, 0.45 - j*0.07, h + naik, h + naik + 0.16, j % 2 ? '#3c7a2b' : '#4a8c31'));
    }
  }
  return out;
}
const bentukAsal = shapes;
shapes = e => GARIS[e.t] || TITIK[e.t] ? perabot(e).filter(f => !['daun','heks'].includes(f.properties.color)) : bentukAsal(e);   // daun dilukis pada lapisan sendiri

// Lapisan lantai pejalan kaki (heksagon merah) dan tekstur daun
let sedia = false;
function sediakan() {
  const c = document.createElement('canvas'); c.width = 96; c.height = 84;
  const g = c.getContext('2d'); g.fillStyle = '#6e2a2c'; g.fillRect(0, 0, 96, 84);
  for (let x = 0; x <= 4; x++) for (let y = -1; y <= 3; y++) {
    const cx = x*24, cy = y*28 + (x % 2)*14;
    g.beginPath(); for (let k = 0; k < 6; k++) g.lineTo(cx + 15*Math.cos(k*Math.PI/3), cy + 15*Math.sin(k*Math.PI/3));
    g.fillStyle = '#bb4a4e'; g.fill(); g.strokeStyle = '#6e2a2c'; g.lineWidth = 2; g.stroke();
  }
  map.addImage('heks', g.getImageData(0, 0, 96, 84), {pixelRatio: 2});
  const img = new Image();
  img.onload = () => {
    map.addImage('daun', img, {pixelRatio: 2});
    map.addSource('daun', {type:'geojson', data:{type:'FeatureCollection', features:[]}});
    map.addLayer({id:'daun', type:'fill-extrusion', source:'daun', paint:{'fill-extrusion-pattern':['get','color'],
      'fill-extrusion-base':['get','base'], 'fill-extrusion-height':['get','top']}});
    drawn = 0;
  };
  img.src = 'data:image/jpeg;base64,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';
  sedia = true;
}
const lukisAsal = lukis;
lukis = () => {
  if (!sedia) sediakan();
  lukisAsal();
  if (map.getSource('daun')) map.getSource('daun').setData({type:'FeatureCollection',
    features: edits.filter(e => ['hiasan','kaki'].includes(e.t) && e.pts.length > 1).flatMap(perabot)
      .filter(f => f.properties.color === 'daun' || f.properties.color === 'heks')});
};

// Titik kuning yang boleh ditarik
const pemegang = document.createElement('div'); document.body.appendChild(pemegang);
function titikKuning() {
  pemegang.innerHTML = '';
  if (!garis) return;
  garis.pts.forEach((p, i) => {
    const t = document.createElement('div');
    t.style.cssText = 'position:fixed;z-index:3;width:30px;height:30px;margin:-15px;border-radius:50%;background:#ffd60acc;border:3px solid #111;box-sizing:border-box;touch-action:none';
    t.onpointerdown = e => { t.setPointerCapture(e.pointerId); t.tarik = true; };
    t.onpointermove = e => {
      if (!t.tarik) return;
      garis.pts[i] = map.unproject([e.clientX, e.clientY]).toArray();
      letakTitik();
      if (Date.now() - lukisLewat > 90) { lukisLewat = Date.now(); lukis(); }
    };
    t.onpointerup = t.onpointercancel = () => { t.tarik = false; simpan(); lukis(); };
    pemegang.appendChild(t);
  });
  letakTitik();
}
function letakTitik() {
  if (!garis) return;
  [...pemegang.children].forEach((t, i) => { const q = map.project(garis.pts[i]); t.style.left = q.x + 'px'; t.style.top = q.y + 'px'; });
}
map.on('render', letakTitik);
function tamat() {
  if (garis && garis.pts.length < 2) edits = edits.filter(e => e !== garis);
  garis = null; titikKuning();
}
const dekat = (p, jauh) => edits.findIndex(e => GARIS[e.t] && lengkung(e.pts).some(x => metres(x, p) < jauh));

const letakAsal = letak;
letak = p => {
  const t = $('tool').value;
  if (GARIS[t]) {
    if (!garis || garis.t !== t) { tamat(); garis = {t, pts:[p]}; edits.push(garis); papar('Ketik titik hujung'); }
    else {
      const a = garis.pts[garis.pts.length-1];
      garis.pts.push([(a[0]+p[0])/2, (a[1]+p[1])/2], p); papar('Tarik titik kuning untuk lengkungkan');
    }
  } else if (t === 'ubah') {
    const i = dekat(p, 4);
    tamat(); if (i < 0) return papar('Ketik pada garisan');
    garis = edits[i];
  } else if (t === 'del' && dekat(p, 2.5) >= 0) { tamat(); edits.splice(dekat(p, 2.5), 1); }
  else { tamat(); return letakAsal(p); }
  simpan(); titikKuning(); lukis();
};
$('siapGaris').onclick = () => { tamat(); simpan(); };
$('tool').addEventListener('change', () => { if ($('tool').value !== 'ubah') tamat(); });
$('edit').addEventListener('click', () => { if (!editing) tamat(); });
const undoAsal = $('undo').onclick;
$('undo').onclick = () => {
  if (garis && garis.pts.length > 2) { garis.pts.splice(-2); simpan(); titikKuning(); }
  else { garis = null; titikKuning(); undoAsal(); }
};

// Pembatas menghalang kereta
const hitPerabot = hit;
hit = p => hitPerabot(p) || edits.some(e => ['kuning','besi','simen'].includes(e.t) && metres(e.pts[0], p) < 600 &&
  lengkung(e.pts).some(x => metres(x, p) < 0.8));
