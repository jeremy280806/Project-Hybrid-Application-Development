import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

export const firebaseConfig = {
  apiKey: "AIzaSyDCDbru3lc-8L73Rl8M7XBhHmS8_L_-4PM",
  authDomain: "project-hybrid-application.firebaseapp.com",
  projectId: "project-hybrid-application",
  storageBucket: "project-hybrid-application.firebasestorage.app",
  messagingSenderId: "413226212493",
  appId: "1:413226212493:web:8800f6100b72aa84e0d6c4",
  measurementId: "G-LFWQ62VZKS",
};

// Mencegah error inisialisasi ganda saat Fast Refresh di Expo Web
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Di Web, getAuth() otomatis menggunakan browser persistence (IndexedDB/localStorage)
// dan aman dijalankan saat static rendering (SSR) tanpa AsyncStorage.
export const auth = getAuth(app);

// Cloud Firestore
export const db = getFirestore(app);

export default app;
