(function(){
  var root=document.querySelector('[data-username-value-tool]');
  if(!root)return;
  var platform=root.getAttribute('data-platform')||'instagram';
  var lang=root.getAttribute('data-lang')||'ru';
  var form=root.querySelector('.uv-form');
  var input=root.querySelector('.uv-input');
  var button=root.querySelector('.uv-submit');
  var loader=root.querySelector('.uv-loader');
  var result=root.querySelector('.uv-result');
  var error=root.querySelector('.uv-error');
  var lastRun=0;
  var CACHE_VERSION=platform==='telegram'?'telegram-v1.4':'instagram-v4.0';
  var API_ENDPOINT=platform==='telegram'?'https://sovazone.vercel.app/api/telegram-username-value/':'https://sovazone.vercel.app/api/username-value/';

  // Reuse the existing analytics installation; never transmit input or valuation prices.
  function reportMetrics(response,ok,browserCache){
    try{
      if(!['instagram','tiktok','telegram'].includes(platform))return;
      var raw=response&&response.headers.get('X-Sova-Estimate-Metrics')||'';
      var parts=raw.split(','),mode=browserCache?'browser_cache':parts[0];
      if(!['ai','rule','server_cache','browser_cache'].includes(mode))mode='unknown';
      if(!ok&&mode!=='ai')return;
      var usage=null;
      if(mode==='ai'&&parts.length===4&&parts.slice(1).every(function(v){return /^\d{1,8}$/.test(v);})){
        var n=parts.slice(1).map(Number);
        if(n.every(function(v){return v<=10000000;})&&n[1]<=n[0])usage=n;
      }
      window.dispatchEvent(new CustomEvent('sova:valuation-metrics',{detail:{platform:platform,mode:ok?mode:'ai_failed',usage:usage}}));
    }catch(_){}
  }
  function t(ru,en){return lang==='en'?en:ru;}
  function cleanUsername(v){
    v=String(v||'').trim();
    v=v.replace(/^https?:\/\/(www\.)?(instagram\.com|tiktok\.com|t\.me|telegram\.me|fragment\.com\/username)\//i,'');
    v=v.replace(/^@/,'').split(/[/?#]/)[0].trim();
    return v;
  }
  function money(n){return '$'+Math.round(Number(n||0)).toLocaleString('en-US');}
  function priceText(data){
    if(data&&data.specialCase==='global_brand')return t('Особый случай','Special case');
    if(data&&data.specialCase==='invalid_username')return t('Недопустимый никнейм','Invalid username');
    if(platform==='telegram'&&(data.priceMin===null||data.priceMax===null)){
      var tmin=data.priceMinTon,tmax=data.priceMaxTon;
      if(tmin===null||tmax===null)return t('Курс конвертации недоступен','FX conversion unavailable');
      tmin=Number(tmin);tmax=Number(tmax);
      var fmt=function(n){return Math.round(n).toLocaleString('en-US');};
      return tmin===tmax?'≈ '+fmt(tmin)+' TON':fmt(tmin)+'–'+fmt(tmax)+' TON';
    }
    var min=Number((data&&data.priceMin)||0),max=Number((data&&data.priceMax)||0);
    if(data&&data.openEnded)return money(min)+'+';
    if(min===max)return '≈ '+money(min);
    return money(min)+'–'+money(max);
  }
  function tonText(data){
    if(platform!=='telegram'||!data||(data.specialCase&&data.specialCase!=='none'))return '';
    if(data.priceMin===null||data.priceMax===null)return '<div class="uv-confidence">'+t('Конвертация в USD временно недоступна','Live USD conversion unavailable')+'</div>';
    if(data.priceMinTon===null||data.priceMaxTon===null)return '<div class="uv-confidence">'+t('Пересчёт в TON временно недоступен','Live TON conversion unavailable')+'</div>';
    var min=Number(data.priceMinTon||0),max=Number(data.priceMaxTon||0);
    var txt=min===max?'≈ '+Math.round(min).toLocaleString('en-US')+' TON':Math.round(min).toLocaleString('en-US')+'–'+Math.round(max).toLocaleString('en-US')+' TON';
    return '<div class="uv-confidence">'+escapeHtml(txt)+'</div>';
  }
  function showError(msg){error.textContent=msg;error.classList.add('is-visible');result.classList.remove('is-visible');}
  function hideError(){error.classList.remove('is-visible');error.textContent='';}
  function setLoading(on){button.disabled=on;loader.classList.toggle('is-visible',on);button.textContent=on?t('Считаем…','Calculating…'):t('Узнать стоимость','Find value');}
  function escapeHtml(s){return String(s||'').replace(/[&<>'\"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c];});}
  function reasonCard(title,text){return '<div class="uv-reason"><strong>'+escapeHtml(title)+'</strong><span>'+escapeHtml(text)+'</span></div>';}
  function qualityLabel(score){score=Number(score||0);if(score>=80)return t('Высокое качество','High quality');if(score>=55)return t('Хорошее качество','Good quality');if(score>=30)return t('Среднее качество','Average quality');return t('Низкое качество','Low quality');}
  function liquidityLabel(data){var v=String(data.liquidity||'low');if(v==='high')return t('Высокая ликвидность','High liquidity');if(v==='medium')return t('Средняя ликвидность','Medium liquidity');return t('Низкая ликвидность','Low liquidity');}
  function cacheKey(username){return ['sova-valuation',CACHE_VERSION,platform,lang,String(username||'').toLowerCase()].join(':');}
  function completeEstimate(data,username){
    if(!data||typeof data.username!=='string'||data.username.toLowerCase()!==username.toLowerCase()||data.platform!==platform)return false;
    if(data.specialCase==='global_brand'||data.specialCase==='invalid_username')return true;
    function valid(a,b){return Number.isFinite(a)&&Number.isFinite(b)&&a>=0&&b>=a;}
    var usd=valid(data.priceMin,data.priceMax);
    if(platform!=='telegram')return usd;
    var ton=valid(data.priceMinTon,data.priceMaxTon);
    return (usd||ton)&&(usd||(data.priceMin===null&&data.priceMax===null))&&(ton||(data.priceMinTon===null&&data.priceMaxTon===null));
  }
  function readCache(username){try{var raw=localStorage.getItem(cacheKey(username));if(!raw)return null;var data=JSON.parse(raw);if(!data||data.engineVersion!==CACHE_VERSION)return null;return data;}catch(e){return null;}}
  function writeCache(username,data){try{if(data&&data.engineVersion===CACHE_VERSION)localStorage.setItem(cacheKey(username),JSON.stringify(data));}catch(e){}}
  function render(data){
    var reasons=Array.isArray(data.factors)?data.factors.slice(0,3):[];
    var sellHref=lang==='en'?'/en/sell':'/sell';
    var catalogHref=lang==='en'?'/en/usernames':'/usernames';
    while(reasons.length<3)reasons.push({title:t('Фактор','Factor'),text:t('Учтён в общей оценке.','Included in the overall estimate.')});
    var meta=[];
    if(data.category)meta.push(escapeHtml(data.category));
    if(typeof data.qualityScore!=='undefined')meta.push(escapeHtml(qualityLabel(data.qualityScore))+' · '+Math.round(Number(data.qualityScore)||0)+'/100');
    if(data.liquidity)meta.push(escapeHtml(liquidityLabel(data)));
    result.innerHTML='<div class="uv-result-top"><div><div class="uv-result-label">'+t('Никнейм','Username')+'</div><div class="uv-result-handle">@'+escapeHtml(data.username)+'</div><div class="uv-confidence">'+meta.join(' · ')+'</div></div><div><div class="uv-result-label">'+t('Ориентировочная стоимость','Estimated value')+'</div><div class="uv-price">'+priceText(data)+'</div>'+tonText(data)+'</div></div><div class="uv-reasons">'+reasons.map(function(r){return reasonCard(r.title,r.text);}).join('')+'</div><p class="uv-result-note">'+escapeHtml(data.disclaimer||t('Оценка является ориентировочной и не гарантирует цену реальной сделки.','This is an indicative estimate and does not guarantee an actual transaction price.'))+'</p><div class="uv-result-actions"><a class="uv-btn uv-btn--accent" href="'+sellHref+'">'+t('Как разместить объявление','How to sell a username')+'</a><a class="uv-btn" href="'+catalogHref+'">'+t('Каталог SovaZone','SovaZone catalog')+'</a></div>';
    if(platform!=='instagram'||(data.specialCase&&data.specialCase!=='none')){var sellButton=result.querySelector('.uv-btn--accent');if(sellButton)sellButton.remove();}
        result.classList.add('is-visible');
  }

  form.addEventListener('submit',async function(e){
    e.preventDefault();if(button.disabled)return;hideError();
    var username=cleanUsername(input.value);
    if(!username){showError(t('Введите никнейм.','Enter a username.'));return;}
    if(username.length>(platform==='telegram'?32:30)){showError(t('Никнейм слишком длинный.','Username is too long.'));return;}
    var valid=platform==='telegram'?/^[a-zA-Z0-9_]+$/.test(username):/^[a-zA-Z0-9._]+$/.test(username);
    if(!valid){showError(platform==='telegram'?t('Для Telegram используйте латинские буквы, цифры или _.','For Telegram use Latin letters, numbers, or _.'):t('Используйте латинские буквы, цифры, точку или _.','Use Latin letters, numbers, a dot, or _.'));return;}
    if(!/[a-zA-Z0-9]/.test(username)){showError(t('Никнейм не может состоять только из точек или подчёркиваний.','A username cannot consist only of dots or underscores.'));return;}
    if(platform==='telegram'&&username.length<4){showError(t('Коллекционный никнейм Telegram должен содержать минимум 4 символа.','A Telegram collectible username must contain at least 4 characters.'));return;}
    if(platform==='telegram'&&(username.charAt(0)==='_'||username.charAt(username.length-1)==='_')){showError(t('Никнейм Telegram не может начинаться или заканчиваться символом _.','A Telegram username cannot start or end with _.'));return;}
    var cached=readCache(username);if(completeEstimate(cached,username)){render(cached);reportMetrics(null,true,true);return;}
    var now=Date.now();if(now-lastRun<1800){showError(t('Подождите пару секунд перед новой оценкой.','Wait a couple of seconds before another estimate.'));return;}
    lastRun=now;setLoading(true);result.classList.remove('is-visible');
    var controller=typeof AbortController==='function'?new AbortController():null;
    var timeout=controller?setTimeout(function(){controller.abort();},50000):null;
    try{
      var res=await fetch(API_ENDPOINT,{signal:controller?controller.signal:undefined,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:username,platform:platform,lang:lang,website:''})});
      var data=await res.json().catch(function(){return {};});
      if(!res.ok){reportMetrics(res,false,false);throw new Error(data.error||t('Не удалось выполнить оценку.','Could not complete the estimate.'));}
      if(!completeEstimate(data,username))throw new Error(t('Не удалось выполнить оценку.','Could not complete the estimate.'));
      writeCache(username,data);render(data);if(data&&data.username&&data.specialCase!=='invalid_username'&&('priceMin' in data||'priceMinTon' in data))reportMetrics(res,true,false);
    }catch(err){showError(controller&&controller.signal.aborted?t('Не удалось выполнить оценку.','Could not complete the estimate.'):err&&err.message?err.message:t('Ошибка. Попробуйте ещё раз.','Error. Please try again.'));}
    finally{clearTimeout(timeout);setLoading(false);}
  });
})();
