const ENGINE_VERSION='telegram-v1.4';
const buckets=globalThis.__sovaTelegramValuationBuckets||(globalThis.__sovaTelegramValuationBuckets=new Map());
const valuationCache=globalThis.__sovaTelegramValuationCache||(globalThis.__sovaTelegramValuationCache=new Map());
const fxCache=globalThis.__sovaTonUsdCache||(globalThis.__sovaTonUsdCache={rate:null,at:0,lastSuccessAt:0,source:'unavailable'});

// The 2026-11-24 4-letter market benchmark is the lower quartile of sales >=100 TON,
 // not the absolute Fragment listing minimum or a live confirmed bid.
const FOUR_CHAR_REFERENCE_TON=6500;
const surnameCache=globalThis.__sovaSurnameCache||(globalThis.__sovaSurnameCache=new Map());
const GLOBAL_BRANDS=new Set(['apple','nike','tesla','google','amazon','microsoft','instagram','facebook','tiktok','adidas','cocacola','samsung','youtube','netflix','spotify','bmw','mercedes','porsche','ferrari','gucci','chanel','rolex','nvidia','openai','mastercard']);

const MARKET_EVIDENCE=`
You classify Telegram usernames for the SovaZone valuation engine. You do NOT set the final price. Return semantic category, demand score, quality score, liquidity and exactly three concise factors.

The backend has a cleaned Fragment market layer from 15,626 historical sales. Treat sale prices as evidence, never ground truth.
- 73.3% of the older sample were classified as technical/floor candidates. Such purchases are evidence that many ordinary 5+ character usernames trade at very low prices. Some represent NFT conversion; do not automatically discard all cheap transactions or give weak names artificial premiums.
- Frequent exact-price clusters are downweighted rather than treated as independent market prices.
- Clean four-character usernames have their own collectible scarcity class. A conservative 6,500 TON benchmark uses sales data dated 2026-11-24 (4-letter names, sales over 100 TON). It is a benchmark, NOT a live or universal Fragment minimum.
- For 5+ characters, do NOT use 120–150 TON as a universal floor. That figure came from a filtered subset of relatively expensive trades. A much larger on-chain sample shows most ordinary 5+ character sales close at 10 TON or less. Very weak, long, random, digit-suffixed, or underscore names have little independent resale demand.
- High statistical outliers were quarantined and their NFT transfer histories checked. Do not use suspicious or unverified headline sales as direct calibration.
- Examples with enough transfer history and no ownership cycle detected include trading 51,660 TON, monkey 26,686, white 8,105, moonbirds 7,500, glock 5,000, princess 4,166, phoenix 3,801, brand 3,000 and amazing 2,222. These show that genuinely attractive terms can trade far above ordinary medians, but a single transaction is not a fixed current value.
- Examples such as weird 42,000 and jason 20,000 had ownership cycles near the recorded sale and must not be used as trusted price anchors. Other very large early sales without enough transfer history are also not trusted anchors.

DEMAND SCORE
Score standalone buyer demand from 0 to 100. It should measure how many real Telegram users/businesses would independently want the exact username, not how much one bidder once paid.
0-20: random or almost no identity demand; classify unrecognizable strings as random even if pronounceable.
21-40: weak/niche term.
41-55: ordinary meaningful word/name with a limited buyer pool.
56-70: useful, memorable term or common identity.
71-84: attractive broad word/name/category.
85-91: very strong international term.
92-96: rare premium term with broad buyer demand.
97-100: exceptional universal identity term; use very sparingly.

RULES
- English generally has broader demand, but personal identity demand matters more than language alone.
- Russian transliterations, names, surnames, geography and other languages can be valuable when the real buyer pool is strong.
- A short full word is usually stronger than a random string of the same length.
- Diminutives, awkward transliterations and weak long phrases should be discounted.
- Repetition and visually clean patterns can create collectible demand even without dictionary meaning.
- Underscores and random letter-number suffixes sharply reduce buyer demand. Do not promote a weak username to premium because it is short, could hypothetically be a brand, or contains a generic English syllable.
- First names carry a special USD band of $500–10,000, depending on demand, and surnames carry $300–5,000 ONLY when independent evidence confirms it is a surname.
- Do NOT guess or invent surname origin or pronounceability. The backend verifies suspected surnames with Wikidata (instance of family name Q101352); without verification it explicitly declines surname categorization.
- For globally obscure words or genuine two-recognizable-word combinations of 5+ characters, use the limited $5–100 USD band; do not misclassify an established single word as a compound.
- Use premium/elite ONLY where there are many independently motivated buyers for this exact spelling. Default ordinary names, diminutives and niche transliterations to micro/low/medium rather than strong.
- A common word is not automatically a high-value collectible; avoid conflating grammatical validity with real buyer demand.
- Globally famous trademarks are special cases and should not receive an ordinary free-market score.
- Do not copy any historical sale price into the score.

MARKET TIER
Also classify one deterministic marketTier. This is a demand class, not a price estimate:
- zero: no standalone resale demand.
- micro: recognizable but weak Telegram buyer pool, especially ordinary geography.
- low: limited personal identity demand, weak diminutives or ordinary niche names.
- medium: useful but not premium term, greeting or narrower commercial descriptor.
- strong: compact strong identity term, strong transliteration or strong common name.
- premium: broad memorable English identity term with many independent buyers.
- elite: exceptional iconic identity or direct Telegram-specific identity association; use sparingly.

WORD STRUCTURE
Return wordStructure as one of none, single_word, two_word_compound, obscure_word. Two-word means two distinct recognizable standalone words, not an ordinary established single dictionary word. Use obscure_word for demonstrably niche vocabulary, not merely unfamiliar foreign words.
ARCHETYPE
Return archetype as one of generic, greeting, commercial, finance, animal, platform_identity, name, geography, pattern, random. Use platform_identity only when the exact word/name has an unusually strong direct association with Telegram itself.

Calibration examples are classification references, not hardcoded prices:
- aaaa => strong / pattern
- work => premium / commercial
- alex => strong / name
- volk => strong / generic
- hello => medium / greeting
- money => premium / finance
- cloud => premium / generic
- dream => premium / generic
- love => strong / generic
- pavel => elite / platform_identity because of the Telegram founder association
- pasha => low / name
- paris => medium / geography (internationally known city, unlike ordinary obscure geography)
- monkey => elite / animal
- trading => medium / commercial
- qzxvna => zero / random
Generalize these distinctions to similar usernames instead of copying the examples mechanically.
`;

