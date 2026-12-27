// ===== Kereta pemain: model 3D Perodua Myvi 2005 =====
// Model: zairiq (Sketchfab), lesen CC BY 4.0
const PANJANG_MYVI = 3.75;   // meter
const myvi = new THREE.Group();
let myviSiap = false;

new THREE.GLTFLoader().load('2005_perodua_myvi.glb', gltf => {
  const model = gltf.scene;
  model.updateMatrixWorld(true);
  const pusat = nama => {
    const o = model.getObjectByName(nama);
    return o ? new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()) : null;
  };
  const buang = [];
  model.traverse(o => {
    if (/(_dam|_vlo)/i.test(o.name)) buang.push(o);
    if (o.isMesh) for (const m of [].concat(o.material)) m.metalness = Math.min(m.metalness, 0.25);
  });
  buang.forEach(o => o.visible = false);
  // pusingkan supaya bahagian depan menghala ke utara (-z)
  const depan = pusat('bump_front_ok'), belakang = pusat('bump_rear_ok');
  const pusing = new THREE.Group(); pusing.add(model);
  if (depan && belakang) pusing.rotation.y = Math.atan2(depan.x - belakang.x, -(depan.z - belakang.z));
  pusing.updateMatrixWorld(true);
  const kotakAsal = new THREE.Box3().setFromObject(pusing);
  const saiz = kotakAsal.getSize(new THREE.Vector3()), tengah = kotakAsal.getCenter(new THREE.Vector3());
  const skala = PANJANG_MYVI / Math.max(saiz.x, saiz.z);
  const letak = new THREE.Group(); letak.add(pusing);
  letak.scale.setScalar(skala);
  letak.position.set(-tengah.x*skala, -kotakAsal.min.y*skala, -tengah.z*skala);   // tayar di atas jalan
  myvi.add(letak);
  myviSiap = true;
  map.triggerRepaint();
}, undefined, e => lapor('Model Myvi gagal dimuat. Pastikan fail 2005_perodua_myvi.glb dimuat naik.'));

const scene = new THREE.Scene(), kamera = new THREE.Camera();
scene.add(myvi, new THREE.AmbientLight(0xffffff, 0.65));
const matahari = new THREE.DirectionalLight(0xffffff, 0.6); matahari.position.set(0.5, 1, 0.3); scene.add(matahari);
let renderer;
const lapisanMyvi = {
  id: 'myvi', type: 'custom', renderingMode: '3d',
  onAdd(m, gl) {
    renderer = new THREE.WebGLRenderer({canvas: m.getCanvas(), context: gl, antialias: true});
    renderer.autoClear = false;
    renderer.outputEncoding = THREE.sRGBEncoding;
  },
  render(gl, matrix) {
    if (cockpit) return lukisKabin(gl.drawingBufferWidth, gl.drawingBufferHeight);
    if (!myviSiap) return;
    const tinggi = map.getTerrain() ? map.queryTerrainElevation(pos) || 0 : 0;
    const mc = maplibregl.MercatorCoordinate.fromLngLat(pos, tinggi), s = mc.meterInMercatorCoordinateUnits();
    const L = new THREE.Matrix4().makeTranslation(mc.x, mc.y, mc.z)
      .scale(new THREE.Vector3(s, -s, s))
      .multiply(new THREE.Matrix4().makeRotationX(Math.PI/2));
    myvi.rotation.y = -heading*Math.PI/180;
    kamera.projectionMatrix = new THREE.Matrix4().fromArray(matrix).multiply(L);
    renderer.resetState();
    renderer.render(scene, kamera);
  }
};
const timerMyvi = setInterval(() => {
  if (!ready || !map.getLayer('car')) return;
  clearInterval(timerMyvi);
  map.addLayer(lapisanMyvi);
  // sembunyikan kereta kotak apabila model sudah siap
  const tukar = setInterval(() => {
    if (!myviSiap) return;
    clearInterval(tukar);
    map.setPaintProperty('car', 'fill-extrusion-opacity', 0);
  }, 300);
}, 500);

