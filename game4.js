// ===== Mod Edit =====
let edits = [], editing = false, road = null, started = 0, drawn = 0, loaded = false;
const KUNCI = 'editan-batupahat';
const BOLEH = new URLSearchParams(location.search).has('edit');   // link khas pemilik

document.body.insertAdjacentHTML('beforeend', `
<button id="edit" class="ui" style="left:10px;top:52px;width:38px;height:38px;font-size:18px">✏️</button>
<div id="panel" class="ui" hidden style="left:8px;right:8px;bottom:8px;padding:8px;display:flex;flex-wrap:wrap;gap:6px">
<select id="tool"><option value="b">Bangunan</option><option value="tree">Pokok</option><option value="lamp">Lampu isyarat</option>
<option value="npc">NPC orang</option><option value="car">Kenderaan</option><option value="road">Jalan</option>
<option value="m">Misi (A kemudian B)</option><option value="del">Padam</option></select>
<select id="tinggi"><option value="7">2 tingkat</option><option value="11">3 tingkat</option><option value="18">5 tingkat</option><option value="40">Menara</option></select>
<select id="warna"><option value="#f4f4f2">Putih</option><option value="#f1dfb5">Krim</option><option value="#c9735a">Bata</option><option value="#5e93bf">Biru</option><option value="#a9d08e">Hijau</option><option value="#f7d154">Kuning</option></select>
<button id="undo">↶ Buat asal</button><button id="eksport">⬇ Eksport</button></div>`);
$('panel').style.display = 'none';
if (!BOLEH) $('edit').style.display = 'none';

function simpan() {
  try { localStorage.setItem(KUNCI, JSON.stringify(edits)); } catch (e) { papar('Gagal simpan'); }
  drawn = 0;
}
async function muat() {
  try {
    const s = BOLEH && localStorage.getItem(KUNCI);
    if (s) edits = JSON.parse(s);
    else { const r = await fetch('edit.json', {cache:'no-store'}); if (r.ok) edits = await r.json(); }
  } catch (e) { console.warn(e); }
}
function papar(t) {
  $('msg').textContent = t; $('msg').hidden = false;
  clearTimeout(papar.t); papar.t = setTimeout(() => $('msg').hidden = true, 2500);
}

function shapes(e) {
  const p = e.p, d = e.d || 0;
  if (e.t === 'b') return [rect(p, d, -5, 5, 5, 0, +e.h, e.c), rect(p, d, -5.3, 5.3, 5.3, +e.h, +e.h + 0.7, '#8b3f2f'),
    ...[...Array(Math.floor(e.h/3.5))].map((_, i) => rect(p, d, -4, 4, 5.1, i*3.5+1.2, i*3.5+2.8, '#2f4858'))];
  if (e.t === 'tree') return [shape(p, 0.3, 6, 0, 2.5, '#6d4c33'), shape(p, 2, 8, 2.5, 5.5, '#2e7d32')];
  if (e.t === 'lamp' && ADA_LAMPU) return [shape(p, 0.2, 4, 0, 3.8, '#4b5563'), shape(p, 0.5, 4, 3.8, 5.3, '#111827'),
    shape(p, 0.6, 4, 4.2, 4.9, lightColor(d))];
  if (e.t === 'npc') return [shape(p, 0.22, 4, 0, 0.85, '#263238'), shape(p, 0.35, 4, 0.85, 1.5, '#1e88e5'), shape(p, 0.2, 8, 1.5, 1.8, '#c68642')];
  if (e.t === 'car') return [rect(p, d, -2.2, 2.2, 0.9, 0.3, 1, e.c), rect(p, d, -1.3, 0.8, 0.8, 1, 1.6, '#17263a')];
  if (e.t === 'm') return [shape(p, 1, 12, 0, 12, '#22c55e'), ...(e.q ? [shape(e.q, 1, 12, 0, 12, '#ef4444')] : [])];
  return [];
}
function lukis() {
  drawn = Date.now();
  map.getSource('edit').setData({type:'FeatureCollection', features: edits.flatMap(shapes)});
  map.getSource('editjalan').setData({type:'FeatureCollection', features: edits.filter(e => e.t === 'road' && e.pts.length > 1)
    .map(e => ({type:'Feature', properties:{}, geometry:{type:'LineString', coordinates:e.pts}}))});
}

