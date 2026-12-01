import { db } from "./firebase-config.js";
import {
  doc, setDoc, deleteDoc, collection, addDoc, query, orderBy, limit, onSnapshot, updateDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getSeaEnvironment } from "./environment.js";
import { rollCatchFish, getRodUpgradeCost } from "./fish-data.js";

let userState = null;
let basket = []; // 최대 5마리 보관 어망
let luckBuff = 0; // 방생 행운 스택
let isFishing = false;
let castTimer = null;
let goldenWindow = false;
let goldenTimeout = null;

export function initWestSeaMulti(user, onGoldUpdated) {
  userState = user;
  const presenceRef = doc(db, "west_sea_presence", user.nickname);

  // 1. 서해안 실시간 접속자 등록 & 인원수 감시
  const updatePresence = () => setDoc(presenceRef, {
    nickname: user.nickname,
    rodLevel: userState.rodLevel || 1,
    lastSeen: Date.now()
  });
  updatePresence();
  setInterval(updatePresence, 30000);
  window.addEventListener("beforeunload", () => deleteDoc(presenceRef));

  onSnapshot(collection(db, "west_sea_presence"), (snap) => {
    const now = Date.now();
    let activeCount = 0;
    snap.forEach((d) => {
      if (now - (d.data().lastSeen || 0) < 90000) activeCount++;
    });
    document.getElementById("online-count").textContent = Math.max(1, activeCount);
  });

  // 2. 실시간 어획 알림 피드 (일반은 빠르게, 고급/전설은 머물다 지나감)
  const feedQuery = query(collection(db, "west_sea_feed"), orderBy("createdAt", "desc"), limit(1));
  let lastFeedId = null;
  onSnapshot(feedQuery, (snap) => {
    snap.forEach((docSnap) => {
      if (docSnap.id === lastFeedId) return;
      lastFeedId = docSnap.id;
      const item = docSnap.data();
      if (Date.now() - item.createdAt < 10000) showCatchTicker(item);
    });
  });

  // 3. 실시간 한마디 채팅 구독
  const chatQuery = query(collection(db, "west_sea_chat"), orderBy("createdAt", "desc"), limit(15));
  onSnapshot(chatQuery, (snap) => {
    const msgs = [];
    snap.forEach((d) => msgs.push(d.data()));
    msgs.reverse();
    const chatBox = document.getElementById("chat-messages");
    chatBox.innerHTML = msgs.map((m) => `
      <div class="chat-line">
        <span class="chat-nick">${m.nickname}</span>
        <span class="chat-text">${m.text}</span>
      </div>
    `).join("");
    chatBox.scrollTop = chatBox.scrollHeight;
  });

  bindControls(onGoldUpdated);
}

function showCatchTicker(item) {
  const ticker = document.getElementById("catch-ticker");
  const isRare = item.grade === "고급" || item.grade === "전설";
  ticker.className = `catch-ticker show ${item.grade === "전설" ? "legend" : isRare ? "rare" : "common"}`;
  ticker.textContent = `${item.emoji} [${item.nickname}] ${item.fishName} (${item.sizeCm}cm) 낚음!`;

  clearTimeout(ticker._hideTimer);
  // 일반 어종은 2.5초 만에 휙 지나가고, 고급/전설은 6초간 머무름
  ticker._hideTimer = setTimeout(() => {
    ticker.classList.remove("show");
  }, isRare ? 6000 : 2500);
}

