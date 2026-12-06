/**
 * Body-system helpers shared by the build tools (Node) and the viewer (browser).
 * No imports and no browser APIs on purpose.
 */

/** Set to false to show the model's own colours instead of system colours. */
export const TINT_BY_SYSTEM = true;

/** Guess the body system from a structure id (the cleaned Z-Anatomy name). Returns '' if unsure. */
export function inferSystem(id) {
  const n = String(id || '').toLowerCase();
  if (!n) return '';
  if (/(^|_)(vein|veins|venous|artery|arteries)(_|$)|palmar_arch/.test(n)) return 'Cardiovascular';
  if (/nerve|plexus/.test(n)) return 'Nervous';
  if (/^(clavicle|scapula|humerus|radius|ulna)_[lr]$|_bone_[lr]$|phalanx|metacarpal|_rib_[lr]$|^(manubrium_of_sternum|body_of_sternum|xiphoid_process)$|^costal_cartilage_of_|^vertebra_[ctls]\d+$/.test(n)) return 'Skeletal';
  if (
    /muscle|brachii|brachialis|brachioradialis|supinator|pronator|flexor|extensor|abductor|adductor|opponens|lumbrical|interossei|palmaris|levator|rhomboid|latissimus|pectoralis|trapezius|subclavius|serratus|teres|spinatus|subscapularis|deltoid|anconeus|coracobrachialis|indicis|diaphragm/.test(n)
  )
    return 'Muscular';
  return '';
}

/** Colours for the viewer. Vessels are left out on purpose: Z-Anatomy already colours arteries red and veins blue. */
export const SYSTEM_TINT = {
  Skeletal: '#e9dfc4',
  Muscular: '#c9705f',
  Nervous: '#f0c63a',
};

/** The layer toggles shown in the left panel (same colours as the model). */
export const LAYERS = [
  { id: 'Skeletal', label: 'Bones and cartilage', color: SYSTEM_TINT.Skeletal },
  { id: 'Muscular', label: 'Muscles', color: SYSTEM_TINT.Muscular },
  { id: 'Nervous', label: 'Nerves', color: SYSTEM_TINT.Nervous },
  { id: 'Cardiovascular', label: 'Arteries and veins', color: '#6f84ee' },
];