import { db } from "./firebase-config.js";
import {
  collection, addDoc, query, orderBy, limit, onSnapshot, doc, updateDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getZoneAt } from "./world-2d.js";
import { getMyPosition, setBobberState } from "./avatar-multi.js";
import { getSeaEnvironment } from "./environment.js";
import { rollCatchFish, getRodUpgradeCost } from "./fish-data.js";

let userState = null;
let basket = [];
let luckBuff = 0;
let isFishing = false;
let castTimer = null;
let goldenWindow = false;
let goldenTimeout = null;

export function initFishingAction(user, onGoldUpdated) {
  userState = user;

  // 실시간 어획 피드 (일반은 빠르게, 고급/전설은 머물다 지나감)
  let lastFeedId = null;
  onSnapshot(query(collection(db, "west_sea_feed"), orderBy("createdAt", "desc"), limit(1)), (snap) => {
    snap.forEach((docSnap) => {
      if (docSnap.id === lastFeedId) return;
      lastFeedId = docSnap.id;
      const item = docSnap.data();
      if (Date.now() - item.createdAt < 10000) showCatchTicker(item);
    });
  });

  // 실시간 채팅
  onSnapshot(query(collection(db, "west_sea_chat"), orderBy("createdAt", "desc"), limit(12)), (snap) => {
    const msgs = [];
    snap.forEach((d) => msgs.push(d.data()));
    msgs.reverse();
    const box = document.getElementById("chat-messages");
    box.innerHTML = msgs.map((m) => `<div><b style="color:#38bdf8">${m.nickname}</b> ${m.text}</div>`).join("");
    box.scrollTop = box.scrollHeight;
  });

  bindButtons(onGoldUpdated);
}

function showCatchTicker(item) {
  const ticker = document.getElementById("catch-ticker");
  const isRare = item.grade === "고급" || item.grade === "전설";
  ticker.className = `catch-ticker show ${item.grade === "전설" ? "legend" : isRare ? "rare" : "common"}`;
  ticker.textContent = `${item.emoji} [${item.nickname}] ${item.fishName} (${item.sizeCm}cm)`;
  clearTimeout(ticker._t);
  ticker._t = setTimeout(() => ticker.classList.remove("show"), isRare ? 6000 : 2500);
}