function bindControls(onGoldUpdated) {
  const btnCast = document.getElementById("btn-cast");
  const bobber = document.getElementById("bobber");
  const statusEl = document.getElementById("fishing-status");

  btnCast.addEventListener("click", () => {
    // 황금 입질 타이밍에 눌렀을 때!
    if (goldenWindow) {
      clearTimeout(goldenTimeout);
      goldenWindow = false;
      bobber.classList.remove("golden");
      completeCatch(true);
      return;
    }

    if (isFishing) {
      isFishing = false;
      clearTimeout(castTimer);
      bobber.classList.remove("active");
      btnCast.textContent = "🎣 찌 던지기";
      statusEl.textContent = "낚싯대를 거두었습니다.";
      return;
    }

    isFishing = true;
    bobber.classList.add("active");
    btnCast.textContent = "⏸ 낚시 멈추기";
    scheduleNextBite();
  });

  function scheduleNextBite() {
    if (!isFishing) return;
    // 느긋한 힐링 템포: 12초 ~ 18초 대기
    const waitMs = Math.max(8000, (12000 + Math.random() * 6000) - (userState.rodLevel - 1) * 400);
    statusEl.textContent = "잔잔한 서해 물결을 바라보며 입질을 기다리는 중...";

    castTimer = setTimeout(() => {
      if (!isFishing) return;
      // 25% 확률로 황금 입질 찬스 발생!
      if (Math.random() < 0.25) {
        goldenWindow = true;
        bobber.classList.add("golden");
        btnCast.textContent = "⚡ 지금 낚아채기! (4초)";
        statusEl.textContent = "✨ 찌가 크게 흔들립니다! 버튼을 눌러 대어를 낚아채세요!";

        goldenTimeout = setTimeout(() => {
          goldenWindow = false;
          bobber.classList.remove("golden");
          btnCast.textContent = "⏸ 낚시 멈추기";
          completeCatch(false);
        }, 4000);
      } else {
        completeCatch(false);
      }
    }, waitMs);
  }

  async function completeCatch(isGoldenHit) {
    const env = getSeaEnvironment();
    const effectiveRod = (userState.rodLevel || 1) + (luckBuff > 0 ? 1 : 0);
    if (luckBuff > 0) luckBuff--;

    const fish = rollCatchFish(env.season, env.isHighTide, effectiveRod, isGoldenHit);
    statusEl.textContent = `${fish.emoji} ${fish.name} (${fish.sizeCm}cm) 입질 성공!`;

    if (basket.length >= 5) basket.shift(); // 어망 5칸 초과 시 가장 오래된 것 자동 방생
    basket.push(fish);
    renderBasket(onGoldUpdated);

    // 전체 서해안 유저에게 실시간 어획 알림 전송
    await addDoc(collection(db, "west_sea_feed"), {
      nickname: userState.nickname,
      fishName: fish.name,
      grade: fish.grade,
      emoji: fish.emoji,
      sizeCm: fish.sizeCm,
      createdAt: Date.now()
    });

    if (isFishing) {
      btnCast.textContent = "⏸ 낚시 멈추기";
      setTimeout(scheduleNextBite, 1500);
    }
  }

  // 한마디 채팅 전송
  const sendChat = async () => {
    const input = document.getElementById("chat-input");
    const text = input.value.trim();
    if (!text) return;
    input.value = "";
    await addDoc(collection(db, "west_sea_chat"), {
      nickname: userState.nickname,
      text: text.slice(0, 40),
      createdAt: Date.now()
    });
  };
  document.getElementById("btn-send-chat").addEventListener("click", sendChat);
  document.getElementById("chat-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") sendChat();
  });

  // 낚싯대 강화
  document.getElementById("btn-upgrade-rod").addEventListener("click", async () => {
    const cost = getRodUpgradeCost(userState.rodLevel || 1);
    if (userState.gold < cost) {
      alert(`골드가 부족합니다! (필요: ${cost.toLocaleString()} G)`);
      return;
    }
    userState.gold -= cost;
    userState.rodLevel = (userState.rodLevel || 1) + 1;
    await updateDoc(doc(db, "game1_users", userState.nickname), {
      gold: userState.gold,
      rodLevel: userState.rodLevel
    });
    onGoldUpdated();
  });
}

function renderBasket(onGoldUpdated) {
  const listEl = document.getElementById("basket-list");
  if (basket.length === 0) {
    listEl.innerHTML = `<div class="empty-basket">어망이 비어 있습니다. 찌를 던져 세월을 낚아보세요.</div>`;
    return;
  }
  listEl.innerHTML = basket.map((f, idx) => `
    <div class="fish-card ${f.grade === "전설" ? "legend" : f.grade === "고급" ? "rare" : ""}">
      <div class="fish-info">
        <span>${f.emoji} <b>${f.name}</b> <small>(${f.sizeCm}cm)</small></span>
      </div>
      <div class="fish-actions">
        <button class="btn-sell" data-idx="${idx}">판매 +${f.price}G</button>
        <button class="btn-release" data-idx="${idx}">방생</button>
      </div>
    </div>
  `).join("");

  listEl.querySelectorAll(".btn-sell").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const idx = Number(e.target.dataset.idx);
      const target = basket[idx];
      if (!target) return;
      basket.splice(idx, 1);
      userState.gold += target.price;
      await updateDoc(doc(db, "game1_users", userState.nickname), { gold: userState.gold });
      onGoldUpdated();
      renderBasket(onGoldUpdated);
    });
  });

  listEl.querySelectorAll(".btn-release").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const idx = Number(e.target.dataset.idx);
      if (!basket[idx]) return;
      basket.splice(idx, 1);
      luckBuff = Math.min(3, luckBuff + 1);
      document.getElementById("fishing-status").textContent = `🌊 자연으로 방생했습니다! (다음 입질 행운 버프 +${luckBuff})`;
      renderBasket(onGoldUpdated);
    });
  });
}
