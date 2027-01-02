// Draws the flat artwork on the badges (build/signs/*.png) from design/marks. Run: node design/rooms/signs.cjs
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const marks = path.join(__dirname, '../marks'), out = path.join(__dirname, 'build/signs');
fs.mkdirSync(out, { recursive: true });
const palette = JSON.parse(fs.readFileSync(`${marks}/palette.json`));
const rooms = JSON.parse(fs.readFileSync(path.join(__dirname, 'rooms.json')));
const svg = (f, x, y, s) => fs.readFileSync(`${marks}/${f}.svg`, 'utf8').replace('<svg ', `<svg x="${x}" y="${y}" width="${s}" height="${s}" `);
const jobs = {};
const add = (name, w, h, body) => { jobs[name] = [w, h, `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`]; };
const chip = (t, x, y, s) => `<rect x="${x + 2}" y="${y + 2}" width="${s - 4}" height="${s - 4}" rx="${s * 0.16}" fill="${palette[t].fill}" stroke="${palette[t].ink}" stroke-width="4"/>${svg(`types/${t}`, x + s * 0.13, y + s * 0.13, s * 0.74)}`;
// 400 px = one board cell.
for (const p of new Set(rooms.map((r) => r.points))) {
  add(`points-${p}`, 232, 232, `<circle cx="116" cy="116" r="114" fill="#fff6dc"/><text x="116" y="181" text-anchor="middle" font-family="Inter" font-weight="900" font-size="180" fill="#141a26">${p}</text>`);
}
for (const t of Object.keys(palette)) {
  add(`type-${t}`, 232, 232, `<circle cx="116" cy="116" r="114" fill="${palette[t].fill}"/><circle cx="116" cy="116" r="114" fill="#fff" opacity=".3"/>${svg(`types/${t}`, 38, 38 + (t === 'reactor' ? -9 : 0), 156)}`);
}
// Points and type in one badge, for the rooms seen from above (painted/).
for (const { type, points } of rooms) {
  const c = palette[type].fill;
  add(`badge-${type}-${points}`, 328, 184, `<clipPath id="a"><rect width="328" height="184" rx="92"/></clipPath><g clip-path="url(#a)"><rect width="328" height="184" fill="#fff6dc"/>`
    + `<rect x="160" width="168" height="184" fill="${c}"/><rect x="160" width="168" height="184" fill="#fff" opacity=".3"/></g>`
    + `<text x="90" y="145" text-anchor="middle" font-family="Inter" font-weight="900" font-size="148" fill="#141a26">${points}</text>`
    + svg(`types/${type}`, 172, 28 + (type === 'reactor' ? -7 : 0), 128));
}
for (const { icons } of rooms) {
  if (!icons) continue;
  const mark = `icons/${icons.by}-${icons.points > 0 ? 'plus' : 'minus'}${Math.abs(icons.points)}`;
  const key = `${icons.by}${icons.points}-${icons.types.join('-')}`, n = icons.types.length;
  const back = (w) => `<rect width="${w}" height="224" rx="30" fill="${icons.points > 0 ? '#d3f7c4' : '#ffc4ba'}"/>`;
  const wide = 232 + n * 176;
  add(`${key}-wide`, wide, 224, back(wide) + svg(mark, 14, 12, 200) + icons.types.map((t, i) => chip(t, 222 + i * 176, 28, 168)).join(''));
  if (n > 1) {
    const s = 104;
    add(`${key}-stack`, 336, 328, `<rect width="336" height="328" rx="30" fill="${icons.points > 0 ? '#d3f7c4' : '#ffc4ba'}"/>` + svg(mark, 73, 8, 190)
      + icons.types.map((t, i) => chip(t, 168 - n * 54 + i * 108 + 2, 214, s)).join(''));
    const spots = n === 2 ? [[224, 6], [224, 114]] : [[222, 6], [222, 114], [330, 60]];
    const w = n === 2 ? 338 : 444;
    add(`${key}-tight`, w, 224, back(w) + svg(mark, 14, 12, 200) + icons.types.map((t, i) => chip(t, spots[i][0], spots[i][1], s)).join(''));
  }
}
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const [name, [w, h, body]] of Object.entries(jobs)) {
    await page.setViewportSize({ width: w, height: h });
    await page.setContent(`<style>*{margin:0}svg{display:block}</style>${body}`);
    await page.screenshot({ path: `${out}/${name}.png`, omitBackground: true });
  }
  await browser.close();
  console.log(Object.keys(jobs).length, 'signs');
})();
