(function (global) {
  'use strict';

  const STORAGE_KEY = 'game5_coop_firebase_cfg_v4';
  const FB_URL_RE = /^https:\/\/[a-z0-9-]+\.(firebaseio\.com|firebasedatabase\.app)\/?$/i;

  // [크리스티나 배포 설정]
  // 기존 game1/game2가 사용하는 Firebase 프로젝트 설정을 그대로 붙여넣으면
  // game5 전용 경로('game5/rooms')로 자동 격리되어 온라인 멀티가 즉시 동작합니다.
  const DEFAULT_CONFIG = {
    apiKey: 'AIzaSyCygQMUcbA2dp31Y8CbdsbP-niTX55zHs0',
    authDomain: 'game5-coop-delivery.firebaseapp.com',
    databaseURL: 'https://game5-coop-delivery-default-rtdb.asia-southeast1.firebasedatabase.app',
    projectId: 'game5-coop-delivery',
    storageBucket: 'game5-coop-delivery.firebasestorage.app',
    messagingSenderId: '46819232124',
    appId: '1:46819232124:web:975f84f626b65a7c847cf9'
  };

  function sanitizeConfig(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const url = typeof raw.databaseURL === 'string' ? raw.databaseURL.trim().replace(/\/+$/, '') : '';
    const apiKey = typeof raw.apiKey === 'string' ? raw.apiKey.trim() : '';
    if (!url || !FB_URL_RE.test(url) || !apiKey) return null;
    const out = {
      apiKey: apiKey,
      authDomain: typeof raw.authDomain === 'string' ? raw.authDomain.trim() : '',
      databaseURL: url,
      projectId: typeof raw.projectId === 'string' ? raw.projectId.trim() : '',
      appId: typeof raw.appId === 'string' ? raw.appId.trim() : ''
    };
    if (typeof raw.storageBucket === 'string' && raw.storageBucket.trim()) out.storageBucket = raw.storageBucket.trim();
    if (typeof raw.messagingSenderId === 'string' && raw.messagingSenderId.trim()) out.messagingSenderId = raw.messagingSenderId.trim();
    return out;
  }

  function parseConfigInput(rawText) {
    const trimmed = String(rawText || '').trim();
    if (!trimmed) return { empty: true, config: null };
    try {
      const obj = JSON.parse(trimmed);
      const clean = sanitizeConfig(obj);
      if (!clean) return { error: 'apiKey와 올바른 Firebase databaseURL(https://*.firebaseio.com 또는 *.firebasedatabase.app)이 필요합니다.' };
      return { config: clean };
    } catch (e) {
      return { error: '올바른 JSON 형식의 Firebase 설정 객체를 입력해 주세요.' };
    }
  }

  function getConfig() {
    // 1. 전역 주입 설정(공용 Firebase 설정 재사용 지원)
    const globals = [global.GAME5_FIREBASE_CONFIG, global.FIREBASE_CONFIG, global.firebaseConfig];
    for (let i = 0; i < globals.length; i++) {
      const injected = sanitizeConfig(globals[i]);
      if (injected) return injected;
    }
    // 2. 내장 DEFAULT_CONFIG
    const builtIn = sanitizeConfig(DEFAULT_CONFIG);
    if (builtIn) return builtIn;
    // 3. UI DB 설정 모달에서 저장한 localStorage 설정
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      return sanitizeConfig(saved);
    } catch (e) {
      return null;
    }
  }

  function saveConfig(cfg) {
    try {
      if (cfg) localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
      else localStorage.removeItem(STORAGE_KEY);
    } catch (e) {}
  }

  global.CoopConfig = {
    roomRoot: 'game5/rooms',
    roomTtlMs: 30 * 60 * 1000,
    hostWriteMs: 80,   // 12.5Hz (10~20Hz 준수)
    inputWriteMs: 75,  // 13.3Hz (10~20Hz 준수)
    getConfig: getConfig,
    saveConfig: saveConfig,
    parseConfigInput: parseConfigInput,
    hasFirebase: function () { return Boolean(getConfig()); }
  };
})(window);
