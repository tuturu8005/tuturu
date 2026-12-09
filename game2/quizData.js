// 상식 퀴즈(스타 골든벨 3D 스튜디오) 문제 풀 로더 & 유틸
// 1순위: /game2/questions.json (GitHub Actions 자동 누적 파일)
// 2순위: 네트워크 오류 시 내장 기본 문제 폴백

const FALLBACK_QUESTIONS = [
  { id: 'q_0001', cat: '역사',     q: '임진왜란 당시 거북선을 앞세워 한산도 대첩을 이끈 장군은?', ans: '이순신', aliases: ['이순신', '이순신장군', '충무공'] },
  { id: 'q_0002', cat: '생물',     q: '온몸으로 피를 보내는 심장 1개와 아가미 심장 2개, 총 3개의 심장을 가진 바다 동물은?', ans: '문어', aliases: ['문어'] },
  { id: 'q_0003', cat: '속담',     q: '빈칸에 들어갈 말은? "소 잃고 [   ] 고친다"', ans: '외양간', aliases: ['외양간'] },
  { id: 'q_0004', cat: '문화',     q: '레오나르도 다빈치가 그린 신비로운 미소의 초상화 제목은?', ans: '모나리자', aliases: ['모나리자'] },
  { id: 'q_0005', cat: '과학',     q: '밤하늘에서 북쪽 방향을 찾을 때 기준이 되는 별은?', ans: '북극성', aliases: ['북극성'] },
  { id: 'q_0006', cat: '동물',     q: '배의 주머니에 새끼를 넣어 키우며 호주를 대표하는 동물은?', ans: '캥거루', aliases: ['캥거루'] },
  { id: 'q_0007', cat: '인체',     q: '우리 몸에서 피를 온몸으로 펌프질해 보내는 장기는?', ans: '심장', aliases: ['심장'] },
  { id: 'q_0008', cat: '스포츠',   q: '축구에서 한 선수가 한 경기에 3골을 넣는 것을 무엇이라 할까?', ans: '해트트릭', aliases: ['해트트릭', '헤트트릭'] },
  { id: 'q_0009', cat: '사자성어', q: '돌 하나를 던져 새 두 마리를 잡는다는 뜻의 사자성어는?', ans: '일석이조', aliases: ['일석이조'] },
  { id: 'q_0010', cat: '과학',     q: '물(H2O)을 구성하는 두 원소는 수소와 무엇일까?', ans: '산소', aliases: ['산소'] }
];

let questionPool = [...FALLBACK_QUESTIONS];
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

export async function loadExternalQuestions(force = false) {
  if (externalLoaded && !force) return questionPool.length;
  if (loadingPromise && !force) return loadingPromise;

  loadingPromise = (async () => {
    try {
      const res = await fetch(`./questions.json?v=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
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

      if (merged.length > 0) {
        questionPool = merged;
        externalLoaded = true;
      }
    } catch (err) {
      console.warn('[quizData] questions.json load fallback:', err?.message || err);
    } finally {
      loadingPromise = null;
    }
    return questionPool.length;
  })();

  return loadingPromise;
}

export function getQuestionCount() {
  return questionPool.length;
}

export function pickRandomQuestion(usedIds = []) {
  const used = new Set(usedIds);
  let pool = questionPool.filter(q => !used.has(q.id));
  if (pool.length === 0) pool = questionPool;
  const item = pool[Math.floor(Math.random() * pool.length)];
  return {
    id: item.id,
    cat: item.cat,
    q: item.q,
    ans: item.ans,
    aliases: item.aliases
  };
}
