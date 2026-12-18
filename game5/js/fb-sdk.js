(function (global) {
  'use strict';

  const SDK_VER = '10.14.1';
  const BASE_CDN = 'https://www.gstatic.com/firebasejs/' + SDK_VER + '/';

  let sdkPromise = null;
  let fbApp = null;
  let fbAuth = null;
  let fbDb = null;
  let fbCfgKey = '';
  let serverOffsetMs = 0;
  let offsetBound = false;

  function loadSdk() {
    if (!sdkPromise) {
      sdkPromise = Promise.all([
        import(BASE_CDN + 'firebase-app.js'),
        import(BASE_CDN + 'firebase-auth.js'),
        import(BASE_CDN + 'firebase-database.js')
      ]).then(function (mods) {
        return { app: mods[0], auth: mods[1], db: mods[2] };
      });
    }
    return sdkPromise;
  }

  function ensureAuth(cfg) {
    return loadSdk().then(function (sdk) {
      const key = cfg.apiKey + '|' + cfg.databaseURL;
      if (!fbApp || fbCfgKey !== key) {
        const appName = 'game5_' + Math.random().toString(36).slice(2, 8);
        fbApp = sdk.app.initializeApp(cfg, appName);
        fbAuth = sdk.auth.getAuth(fbApp);
        fbDb = sdk.db.getDatabase(fbApp);
        fbCfgKey = key;
        offsetBound = false;
      }
      if (!offsetBound) {
        offsetBound = true;
        sdk.db.onValue(sdk.db.ref(fbDb, '.info/serverTimeOffset'), function (snap) {
          serverOffsetMs = Number(snap.val()) || 0;
        });
      }
      if (fbAuth.currentUser) {
        return { sdk: sdk, db: fbDb, uid: fbAuth.currentUser.uid };
      }
      return sdk.auth.signInAnonymously(fbAuth).then(function (cred) {
        return { sdk: sdk, db: fbDb, uid: cred.user.uid };
      });
    });
  }

  function serverNow() {
    return Date.now() + serverOffsetMs;
  }

  global.CoopFbSdk = {
    ensureAuth: ensureAuth,
    serverNow: serverNow
  };
})(window);
