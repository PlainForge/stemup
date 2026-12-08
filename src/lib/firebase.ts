import { initializeApp } from "firebase/app";
import { browserLocalPersistence, getAuth, indexedDBLocalPersistence, initializeAuth, setPersistence, signOut } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getFunctions } from "firebase/functions";
import { Capacitor } from "@capacitor/core";

/**
 * Opened from an iPhone or iPad home screen icon: the site runs as its own app,
 * apart from Safari. Sign-in popups open in Safari there and never make it back,
 * so Google and Apple sign-in use a full-page redirect instead (firebaseService.ts).
 */
export const IS_HOME_SCREEN_APP =
  typeof window !== "undefined" &&
  !Capacitor.isNativePlatform() &&
  (window.matchMedia?.("(display-mode: standalone)").matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true);

// A redirect only comes back signed in when the sign-in page is on the site's own
// domain: Safari keeps each site's storage apart, so a sign-in finished on
// firebaseapp.com can't be read from stemup.web.app. Firebase Hosting serves the
// sign-in page (/__/auth/handler) on every one of the project's sites, so the home
// screen app uses whichever site it was opened from.
const FIREBASE_HOSTED = typeof window !== "undefined" && /\.(web\.app|firebaseapp\.com)$/.test(window.location.hostname);

const firebaseConfig = {
  apiKey: "AIzaSyDVhkl9H-gUhI6r_nwSWTiMprLrpPrbayk",
  authDomain: IS_HOME_SCREEN_APP && FIREBASE_HOSTED ? window.location.hostname : "stempower-fellowship.firebaseapp.com",
  projectId: "stempower-fellowship",
  storageBucket: "stempower-fellowship.firebasestorage.app",
  messagingSenderId: "137488563400",
  appId: "1:137488563400:web:78b39c9ce50df57cc079fd",
};

const app = initializeApp(firebaseConfig);

// On iOS/Android, getAuth()'s default popup/redirect resolver tries to load an
// authDomain iframe that never resolves under Capacitor's local origin, which
// hangs onAuthStateChanged forever (stuck loading screen). initializeAuth with
// no resolver avoids that; the web build keeps the normal getAuth() behavior.
export const auth = Capacitor.isNativePlatform()
  ? initializeAuth(app, { persistence: indexedDBLocalPersistence })
  : getAuth(app);

export const db = getFirestore(app);
export const storage = getStorage(app);
export const functions = getFunctions(app);

export const logout = () => signOut(auth);

if (!Capacitor.isNativePlatform()) {
  setPersistence(auth, browserLocalPersistence);
}