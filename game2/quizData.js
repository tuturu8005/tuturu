// 상식 퀴즈(스타 골든벨 3D 스튜디오) 문제 풀 & 유틸
export const SGB_QUESTIONS = [
  { id: 'sgb1',  cat: '역사',     q: '임진왜란 당시 거북선을 앞세워 한산도 대첩을 이끈 장군은?', ans: '이순신', aliases: ['이순신', '이순신장군', '충무공'] },
  { id: 'sgb2',  cat: '생물',     q: '온몸으로 피를 보내는 심장 1개와 아가미 심장 2개, 총 3개의 심장을 가진 바다 동물은?', ans: '문어', aliases: ['문어'] },
  { id: 'sgb3',  cat: '속담',     q: '빈칸에 들어갈 말은? "소 잃고 [   ] 고친다"', ans: '외양간', aliases: ['외양간'] },
  { id: 'sgb4',  cat: '문화',     q: '레오나르도 다빈치가 그린 신비로운 미소의 초상화 제목은?', ans: '모나리자', aliases: ['모나리자'] },
  { id: 'sgb5',  cat: '과학',     q: '밤하늘에서 북쪽 방향을 찾을 때 기준이 되는 별은?', ans: '북극성', aliases: ['북극성'] },
  { id: 'sgb6',  cat: '동물',     q: '배의 주머니에 새끼를 넣어 키우며 호주를 대표하는 동물은?', ans: '캥거루', aliases: ['캥거루'] },
  { id: 'sgb7',  cat: '인체',     q: '우리 몸에서 피를 온몸으로 펌프질해 보내는 장기는?', ans: '심장', aliases: ['심장'] },
  { id: 'sgb8',  cat: '스포츠',   q: '축구에서 한 선수가 한 경기에 3골을 넣는 것을 무엇이라 할까?', ans: '해트트릭', aliases: ['해트트릭', '헤트트릭'] },
  { id: 'sgb9',  cat: '사자성어', q: '돌 하나를 던져 새 두 마리를 잡는다는 뜻의 사자성어는?', ans: '일석이조', aliases: ['일석이조'] },
  { id: 'sgb10', cat: '화학',     q: '물(H2O)을 구성하는 두 원소는 수소와 무엇일까?', ans: '산소', aliases: ['산소', 'o'] },
  { id: 'sgb11', cat: '우주',     q: '지구의 유일한 자연 위성으로, 밀물과 썰물을 일으키는 천체는?', ans: '달', aliases: ['달', '달님'] },
  { id: 'sgb12', cat: '역사',     q: '1889년 파리 만국박람회를 기념해 세워진 프랑스의 대표 철탑은?', ans: '에펠탑', aliases: ['에펠탑'] },
  { id: 'sgb13', cat: '음식',     q: '콩을 발효시켜 만든 메주로 담그는 한국의 대표 전통 장 중 찌개에 가장 많이 쓰이는 것은?', ans: '된장', aliases: ['된장'] },
  { id: 'sgb14', cat: '과학',     q: '무지개의 일곱 가지 색깔 중 맨 바깥쪽(가장 위)에 있는 색은?', ans: '빨간색', aliases: ['빨간색', '빨강', '빨강색', '적색'] },
  { id: 'sgb15', cat: '어원',     q: '실제로는 작은데 과장해서 말할 때 "침소[  ]"라 한다. 빈칸 2글자는?', ans: '봉대', aliases: ['봉대', '침소봉대'] },
  { id: 'sgb16', cat: 'IT',       q: '인터넷 웹사이트 주소 맨 앞에 붙는 "www"는 World Wide 무엇의 약자일까? (한글 1글자)', ans: '웹', aliases: ['웹', 'web'] },
  { id: 'sgb17', cat: '과학',     q: '지구 대기를 구성하는 기체 중 약 78%로 가장 큰 비중을 차지하는 기체는?', ans: '질소', aliases: ['질소'] },
  { id: 'sgb18', cat: '동물',     q: '초음파 반사(반향정위)를 이용해 어두운 밤에도 날아다니는 유일한 비행 포유류는?', ans: '박쥐', aliases: ['박쥐'] },
  { id: 'sgb19', cat: '스포츠',   q: '볼링에서 3연속 스트라이크를 치면 무엇이라 부를까?', ans: '터키', aliases: ['터키'] },
  { id: 'sgb20', cat: '경제',     q: '주식 시장에서 주가가 크게 오르는 상승장을 상징하는 동물은?', ans: '황소', aliases: ['황소', '소'] },
  { id: 'sgb21', cat: '인체',     q: '우리 몸에서 가장 단단한 조직으로, 치아의 겉면을 감싸고 있는 층은?', ans: '법랑질', aliases: ['법랑질', '에나멜'] },
  { id: 'sgb22', cat: '역사',     q: '훈민정음을 창제하고 반포한 조선의 제4대 임금은?', ans: '세종대왕', aliases: ['세종대왕', '세종', '이도'] },
  { id: 'sgb23', cat: '생활',     q: '비행기 사고 기록 장치인 블랙박스의 실제 외관 색깔은 눈에 잘 띄는 무슨 색일까?', ans: '주황색', aliases: ['주황색', '주황', '오렌지', '오렌지색'] },
  { id: 'sgb24', cat: '음식',     q: '초콜릿의 주원료인 코코아를 얻는 열매(나무) 이름은?', ans: '카카오', aliases: ['카카오', '카카오열매'] },
  { id: 'sgb25', cat: '우주',     q: '태양계 행성 중 아름다운 고리로 가장 유명한 행성은?', ans: '토성', aliases: ['토성'] },
  { id: 'sgb26', cat: '지리',     q: '세계에서 면적이 가장 넓은 나라는?', ans: '러시아', aliases: ['러시아'] },
  { id: 'sgb27', cat: '속담',     q: '빈칸에 들어갈 말은? "가는 말이 고와야 [   ] 말이 곱다"', ans: '오는', aliases: ['오는'] },
  { id: 'sgb28', cat: '문화',     q: '세계에서 가장 오래된 현존 금속활자 인쇄본으로 청주 흥덕사에서 간행된 책의 줄임말은?', ans: '직지', aliases: ['직지', '직지심체요절'] }
];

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

export function pickRandomQuestion(usedIds = []) {
  const used = new Set(usedIds);
  let pool = SGB_QUESTIONS.filter(q => !used.has(q.id));
  if (pool.length === 0) pool = SGB_QUESTIONS;
  const item = pool[Math.floor(Math.random() * pool.length)];
  return {
    id: item.id,
    cat: item.cat,
    q: item.q,
    ans: item.ans,
    aliases: item.aliases
  };
}
