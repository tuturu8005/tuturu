import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getDatabase,
  ref,
  set,
  update,
  remove,
  get,
  onValue,
  onChildAdded,
  onChildChanged,
  onChildRemoved,
  onDisconnect
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyBToQdPKpTImgQmHRAr65M_c8O2hi_DcT8",
  authDomain: "suite3416-horror.firebaseapp.com",
  databaseURL: "https://suite3416-horror-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "suite3416-horror",
  storageBucket: "suite3416-horror.firebasestorage.app",
  messagingSenderId: "110775222195",
  appId: "1:110775222195:web:a6dc07e6bc06509ae655c6"
};

const app = initializeApp(firebaseConfig);
export const rtdb = getDatabase(app);

export {
  ref,
  set,
  update,
  remove,
  get,
  onValue,
  onChildAdded,
  onChildChanged,
  onChildRemoved,
  onDisconnect
};
