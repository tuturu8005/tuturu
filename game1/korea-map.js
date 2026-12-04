import { rtdb } from "./firebase-config.js";
import { ref, onValue } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { getSeaEnvironment } from "./environment.js";
import { getSunInfo } from "./sword-data.js";

const $ = (id) => document.getElementById(id);

export function initKoreaMap(onEnterWestSea) {
  const wrap = $("korea-map-box");
  let westCount = 0;

  wrap.innerHTML = `
    <svg class="map-svg" viewBox="0 0 260 340" aria-label="대한민국 지도">
      <defs>
        <linearGradient id="landG" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#34d399"/><stop offset="100%" stop-color="#059669"/>
        </linearGradient>
      </defs>
      <!-- 한반도 남한 실루엣 & 제주도 -->
      <path d="M92,36 L146,28 L178,58 L194,112 L212,164 L204,218 L174,254 L132,262 L92,268 L74,240 L76,196 L64,158 L78,120 L68,84 Z"
            fill="url(#landG)" stroke="#a7f3d0" stroke-width="3" stroke-linejoin="round"/>
      <ellipse cx="96" cy="306" rx="26" ry="12" fill="url(#landG)" stroke="#a7f3d0" stroke-width="2.5"/>
      <text x="135" y="148" fill="#ecfdf5" font-size="14" font-weight="800" text-anchor="middle" opacity="0.85">대한민국</text>
    </svg>

    <button id="pin-west" class="srv-pin open" style="left:25%; top:46%;">
      <span>🌊 서해안 서버</span>
      <small id="pin-west-cnt">접속 0명 · OPEN</small>
    </button>
    <button id="pin-east" class="srv-pin soon" style="left:78%; top:41%;">
      <span>🌅 동해안 서버</span>
      <small>추후 오픈</small>
    </button>
    <button id="pin-south" class="srv-pin soon" style="left:58%; top:79%;">
      <span>🏝️ 남해안 서버</span>
      <small>추후 오픈</small>
    </button>
  `;

  // 서해안 실시간 접속자 수 구독 (RTDB)
  onValue(ref(rtdb, "rooms/west_sea/players"), (snap) => {
    westCount = snap.exists() ? Object.keys(snap.val()).length : 0;
    const cntEl = $("pin-west-cnt");
    if (cntEl) cntEl.textContent = `접속 ${westCount}명 · OPEN`;
    if (!$("server-modal").classList.contains("hidden")) {
      $("modal-online").textContent = `${westCount}명 접속중`;
    }
  });

  $("pin-west").onclick = () => {
    const env = getSeaEnvironment();
    const sun = getSunInfo(new Date());
    $("modal-srv-title").textContent = "🌊 서해안 서버 (만리포 방파제)";
    $("modal-online").textContent = `${westCount}명 접속중`;
    $("modal-tide").textContent = `${env.tideName} (${env.timeLabel})`;
    $("modal-sunrise").textContent = `${sun.sunrise} KST`;
    $("modal-sunset").textContent = `${sun.sunset} KST`;
    $("modal-dday").textContent = sun.dday === 0
      ? "🎉 오늘은 1월 1일! 다 같이 새해 해돋이 보는 날!"
      : `🌅 1월 1일 새해 해돋이까지 D-${sun.dday} (예정 07:48)`;
    $("server-modal").classList.remove("hidden");
  };

  const soonAlert = (name) => alert(`${name} 서버는 추후 오픈 예정입니다! 지금은 서해안 서버로 입장해 주세요.`);
  $("pin-east").onclick = () => soonAlert("동해안");
  $("pin-south").onclick = () => soonAlert("남해안");
  $("btn-close-modal").onclick = () => $("server-modal").classList.add("hidden");
  $("btn-enter-sea").onclick = () => {
    $("server-modal").classList.add("hidden");
    onEnterWestSea();
  };
}
