import fs from 'node:fs';
import path from 'node:path';

const API_KEY = process.env.GEMINI_API_KEY;
if (!API_KEY) {
  console.error('❌ GEMINI_API_KEY 시크릿이 설정되지 않았습니다.');
  process.exit(1);
}

const QUESTIONS_PATH = path.resolve(process.cwd(), 'game2/questions.json');
const OX_QUESTIONS_PATH = path.resolve(process.cwd(), 'game2/ox_questions.json');
const MAX_QUESTIONS = 5000;
const BATCH_SIZE = Math.min(40, Math.max(5, Number(process.env.BATCH_SIZE) || 30));
const PREFERRED_MODELS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];

const sleep = ms => new Promise(r => setTimeout(r, ms));

function normalizeAnswer(str) {
  return String(str || '')
    .trim()
    .toLowerCase()
    .replace(/[\s\-_.,!?'"()\[\]]+/g, '');
}

function loadJsonArray(filePath) {
  if (!fs.existsSync(filePath)) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    return [];
  }
  const raw = fs.readFileSync(filePath, 'utf8').trim();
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

    for (let attempt = 1; attempt <= 2; attempt++) {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      if (res.status === 429 || res.status === 503) {
        console.warn(`⏳ [${modelName}] HTTP ${res.status} 일시 제한 — 5초 대기 후 재시도 (${attempt}/2)`);
        await sleep(5000);
        continue;
      }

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
    return null;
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

function pickSampledList(items, mapper, maxCount = 500) {
  const mapped = items.map(mapper).filter(Boolean);
  if (mapped.length <= maxCount) return mapped;
  const recent = mapped.slice(-250);
  const older = mapped.slice(0, -250);
  for (let i = older.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [older[i], older[j]] = [older[j], older[i]];
  }
  return [...recent, ...older.slice(0, maxCount - recent.length)];
}

function buildShortGenerationPrompt(requestCount, avoidAnswers) {
  const avoidStr = avoidAnswers.length > 0 ? avoidAnswers.join(', ') : '(없음)';
  return `당신은 '스타크래프트 상식퀴즈 유즈맵'과 '스타 골든벨' 감성의 한국어 단답 상식 퀴즈 전문 출제 작가입니다.
아래 규칙을 100% 지켜 새로운 한국어 단답 상식 퀴즈 ${requestCount}문제를 JSON 배열로 생성하세요.

[핵심 출제 기준표 — 스포츠/음식 편중 엄격 금지!]
1. 분야 믹스:
   - [강력 제한] '스포츠'와 '음식/요리' 분야는 이미 과도하게 많으므로, 이번 세트에서 스포츠는 최대 1문제, 음식/요리는 최대 1문제까지만 출제하세요(0문제여도 좋음).
   - 대신 역사(한국사/세계사), 과학/인체/우주, 영화/음악/대중문화, 동물/생물, 속담/사자성어/관용구, 어원/우리말, 세계지리/여행, 생활상식, IT/경제/잡학을 골고루 섞으세요(각 분야 최대 3문제).
   - 넌센스 퀴즈는 전체 중 정확히 2~3문제를 포함하고, cat을 반드시 "넌센스"로 표기하세요.
2. 난이도 믹스:
   - 쉬움(손풀기 대중 상식): 약 25%
   - 보통(성인 교양, 알 듯 말 듯한 상식): 약 45%
   - 어려움(매운맛 — 초성 힌트를 기다리게 만드는 진짜 상식): 약 25%
   - 넌센스: 2~3문제
3. 4초 모바일 단답 규격:
   - 정답(ans)은 순수 한글 1~5글자(띄어쓰기 없이) 위주로 출제하세요.
   - 영어 스펠링 정답, 4자리 연도 숫자 정답, 긴 문장 정답, 최신 정치/연예 가십은 금지합니다.
4. 유사답안(aliases):
   - 정답 본인(ans)을 반드시 포함하고, 줄임말·호칭·동의어를 빠짐없이 넣으세요.
5. 중복 금지:
   - 아래 이미 출제된 정답 단어들은 절대 다시 정답으로 쓰지 마세요:
   ${avoidStr}

[출력 JSON 형식 — 순수 JSON 배열만 출력]
[
  {
    "cat": "분야(2~5글자)",
    "q": "명확하고 재미있는 질문 문장",
    "ans": "정답(1~5글자)",
    "aliases": ["정답", "유사답안1"]
  }
]`;
}

function buildShortFactCheckPrompt(candidates) {
  return `당신은 까다로운 한국어 상식 퀴즈 팩트체커입니다.
아래 후보 주관식 퀴즈 JSON 배열을 검수하고, 통과한 문제만 정제해서 JSON 배열로 반환하세요.

[검수 기준]
1. 팩트가 틀렸거나 애매한 문제, 정답이 2개 이상 떠오를 수 있는 문제는 삭제
2. 정답(ans)이 6글자를 넘거나 질문 안에 정답이 노출된 문제는 삭제
3. '스포츠'와 '음식/요리' 분야는 각각 최대 1문제만 남기고 초과분 삭제
4. '넌센스' 분야가 3문제를 초과하면 초과분 삭제
5. 통과한 문제는 aliases(유사답안)를 보강하여 [{ "cat", "q", "ans", "aliases" }] 형식으로만 반환

[검수할 후보 목록]
${JSON.stringify(candidates, null, 2)}`;
}

function buildOxGenerationPrompt(requestCount, avoidOxTopics, avoidShortAnswers) {
  const oxStr = avoidOxTopics.length > 0 ? avoidOxTopics.join(' / ') : '(없음)';
  const shortStr = avoidShortAnswers.length > 0 ? avoidShortAnswers.join(', ') : '(없음)';
  return `당신은 모바일 멀티플레이 3D OX 서바이벌 퀴즈 작가입니다.
주관식 퀴즈와 소재가 겹치지 않는 참신하고 재미있는 한국어 OX 상식 퀴즈 ${requestCount}문제를 JSON 배열로 생성하세요.

[OX 출제 규칙]
1. 문장 끝은 "~이다.", "~한다." 형태의 명확한 평서문으로 작성하고, 정답(ans)은 반드시 "O" 또는 "X"만 사용하세요.
2. O 정답과 X 정답 비율을 약 50% : 50%로 균형 있게 맞추세요.
3. 스포츠·음식 문제는 각각 최대 1문제 이하로 제한하고, 과학, 동물, 인체, 역사, 세계지리, 생활상식, 우리말/맞춤법, 문화, 우주, IT 분야를 골고루 섞으세요.
4. 사람들이 흔히 착각하는 의외의 상식이나 헷갈리는 맞춤법·과학 팩트를 많이 넣어 고민하게 만드세요.
5. exp에는 35자 이내의 짧고 명쾌한 한 줄 해설을 적으세요.
6. 중복 금지:
   - 아래 기존 OX 문제와 동일한 소재는 피하세요:
   ${oxStr}
   - 아래 주관식 정답 키워드를 그대로 우려먹지 마세요:
   ${shortStr}

[출력 JSON 형식 — 순수 JSON 배열만 출력]
[
  {
    "cat": "분야(2~5글자)",
    "q": "명확한 OX 진술 문장",
    "ans": "O",
    "exp": "짧은 한 줄 해설"
  }
]`;
}

function buildOxFactCheckPrompt(candidates) {
  return `당신은 엄격한 한국어 OX 퀴즈 팩트체커입니다.
아래 OX 후보 목록을 검수해 사실이 확실하고 논란의 여지가 없는 문제만 남기세요.

[검수 기준]
1. 과학적·역사적·어문학적 사실이 틀렸거나 조건에 따라 O/X가 둘 다 될 수 있는 애매한 문제는 삭제
2. ans는 반드시 대문자 "O" 또는 "X"만 허용
3. exp(한 줄 해설)가 틀렸으면 정확하게 수정
4. [{ "cat", "q", "ans", "exp" }] 형식의 순수 JSON 배열만 반환

[검수할 후보 목록]
${JSON.stringify(candidates, null, 2)}`;
}

async function generateShortBatch(existingShort) {
  console.log(`📚 [주관식] 현재 보유: ${existingShort.length} / ${MAX_QUESTIONS}`);
  if (existingShort.length >= MAX_QUESTIONS) return existingShort;

  const remaining = MAX_QUESTIONS - existingShort.length;
  const targetAdd = Math.min(BATCH_SIZE, remaining);
  const requestCount = Math.min(42, targetAdd + 8);

  const existingAnsSet = new Set(existingShort.map(item => normalizeAnswer(item.ans)));
  const existingQSet = new Set(existingShort.map(item => normalizeAnswer(item.q)));
  const avoidList = pickSampledList(existingShort, q => q.ans, 550);

  console.log(`🚀 [주관식] 1차 생성 (${requestCount}개 요청)...`);
  const raw = await callGeminiJson(buildShortGenerationPrompt(requestCount, avoidList), 0.9);
  await sleep(3000);

  console.log(`🔍 [주관식] 2차 팩트검수 (${raw.length}개)...`);
  const verified = await callGeminiJson(buildShortFactCheckPrompt(raw), 0.2);

  let maxIdNum = 0;
  for (const item of existingShort) {
    const m = String(item.id || '').match(/(\d+)$/);
    if (m) maxIdNum = Math.max(maxIdNum, Number(m[1]));
  }

  const added = [];
  let nonsenseCount = 0;
  let sportsCount = 0;
  let foodCount = 0;

  for (const item of verified) {
    if (added.length >= targetAdd) break;
    if (!item || typeof item.q !== 'string' || typeof item.ans !== 'string') continue;

    const cat = String(item.cat || '상식').trim().slice(0, 8) || '상식';
    const q = item.q.trim();
    const ans = item.ans.trim().replace(/\s+/g, '');

    if (!q || !ans || q.length < 8 || ans.length < 1 || ans.length > 6) continue;
    if (cat === '넌센스') {
      if (nonsenseCount >= 3) continue;
      nonsenseCount += 1;
    }
    if (/스포츠|축구|야구|농구|배구|올림픽/.test(cat)) {
      if (sportsCount >= 1) continue;
      sportsCount += 1;
    }
    if (/음식|요리|식재료|디저트/.test(cat)) {
      if (foodCount >= 1) continue;
      foodCount += 1;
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

  if (added.length > 0) {
    const nextAll = [...existingShort, ...added];
    fs.writeFileSync(QUESTIONS_PATH, JSON.stringify(nextAll, null, 2) + '\n', 'utf8');
    console.log(`🎉 [주관식] +${added.length}문제 추가 (넌센스 ${nonsenseCount}, 스포츠 ${sportsCount}, 음식 ${foodCount}) → 총 ${nextAll.length}문제`);
    return nextAll;
  }
  return existingShort;
}

async function generateOxBatch(existingOx, existingShort) {
  console.log(`📚 [OX] 현재 보유: ${existingOx.length} / ${MAX_QUESTIONS}`);
  if (existingOx.length >= MAX_QUESTIONS) return existingOx;

  const remaining = MAX_QUESTIONS - existingOx.length;
  const targetAdd = Math.min(BATCH_SIZE, remaining);
  const requestCount = Math.min(40, targetAdd + 8);

  const existingOxQSet = new Set(existingOx.map(item => normalizeAnswer(item.q)));
  const avoidOxTopics = pickSampledList(existingOx, q => q.q.slice(0, 26), 220);
  const avoidShortAns = pickSampledList(existingShort, q => q.ans, 250);

  console.log(`🚀 [OX] 1차 생성 (${requestCount}개 요청)...`);
  const raw = await callGeminiJson(buildOxGenerationPrompt(requestCount, avoidOxTopics, avoidShortAns), 0.9);
  await sleep(3000);

  console.log(`🔍 [OX] 2차 팩트검수 (${raw.length}개)...`);
  const verified = await callGeminiJson(buildOxFactCheckPrompt(raw), 0.2);

  let maxOxId = 0;
  for (const item of existingOx) {
    const m = String(item.id || '').match(/(\d+)$/);
    if (m) maxOxId = Math.max(maxOxId, Number(m[1]));
  }

  const added = [];
  let sportsCount = 0;
  let foodCount = 0;

  for (const item of verified) {
    if (added.length >= targetAdd) break;
    if (!item || typeof item.q !== 'string') continue;

    const cat = String(item.cat || '상식').trim().slice(0, 8) || '상식';
    const q = item.q.trim();
    const rawAns = String(item.ans || '').trim().toUpperCase();
    const ans = (rawAns === 'O' || rawAns === '○') ? 'O' : ((rawAns === 'X' || rawAns === '×') ? 'X' : '');
    const exp = String(item.exp || '').trim().slice(0, 80);

    if (!q || !ans || q.length < 8) continue;
    if (/스포츠|축구|야구|농구|배구|올림픽/.test(cat)) {
      if (sportsCount >= 1) continue;
      sportsCount += 1;
    }
    if (/음식|요리|식재료|디저트/.test(cat)) {
      if (foodCount >= 1) continue;
      foodCount += 1;
    }

    const normQ = normalizeAnswer(q);
    if (!normQ || existingOxQSet.has(normQ)) continue;

    existingOxQSet.add(normQ);
    maxOxId += 1;
    added.push({
      id: `ox_${String(maxOxId).padStart(4, '0')}`,
      cat,
      q,
      ans,
      exp
    });
  }

  if (added.length > 0) {
    const nextAll = [...existingOx, ...added];
    fs.writeFileSync(OX_QUESTIONS_PATH, JSON.stringify(nextAll, null, 2) + '\n', 'utf8');
    console.log(`🎉 [OX] +${added.length}문제 추가 → 총 ${nextAll.length}문제`);
    return nextAll;
  }
  return existingOx;
}

async function main() {
  const existingShort = loadJsonArray(QUESTIONS_PATH);
  const existingOx = loadJsonArray(OX_QUESTIONS_PATH);

  const nextShort = await generateShortBatch(existingShort);
  await sleep(3000);
  await generateOxBatch(existingOx, nextShort);
  console.log(`✅ 전체 작업 완료! (사용 모델: ${cachedWorkingModel || 'N/A'})`);
}

main().catch(err => {
  console.error('❌ 자동 수급 실행 실패:', err);
  process.exit(1);
});