function letak(p) {
  const t = $('tool').value, mission = edits.find(e => e.t === 'm');
  if (t === 'del') {
    const i = edits.findIndex(e => (e.pts || [e.p, e.q].filter(Boolean)).some(x => metres(x, p) < 8));
    if (i < 0) return papar('Tiada editan di situ');
    edits.splice(i, 1); road = null;
  } else if (t === 'road') {
    if (!road) { road = {t:'road', pts:[]}; edits.push(road); papar('Ketik titik seterusnya'); }
    road.pts.push(p);
  } else if (t === 'm') {
    if (mission && !mission.q) { mission.q = p; papar('Misi siap'); }
    else { edits = edits.filter(e => e.t !== 'm'); edits.push({t:'m', p}); papar('Sekarang ketik titik B'); }
    started = 0;
  } else edits.push({t, p, d: map.getBearing(), h: $('tinggi').value, c: $('warna').value});
  simpan();
}

let tap = null;
area.addEventListener('pointerdown', e => tap = fingers.size === 1 ? {x:e.clientX, y:e.clientY, t:Date.now()} : null);
area.addEventListener('pointerup', e => {
  if (editing && tap && Date.now() - tap.t < 400 && Math.hypot(e.clientX-tap.x, e.clientY-tap.y) < 10)
    letak(map.unproject([e.clientX, e.clientY]).toArray());
  tap = null;
});
$('edit').onclick = () => {
  if (!loaded) return;
  editing = !editing; road = null;
  setCockpit(false); setFree(editing);
  if (editing) map.jumpTo({zoom: 18, pitch: 50});
  $('panel').style.display = editing ? 'flex' : 'none';
  for (const id of ['free','reset']) $(id).hidden = editing;
  if (editing) papar('Ketik peta untuk letak. Seret untuk alih.');
};
$('tool').onchange = () => road = null;
$('undo').onclick = () => {
  if (road && road.pts.length > 1) road.pts.pop(); else { edits.pop(); road = null; }
  simpan();
};
$('eksport').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(edits)], {type:'application/json'}));
  a.download = 'edit.json'; a.click();
};

// Bangunan dan kereta yang diletak juga menghalang kereta pemain
const hitAsal = hit, blockedAsal = blocked;
hit = p => hitAsal(p) || edits.some(e => e.t === 'b' && metres(p, e.p) < 5.5);
blocked = dir => blockedAsal(dir) || edits.some(e => {
  if (e.t !== 'car' && e.t !== 'npc') return false;
  const [f, r] = relative(e.p);
  return dir*f > 0 && dir*f < 4.5 && Math.abs(r) < 1.8;
});

async function tick() {
  if (!ready) return;
  if (!loaded) {
    loaded = true; await muat();
    map.addSource('editjalan', {type:'geojson', data:{type:'FeatureCollection', features:[]}});
    map.addLayer({id:'editjalan', type:'line', source:'editjalan', layout:{'line-cap':'round', 'line-join':'round'},
      paint:{'line-pattern':'asfalt', 'line-width': m(7)}}, 'dinding');
    extrude('edit', []);
  }
  if (!map.getSource('edit')) return;
  if (Date.now() - drawn > 1000) lukis();
  const g = edits.find(e => e.t === 'm' && e.q);
  if (g && !editing) {
    if (!started && metres(pos, g.p) < 6) { started = Date.now(); papar('Misi bermula! Pergi ke tiang merah'); }
    else if (started && metres(pos, g.q) < 6) { papar(`Misi selesai! ${Math.round((Date.now()-started)/1000)} saat`); started = 0; }
  }
}
setInterval(tick, 300);

// ===== Peta mini (ketik untuk besarkan) =====
document.head.insertAdjacentHTML('beforeend', `<style>
#mini{position:fixed;z-index:2;left:10px;top:52px;width:130px;height:130px;border:3px solid #fff;border-radius:50%;overflow:hidden;transform:translateZ(0)}
#mini.besar{width:min(300px,75vh);height:min(300px,75vh);z-index:4}
#edit{top:194px !important}
</style>`);
document.body.insertAdjacentHTML('beforeend', '<div id="mini"></div>');
const mini = new maplibregl.Map({container:'mini', style:'https://tiles.openfreemap.org/styles/liberty',
  center: pos, zoom: 15.5, interactive: false, attributionControl: false, pixelRatio: 1});
const anak = document.createElement('div');
anak.style.cssText = 'width:0;height:0;border:7px solid transparent;border-bottom:18px solid #e0282e;border-top:0';
const saya = new maplibregl.Marker({element: anak, rotationAlignment:'map'}).setLngLat(pos).addTo(mini);
$('mini').onclick = () => { $('mini').classList.toggle('besar'); mini.resize(); };
mini.on('load', () => {
  mini.getLayer('building-3d') && mini.removeLayer('building-3d');
  mini.addSource('nama', {type:'geojson', data:{type:'FeatureCollection', features:[]}});
  mini.addLayer({id:'nama', type:'symbol', source:'nama',
    layout:{'text-field':['get','n'], 'text-font':['Noto Sans Bold'], 'text-size':12, 'text-allow-overlap':true},
    paint:{'text-color':'#b0004a', 'text-halo-color':'#fff', 'text-halo-width':2}});
  let bil = -1;
  setInterval(() => {
    const c = free ? map.getCenter().toArray() : pos;
    mini.jumpTo({center: c}); saya.setLngLat(pos).setRotation(heading);
    const semua = [...MERCU, ...NAMA.filter(n => !MERCU.some(m => m.id === n.id))];
    if (semua.length !== bil) {
      bil = semua.length;
      mini.getSource('nama').setData({type:'FeatureCollection', features: semua.map(n =>
        ({type:'Feature', properties:{n:n.nama}, geometry:{type:'Point', coordinates:n.at}}))});
    }
  }, 250);
});

