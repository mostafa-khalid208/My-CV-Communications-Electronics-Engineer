import { getFirebaseConfig, isFirebaseConfigured } from '../firebase-config.js';

const SDK_VERSION = '10.14.1';
const BASE_CDN = `https://www.gstatic.com/firebasejs/${SDK_VERSION}`;

let sdkPromise = null;
let appInstance = null;
let authInstance = null;
let dbInstance = null;
let appCheckInstance = null;

async function loadFirebaseModules(withAppCheck = false) {
  if (!sdkPromise) {
    sdkPromise = Promise.all([
      import(`${BASE_CDN}/firebase-app.js`),
      import(`${BASE_CDN}/firebase-auth.js`),
      import(`${BASE_CDN}/firebase-firestore.js`),
      withAppCheck ? import(`${BASE_CDN}/firebase-app-check.js`).catch(() => null) : Promise.resolve(null)
    ]);
  }
  return sdkPromise;
}

export async function ensureFirebase() {
  if (!isFirebaseConfigured()) return null;
  const cfg = getFirebaseConfig();
  const [appMod, authMod, fsMod, acMod] = await loadFirebaseModules(Boolean(cfg.recaptchaSiteKey));

  if (!appInstance) {
    const existing = appMod.getApps();
    appInstance = existing.length ? existing[0] : appMod.initializeApp({
      apiKey: cfg.apiKey,
      authDomain: cfg.authDomain,
      projectId: cfg.projectId,
      storageBucket: cfg.storageBucket,
      messagingSenderId: cfg.messagingSenderId,
      appId: cfg.appId
    });

    if (cfg.recaptchaSiteKey && acMod && !appCheckInstance) {
      try {
        appCheckInstance = acMod.initializeAppCheck(appInstance, {
          provider: new acMod.ReCaptchaV3Provider(cfg.recaptchaSiteKey),
          isTokenAutoRefreshEnabled: true
        });
      } catch (err) {
        console.warn('App Check init skipped:', err.message);
      }
    }

    authInstance = authMod.getAuth(appInstance);
    dbInstance = fsMod.getFirestore(appInstance);
  }

  return { app: appInstance, auth: authInstance, db: dbInstance, authMod, fsMod, cfg };
}

export function resetFirebaseClient() {
  sdkPromise = null;
  appInstance = null;
  authInstance = null;
  dbInstance = null;
  appCheckInstance = null;
}

/* === Owner Authentication === */
export async function signInOwner(email, password) {
  const fb = await ensureFirebase();
  if (!fb) throw new Error('Firebase is not configured yet.');
  const cred = await fb.authMod.signInWithEmailAndPassword(fb.auth, email.trim(), password);
  return cred.user;
}

export async function signOutOwner() {
  const fb = await ensureFirebase();
  if (!fb) return;
  await fb.authMod.signOut(fb.auth);
}

export async function getCurrentOwner() {
  const fb = await ensureFirebase();
  if (!fb) return null;
  return new Promise((resolve) => {
    const unsub = fb.authMod.onAuthStateChanged(fb.auth, (user) => {
      unsub();
      resolve(user || null);
    });
  });
}

export async function subscribeOwnerAuth(callback) {
  const fb = await ensureFirebase();
  if (!fb) {
    callback(null);
    return () => {};
  }
  return fb.authMod.onAuthStateChanged(fb.auth, callback);
}

/* === Live Firestore Reads (Merged over Static Baseline) === */
export async function fetchLivePortfolio() {
  const fb = await ensureFirebase();
  if (!fb) return null;
  try {
    const ref = fb.fsMod.doc(fb.db, 'site', 'portfolio');
    const snap = await fb.fsMod.getDoc(ref);
    return snap.exists() ? snap.data() : null;
  } catch (err) {
    console.warn('Firestore portfolio fetch skipped:', err.message);
    return null;
  }
}

export async function saveLivePortfolio(portfolioData) {
  const fb = await ensureFirebase();
  if (!fb) throw new Error('Firebase not configured');
  const ref = fb.fsMod.doc(fb.db, 'site', 'portfolio');
  await fb.fsMod.setDoc(ref, {
    ...portfolioData,
    updatedAt: new Date().toISOString()
  });
}

