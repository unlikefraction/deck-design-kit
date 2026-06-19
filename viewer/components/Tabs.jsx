import React, { useRef, useState } from 'react';
import {
  House, Article, Presentation, FilePdf, Image as ImageIcon, File as FileIcon, X,
} from '@phosphor-icons/react';

const basename = (id) => id.split('/').pop();

function TabIcon({ tab }) {
  if (tab.type === 'image') return <ImageIcon size={15} weight="regular" />;
  if (tab.type === 'pdf') return <FilePdf size={15} weight="regular" />;
  if (tab.type === 'file') return <FileIcon size={15} weight="regular" />;
  if (tab.kind === 'speaker') return <Presentation size={15} weight="regular" />;
  return <Article size={15} weight="regular" />; // detailed deck
}

export default function Tabs({ tabs, active, onSelect, onClose, onReorder }) {
  const [dragIdx, setDragIdx] = useState(null);
  const overIdx = useRef(null);

  return (
    <div className="tabstrip" role="tablist">
      <button
        className={`tab home ${active === 'home' ? 'active' : ''}`}
        onClick={() => onSelect('home')}
        title="Home"
        role="tab"
      >
        <span className="tab-ico"><House size={17} weight={active === 'home' ? 'fill' : 'regular'} /></span>
      </button>

      {tabs.map((tab, i) => (
        <div
          key={tab.id}
          role="tab"
          className={[
            'tab',
            tab.kind ? `kind-${tab.kind}` : '',
            active === tab.id ? 'active' : '',
            dragIdx === i ? 'dragging' : '',
          ].join(' ')}
          title={tab.id}
          draggable
          onClick={() => onSelect(tab.id)}
          onDragStart={() => setDragIdx(i)}
          onDragOver={(e) => { e.preventDefault(); overIdx.current = i; }}
          onDragEnd={() => {
            if (dragIdx !== null && overIdx.current !== null && dragIdx !== overIdx.current) {
              onReorder(dragIdx, overIdx.current);
            }
            setDragIdx(null);
            overIdx.current = null;
          }}
        >
          <span className="tab-ico"><TabIcon tab={tab} /></span>
          <span className="tab-label">{basename(tab.id)}</span>
          <button
            className="tab-close"
            title="Close"
            onClick={(e) => { e.stopPropagation(); onClose(tab.id); }}
          >
            <X size={12} weight="bold" />
          </button>
        </div>
      ))}
    </div>
  );
}