// ===== Kokpit 3D (stereng kanan). Kabin kekal pada kereta apabila kita menoleh =====
document.head.insertAdjacentHTML('beforeend', '<style>#dash{display:none!important}</style>');
const kabin = new THREE.Scene(), mata = new THREE.PerspectiveCamera(36.87, 2, 0.03, 10);
mata.rotation.order = 'YXZ';
kabin.add(new THREE.HemisphereLight(0xffffff, 0x30343a, 1.1));
const cahaya = new THREE.DirectionalLight(0xffffff, 0.45); cahaya.position.set(0.3, 1, 0.5); kabin.add(cahaya);
const bahan = c => new THREE.MeshLambertMaterial({color: c});
const gelap = bahan(0x24262a), kelabu = bahan(0x4a4e55), hitam = bahan(0x101113), perak = bahan(0xb9bec6),
  kain = bahan(0x34363c), siling = bahan(0xbdbab2), cat = bahan(0xe9e9ea);
function tambah(geo, m, x, y, z, induk) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); (induk || kabin).add(o); return o;
}
const petak = (w, h, d, m, x, y, z, induk) => tambah(new THREE.BoxGeometry(w, h, d), m, x, y, z, induk);
function batang(a, b, tebal, m) {                       // tiang antara dua titik
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const o = petak(tebal, tebal, A.distanceTo(B), m, 0, 0, 0);
  o.position.copy(A).add(B).multiplyScalar(0.5); o.lookAt(B); return o;
}
// papan pemuka (pemandu di x = 0, tengah kereta di x = -0.37)
petak(1.72, 0.05, 0.42, gelap, -0.37, -0.15, -0.95);
petak(1.72, 0.2, 0.06, kelabu, -0.37, -0.27, -0.75);
petak(1.72, 0.015, 0.02, perak, -0.37, -0.19, -0.715);
petak(1.72, 0.3, 0.1, gelap, -0.37, -0.52, -0.78);
petak(0.42, 0.05, 0.12, hitam, 0, -0.105, -0.8);        // hud meter
petak(0.55, 0.1, 0.02, hitam, -0.78, -0.28, -0.715);    // laci
const meter = document.createElement('canvas'); meter.width = 256; meter.height = 96;
const teksturMeter = new THREE.CanvasTexture(meter);
tambah(new THREE.PlaneGeometry(0.27, 0.1), new THREE.MeshBasicMaterial({map: teksturMeter}), 0, -0.14, -0.715);
// skrin radio dan lubang angin
petak(0.24, 0.14, 0.03, hitam, -0.37, -0.2, -0.71);
petak(0.2, 0.1, 0.005, new THREE.MeshBasicMaterial({color: 0x1d4f7a}), -0.37, -0.2, -0.692);
for (const x of [-1.12, -0.56, -0.18, 0.31]) {
  tambah(new THREE.TorusGeometry(0.045, 0.01, 8, 24), perak, x, -0.205, -0.71);
  petak(0.08, 0.008, 0.01, hitam, x, -0.205, -0.71); petak(0.008, 0.08, 0.01, hitam, x, -0.205, -0.71);
}
// konsol tengah dan gear
petak(0.28, 0.5, 0.06, kelabu, -0.37, -0.48, -0.68);
batang([-0.37, -0.5, -0.62], [-0.37, -0.34, -0.55], 0.025, perak);
tambah(new THREE.SphereGeometry(0.035, 16, 12), hitam, -0.37, -0.33, -0.545);
// stereng
const stereng = new THREE.Group(); stereng.position.set(0, -0.265, -0.58); stereng.rotation.x = -0.35; kabin.add(stereng);
const roda = new THREE.Group(); stereng.add(roda);
tambah(new THREE.TorusGeometry(0.175, 0.022, 12, 48), hitam, 0, 0, 0, roda);
petak(0.34, 0.035, 0.025, gelap, 0, -0.01, 0, roda); petak(0.04, 0.17, 0.025, gelap, 0, -0.09, 0, roda);
petak(0.12, 0.085, 0.045, gelap, 0, -0.01, 0.005, roda);
tambah(new THREE.CircleGeometry(0.022, 20), perak, 0, -0.01, 0.03, roda);
// tiang A, B, C, bumbung dan cermin pandang belakang
for (const [x, atas] of [[0.5, 0.42], [-1.24, -1.16]]) {
  batang([x, -0.14, -0.96], [atas, 0.26, -0.45], 0.065, gelap);
  batang([x, -0.16, 0.2], [atas, 0.26, 0.18], 0.085, gelap);
  batang([x, -0.16, 0.95], [atas, 0.26, 0.82], 0.11, gelap);
  batang([atas, 0.26, -0.45], [atas, 0.26, 0.82], 0.06, siling);
  petak(0.05, 0.5, 2.1, kelabu, x + Math.sign(atas)*0.01, -0.43, 0);       // pintu
  petak(0.09, 0.03, 0.8, gelap, x - Math.sign(atas)*0.05, -0.3, -0.2);     // perehat tangan
  petak(0.07, 0.015, 0.1, perak, x - Math.sign(atas)*0.035, -0.22, -0.4);  // pemegang pintu
}
petak(1.66, 0.03, 1.3, siling, -0.37, 0.285, 0.18);
petak(1.62, 0.05, 0.06, gelap, -0.37, 0.265, -0.46);
petak(0.22, 0.07, 0.025, hitam, -0.36, 0.17, -0.55);
petak(0.19, 0.05, 0.005, bahan(0x8fb8d8), -0.36, 0.17, -0.536);
batang([-0.36, 0.2, -0.55], [-0.36, 0.27, -0.5], 0.02, hitam);
for (const x of [0.66, -1.42]) {                        // cermin sisi
  petak(0.17, 0.11, 0.08, cat, x, -0.11, -0.82); petak(0.14, 0.085, 0.005, bahan(0x6f93b3), x, -0.11, -0.777);
}
petak(1.5, 0.03, 0.7, cat, -0.37, -0.2, -1.45);         // bonet depan
// tempat duduk
for (const [x, z] of [[-0.74, 0.18], [0.02, 0.8], [-0.76, 0.8]]) {
  petak(0.46, 0.55, 0.14, kain, x, -0.42, z); petak(0.24, 0.16, 0.09, kain, x, -0.06, z);
  petak(0.46, 0.12, 0.42, kain, x, -0.68, z - 0.24);
}
petak(1.66, 0.4, 0.06, kelabu, -0.37, -0.42, 1.12);     // belakang kereta
petak(1.66, 0.05, 0.08, gelap, -0.37, 0.24, 1.05);
petak(1.9, 0.04, 2.4, hitam, -0.37, -0.82, 0);          // lantai