export async function fetchLiveArticles() {
  const fb = await ensureFirebase();
  if (!fb) return { items: [], deletedIds: [] };
  try {
    const colRef = fb.fsMod.collection(fb.db, 'articles');
    const snap = await fb.fsMod.getDocs(colRef);
    const items = [];
    const deletedIds = [];
    snap.forEach((d) => {
      const data = d.data();
      if (data._deleted) {
        deletedIds.push(String(data.id ?? d.id));
      } else {
        items.push({ ...data, id: data.id ?? (Number(d.id) || d.id) });
      }
    });
    return { items, deletedIds };
  } catch (err) {
    console.warn('Firestore articles fetch skipped:', err.message);
    return { items: [], deletedIds: [] };
  }
}

export async function fetchLiveArticle(id) {
  const fb = await ensureFirebase();
  if (!fb) return null;
  try {
    const ref = fb.fsMod.doc(fb.db, 'articles', String(id));
    const snap = await fb.fsMod.getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data();
    return data._deleted ? { _deleted: true, id: data.id } : data;
  } catch {
    return null;
  }
}

export async function saveLiveArticle(article) {
  const fb = await ensureFirebase();
  if (!fb) throw new Error('Firebase not configured');
  const ref = fb.fsMod.doc(fb.db, 'articles', String(article.id));
  await fb.fsMod.setDoc(ref, {
    ...article,
    _deleted: false,
    updatedAt: new Date().toISOString()
  });
}

export async function deleteLiveArticle(id) {
  const fb = await ensureFirebase();
  if (!fb) throw new Error('Firebase not configured');
  const ref = fb.fsMod.doc(fb.db, 'articles', String(id));
  await fb.fsMod.setDoc(ref, {
    id: Number(id) || id,
    _deleted: true,
    updatedAt: new Date().toISOString()
  });
}

export async function fetchLiveTeachings() {
  const fb = await ensureFirebase();
  if (!fb) return { items: [], deletedIds: [] };
  try {
    const colRef = fb.fsMod.collection(fb.db, 'teachings');
    const snap = await fb.fsMod.getDocs(colRef);
    const items = [];
    const deletedIds = [];
    snap.forEach((d) => {
      const data = d.data();
      if (data._deleted) {
        deletedIds.push(String(data.id ?? d.id));
      } else {
        items.push({ ...data, id: data.id ?? (Number(d.id) || d.id) });
      }
    });
    return { items, deletedIds };
  } catch (err) {
    console.warn('Firestore teachings fetch skipped:', err.message);
    return { items: [], deletedIds: [] };
  }
}

export async function saveLiveTeaching(item) {
  const fb = await ensureFirebase();
  if (!fb) throw new Error('Firebase not configured');
  const ref = fb.fsMod.doc(fb.db, 'teachings', String(item.id));
  await fb.fsMod.setDoc(ref, {
    ...item,
    _deleted: false,
    updatedAt: new Date().toISOString()
  });
}

export async function deleteLiveTeaching(id) {
  const fb = await ensureFirebase();
  if (!fb) throw new Error('Firebase not configured');
  const ref = fb.fsMod.doc(fb.db, 'teachings', String(id));
  await fb.fsMod.setDoc(ref, {
    id: Number(id) || id,
    _deleted: true,
    updatedAt: new Date().toISOString()
  });
}

export async function fetchLiveOrders() {
  const fb = await ensureFirebase();
  if (!fb) return null;
  try {
    const ref = fb.fsMod.doc(fb.db, 'site', 'orders');
    const snap = await fb.fsMod.getDoc(ref);
    return snap.exists() ? snap.data() : null;
  } catch {
    return null;
  }
}

export async function saveLiveOrders(ordersData) {
  const fb = await ensureFirebase();
  if (!fb) throw new Error('Firebase not configured');
  const ref = fb.fsMod.doc(fb.db, 'site', 'orders');
  await fb.fsMod.setDoc(ref, {
    ...ordersData,
    updatedAt: new Date().toISOString()
  });
}
