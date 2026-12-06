import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Cloud, CloudOff, RefreshCw, Lock } from 'lucide-react';
import { loadCache, saveCache, pushToGas, pullFromGas, DEFAULT_SETTINGS } from './utils/storage';
import { MENU_ITEMS } from './config/menuConfig';

export default function App() {
  const initial = loadCache();
  const [activeTab, setActiveTab] = useState(MENU_ITEMS[0].id);
  const [products, setProducts] = useState(initial.products);
  const [transactions, setTransactions] = useState(initial.transactions);
  const [settings, setSettings] = useState(initial.settings);
  const [syncQueue, setSyncQueue] = useState(initial.queue);
  const [syncing, setSyncing] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const isSyncingRef = useRef(false);

  const backgroundSync = useCallback(async (currentSettings = settings, currentQueue = syncQueue) => {
    if (!currentSettings.gasUrl || isSyncingRef.current) return;
    isSyncingRef.current = true;
    setSyncing(true);

    try {
      // 1. Kirim antrean offline tertunda terlebih dahulu
      const remainingQueue = [];
      for (const item of currentQueue) {
        const ok = await pushToGas(currentSettings.gasUrl, item);
        if (!ok) remainingQueue.push(item);
      }
      if (remainingQueue.length !== currentQueue.length) {
        setSyncQueue(remainingQueue);
        saveCache('QUEUE', remainingQueue);
      }

      // 2. Tarik state terbaru dari 1 database pusat (otomatis mendeteksi ssId pusat)
      const remote = await pullFromGas(currentSettings.gasUrl, currentSettings.spreadsheetId);
      if (remote && remote.status === 'success' && remote.data) {
        const centralSsId = remote.ssId || currentSettings.spreadsheetId;
        const centralSsUrl = remote.spreadsheetUrl || currentSettings.spreadsheetUrl;

        if (Array.isArray(remote.data.products) && remainingQueue.length === 0) {
          setProducts(remote.data.products);
          saveCache('PRODUCTS', remote.data.products);
        }
        if (Array.isArray(remote.data.transactions) && remainingQueue.length === 0) {
          setTransactions(remote.data.transactions);
          saveCache('TRANSACTIONS', remote.data.transactions);
        }

        const mergedSettings = {
          ...currentSettings,
          ...(remote.data.settings || {}),
          gasUrl: currentSettings.gasUrl,
          spreadsheetId: centralSsId,
          spreadsheetUrl: centralSsUrl
        };
        setSettings(mergedSettings);
        saveCache('SETTINGS', mergedSettings);
      }
    } finally {
      isSyncingRef.current = false;
      setSyncing(false);
    }
  }, [settings, syncQueue]);

  // Auto-sync saat pertama dibuka, saat pindah tab, saat online/fokus, dan setiap 8 detik di latar belakang
  useEffect(() => {
    backgroundSync();

    const intervalId = setInterval(() => {
      if (document.visibilityState === 'visible') {
        backgroundSync();
      }
    }, 8000);

    const onFocusOrOnline = () => backgroundSync();
    window.addEventListener('online', onFocusOrOnline);
    window.addEventListener('focus', onFocusOrOnline);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('online', onFocusOrOnline);
      window.removeEventListener('focus', onFocusOrOnline);
    };
  }, [backgroundSync]);

  const enqueueOrPush = useCallback(async (payload, currentSettings = settings) => {
    if (!currentSettings.gasUrl) return false;
    const ok = await pushToGas(currentSettings.gasUrl, payload);
    if (!ok) {
      setSyncQueue(prev => {
        const next = [...prev, payload];
        saveCache('QUEUE', next);
        return next;
      });
    }
    return !!ok;
  }, [settings]);

  const actions = useMemo(() => ({
    addTransaction: async (tx) => {
      const updatedTx = [tx, ...transactions];
      setTransactions(updatedTx);
      saveCache('TRANSACTIONS', updatedTx);

      const qtySoldMap = {};
      (tx.items || []).forEach(i => {
        qtySoldMap[i.id] = (qtySoldMap[i.id] || 0) + Number(i.qty || 0);
      });

      const updatedProducts = products.map(p => {
        if (qtySoldMap[p.id]) {
          return { ...p, stock: Math.max(0, Number(p.stock ?? 0) - qtySoldMap[p.id]) };
        }
        return p;
      });
      setProducts(updatedProducts);
      saveCache('PRODUCTS', updatedProducts);

      await enqueueOrPush({ ssId: settings.spreadsheetId, action: 'addTransaction', data: tx });
    },

    updateTransaction: async (updatedTx) => {
      const nextTxs = transactions.map(t => (t.id === updatedTx.id ? updatedTx : t));
      setTransactions(nextTxs);
      saveCache('TRANSACTIONS', nextTxs);
      await enqueueOrPush({ ssId: settings.spreadsheetId, action: 'syncTransactions', data: nextTxs });
    },

    deleteTransaction: async (txId, restoreStock = true) => {
      const target = transactions.find(t => t.id === txId);
      const nextTxs = transactions.filter(t => t.id !== txId);
      setTransactions(nextTxs);
      saveCache('TRANSACTIONS', nextTxs);
      await enqueueOrPush({ ssId: settings.spreadsheetId, action: 'syncTransactions', data: nextTxs });

      if (restoreStock && target && Array.isArray(target.items)) {
        const restoreMap = {};
        target.items.forEach(i => {
          restoreMap[i.id] = (restoreMap[i.id] || 0) + Number(i.qty || 0);
        });
        const nextProds = products.map(p =>
          restoreMap[p.id] ? { ...p, stock: Number(p.stock ?? 0) + restoreMap[p.id] } : p
        );
        setProducts(nextProds);
        saveCache('PRODUCTS', nextProds);
        await enqueueOrPush({ ssId: settings.spreadsheetId, action: 'syncProducts', data: nextProds });
      }
    },

    saveProducts: async (updatedProducts) => {
      setProducts(updatedProducts);
      saveCache('PRODUCTS', updatedProducts);
      await enqueueOrPush({
        ssId: settings.spreadsheetId,
        action: 'syncProducts',
        data: updatedProducts
      });
    },

    saveSettings: async (updatedSettings) => {
      setSettings(updatedSettings);
      saveCache('SETTINGS', updatedSettings);
      await enqueueOrPush(
        {
          ssId: updatedSettings.spreadsheetId,
          action: 'saveSettings',
          data: updatedSettings
        },
        updatedSettings
      );
    },

    connectSpreadsheet: async (newSettings) => {
      setSyncing(true);
      setSettings(newSettings);
      saveCache('SETTINGS', newSettings);

      const res = await pushToGas(newSettings.gasUrl, {
        ssId: newSettings.spreadsheetId,
        action: 'initSpreadsheet',
        data: { spreadsheetUrl: newSettings.spreadsheetUrl }
      });

      if (res && res.data) {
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
        setSyncing(false);
        return true;
      }
      setSyncing(false);
      return false;
    },

    pushFullDatabase: async () => {
      setSyncing(true);
      await enqueueOrPush({
        ssId: settings.spreadsheetId,
        action: 'restoreAll',
        data: { products, transactions, settings }
      });
      setSyncing(false);
    },

    restoreBackup: async (backupData) => {
      setSyncing(true);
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

      await enqueueOrPush({
        ssId: nextSettings.spreadsheetId,
        action: 'restoreAll',
        data: { products: nextProds, transactions: nextTxs, settings: nextSettings }
      });
      setSyncing(false);
    },

    clearTransactions: async () => {
      setTransactions([]);
      saveCache('TRANSACTIONS', []);
      await enqueueOrPush({
        ssId: settings.spreadsheetId,
        action: 'syncTransactions',
        data: []
      });
    }
  }), [transactions, products, settings, enqueueOrPush]);

  const handleSwitchTab = (tabId) => {
    setActiveTab(tabId);
    backgroundSync();
  };

  const activeMenu = MENU_ITEMS.find(m => m.id === activeTab) || MENU_ITEMS[0];
  const ActiveComponent = activeMenu.component;

  return (
    <div className="min-h-screen flex flex-col text-slate-900 pb-24 md:pb-8">
      <header className="bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 text-white sticky top-0 z-30 border-b-2 border-slate-800 shadow-lg">
        <div className="max-w-6xl mx-auto px-4 py-2.5 flex items-center justify-between">
          <div>
            <h1 className="font-extrabold text-sm sm:text-base tracking-tight">{settings.storeName}</h1>
            <p className="text-[10px] text-emerald-400 font-semibold">POS UMKM 3D • Waktu WITA</p>
          </div>

          <nav className="hidden md:flex items-center gap-1.5">
            {MENU_ITEMS.map(item => {
              const Icon = item.icon;
              const isSettingsLocked = item.id === 'settings' && !isAdmin;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSwitchTab(item.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all border-b-2 ${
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
            onClick={() => backgroundSync()}
            className="flex items-center gap-1.5 text-[11px] font-bold bg-slate-800 hover:bg-slate-700 border border-slate-700 border-b-2 px-3 py-1.5 rounded-xl active:translate-y-0.5 transition"
            title="Sinkronkan dengan Database Pusat"
          >
            {syncing ? (
              <RefreshCw className="w-3.5 h-3.5 text-amber-400 animate-spin" />
            ) : settings.spreadsheetId ? (
              <Cloud className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <CloudOff className="w-3.5 h-3.5 text-slate-400" />
            )}
            <span className="hidden sm:inline">
              {syncing ? 'Sinkron...' : syncQueue.length > 0 ? `Antrean (${syncQueue.length})` : settings.spreadsheetId ? 'Terhubung Pusat' : 'Menunggu Pusat'}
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
          syncing={syncing}
          isAdmin={isAdmin}
          setIsAdmin={setIsAdmin}
        />
      </main>

      <nav
        style={{ gridTemplateColumns: `repeat(${MENU_ITEMS.length}, minmax(0, 1fr))` }}
        className="md:hidden fixed bottom-2 inset-x-2 bg-white/95 backdrop-blur-md border border-white border-b-4 border-b-slate-300 rounded-2xl shadow-2xl z-30 grid h-16 px-1"
      >
        {MENU_ITEMS.map(item => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          const isSettingsLocked = item.id === 'settings' && !isAdmin;
          return (
            <button
              key={item.id}
              onClick={() => handleSwitchTab(item.id)}
              className={`flex flex-col items-center justify-center gap-1 my-1 mx-0.5 rounded-xl text-[10px] font-bold transition-all ${
                active
                  ? 'bg-gradient-to-b from-emerald-500 to-emerald-600 text-white shadow-md -translate-y-0.5 border-b-2 border-emerald-800'
                  : 'text-slate-500'
              }`}
            >
              <div className="relative">
                <Icon className={`w-4 h-4 ${active ? 'stroke-[2.5]' : ''}`} />
                {isSettingsLocked && (
                  <Lock className={`w-2.5 h-2.5 absolute -top-1 -right-2 ${active ? 'text-amber-200' : 'text-amber-500'}`} />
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