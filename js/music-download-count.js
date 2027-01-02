/* Public release download counter. Only installer assets; no analytics or user identifiers. */
(() => {
  'use strict';
  const root = document.querySelector('[data-sgm-download-count]');
  if (!root) return;
  const API = 'https://api.github.com/repos/SINTAXIS-G/sintaxis-g.github.io/releases';
  const KEY = 'sgm-public-download-count-v1';
  const TTL = 60 * 60 * 1000;
  const baseline = [{"id":833046086,"name":"Sintaxis.G.Music_0.2.0_amd64.deb","download_count":2},{"id":833046090,"name":"Sintaxis.G.Music_0.2.0_amd64.AppImage","download_count":2},{"id":833046091,"name":"Sintaxis.G.Music_0.2.0_x64-setup.exe","download_count":2},{"id":833046094,"name":"SintaxisGMusic-v7.8.0-arm64.apk","download_count":2},{"id":833046103,"name":"Sintaxis.G.Music_0.2.0_aarch64.dmg","download_count":2},{"id":833046449,"name":"Sintaxis.G.Music_0.2.0_x64_en-US.msi","download_count":2},{"id":834449941,"name":"Sintaxis.G.Music_0.3.0_aarch64.dmg","download_count":8},{"id":834449967,"name":"Sintaxis.G.Music_0.3.0_amd64.AppImage","download_count":2},{"id":834450102,"name":"Sintaxis.G.Music_0.3.0_amd64.deb","download_count":7},{"id":834450106,"name":"Sintaxis.G.Music_0.3.0_x64_en-US.msi","download_count":4},{"id":834450114,"name":"Sintaxis.G.Music_0.3.0_x64-setup.exe","download_count":6},{"id":834450122,"name":"SintaxisGMusic-v7.8.1-arm64.apk","download_count":7},{"id":839520240,"name":"Sintaxis.G.Music_0.4.0_aarch64.dmg","download_count":7},{"id":839520241,"name":"Sintaxis.G.Music_0.4.0_x64-setup.exe","download_count":9},{"id":839520242,"name":"SintaxisGMusic-v7.9.0-arm64.apk","download_count":10},{"id":839520243,"name":"Sintaxis.G.Music_0.4.0_x64_en-US.msi","download_count":6},{"id":839520244,"name":"Sintaxis.G.Music_0.4.0_amd64.deb","download_count":8},{"id":839520435,"name":"Sintaxis.G.Music_0.4.0_amd64.AppImage","download_count":3},{"id":843876768,"name":"SintaxisGMusic-v8.0.0-arm64.apk","download_count":15},{"id":843876771,"name":"SintaxisGMusic-v8.0.0-tv-armeabi-v7a.apk","download_count":8},{"id":843894657,"name":"Sintaxis.G.Music_0.5.0_aarch64.dmg","download_count":11},{"id":843894662,"name":"Sintaxis.G.Music_0.5.0_amd64.AppImage","download_count":5},{"id":843894825,"name":"Sintaxis.G.Music_0.5.0_amd64.deb","download_count":12},{"id":843894874,"name":"Sintaxis.G.Music_0.5.0_x64_en-US.msi","download_count":12},{"id":843894926,"name":"Sintaxis.G.Music_0.5.0_x64-setup.exe","download_count":11},{"id":858257493,"name":"Sintaxis.G.Music_0.5.0_x64_en-US.msi","download_count":2},{"id":858257557,"name":"Sintaxis.G.Music_0.5.0_x64-setup.exe","download_count":3},{"id":858257704,"name":"Sintaxis.G.Music_0.6.0_aarch64.dmg","download_count":44},{"id":858257715,"name":"Sintaxis.G.Music_0.6.0_amd64.AppImage","download_count":11},{"id":858257761,"name":"Sintaxis.G.Music_0.6.0_amd64.deb","download_count":42},{"id":858257828,"name":"SintaxisGMusic-v8.1.0-arm64.apk","download_count":5},{"id":858257874,"name":"SintaxisGMusic-v8.1.0-tv-armeabi-v7a.apk","download_count":1},{"id":878113561,"name":"SintaxisGMusic-v8.2.3-tv-armeabi-v7a.apk","download_count":2},{"id":878113567,"name":"SintaxisGMusic-v8.2.3-arm64.apk","download_count":3},{"id":879672289,"name":"Sintaxis.G.Music_0.7.0_x64_en-US.msi","download_count":45},{"id":879674093,"name":"Sintaxis.G.Music_0.7.0_x64-setup.exe","download_count":44},{"id":881407149,"name":"SintaxisGMusic-v8.3.0-arm64.apk","download_count":4},{"id":881407158,"name":"SintaxisGMusic-v8.3.0-tv-armeabi-v7a.apk","download_count":3},{"id":914204123,"name":"SintaxisGMusic-v8.4.0-universal.apk","download_count":6},{"id":914204132,"name":"SintaxisGMusic-v8.4.0-arm64.apk","download_count":6},{"id":914204133,"name":"SintaxisGMusic-v8.4.0-tv-armeabi-v7a.apk","download_count":5},{"id":930528183,"name":"SintaxisGMusic-v8.5.0-arm64.apk","download_count":8},{"id":930528187,"name":"SintaxisGMusic-v8.5.0-universal.apk","download_count":8},{"id":930528189,"name":"SintaxisGMusic-v8.5.0-tv-armeabi-v7a.apk","download_count":1},{"id":932031880,"name":"SintaxisGMusic-v8.5.1-universal.apk","download_count":8},{"id":932031882,"name":"SintaxisGMusic-v8.5.1-arm64.apk","download_count":13},{"id":932031886,"name":"SintaxisGMusic-v8.5.1-tv-armeabi-v7a.apk","download_count":9},{"id":933302495,"name":"SintaxisGMusic-v8.6.0-arm64.apk","download_count":12},{"id":933302503,"name":"SintaxisGMusic-v8.6.0-tv-armeabi-v7a.apk","download_count":4},{"id":933302505,"name":"SintaxisGMusic-v8.6.0-universal.apk","download_count":6},{"id":943321035,"name":"SintaxisGMusic-v8.7.0-universal.apk","download_count":6},{"id":943321040,"name":"SintaxisGMusic-v8.7.0-tv-armeabi-v7a.apk","download_count":4},{"id":943321041,"name":"SintaxisGMusic-v8.7.0-arm64.apk","download_count":5},{"id":945625986,"name":"SintaxisGMusic-v8.8.0-universal.apk","download_count":15},{"id":945625996,"name":"SintaxisGMusic-v8.8.0-arm64.apk","download_count":42},{"id":945625998,"name":"SintaxisGMusic-v8.8.0-tv-armeabi-v7a.apk","download_count":14},{"id":986455712,"name":"SintaxisGMusic-v8.9.0-universal.apk","download_count":4},{"id":986455718,"name":"SintaxisGMusic-v8.9.0-arm64.apk","download_count":6},{"id":986455721,"name":"SintaxisGMusic-v8.9.0-tv-armeabi-v7a.apk","download_count":4},{"id":986672090,"name":"SintaxisGMusic-v8.9.1-tv-armeabi-v7a.apk","download_count":4},{"id":986672094,"name":"SintaxisGMusic-v8.9.1-arm64.apk","download_count":17},{"id":986672098,"name":"SintaxisGMusic-v8.9.1-universal.apk","download_count":6},{"id":987461931,"name":"SintaxisGMusic-v8.10.0-tv-armeabi-v7a.apk","download_count":3},{"id":987461943,"name":"SintaxisGMusic-v8.10.0-arm64.apk","download_count":35},{"id":987461945,"name":"SintaxisGMusic-v8.10.0-universal.apk","download_count":13},{"id":987775660,"name":"SintaxisGMusic-v8.10.1-universal.apk","download_count":7},{"id":987775669,"name":"SintaxisGMusic-v8.10.1-arm64.apk","download_count":24},{"id":987775670,"name":"SintaxisGMusic-v8.10.1-tv-armeabi-v7a.apk","download_count":2},{"id":987928706,"name":"SintaxisGMusic-v8.10.2-tv-armeabi-v7a.apk","download_count":19},{"id":987928714,"name":"SintaxisGMusic-v8.10.2-universal.apk","download_count":46},{"id":987928716,"name":"SintaxisGMusic-v8.10.2-arm64.apk","download_count":115}];
  const seedDate = '2027-01-02';
  const locale = document.documentElement.lang.startsWith('es') ? 'es-MX' : 'en-US';
  const format = new Intl.NumberFormat(locale);
  const dateFormat = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' });
  function platform(name) {
    if (typeof name !== 'string') return null;
    if (/^SintaxisGMusic-v\d+\.\d+\.\d+-(?:arm64|tv-armeabi-v7a|universal)\.apk$/i.test(name)) return 'android';
    if (/^Sintaxis\.G\.Music_[\d.]+_x64(?:[-_][\w-]+)?\.(?:exe|msi|msix)$/i.test(name)) return 'windows';
    if (/^Sintaxis\.G\.Music_[\d.]+_aarch64\.dmg$/i.test(name)) return 'macos';
    if (/^Sintaxis\.G\.Music_[\d.]+_amd64\.(?:deb|AppImage|snap)$/i.test(name)) return 'linux';
    return null;
  }
  // Merge by immutable asset ID, not filename or release version.
  function merge(...lists) {
    const map = new Map();
    for (const list of lists) for (const a of list) {
      if (!a || !Number.isSafeInteger(a.id) || a.id <= 0 || !platform(a.name) ||
          !Number.isSafeInteger(a.download_count) || a.download_count < 0) continue;
      const old = map.get(a.id);
      if (!old || old.download_count < a.download_count)
        map.set(a.id, {id:a.id, name:a.name, download_count:a.download_count});
    }
    return [...map.values()];
  }
  function readCache() {
    try {
      const data = JSON.parse(localStorage.getItem(KEY));
      if (data && Array.isArray(data.assets) && Number.isFinite(data.checkedAt) &&
          data.checkedAt <= Date.now()) return data;
    } catch (_) { /* storage can be disabled */ }
    return null;
  }
  let cache = readCache();
  let assets = merge(baseline, cache ? cache.assets : []);
  function render(checkedAt) {
    const counts = { android:0, windows:0, linux:0, macos:0 };
    for (const a of assets) counts[platform(a.name)] += a.download_count;
    const total = Object.values(counts).reduce((sum,n) => sum+n,0);
    root.querySelector('[data-sgm-total]').textContent = '≈' + format.format(total);
    for (const key of Object.keys(counts))
      root.querySelector('[data-sgm-platform="' + key + '"]').textContent = format.format(counts[key]);
    root.querySelector('[data-sgm-date]').textContent = dateFormat.format(new Date(checkedAt || seedDate));
  }
  render(cache && cache.checkedAt);
  let pending = false;
  let lastAttempt = 0;
  async function refresh() {
    if (pending || Date.now() - (cache ? cache.checkedAt : 0) < TTL ||
        Date.now() - lastAttempt < TTL) return;
    pending = true;
    lastAttempt = Date.now();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const found = [];
      for (let page = 1; ; page++) {
        const response = await fetch(API + '?per_page=100&page=' + page, {
          signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer',
          headers: { Accept: 'application/vnd.github+json' }
        });
        if (!response.ok) throw new Error('GitHub API unavailable');
        const releases = await response.json();
        if (!Array.isArray(releases)) throw new Error('Invalid releases response');
        for (const r of releases) {
          if (r.draft || !/^sintaxis-g-music-v/i.test(r.tag_name)) continue;
          if (!Array.isArray(r.assets)) throw new Error('Missing assets');
          found.push(...r.assets);
        }
        if (releases.length < 100) break;
      }
      assets = merge(assets, found);
      cache = { checkedAt:Date.now(), assets };
      try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch (_) {}
      render(cache.checkedAt);
    } catch (_) {
      // Keep the verified snapshot and its date on rate limit, offline or API failure.
    } finally {
      clearTimeout(timeout);
      pending = false;
    }
  }
  refresh();
  setInterval(() => { if (!document.hidden) refresh(); }, TTL);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
})();
