import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.mjs";
const origin="https://portal.example.test";
const env={PUBLIC_REPO:"larauerc/larauerc",PRIVATE_REPO:"larauerc/private",PUBLIC_TOKEN:"mock-public",PRIVATE_TOKEN:"mock-private",SESSION_SECRET:"0123456789abcdef0123456789abcdef",ADMIN_GITHUB_ID:"42",OAUTH_CLIENT_ID:"mock",OAUTH_CLIENT_SECRET:"mock"};
const req=(path,init={})=>worker.fetch(new Request(origin+path,init),env);
const key="a".repeat(64),id="b".repeat(32);
const gallery={title:"Teste",published:true,expires:null,photos:[{id,name:"foto.jpg",size:3}]};
const j=data=>new Response(JSON.stringify(data),{headers:{"Content-Type":"application/json"}});
test("admin nega pedidos sem sessão, mesmo com URL conhecida",async()=>{const r=await req("/api/admin/portfolio");assert.equal(r.status,401);assert.equal(r.headers.get("Cache-Control"),"no-store");});
test("mutação de origem diferente é negada",async()=>{const r=await req("/api/logout",{method:"POST",headers:{Origin:"https://estranho.test"}});assert.equal(r.status,403);});
test("galeria exige chave e não expõe listagem pública",async()=>{assert.equal((await req("/api/gallery")).status,404);assert.equal((await req("/api/admin/galleries")).status,401);});
test("galeria ativa e originais apenas com chave e id correto",async()=>{
  const save=globalThis.fetch;globalThis.fetch=async (url,opts)=>{
    assert.match(opts.headers.Authorization,/mock-private/);
    if(url.endsWith("/repos/larauerc/private"))return j({private:true,visibility:"private",size:1});
    if(url.includes("/manifest.json"))return j(gallery);
    if(url.includes(id+".jpg"))return new Response(new Uint8Array([255,216,255]));
    throw Error("pedido inesperado "+url);
  };try{
    let r=await req("/api/gallery",{headers:{"X-Gallery-Key":key}});assert.equal(r.status,200);assert.equal((await r.json()).photos.length,1);
    r=await req("/api/gallery/photo/"+id,{headers:{"X-Gallery-Key":key}});assert.equal(r.status,200);assert.equal(r.headers.get("Content-Type"),"image/jpeg");
    r=await req("/api/gallery/photo/"+"c".repeat(32),{headers:{"X-Gallery-Key":key}});assert.equal(r.status,404);
  }finally{globalThis.fetch=save;}
});
test("revogação, expiração e repositório público são bloqueados",async()=>{
  const save=globalThis.fetch;let current={...gallery,published:false};let visibility="private";
  globalThis.fetch=async url=>url.endsWith("/repos/larauerc/private")?j({private:visibility==="private",visibility}):j(current);
  try{
    const options={headers:{"X-Gallery-Key":key}};
    assert.equal((await req("/api/gallery",options)).status,404);
    current={...gallery,expires:"2020-01-01T00:00:00Z"};
    assert.equal((await req("/api/gallery",options)).status,404);
    current=gallery;visibility="public";
    assert.equal((await req("/api/gallery",options)).status,503);
  }finally{globalThis.fetch=save;}
});
test("OAuth usa PKCE, estado e cookie seguro; callback inválido falha",async()=>{
  let r=await req("/auth/login");assert.equal(r.status,303);let u=new URL(r.headers.get("Location"));assert.equal(u.origin,"https://github.com");assert.equal(u.searchParams.get("code_challenge_method"),"S256");assert.equal(u.searchParams.get("state").length,64);assert.match(r.headers.get("Set-Cookie"),/HttpOnly; Secure; SameSite=Lax/);
  r=await req("/auth/callback?code=x&state=y");assert.equal(r.status,403);
});
test("OAuth rejeita conta não autorizada e permite exclusivamente ID configurado",async()=>{
  const save=globalThis.fetch;let loggedId=43;
  globalThis.fetch=async url=>url.includes("access_token")?j({access_token:"mock"}):j({id:loggedId});
  try {const login=await req("/auth/login"),state=new URL(login.headers.get("Location")).searchParams.get("state"),cookie=login.headers.get("Set-Cookie").split(";")[0];
    const callback="/auth/callback?code=ok&state="+state;
    assert.equal((await req(callback,{headers:{Cookie:cookie}})).status,403);
    loggedId=42;
    const r=await req(callback,{headers:{Cookie:cookie}});assert.equal(r.status,303);
    const cookies=r.headers.getSetCookie();const session=cookies.find(x=>x.startsWith("__Host-session")).split(";")[0];
    assert.equal((await req("/api/admin/me",{headers:{Cookie:session}})).status,200);
    assert.equal((await req("/api/admin/me",{headers:{Cookie:session+"a"}})).status,401);
  } finally {globalThis.fetch=save;}
});

test("publicação do portfólio: só sessão autorizada, alterações atómicas e caminhos permitidos",async()=>{
  const save=globalThis.fetch;const old={cats:[{id:"musica",title:"Música",desc:"",cover:"Music/Music_01.jpg",files:["Music/Music_01.jpg"]}]};let calls=[];
  globalThis.fetch=async (url,opts)=>{
    calls.push([url,opts?.method||"GET"]);
    if(url.includes("access_token"))return j({access_token:"mock"});
    if(url.endsWith("/user"))return j({id:42});
    if(url.includes("/git/ref/heads/"))return j({object:{sha:"base"}});
    if(url.includes("/git/commits/base"))return j({tree:{sha:"tree"}});
    if(url.includes("/contents/portfolio.json"))return j(old);
    if(url.endsWith("/git/blobs"))return j({sha:"photo"});
    if(url.endsWith("/git/trees")){const d=JSON.parse(opts.body);assert.ok(d.tree.some(x=>x.path==="portfolio.json"));return j({sha:"newtree"});}
    if(url.endsWith("/git/commits"))return j({sha:"newcommit"});
    if(url.includes("/git/refs/heads/")){assert.equal(JSON.parse(opts.body).force,false);return j({});}
    throw Error("pedido inesperado "+url);
  };try{
    const login=await req("/auth/login"),state=new URL(login.headers.get("Location")).searchParams.get("state"),cookie=login.headers.get("Set-Cookie").split(";")[0];
    const callback=await req("/auth/callback?code=ok&state="+state,{headers:{Cookie:cookie}});
    const session=callback.headers.getSetCookie().find(x=>x.startsWith("__Host-session")).split(";")[0];
    const opts=data=>({method:"POST",headers:{Cookie:session,Origin:origin,"Content-Type":"application/json"},body:JSON.stringify(data)});
    const input={revision:"base",cats:[{...old.cats[0],files:["Music/Music_01.jpg","Music/cms-"+id+".jpg"]}],uploads:[{cat:"musica",path:"Music/cms-"+id+".jpg",base64:"/9j/"}]};
    assert.equal((await req("/api/admin/portfolio",opts({...input,revision:"stale"}))).status,409);
    assert.equal((await req("/api/admin/portfolio",opts({...input,uploads:[{...input.uploads[0],path:"../index.html"}]}))).status,400);
    const r=await req("/api/admin/portfolio",opts(input));assert.equal(r.status,200);assert.equal((await r.json()).revision,"newcommit");
    assert.equal(calls.filter(([url])=>url.endsWith("/git/trees")).length,1);
  }finally{globalThis.fetch=save;}
});
