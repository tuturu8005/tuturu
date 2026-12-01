// 현실 시간, 계절, 서해안 밀물/썰물(조석 주기) 계산 모듈

export function getSeaEnvironment() {
  const now = new Date();
  const month = now.getMonth() + 1; // 1 ~ 12월
  const hour = now.getHours() + now.getMinutes() / 60;

  // 1. 계절 판별
  let season = "겨울";
  if (month >= 3 && month <= 5) season = "봄";
  else if (month >= 6 && month <= 8) season = "여름";
  else if (month >= 9 && month <= 11) season = "가을";

  // 2. 현실 시간대별 하늘 & 바다 테마
  let timeLabel = "낮";
  let skyGradient = "linear-gradient(180deg, #38bdf8 0%, #bae6fd 65%, #e0f2fe 100%)";
  let isNight = false;

  if (hour >= 5 && hour < 7.5) {
    timeLabel = "새벽 여명";
    skyGradient = "linear-gradient(180deg, #1e1b4b 0%, #6366f1 55%, #fda4af 100%)";
  } else if (hour >= 16.5 && hour < 19) {
    timeLabel = "서해 노을";
    skyGradient = "linear-gradient(180deg, #312e81 0%, #db2777 45%, #fb923c 85%, #fde047 100%)";
  } else if (hour >= 19 || hour < 5) {
    timeLabel = "밤바다";
    skyGradient = "linear-gradient(180deg, #020617 0%, #0f172a 60%, #1e293b 100%)";
    isNight = true;
  }

  // 3. 실제 조석 주기(12시간 25분 = 44,700초) 기반 밀물/썰물 계산
  const tidalPeriodMs = 44700 * 1000;
  const phase = ((now.getTime() % tidalPeriodMs) / tidalPeriodMs) * Math.PI * 2;
  // tideLevel: 0.0 (완전 썰물/간조) ~ 1.0 (완전 밀물/만조)
  const tideLevel = (Math.sin(phase) + 1) / 2;
  const tideRate = Math.cos(phase); // 양수면 밀물 진행 중, 음수면 썰물 진행 중

  let tideName = "중물";
  if (tideLevel >= 0.65) tideName = "밀물(만조)";
  else if (tideLevel <= 0.35) tideName = "썰물(간조)";
  else tideName = tideRate >= 0 ? "밀물 들어오는 중" : "썰물 빠지는 중";

  return {
    dateText: `${month}월 ${now.getDate()}일`,
    season,
    timeLabel,
    skyGradient,
    isNight,
    tideLevel,
    tideName,
    isHighTide: tideLevel >= 0.5
  };
}
