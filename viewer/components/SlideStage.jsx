import React, { useLayoutEffect, useRef, useState } from 'react';
import { buildSlideDoc, buildSpeakerDoc, STAGE_W, STAGE_H } from '../../src/shared/slideTemplate.js';

const PAD = 52; // matches .stage-wrap padding (26px * 2)

// Renders one slide inside an isolated iframe, scaled to fit while preserving the
// fixed 1920x1080 coordinate system. mode 'speaker' swaps in the speaker-study
// document (dimmed slide + background + notes) — the same output the speaker PDF uses.
export default function SlideStage({ slide, mode = 'present', notesHtml = '' }) {
  const wrapRef = useRef(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => {
      const availW = el.clientWidth - PAD;
      const availH = el.clientHeight - PAD;
      setScale(Math.max(0.05, Math.min(availW / STAGE_W, availH / STAGE_H)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const srcDoc = !slide
    ? ''
    : mode === 'speaker'
    ? buildSpeakerDoc(slide, notesHtml, { urlBase: '/__deck__/' })
    : buildSlideDoc(slide, { urlBase: '/__deck__/' });

  return (
    <div className="stage-wrap" ref={wrapRef}>
      <div className="stage-frame" style={{ width: STAGE_W * scale, height: STAGE_H * scale }}>
        <iframe
          title="slide"
          sandbox="allow-same-origin allow-scripts allow-popups"
          srcDoc={srcDoc}
          style={{
            width: STAGE_W,
            height: STAGE_H,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
        />
      </div>
    </div>
  );
}
