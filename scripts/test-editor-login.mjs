// Exercise the editor handshake with isolated credentials and no outbound traffic.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import startLogin from '../api/auth.js';
import finishLogin from '../api/callback.js';
process.env.GITHUB_CLIENT_ID = 'test-id';
process.env.GITHUB_CLIENT_SECRET = 'test-secret';
const origin='https://sovazone.com';
const callback='https://sovazone.vercel.app/api/callback';
function reply(){
  return {headers:{}, setHeader(k,v){this.headers[k]=v}, status(code){this.code=code;return this},
    redirect(code,url){this.code=code;this.url=url}, send(data){this.body=data},end(){}};
}
function begin(){
  const r=reply();
  startLogin({method:'GET'},r);
  const url=new URL(r.url);
  assert.equal(r.code,302);
  assert.equal(url.origin+url.pathname,'https://github.com/login/oauth/authorize');
  const cookie=r.headers['Set-Cookie'];
  assert.match(cookie,/^__Host-sz-login=[a-zA-Z0-9_-]{43}\.[a-zA-Z0-9_-]{64}; Path=\/; Max-Age=600; HttpOnly; Secure; SameSite=Lax$/);
  const [state, verifier]=cookie.split(';')[0].split('=')[1].split('.');
  assert.equal(url.searchParams.get('scope'),'public_repo');
  assert.equal(url.searchParams.get('redirect_uri'),callback);
  assert.equal(url.searchParams.get('state'),state);
  assert.equal(url.searchParams.get('code_challenge_method'),'S256');
  assert.equal(url.searchParams.get('code_challenge'),createHash('sha256').update(verifier).digest('base64url'));
  assert.ok(!r.url.includes(verifier) && !r.url.includes(process.env.GITHUB_CLIENT_SECRET));
  return {state,verifier,cookie:cookie.split(';')[0]};
}
const a=begin(), b=begin();
assert.notEqual(a.state,b.state);
assert.notEqual(a.verifier,b.verifier);
let exchanges=0;
const token='test-only-</script>';
globalThis.fetch=async (url,opts)=>{
  exchanges++;
  assert.equal(url,'https://github.com/login/oauth/access_token');
  assert.equal(opts.method,'POST');
  const body=JSON.parse(opts.body);
  assert.equal(body.code_verifier,a.verifier);
  assert.equal(body.redirect_uri,callback);
  assert.equal(body.code,'test-code');
  return {ok:true,json:async()=>({access_token:token})};
};
async function finish(cookie,state,code='test-code'){
  const r=reply();
  await finishLogin({method:'GET',headers:{cookie},query:{code,state}},r);
  assert.equal(r.headers['Cache-Control'],'no-store');
  return r;
}
for(const [cookie,state,code] of [['',a.state],[b.cookie,a.state],[a.cookie,''],[a.cookie,[a.state]],[a.cookie,a.state,'']]){
  assert.equal((await finish(cookie,state,code)).code,400);
}
assert.equal(exchanges,0);
const r=await finish('other=1; '+a.cookie,a.state);
assert.equal(r.code,200);
assert.equal(exchanges,1);
assert.match(r.headers['Set-Cookie'],/Max-Age=0/);
assert.ok(!r.body.includes(token));
const [,nonce,code]=r.body.match(/<script nonce="([^"]+)">([\s\S]*?)<\/script>/);
assert.ok(r.headers['Content-Security-Policy'].includes("'nonce-"+nonce+"'"));
let listener;
const sent=[];
const editor={postMessage:(data,target)=>sent.push([data,target])};
const win={opener:editor,addEventListener:(type,fn)=>{listener=fn},removeEventListener:()=>{listener=null},setTimeout(){}};
vm.runInNewContext(code,{window:win});
assert.deepEqual(sent,[['authorizing:github',origin]]);
const event={source:editor,origin,data:'authorizing:github'};
listener({...event,source:{}});
listener({...event,origin:'https://unrelated.invalid'});
listener({...event,data:'unrelated'});
assert.equal(sent.length,1);
listener(event);
assert.equal(listener,null);
assert.deepEqual(sent[1],['authorization:github:success:'+JSON.stringify({token,provider:'github'}),origin]);
globalThis.fetch=async()=>({ok:true,json:async()=>({error:'service detail'})});
const denied=await finish(a.cookie,a.state);
assert.equal(denied.code,400);assert.ok(!denied.body.includes('service detail'));
console.log('PASS editor state, PKCE, scope, cookie, token exchange, origin and window binding');
