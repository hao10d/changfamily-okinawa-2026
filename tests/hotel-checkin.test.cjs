const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const context = vm.createContext({ window: {} });
vm.runInContext(read('trip-data.js'), context);
const data = context.window.extendedTripData;
const html = read('index.html');

test('actual hotel nights match confirmations and main travel dates', () => {
  const plan = data.plans.f;
  assert.equal(plan.days.length, 6);
  assert.match(plan.route[0].note, /11\/3–11\/6/);
  assert.match(plan.route[1].note, /11\/6–11\/8/);
  assert.equal(plan.route[0].nights, '3');
  assert.equal(plan.route[1].nights, '2');
  assert.match(plan.days[0].stay, /スマイル/);
  assert.match(plan.days[2].stay, /スマイル/);
  assert.match(plan.days[3].stay, /ALPHABED/);
  assert.match(plan.days[4].stay, /ALPHABED/);
});

test('arrival guidance appears in the data used by screen and print', () => {
  const days = data.enhancements.f;
  assert.ok(days[0].flow.some(r => r[1] === '20:55–21:20' && /三筆|各筆/.test(r[3])));
  assert.ok(days[3].flow.some(r => r[1] === '08:45' && /11\/6/.test(r[3])));
  assert.ok(days[3].flow.some(r => r[1] === '20:05–20:30' && /15:00–24:00/.test(r[3])));
  assert.ok(days[5].flow.some(r => /11\/8 10:00 前退房/.test(r[3])));
});

test('menus link to arrival guide and pre-registration does not imply check-in or payment', () => {
  assert.ok((html.match(/href="#hotel-checkin"/g) || []).length >= 3);
  for (const id of ['hotel-checkin', 'checkin-north', 'checkin-naha']) {
    assert.equal((html.match(new RegExp(`id="${id}"`, 'g')) || []).length, 1);
  }
  assert.match(html, /3 成人，資料 3\/3 完成/);
  assert.match(html, /2 成人，資料 2\/2 完成/);
  assert.match(html, /2 成人＋1 兒童，資料 3\/3 完成/);
  assert.match(html, /到店入住尚未辦理/);
  assert.match(html, /不是實際訂房/);
  assert.match(html, /不等於已扣款/);
  assert.match(html, /住宿實刷金額見<a href="#booking">旅費明細<\/a>/);
});

test('no credential URLs, reservation IDs, or private files are published', () => {
  const files = fs.readdirSync(root).filter(f => /\.(html|js|css)$/.test(f));
  for (const file of files) {
    const source = read(file);
    assert.doesNotMatch(source, /onestayapp\.com\/s\/|pre-checkin\.and-iot\.jp\/confirm\//);
    assert.doesNotMatch(source, /\bIY\d{10,}\b|\bR\d{9}\b/);
    assert.doesNotMatch(source, /private-checkin|hotel-checkin-private\.pdf/);
  }
});
