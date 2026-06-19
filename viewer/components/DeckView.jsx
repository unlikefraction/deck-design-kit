import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { marked } from 'marked';
import { CaretLeft, CaretRight, CircleNotch, Presentation, Warning } from '@phosphor-icons/react';
import { api } from '../lib/api.js';
import SlideStage from './SlideStage.jsx';

export default function DeckView({ path, reloadKey }) {
  const [deck, setDeck] = useState(null);
  const [page, setPage] = useState(0);
  const [speakerMode, setSpeakerMode] = useState(false);

  useEffect(() => {
    api.deck(path).then((d) => {
      setDeck(d);
      setPage((p) => Math.min(p, Math.max(0, d.slides.length - 1)));
    });
  }, [path, reloadKey]);

  const total = deck?.slides.length || 0;
  const go = useCallback((delta) => setPage((p) => Math.min(total - 1, Math.max(0, p + delta))), [total]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowRight' || e.key === 'PageDown') go(1);
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  const slide = deck?.slides[page];
  const isSpeaker = deck?.kind === 'speaker';
  const notesHtml = useMemo(
    () => (slide?.speakerNotes ? marked.parse(slide.speakerNotes) : ''),
    [slide]
  );

  if (!deck) {
    return <div className="loading"><CircleNotch size={18} className="spin" /> loading deck…</div>;
  }
  if (total === 0) {
    return <div className="deckview"><div className="empty" style={{ margin: 'auto' }}>No slides in this deck yet.</div></div>;
  }

  const showSpeaker = isSpeaker && speakerMode;

  return (
    <div className="deckview">
      {deck.warnings?.length > 0 && (
        <div className="warnbar">
          <Warning size={14} weight="fill" /> {deck.warnings[0]}
          {deck.warnings.length > 1 ? ` (+${deck.warnings.length - 1} more)` : ''}
        </div>
      )}

      <SlideStage slide={slide} mode={showSpeaker ? 'speaker' : 'present'} notesHtml={notesHtml} />

      <div className="deck-toolbar">
        <button className="nav-btn" onClick={() => go(-1)} disabled={page === 0} title="Previous (←)">
          <CaretLeft size={16} weight="bold" />
        </button>
        <span className="page-count">{page + 1} / {total}</span>
        <button className="nav-btn" onClick={() => go(1)} disabled={page === total - 1} title="Next (→)">
          <CaretRight size={16} weight="bold" />
        </button>

        {isSpeaker && (
          <button
            className={`notes-toggle ${speakerMode ? 'on' : ''}`}
            onClick={() => setSpeakerMode((s) => !s)}
            title="Toggle speaker notes view"
          >
            <Presentation size={14} weight={speakerMode ? 'fill' : 'regular'} />
            speaker notes
          </button>
        )}
      </div>
    </div>
  );
}