// ===== Muka bumi: berbukit HANYA di Gunung Banang dan Jalan Minyak Beku =====
// Semua tempat lain rata. Untuk matikan terus, buka link dengan ?rata
const BANANG = [102.9405556, 1.8144444], lorongBukit = [];
function berat(p) {                     // 1 = ikut tinggi sebenar, 0 = rata
  const lembut = (d, penuh, habis) => Math.max(0, Math.min(1, (habis - d)/(habis - penuh)));
  let w = lembut(metres(p, BANANG), 1400, 2000);
  for (const q of lorongBukit) { if (w >= 1) break; w = Math.max(w, lembut(metres(p, q), 120, 280)); }
  return w;
}
async function jubin(z, x, y) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d', {willReadFrequently:true}), n = 2**z, N = 32;
  const titik = (i, j) => [(x + i/N)/n*360 - 180, Math.atan(Math.sinh(Math.PI*(1 - 2*(y + j/N)/n)))*180/Math.PI];
  const W = [];
  let ada = z < 9;
  if (z >= 9) for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const w = berat(titik(i, j)); W.push(w); if (w > 0) ada = true; }
  g.fillStyle = 'rgb(128,0,0)'; g.fillRect(0, 0, 256, 256);          // tinggi 0 m
  if (ada && z >= 9) {
    try {
    const res = await fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`);
    if (res.ok) {
      g.drawImage(await createImageBitmap(await res.blob(), {colorSpaceConversion:'none'}), 0, 0, 256, 256);
      const img = g.getImageData(0, 0, 256, 256), d = img.data;
      for (let py = 0; py < 256; py++) for (let px = 0; px < 256; px++) {
        const u = px/8, v = py/8, i = u | 0, j = v | 0, a = u - i, b = v - j, k = j*(N+1) + i;
        const w = (W[k]*(1-a) + W[k+1]*a)*(1-b) + (W[k+N+1]*(1-a) + W[k+N+2]*a)*b;
        const o = (py*256 + px)*4, h = Math.max(0, d[o]*256 + d[o+1] + d[o+2]/256 - 32768 - 5)*w + 32768;
        d[o] = h >> 8; d[o+1] = h & 255; d[o+2] = (h % 1)*256;
      }
      g.putImageData(img, 0, 0);
    }
    } catch (e) { console.warn('jubin ketinggian gagal, guna rata', e); }
  }
  const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  return blob.arrayBuffer();
}
async function cariMinyakBeku() {
  const q = '[out:json][timeout:20];way[highway][name~"Minyak Beku",i](around:9000,1.8494,102.9325);out geom;';
  try {
    const r = await fetch('https://overpass-api.de/api/interpreter', {method:'POST', body: new URLSearchParams({data:q})});
    for (const e of (await r.json()).elements) for (let i = 1; i < e.geometry.length; i++) {
      const a = [e.geometry[i-1].lon, e.geometry[i-1].lat], b = [e.geometry[i].lon, e.geometry[i].lat];
      const k = Math.ceil(metres(a, b)/60) || 1;
      for (let s = 0; s <= k; s++) lorongBukit.push([a[0] + (b[0]-a[0])*s/k, a[1] + (b[1]-a[1])*s/k]);
    }
  } catch (e) { console.warn('Jalan Minyak Beku tidak dapat dimuatkan', e); }
}
const timerBumi = setInterval(async () => {
  if (!ready) return;
  clearInterval(timerBumi);
  if (new URLSearchParams(location.search).has('rata')) return;
  await cariMinyakBeku();
  maplibregl.addProtocol('bumi', async params => {
    const [z, x, y] = params.url.slice(7).split('/').map(Number);
    return {data: await jubin(z, x, y)};
  });
  map.addSource('bumi', {type:'raster-dem', encoding:'terrarium', tileSize:256, maxzoom:14,
    tiles:['bumi://{z}/{x}/{y}'], attribution:'Ketinggian: AWS Terrain Tiles'});
  map.setTerrain({source:'bumi', exaggeration:1});
}, 500);
