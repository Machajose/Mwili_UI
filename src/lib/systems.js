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
  if (/^(lateral|third|fourth)_ventricle(_|$)/.test(n)) return 'Nervous'; // brain, not heart: must come before the heart rule
  if (/(^|_)(vein|veins|venous|artery|arteries)(_|$)|palmar_arch|atrium|ventricle|leaflet|papillary_muscle|coronary_sinus|aorta|aortic_arch|vena_cava|pulmonary_trunk|(brachiocephalic|coeliac|thyrocervical|costocervical)_trunk|azygos|(sagittal|straight|transverse|sigmoid|cavernous|petrosal)_sinus|(temporal|temporo_occipital|arterial|striate)_branch|^branch_to_angular_gyrus/.test(n)) return 'Cardiovascular';
  if (/(^|_)(trachea|pleura|epiglottis)(_|$)|bronchus|bronchi|lobe_of_(left|right)_lung|^(cricoid|thyroid)_cartilage$|^arytenoid_cartilage_[lr]$/.test(n)) return 'Respiratory';
  if (/^(stomach|duodenum|jejunum|ileum|caecum|vermiform_appendix|ascending_colon|transverse_colon|descending_colon|sigmoid_colon|rectum|anal_canal|oesophagus|liver|gallbladder|pancreas|bile_duct|pancreatic_duct|accessory_pancreatic_duct)$|hepatic_duct|cystic_duct/.test(n)) return 'Digestive';
  if (/^spleen$|lobe_of_thymus$/.test(n)) return 'Lymphatic';
  if (/^(kidney|ureter)_[lr]$|^(urinary_bladder|urethra)$/.test(n)) return 'Urinary';
  if (/^prostate$|penis$|^(testis|epididymis|ductus_deferens|ejaculatory_duct|seminal_gland)_[lr]$/.test(n)) return 'Reproductive';
  if (/^(thyroid|pineal)_gland$|^(adeno|neuro)hypophysis$|(parathyroid|suprarenal)_gland_[lr]$/.test(n)) return 'Endocrine';
  if (/^trochlea_of|^(cornea|iris|lens|retina|sclera|vitreous_body|nasolacrimal_duct|malleus|incus|stapes|tympanic_membrane)_[lr]$|^lacrimal_(gland|sac|canaliculus)_[lr]$/.test(n)) return 'Sensory';
  if (/nerve|plexus|gyrus|gyri|sulcus|sulci|(^|_)nucleus_[lr]$|^(hippocampus|amygdal|insula|fornix|putamen|globus_pallidus)|thalamus|cerebell|colliculus|vermis$|lobule|flocculus|_pole_[lr]$|commissure$|^(corpus_callosum|cauda_equina|septum_pellucidum|falx_cerebri|aqueduct_of_midbrain)$|^(midbrain|pons|medulla_oblongata|optic_chiasm|optic_tract|chorda_tympani)_[lr]$/.test(n)) return 'Nervous';
  if (/^(clavicle|scapula|humerus|radius|ulna|hip_bone|femur|patella|tibia|fibula|calcaneus|talus)_[lr]$|_bone_[lr]$|sesamoid_bones|^(sacrum|coccyx|atlas|axis)$|^intervertebral_disc|phalanx|metacarpal|metatarsal|_rib_[lr]$|^(manubrium_of_sternum|body_of_sternum|xiphoid_process)$|^costal_cartilage_of_|^vertebra_[ctls]\d+$|^(mandible|vomer|(sphenoid|ethmoid|frontal|occipital|hyoid)_bone)$|^maxilla_[lr]$/.test(n)) return 'Skeletal';
  if (
    /muscle|brachii|brachialis|brachioradialis|supinator|pronator|flexor|extensor|abductor|adductor|opponens|lumbrical|interossei|palmaris|levator|rhomboid|latissimus|pectoralis|trapezius|subclavius|serratus|teres|spinatus|subscapularis|deltoid|anconeus|coracobrachialis|indicis|diaphragm|sphincter|gastrocnemius|biceps_femoris|psoas|calcaneal_tendon|masseter|platysma|corrugator|depressor|orbicularis|rotatores|linea_alba/.test(n)
  )
    return 'Muscular';
  return '';
}

/** Colours for the viewer. Vessels are left out on purpose: Z-Anatomy already colours arteries red and veins blue. */
export const SYSTEM_TINT = {
  Skeletal: '#e9dfc4',
  Muscular: '#c9705f',
  Nervous: '#f0c63a',
  Respiratory: '#9cc4e4',
  Digestive: '#c9946a',
  Lymphatic: '#a88bd0',
  Urinary: '#b5654f',
  Reproductive: '#d9a0a8',
  Endocrine: '#c98a3c',
  Sensory: '#8fc7c0',
};

/** The layer toggles shown in the left panel (same colours as the model). */
export const LAYERS = [
  { id: 'Skeletal', label: 'Bones and cartilage', color: SYSTEM_TINT.Skeletal },
  { id: 'Muscular', label: 'Muscles', color: SYSTEM_TINT.Muscular },
  { id: 'Nervous', label: 'Brain and nerves', color: SYSTEM_TINT.Nervous },
  { id: 'Cardiovascular', label: 'Heart, arteries and veins', color: '#6f84ee' },
  { id: 'Respiratory', label: 'Lungs and airways', color: SYSTEM_TINT.Respiratory },
  { id: 'Digestive', label: 'Digestive organs', color: SYSTEM_TINT.Digestive },
  { id: 'Lymphatic', label: 'Spleen and thymus', color: SYSTEM_TINT.Lymphatic },
  { id: 'Urinary', label: 'Kidneys and bladder', color: SYSTEM_TINT.Urinary },
  { id: 'Reproductive', label: 'Reproductive organs', color: SYSTEM_TINT.Reproductive },
  { id: 'Endocrine', label: 'Glands', color: SYSTEM_TINT.Endocrine },
  { id: 'Sensory', label: 'Eye and ear', color: SYSTEM_TINT.Sensory },
];