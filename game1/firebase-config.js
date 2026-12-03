// Firebase SDK (v10 모듈 방식) - Firestore + 초저지연 Realtime DB 공용
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getDatabase } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyDKJKRZqFVxFUdyPN2cQYi4Y1TdjIC0rL4",
  authDomain: "fisherman-8005.firebaseapp.com",
  databaseURL: "https://fisherman-8005-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "fisherman-8005",
  storageBucket: "fisherman-8005.firebasestorage.app",
  messagingSenderId: "887736941850",
  appId: "1:887736941850:web:4c22f8f74e6f2a47f540a3",
  measurementId: "G-6EM92FCCM8"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const rtdb = getDatabase(app);
