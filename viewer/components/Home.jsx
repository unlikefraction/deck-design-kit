import React, { useEffect, useState } from 'react';
import {
  Folder, FolderOpen, Article, Presentation, FilePdf,
  Image as ImageIcon, File as FileIcon, CaretRight, CaretDown, CircleNotch,
} from '@phosphor-icons/react';
import { api } from '../lib/api.js';

const INDENT = 16;
const isPdf = (n) => n.toLowerCase().endsWith('.pdf');
const HIDE = new Set(['view.json']);

// Which folders are expanded — persisted to sessionStorage so the tree survives
// viewer reloads (HMR / interface edits) but resets when the browser tab closes.
// The key is scoped per launched folder so different folders don't clobber each other.
const keyFor = (root) => `deckkit:tree-open:${root}`;
const readOpen = (key) => {
  try { return new Set(JSON.parse(sessionStorage.getItem(key) || '[]')); } catch { return new Set(); }
};
const writeOpen = (key, set) => {
  try { sessionStorage.setItem(key, JSON.stringify([...set])); } catch {}
};

export default function Home({ folder, reloadKey, onOpen }) {
  const root = folder || '';
  const storeKey = keyFor(root);
  // first visit this session: start with the root folder expanded
  useState(() => {
    if (sessionStorage.getItem(storeKey) === null) writeOpen(storeKey, new Set([root]));
    return null;
  });
  return (
    <div className="home">
      <FolderNode path={root} name={folder ? folder.split('/').pop() : 'deck'} depth={0} storeKey={storeKey} reloadKey={reloadKey} onOpen={onOpen} />
    </div>
  );
}

function Row({ depth, onClick, className, caret, icon, name, tag }) {
  return (
    <button className={`tree-row ${className || ''}`} style={{ paddingLeft: 8 + depth * INDENT }} onClick={onClick}>
      <span className="caret">{caret}</span>
      <span className="row-ico">{icon}</span>
      <span className="row-name">{name}</span>
      {tag && <span className="row-tag">{tag}</span>}
    </button>
  );
}

function FolderNode({ path, name, depth, storeKey, reloadKey, onOpen }) {
  const [open, setOpen] = useState(() => readOpen(storeKey).has(path));
  const [tree, setTree] = useState(null);
  const [loading, setLoading] = useState(false);

  const toggle = () =>
    setOpen((o) => {
      const next = !o;
      const set = readOpen(storeKey);
      next ? set.add(path) : set.delete(path);
      writeOpen(storeKey, set);
      return next;
    });

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    api.tree(path).then((t) => { setTree(t); setLoading(false); });
  }, [open, path, reloadKey]);

  const files = (tree?.files || []).filter((f) => !HIDE.has(f.name));
  const pdfs = files.filter((f) => isPdf(f.name));
  const others = files.filter((f) => !isPdf(f.name));

  return (
    <>
      <Row
        depth={depth}
        className="folder"
        onClick={toggle}
        caret={open ? <CaretDown size={12} weight="bold" /> : <CaretRight size={12} weight="bold" />}
        icon={open ? <FolderOpen size={16} weight="regular" /> : <Folder size={16} weight="regular" />}
        name={name}
      />
      {open && (
        <>
          {loading && !tree && (
            <div className="empty" style={{ paddingLeft: 8 + (depth + 1) * INDENT }}>
              <CircleNotch size={14} className="spin" />
            </div>
          )}
          {tree && (
            <>
              {tree.decks.map((d) => (
                <Row
                  key={d.path}
                  depth={depth + 1}
                  className={`deck ${d.kind}`}
                  onClick={() => onOpen({ id: d.path, type: 'deck', title: d.filename, kind: d.kind })}
                  caret={null}
                  icon={d.kind === 'speaker' ? <Presentation size={16} /> : <Article size={16} />}
                  name={d.filename}
                />
              ))}
              {tree.images.map((im) => (
                <Row
                  key={im.path}
                  depth={depth + 1}
                  onClick={() => onOpen({ id: im.path, type: 'image', title: im.name })}
                  caret={null}
                  icon={<ImageIcon size={16} />}
                  name={im.name}
                />
              ))}
              {pdfs.map((f) => (
                <Row
                  key={f.path}
                  depth={depth + 1}
                  onClick={() => onOpen({ id: f.path, type: 'pdf', title: f.name })}
                  caret={null}
                  icon={<FilePdf size={16} />}
                  name={f.name}
                />
              ))}
              {others.map((f) => (
                <Row
                  key={f.path}
                  depth={depth + 1}
                  onClick={() => onOpen({ id: f.path, type: 'file', title: f.name })}
                  caret={null}
                  icon={<FileIcon size={16} />}
                  name={f.name}
                />
              ))}
              {tree.folders.map((f) => (
                <FolderNode
                  key={f.path}
                  path={f.path}
                  name={f.name}
                  depth={depth + 1}
                  storeKey={storeKey}
                  reloadKey={reloadKey}
                  onOpen={onOpen}
                />
              ))}
              {tree.exists &&
                tree.decks.length + tree.images.length + files.length + tree.folders.length === 0 && (
                  <div className="empty" style={{ paddingLeft: 8 + (depth + 1) * INDENT }}>empty</div>
                )}
            </>
          )}
        </>
      )}
    </>
  );
}
