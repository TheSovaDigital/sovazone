// No external requests. Quotes, rates, usage and dependency errors are fixtures.
import assert from 'node:assert/strict';
import general from '../api/username-value.js';
import telegram from '../api/telegram-username-value.js';
process.env.OPENAI_API_KEY='test-only';
let requests=0,rates=0,fail=false;
globalThis.fetch=async (url,options)=>{
  assert.ok(options.signal instanceof AbortSignal);
  if(url.includes('coingecko.com')){
    rates++;
    return {ok:true,json:async()=>({'the-open-network':{usd:2}})};
  }
  assert.equal(url,'https://api.openai.com/v1/responses');
  requests++;
  await new Promise(resolve=>setTimeout(resolve,5));
  if(fail)return {ok:false,status:503,json:async()=>({error:'fixture'})};
  const estimate={priceMin:150,priceMax:350,category:'word',categoryCode:'english_word',
    marketTier:'medium',archetype:'generic',wordStructure:'none',demandScore:61,qualityScore:61,
    liquidity:'medium',uncertain:false,openEnded:false,factors:[]};
  return {ok:true,json:async()=>({output_text:JSON.stringify(estimate),usage:{
    input_tokens:100,input_tokens_details:{cached_tokens:30},output_tokens:10}})};
};
async function run(platform,username,lang='en'){
  const req={method:'POST',headers:{origin:'https://sovazone.com','x-forwarded-for':'test-'+platform},
    body:{username,platform,lang,website:''}};
  const res={headers:{},setHeader(k,v){this.headers[k]=v},status(c){this.code=c;return this},json(v){this.body=v}};
  await (platform==='telegram'?telegram:general)(req,res);
  assert.equal(res.headers['Access-Control-Allow-Origin'],req.headers.origin);
  return {status:res.code,data:res.body,mode:res.headers['X-Sova-Estimate-Metrics']};
}
for(const platform of ['instagram','tiktok','telegram']){
  const before=requests;
  const same=()=>run(platform,'microharbor');
  const batch=await Promise.all([same(),same(),same()]);
  assert.equal(requests-before,1);
  assert.equal(batch.filter(r=>r.mode==='ai,100,30,10').length,1);
  assert.equal(batch.filter(r=>r.mode==='server_cache').length,2);
  for (const r of batch){
    assert.equal(r.status,200);assert.equal(r.data.platform,platform);
    assert.deepEqual(r.data,batch[0].data);
  }
  assert.equal((await same()).mode,'server_cache');
  assert.equal(requests-before,1);
  assert.equal((await run(platform,'microharbor','ru')).status,200);
  assert.equal(requests-before,2);
  fail=true;
  const retry=()=>run(platform,'retryharbor');
  assert.deepEqual((await Promise.all([retry(),retry()])).map(r=>r.status),[502,502]);
  assert.equal(requests-before,3);
  fail=false;
  assert.equal((await retry()).status,200);
  assert.equal(requests-before,4);
}
assert.equal(rates,1);
console.log('PASS per-platform in-flight deduplication, usage, language split, cache, retry after simulated failure');