function normalizeUsername(value){
  let v=String(value||'').trim();
  v=v.replace(/^https?:\/\/(www\.)?(t\.me|telegram\.me|fragment\.com\/username)\//i,'');
  v=v.replace(/^@/,'').split(/[/?#]/)[0].trim();
  return v;
}

function clientIp(req){
  const f=req.headers['x-forwarded-for'];
  return String(Array.isArray(f)?f[0]:(f||req.socket&&req.socket.remoteAddress||'unknown')).split(',')[0].trim();
}

function rateLimited(req){
  const now=Date.now(),windowMs=60*60*1000,limit=30,ip=clientIp(req);
  let b=buckets.get(ip);
  if(!b||now-b.start>windowMs){b={start:now,count:0};buckets.set(ip,b);}
  b.count++;
  if(buckets.size>2500){for(const [k,v] of buckets){if(now-v.start>windowMs)buckets.delete(k);}}
  return b.count>limit;
}

function outputText(data){
  if(data&&typeof data.output_text==='string'&&data.output_text)return data.output_text;
  for(const item of (data&&data.output||[]))for(const part of (item.content||[]))if(part.type==='output_text'&&part.text)return part.text;
  return '';
}

function niceTon(n){
  n=Math.max(0,Number(n)||0);
  let step=5;
  if(n>=20000)step=1000;
  else if(n>=5000)step=250;
  else if(n>=1000)step=100;
  else if(n>=200)step=25;
  else if(n>=50)step=10;
  return Math.round(n/step)*step;
}

function niceUsd(n){
  n=Math.max(0,Number(n)||0);
  let step=1;
  if(n>=50000)step=5000;
  else if(n>=20000)step=1000;
  else if(n>=5000)step=500;
  else if(n>=1000)step=250;
  else if(n>=200)step=50;
  else if(n>=50)step=10;
  else if(n>=10)step=5;
  return Math.round(n/step)*step;
}

let pendingRate;
async function tonUsdRate(){
  const now=Date.now();
  if(now-fxCache.at<30*60*1000)return fxCache;
  const sources=[
    {url:'https://api.coingecko.com/api/v3/simple/price?ids=the-open-network&vs_currencies=usd',parse:d=>Number(d?.['the-open-network']?.usd),name:'coingecko'},
    {url:'https://api.coinbase.com/v2/prices/TON-USD/spot',parse:d=>Number(d?.data?.amount),name:'coinbase'}
  ];
  for(const source of sources){
    try{
      const r=await fetch(source.url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(3000)});
      if(!r.ok)continue;
      const data=await r.json();
      const rate=source.parse(data);
      if(Number.isFinite(rate)&&rate>0.05&&rate<100){
        fxCache.rate=rate;fxCache.at=now;fxCache.lastSuccessAt=now;fxCache.source=source.name;
        return fxCache;
      }
    }catch{}
  }
  // Never invent a fixed USD conversion when providers fail.
  if(Number.isFinite(fxCache.rate)&&fxCache.rate>0&&now-fxCache.lastSuccessAt<6*60*60*1000){
    fxCache.at=now;fxCache.source='recent_cache';return fxCache;
  }
  fxCache.rate=null;fxCache.at=now;fxCache.source='unavailable';
  return fxCache;
}

function baseBand(score){
  score=Math.max(0,Math.min(100,Number(score)||0));
  if(score<=20)return [0,20];
  if(score<=35)return [20,80];
  if(score<=45)return [50,150];
  if(score<=55)return [80,250];
  if(score<=65)return [120,500];
  if(score<=75)return [250,1000];
  if(score<=84)return [500,2500];
  if(score<=90)return [1000,5000];
  if(score<=95)return [2500,10000];
  if(score<=98)return [5000,18000];
  return [10000,30000];
}

function lengthFactor(len){
  if(len<=5)return 1.25;
  if(len===6)return 1.15;
  if(len===7)return 1;
  if(len===8)return .9;
  if(len===9)return .8;
  if(len===10)return .7;
  return .6;
}

function categoryFactor(code){
  if(code==='abbreviation')return 1.25;
  if(code==='english_word')return 1.15;
  if(code==='first_name'||code==='geography')return 1;
  if(code==='russian_word_translit'||code==='surname')return .9;
  if(code==='other_language_word')return .85;
  if(code==='leetspeak')return .75;
  return 1;
}

function patternBand(username,score){
  const s=username.toLowerCase(),len=s.length;
  if(len<5)return null;
  if(/^([a-z0-9])\1+$/.test(s)){
    if(len===5)return [500,3000];
    return [200,1200];
  }
  if(len<=7&&s===s.split('').reverse().join('')&&new Set(s).size<=3)return [250,1500];
  if(len<=7&&new Set(s).size<=Math.max(2,Math.floor(len/2))&&score>=45)return [150,1000];
  return null;
}

function legacyTier(score){
  score=Math.max(0,Math.min(100,Number(score)||0));
  if(score<=20)return 'zero';
  if(score<=55)return 'micro';
  if(score<=70)return 'low';
  if(score<=84)return 'strong';
  if(score<=94)return 'premium';
  return 'elite';
}

// All ordinary tiers are denominated in USD and converted at the current TON/USD rate.
function tierBandUsd(tier){
  if(tier==='zero')return [0,0];
  if(tier==='micro')return [0,50];
  if(tier==='low')return [5,100];
  if(tier==='medium')return [100,2000];
  if(tier==='strong')return [500,5000];
  if(tier==='premium'||tier==='elite')return [1000,30000];
  return [0,50];
}
function cappedTier(tier,score){
  const levels=['zero','micro','low','medium','strong','premium','elite'];
  const chosen=Math.max(0,levels.indexOf(tier));
  const ceiling=score<25?1:score<45?2:score<60?3:score<75?4:score<88?5:6;
  return levels[Math.min(chosen,ceiling)];
}
function firstNameUsd(score){
  if(score<60)return [500,1500];
  if(score<75)return [800,3000];
  if(score<90)return [1500,6500];
  return [3500,10000];
}
function surnameUsd(score){
  if(score<60)return [300,800];
  if(score<75)return [400,1500];
  if(score<90)return [800,3000];
  return [1800,5000];
}
async function verifySurname(username){
  const key=username.toLowerCase(),now=Date.now(),prev=surnameCache.get(key);
  if(prev&&now-prev.at<24*60*60*1000)return prev.result;
  let result={verified:false,source:null};
  if(!/^[a-z]{4,32}$/.test(key))return result;
  try{
    for(const language of ['en','ru']){
      const url='https://www.wikidata.org/w/api.php?'+new URLSearchParams({action:'wbsearchentities',search:username,language,format:'json',type:'item',limit:'10'});
      const response=await fetch(url,{headers:{Accept:'application/json','User-Agent':'SovaZone-Surname-Verification/1.4'},signal:AbortSignal.timeout(2500)});
      if(!response.ok)continue;
      const hits=((await response.json()).search||[]).filter(x=>String(x.label||'').toLowerCase()===key&&/^Q[0-9]+$/.test(x.id)).slice(0,8);
      if(!hits.length)continue;
      const durl='https://www.wikidata.org/w/api.php?'+new URLSearchParams({action:'wbgetentities',ids:hits.map(x=>x.id).join('|'),props:'claims',format:'json'});
      const details=await fetch(durl,{headers:{Accept:'application/json','User-Agent':'SovaZone-Surname-Verification/1.4'},signal:AbortSignal.timeout(2500)});
      if(!details.ok)continue;
      const entries=(await details.json()).entities||{};
      for(const hit of hits){
        const statements=entries[hit.id]?.claims?.P31||[];
        if(statements.some(x=>x.mainsnak?.datavalue?.value?.id==='Q101352')){
          result={verified:true,source:'https://www.wikidata.org/wiki/'+hit.id};break;
        }
      }
      if(result.verified)break;
    }
  }catch{/* Missing independent verification must not become a surname premium. */}
  if(surnameCache.size>2500)surnameCache.clear();
  surnameCache.set(key,{at:now,result});
  return result;
}
function telegramRange(username,c,surnameEvidence){
  const lower=username.toLowerCase(),len=lower.length,score=Math.max(0,Math.min(100,Number(c.demandScore)||0));
  const tier=cappedTier(c.marketTier||legacyTier(score),score);
  if(lower.includes('_'))return {currency:'usd',min:0,max:0,note:'symbol-zero'};
  if(len===4){
    if(tier==='elite')return {currency:'ton',min:20000,max:50000,note:'four-char-elite'};
    if(tier==='premium')return {currency:'ton',min:10000,max:30000,note:'four-char-premium'};
    if(tier==='strong')return {currency:'ton',min:FOUR_CHAR_REFERENCE_TON,max:15000,note:'four-char-strong'};
    return {currency:'ton',min:FOUR_CHAR_REFERENCE_TON,max:8500,note:'four-char-floor'};
  }
  if(c.categoryCode==='random'||c.archetype==='random'||tier==='zero')return {currency:'usd',min:0,max:0,note:'random-zero'};
  if(/^(?=.*[a-z])(?=.*[0-9])[a-z0-9]+$/.test(lower)&&c.categoryCode!=='pattern')return {currency:'usd',min:0,max:0,note:'alphanumeric-zero'};
  if(/^\d{5,}$/.test(lower)){
    if(/^([0-9])\1{4,}$/.test(lower)||'0123456789'.includes(lower)||'9876543210'.includes(lower))
      return {currency:'usd',min:5,max:100,note:'numeric-pattern'};
    return {currency:'usd',min:0,max:0,note:'numeric-zero'};
  }
  if(c.categoryCode==='first_name'){
    const [min,max]=firstNameUsd(score);
    return {currency:'usd',min,max,note:'first-name'};
  }
  if(c.categoryCode==='surname'){
    if(surnameEvidence?.verified){
      const [min,max]=surnameUsd(score);return {currency:'usd',min,max,note:'verified-surname'};
    }
    return {currency:'usd',min:0,max:50,note:'unverified-surname'};
  }
  if(c.wordStructure==='two_word_compound'||c.wordStructure==='obscure_word')
    return {currency:'usd',min:5,max:100,note:c.wordStructure};
  if(c.categoryCode==='pattern'&&/^([a-z0-9])\1{4,}$/.test(lower))
    return {currency:'usd',min:len===5?100:5,max:len===5?500:100,note:'pattern'};
  const [min,max]=tierBandUsd(tier);
  return {currency:'usd',min,max,note:'tier'};
}
function localizedLiquidity(value,lang){
  if(lang==='en')return value[0].toUpperCase()+value.slice(1);
  return value==='high'?'Высокая':value==='medium'?'Средняя':'Низкая';
}

function invalidUsernameResponse(username,lang){
  return {username,platform:'telegram',engineVersion:ENGINE_VERSION,priceMin:0,priceMax:0,priceMinTon:0,priceMaxTon:0,tonUsdRate:null,tonUsdSource:'not_applicable',openEnded:false,uncertain:false,specialCase:'invalid_username',category:lang==='en'?'Invalid Telegram username':'Недопустимый Telegram username',categoryCode:'special',qualityScore:0,demandScore:0,liquidity:'low',liquidityLabel:localizedLiquidity('low',lang),factors:lang==='en'?[{title:'Telegram rule',text:'A Telegram username cannot start or end with an underscore.'},{title:'Tradability',text:'An invalid public username is not assigned a normal resale range.'},{title:'Estimate',text:'SovaZone therefore shows no ordinary market value.'}]:[{title:'Правило Telegram',text:'Username Telegram не может начинаться или заканчиваться символом подчёркивания.'},{title:'Оборот',text:'Недопустимый публичный username не получает обычный диапазон перепродажи.'},{title:'Оценка',text:'Поэтому SovaZone не показывает для него обычную рыночную стоимость.'}],disclaimer:lang==='en'?'Invalid Telegram username format: no ordinary market estimate is shown.':'Недопустимый формат Telegram username: обычная рыночная оценка не показывается.'};
}

function brandResponse(username,lang,rate){
  const lower=username.toLowerCase();
  if(!GLOBAL_BRANDS.has(lower))return null;
  return {username,platform:'telegram',engineVersion:ENGINE_VERSION,priceMin:0,priceMax:0,priceMinTon:0,priceMaxTon:0,tonUsdRate:rate,openEnded:false,uncertain:true,specialCase:'global_brand',category:lang==='en'?'Global trademark':'Глобальный товарный знак',categoryCode:'special',qualityScore:95,liquidity:'low',liquidityLabel:localizedLiquidity('low',lang),factors:lang==='en'?[{title:'Trademark',text:'An exact global trademark is not treated as an ordinary freely tradable username.'},{title:'Market evidence',text:'Headline Fragment transactions for famous brands are not used as normal comparables.'},{title:'Risk',text:'Legal, platform and buyer-specific factors make a generic market estimate misleading.'}]:[{title:'Товарный знак',text:'Точное совпадение с глобальным брендом не оценивается как обычный свободно торгуемый username.'},{title:'Данные рынка',text:'Громкие сделки Fragment с известными брендами не используются как обычные аналоги.'},{title:'Риск',text:'Юридические, платформенные и индивидуальные факторы делают обычную рыночную оценку некорректной.'}],disclaimer:lang==='en'?'Special case: no ordinary SovaZone market range is shown.':'Особый случай: обычный рыночный диапазон SovaZone не показывается.'};
}

function applyRange(username,classification,lang,fx,surnameEvidence){
  const range=telegramRange(username,classification,surnameEvidence);
  const fxAvailable=Number.isFinite(fx.rate)&&fx.rate>0;
  const four=range.currency==='ton';
  const minUsd=four?(fxAvailable?niceUsd(range.min*fx.rate):null):range.min;
  const maxUsd=four?(fxAvailable?niceUsd(range.max*fx.rate):null):range.max;
  const minTon=four?range.min:(fxAvailable?Math.round(range.min/fx.rate):null);
  const maxTon=four?range.max:(fxAvailable?Math.round(range.max/fx.rate):null);
  let factors=Array.isArray(classification.factors)?classification.factors.slice(0,3):[];
  if(four){
    factors[0]={title:lang==='en'?'Four-character scarcity benchmark':'Редкость четырёх символов',
      text:lang==='en'?'The 6,500 TON benchmark is from 24 Nov 2026 4-letter sales >=100 TON. It is neither a live Fragment minimum nor a confirmed sale for this particular handle.':'Ориентир 6 500 TON взят из выборки сделок четырёхбуквенных ников от 100 TON за 24.11.2026, не является текущим минимумом Fragment или подтверждённой ценой этого ника.'};
  }else if(range.note==='verified-surname'){
    factors[0]={title:lang==='en'?'Independently verified surname':'Независимо подтверждённая фамилия',
      text:(lang==='en'?'Surname record: ':'Запись о фамилии: ')+surnameEvidence.source};
  }else if(range.note==='unverified-surname'){
    factors=[
      {title:lang==='en'?'Unverified surname':'Фамилия не подтверждена',text:lang==='en'?'An independent surname record was not found; no surname premium is applied.':'Независимая запись о фамилии не найдена, надбавка за фамилию не применяется.'},
      {title:lang==='en'?'Limited evidence':'Недостаточно данных',text:lang==='en'?'The spelling has not been shown to have a broad identity buyer pool.':'Не подтверждён широкий спрос на это написание.'},
      {title:lang==='en'?'Conditional estimate':'Условная оценка',text:lang==='en'?'The term is treated as an unverified identifier, not a confirmed surname.':'Обозначение оценивается без предположений о происхождении фамилии.'}
    ];
  }else if(range.note.endsWith('zero')){
    factors[0]={title:lang==='en'?'No independent demand':'Нет самостоятельного спроса',text:lang==='en'?'Symbols, arbitrary numbers and meaningless combinations do not receive artificial collectible premiums.':'Символы, произвольные цифры и бессмысленные сочетания не получают искусственной коллекционной премии.'};
  }else if(['two_word_compound','obscure_word'].includes(range.note)){
    factors[0]={title:lang==='en'?'Niche buyer pool':'Узкая аудитория',text:lang==='en'?'The unusual word or two-word combination has limited independent demand.':'Редкое слово или комбинация двух слов имеет ограниченный круг покупателей.'};
  }
  while(factors.length<3)factors.push({title:lang==='en'?'Market factor':'Рыночный фактор',text:lang==='en'?'Included in the indicative assessment.':'Учтён в ориентировочной оценке.'});
  const liquidity=range.currency==='usd'&&range.max<=100?'low':(['low','medium','high'].includes(classification.liquidity)?classification.liquidity:'low');
  const category=range.note==='unverified-surname'?(lang==='en'?'Surname not confirmed':'Фамилия не подтверждена'):range.note==='verified-surname'?(lang==='en'?'Verified surname':'Подтверждённая фамилия'):classification.category;
  return {username,platform:'telegram',engineVersion:ENGINE_VERSION,priceMin:minUsd,priceMax:maxUsd,priceMinTon:minTon,priceMaxTon:maxTon,
    tonUsdRate:fxAvailable?Number(fx.rate.toFixed(4)):null,tonUsdSource:fx.source,
    openEnded:false,uncertain:true,specialCase:'none',category,categoryCode:range.note==='unverified-surname'?'unverified':classification.categoryCode,
    qualityScore:Math.max(0,Math.min(100,Math.round(Number(classification.qualityScore)||0))),demandScore:Math.max(0,Math.min(100,Math.round(Number(classification.demandScore)||0))),
    liquidity,liquidityLabel:localizedLiquidity(liquidity,lang),factors,
    surnameEvidenceUrl:surnameEvidence?.verified?surnameEvidence.source:null,
    fourCharReferenceAsOf:four?'2026-11-24':null,
    disclaimer:lang==='en'?'Indicative estimate, not a guaranteed sale. Four-character benchmarks refer to a dated selection of sales, not the absolute Fragment listing minimum. Exact NFT status and bids were not verified.':'Ориентировочная оценка, не гарантия сделки. База для четырёх символов отражает датированную выборку продаж, а не абсолютный минимум Fragment. Точный статус NFT и ставки не проверялись.'};
}
// Share concurrent work only within the same function instance. The existing
// rate check runs first and only successful results enter the regular cache.
const inFlight = new Map();

export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Robots-Tag','noindex');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'; base-uri 'none'");
  res.setHeader('X-Sova-Engine-Version',ENGINE_VERSION);
  res.setHeader('Access-Control-Expose-Headers','X-Sova-Estimate-Metrics');
  const metrics=(mode,usage)=>{
    const valid=n=>Number.isSafeInteger(n)&&n>=0&&n<=10000000;
    const input=usage?.input_tokens,cached=usage?.input_tokens_details?.cached_tokens,output=usage?.output_tokens;
    const full=valid(input)&&valid(cached)&&valid(output)&&cached<=input;
    res.setHeader('X-Sova-Estimate-Metrics',mode+(full?','+input+','+cached+','+output:''));
  };
  const origin=String(req.headers.origin||'');
  if(origin==='https://sovazone.com'||origin==='https://www.sovazone.com'){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');}
  res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers','Content-Type');
  if(req.method==='OPTIONS')return res.status(204).end();
  if(req.method!=='POST')return res.status(405).json({error:'Method not allowed'});

  const body=req.body||{};
  const lang=String(body.lang||'ru').toLowerCase()==='en'?'en':'ru';
  if(body.website)return res.status(400).json({error:'Invalid request'});
  const username=normalizeUsername(body.username);
  if(!username||username.length>32||!/^[A-Za-z0-9_]+$/.test(username))return res.status(400).json({error:lang==='en'?'Invalid Telegram username format.':'Некорректный формат Telegram username.'});
  if(!/[A-Za-z0-9]/.test(username))return res.status(400).json({error:lang==='en'?'A username cannot consist only of dots or underscores.':'Никнейм не может состоять только из точек или подчёркиваний.'});
  if(username.length<4)return res.status(400).json({error:lang==='en'?'Telegram collectible valuation currently supports usernames from 4 characters.':'Оценка collectible username Telegram сейчас поддерживает ники от 4 символов.'});
  if(username.startsWith('_')||username.endsWith('_'))return res.status(200).json(invalidUsernameResponse(username,lang));

  if (!pendingRate) pendingRate = tonUsdRate().finally(() => { pendingRate = null; });
  const fx = await pendingRate;
  const brand=brandResponse(username,lang,fx.rate);
  if(brand){metrics('rule');return res.status(200).json(brand);}

  const cacheKey=`${ENGINE_VERSION}:${lang}:${username.toLowerCase()}:${fx.rate===null?'no-fx':Math.round(fx.rate*100)/100}`;
  const cached=valuationCache.get(cacheKey);
  if(cached){metrics('server_cache');return res.status(200).json(cached);}
  if(rateLimited(req))return res.status(429).json({error:lang==='en'?'Too many estimates. Try again later.':'Слишком много оценок. Попробуйте позже.'});
  if(!process.env.OPENAI_API_KEY)return res.status(503).json({error:lang==='en'?'Valuation service is not connected yet.':'Сервис оценки ещё не подключён.'});

  const schema={type:'object',additionalProperties:false,properties:{category:{type:'string'},categoryCode:{type:'string',enum:['english_word','russian_word_translit','other_language_word','first_name','surname','geography','numeric','pattern','leetspeak','abbreviation','random']},marketTier:{type:'string',enum:['zero','micro','low','medium','strong','premium','elite']},archetype:{type:'string',enum:['generic','greeting','commercial','finance','animal','platform_identity','name','geography','pattern','random']},wordStructure:{type:'string',enum:['none','single_word','two_word_compound','obscure_word']},demandScore:{type:'integer',minimum:0,maximum:100},qualityScore:{type:'integer',minimum:0,maximum:100},liquidity:{type:'string',enum:['low','medium','high']},uncertain:{type:'boolean'},factors:{type:'array',minItems:3,maxItems:3,items:{type:'object',additionalProperties:false,properties:{title:{type:'string'},text:{type:'string'}},required:['title','text']}}},required:['category','categoryCode','marketTier','archetype','wordStructure','demandScore','qualityScore','liquidity','uncertain','factors']};
  const languageRule=lang==='en'?'Return category and factors in concise natural English.':'Верни category и факторы на коротком естественном русском языке.';
  const signals={length:username.length,hasUnderscore:username.includes('_'),allNumeric:/^\d+$/.test(username),lettersOnly:/^[a-z]+$/i.test(username),uniqueChars:new Set(username.toLowerCase()).size};
  const requestBody={model:process.env.VALUATION_MODEL||'gpt-5.6-luna',store:false,reasoning:{effort:'none'},temperature:0,instructions:MARKET_EVIDENCE+'\n'+languageRule,input:`Classify Telegram username @${username}. Deterministic signals: ${JSON.stringify(signals)}. Do not estimate price; only classify demand/quality.`,max_output_tokens:550,text:{verbosity:'low',format:{type:'json_schema',name:'telegram_username_classification_v2',strict:true,schema}}};
  async function calculate() {
      const r=await fetch('https://api.openai.com/v1/responses',{method:'POST',signal:AbortSignal.timeout(30000),headers:{Authorization:`Bearer ${process.env.OPENAI_API_KEY}`,'Content-Type':'application/json'},body:JSON.stringify(requestBody)});
      const data=await r.json();
      metrics('ai',data?.usage);
      if(!r.ok){console.error('Telegram valuation OpenAI error',r.status);return null;}
      const txt=outputText(data);if(!txt)throw new Error('Empty model response');
      const classification=JSON.parse(txt);
      if (!classification || typeof classification.categoryCode !== 'string' ||
          !Number.isFinite(classification.demandScore)) throw new Error('Incomplete estimate');
      const surnameEvidence=classification.categoryCode==='surname'?await verifySurname(username):{verified:false,source:null};
      const parsed=applyRange(username,classification,lang,fx,surnameEvidence);
      valuationCache.set(cacheKey,parsed);if(valuationCache.size>5000){const first=valuationCache.keys().next().value;valuationCache.delete(first);}
      return parsed;
  }

  const workKey = cacheKey + ':' + username;
  const pending = inFlight.get(workKey);
  try {
    metrics(pending ? 'server_cache' : 'ai');
    const work = pending || calculate();
    if (!pending) inFlight.set(workKey,work);
    const parsed = await work;
    if (!parsed) return res.status(502).json({error:lang==='en'?'Valuation service is temporarily unavailable.':'Сервис оценки временно недоступен.'});
    return res.status(200).json(parsed);
  }catch(e){console.error('telegram-username-value error');return res.status(500).json({error:lang==='en'?'Could not complete the estimate.':'Не удалось выполнить оценку.'});}
  finally {
    if (!pending) inFlight.delete(workKey);
  }
}
