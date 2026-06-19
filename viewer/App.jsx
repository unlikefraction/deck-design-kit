import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CircleNotch } from '@phosphor-icons/react';
import { api, onDeckChange } from './lib/api.js';
import Tabs from './components/Tabs.jsx';
import Home from './components/Home.jsx';
import DeckView from './components/DeckView.jsx';
import AssetView from './components/AssetView.jsx';

// Open tabs are session-only: kept in sessionStorage (per launched folder) so they
// survive viewer reloads, and reset when the browser tab closes. Nothing is written
// to disk — same model as the Home tree's expand state.
const tabsKey = (folder) => `deckkit:tabs:${folder}`;
const readTabs = (folder) => {
  try {
    const r = JSON.parse(sessionStorage.getItem(tabsKey(folder)) || 'null');
    if (!r || !Array.isArray(r.tabs)) return { tabs: [], active: 'home' };
    return { tabs: r.tabs, active: typeof r.active === 'string' ? r.active : 'home' };
  } catch {
    return { tabs: [], active: 'home' };
  }
};
const writeTabs = (folder, v) => {
  try {
    const tabs = (v.tabs || []).filter((t) => t.id !== 'home'); // home is implicit
    sessionStorage.setItem(tabsKey(folder), JSON.stringify({ tabs, active: v.active || 'home' }));
  } catch {}
};

export default function App() {
  const [folder, setFolder] = useState(null);
  const [tabs, setTabs] = useState([]); // excludes the implicit home tab
  const [active, setActive] = useState('home');
  const [reloadKey, setReloadKey] = useState(0);
  const ready = useRef(false);

  // boot: load which folder we're viewing + this session's open tabs
  useEffect(() => {
    (async () => {
      const cfg = await api.config();
      const view = readTabs(cfg.folder);
      setTabs(view.tabs);
      setActive(view.active);
      setFolder(cfg.folder);
      ready.current = true;
    })();
  }, []);

  // persist tab state to the session whenever it changes after boot
  useEffect(() => {
    if (!ready.current || folder === null) return;
    writeTabs(folder, { tabs, active });
  }, [tabs, active, folder]);

  // live reload: any deck-root change re-pulls open views
  useEffect(() => onDeckChange(() => setReloadKey((k) => k + 1)), []);

  const openTab = useCallback((tab) => {
    setTabs((prev) => (prev.some((t) => t.id === tab.id) ? prev : [...prev, tab]));
    setActive(tab.id);
  }, []);

  const closeTab = useCallback((id) => {
    setTabs((prev) => {
      const idx = prev.findIndex((t) => t.id === id);
      const next = prev.filter((t) => t.id !== id);
      setActive((cur) => {
        if (cur !== id) return cur;
        const neighbor = next[idx] || next[idx - 1];
        return neighbor ? neighbor.id : 'home';
      });
      return next;
    });
  }, []);

  const reorder = useCallback((from, to) => {
    setTabs((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }, []);

  if (folder === null) {
    return (
      <div className="loading">
        <CircleNotch size={18} className="spin" /> loading…
      </div>
    );
  }

  const activeTab = active === 'home' ? null : tabs.find((t) => t.id === active);

  return (
    <div className="app">
      <Tabs tabs={tabs} active={active} onSelect={setActive} onClose={closeTab} onReorder={reorder} />
      <div className="body">
        {active === 'home' && <Home folder={folder} reloadKey={reloadKey} onOpen={openTab} />}
        {activeTab?.type === 'deck' && (
          <DeckView key={activeTab.id} path={activeTab.id} reloadKey={reloadKey} />
        )}
        {(activeTab?.type === 'image' || activeTab?.type === 'file' || activeTab?.type === 'pdf') && (
          <AssetView tab={activeTab} />
        )}
      </div>
    </div>
  );
}
