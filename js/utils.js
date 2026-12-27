// Shared Utilities, Date Normalization & IndexedDB Cache (v3.0.0)
export const $=s=>document.querySelector(s);
export const e=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
export const safeName=s=>String(s||"export").replace(/[\\/:*?"<>|]+/g,"_").trim()||"export";

export const toast=m=>{
  const t=$("#toast");
  if(!t)return;
  t.textContent=m;t.style.display="block";
  clearTimeout(toast.t);
  toast.t=setTimeout(()=>t.style.display="none",4500);
};

export const MONTH_MAP={jan:"01",feb:"02",mar:"03",apr:"04",may:"05",jun:"06",jul:"07",aug:"08",sep:"09",oct:"10",nov:"11",dec:"12"};

export function inferRecordYear(r){
  const refM=String(r?.ref||"").match(/[-/](\d{2}|\d{4})$/);
  if(refM)return refM[1].length===2?("20"+refM[1]):refM[1];
  const ts=Number(r?.createdAt||r?.updatedAt||0);
  if(ts>0)return String(new Date(ts).getFullYear());
  return String(new Date().getFullYear());
}

export function parseIsoDate(raw,fallbackYear=""){
  const s=String(raw||"").trim();
  if(!s)return"";
  if(/^\d{4}-\d{2}-\d{2}$/.test(s))return s;
  const dmy=s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if(dmy){
    const d=dmy[1].padStart(2,"0"),m=dmy[2].padStart(2,"0");
    let y=dmy[3];if(y.length===2)y="20"+y;
    return `${y}-${m}-${d}`;
  }
  const dMonY=s.match(/^(\d{1,2})[\/\- ]([A-Za-z]{3,9})(?:[\/\- ,]+(\d{2,4}))?$/);
  if(dMonY){
    const m=MONTH_MAP[dMonY[2].slice(0,3).toLowerCase()];
    if(m){
      const d=dMonY[1].padStart(2,"0");
      let y=dMonY[3]||fallbackYear||String(new Date().getFullYear());
      if(y.length===2)y="20"+y;
      return `${y}-${m}-${d}`;
    }
  }
  const monY=s.match(/^([A-Za-z]{3,9})[\/\- ](\d{2,4})$/);
  if(monY){
    const m=MONTH_MAP[monY[1].slice(0,3).toLowerCase()];
    if(m){
      let y=monY[2];if(y.length===2)y="20"+y;
      return `${y}-${m}-01`;
    }
  }
  const dt=new Date(s);
  if(!isNaN(dt.getTime())){
    const y=dt.getFullYear(),m=String(dt.getMonth()+1).padStart(2,"0"),d=String(dt.getDate()).padStart(2,"0");
    return `${y}-${m}-${d}`;
  }
  return"";
}

export function formatDisplayDate(raw){
  const s=String(raw||"").trim();
  if(!s)return"";
  const iso=parseIsoDate(s);
  if(!iso)return s;
  const d=new Date(iso+"T00:00:00");
  if(isNaN(d.getTime()))return s;
  return d.toLocaleDateString("en-US",{year:"numeric",month:"long",day:"numeric"});
}

// IndexedDB Cache Layer (AK_RD_Cache_v1)
const IDB_NAME="AK_RD_Cache_v1",IDB_STORE="cache";
function openCacheDb(){
  return new Promise((res,rej)=>{
    const req=indexedDB.open(IDB_NAME,1);
    req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(IDB_STORE))req.result.createObjectStore(IDB_STORE)};
    req.onsuccess=()=>res(req.result);req.onerror=()=>rej(req.error);
  });
}
export async function idbGet(key){
  try{
    const idb=await openCacheDb();
    return await new Promise(res=>{
      const tx=idb.transaction(IDB_STORE,"readonly"),r=tx.objectStore(IDB_STORE).get(key);
      r.onsuccess=()=>res(r.result||null);r.onerror=()=>res(null);
    });
  }catch(_){return null}
}
export async function idbSet(key,val){
  try{
    const idb=await openCacheDb();
    await new Promise(res=>{
      const tx=idb.transaction(IDB_STORE,"readwrite");
      tx.objectStore(IDB_STORE).put(val,key);
      tx.oncomplete=()=>res();tx.onerror=()=>res();
    });
  }catch(_){}
}
export async function idbPurgeOthers(keepKey){
  try{
    const idb=await openCacheDb();
    await new Promise(res=>{
      const tx=idb.transaction(IDB_STORE,"readwrite"),st=tx.objectStore(IDB_STORE);
      const r=st.getAllKeys();
      r.onsuccess=()=>{for(const k of r.result||[]){if(k!==keepKey)st.delete(k)}};
      tx.oncomplete=()=>res();tx.onerror=()=>res();
    });
  }catch(_){}
}

