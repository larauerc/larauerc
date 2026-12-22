export const $=s=>document.querySelector(s);
export function el(tag,props={},children=[]){const e=document.createElement(tag);for(const [k,v] of Object.entries(props)){if(k==="text")e.textContent=v;else if(k==="class")e.className=v;else if(k.startsWith("on"))e.addEventListener(k.slice(2),v);else e.setAttribute(k,v);}e.append(...children);return e;}
export async function api(path,body,headers={}){
  const r=await fetch(path,{method:body===undefined?"GET":"POST",headers:{...headers,...(body===undefined?{}:{"Content-Type":"application/json"})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  if(!r.ok){const err=await r.json().catch(()=>({}));throw Object.assign(new Error(err.error||"Não foi possível concluir o pedido."),{status:r.status});}
  return r;
}
export async function compressed(file,maxSide,maxBytes){
  const img=await createImageBitmap(file,{imageOrientation:"from-image"});const scale=Math.min(1,maxSide/Math.max(img.width,img.height));const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);img.close();
  for(let quality=.85;quality>=.25;quality-=.1){const blob=await new Promise(r=>canvas.toBlob(r,"image/jpeg",quality));if(blob&&blob.size<=maxBytes)return blob;}throw Error("Não foi possível comprimir a fotografia. Reduz a dimensão e tenta novamente.");
}
export function base64(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(",")[1]);reader.onerror=()=>reject(Error("Erro ao ler fotografia."));reader.readAsDataURL(blob);});}
export const randomId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join("");
