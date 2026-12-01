import { db } from "./firebase-config.js";
import { doc, setDoc, deleteDoc, collection, addDoc, onSnapshot, query, orderBy, limit } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

export function initChaosNetwork(player, othersMap, onChatMsg) {
  const myRef = doc(db, "omega_angler_users", player.nick);
  const sync = () => setDoc(myRef, { nick: player.nick, nx: Number(player.nx.toFixed(3)), dir: player.dir, ts: Date.now() });
  sync();
  setInterval(sync, 1500);
  window.addEventListener("beforeunload", () => deleteDoc(myRef));

  onSnapshot(collection(db, "omega_angler_users"), (snap) => {
    const now = Date.now(), alive = new Set();
    snap.forEach((d) => {
      const v = d.data();
      if (now - (v.ts || 0) > 40000) return;
      alive.add(v.nick);
      if (v.nick !== player.nick) othersMap.set(v.nick, { nx: v.nx || 0.5, dir: v.dir || 1 });
    });
    for (const k of othersMap.keys()) if (!alive.has(k)) othersMap.delete(k);
    document.getElementById("online-count").textContent = Math.max(1, alive.size);
  });

  const chatCol = collection(db, "omega_angler_chat");
  onSnapshot(query(chatCol, orderBy("ts", "desc"), limit(1)), (snap) => {
    snap.forEach((d) => onChatMsg(d.data()));
  });

  return async (text) => {
    if (!text.trim()) return;
    await addDoc(chatCol, { nick: player.nick, text: text.trim(), ts: Date.now() });
  };
}
