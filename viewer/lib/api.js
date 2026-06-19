async function j(url, opts) {
  const res = await fetch(url, opts);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

export const api = {
  config: () => j('/api/config'),
  tree: (path) => j(`/api/tree?path=${encodeURIComponent(path ?? '')}`),
  deck: (path) => j(`/api/deck?path=${encodeURIComponent(path)}`),
  getView: (folder) => j(`/api/view?folder=${encodeURIComponent(folder ?? '')}`),
  saveView: (folder, view) =>
    j(`/api/view?folder=${encodeURIComponent(folder ?? '')}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(view),
    }),
};

// Subscribe to live-reload events pushed by the dev plugin.
// Returns an unsubscribe fn. cb receives the changed deck-root-relative path.
export function onDeckChange(cb) {
  if (!import.meta.hot) return () => {};
  const handler = (data) => cb(data?.path || '');
  import.meta.hot.on('deck:changed', handler);
  return () => {
    try {
      import.meta.hot.off?.('deck:changed', handler);
    } catch {}
  };
}
