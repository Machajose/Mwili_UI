import { useEffect, useState } from 'react';
import { CONFIG } from '../config.js';
import { formatBytes } from '../lib/atlas.js';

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
            {x.via && <span className="muted small"> (gives the {x.via})</span>}
            {!x.loaded && <span className="muted small"> (not loaded)</span>}
          </button>
        ))}
      </dd>
    </div>
  );
}

// One half of the blood's journey, in the order the blood flows. The dot shows the oxygen colour.
function RouteList({ label, steps, onSelect }) {
  if (!steps.length) return null;
  return (
    <div className="field">
      <dt>{label}</dt>
      <dd>
        <ol className="route">
          {steps.map((step) => (
            <li key={step[0].id}>
              {step.map((x) => (
                <button key={x.id} className="link" onClick={() => onSelect(x.id)} disabled={!x.loaded}>
                  <i className={x.rich ? 'rich' : 'poor'} />
                  {x.name}
                  {x.via && <span className="muted small"> (gives the {x.via})</span>}
                </button>
              ))}
            </li>
          ))}
        </ol>
      </dd>
    </div>
  );
}

// Lights up the vessels or bones of the open tab. Says how much it will download when something is missing.
function LensButton({ lens, active, onShow, onShowAll }) {
  if (lens.loading) return <button disabled>Downloading… {lens.percent}%</button>;
  if (lens.bytes > 0) {
    return (
      <>
        {lens.error && <p className="bad-text small">{lens.error}</p>}
        <button className="primary" onClick={lens.onLoad}>
          Show in 3D (downloads {formatBytes(lens.bytes)})
        </button>
      </>
    );
  }
  return (
    <button className={active ? '' : 'primary'} onClick={active ? onShowAll : onShow}>
      {active ? 'Stop dimming the rest' : 'Show in 3D'}
    </button>
  );
}

export default function StructureCard({ structure, nodeId, hidden, isolated, onToggleHidden, onIsolate, onShowAll, onClose, placeholder, connections, route, playing, onPlay, attachedTo, lens, activeLens, onLens, download, onSelect }) {
  const [tab, setTab] = useState('overview');
  useEffect(() => setTab('overview'), [nodeId]); // a new structure always opens on Overview
  const openTab = (id) => {
    setTab(id);
    onLens(id === 'supply' || id === 'attachments' ? id : null); // opening the tab is enough to light up the model
  };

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
    { id: 'supply', label: 'Supply', show: !!(sup && (sup.nerve || sup.artery)) || !!connections || !!route },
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

      {download?.state === 'loading' && <p className="small muted" role="status">Downloading its 3D model… {download.percent}%</p>}
      {download?.state === 'error' && (
        <p className="bad-text small" role="alert">
          {download.error}{' '}
          <button className="link" onClick={download.onRetry}>
            Try again
          </button>
        </p>
      )}

      <div className="row">
        <button onClick={isolated ? onShowAll : onIsolate}>{isolated ? 'Show everything' : 'Isolate'}</button>
        <button onClick={onToggleHidden}>{hidden ? 'Show' : 'Hide'} structure</button>
      </div>

      {tabs.length > 1 && (
        <div className="subtabs" role="tablist" aria-label="Structure details">
          {tabs.map((t) => (
            <button key={t.id} role="tab" aria-selected={active === t.id} className={active === t.id ? 'subtab active' : 'subtab'} onClick={() => openTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
      )}

      {active === 'overview' && (structure.summary ? <p>{structure.summary}</p> : <p className="muted">No description yet.</p>)}
      {active === 'attachments' && (
        <>
        {attachedTo ? (
          <LensButton lens={lens} active={activeLens === 'attachments'} onShow={() => onLens('attachments')} onShowAll={onShowAll} />
        ) : (
          <p className="small muted">The 3D model has no marked attachment areas for this muscle.</p>
        )}
        <dl className="fields">
          <Field label="Origin" value={att.origin} />
          <Field label="Insertion" value={att.insertion} />
          <Field label="Action" value={att.action} />
          <Chips label="Starts on (red)" items={attachedTo?.origin} onSelect={onSelect} />
          <Chips label="Ends on (blue)" items={attachedTo?.insertion} onSelect={onSelect} />
        </dl>
        </>
      )}
      {active === 'supply' && (
        <>
        <div className="row">
          {(connections || route) && <LensButton lens={lens} active={activeLens === 'supply'} onShow={() => onLens('supply')} onShowAll={onShowAll} />}
          {route && activeLens === 'supply' && !lens.bytes && !lens.loading && (
            <button className="primary" onClick={onPlay}>
              {playing ? 'Stop' : 'Follow the blood'}
            </button>
          )}
        </div>
        <dl className="fields">
          <Field label="Nerve supply" value={sup?.nerve} />
          <Field label="Blood supply" value={sup?.artery} />
          <Chips label="Nerves in the model" items={connections?.nerves} onSelect={onSelect} />
          {route && <RouteList label="From the heart" steps={route.out} onSelect={onSelect} />}
          {route && <RouteList label="Back to the heart" steps={route.back} onSelect={onSelect} />}
          <Chips label="Supplies" items={connections?.supplies} onSelect={onSelect} />
        </dl>
        </>
      )}
      {active === 'clinical' && (
        <div className="clinical">
          <strong>Clinical note</strong>
          <p>{structure.clinical_note}</p>
        </div>
      )}

      <p className="small muted">
        <a href={mailto}>Report an error or suggest a fix</a>
      </p>
    </section>
  );
}