// Strict Separation: Top Main Swatch vs Bottom Attached Documents
export const gid=l=>{
  const s=String(l||"").trim();
  if(!s||/^data:/i.test(s)||/\/folders\//i.test(s))return"";
  const m=s.match(/\/d\/([\w-]{20,})|[?&]id=([\w-]{20,})|^([\w-]{20,})$/);
  return m?(m[1]||m[2]||m[3]):"";
};
export const getMainSwatch=r=>{
  if(r.swatchImage&&(r.swatchImage.id||r.swatchImage.dataUrl)){
    return{id:gid(r.swatchImage.id)||r.swatchImage.id||"",dataUrl:r.swatchImage.dataUrl||"",name:r.swatchImage.name||"Main Swatch",mime:r.swatchImage.mime||"image/jpeg"};
  }
  if(r.uploadedImage&&/^data:image\//i.test(r.uploadedImage)){
    return{id:"",dataUrl:r.uploadedImage,name:"Main Swatch",mime:"image/jpeg"};
  }
  return null;
};
export const getAttachedDocs=r=>{
  const out=[];
  if(Array.isArray(r.images)&&r.images.length){
    r.images.forEach((x,i)=>{
      if(x.dataUrl&&/^data:(image\/|application\/pdf)/i.test(x.dataUrl)){
        out.push({id:"",dataUrl:x.dataUrl,name:x.name||"Document "+(out.length+1),mime:x.mime||""});
      }else{
        const id=gid(x.id)||x.id;
        if(id&&!/^data:/i.test(id))out.push({id,dataUrl:"",name:x.name||"Document "+(i+1),mime:x.mime||""});
      }
    });
  }else if(r.imageLink){
    String(r.imageLink).split(/[,\s]+/).map(gid).filter(Boolean).forEach((id,i)=>{
      out.push({id,dataUrl:"",name:"Document "+(i+1),mime:""});
    });
  }
  if(Array.isArray(r.attachedDocs)&&r.attachedDocs.length){
    r.attachedDocs.forEach((d,i)=>{
      if(d.dataUrl)out.push({id:"",dataUrl:d.dataUrl,name:d.name||"Document "+(i+1),mime:d.type||""});
    });
  }
  return out;
};
export const isPdf=im=>!!im&&(im.mime==="application/pdf"||/^data:application\/pdf/i.test(im.dataUrl||"")||/\.pdf(\?|$)/i.test(im.name||""));
export const iu=(id,w)=>`https://lh3.googleusercontent.com/d/${id}=w${w}`;
export const iuFallback=(id,w)=>`https://drive.google.com/thumbnail?id=${id}&sz=w${w}`;
export const imgSrc=(im,w)=>im.dataUrl?im.dataUrl:(isPdf(im)?iuFallback(im.id,w):iu(im.id,w));
export const viewUrl=im=>im.dataUrl?im.dataUrl:`https://drive.google.com/file/d/${im.id}/view?usp=sharing`;
export const dlUrl=im=>im.dataUrl?im.dataUrl:`https://drive.usercontent.google.com/download?id=${im.id}&export=download`;
