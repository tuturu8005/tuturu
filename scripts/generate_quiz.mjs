import fs from 'node:fs';
import path from 'node:path';

const API_KEY = process.env.GEMINI_API_KEY;
if (!API_KEY) {
  console.error('❌ GEMINI_API_KEY 시크릿이 설정되지 않았습니다.');
  process.exit(1);
}

const QUESTIONS_PATH = path.resolve(process.cwd(), 'game2/questions.json');
const MAX_QUESTIONS = 5000;
const BATCH_SIZE = Math.min(40, Math.max(5, Number(process.env.BATCH_SIZE) || 30));
const PREFERRED_MODELS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];

function normalizeAnswer(str) {
  return String(str || '')
    .trim()
    .toLowerCase()
    .replace(/[\s\-_.,!?'"()\[\]]+/g, '');
}

function loadExistingQuestions() {
  if (!fs.existsSync(QUESTIONS_PATH)) {
    fs.mkdirSync(path.dirname(QUESTIONS_PATH), { recursive: true });
    return [];
  }
  const raw = fs.readFileSync(QUESTIONS_PATH, 'utf8').trim();
  if (!raw) return [];
  const parsed = JSON.parse(raw);
  return Array.isArray(parsed) ? parsed : [];
}

function extractJsonArray(text) {
  const cleaned = String(text || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const direct = JSON.parse(cleaned);
    if (Array.isArray(direct)) return direct;
    if (Array.isArray(direct?.questions)) return direct.questions;
  } catch {}

  const start = cleaned.indexOf('[');
  const end = cleaned.lastIndexOf(']');
  if (start !== -1 && end > start) {
    const sliced = JSON.parse(cleaned.slice(start, end + 1));
    if (Array.isArray(sliced)) return sliced;
  }
  throw new Error('JSON 배열 파싱 실패');
}

async function discoverFlashModels() {
  const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(API_KEY)}`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const data = await res.json();
  const models = Array.isArray(data?.models) ? data.models : [];
  return models
    .filter(m =>
      Array.isArray(m.supportedGenerationMethods) &&
      m.supportedGenerationMethods.includes('generateContent') &&
      /gemini/i.test(m.name) &&
      /flash/i.test(m.name) &&
      !/(image|audio|tts|embedding|vision|live)/i.test(m.name)
    )
    .map(m => m.name.replace(/^models\//, ''))
    .reverse();
}

let cachedWorkingModel = null;

async function callGeminiJson(prompt, temperature = 0.85) {
  const candidates = cachedWorkingModel
    ? [cachedWorkingModel, ...PREFERRED_MODELS.filter(m => m !== cachedWorkingModel)]
    : [...PREFERRED_MODELS];

  const tried = new Set();
  let lastError = null;

  async function tryModel(modelName) {
    if (tried.has(modelName)) return null;
    tried.add(modelName);

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(API_KEY)}`;
    const body = {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature,
        responseMimeType: 'application/json'
      }
    };

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      lastError = new Error(`[${modelName}] HTTP ${res.status}: ${errText.slice(0, 200)}`);
      console.warn(`⚠️ ${lastError.message}`);
      return null;
    }

    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    if (!text) {
      lastError = new Error(`[${modelName}] 빈 응답 반환`);
      return null;
    }

    const arr = extractJsonArray(text);
    cachedWorkingModel = modelName;
    return arr;
  }

  for (const m of candidates) {
    try {
      const result = await tryModel(m);
      if (result) return result;
    } catch (err) {
      lastError = err;
      console.warn(`⚠️ [${m}] 파싱/호출 오류: ${err.message}`);
    }
  }

  const discovered = await discoverFlashModels();
  for (const m of discovered) {
    try {
      const result = await tryModel(m);
      if (result) return result;
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error('Gemini API 호출 실패');
}

function pickSampledAvoidList(existing, maxCount = 600) {
  const answers = existing.map(q => q.ans).filter(Boolean);
  if (answers.length <= maxCount) return answers;
  const recent = answers.slice(-300);
  const older = answers.slice(0, -300);
  for (let i = older.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [older[i], older[j]] = [older[j], older[i]];
  }
  return [...recent, ...older.slice(0, maxCount - recent.length)];
}

function buildGenerationPrompt(requestCount, avoidAnswers) {
  const avoidStr = avoidAnswers.length > 0 ? avoidAnswers.join(', ') : '(없음)';
  return `당신은 '스타크래프트 상식퀴즈 유즈맵'과 '스타 골든벨' 감성의 한국어 단답 상식 퀴즈 전문 출제 작가입니다.
아래 규칙을 100% 지켜 새로운 한국어 상식 퀴즈 ${requestCount}문제를 JSON 배열로 생성하세요.

[핵심 출제 기준표]
1. 분야 믹스 (교과서 문제에만 절대 치우치지 말 것!):
   - 생활상식, 음식/요리, 스포츠, 영화/음악/대중문화, 동물/생물, 속담/사자성어/관용구, 어원/우리말, 역사(한국사/세계사), 과학/인체/우주, 세계지리/여행, IT/경제/잡학을 골고루 섞으세요.
   - 같은 분야가 4문제를 넘지 않게 분산하세요.
2. 난이도 믹스 (매운맛 포함!):
   - 쉬움(손풀기 대중 상식): 약 25%
   - 보통(성인 교양, 알 듯 말 듯한 상식): 약 45%
   - 어려움(매운맛 — 성인 여럿이 모여도 "아 이거 뭐였지?!" 하며 초성 힌트를 기다리게 만드는 진짜 상식): 약 25%
   - 넌센스(양념): 전체 중 정확히 1~2문제만 포함하고, cat을 반드시 "넌센스"로 표기하세요.
3. 4초 모바일 단답 규격:
   - 정답(ans)은 4초 안에 스마트폰으로 입력할 수 있도록 순수 한글 1~5글자(띄어쓰기 없이) 위주로 출제하세요.
   - 영어 스펠링 정답, 4자리 연도 숫자 정답, 긴 문장 정답, 시기에 따라 변하는 최신 정치/연예 가십, 논란의 여지가 있는 문제는 금지합니다.
   - 정답이 2개 이상으로 해석될 수 있는 애매한 질문은 금지합니다.
4. 유사답안(aliases):
   - 정답 본인(ans)을 반드시 포함하고, 유저가 흔히 칠 만한 줄임말·호칭·동의어(예: "이순신" -> ["이순신","이순신장군","충무공"])를 빠짐없이 넣으세요.
5. 중복 금지:
   - 아래 이미 출제된 정답 단어들은 절대 다시 정답으로 쓰지 마세요:
   ${avoidStr}

[출력 JSON 형식 — 설명 텍스트 없이 순수 JSON 배열만 출력]
[
  {
    "cat": "분야(2~5글자)",
    "q": "명확하고 재미있는 질문 문장",
    "ans": "정답(1~5글자)",
    "aliases": ["정답", "유사답안1"]
  }
]`;
}

function buildFactCheckPrompt(candidates) {
  return `당신은 매우 까다로운 한국어 상식 퀴즈 팩트체커(검수자)입니다.
아래 후보 퀴즈 JSON 배열을 하나씩 엄격하게 검수하고, 통과한 문제만 정제해서 JSON 배열로 반환하세요.

[검수 탈락 기준 — 하나라도 해당하면 반드시 삭제]
1. 사실(팩트)이 틀렸거나 애매한 문제
2. 질문만 보고 정답이 2개 이상 떠오를 수 있는 문제 (예: 특정 단서가 부족한 질문)
3. 정답(ans)이 6글자를 넘거나 영어 스펠링/긴 문장인 문제
4. 질문 안에 정답 단어가 그대로 노출된 문제
5. 재미없거나 너무 마이너한 전공 암기식 문제
6. cat이 "넌센스"인 문제가 2개를 초과하면 초과분은 삭제

[보강 작업]
- 통과한 문제는 오타를 다듬고, 유저가 억울하게 오답 처리되지 않도록 aliases(유사답안·줄임말·호칭)를 꼼꼼히 보강하세요.
- 출력 형식은 입력과 동일한 JSON 배열([{ "cat", "q", "ans", "aliases" }])만 반환하세요.

[검수할 후보 목록]
${JSON.stringify(candidates, null, 2)}`;
}

async function main() {
  const existing = loadExistingQuestions();
  console.log(`📚 현재 보유 문제 수: ${existing.length} / ${MAX_QUESTIONS}`);

  if (existing.length >= MAX_QUESTIONS) {
    console.log(`✅ 목표 상한(${MAX_QUESTIONS}문제)에 도달하여 자동 생성을 종료합니다.`);
    return;
  }

  const remaining = MAX_QUESTIONS - existing.length;
  const targetAdd = Math.min(BATCH_SIZE, remaining);
  const requestCount = Math.min(42, targetAdd + 8);

  const existingAnsSet = new Set(existing.map(item => normalizeAnswer(item.ans)));
  const existingQSet = new Set(existing.map(item => normalizeAnswer(item.q)));

  console.log(`🚀 1차 문제 생성 요청 (${requestCount}문제 후보 생성 중...)`);
  const avoidList = pickSampledAvoidList(existing, 600);
  const rawCandidates = await callGeminiJson(buildGenerationPrompt(requestCount, avoidList), 0.9);
  console.log(`📝 1차 생성 완료: ${rawCandidates.length}개`);

  console.log(`🔍 2차 AI 교차 팩트체크 검수 중...`);
  const verified = await callGeminiJson(buildFactCheckPrompt(rawCandidates), 0.2);
  console.log(`✅ 2차 검수 통과: ${verified.length}개`);

  let maxIdNum = 0;
  for (const item of existing) {
    const m = String(item.id || '').match(/(\d+)$/);
    if (m) maxIdNum = Math.max(maxIdNum, Number(m[1]));
  }

  const added = [];
  let nonsenseCount = 0;

  for (const item of verified) {
    if (added.length >= targetAdd) break;
    if (!item || typeof item.q !== 'string' || typeof item.ans !== 'string') continue;

    const cat = String(item.cat || '상식').trim().slice(0, 8) || '상식';
    const q = item.q.trim();
    const ans = item.ans.trim().replace(/\s+/g, '');

    if (!q || !ans || q.length < 8 || ans.length < 1 || ans.length > 6) continue;
    if (cat === '넌센스') {
      if (nonsenseCount >= 2) continue;
      nonsenseCount += 1;
    }

    const normAns = normalizeAnswer(ans);
    const normQ = normalizeAnswer(q);
    if (!normAns || existingAnsSet.has(normAns) || existingQSet.has(normQ)) continue;

    const rawAliases = Array.isArray(item.aliases) ? item.aliases : [];
    const aliases = [...new Set([ans, ...rawAliases.map(a => String(a || '').trim()).filter(a => a && a.length <= 12)])];

    existingAnsSet.add(normAns);
    existingQSet.add(normQ);

    maxIdNum += 1;
    added.push({
      id: `q_${String(maxIdNum).padStart(4, '0')}`,
      cat,
      q,
      ans,
      aliases
    });
  }

  if (added.length === 0) {
    console.warn('⚠️ 검수 및 중복 제거 후 추가할 유효 문제가 0개였습니다.');
    return;
  }

  const nextAll = [...existing, ...added];
  fs.writeFileSync(QUESTIONS_PATH, JSON.stringify(nextAll, null, 2) + '\n', 'utf8');
  console.log(`🎉 완료! 신규 ${added.length}문제 추가 (넌센스 ${nonsenseCount}개 포함) → 총 ${nextAll.length}문제 (사용 모델: ${cachedWorkingModel})`);
}

main().catch(err => {
  console.error('❌ 자동 수급 실행 실패:', err);
  process.exit(1);
});
