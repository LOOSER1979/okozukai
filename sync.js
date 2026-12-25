// 端末間で記録をそろえる仕組み（保存先の種類に依らない部分）
// app: {get(id), all(), putLocal(e), removeLocal(id), getSettings(), applySettings(s), refresh(), onStatus(s,msg)}
const SYNC=(()=>{
let be=null,app=null,user=null,unsubE=null,unsubS=null,status='off';
const K=k=>'okz.sync.'+k;
const lsGet=(k,d)=>{try{const v=localStorage.getItem(K(k));return v==null?d:v}catch(e){return d}};
const lsSet=(k,v)=>{try{localStorage.setItem(K(k),v)}catch(e){}};
const clean=o=>JSON.parse(JSON.stringify(o));
function dirty(){try{return new Set(JSON.parse(lsGet('dirty','[]')))}catch(e){return new Set()}}
function setDirty(s){lsSet('dirty',JSON.stringify([...s]))}
function mark(id){const d=dirty();d.add(id);setDirty(d)}
function setStatus(s,msg){status=s;if(app)app.onStatus(s,msg||'')}
function stop(){if(unsubE)unsubE();if(unsubS)unsubS();unsubE=unsubS=null}
function init(backend,hooks){be=backend;app=hooks;be.onAuth(u=>{user=u;stop();if(u)start();else setStatus('out')})}
function fail(err){setStatus('err',err&&(err.code||err.message)||'')}
function start(){
  const uid=user.uid,first=lsGet('uid','')!==uid,since=first?0:(+lsGet('sv.'+uid,0)||0);
  let ready=false;setStatus('syncing');
  unsubE=be.listenEntries(uid,since,async(list,fromCache)=>{
    let mx=+lsGet('sv.'+uid,0)||0,changed=false;
    for(const r of list){mx=Math.max(mx,r._sv||0);const l=app.get(r.id);
      if(r.deleted){if(l&&(l.updatedAt||0)<=(r.updatedAt||0)){await app.removeLocal(r.id);changed=true}}
      else if(!l||(l.updatedAt||0)<(r.updatedAt||0)){const e={...r};delete e.sv;delete e._sv;await app.putLocal(e);changed=true}}
    if(!fromCache)lsSet('sv.'+uid,String(mx));
    if(!ready&&!fromCache){ready=true;
      // この端末で初めてこのアカウントに入った時：端末内の記録で、まだ無い物・新しい物を上げる
      // ログアウト中に変えた記録（dirty）も上げる
      const remote=new Map(list.map(r=>[r.id,r])),d=dirty();
      for(const e of app.all()){const r=remote.get(e.id);
        if(first?(!r||(r.updatedAt||0)<(e.updatedAt||0)):d.has(e.id))be.writeEntry(uid,clean(e)).catch(fail)}
      for(const id of d)if(id.startsWith('-'))be.writeEntry(uid,{id:id.slice(1),deleted:true,updatedAt:Date.now()}).catch(fail);
      setDirty(new Set());lsSet('uid',uid);setStatus('on')}
    if(changed)app.refresh();
  },fail);
  let firstS=first;
  unsubS=be.listenSettings(uid,(s,fromCache)=>{const loc=app.getSettings();
    // この端末で初めて入った時は、アカウントに保存してある設定を使う
    if(s&&firstS&&!fromCache){firstS=false;const x={...s};delete x.sv;x._t=Date.now();app.applySettings(x);be.writeSettings(uid,clean(app.getSettings())).catch(fail);return}
    if(!fromCache)firstS=false;
    if(s&&(s._t||0)>(loc._t||0)){const x={...s};delete x.sv;app.applySettings(x)}
    else if(!fromCache&&(!s||(loc._t||0)>(s._t||0)))be.writeSettings(uid,clean(loc)).catch(fail)},fail);
}
function onPut(e){if(be&&user)be.writeEntry(user.uid,clean(e)).catch(err=>{mark(e.id);fail(err)});else mark(e.id)}
function onDel(id){const tomb=()=>{const d=dirty();d.delete(id);d.add('-'+id);setDirty(d)};if(be&&user)be.writeEntry(user.uid,{id,deleted:true,updatedAt:Date.now()}).catch(err=>{tomb();fail(err)});else{const d=dirty();d.delete(id);d.add('-'+id);setDirty(d)}}
function onSettings(st){if(be&&user)be.writeSettings(user.uid,clean(st)).catch(fail)}
return {init,onPut,onDel,onSettings,user:()=>user,status:()=>status,
  signIn:(e,p)=>be.signIn(e,p),signUp:(e,p)=>be.signUp(e,p),reset:e=>be.reset(e),signOut:()=>be.signOut(),ready:()=>!!be};
})();
if(typeof module!=='undefined')module.exports=SYNC;
