import { useEffect, useState } from 'react';
import { CONFIG } from '../config.js';

function Field({ label, value }) {
  if (!value) return null;
  return (
    <div className="field">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function Chips({ label, items, onSelect }) {
  if (!items?.length) return null;
  return (
    <div className="field">
      <dt>{label}</dt>
      <dd className="chips">
        {items.map((x) => (
          <button key={x.id} className="chip" onClick={() => onSelect(x.id)} disabled={!x.loaded} title={x.loaded ? 'Show this structure' : 'Load its region to see it'}>
            {x.name}
            {!x.loaded && <span className="muted small"> (not loaded)</span>}
          </button>
        ))}
      </dd>
    </div>
  );
}

export default function StructureCard({ structure, nodeId, hidden, focus, onToggleHidden, onToggleFocus, onClose, placeholder, connections, showSupply, onToggleSupply, onSelect }) {
  const [tab, setTab] = useState('overview');
  useEffect(() => setTab('overview'), [nodeId]); // a new structure always opens on Overview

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
  const att = structure.attachments;
  const sup = structure.supply;
  const tabs = [
    { id: 'overview', label: 'Overview', show: true },
    { id: 'attachments', label: 'Attachments', show: !!(att && (att.origin || att.insertion || att.action)) },
    { id: 'supply', label: 'Supply', show: !!(sup && (sup.nerve || sup.artery)) || !!connections },
    { id: 'clinical', label: 'Clinical', show: !!structure.clinical_note },
  ].filter((t) => t.show);
  const active = tabs.some((t) => t.id === tab) ? tab : 'overview';

  const subject = encodeURIComponent(`[${CONFIG.appName}] Issue with: ${structure.name_en} (${structure.id})`);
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

      {tabs.length > 1 && (
        <div className="subtabs" role="tablist" aria-label="Structure details">
          {tabs.map((t) => (
            <button key={t.id} role="tab" aria-selected={active === t.id} className={active === t.id ? 'subtab active' : 'subtab'} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
      )}

      {active === 'overview' && (structure.summary ? <p>{structure.summary}</p> : <p className="muted">No description yet.</p>)}
      {active === 'attachments' && (
        <dl className="fields">
          <Field label="Origin" value={att.origin} />
          <Field label="Insertion" value={att.insertion} />
          <Field label="Action" value={att.action} />
        </dl>
      )}
      {active === 'supply' && (
        <dl className="fields">
          <Field label="Nerve supply" value={sup?.nerve} />
          <Field label="Blood supply" value={sup?.artery} />
          <Chips label="Nerves in the model" items={connections?.nerves} onSelect={onSelect} />
          <Chips label="Arteries in the model" items={connections?.arteries} onSelect={onSelect} />
          <Chips label="Supplies" items={connections?.supplies} onSelect={onSelect} />
        </dl>
      )}
      {active === 'clinical' && (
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
        {connections && (
          <button className={showSupply ? 'primary' : ''} onClick={onToggleSupply} aria-pressed={showSupply}>
            {showSupply ? 'Hide supply' : 'Show supply in 3D'}
          </button>
        )}
      </div>
      <p className="small muted">
        <a href={mailto}>Report an error or suggest a fix</a>
      </p>
    </section>
  );
}