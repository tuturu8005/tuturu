(function (global) {
  'use strict';

  const STORAGE_KEY = 'game5_coop_firebase_cfg_v3';
  const FB_URL_RE = /^https:\/\/[a-z0-9-]+\.(firebaseio\.com|firebasedatabase\.app)\/?$/i;

  // 크리스티나 배포 설정: Firebase 웹 앱 설정(apiKey, databaseURL 등)을 입력하면
  // 익명 인증 + Realtime Database(runTransaction, onDisconnect, serverTimestamp)가 자동 활성화됩니다.
  const DEFAULT_CONFIG = {
    apiKey: '',
    authDomain: '',
    databaseURL: '',
    projectId: '',
    appId: ''
  };

  function sanitizeConfig(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const url = typeof raw.databaseURL === 'string' ? raw.databaseURL.trim().replace(/\/+$/, '') : '';
    const apiKey = typeof raw.apiKey === 'string' ? raw.apiKey.trim() : '';
    if (!url || !FB_URL_RE.test(url) || !apiKey) return null;
    return {
      apiKey: apiKey,
      authDomain: typeof raw.authDomain === 'string' ? raw.authDomain.trim() : '',
      databaseURL: url,
      projectId: typeof raw.projectId === 'string' ? raw.projectId.trim() : '',
      appId: typeof raw.appId === 'string' ? raw.appId.trim() : ''
    };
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
    if (global.GAME5_FIREBASE_CONFIG) {
      const injected = sanitizeConfig(global.GAME5_FIREBASE_CONFIG);
      if (injected) return injected;
    }
    const builtIn = sanitizeConfig(DEFAULT_CONFIG);
    if (builtIn) return builtIn;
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
    roomRoot: 'game5_coop_delivery_rooms',
    roomTtlMs: 30 * 60 * 1000,
    hostWriteMs: 80,   // 12.5Hz (10~20Hz 준수)
    inputWriteMs: 75,  // 13.3Hz (10~20Hz 준수)
    getConfig: getConfig,
    saveConfig: saveConfig,
    parseConfigInput: parseConfigInput,
    hasFirebase: function () { return Boolean(getConfig()); }
  };
})(window);
