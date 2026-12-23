(()=>{
  if(location.origin!=="https://skysbridge.org" || window!==top || window.Capacitor?.isNativePlatform?.()) return;
  const box=document.getElementById("sb-stats");
  if(!box)return;
  const [allow,deny,revoke,edit]=box.querySelectorAll("button");
  const key="sb-stats-v1";
  let frame, counted=false;
  function set(choice){
    box.hidden=false;
    allow.hidden=deny.hidden=!!choice;
    revoke.hidden=choice!=="yes";
    edit.hidden=choice!=="no";
    box.querySelector("p").hidden=choice==="no";
    if(choice!=="yes"){
      frame?.remove();
      if(choice==="no"){
        for(const pair of document.cookie.split(";")){
          const name=pair.split("=")[0].trim();
          if(/^_ga(?:_RLPB6BM867)?$/.test(name)) document.cookie=name+"=; Max-Age=0; Path=/; Secure";
        }
      }
      return;
    }
    if(counted || location.search || location.hash || !/^\/(?:index(?:-(?:de|fr|es|pt))?(?:\.html)?)?$/.test(location.pathname))return;
    counted=true;
    frame=document.createElement("iframe");
    frame.hidden=true;
    frame.referrerPolicy="no-referrer";
    frame.src="/sb-public-view.html";
    document.body.append(frame);
    setTimeout(()=>frame.remove(),10000);
  }
  function save(choice){
    try{ sessionStorage.setItem(key,choice); }catch{return;}
    set(choice);
  }
  allow.onclick=()=>save("yes");
  deny.onclick=revoke.onclick=()=>save("no");
  edit.onclick=()=>set("");
  try{set(sessionStorage.getItem(key));}catch{}
})();