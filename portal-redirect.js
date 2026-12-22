(() => {
  const path=document.body.dataset.portalPath;
  const message=document.getElementById("portal-message");
  try{
    if(!window.LARA_PORTAL_URL)throw Error();
    const u=new URL(window.LARA_PORTAL_URL);
    if(u.protocol!=="https:"||!["admin","galeria"].includes(path))throw Error();
    u.pathname="/"+path+"/";u.search="";u.hash=path==="galeria"?location.hash:"";
    location.replace(u.href);
  }catch{message.textContent="Esta área ainda não está disponível.";}
})();
