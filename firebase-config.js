/**
 * Firebase Web App Configuration
 * Replace the placeholder fields below with your Firebase project's web config
 * from Firebase Console -> Project Settings -> Your Apps -> Web App,
 * OR configure it directly inside /studio -> Settings.
 *
 * Security Architecture:
 * - Zero admin emails, passwords, or secrets are stored in this public file.
 * - Owner write authorization is enforced server-side in Firestore Security Rules
 *   via your secret Owner UID (`request.auth.uid`) + Firebase App Check (reCAPTCHA v3).
 */
export const DEFAULT_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyD5tNKsq5408BM66UgKrBq5Ub8n8Yo44iM',
  authDomain: 'my-portfolio-a9096.firebaseapp.com',
  projectId: 'my-portfolio-a9096',
  storageBucket: 'my-portfolio-a9096.firebasestorage.app',
  messagingSenderId: '982489650932',
  appId: '1:982489650932:web:9fa625d081428dca1bb0a1',
  recaptchaSiteKey: ''
};

const STORAGE_KEY = 'mks_firebase_config_override';

export function getFirebaseConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.apiKey && parsed.projectId) {
        return { ...DEFAULT_FIREBASE_CONFIG, ...parsed };
      }
    }
  } catch {}
  return DEFAULT_FIREBASE_CONFIG;
}

export function isFirebaseConfigured() {
  const cfg = getFirebaseConfig();
  return Boolean(cfg.apiKey && cfg.projectId && cfg.authDomain);
}

export function saveLocalFirebaseConfig(cfg) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
}

export function clearLocalFirebaseConfig() {
  localStorage.removeItem(STORAGE_KEY);
}
