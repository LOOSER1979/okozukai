// Firebase（認証＋Firestore）とのやりとり。sync.js から使う
const V='10.14.1',B='https://www.gstatic.com/firebasejs/'+V+'/';
export async function createBackend(config){
  const {initializeApp}=await import(B+'firebase-app.js');
  const A=await import(B+'firebase-auth.js');
  const F=await import(B+'firebase-firestore.js');
  const app=initializeApp(config);
  const auth=A.getAuth(app);auth.languageCode='ja';
  let db;try{db=F.initializeFirestore(app,{localCache:F.persistentLocalCache({tabManager:F.persistentMultipleTabManager()})})}catch(e){db=F.getFirestore(app)}
  return {
    onAuth:cb=>A.onAuthStateChanged(auth,u=>cb(u?{uid:u.uid,email:u.email||''}:null)),
    signIn:(e,p)=>A.signInWithEmailAndPassword(auth,e,p),
    signUp:(e,p)=>A.createUserWithEmailAndPassword(auth,e,p),
    reset:e=>A.sendPasswordResetEmail(auth,e),
    signOut:()=>A.signOut(auth),
    listenEntries(uid,sinceMs,cb,err){
      const q=F.query(F.collection(db,'users',uid,'entries'),F.where('sv','>',F.Timestamp.fromMillis(sinceMs||0)));
      return F.onSnapshot(q,s=>{const out=[];
        s.docChanges().forEach(ch=>{if(ch.type==='removed'||ch.doc.metadata.hasPendingWrites)return;const d=ch.doc.data();out.push({...d,_sv:d.sv&&d.sv.toMillis?d.sv.toMillis():0})});
        cb(out,s.metadata.fromCache)},err)},
    writeEntry(uid,e){const d={...e,sv:F.serverTimestamp()};delete d._sv;return F.setDoc(F.doc(db,'users',uid,'entries',e.id),d)},
    listenSettings(uid,cb,err){return F.onSnapshot(F.doc(db,'users',uid,'meta','settings'),s=>{if(s.metadata.hasPendingWrites)return;cb(s.exists()?s.data():null,s.metadata.fromCache)},err)},
    writeSettings(uid,st){return F.setDoc(F.doc(db,'users',uid,'meta','settings'),{...st,sv:F.serverTimestamp()})}
  };
}
