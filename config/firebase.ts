import { getApp, getApps, initializeApp } from "firebase/app";
import * as FirebaseAuth from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Pada Expo SDK 58, Metro menyelesaikan "firebase/auth" → "@firebase/auth" dengan
// kondisi export "react-native" (dist/rn/index.js) sehingga getReactNativePersistence
// tersedia langsung tanpa deep require ke "@firebase/auth/dist/rn/index.js".
// TypeScript membaca typings web default sehingga kita akses via type cast aman.
type GetReactNativePersistence = (
  storage: typeof AsyncStorage
) => FirebaseAuth.Persistence;

const getReactNativePersistence = (
  FirebaseAuth as typeof FirebaseAuth & {
    getReactNativePersistence?: GetReactNativePersistence;
  }
).getReactNativePersistence;

export const firebaseConfig = {
  apiKey: "AIzaSyDCDbru3lc-8L73Rl8M7XBhHmS8_L_-4PM",
  authDomain: "project-hybrid-application.firebaseapp.com",
  projectId: "project-hybrid-application",
  storageBucket: "project-hybrid-application.firebasestorage.app",
  messagingSenderId: "413226212493",
  appId: "1:413226212493:web:8800f6100b72aa84e0d6c4",
  measurementId: "G-LFWQ62VZKS",
};

// Mencegah error inisialisasi ganda saat Fast Refresh di Expo
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Auth dengan AsyncStorage persistence — sesi login bertahan setelah app restart.
// initializeAuth hanya boleh dipanggil sekali per app instance; saat Fast Refresh
// getAuth() mengembalikan instance yang sudah diinisialisasi sebelumnya.
function getAuthInstance(): FirebaseAuth.Auth {
  try {
    if (getReactNativePersistence) {
      return FirebaseAuth.initializeAuth(app, {
        persistence: getReactNativePersistence(AsyncStorage),
      });
    }
    return FirebaseAuth.getAuth(app);
  } catch {
    // Sudah diinisialisasi (Fast Refresh) — kembalikan instance yang ada
    return FirebaseAuth.getAuth(app);
  }
}

export const auth = getAuthInstance();

// Cloud Firestore
export const db = getFirestore(app);

export default app;
