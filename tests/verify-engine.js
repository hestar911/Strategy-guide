// 验证脚本：用最小 DOM mock 跑通本地分析引擎，检查不同活动是否落在不同锚点
const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');
const blocks = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const main = blocks.sort((a, b) => b.length - a.length)[0];

const stubEl = () => ({
  innerHTML: '', textContent: '', value: '', style: {}, dataset: {},
  classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
  appendChild() {}, addEventListener() {}, querySelectorAll: () => [],
  getAttribute() { return null; }, setAttribute() {}, focus() {}, click() {}
});
const fakeDoc = {
  getElementById: () => stubEl(), querySelector: () => stubEl(),
  querySelectorAll: () => [], createElement: () => stubEl(),
  addEventListener() {}, body: stubEl()
};
const fakeWin = { addEventListener() {}, localStorage: { getItem: () => null, setItem() {} }, matchMedia: () => ({ matches: false }) };

const fn = new Function('window', 'document', 'navigator', 'localStorage', main +
  '\nreturn {analyzeLocally, generateItinerary};');
const API = fn(fakeWin, fakeDoc, { userAgent: 'node' }, fakeWin.localStorage);

const samples = [
  '去成都玩三天，想去宽窄巷子、大熊猫基地，还想看电影、做陶艺，晚上吃火锅',
  '厦门四天，鼓浪屿、曾厝垵、沙坡尾，想喝咖啡、做陶艺、看电影'
];

samples.forEach(txt => {
  const r = API.analyzeLocally(txt, []);
  r.itinerary = API.generateItinerary(r);
  console.log('\n===== 输入：' + txt);
  console.log('目的地:', r.destination, '| 天数:', r.days, '| 提及:', (r.mentions || []).map(m => m.name + '/' + m.kind + '/' + m.stance).join(', '));
  (r.itinerary || []).forEach(d => {
    console.log('--- Day ' + d.day + ' ' + d.title);
    (d.items || []).forEach(it => {
      const c = it._coord;
      console.log('    ' + it.name + (c ? '  [' + c[0].toFixed(4) + ',' + c[1].toFixed(4) + ']' : '  [无坐标]') + '  ' + (it.durMin || '') + 'min');
    });
  });
});

// 追加：检查 extractPins 是否每个行程项都能拿到坐标
const API2 = new Function('window','document','navigator','localStorage', main +
  '\nreturn {analyzeLocally,generateItinerary,extractPins,extractMentionPins,getSpotCoord};')(fakeWin,fakeDoc,{userAgent:'node'},fakeWin.localStorage);
const r2 = API2.analyzeLocally('去成都玩三天，宽窄巷子、大熊猫基地，看电影、做陶艺、吃火锅',[]);
r2.itinerary = API2.generateItinerary(r2);
const pins = API2.extractPins(r2);
console.log('\n===== 地图点位检查（共 '+pins.length+' 个）');
pins.forEach(p=>console.log('   Day'+p.day, p.name, '['+p.lng.toFixed(4)+','+p.lat.toFixed(4)+']', 'exact='+p.exact));
