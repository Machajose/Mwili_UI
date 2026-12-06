import { CONFIG } from '../config.js';

export default function StructureCard({ structure, nodeId, hidden, focus, onToggleHidden, onToggleFocus, onClose, placeholder }) {
  if (!structure && !nodeId) return null;

  if (!structure) {
    return (
      <section className="card" aria-live="polite">
        <h2>{nodeId}</h2>
        <p className="muted">No description has been written for this structure yet.</p>
        <button onClick={onClose}>Close</button>
      </section>
    );
  }

  const reviewed = structure.status === 'reviewed';
  const subject = encodeURIComponent(`[Anatomy Atlas] Issue with: ${structure.name_en} (${structure.id})`);
  const body = encodeURIComponent(
    `Structure: ${structure.name_en} (${structure.id})\nRegion: ${structure.region}\n\nWhat is wrong or unclear?\n\n\n(Please do not include personal or patient information.)`
  );
  const mailto = `mailto:${CONFIG.reportEmail}?subject=${subject}&body=${body}`;

  return (
    <section className="card" aria-live="polite">
      <div className="card-head">
        <h2>{structure.name_en}</h2>
        <button className="icon" onClick={onClose} aria-label="Close details">
          ×
        </button>
      </div>
      {structure.name_la && <p className="latin">{structure.name_la}</p>}
      <div className="badges">
        {structure.system && <span className="badge">{structure.system}</span>}
        <span className={`badge ${reviewed ? 'ok' : 'warn'}`}>
          {reviewed ? `Reviewed by ${structure.reviewed_by} (${structure.reviewed_on})` : 'Draft – not yet reviewed'}
        </span>
        {placeholder && <span className="badge warn">Demo shape – not real anatomy</span>}
      </div>
      {structure.summary ? <p>{structure.summary}</p> : <p className="muted">No description yet.</p>}
      {structure.clinical_note && (
        <div className="clinical">
          <strong>Clinical note</strong>
          <p>{structure.clinical_note}</p>
        </div>
      )}
      <div className="row">
        <button onClick={onToggleHidden}>{hidden ? 'Show' : 'Hide'} structure</button>
        <button onClick={onToggleFocus} aria-pressed={focus}>
          {focus ? 'Show everything' : 'Isolate (dim others)'}
        </button>
      </div>
      <p className="small muted">
        <a href={mailto}>Report an error or suggest a fix</a>
      </p>
    </section>
  );
}
