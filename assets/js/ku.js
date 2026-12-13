/**
 * ku.js v0.5.0 - Zero-Config Local-First Micro-Framework
 * Features: Reactive Proxy + Computed + IndexedDB + Two-Way Sync + Conflict Resolution + Laravel/REST Drivers
 * License: MIT
 */
(function (global) {
  const DB_NAME = 'kujs_local_db';
  const STORE_NAME = 'ku_apps';

  const dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE_NAME);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

  async function idbGet(key) {
    const db = await dbPromise;
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
  }

  async function idbSet(key, val) {
    const db = await dbPromise;
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(JSON.parse(JSON.stringify(val)), key);
      tx.oncomplete = () => resolve(true);
    });
  }

  // Pengesan automatik CSRF Token untuk Laravel Blade
  function getLaravelCsrf() {
    const meta = document.querySelector('meta[name="csrf-token"]');
    return meta ? meta.getAttribute('content') : null;
  }

  const Ku = {
    apps: {},
    isOnline: navigator.onLine,

    async create(name, config) {
      const rootEl = document.querySelector(`[ku-app="${name}"]`);
      if (!rootEl) {
        console.warn(`[ku.js] Element [ku-app="${name}"] not found.`);
        return;
      }

      const savedRecord = await idbGet(name);
      const rawData = (savedRecord && savedRecord.data) ? savedRecord.data : (savedRecord || config.data || {});
      let meta = (savedRecord && savedRecord._meta) ? savedRecord._meta : { updatedAt: Date.now(), rev: 0 };
      let pendingSync = false;

      // Simpan templat gelung (ku-for)
      const loops = [];
      rootEl.querySelectorAll('[ku-for]').forEach((el) => {
        loops.push({
          parent: el.parentElement,
          template: el.cloneNode(true),
          expr: el.getAttribute('ku-for'),
        });
        el.remove();
      });

      const persistLocal = async (bumpTimestamp = true) => {
        if (bumpTimestamp) {
          meta.updatedAt = Date.now();
          meta.rev += 1;
        }
        await idbSet(name, { data: rawData, _meta: meta });
      };

      // Enjin Penyegerakan v0.5 (Two-Way + Conflict Resolution + Laravel/REST)
      const syncNow = async () => {
        if (!config.sync || !config.sync.endpoint) return;
        if (!navigator.onLine) {
          pendingSync = true;
          updateNetworkUI();
          return;
        }

        const driver = config.sync.driver || 'rest';
        const strategy = config.sync.conflict || 'client-wins';
        const headers = {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          ...(config.sync.headers || {}),
        };

        // Suntik CSRF Token secara automatik jika driver ialah 'laravel'
        if (driver === 'laravel') {
          const csrf = getLaravelCsrf();
          if (csrf) headers['X-CSRF-TOKEN'] = csrf;
          headers['X-Requested-With'] = 'XMLHttpRequest';
        }

        try {
          if (config.sync.onSyncStart) config.sync.onSyncStart();

          const response = await fetch(config.sync.endpoint, {
            method: config.sync.method || 'POST',
            headers,
            body: JSON.stringify({
              app: name,
              driver,
              strategy,
              meta,
              data: rawData,
            }),
          });

          if (!response.ok) throw new Error(`HTTP ${response.status}`);

          // Sokongan Two-Way Sync jika pelayan memulangkan JSON { data: {...}, meta: {...} }
          const contentType = response.headers.get('content-type') || '';
          if (contentType.includes('application/json')) {
            const serverRes = await response.json();

            if (serverRes && serverRes.data) {
              const serverTime = (serverRes.meta && serverRes.meta.updatedAt) || 0;
              const hasConflict = serverTime > meta.updatedAt && pendingSync;

              if (hasConflict && config.sync.onConflict) {
                const resolved = config.sync.onConflict(rawData, serverRes.data);
                Object.assign(rawData, resolved);
              } else if (strategy === 'server-wins' || (serverTime > meta.updatedAt && !pendingSync)) {
                Object.keys(rawData).forEach((k) => delete rawData[k]);
                Object.assign(rawData, serverRes.data);
                if (serverRes.meta) meta = serverRes.meta;
              } else if (strategy === 'merge') {
                Object.assign(rawData, { ...serverRes.data, ...rawData });
              }

              await persistLocal(false);
              render();
            }
          }

          pendingSync = false;
          if (config.sync.onSyncSuccess) config.sync.onSyncSuccess();
        } catch (err) {
          pendingSync = true;
          if (config.sync.onSyncError) config.sync.onSyncError(err);
        }

        updateNetworkUI();
      };

      const persistAndSync = async () => {
        await persistLocal(true);
        if (config.onChange) config.onChange.call(context);
        if (config.sync && config.sync.auto !== false) {
          syncNow();
        }
      };

      const updateNetworkUI = () => {
        const online = navigator.onLine;
        rootEl.querySelectorAll('[ku-online]').forEach((el) => {
          el.style.display = online ? '' : 'none';
        });
        rootEl.querySelectorAll('[ku-offline]').forEach((el) => {
          el.style.display = !online ? '' : 'none';
        });
        rootEl.querySelectorAll('[ku-sync-status]').forEach((el) => {
          if (!online) {
            el.textContent = 'Offline • Queued Locally';
          } else if (pendingSync) {
            el.textContent = 'Sync Pending...';
          } else {
            el.textContent = 'Online • IndexedDB Synced';
          }
        });
      };

      const resolveValue = (key) => {
        if (config.computed && key in config.computed) {
          return config.computed[key].call(context);
        }
        if (key in rawData) {
          return rawData[key];
        }
        return undefined;
      };

      const render = () => {
        rootEl.querySelectorAll('[ku-text]').forEach((el) => {
          const key = el.getAttribute('ku-text');
          const val = resolveValue(key);
          if (val !== undefined) el.textContent = val;
        });

        rootEl.querySelectorAll('[ku-bind]').forEach((el) => {
          const key = el.getAttribute('ku-bind');
          if (key in rawData && el.value !== rawData[key]) {
            el.value = rawData[key];
          }
        });

        loops.forEach(({ parent, template, expr }) => {
          parent.innerHTML = '';
          const [itemVar, listKey] = expr.split(' in ').map((s) => s.trim());
          const list = rawData[listKey] || [];

          list.forEach((item, index) => {
            const clone = template.cloneNode(true);
            clone.removeAttribute('ku-for');

            clone.querySelectorAll('[ku-item-text]').forEach((child) => {
              const prop = child.getAttribute('ku-item-text');
              child.textContent = prop === itemVar ? item : item[prop];
            });

            clone.querySelectorAll('[ku-remove]').forEach((btn) => {
              btn.onclick = () => {
                rawData[listKey].splice(index, 1);
                persistAndSync();
                render();
              };
            });

            parent.appendChild(clone);
          });
        });

        updateNetworkUI();
      };

      const state = new Proxy(rawData, {
        set(target, prop, value) {
          target[prop] = value;
          persistAndSync();
          render();
          return true;
        },
      });

      const context = new Proxy(state, {
        get(target, prop) {
          if (prop === '$sync') return syncNow;
          if (prop === '$meta') return meta;
          if (config.computed && prop in config.computed) {
            return config.computed[prop].call(context);
          }
          if (prop in target) return target[prop];
          if (config.methods && prop in config.methods) {
            return config.methods[prop].bind(context);
          }
        },
        set(target, prop, value) {
          state[prop] = value;
          return true;
        },
      });

      rootEl.querySelectorAll('[ku-bind]').forEach((el) => {
        const key = el.getAttribute('ku-bind');
        el.addEventListener('input', (e) => {
          state[key] = e.target.value;
        });
      });

      rootEl.querySelectorAll('[ku-enter]').forEach((el) => {
        const methodName = el.getAttribute('ku-enter').replace('()', '');
        el.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && context[methodName]) {
            e.preventDefault();
            context[methodName]();
            persistAndSync();
            render();
          }
        });
      });

      rootEl.querySelectorAll('[ku-click]').forEach((el) => {
        const methodName = el.getAttribute('ku-click').replace('()', '');
        el.addEventListener('click', () => {
          if (context[methodName]) {
            context[methodName]();
            persistAndSync();
            render();
          }
        });
      });

      window.addEventListener('online', () => {
        Ku.isOnline = true;
        updateNetworkUI();
        if (config.sync) syncNow();
      });

      window.addEventListener('offline', () => {
        Ku.isOnline = false;
        updateNetworkUI();
      });

      this.apps[name] = context;
      render();
      return context;
    },
    sync(name) {
      if (this.apps[name] && this.apps[name].$sync) {
        return this.apps[name].$sync();
      }
    },
  };
  global.ku = Ku;
})(window);
