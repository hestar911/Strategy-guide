// 地图渲染冒烟测试：用假 TMap + 假 DOM 跑 renderWithTMap，确认每个点都建了 Marker/圆点/标签
const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');
const blocks = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
// 先取含坐标转换的 head 块（未排序），再取最长的块作为主逻辑
const head = blocks.find(s => s.includes('const TMAP_A='));
const coordPart = head.slice(head.indexOf('const TMAP_A='));
const main = [...blocks].sort((a, b) => b.length - a.length)[0];

// ---- 假 DOM ----
const makeEl = (tag) => {
  const el = {
    tagName: tag, className: '', textContent: '', title: '', children: [], style: {}, dataset: {},
    clientWidth: 640, clientHeight: 360,
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    appendChild(c) { this.children.push(c); return c; },
    addEventListener() {}, setAttribute() {}, getAttribute() { return null; },
    querySelectorAll(sel) {
      // 只处理 .map-label
      if (sel === '.map-label') {
        const out = [];
        const walk = (n) => { (n.children || []).forEach(c => { if ((c.className || '').includes('map-label')) out.push(c); walk(c); }); };
        walk(this);
        return out;
      }
      return [];
    },
    querySelector() { return null; }
  };
  return el;
};
const mapEl = makeEl('div');
const fakeDoc = {
  getElementById(id) { return id === 'map' ? mapEl : makeEl('div'); },
  createElement(t) { return makeEl(t); },
  querySelectorAll() { return []; },
  querySelector() { return null; },
  addEventListener() {}, body: makeEl('body')
};
const fakeWin = { addEventListener() {}, localStorage: { getItem: () => null, setItem() {} }, matchMedia: () => ({ matches: false }) };

// ---- 假 TMap ----
const calls = { marker: 0, poly: 0, line: 0, infowin: 0 };
class L { constructor(lat, lng) { this.lat = lat; this.lng = lng; } }
class Style { constructor(o) { Object.assign(this, o); } }
class FakeMap {
  constructor(el, opt) { this.el = el; this.opt = opt; this._z = opt.zoom; }
  getZoom() { return this._z; } setZoom(z) { this._z = z; } setCenter() {} fitBounds() {} resize() {} on() {} destroy() {}
}
class Bounds { constructor(sw, ne) { this.sw = sw; this.ne = ne; } }
let lastPolyGeometries=[];
class MultiPolygon { constructor(o) { calls.poly++; this.o = o; lastPolyGeometries = o.geometries || []; } on() {} }
class MultiPolyline { constructor(o) { calls.line++; this.o = o; } }
class MultiMarker { constructor(o) { calls.marker++; this.o = o; } }
class InfoWindow { constructor(o) { calls.infowin++; this.o = o; } close() {} setContent() {} setPosition() {} open() {} }
const TMap = { LatLng: L, Map: FakeMap, LatLngBounds: Bounds, PolygonStyle: Style, PolylineStyle: Style, MultiPolygon, MultiPolyline, MultiMarker, InfoWindow };

const API = new Function('window', 'document', 'navigator', 'localStorage', 'TMap', 'setTimeout',
  coordPart + '\n' + main + '\nreturn {analyzeLocally,generateItinerary,extractPins,extractMentionPins,renderWithTMap};'
)(fakeWin, fakeDoc, { userAgent: 'node' }, fakeWin.localStorage, TMap, (fn) => { try { fn(); } catch (e) {} });

const r = API.analyzeLocally('去成都玩三天，宽窄巷子、大熊猫基地，看电影、做陶艺、吃火锅', []);
r.itinerary = API.generateItinerary(r);
const pins = API.extractPins(r), mentions = API.extractMentionPins(r);
API.renderWithTMap(r, pins, mentions);

const labels = mapEl.querySelectorAll('.map-label').filter(n => (n.className || '').split(/\s+/)[0] === 'map-label' || /^map-label\s/.test(n.className));
console.log('行程点位:', pins.length, '| 提及点位:', mentions.length);
console.log('MultiPolygon:', calls.poly, '| MultiPolyline:', calls.line, '| InfoWindow:', calls.infowin);
console.log('圆点几何体数量:', lastPolyGeometries.length);
console.log('HTML 标签节点:', labels.length);
labels.forEach(n => console.log('   ' + n.textContent + '  gcj=' + n.dataset.lng + ',' + n.dataset.lat + (n.dataset.approx ? ' (约略)' : '')));
