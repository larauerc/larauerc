// Os segredos são configurados no Worker, nunca no GitHub.
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const MAX_GALLERY = 150 * 1024 * 1024;
const MAX_PRIVATE = 500 * 1024; // KiB, incluindo histórico, estimativa GitHub.
const MAX_PHOTO = 8 * 1024 * 1024;
const MAX_PREVIEW = 300 * 1024;
const MAX_PORTFOLIO = 750 * 1024;
const CATS = {musica:"Music", eventos:"Eventos", retratos:"Retratos", casamentos:"Casamentos"};
const tokenPattern = /^[a-f0-9]{64}$/;
const idPattern = /^[a-f0-9]{32}$/;
const bytesToHex = bytes => Array.from(bytes, b=>b.toString(16).padStart(2,"0")).join("");
const random = n => bytesToHex(crypto.getRandomValues(new Uint8Array(n)));
const b64url = s => btoa(s).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
const from64url = s => atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"="));
const cookie = (req,name) => (req.headers.get("Cookie")||"").split(";").map(s=>s.trim()).find(s=>s.startsWith(name+"="))?.slice(name.length+1);
const same = (a,b) => typeof a==="string" && typeof b==="string" && a.length===b.length && [...a].reduce((n,c,i)=>n|(c.charCodeAt(0)^b.charCodeAt(i)),0)===0;
const json = (body,status=200,headers={}) => new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json; charset=utf-8",...headers}});
const fail = (status,message) => { throw Object.assign(new Error(message),{status}); };
const redirect = (url, cookies=[]) => {const h=new Headers({Location:url});cookies.forEach(c=>h.append("Set-Cookie",c));return new Response(null,{status:303,headers:h});};
const setCookie = (name,val,age,lax=false) => `__Host-${name}=${val}; Path=/; HttpOnly; Secure; SameSite=${lax?"Lax":"Strict"}; Max-Age=${age}`;
async function mac(env, msg) {
  if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32) fail(503,"Administração ainda não configurada.");
  const key=await crypto.subtle.importKey("raw",encoder.encode(env.SESSION_SECRET),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  return bytesToHex(new Uint8Array(await crypto.subtle.sign("HMAC",key,encoder.encode(msg))));
}
async function seal(env,data) {
  const packed=b64url(String.fromCharCode(...encoder.encode(JSON.stringify(data))));
  return packed+"."+await mac(env,packed);
}
async function unseal(env,value) {
  if (!value||value.length>2048) return null;
  const [packed,sig,...more]=value.split(".");
  if(more.length||!sig||!same(sig,await mac(env,packed)))return null;
  try {const d=JSON.parse(decoder.decode(Uint8Array.from(from64url(packed),c=>c.charCodeAt(0))));return d.exp>Date.now()?d:null;}catch{return null;}
}
async function admin(req,env) {
  const d=await unseal(env,cookie(req,"__Host-session"));
  if(!d||d.kind!=="session"||String(d.id)!==String(env.ADMIN_GITHUB_ID))fail(401,"Inicia sessão para continuar.");
}
function originCheck(req,url) {
  if(!["GET","HEAD"].includes(req.method) && req.headers.get("Origin")!==url.origin) fail(403,"Pedido de origem não autorizado.");
}
function requireConfig(env,privateRepo=false) {
  if(!env.PUBLIC_REPO || !env.PUBLIC_TOKEN || (privateRepo && (!env.PRIVATE_REPO||!env.PRIVATE_TOKEN)))fail(503,"Armazenamento ainda não configurado.");
  if(privateRepo && env.PRIVATE_REPO.toLowerCase()===env.PUBLIC_REPO.toLowerCase())fail(503,"As galerias exigem um repositório privado separado.");
}
async function gh(env,priv,path,options={}) {
  requireConfig(env,priv);
  const repo=priv?env.PRIVATE_REPO:env.PUBLIC_REPO;
  const res=await fetch("https://api.github.com/repos/"+repo+path,{
    method:options.method||"GET",
    headers:{Accept:options.raw?"application/vnd.github.raw+json":"application/vnd.github+json",Authorization:"Bearer "+(priv?env.PRIVATE_TOKEN:env.PUBLIC_TOKEN),"User-Agent":"Lara-Portal","X-GitHub-Api-Version":"2022-11-28",...(options.body?{"Content-Type":"application/json"}:{})},
    ...(options.body?{body:JSON.stringify(options.body)}:{})
  });
  if(options.allow404&&res.status===404)return null;
  if(!res.ok) {
    if([409,422].includes(res.status))fail(409,"O conteúdo mudou entretanto ou o GitHub recusou a gravação. Atualiza antes de repetir.");
    fail(res.status===404?404:502,res.status===404?"Conteúdo não encontrado.":"O GitHub não conseguiu completar o pedido.");
  }
  return options.raw?res:res.json();
}
const branch=(env,priv)=>priv?(env.PRIVATE_BRANCH||"main"):(env.PUBLIC_BRANCH||"main");
async function fileJSON(env,priv,path,ref,optional=false) {
  const res=await gh(env,priv,"/contents/"+path+"?ref="+encodeURIComponent(ref||branch(env,priv)),{raw:true,allow404:optional});
  if(!res)return null;
  return res.json();
}
async function privateCheck(env,writes=false) {
  const r=await gh(env,true,"");
  if(r.private!==true||r.visibility!=="private")fail(503,"Por segurança, o repositório das galerias tem de estar privado.");
  if(writes&&r.size>MAX_PRIVATE)fail(413,"Armazenamento de galerias perto do limite; não é possível acrescentar mais ficheiros.");
}
async function head(env,priv) {
  const b=branch(env,priv);
  const ref=await gh(env,priv,"/git/ref/heads/"+encodeURIComponent(b));
  const sha=ref.object.sha;
  const commit=await gh(env,priv,"/git/commits/"+sha);
  return {sha,tree:commit.tree.sha,branch:b};
}
async function commitFiles(env,priv,h,files,message) {
  const tree=[];
  for(const f of files) {
    if(f.base64) {
      const b=await gh(env,priv,"/git/blobs",{method:"POST",body:{content:f.base64,encoding:"base64"}});
      tree.push({path:f.path,mode:"100644",type:"blob",sha:b.sha});
    } else tree.push({path:f.path,mode:"100644",type:"blob",content:JSON.stringify(f.data,null,2)+"\n"});
  }
  const t=await gh(env,priv,"/git/trees",{method:"POST",body:{base_tree:h.tree,tree}});
  const c=await gh(env,priv,"/git/commits",{method:"POST",body:{message,tree:t.sha,parents:[h.sha]}});
  await gh(env,priv,"/git/refs/heads/"+encodeURIComponent(h.branch),{method:"PATCH",body:{sha:c.sha,force:false}});
  return c.sha;
}
async function body(req,limit) {
  const len=Number(req.headers.get("Content-Length"));
  if(Number.isFinite(len)&&len>limit)fail(413,"Ficheiros demasiado grandes.");
  // Limite efetivo mesmo sem Content-Length; não ler pedidos arbitrariamente grandes.
  const reader=req.body?.getReader();
  if(!reader)fail(400,"Pedido vazio.");
  let parts=[],total=0;
  while(true){const {value,done}=await reader.read();if(done)break;total+=value.byteLength;if(total>limit){await reader.cancel();fail(413,"Ficheiros demasiado grandes.");}parts.push(value);}
  const bytes=new Uint8Array(total);let offset=0;for(const p of parts){bytes.set(p,offset);offset+=p.length;}
  try{return JSON.parse(decoder.decode(bytes));}catch{fail(400,"Pedido inválido.");}
}
function jpeg(s,max) {
  if(typeof s!=="string"||s.length%4!==0||s.length>Math.ceil(max/3)*4+4||!s.startsWith("/9j/")||!/^[A-Za-z0-9+/]+={0,2}$/.test(s))fail(400,"Seleciona um JPEG válido dentro do limite indicado.");
  const n=s.length/4*3-(s.endsWith("==")?2:s.endsWith("=")?1:0);
  if(n>max)fail(413,"Fotografia demasiado grande.");
  return n;
}
function cleanName(s) {return typeof s==="string"?s.replace(/[^\p{L}\p{N}_. -]/gu,"_").slice(0,100):"foto.jpg";}
function title(s) {if(typeof s!=="string"||!s.trim()||s.length>100)fail(400,"Indica um nome de galeria até 100 caracteres.");return s.trim();}
function expire(s) {if(!s)return null;const t=Date.parse(s);if(!Number.isFinite(t)||t<=Date.now())fail(400,"Escolhe uma data de validade futura.");return new Date(t).toISOString();}
async function getGallery(env,token,ref) {
  if(!tokenPattern.test(token||""))fail(404,"Galeria não encontrada.");
  const g=await fileJSON(env,true,"galleries/"+token+"/manifest.json",ref,true);
  if(!g||!Array.isArray(g.photos))fail(404,"Galeria não encontrada.");
  return g;
}
function isPublic(g){return g.published===true&&(!g.expires||Date.parse(g.expires)>Date.now());}
async function galleryIndex(env,ref) {return (await fileJSON(env,true,"galleries/index.json",ref,true))||{items:[]};}
async function handle(req,env) {
  const url=new URL(req.url),p=url.pathname,m=req.method;
  if(p==="/auth/login"&&m==="GET"){
    if(!env.OAUTH_CLIENT_ID||!env.OAUTH_CLIENT_SECRET)fail(503,"Login ainda não configurado.");
    const state=random(32),v=random(32);
    const challenge=b64url(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256",encoder.encode(v)))));
    const secured=await seal(env,{kind:"oauth",state,v,exp:Date.now()+600000});
    const q=new URLSearchParams({client_id:env.OAUTH_CLIENT_ID,redirect_uri:url.origin+"/auth/callback",state,code_challenge:challenge,code_challenge_method:"S256"});
    return redirect("https://github.com/login/oauth/authorize?"+q,[setCookie("oauth",secured,600,true)]);
  }
  if(p==="/auth/callback"&&m==="GET"){
    const d=await unseal(env,cookie(req,"__Host-oauth"));
    if(!d||d.kind!=="oauth"||!same(d.state,url.searchParams.get("state"))||!url.searchParams.get("code"))fail(403,"Login não autorizado. Volta a iniciar sessão.");
    const r=await fetch("https://github.com/login/oauth/access_token",{method:"POST",headers:{Accept:"application/json","Content-Type":"application/json"},body:JSON.stringify({client_id:env.OAUTH_CLIENT_ID,client_secret:env.OAUTH_CLIENT_SECRET,code:url.searchParams.get("code"),redirect_uri:url.origin+"/auth/callback",code_verifier:d.v})});
    const t=await r.json();if(!r.ok||!t.access_token)fail(403,"Não foi possível iniciar sessão.");
    const user=await fetch("https://api.github.com/user",{headers:{Authorization:"Bearer "+t.access_token,"User-Agent":"Lara-Portal",Accept:"application/vnd.github+json"}});
    if(!user.ok||String((await user.json()).id)!==String(env.ADMIN_GITHUB_ID))fail(403,"Esta conta não está autorizada.");
    const session=await seal(env,{kind:"session",id:env.ADMIN_GITHUB_ID,exp:Date.now()+8*3600000});
    return redirect("/admin/",[setCookie("oauth","",0,true),setCookie("session",session,8*3600)]);
  }
  if(p==="/api/logout"&&m==="POST"){originCheck(req,url);return json({ok:true},200,{"Set-Cookie":setCookie("session","",0)});}
  if(p.startsWith("/api/admin/")){
    await admin(req,env);originCheck(req,url);
    if(p==="/api/admin/me"&&m==="GET")return json({ok:true,site:env.SITE_URL});
    if(p==="/api/admin/portfolio"&&m==="GET"){
      const h=await head(env,false);return json({revision:h.sha,portfolio:await fileJSON(env,false,"portfolio.json",h.sha)});
    }
    if(p==="/api/admin/portfolio"&&m==="POST"){
      const d=await body(req,8*1024*1024);
      const h=await head(env,false);if(d.revision!==h.sha)fail(409,"O portfólio mudou. Atualiza a página.");
      const old=await fileJSON(env,false,"portfolio.json",h.sha);
      if(!Array.isArray(d.cats)||d.cats.length!==old.cats.length||!Array.isArray(d.uploads)||d.uploads.length>8)fail(400,"Alterações inválidas (máximo de 8 fotos por publicação).");
      const uploads=new Map(),files=[];
      for(const u of d.uploads){
        if(!u||!Object.hasOwn(CATS,u.cat)||typeof u.path!=="string"||!new RegExp("^"+CATS[u.cat]+"/cms-[a-f0-9]{32}\\.jpg$").test(u.path)||uploads.has(u.path))fail(400,"Ficheiro inválido.");
        jpeg(u.base64,MAX_PORTFOLIO);uploads.set(u.path,u.cat);files.push({path:"Assets/"+u.path,base64:u.base64});
      }
      const cats=old.cats.map(c=>{
        const next=d.cats.find(n=>n.id===c.id);
        if(!next||!Array.isArray(next.files)||next.files.length>250||new Set(next.files).size!==next.files.length||!next.files.every(f=>c.files.includes(f)||uploads.get(f)===c.id)|| (next.files.length? !next.files.includes(next.cover):next.cover!==""))fail(400,"Lista ou capa inválida.");
        return {...c,files:next.files,cover:next.cover};
      });
      if([...uploads.keys()].some(path=>!cats.some(c=>c.files.includes(path))))fail(400,"Upload não incluído na lista.");
      files.push({path:"portfolio.json",data:{cats}});
      const revision=await commitFiles(env,false,h,files,"Atualizar portfólio no painel");
      return json({revision,portfolio:{cats}});
    }
    if(p==="/api/admin/galleries"&&m==="GET"){
      await privateCheck(env);return json(await galleryIndex(env));
    }
    if(p==="/api/admin/galleries"&&m==="POST"){
      await privateCheck(env,true);const d=await body(req,8192),h=await head(env,true),index=await galleryIndex(env,h.sha);
      if(index.items.length>=30)fail(413,"Limite de 30 galerias nesta versão.");
      const token=random(32),g={title:title(d.title),expires:expire(d.expires),published:false,photos:[],created:new Date().toISOString()};
      index.items.push({token,title:g.title,created:g.created});
      await commitFiles(env,true,h,[{path:"galleries/index.json",data:index},{path:"galleries/"+token+"/manifest.json",data:g}],"Criar galeria");
      return json({token,...g},201);
    }
    const match=p.match(/^\/api\/admin\/galleries\/([a-f0-9]{64})(\/upload)?$/);
    if(match){
      const token=match[1],path="galleries/"+token+"/",upload=Boolean(match[2]);
      await privateCheck(env,upload);
      if(!upload&&m==="GET")return json({token,...await getGallery(env,token)});
      if(m==="POST"){
        const d=await body(req,upload?12*1024*1024:8192),h=await head(env,true),g=await getGallery(env,token,h.sha);
        const files=[];
        if(upload) {
          if(g.published)fail(409,"Retira a galeria de publicação antes de enviar fotografias.");
          const size=jpeg(d.original,MAX_PHOTO);jpeg(d.preview,MAX_PREVIEW);
          if(g.photos.length>=300||g.photos.reduce((n,x)=>n+x.size,0)+size>MAX_GALLERY)fail(413,"Galeria atingiu o limite de 150 MB ou 300 fotos.");
          const id=random(16),name=cleanName(d.name).replace(/\.(jpeg|jpg)$/i,"")+".jpg";
          g.photos.push({id,name,size});
          files.push({path:path+id+".jpg",base64:d.original},{path:path+id+"-preview.jpg",base64:d.preview});
        } else {
          if(typeof d.published!=="boolean")fail(400,"Estado inválido.");
          if(d.published&&!g.photos.length)fail(400,"Carrega pelo menos uma fotografia.");
          if(d.expires!==undefined)g.expires=expire(d.expires);
          g.published=d.published;
        }
        files.push({path:path+"manifest.json",data:g});await commitFiles(env,true,h,files,upload?"Adicionar fotografia":"Atualizar acesso à galeria");
        return json({token,...g});
      }
    }
    fail(404,"Pedido não encontrado.");
  }
  if(p==="/api/gallery"||p.startsWith("/api/gallery/photo/")){
    if(m!=="GET")fail(405,"Método não permitido.");
    const token=req.headers.get("X-Gallery-Key");
    if(!tokenPattern.test(token||""))fail(404,"Galeria não encontrada.");
    await privateCheck(env);const g=await getGallery(env,token);
    if(!isPublic(g))fail(404,"Galeria indisponível ou expirada.");
    if(p==="/api/gallery")return json({title:g.title,photos:g.photos,expires:g.expires});
    const id=p.split("/").pop(),photo=g.photos.find(f=>f.id===id);
    if(!idPattern.test(id)||!photo)fail(404,"Fotografia não encontrada.");
    const preview=url.searchParams.get("preview")==="1";
    const source=await gh(env,true,"/contents/galleries/"+token+"/"+id+(preview?"-preview":"")+".jpg?ref="+encodeURIComponent(branch(env,true)),{raw:true});
    return new Response(source.body,{headers:{"Content-Type":"image/jpeg","Content-Disposition":preview?"inline":'attachment; filename="foto.jpg"'}});
  }
  if(p.startsWith("/api/")||p.startsWith("/auth/"))fail(404,"Pedido não encontrado.");
  return env.ASSETS.fetch(req);
}
export default {async fetch(req,env){
  let r;
  try{r=await handle(req,env);}catch(e){r=json({error:e.status?e.message:"Erro inesperado. Tenta novamente."},e.status||500);}
  const h=new Headers(r.headers);
  h.set("Cache-Control","no-store");h.set("X-Robots-Tag","noindex, nofollow");h.set("Referrer-Policy","no-referrer");
  h.set("X-Content-Type-Options","nosniff");h.set("X-Frame-Options","DENY");
  h.set("Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' blob: data: https://larauerc.com; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  return new Response(r.body,{status:r.status,statusText:r.statusText,headers:h});
}};
