/**
 * ku.js v0.4.0 - Zero-Config Local-First Micro-Framework
 * Features: Reactive Proxy + Computed Properties + Lifecycle Hooks + IndexedDB + ku.sync()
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

  const Ku = {
    apps: {},
    isOnline: navigator.onLine,

    async create(name, config) {
      const rootEl = document.querySelector(`[ku-app="${name}"]`);
      if (!rootEl) {
        console.warn(`[ku.js] Element [ku-app="${name}"] not found.`);
        return;
      }

      const savedData = await idbGet(name);
      const rawData = savedData || config.data || {};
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

      const syncNow = async () => {
        if (!config.sync || !config.sync.endpoint) return;
        if (!navigator.onLine) {
          pendingSync = true;
          updateNetworkUI();
          return;
        }

        try {
          if (config.sync.onSyncStart) config.sync.onSyncStart();
          await fetch(config.sync.endpoint, {
            method: config.sync.method || 'POST',
            headers: { 'Content-Type': 'application/json', ...(config.sync.headers || {}) },
            body: JSON.stringify({ app: name, data: rawData, timestamp: Date.now() }),
          });
          pendingSync = false;
          if (config.sync.onSyncSuccess) config.sync.onSyncSuccess();
        } catch (err) {
          pendingSync = true;
          if (config.sync.onSyncError) config.sync.onSyncError(err);
        }
        updateNetworkUI();
      };

      const persistAndSync = async () => {
        await idbSet(name, rawData);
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

      // Dapatkan nilai daripada state atau computed properties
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
        // 1. Kemas kini ku-text (menyokong data & computed)
        rootEl.querySelectorAll('[ku-text]').forEach((el) => {
          const key = el.getAttribute('ku-text');
          const val = resolveValue(key);
          if (val !== undefined) el.textContent = val;
        });

        // 2. Kemas kini ku-bind
        rootEl.querySelectorAll('[ku-bind]').forEach((el) => {
          const key = el.getAttribute('ku-bind');
          if (key in rawData && el.value !== rawData[key]) {
            el.value = rawData[key];
          }
        });

        // 3. Kemas kini ku-for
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
