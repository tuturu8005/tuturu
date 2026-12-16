export function getSavedGeminiKey() {
  try { return sessionStorage.getItem("deadlock_gemini_key") || ""; } catch (_) { return ""; }
}

export function setSavedGeminiKey(key) {
  try {
    const k = String(key || "").trim();
    if (k) sessionStorage.setItem("deadlock_gemini_key", k);
    else sessionStorage.removeItem("deadlock_gemini_key");
  } catch (_) {}
}

// 1) 무료 내장 한국어 지능형 추궁·모순 판정 엔진 (API 키 없이 100% 작동!)
function generateLocalReply(suspect, question, caseData, discoveredIds, vrUnlocked) {
  const q = String(question || "").toLowerCase();
  const hasWeapon = discoveredIds.has("clue_weapon");
  const hasTime = discoveredIds.has("clue_bath_item");
  const hasMotive = discoveredIds.has("clue_safe_doc");
  const isC = suspect.isCulprit;

  let bpmDelta = 0;
  let reply = "";

  // VR 녹화 들이대기
  if (q.includes("vr") || q.includes("녹화") || q.includes("zed") || q.includes("카메라") || q.includes("영상")) {
    if (!vrUnlocked) {
      reply = "ZED-M 녹화? 아직 ROS2 터미널도 못 풀었으면서 무슨 근거로 날 의심해?";
      bpmDelta = isC ? 8 : 2;
    } else if (isC) {
      bpmDelta = 38;
      suspect.corneredLevel = Math.max(suspect.corneredLevel, 2);
      reply = `...잠깐, ${caseData.crimeTime.label}에 내 실루엣이 찍혔다고?! 그건 조명 반사 착시야! 난 진짜 ${suspect.innocentLocShort}에... 아, 아니, 잠깐만 확인하러 지나갔을 뿐이라고!`;
    } else {
      bpmDelta = -4;
      reply = `좋아, ZED-M 녹화 봤으면 알잖아! ${caseData.crimeTime.label} 전후로 난 분명 ${suspect.innocentLocShort} 쪽에 있었어. 다른 사람 동선을 다시 봐.`;
    }
  }
  // 흉기/물증 추궁
  else if (q.includes("흉기") || q.includes("물증") || q.includes("수법") || q.includes("증거") || q.includes("토크") || q.includes("감전") || q.includes("와인") || q.includes("코드") || q.includes("소지품")) {
    if (!hasWeapon) {
      reply = "흉기가 뭔지도 아직 못 찾은 모양이네. 현장을 먼저 제대로 조사하고 와.";
      bpmDelta = isC ? 6 : 0;
    } else if (isC) {
      bpmDelta = 32;
      suspect.corneredLevel = Math.max(suspect.corneredLevel, 1);
      reply = `...${suspect.personalItem} 파편이 거기 떨어져 있었다고?! 그건 야근 중에 흘린 거야! '${caseData.method.name}' 같은 끔찍한 짓을 내가 왜 해!`;
    } else {
      bpmDelta = 4;
      reply = `'${caseData.method.name}'이라니 소름 돋네... 근데 현장에 떨어진 게 '${caseData.culprit.personalItem}' 쪽이라면, 평소에 그걸 들고 다니는 사람이 누구인지 생각해 봐.`;
    }
  }
  // 동기/금고 추궁
  else if (q.includes("동기") || q.includes("금고") || q.includes("서류") || q.includes("유출") || q.includes("횡령") || q.includes("특허") || q.includes("사고")) {
    if (!hasMotive) {
      reply = "김도진 수석과 사이가 썩 좋진 않았지만 살인할 이유까진 없어. 동쪽 대리석 금고라도 열어본 거야?";
      bpmDelta = isC ? 12 : 3;
    } else if (isC) {
      bpmDelta = 36;
      suspect.corneredLevel = Math.max(suspect.corneredLevel, 2);
      reply = `...그 서류를 어떻게 꺼냈어?! 금고 비번은 수석님만 알았는데... 아니, '${caseData.motive.name}' 건은 오해야! 날 몰아붙이려고 조작한 거라고!`;
    } else {
      bpmDelta = 2;
      reply = `금고에서 '${caseData.motive.name}' 서류가 나왔다면 게임 끝난 거 아니야? 그 서류에 이름이 적힌 사람이 제일 유력하잖아.`;
    }
  }
  // 알리바이 / 시각 추궁
  else if (q.includes("알리바이") || q.includes("어디") || q.includes("시각") || q.includes("시간") || q.includes("몇시") || q.includes(caseData.crimeTime.label)) {
    if (isC) {
      bpmDelta = hasTime ? 22 : 10;
      reply = `${suspect.alibi} ...왜 그렇게 쳐다봐? ${hasTime ? `시계가 ${caseData.crimeTime.label}에 멈췄다 해도` : "그 시각에"} 난 거기 없었다니까!`;
    } else {
      bpmDelta = 0;
      reply = `${suspect.alibi} 혹시 다른 사람들 중에 ${caseData.crimeTime.label} 행적이 꼬이는 사람 없어?`;
    }
  }
  // 기타 자유 질문
  else {
    if (isC) {
      bpmDelta = 11;
      reply = `무슨 말을 하고 싶은 거야? 난 ${suspect.role}로서 야근만 했을 뿐이야. 증거도 없이 떠보지 마. (어깨가 미세하게 떨린다)`;
    } else {
      bpmDelta = 2;
      reply = `난 ${suspect.role} ${suspect.name}이야. 지금 데드락이 걸려서 다들 갇혔잖아. 메인룸 책상 ROS2 터미널이랑 대리석 금고, 욕실 단서부터 빨리 확인해 봐.`;
    }
  }

  suspect.bpm = Math.max(68, Math.min(176, suspect.bpm + bpmDelta));
  return { reply, bpm: suspect.bpm, bpmDelta, poweredByAi: false };
}