function bindButtons(onGoldUpdated) {
  const btnCast = document.getElementById("btn-cast");
  const statusEl = document.getElementById("fishing-status");

  btnCast.addEventListener("click", () => {
    if (goldenWindow) {
      clearTimeout(goldenTimeout);
      goldenWindow = false;
      completeCatch(true, onGoldUpdated);
      return;
    }

    if (isFishing) {
      isFishing = false;
      clearTimeout(castTimer);
      setBobberState(false);
      btnCast.textContent = "🎣 찌 던지기";
      statusEl.textContent = "낚싯대를 거두었습니다.";
      return;
    }

    const pos = getMyPosition();
    const zone = getZoneAt(pos.x, pos.y);
    if (!zone.canFish) {
      statusEl.textContent = "🌊 조이스틱으로 부둣가 끝이나 바위치기 갯바위 물가로 걸어가 보세요!";
      return;
    }

    isFishing = true;
    setBobberState(true, pos.x + pos.dir * 38, pos.y - 68, false);
    btnCast.textContent = "⏸ 거두기";
    scheduleBite(onGoldUpdated);
  });

  function scheduleBite(onGoldUpdated) {
    if (!isFishing) return;
    const waitMs = Math.max(8500, (12500 + Math.random() * 5500) - (userState.rodLevel - 1) * 400);
    statusEl.textContent = "잔잔한 서해 파도에 찌를 띄우고 세월을 낚는 중...";

    castTimer = setTimeout(() => {
      if (!isFishing) return;
      const pos = getMyPosition();
      if (Math.random() < 0.25) {
        goldenWindow = true;
        setBobberState(true, pos.x + pos.dir * 38, pos.y - 68, true);
        btnCast.textContent = "⚡ 낚아채기!";
        statusEl.textContent = "✨ 황금 입질! 찌가 크게 흔들립니다! 지금 누르세요!";
        goldenTimeout = setTimeout(() => {
          goldenWindow = false;
          setBobberState(true, pos.x + pos.dir * 38, pos.y - 68, false);
          completeCatch(false, onGoldUpdated);
        }, 4000);
      } else {
        completeCatch(false, onGoldUpdated);
      }
    }, waitMs);
  }

  async function completeCatch(isGolden, onGoldUpdated) {
    const env = getSeaEnvironment();
    const pos = getMyPosition();
    const zone = getZoneAt(pos.x, pos.y);
    setBobberState(true, pos.x + pos.dir * 38, pos.y - 68, false);

    const bonusRod = (userState.rodLevel || 1) + (luckBuff > 0 ? 1 : 0) + (zone.name === "바위치기 갯바위" ? 1 : 0);
    if (luckBuff > 0) luckBuff--;

    const fish = rollCatchFish(env.season, env.isHighTide, bonusRod, isGolden);
    statusEl.textContent = `${fish.emoji} ${fish.name} (${fish.sizeCm}cm) 낚음!`;

    if (basket.length >= 5) basket.shift();
    basket.push(fish);
    renderBasket(onGoldUpdated);

    await addDoc(collection(db, "west_sea_feed"), {
      nickname: userState.nickname,
      fishName: fish.name,
      grade: fish.grade,
      emoji: fish.emoji,
      sizeCm: fish.sizeCm,
      createdAt: Date.now()
    });

    if (isFishing) {
      btnCast.textContent = "⏸ 거두기";
      setTimeout(() => scheduleBite(onGoldUpdated), 1200);
    }
  }

  document.getElementById("btn-send-chat").addEventListener("click", async () => {
    const input = document.getElementById("chat-input");
    const text = input.value.trim();
    if (!text) return;
    input.value = "";
    await addDoc(collection(db, "west_sea_chat"), {
      nickname: userState.nickname, text: text.slice(0, 40), createdAt: Date.now()
    });
  });

  document.getElementById("btn-upgrade-rod").addEventListener("click", async () => {
    const cost = getRodUpgradeCost(userState.rodLevel || 1);
    if (userState.gold < cost) return alert(`골드가 부족합니다! (필요: ${cost.toLocaleString()} G)`);
    userState.gold -= cost;
    userState.rodLevel = (userState.rodLevel || 1) + 1;
    await updateDoc(doc(db, "game1_users", userState.nickname), {
      gold: userState.gold, rodLevel: userState.rodLevel
    });
    onGoldUpdated();
  });
}

function renderBasket(onGoldUpdated) {
  const el = document.getElementById("basket-list");
  if (basket.length === 0) {
    el.innerHTML = `<div class="empty-msg">어망이 비어 있습니다.</div>`;
    return;
  }
  el.innerHTML = basket.map((f, i) => `
    <div class="fish-row">
      <span>${f.emoji} <b>${f.name}</b> (${f.sizeCm}cm)</span>
      <div>
        <button class="btn-mini sell" data-i="${i}">+${f.price}G</button>
        <button class="btn-mini rel" data-i="${i}">방생</button>
      </div>
    </div>
  `).join("");

  el.querySelectorAll(".sell").forEach((b) => b.addEventListener("click", async (e) => {
    const f = basket.splice(Number(e.target.dataset.i), 1)[0];
    if (!f) return;
    userState.gold += f.price;
    await updateDoc(doc(db, "game1_users", userState.nickname), { gold: userState.gold });
    onGoldUpdated();
    renderBasket(onGoldUpdated);
  }));

  el.querySelectorAll(".rel").forEach((b) => b.addEventListener("click", (e) => {
    if (!basket.splice(Number(e.target.dataset.i), 1)[0]) return;
    luckBuff = Math.min(3, luckBuff + 1);
    document.getElementById("fishing-status").textContent = `🌊 방생 완료! (행운 버프 +${luckBuff})`;
    renderBasket(onGoldUpdated);
  }));
}
