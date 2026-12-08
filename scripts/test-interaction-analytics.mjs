import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
for (const file of ['script.js','en/script.js']) {
  const src=fs.readFileSync(file,'utf8');
  const listeners={},calls=[];
  const location=new URL('https://sovazone.com/'+(file.startsWith('en/')?'en/':'')+'post/example');
  const document={addEventListener(n,f){listeners[n]=f;}};
  const window={gtag(...a){calls.push(a)},addEventListener(n,f){listeners[n]=f;}};
  const start=src.indexOf('  function installInteractionAnalytics()');
  const end=src.indexOf('  function buildCounterpartPath',start);
  assert.ok(start>=0&&end>start);
  vm.runInNewContext(src.slice(start,end)+'\ninstallInteractionAnalytics();installInteractionAnalytics();',{document,window,location,URL,initAnalytics(){}});
  function click(href,type='click',button=0,trusted=true){
    listeners[type]({isTrusted:trusted,type,button,target:{closest(){return {href,hasAttribute(){return false}}}}});
  }
  click('https://sovazone.com/usernames?private=do-not-send');
  click('https://sovazone.com/en/username/example');
  click('https://sovazone.com/services/consultation');
  click('https://t.me/SovaDS?text=private');
  click('https://t.me/SovaUsername','auxclick',1);
  click('https://sovazone.com/tools/instagram-username-value');
  click('https://sovazone.com/sell');
  const n=calls.length;
  click('https://t.me/share/url?url=private');
  click('https://unknown.example/usernames');
  click('https://sovazone.com/usernames','click',0,false);
  assert.equal(calls.length,n);
  listeners.submit({isTrusted:true,target:{matches(){return true},closest(){return {getAttribute(){return 'instagram'}}}}});
  assert.deepEqual(calls.map(c=>c[1]),['sz_catalog_click','sz_username_detail_click','sz_service_click','sz_telegram_contact_click','sz_telegram_channel_click','sz_valuation_click','sz_sell_guide_click','sz_valuation_submit']);
  assert.ok(calls.every(c=>c[2].sz_source_section==='blog'&&c[2].sz_language===(file.startsWith('en/')?'en':'ru')));
  assert.ok(!JSON.stringify(calls).includes('private'));
  const before=calls.length;
  listeners['sova:valuation-metrics']({detail:{platform:'telegram',mode:'ai',usage:[1500,1000,300],username:'private',priceMin:100}});
  assert.deepEqual(calls.slice(before).map(c=>c[1]),['sz_val_telegram_ai','sz_val_telegram_input_tokens','sz_val_telegram_cached_tokens','sz_val_telegram_output_tokens']);
  assert.equal(calls[before+1][2].value,1500);
  assert.equal(calls[before+2][2].value,1000);
  assert.equal(calls[before+3][2].value,300);
  assert.ok(!JSON.stringify(calls).includes('private'));
  listeners['sova:valuation-metrics']({detail:{platform:'arbitrary',mode:'ai',usage:[1,0,1]}});
  assert.equal(calls.length,before+4);
  listeners['sova:valuation-metrics']({detail:{platform:'tiktok',mode:'browser_cache',usage:[1,0,1]}});
  assert.equal(calls.at(-1)[1],'sz_val_tiktok_browser_cache');
  assert.equal(calls.length,before+5);

}
console.log('SOVA_INTERACTION_ANALYTICS_PASS');
