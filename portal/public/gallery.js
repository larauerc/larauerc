import {$,el,api} from "./common.js";
import {makeZip} from "./zip.js";
const token=location.hash.slice(1),headers={"X-Gallery-Key":token};
let gallery,selected=new Set(),previewURLs=new Map(),index=0,busy=false;
const status=(msg,err=false)=>{$("#status").textContent=msg;$("#status").classList.toggle("error",err);};
function photoRequest(p,preview){return api("/api/gallery/photo/"+p.id+(preview?"?preview=1":""),undefined,headers);}
async function getPreview(p){if(!previewURLs.has(p.id)){const promise=photoRequest(p,true).then(r=>r.blob()).then(b=>URL.createObjectURL(b)).catch(e=>{previewURLs.delete(p.id);throw e;});previewURLs.set(p.id,promise);}return previewURLs.get(p.id);}
function updateSelection(){const count=selected.size;$("#download-selected").disabled=busy||!count;$("#download-selected").textContent=count?"Descarregar seleção ("+count+")":"Descarregar seleção";$("#select-all").textContent=count===gallery.photos.length?"Limpar seleção":"Selecionar todas";}
function choose(p,checked){if(checked)selected.add(p.id);else selected.delete(p.id);updateSelection();}
function save(blob,name){const url=URL.createObjectURL(blob),a=el("a",{href:url,download:name});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
async function download(photos){if(busy||!photos.length)return;busy=true;$("#download-all").disabled=true;updateSelection();try{const files=[];for(let i=0;i<photos.length;i++){status("A descarregar "+(i+1)+" de "+photos.length+"…");const p=photos[i],r=await photoRequest(p,false);files.push({name:p.name,blob:await r.blob()});}if(files.length===1)save(files[0].blob,files[0].name);else{status("A preparar o ZIP…");save(await makeZip(files),"Lara-Fotografia.zip");}status("Download preparado.");}catch(e){status(e.message,true);}finally{busy=false;$("#download-all").disabled=false;updateSelection();}}
async function show(i){index=(i+gallery.photos.length)%gallery.photos.length;const p=gallery.photos[index];$("#caption").textContent=p.name+" · "+(index+1)+"/"+gallery.photos.length;$("#large").removeAttribute("src");$("#large").alt=p.name;if(!$("#lightbox").open)$("#lightbox").showModal();try{const u=await getPreview(p);if(gallery.photos[index]===p)$("#large").src=u;}catch(e){status(e.message,true);}}
$("#close").onclick=()=>$("#lightbox").close();$("#next").onclick=()=>show(index+1);$("#previous").onclick=()=>show(index-1);
document.addEventListener("keydown",e=>{if($("#lightbox").open&&e.key==="ArrowLeft")show(index-1);if($("#lightbox").open&&e.key==="ArrowRight")show(index+1);});
$("#select-all").onclick=()=>{const all=selected.size!==gallery.photos.length;selected=new Set(all?gallery.photos.map(x=>x.id):[]);document.querySelectorAll(".selector").forEach(c=>c.checked=all);updateSelection();};
$("#download-selected").onclick=()=>download(gallery.photos.filter(p=>selected.has(p.id)));$("#download-all").onclick=()=>download(gallery.photos);
async function init(){if(!/^[a-f0-9]{64}$/.test(token))throw Error("Este link de galeria é inválido.");gallery=await (await api("/api/gallery",undefined,headers)).json();$("#title").textContent=gallery.title;$("#description").textContent=gallery.photos.length+" fotografias · Descarrega os originais ou escolhe as tuas favoritas.";$("#controls").hidden=false;
  const queue=[];let active=0;
  function pump(){while(active<3&&queue.length){const [img,p]=queue.shift();active++;getPreview(p).then(u=>{img.src=u;}).catch(()=>{img.alt="Pré-visualização indisponível";}).finally(()=>{active--;pump();});}}
  const io=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting){io.unobserve(entry.target);queue.push([entry.target,gallery.photos[Number(entry.target.dataset.index)]]);}}pump();},{rootMargin:"400px"});
  for(const [i,p] of gallery.photos.entries()){
    const img=el("img",{alt:p.name,"data-index":String(i),tabindex:"0",role:"button",onclick:()=>show(i),onkeydown:e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();show(i);}}});
    const check=el("input",{type:"checkbox",class:"selector",onchange:e=>choose(p,e.target.checked)});
    const card=el("article",{class:"photo"},[img,el("span",{class:"filename",text:p.name}),el("label",{class:"select-label"},[check,document.createTextNode("Selecionar")]),el("div",{class:"actions"},[el("button",{text:"Descarregar",onclick:()=>download([p])})])]);
    $("#photos").append(card);io.observe(img);
  }
  updateSelection();
}
init().catch(e=>{$("#description").textContent="Galeria indisponível.";status(e.message,true);});
