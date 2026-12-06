import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Cloud, CloudOff, RefreshCw, Lock } from 'lucide-react';
import {
  loadCache,
  saveCache,
  pushToGas,
  pullFromGas,
  checkGasVersion,
  DEFAULT_SETTINGS,
  ADMIN_CODE
} from './utils/storage';
import { MENU_ITEMS } from './config/menuConfig';

const TAB_STORAGE_KEY = 'umkm_pos_active_tab';
const ADMIN_SESSION_KEY = 'umkm_pos_admin_session';

export default function App() {
  const initial = loadCache();

  const [activeTab, setActiveTab] = useState(() => {
    const savedTab = localStorage.getItem(TAB_STORAGE_KEY);
    return MENU_ITEMS.some(m => m.id === savedTab) ? savedTab : MENU_ITEMS[0].id;
  });

  const [isAdmin, setIsAdmin] = useState(() => {
    return sessionStorage.getItem(ADMIN_SESSION_KEY) === '1';
  });

  const [products, setProducts] = useState(initial.products);
  const [transactions, setTransactions] = useState(initial.transactions);
  const [settings, setSettings] = useState(initial.settings);
  const [syncQueue, setSyncQueue] = useState(initial.queue);
  const [manualSyncing, setManualSyncing] = useState(false);

  const isSyncingRef = useRef(false);
  const serverVersionRef = useRef(initial.lastModified || '0');
  const mutationLockUntilRef = useRef(0);
  const channelRef = useRef(null);
  const latestStateRef = useRef({ products, transactions, settings, isAdmin });

  useEffect(() => {
    latestStateRef.current = { products, transactions, settings, isAdmin };
  }, [products, transactions, settings, isAdmin]);

  useEffect(() => {
    localStorage.setItem(TAB_STORAGE_KEY, activeTab);
  }, [activeTab]);

  const lockMutation = (ms = 5000) => {
    mutationLockUntilRef.current = Date.now() + ms;
  };

  const broadcastLocalUpdate = useCallback(() => {
    if (channelRef.current) {
      channelRef.current.postMessage({ type: 'SYNC_CACHE', ts: Date.now() });
    }
  }, []);

  useEffect(() => {
    const syncFromStorage = () => {
      const fresh = loadCache();
      serverVersionRef.current = fresh.lastModified || serverVersionRef.current;
      setProducts(fresh.products);
      setTransactions(fresh.transactions);
      setSettings(fresh.settings);
      setSyncQueue(fresh.queue);
    };

    window.addEventListener('storage', syncFromStorage);

    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('umkm_pos_realtime_channel');
      channelRef.current = ch;
      ch.onmessage = syncFromStorage;
      return () => {
        window.removeEventListener('storage', syncFromStorage);
        ch.close();
      };
    }

    return () => window.removeEventListener('storage', syncFromStorage);
  }, []);

  const syncIfChanged = useCallback(async ({ forcePull = false, showSpinner = false, overrideAdmin = null } = {}) => {
    const current = latestStateRef.current;
    if (!current.settings.gasUrl || isSyncingRef.current) return;
    if (!forcePull && Date.now() < mutationLockUntilRef.current) return;

    const effectiveAdmin = overrideAdmin !== null ? overrideAdmin : current.isAdmin;
    const adminKey = effectiveAdmin ? ADMIN_CODE : '';

    isSyncingRef.current = true;
    if (showSpinner) setManualSyncing(true);

    try {
      // 1. Kirim antrean offline jika ada
      const currentQueue = JSON.parse(localStorage.getItem('umkm_pos_sync_queue') || '[]');
      const remainingQueue = [];
      let pushedAny = false;

      for (const item of currentQueue) {
        const res = await pushToGas(current.settings.gasUrl, item, adminKey);
        if (res) {
          pushedAny = true;
          if (res.lastModified) serverVersionRef.current = String(res.lastModified);
        } else {
          remainingQueue.push(item);
        }
      }

      if (remainingQueue.length !== currentQueue.length) {
        setSyncQueue(remainingQueue);
        saveCache('QUEUE', remainingQueue);
      }

      if (remainingQueue.length > 0) return;
      if (!forcePull && Date.now() < mutationLockUntilRef.current) return;

      // 2. Cek apakah ada perubahan di server (tanpa menarik seluruh data jika versi sama)
      if (!forcePull && !pushedAny) {
        const meta = await checkGasVersion(current.settings.gasUrl, current.settings.spreadsheetId);
        if (!meta) return;

        const remoteVersion = String(meta.lastModified || '0');
        const hasLocalData = latestStateRef.current.products.length > 0 || latestStateRef.current.transactions.length > 0;
        if (remoteVersion === serverVersionRef.current && hasLocalData) {
          return; // Tidak ada perubahan -> 0 beban server
        }
      }

      // 3. Tarik data lengkap hanya karena ada perubahan atau diminta manual
      const remote = await pullFromGas(current.settings.gasUrl, current.settings.spreadsheetId, adminKey);
      if (remote && remote.status === 'success' && remote.data) {
        if (!forcePull && Date.now() < mutationLockUntilRef.current) return;

        if (remote.lastModified) {
          serverVersionRef.current = String(remote.lastModified);
        }

        const centralSsId = remote.ssId || current.settings.spreadsheetId;
        const centralSsUrl = remote.spreadsheetUrl || current.settings.spreadsheetUrl;

        if (Array.isArray(remote.data.products)) {
          if (JSON.stringify(remote.data.products) !== JSON.stringify(latestStateRef.current.products)) {
            setProducts(remote.data.products);
            saveCache('PRODUCTS', remote.data.products);
          }
        }

        if (Array.isArray(remote.data.transactions)) {
          if (JSON.stringify(remote.data.transactions) !== JSON.stringify(latestStateRef.current.transactions)) {
            setTransactions(remote.data.transactions);
            saveCache('TRANSACTIONS', remote.data.transactions);
          }
        }

        if (!effectiveAdmin) {
          const mergedSettings = {
            ...latestStateRef.current.settings,
            ...(remote.data.settings || {}),
            gasUrl: latestStateRef.current.settings.gasUrl,
            spreadsheetId: centralSsId,
            spreadsheetUrl: centralSsUrl
          };

          if (JSON.stringify(mergedSettings) !== JSON.stringify(latestStateRef.current.settings)) {
            setSettings(mergedSettings);
            saveCache('SETTINGS', mergedSettings);
          }
        }
      }
    } finally {
      isSyncingRef.current = false;
      if (showSpinner) setManualSyncing(false);
    }
  }, []);

  const handleSetIsAdmin = useCallback((nextAdminState) => {
    setIsAdmin(nextAdminState);
    if (nextAdminState) {
      sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
      syncIfChanged({ forcePull: true, showSpinner: false, overrideAdmin: true });
    } else {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
      setProducts(prev => {
        const sanitized = prev.map(({ costPrice, ...rest }) => rest);
        saveCache('PRODUCTS', sanitized);
        return sanitized;
      });
    }
  }, [syncIfChanged]);

  useEffect(() => {
    // Sinkronisasi awal secara senyap tanpa spinner mengganggu
    syncIfChanged({ forcePull: false, showSpinner: false });

    // Interval hemat (25 detik) hanya mengecek angka versi ringan jika tab terlihat
    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') {
        syncIfChanged({ forcePull: false, showSpinner: false });
      }
    }, 25000);

    const onWakeUp = () => {
      if (document.visibilityState === 'visible') {
        syncIfChanged({ forcePull: false, showSpinner: false });
      }
    };

    window.addEventListener('online', onWakeUp);
    window.addEventListener('focus', onWakeUp);
    document.addEventListener('visibilitychange', onWakeUp);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('online', onWakeUp);
      window.removeEventListener('focus', onWakeUp);
      document.removeEventListener('visibilitychange', onWakeUp);
    };
  }, [syncIfChanged]);

  const pushImmediate = useCallback(async (payload, targetSettings = settings) => {
    if (!targetSettings.gasUrl) return false;
    const adminKey = latestStateRef.current.isAdmin ? ADMIN_CODE : '';
    const res = await pushToGas(targetSettings.gasUrl, payload, adminKey);
    if (res) {
      if (res.lastModified) serverVersionRef.current = String(res.lastModified);
      return true;
    }
    setSyncQueue(prev => {
      const next = [...prev, payload];
      saveCache('QUEUE', next);
      return next;
    });
    return false;
  }, [settings]);

  const actions = useMemo(() => ({
    addTransaction: async (tx) => {
      lockMutation();
      const updatedTx = [tx, ...transactions];
      setTransactions(updatedTx);
      saveCache('TRANSACTIONS', updatedTx);

      const qtySoldMap = {};
      (tx.items || []).forEach(i => {
        qtySoldMap[i.id] = (qtySoldMap[i.id] || 0) + Number(i.qty || 0);
      });

      const updatedProducts = products.map(p =>
        qtySoldMap[p.id] ? { ...p, stock: Math.max(0, Number(p.stock ?? 0) - qtySoldMap[p.id]) } : p
      );
      setProducts(updatedProducts);
      saveCache('PRODUCTS', updatedProducts);
      broadcastLocalUpdate();

      return await pushImmediate({ ssId: settings.spreadsheetId, action: 'addTransaction', data: tx });
    },

    updateTransaction: async (updatedTx) => {
      lockMutation();
      const oldTx = transactions.find(t => t.id === updatedTx.id);
      const nextTxs = transactions.map(t => (t.id === updatedTx.id ? updatedTx : t));
      setTransactions(nextTxs);
      saveCache('TRANSACTIONS', nextTxs);

      if (!latestStateRef.current.isAdmin) {
        broadcastLocalUpdate();
        return await pushImmediate({
          ssId: settings.spreadsheetId,
          action: 'syncTransactions',
          data: nextTxs
        });
      }

      let nextProds = products;
      if (oldTx && Array.isArray(oldTx.items) && Array.isArray(updatedTx.items)) {
        const oldQtyMap = {};
        oldTx.items.forEach(i => {
          oldQtyMap[i.id] = (oldQtyMap[i.id] || 0) + Number(i.qty || 0);
        });

        const newQtyMap = {};
        updatedTx.items.forEach(i => {
          newQtyMap[i.id] = (newQtyMap[i.id] || 0) + Number(i.qty || 0);
        });

        const allIds = new Set([...Object.keys(oldQtyMap), ...Object.keys(newQtyMap)]);
        nextProds = products.map(p => {
          if (!allIds.has(p.id)) return p;
          const deltaRestore = (oldQtyMap[p.id] || 0) - (newQtyMap[p.id] || 0);
          return { ...p, stock: Math.max(0, Number(p.stock ?? 0) + deltaRestore) };
        });

        setProducts(nextProds);
        saveCache('PRODUCTS', nextProds);
      }

      broadcastLocalUpdate();
      return await pushImmediate({
        ssId: settings.spreadsheetId,
        action: 'syncTransactionsAndProducts',
        data: { transactions: nextTxs, products: nextProds }
      });
    },

    deleteTransaction: async (txId, restoreStock = true) => {
      if (!latestStateRef.current.isAdmin) return false;
      lockMutation();
      const target = transactions.find(t => t.id === txId);
      const nextTxs = transactions.filter(t => t.id !== txId);
      setTransactions(nextTxs);
      saveCache('TRANSACTIONS', nextTxs);

      let nextProds = products;
      if (restoreStock && target && Array.isArray(target.items)) {
        const restoreMap = {};
        target.items.forEach(i => {
          restoreMap[i.id] = (restoreMap[i.id] || 0) + Number(i.qty || 0);
        });
        nextProds = products.map(p =>
          restoreMap[p.id] ? { ...p, stock: Number(p.stock ?? 0) + restoreMap[p.id] } : p
        );
        setProducts(nextProds);
        saveCache('PRODUCTS', nextProds);
      }

      broadcastLocalUpdate();
      return await pushImmediate({
        ssId: settings.spreadsheetId,
        action: 'syncTransactionsAndProducts',
        data: { transactions: nextTxs, products: nextProds }
      });
    },

    saveProducts: async (updatedProducts) => {
      if (!latestStateRef.current.isAdmin) return false;
      lockMutation();
      setProducts(updatedProducts);
      saveCache('PRODUCTS', updatedProducts);
      broadcastLocalUpdate();
      return await pushImmediate({
        ssId: settings.spreadsheetId,
        action: 'syncProducts',
        data: updatedProducts
      });
    },

    saveSettings: async (updatedSettings) => {
      if (!latestStateRef.current.isAdmin) return false;
      lockMutation(8000);
      setSettings(updatedSettings);
      saveCache('SETTINGS', updatedSettings);
      broadcastLocalUpdate();
      return await pushImmediate(
        {
          ssId: updatedSettings.spreadsheetId,
          action: 'saveSettings',
          data: updatedSettings
        },
        updatedSettings
      );
    },

    connectSpreadsheet: async (newSettings) => {
      if (!latestStateRef.current.isAdmin) return false;
      lockMutation(8000);
      setManualSyncing(true);
      setSettings(newSettings);
      saveCache('SETTINGS', newSettings);

      const res = await pushToGas(
        newSettings.gasUrl,
        {
          ssId: newSettings.spreadsheetId,
          action: 'initSpreadsheet',
          data: { spreadsheetUrl: newSettings.spreadsheetUrl }
        },
        ADMIN_CODE
      );

      if (res && res.data) {
        if (res.lastModified) serverVersionRef.current = String(res.lastModified);
        const newProds = res.data.products || [];
        const newTxs = res.data.transactions || [];
        const mergedSet = {
          ...DEFAULT_SETTINGS,
          ...newSettings,
          ...(res.data.settings || {}),
          gasUrl: newSettings.gasUrl,
          spreadsheetId: newSettings.spreadsheetId,
          spreadsheetUrl: newSettings.spreadsheetUrl
        };

        setProducts(newProds);
        setTransactions(newTxs);
        setSettings(mergedSet);

        saveCache('PRODUCTS', newProds);
        saveCache('TRANSACTIONS', newTxs);
        saveCache('SETTINGS', mergedSet);
        broadcastLocalUpdate();
        setManualSyncing(false);
        return true;
      }
      setManualSyncing(false);
      return false;
    },

    pushFullDatabase: async () => {
      if (!latestStateRef.current.isAdmin) return;
      lockMutation(8000);
      setManualSyncing(true);
      await pushImmediate({
        ssId: settings.spreadsheetId,
        action: 'restoreAll',
        data: { products, transactions, settings }
      });
      setManualSyncing(false);
    },

    restoreBackup: async (backupData) => {
      if (!latestStateRef.current.isAdmin) return;
      lockMutation(8000);
      setManualSyncing(true);
      const nextProds = backupData.products || [];
      const nextTxs = backupData.transactions || [];
      const nextSettings = backupData.settings
        ? {
            ...settings,
            ...backupData.settings,
            gasUrl: settings.gasUrl,
            spreadsheetId: settings.spreadsheetId,
            spreadsheetUrl: settings.spreadsheetUrl
          }
        : settings;

      setProducts(nextProds);
      setTransactions(nextTxs);
      setSettings(nextSettings);

      saveCache('PRODUCTS', nextProds);
      saveCache('TRANSACTIONS', nextTxs);
      saveCache('SETTINGS', nextSettings);
      broadcastLocalUpdate();

      await pushImmediate({
        ssId: nextSettings.spreadsheetId,
        action: 'restoreAll',
        data: { products: nextProds, transactions: nextTxs, settings: nextSettings }
      });
      setManualSyncing(false);
    },

    clearTransactions: async (restoreAllStock = true) => {
      if (!latestStateRef.current.isAdmin) return;
      lockMutation(8000);
      let nextProds = products;
      if (restoreAllStock && transactions.length > 0) {
        const restoreMap = {};
        transactions.forEach(tx => {
          (tx.items || []).forEach(i => {
            restoreMap[i.id] = (restoreMap[i.id] || 0) + Number(i.qty || 0);
          });
        });
        nextProds = products.map(p =>
          restoreMap[p.id] ? { ...p, stock: Number(p.stock ?? 0) + restoreMap[p.id] } : p
        );
        setProducts(nextProds);
        saveCache('PRODUCTS', nextProds);
      }

      setTransactions([]);
      saveCache('TRANSACTIONS', []);
      broadcastLocalUpdate();

      await pushImmediate({
        ssId: settings.spreadsheetId,
        action: 'syncTransactionsAndProducts',
        data: { transactions: [], products: nextProds }
      });
    }
  }), [transactions, products, settings, pushImmediate, broadcastLocalUpdate]);

  const handleSwitchTab = (tabId) => {
    setActiveTab(tabId);
  };

  const activeMenu = MENU_ITEMS.find(m => m.id === activeTab) || MENU_ITEMS[0];
  const ActiveComponent = activeMenu.component;

  return (
    <div className="min-h-screen flex flex-col text-slate-900 pb-24 md:pb-8">
      <header className="bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 text-white sticky top-0 z-30 border-b-2 border-slate-800 shadow-lg">
        <div className="max-w-6xl mx-auto px-4 py-2.5 flex items-center justify-between">
          <div>
            <h1 className="font-extrabold text-sm sm:text-base tracking-tight">{settings.storeName}</h1>
            <p className="text-[10px] text-emerald-400 font-semibold">POS UMKM 3D • Real-Time WITA</p>
          </div>

          <nav className="hidden md:flex items-center gap-1">
            {MENU_ITEMS.map(item => {
              const Icon = item.icon;
              const isSettingsLocked = item.id === 'settings' && !isAdmin;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSwitchTab(item.id)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all border-b-2 ${
                    activeTab === item.id
                      ? 'bg-gradient-to-b from-emerald-500 to-emerald-600 text-white border-emerald-800 shadow-md -translate-y-0.5'
                      : 'text-slate-300 border-transparent hover:bg-slate-800/80'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                  {isSettingsLocked && <Lock className="w-3 h-3 text-amber-400" />}
                </button>
              );
            })}
          </nav>

          <button
            onClick={() => syncIfChanged({ forcePull: true, showSpinner: true })}
            className="flex items-center gap-1.5 text-[11px] font-bold bg-slate-800 hover:bg-slate-700 border border-slate-700 border-b-2 px-3 py-1.5 rounded-xl active:translate-y-0.5 transition"
            title="Tarik Ulang Manual dari Pusat"
          >
            {manualSyncing ? (
              <RefreshCw className="w-3.5 h-3.5 text-amber-400 animate-spin" />
            ) : settings.spreadsheetId ? (
              <Cloud className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <CloudOff className="w-3.5 h-3.5 text-slate-400" />
            )}
            <span className="hidden sm:inline">
              {manualSyncing
                ? 'Menyinkron...'
                : syncQueue.length > 0
                ? `Antrean (${syncQueue.length})`
                : settings.spreadsheetId
                ? 'Live Pusat'
                : 'Menunggu Pusat'}
            </span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-4 pt-4">
        <ActiveComponent
          products={products}
          transactions={transactions}
          settings={settings}
          actions={actions}
          syncing={manualSyncing}
          isAdmin={isAdmin}
          setIsAdmin={handleSetIsAdmin}
        />
      </main>

      <nav
        style={{ gridTemplateColumns: `repeat(${MENU_ITEMS.length}, minmax(0, 1fr))` }}
        className="md:hidden fixed bottom-2 inset-x-1.5 bg-white/95 backdrop-blur-md border border-white border-b-4 border-b-slate-300 rounded-2xl shadow-2xl z-30 grid h-16 px-0.5"
      >
        {MENU_ITEMS.map(item => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          const isSettingsLocked = item.id === 'settings' && !isAdmin;
          return (
            <button
              key={item.id}
              onClick={() => handleSwitchTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 my-1 mx-0.5 rounded-xl text-[9px] font-bold transition-all ${
                active
                  ? 'bg-gradient-to-b from-emerald-500 to-emerald-600 text-white shadow-md -translate-y-0.5 border-b-2 border-emerald-800'
                  : 'text-slate-500'
              }`}
            >
              <div className="relative">
                <Icon className={`w-4 h-4 ${active ? 'stroke-[2.5]' : ''}`} />
                {isSettingsLocked && (
                  <Lock
                    className={`w-2.5 h-2.5 absolute -top-1 -right-2 ${
                      active ? 'text-amber-200' : 'text-amber-500'
                    }`}
                  />
                )}
              </div>
              <span className="truncate max-w-full px-0.5">{item.mobileLabel || item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}