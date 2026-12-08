import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
export function parseCatalog(html) {
  const cards = [...html.matchAll(/<article\b[^>]*class="username-card"[^>]*>[\s\S]*?<\/article>/g)];
  if (!cards.length) throw Error('No catalog cards');
  const rows = new Map();
  for (const [card] of cards) {
    const href=card.match(/class="username-name-link" href="([^"]+)"/)?.[1];
    const id=href?.match(/^(?:\/?en\/)?\/?username\/([a-z0-9._]+)\/?$/i)?.[1]?.toLowerCase();
    const label=card.match(/class="username-name">([^<]+)</)?.[1]?.trim();
    const status=card.match(/class="username-link"[^>]*>([^<]+)</)?.[1]?.trim();
    const priceText=card.match(/class="username-price">([^<]+)</)?.[1]?.trim();
    const sold=/^(Sold|Продан|Продано)$/i.test(status||'');
    const price=Number(priceText?.match(/^([1-9]\d*)\$$/)?.[1]);
    if(!id||rows.has(id)||!Number.isSafeInteger(price)||!label||!status) throw Error('Unrecognized or duplicate catalog card; inspect source');
    if(!sold && (!/^@[a-z0-9._]+$/i.test(label)||label.slice(1).toLowerCase()!==id||!/^instagram\.com\/[a-z0-9._]+$/i.test(status))) throw Error('Unrecognized active listing; inspect source');
    rows.set(id,{id,price,sold,length:label.slice(1).length});
  }
  return rows;
}
const median=values=>{const s=[...values].sort((a,b)=>a-b);return (s[Math.floor((s.length-1)/2)]+s[Math.ceil((s.length-1)/2)])/2;};
export function summarize(ru,en,date) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date)throw Error('Use a valid observation date');
  const a=parseCatalog(ru),b=parseCatalog(en);
  if(a.size!==b.size)throw Error('RU and EN catalog counts differ');
  for(const [id,r] of a){const e=b.get(id);if(!e||r.price!==e.price||r.sold!==e.sold||(!r.sold&&r.length!==e.length))throw Error('RU and EN catalog rows differ; review before publishing');}
  const active=[...a.values()].filter(r=>!r.sold),prices=active.map(r=>r.price).sort((x,y)=>x-y);
  if(!prices.length)throw Error('No active listings');
  const sum=prices.reduce((s,p)=>s+p,0),med=median(prices);
  const counts=new Map(),groups=new Map();
  for(const r of active){counts.set(r.price,(counts.get(r.price)||0)+1);const group=r.length>=8&&r.length<=11?'8-11':String(r.length);if(!groups.has(group))groups.set(group,[]);groups.get(group).push(r.price);}
  return {snapshot_date:date,platform:'instagram',currency:'USD',scope:'sovazone_catalog',active_listings:prices.length,excluded_sold_listings:a.size-prices.length,median_asking_price:med,mean_asking_price:Number((sum/prices.length).toFixed(2)),min_asking_price:prices[0],max_asking_price:prices.at(-1),sum_asking_prices:sum,index_base_date:'2026-12-08',index_value:Number((100*med/650).toFixed(2)),distribution:[...counts].sort((a,b)=>a[0]-b[0]).map(([asking_price,listing_count])=>({asking_price,listing_count})),length_groups:[...groups].sort((a,b)=>parseInt(a[0])-parseInt(b[0])).map(([g,v])=>{const [min,max=min]=g.split('-').map(Number);return {length_min:min,length_max:max,listing_count:v.length,median_asking_price:median(v)};})};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const date=process.argv[2];
  if(!date)throw Error('Usage: node scripts/prepare-price-index-snapshot.mjs YYYY-MM-DD');
  console.log(JSON.stringify(summarize(fs.readFileSync('usernames.html','utf8'),fs.readFileSync('en/usernames.html','utf8'),date),null,2));
}
