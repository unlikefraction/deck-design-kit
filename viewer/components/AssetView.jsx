import React from 'react';
import { File as FileIcon } from '@phosphor-icons/react';

// Renders an opened image, PDF, or other file from the deck root.
export default function AssetView({ tab }) {
  const src = `/__deck__/${tab.id}`;

  if (tab.type === 'image') {
    return <div className="assetview"><img src={src} alt={tab.title} /></div>;
  }
  if (tab.type === 'pdf') {
    return (
      <div className="pdfview">
        <iframe title={tab.title} src={`${src}#view=FitH`} />
      </div>
    );
  }
  return (
    <div className="fileview">
      <FileIcon size={40} weight="thin" />
      <div>{tab.title}</div>
      <a href={src} target="_blank" rel="noreferrer" style={{ color: 'var(--detailed)', fontSize: 13 }}>open raw</a>
    </div>
  );
}
