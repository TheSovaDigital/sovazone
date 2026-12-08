// GA4 website telemetry read-only; no credentials or raw usernames reach the browser.
import {createSign} from 'node:crypto';
const PROPERTY='534646838';
const PLATFORMS=['instagram','tiktok','telegram'];
const MODES=['ai','rule','server_cache','browser_cache','unknown'];
const FIELDS=[...MODES,'ai_failed','input_tokens','cached_tokens','output_tokens'];
const NAMES=PLATFORMS.flatMap(p=>FIELDS.map(f=>'sz_val_'+p+'_'+f));
const empty=()=>({valuations:0,byPlatform:Object.fromEntries(PLATFORMS.map(p=>[p,0])),execution:{ai:0,rule:0,server_cache:0,browser_cache:0,unknown:0,ai_failed:0,input:0,cached:0,output:0,usageReported:0}});
const b64=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
function dayInZone(now,timeZone){
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
  return ['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('-');
}
function previousDay(day,n){
  const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-n);return d.toISOString().slice(0,10);
}
function apply(out,platform,field,count,value){
  if(MODES.includes(field)){out.valuations+=count;out.byPlatform[platform]+=count;out.execution[field]+=count;}
  else if(field==='ai_failed')out.execution.ai_failed+=count;
  else if(field==='input_tokens'){out.execution.input+=value;out.execution.usageReported+=count;}
  else if(field==='cached_tokens')out.execution.cached+=value;
  else if(field==='output_tokens')out.execution.output+=value;
}
export function summarizeWebsiteReport(report,now=new Date()){
  const timeZone=report?.metadata?.timeZone;
  if(!timeZone)throw Error('GA4 property timezone missing');
  const today=dayInZone(now,timeZone),first=previousDay(today,29);
  const days=Array.from({length:30},(_,i)=>previousDay(today,29-i));
  const periods=Object.fromEntries([7,14,30].map(n=>[n,empty()]));
  const byDay=new Map(days.map(day=>[day,empty()]));
  let invalid=0,firstObservedDay=null;
  for(const row of report.rows||[]){
    const raw=row.dimensionValues?.[0]?.value||'',name=row.dimensionValues?.[1]?.value||'';
    if(!/^\d{8}$/.test(raw)||!NAMES.includes(name)){invalid++;continue;}
    const day=raw.slice(0,4)+'-'+raw.slice(4,6)+'-'+raw.slice(6);
    const platform=PLATFORMS.find(p=>name.startsWith('sz_val_'+p+'_'));
    const field=name.slice(('sz_val_'+platform+'_').length);
    const count=Number(row.metricValues?.[0]?.value),value=Number(row.metricValues?.[1]?.value);
    if(day<first||day>today||!byDay.has(day)||!Number.isSafeInteger(count)||count<0||!Number.isFinite(value)||value<0){invalid++;continue;}
    if(count>0&&(!firstObservedDay||day<firstObservedDay))firstObservedDay=day;
    apply(byDay.get(day),platform,field,count,value);
    for(const length of [7,14,30])if(day>=previousDay(today,length-1))apply(periods[length],platform,field,count,value);
  }
  const partial=Boolean(report.metadata?.subjectToThresholding||report.metadata?.dataLossFromOtherRow||invalid||Number(report.rowCount||0)>(report.rows||[]).length);
  return {status:firstObservedDay?'ok':'awaiting_events',timeZone,asOf:now.toISOString(),partial,firstObservedDay,periods,series30:days.map(day=>({day,...byDay.get(day),observed:Boolean(firstObservedDay&&day>=firstObservedDay)}))};
}
let memo=null;
export async function readWebsiteStats({credential=process.env.VALUATION_GA4_READER_JSON,fetcher=fetch,now=new Date()}={}){
  if(!credential)return {status:'not_configured'};
  if(memo&&now.getTime()-memo.at<300000&&now.getTime()>=memo.at&&memo.credential===credential)return memo.report;
  try{
    const key=JSON.parse(credential);
    if(key.type!=='service_account'||typeof key.client_email!=='string'||typeof key.private_key!=='string')throw Error('invalid reader configuration');
    const iat=Math.floor(now.getTime()/1000);
    const unsigned=b64({alg:'RS256',typ:'JWT'})+'.'+b64({iss:key.client_email,scope:'https://www.googleapis.com/auth/analytics.readonly',aud:'https://oauth2.googleapis.com/token',iat,exp:iat+600});
    const assertion=unsigned+'.'+createSign('RSA-SHA256').update(unsigned).end().sign(key.private_key).toString('base64url');
    const tokenResponse=await fetcher('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion}),signal:AbortSignal.timeout(5000)});
    if(!tokenResponse.ok)throw Error('GA4 reader authentication failed');
    const token=await tokenResponse.json();
    if(typeof token.access_token!=='string')throw Error('GA4 token unavailable');
    const response=await fetcher('https://analyticsdata.googleapis.com/v1beta/properties/'+PROPERTY+':runReport',{method:'POST',headers:{Authorization:'Bearer '+token.access_token,'Content-Type':'application/json'},body:JSON.stringify({dateRanges:[{startDate:'29daysAgo',endDate:'today'}],dimensions:[{name:'date'},{name:'eventName'}],metrics:[{name:'eventCount'},{name:'eventValue'}],dimensionFilter:{filter:{fieldName:'eventName',inListFilter:{values:NAMES}}},limit:2000}),signal:AbortSignal.timeout(7000)});
    if(!response.ok)throw Error('GA4 report unavailable');
    const report=summarizeWebsiteReport(await response.json(),now);
    memo={at:now.getTime(),credential,report};return report;
  }catch{return {status:'unavailable'};}
}
