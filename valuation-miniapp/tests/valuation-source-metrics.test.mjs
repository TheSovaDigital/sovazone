import test from 'node:test';
import assert from 'node:assert/strict';
import {summarizeWebsiteReport,readWebsiteStats} from '../lib/website-analytics.js';
import {parseExecutionMetrics,newEventPath,collectStats} from '../api/analytics.js';
const now=new Date('2026-12-08T12:00:00Z');
const row=(day,event,count,value=0)=>({dimensionValues:[{value:day},{value:event}],metricValues:[{value:String(count)},{value:String(value)}]});
test('website totals use only successful event names and retain token counts, errors and time zone',()=>{
  const s=summarizeWebsiteReport({metadata:{timeZone:'Asia/Yerevan'},rows:[
    row('20261208','sz_val_instagram_ai',2),row('20261208','sz_val_telegram_browser_cache',4),
    row('20261208','sz_val_instagram_ai_failed',1),row('20261208','sz_val_instagram_input_tokens',2,3000),
    row('20261208','sz_val_instagram_cached_tokens',2,2000),row('20261208','sz_val_instagram_output_tokens',2,150),
    row('20261130','sz_val_tiktok_rule',3)
  ]},now);
  assert.equal(s.status,'ok');assert.equal(s.timeZone,'Asia/Yerevan');
  assert.equal(s.periods[7].valuations,6);assert.equal(s.periods[14].valuations,9);
  assert.equal(s.periods[7].execution.ai_failed,1);assert.equal(s.periods[7].execution.input,3000);
  assert.equal(s.periods[7].execution.cached,2000);assert.equal(s.periods[7].execution.output,150);
  assert.equal(s.periods[7].execution.usageReported,2);assert.equal(s.periods[14].byPlatform.tiktok,3);
  assert.equal(s.series30[0].observed,false);
  assert.equal(s.series30.at(-1).observed,true);
});
test('missing GA credential and empty reports cannot fabricate historical counts',async()=>{
  assert.deepEqual(await readWebsiteStats({credential:''}),{status:'not_configured'});
  assert.equal(summarizeWebsiteReport({metadata:{timeZone:'UTC'},rows:[]},now).status,'awaiting_events');
  assert.deepEqual(await readWebsiteStats({credential:'{}',fetcher:()=>{throw Error('No network expected')}}),{status:'unavailable'});
});
test('Telegram metadata accepts only bounded counts; historical events remain valid',async()=>{
  assert.deepEqual(parseExecutionMetrics('ai,1500,1000,300'),{mode:'ai',input:1500,cached:1000,output:300});
  assert.deepEqual(parseExecutionMetrics('rule'),{mode:'rule'});
  for(const v of ['ai,100,200,50','ai,-1,0,2','ai,99999999,0,1','rule,1,0,1','ai,username,0,10',''])assert.equal(parseExecutionMetrics(v),null);
  const paths=['ai,1500,1000,300','rule','server_cache',undefined].map(execution=>({pathname:newEventPath({userId:42,type:'estimate_success',platform:'telegram',source:'direct',execution},now,'test-secret')}));
  const stats=await collectStats({list:async({prefix})=>({blobs:prefix==='valuation-bot/users/'?[]:paths,hasMore:false})},now);
  assert.equal(stats.periods[7].valuations,4);
  assert.deepEqual(stats.periods[7].execution,{ai:1,rule:1,server_cache:1,unknown:1,input:1500,cached:1000,output:300,usageReported:1});
});
