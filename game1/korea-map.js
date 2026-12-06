import { rtdb } from "./firebase-config.js";
import { ref, onValue } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { getSeaEnvironment } from "./environment.js";
import { getSunInfo } from "./sword-data.js";
import { showAlert } from "./patch-notes.js";

const $ = (id) => document.getElementById(id);

export function initKoreaMap(onEnterSea) {
  const wrap = $("korea-map-box");
  let westCount = 0;
  let eastCount = 0;
  let selectedRegion = "west";

  wrap.innerHTML = `
    <svg class="map-svg" viewBox="0 0 260 340" aria-label="대한민국 지도">
      <defs>
        <linearGradient id="landG" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#34d399"/><stop offset="100%" stop-color="#059669"/>
        </linearGradient>
      </defs>
      <path d="M92,36 L146,28 L178,58 L194,112 L212,164 L204,218 L174,254 L132,262 L92,268 L74,240 L76,196 L64,158 L78,120 L68,84 Z"
            fill="url(#landG)" stroke="#a7f3d0" stroke-width="3" stroke-linejoin="round"/>
      <ellipse cx="96" cy="306" rx="26" ry="12" fill="url(#landG)" stroke="#a7f3d0" stroke-width="2.5"/>
      <text x="135" y="148" fill="#ecfdf5" font-size="14" font-weight="800" text-anchor="middle" opacity="0.85">대한민국</text>
    </svg>

    <button id="pin-west" class="srv-pin open" style="left:25%; top:46%;">
      <span>🌊 서해안 서버</span>
      <small id="pin-west-cnt">접속 0명 · OPEN</small>
    </button>
    <button id="pin-east" class="srv-pin open" style="left:78%; top:41%;border-color:rgba(56,189,248,0.85);box-shadow:0 0 14px rgba(14,165,233,0.45);">
      <span>🌅 동해안 서버</span>
      <small id="pin-east-cnt">접속 0명 · NEW</small>
    </button>
    <button id="pin-south" class="srv-pin soon" style="left:58%; top:79%;">
      <span>🏝️ 남해안 서버</span>
      <small>추후 오픈</small>
    </button>
  `;

  const syncModalOnline = () => {
    if (!$("server-modal").classList.contains("hidden")) {
      const cnt = selectedRegion === "east" ? eastCount : westCount;
      $("modal-online").textContent = `${cnt}명 접속중`;
    }
  };

  onValue(ref(rtdb, "rooms/west_sea/players"), (snap) => {
    westCount = snap.exists() ? Object.keys(snap.val()).length : 0;
    const cntEl = $("pin-west-cnt");
    if (cntEl) cntEl.textContent = `접속 ${westCount}명 · OPEN`;
    syncModalOnline();
  });

  onValue(ref(rtdb, "rooms/east_sea/players"), (snap) => {
    eastCount = snap.exists() ? Object.keys(snap.val()).length : 0;
    const cntEl = $("pin-east-cnt");
    if (cntEl) cntEl.textContent = `접속 ${eastCount}명 · NEW`;
    syncModalOnline();
  });

  const openRegionModal = (region) => {
    selectedRegion = region;
    const env = getSeaEnvironment();
    const sun = getSunInfo(new Date(), region);
    if (region === "east") {
      $("modal-srv-title").textContent = "🌅 동해안 서버 (강릉·추암 촛대바위)";
      $("modal-online").textContent = `${eastCount}명 접속중`;
      $("modal-tide").textContent = `에메랄드 심해 해류 (${env.timeLabel})`;
      $("modal-sunrise").textContent = `${sun.sunrise} KST (동해 해돋이)`;
      $("modal-sunset").textContent = `${sun.sunset} KST`;
      $("modal-dday").textContent = "🧱 방파제 · 🏖️ 모래해변 · ⛰️ 촛대바위 · ❄️ 백야의 빙해구";
    } else {
      $("modal-srv-title").textContent = "🌊 서해안 서버 (만리포 방파제)";
      $("modal-online").textContent = `${westCount}명 접속중`;
      $("modal-tide").textContent = `${env.tideName} (${env.timeLabel})`;
      $("modal-sunrise").textContent = `${sun.sunrise} KST`;
      $("modal-sunset").textContent = `${sun.sunset} KST`;
      $("modal-dday").textContent = sun.dday === 0
        ? "🎉 오늘은 1월 1일! 다 같이 새해 해돋이 보는 날!"
        : `🌅 1월 1일 새해 해돋이까지 D-${sun.dday} (예정 07:48)`;
    }
    $("server-modal").classList.remove("hidden");
  };

  $("pin-west").onclick = () => openRegionModal("west");
  $("pin-east").onclick = () => openRegionModal("east");
  $("pin-south").onclick = () => showAlert("🏝️ 남해안 서버", "남해안 서버는 추후 오픈 예정입니다!\n지금은 서해안·동해안 서버를 이용해 주세요.");
  $("btn-close-modal").onclick = () => $("server-modal").classList.add("hidden");
  $("btn-enter-sea").onclick = () => {
    $("server-modal").classList.add("hidden");
    onEnterSea(selectedRegion);
  };
}
