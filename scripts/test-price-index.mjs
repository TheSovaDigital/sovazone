import fs from 'node:fs';
import assert from 'node:assert/strict';
const dir='research/data/price-index/';
const rows=f=>fs.readFileSync(dir+f,'utf8').trim().split(/\r?\n/).slice(1).map(l=>l.split(','));
const snap=rows('monthly-snapshots.csv');
assert.equal(snap.length,1);
const p=rows('instagram-price-distribution-2026-12-08.csv').flatMap(r=>Array(Number(r[4])).fill(Number(r[3]))).sort((a,b)=>a-b);
const s=snap[0];const med=(p[Math.floor((p.length-1)/2)]+p[Math.ceil((p.length-1)/2)])/2;
assert.equal(p.length,Number(s[4]));assert.equal(med,Number(s[6]));assert.equal((p.reduce((a,b)=>a+b,0)/p.length).toFixed(2),s[7]);assert.equal(p[0],Number(s[8]));assert.equal(p.at(-1),Number(s[9]));assert.equal(p.reduce((a,b)=>a+b,0),Number(s[10]));assert.equal(Number(s[12]),100*med/650);
assert.equal(rows('instagram-length-groups-2026-12-08.csv').reduce((a,r)=>a+Number(r[5]),0),p.length);
for(const prefix of ['','en/']){const h=fs.readFileSync(prefix+'research/username-price-index.html','utf8');assert.ok(h.includes('$650'));assert.ok(h.includes('100.00'));assert.ok(h.includes('monthly-snapshots.csv'));assert.ok(h.includes('10.5281/zenodo.24968467'));assert.ok(fs.readFileSync(prefix+'research.html','utf8').includes('research/username-price-index'));assert.ok(fs.readFileSync(prefix?'en/sitemap.xml':'sitemap-pages.xml','utf8').includes('https://sovazone.com/'+prefix+'research/username-price-index'));}
console.log('SOVA_PRICE_INDEX_PASS');
