import bodyImage from '../assets/body-map.webp';
import { BODY_PARTS } from '../lib/bodyParts.js';

// Phone start screen: tap a part of the body to see its downloads.
export default function BodyMap({ loading, hasModel, showParts, onPart, onSearch, onOpenModel }) {
  return (
    <div className="bodymap">
      <button className="phone-search bodymap-search" onClick={onSearch}>
        What are you studying? Try “kneecap”
      </button>
      <p className="bodymap-ask" role="status">{loading ? 'Loading your model…' : 'Or tap a part of the body'}</p>
      <div className="bodymap-figure">
        <img src={bodyImage} alt="" />
        {showParts && BODY_PARTS.map((p) => (
          <button key={p.id} className={`spot spot-${p.id}`} onClick={() => onPart(p.id)}>
            {p.label}
          </button>
        ))}
      </div>
      {hasModel && showParts && (
        <button className="primary" onClick={onOpenModel}>
          Open the loaded model
        </button>
      )}
    </div>
  );
}