let lajuLama = '';
function lukisKabin(lebar, tinggi) {
  const teks = $('speed').textContent;
  if (teks !== lajuLama) {
    lajuLama = teks;
    const g = meter.getContext('2d');
    g.fillStyle = '#05070a'; g.fillRect(0, 0, 256, 96);
    g.strokeStyle = '#e0282e'; g.lineWidth = 6; g.beginPath(); g.arc(128, 88, 74, Math.PI*1.1, Math.PI*1.9); g.stroke();
    g.fillStyle = '#fff'; g.font = 'bold 38px sans-serif'; g.textAlign = 'center'; g.fillText(teks, 128, 76);
    teksturMeter.needsUpdate = true;
  }
  roda.rotation.z = ((key.L ? 1 : 0) - (key.R ? 1 : 0)) * 1.2;
  mata.aspect = lebar/tinggi;
  mata.setViewOffset(lebar, tinggi, 0, tinggi*0.03, lebar, tinggi);   // padankan garis ufuk peta
  mata.rotation.y = -cam.yaw*Math.PI/180;
  mata.updateProjectionMatrix();
  renderer.resetState();
  renderer.clearDepth();
  renderer.render(kabin, mata);
}
setInterval(() => {   // kabin mesti dilukis paling atas
  if (!cockpit || !map.getLayer('myvi')) return;
  const semua = map.getStyle().layers;
  if (semua[semua.length - 1].id !== 'myvi') map.moveLayer('myvi');
}, 500);
