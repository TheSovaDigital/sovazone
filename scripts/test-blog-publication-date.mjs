import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
for (const [prefix,locale,expected] of [['','ru-RU','14 декабря 2026 г.'],['en/','en-US','December 14, 2026']]) {
  const template=fs.readFileSync(prefix+'post.html','utf8');
  const fn=template.match(/function formatDate\(value\) \{[\s\S]*?\n    \}/)?.[0];
  assert.ok(fn,'Missing date formatter '+prefix);
  for(const tz of ['America/Los_Angeles','Asia/Yerevan','Pacific/Kiritimati']) {
    process.env.TZ=tz;
    assert.equal(vm.runInNewContext(fn+'\nformatDate("2026-12-14")').replace(/\s+/g,' '),expected, prefix+tz);
  }
  for(const p of JSON.parse(fs.readFileSync(prefix+'content/blog/index.json','utf8'))) {
    const h=fs.readFileSync(prefix+'post/'+p.slug+'.html','utf8');
    const label=new Intl.DateTimeFormat(locale,{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(p.date));
    assert.ok(h.includes('<strong id="post-date">'+label+'</strong>'),prefix+p.slug+' static date');
    assert.ok(h.includes(fn),prefix+p.slug+' runtime formatter');
  }
}
console.log('BLOG_DATE_REGRESSIONS_OK');
