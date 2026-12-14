// 상식 퀴즈(스타 골든벨 3D 스튜디오 + 라스트 3D OX) 문제 풀 로더 & 유틸
// 1순위: /game2/questions.json & /game2/ox_questions.json (GitHub Actions 자동 누적 파일)
// 2순위: 네트워크 오류 시 내장 기본 문제 폴백

const FALLBACK_QUESTIONS = [
  { id: 'q_0001', cat: '역사',     q: '임진왜란 당시 거북선을 앞세워 한산도 대첩을 이끈 장군은?', ans: '이순신', aliases: ['이순신', '이순신장군', '충무공'] },
  { id: 'q_0002', cat: '생물',     q: '온몸으로 피를 보내는 심장 1개와 아가미 심장 2개, 총 3개의 심장을 가진 바다 동물은?', ans: '문어', aliases: ['문어'] },
  { id: 'q_0003', cat: '속담',     q: '빈칸에 들어갈 말은? "소 잃고 [   ] 고친다"', ans: '외양간', aliases: ['외양간'] },
  { id: 'q_0004', cat: '문화',     q: '레오나르도 다빈치가 그린 신비로운 미소의 초상화 제목은?', ans: '모나리자', aliases: ['모나리자'] },
  { id: 'q_0005', cat: '과학',     q: '밤하늘에서 북쪽 방향을 찾을 때 기준이 되는 별은?', ans: '북극성', aliases: ['북극성'] },
  { id: 'q_0006', cat: '동물',     q: '배의 주머니에 새끼를 넣어 키우며 호주를 대표하는 동물은?', ans: '캥거루', aliases: ['캥거루'] },
  { id: 'q_0007', cat: '인체',     q: '우리 몸에서 피를 온몸으로 펌프질해 보내는 장기는?', ans: '심장', aliases: ['심장'] },
  { id: 'q_0008', cat: '넌센스',   q: '왕이 넘어지면 무엇이 될까?', ans: '킹콩', aliases: ['킹콩'] },
  { id: 'q_0009', cat: '사자성어', q: '돌 하나를 던져 새 두 마리를 잡는다는 뜻의 사자성어는?', ans: '일석이조', aliases: ['일석이조'] },
  { id: 'q_0010', cat: '과학',     q: '물(H2O)을 구성하는 두 원소는 수소와 무엇일까?', ans: '산소', aliases: ['산소'] }
];

const FALLBACK_OX_QUESTIONS = [
  { id: 'ox_0001', cat: '과학', q: '비행기의 블랙박스는 실제로 검은색이 아니라 주황색이다.', ans: 'O', exp: '잔해 속에서 쉽게 찾기 위해 밝은 주황색으로 칠합니다.' },
  { id: 'ox_0002', cat: '동물', q: '기린의 목뼈 개수는 사람의 목뼈 개수(7개)보다 훨씬 많다.', ans: 'X', exp: '기린도 사람과 똑같이 목뼈가 7개입니다.' },
  { id: 'ox_0003', cat: '인체', q: '사람의 손톱은 발톱보다 자라는 속도가 더 빠르다.', ans: 'O', exp: '손톱이 발톱보다 약 2~3배 빨리 자랍니다.' },
  { id: 'ox_0004', cat: '지리', q: '호주(오스트레일리아)의 수도는 시드니이다.', ans: 'X', exp: '호주의 수도는 캔버라입니다.' },
  { id: 'ox_0005', cat: '과학', q: '우주 공간에서는 공기가 없어 소리가 전달되지 않는다.', ans: 'O', exp: '진공 상태에서는 음파를 전달할 매질이 없습니다.' },
  { id: 'ox_0006', cat: '동물', q: '북극곰의 털은 흰색이지만 실제 피부색은 검은색이다.', ans: 'O', exp: '열을 흡수하기 위해 피부는 검은색입니다.' }
];

let questionPool = [...FALLBACK_QUESTIONS];
let oxQuestionPool = [...FALLBACK_OX_QUESTIONS];
let externalLoaded = false;
let loadingPromise = null;

const CHOSUNG = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];

export function getInitialsHint(word) {
  return [...String(word || '')].map(ch => {
    const code = ch.charCodeAt(0) - 0xAC00;
    if (code >= 0 && code <= 11171) return CHOSUNG[Math.floor(code / 588)];
    return ch;
  }).join(' ');
}

export function normalizeAnswer(str) {
  return String(str || '').trim().toLowerCase().replace(/\s+/g, '');
}

function sanitizeQuestion(item, idx) {
  if (!item || typeof item.q !== 'string' || typeof item.ans !== 'string') return null;
  const q = item.q.trim();
  const ans = item.ans.trim();
  if (!q || !ans) return null;
  const rawAliases = Array.isArray(item.aliases) ? item.aliases : [];
  const aliases = [...new Set([ans, ...rawAliases.map(a => String(a || '').trim()).filter(Boolean)])];
  return {
    id: String(item.id || `ext_${idx}`),
    cat: String(item.cat || '상식').trim(),
    q,
    ans,
    aliases
  };
}

function sanitizeOxQuestion(item, idx) {
  if (!item || typeof item.q !== 'string') return null;
  const q = item.q.trim();
  const rawAns = String(item.ans || '').trim().toUpperCase();
  const ans = (rawAns === 'O' || rawAns === '○' || rawAns === 'TRUE') ? 'O'
    : (rawAns === 'X' || rawAns === '×' || rawAns === 'FALSE') ? 'X'
    : '';
  if (!q || !ans) return null;
  return {
    id: String(item.id || `ox_ext_${idx}`),
    cat: String(item.cat || '상식').trim(),
    q,
    ans,
    exp: String(item.exp || '').trim()
  };
}

