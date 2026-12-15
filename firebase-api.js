// INC Hub - lapisan data Firebase (Auth + Firestore).
// Berkas ini dimuat otomatis oleh index.html. Tidak perlu diubah.
import {initializeApp,getApps} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {getAuth,signInWithEmailAndPassword,createUserWithEmailAndPassword,signOut,onAuthStateChanged,signInAnonymously} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {initializeFirestore,getFirestore,persistentLocalCache,persistentMultipleTabManager,collection,doc,getDoc,setDoc,deleteDoc,onSnapshot,writeBatch} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const cfg=window.FIREBASE_CONFIG;
if(cfg&&cfg.apiKey){
  const app=initializeApp(cfg);
  const auth=getAuth(app);
  let db;
  // cache lokal (IndexedDB): data tetap terbaca dan tersimpan saat sinyal lemah/offline
  try{db=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})})}
  catch(e){db=getFirestore(app)}

  const em=nid=>String(nid).trim().toLowerCase()+"@inchub.app";
  let settingUp=false;
  const profile=async uid=>{const s=await getDoc(doc(db,"users",uid));return s.exists()?s.data():null};
  const chunk=(a,n)=>{const o=[];for(let i=0;i<a.length;i+=n)o.push(a.slice(i,i+n));return o};

  window.FB={
    onAuth(cb){
      return onAuthStateChanged(auth,async u=>{
        if(settingUp)return;
        if(!u){cb(null);return}
        if(u.isAnonymous){cb({uid:u.uid,nid:"",nama:"Tamu",role:"tamu",anon:true});return}
        try{
          const p=await profile(u.uid);
          if(!p){await signOut(auth);cb({error:"Akun ini belum terdaftar atau sudah dihapus admin."});return}
          cb({uid:u.uid,nid:p.nid,nama:p.nama,role:p.role});
        }catch(e){cb({error:"Gagal memuat profil: "+(e.code||e.message)})}
      });
    },
    async login(nid,pw){await signInWithEmailAndPassword(auth,em(nid),pw)},
    async guest(){await signInAnonymously(auth)},
    async logout(){await signOut(auth)},
    async setupDone(){const s=await getDoc(doc(db,"meta","setup"));return s.exists()},
    async setupAdmin(nid,nama,pw){
      settingUp=true;
      try{
        let cred;
        try{cred=await createUserWithEmailAndPassword(auth,em(nid),pw)}
        catch(e){
          // percobaan sebelumnya terhenti di tengah jalan: lanjutkan dengan akun yang sama
          if(e.code==="auth/email-already-in-use")cred=await signInWithEmailAndPassword(auth,em(nid),pw);
          else throw e;
        }
        const b=writeBatch(db);
        b.set(doc(db,"users",cred.user.uid),{nid,nama,role:"admin",t:Date.now()});
        b.set(doc(db,"meta","setup"),{done:true,by:nid,t:Date.now()});
        await b.commit();
        return {uid:cred.user.uid,nid,nama,role:"admin"};
      }finally{settingUp=false}
    },
    async createAccount({nid,nama,pw,role}){
      // dibuat lewat instance Firebase kedua agar admin tidak ikut keluar
      const sec=getApps().find(a=>a.name==="sec")||initializeApp(cfg,"sec");
      const sAuth=getAuth(sec);
      let uid;
      try{uid=(await createUserWithEmailAndPassword(sAuth,em(nid),pw)).user.uid}
      catch(e){
        if(e.code==="auth/email-already-in-use"){
          try{uid=(await signInWithEmailAndPassword(sAuth,em(nid),pw)).user.uid}
          catch(_){throw new Error("NID ini pernah terdaftar dengan tanggal lahir lain. Hapus dulu di Firebase Console, menu Authentication, lalu coba lagi.")}
        }else throw e;
      }
      await signOut(sAuth);
      await setDoc(doc(db,"users",uid),{nid,nama,role:role==="admin"?"admin":"teknisi",t:Date.now()});
    },
    deleteAccount(uid){return deleteDoc(doc(db,"users",uid))},
    subJobs(cb,eb){return onSnapshot(collection(db,"jobs"),s=>cb(s.docs.map(d=>d.data()),s.metadata),eb)},
    subUsers(cb,eb){return onSnapshot(collection(db,"users"),s=>cb(s.docs.map(d=>({uid:d.id,...d.data()})),s.metadata),eb)},
    saveJob(r){return setDoc(doc(db,"jobs",String(r.id)),r)},
    deleteJob(id){return deleteDoc(doc(db,"jobs",String(id)))},
    savePhoto(pid,data){return setDoc(doc(db,"photos",pid),{data,t:Date.now()})},
    async getPhoto(pid){const s=await getDoc(doc(db,"photos",pid));return s.exists()?s.data().data:null},
    async importJobs(recs){
      for(const part of chunk(recs,400)){
        const b=writeBatch(db);
        part.forEach(r=>b.set(doc(db,"jobs",String(r.id)),r));
        await b.commit();
      }
    }
  };
}
window.__fbready&&window.__fbready();