// 2) 선택형 실시간 Gemini AI 자유 심문 (유저가 설정에 본인 API 키를 넣었을 때만 호출!)
export async function interrogateSuspect(suspect, question, caseData, discoveredIds, vrUnlocked) {
  const apiKey = getSavedGeminiKey();
  if (!apiKey) {
    return generateLocalReply(suspect, question, caseData, discoveredIds, vrUnlocked);
  }

  const foundList = caseData.clues.filter((c) => discoveredIds.has(c.id)).map((c) => `- ${c.title}: ${c.summary}`).join("\n");
  const systemPrompt = [
    `너는 롯데호텔 서울 3416호 밀실 살인사건 머더미스터리 게임의 용의자 '${suspect.name}'(${suspect.role})다.`,
    `성격: ${suspect.trait}. 개인 소지품: ${suspect.personalItem}.`,
    `사건 진실(플레이어에게 직접 자백 금지): 진범=${caseData.culprit.name}, 수법=${caseData.method.name}, 동기=${caseData.motive.name}, 범행시각=${caseData.crimeTime.label}.`,
    `너는 진범인가?: ${suspect.isCulprit ? "예(진범! 들키지 않으려 거짓말하되, 결정적 증거/VR 녹화를 들이대면 당황하며 말이 꼬임)" : "아니오(무죄! 자기 알리바이를 말하며 수사에 협조함)"}.`,
    `너의 알리바이 주장: ${suspect.alibi}`,
    `플레이어가 현재 확보한 증거:\n${foundList || "(아직 없음)"}\nVR 녹화 확보 여부: ${vrUnlocked ? "확보함" : "미확보"}`,
    `반드시 한국어로 2~3문장 이내의 몰입감 있는 반말/구어체 대사로 답하고, 맨 끝에 [BPM:+숫자] (예: [BPM:+25] 또는 [BPM:+0])를 붙여라.`
  ].join("\n");

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: `${systemPrompt}\n\n플레이어 질문: "${question}"` }] }],
        generationConfig: { temperature: 0.82, maxOutputTokens: 220 }
      })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    let txt = json?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    let delta = suspect.isCulprit ? 10 : 2;
    const m = txt.match(/\[BPM:([+-]?\d+)\]/i);
    if (m) {
      delta = Math.max(-10, Math.min(40, Number(m[1]) || 0));
      txt = txt.replace(m[0], "").trim();
    }
    if (!txt) throw new Error("Empty AI reply");
    suspect.bpm = Math.max(68, Math.min(176, suspect.bpm + delta));
    return { reply: txt, bpm: suspect.bpm, bpmDelta: delta, poweredByAi: true };
  } catch (_) {
    // 키 오류·네트워크 실패 시 자동으로 내장 한국어 추궁 엔진으로 무중단 폴백!
    return generateLocalReply(suspect, question, caseData, discoveredIds, vrUnlocked);
  }
}