export async function loadExternalQuestions(force = false) {
  if (externalLoaded && !force) return { shortCount: questionPool.length, oxCount: oxQuestionPool.length };
  if (loadingPromise && !force) return loadingPromise;

  loadingPromise = (async () => {
    try {
      const [resShort, resOx] = await Promise.all([
        fetch(`./questions.json?v=${Date.now()}`, { cache: 'no-store' }).catch(() => null),
        fetch(`./ox_questions.json?v=${Date.now()}`, { cache: 'no-store' }).catch(() => null)
      ]);

      if (resShort && resShort.ok) {
        const data = await resShort.json();
        const list = Array.isArray(data) ? data : (Array.isArray(data?.questions) ? data.questions : []);
        const merged = [];
        const seenIds = new Set();
        const seenAns = new Set();

        list.forEach((raw, idx) => {
          const clean = sanitizeQuestion(raw, idx);
          if (!clean) return;
          const norm = normalizeAnswer(clean.ans);
          if (seenIds.has(clean.id) || seenAns.has(norm)) return;
          seenIds.add(clean.id);
          seenAns.add(norm);
          merged.push(clean);
        });
        if (merged.length > 0) questionPool = merged;
      }

      if (resOx && resOx.ok) {
        const oxData = await resOx.json();
        const oxList = Array.isArray(oxData) ? oxData : (Array.isArray(oxData?.questions) ? oxData.questions : []);
        const mergedOx = [];
        const seenOxIds = new Set();
        const seenOxQ = new Set();

        oxList.forEach((raw, idx) => {
          const clean = sanitizeOxQuestion(raw, idx);
          if (!clean) return;
          const normQ = normalizeAnswer(clean.q);
          if (seenOxIds.has(clean.id) || seenOxQ.has(normQ)) return;
          seenOxIds.add(clean.id);
          seenOxQ.add(normQ);
          mergedOx.push(clean);
        });
        if (mergedOx.length > 0) oxQuestionPool = mergedOx;
      }

      externalLoaded = true;
    } catch (err) {
      console.warn('[quizData] questions load fallback:', err?.message || err);
    } finally {
      loadingPromise = null;
    }
    return { shortCount: questionPool.length, oxCount: oxQuestionPool.length };
  })();

  return loadingPromise;
}

export function getQuestionCount() {
  return { shortCount: questionPool.length, oxCount: oxQuestionPool.length };
}

function isSportsCat(c) {
  return /스포츠|축구|야구|농구|배구|올림픽/.test(c);
}

function isFoodCat(c) {
  return /음식|요리|식재료|디저트/.test(c);
}

export function pickRandomQuestion(usedIds = [], usedCats = []) {
  const used = new Set(usedIds);
  const catCounts = {};
  let sportsUsed = 0;
  let foodUsed = 0;
  usedCats.forEach(c => {
    const key = String(c || '').trim();
    if (!key) return;
    catCounts[key] = (catCounts[key] || 0) + 1;
    if (isSportsCat(key)) sportsUsed += 1;
    if (isFoodCat(key)) foodUsed += 1;
  });

  let unusedPool = questionPool.filter(q => !used.has(q.id));
  if (unusedPool.length === 0) unusedPool = questionPool;

  // 한 판 내 스포츠 최대 1문제, 음식 최대 1문제, 기타 분야 최대 2문제 제한
  const balancedPool = unusedPool.filter(q => {
    const c = q.cat || '';
    if (isSportsCat(c)) return sportsUsed < 1;
    if (isFoodCat(c)) return foodUsed < 1;
    return (catCounts[c] || 0) < 2;
  });

  const finalPool = balancedPool.length > 0 ? balancedPool : unusedPool;
  const item = finalPool[Math.floor(Math.random() * finalPool.length)];
  return {
    id: item.id,
    cat: item.cat,
    q: item.q,
    ans: item.ans,
    aliases: item.aliases
  };
}

export function pickRandomOxQuestion(usedIds = [], usedCats = []) {
  const used = new Set(usedIds);
  const catCounts = {};
  let sportsUsed = 0;
  let foodUsed = 0;
  usedCats.forEach(c => {
    const key = String(c || '').trim();
    if (!key) return;
    catCounts[key] = (catCounts[key] || 0) + 1;
    if (isSportsCat(key)) sportsUsed += 1;
    if (isFoodCat(key)) foodUsed += 1;
  });

  let unusedPool = oxQuestionPool.filter(q => !used.has(q.id));
  if (unusedPool.length === 0) unusedPool = oxQuestionPool;

  const balancedPool = unusedPool.filter(q => {
    const c = q.cat || '';
    if (isSportsCat(c)) return sportsUsed < 1;
    if (isFoodCat(c)) return foodUsed < 1;
    return (catCounts[c] || 0) < 2;
  });

  const finalPool = balancedPool.length > 0 ? balancedPool : unusedPool;
  const item = finalPool[Math.floor(Math.random() * finalPool.length)];
  return {
    id: item.id,
    cat: item.cat,
    q: item.q,
    ans: item.ans,
    exp: item.exp || ''
  };
}
