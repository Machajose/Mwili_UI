/** Search over the whole atlas, loaded or not. No browser APIs, so it can be unit tested. */

// Everyday words and topics -> what to look for in the structure names.
const EVERYDAY = {
  collarbone: /^clavicle/,
  'shoulder blade': /^scapula_/,
  'funny bone': /^ulnar_nerve/,
  thumb: /pollicis|first_(finger_of_hand|metacarpal)/,
  finger: /finger_of_hand|digitorum_(profundus|superficialis)|lumbrical/,
  wrist: /^(scaphoid|lunate|triquetrum|pisiform|trapezium|trapezoid|capitate|hamate)_bone/,
  'carpal tunnel': /^median_nerve|^flexor_(digitorum|pollicis_longus)/,
  'rotator cuff': /^(supraspinatus|infraspinatus|teres_minor|subscapularis)_muscle/,
  biceps: /biceps/,
  breastbone: /sternum|xiphoid/,
  sternum: /sternum|xiphoid/,
  chest: /pectoralis|sternum|_rib_/,
  breathing: /^diaphragm|intercostal_muscles|lung$|^trachea/,
  backbone: /^vertebra_/,
  spine: /^vertebra_|^sacrum|^coccyx/,
  tailbone: /^coccyx/,
  'slipped disc': /^intervertebral_disc/,
  hip: /^hip_bone|^gluteus|^iliacus|^psoas/,
  pelvis: /^hip_bone|^sacrum|^coccyx/,
  buttock: /^gluteus/,
  glutes: /^gluteus/,
  thigh: /^femur|^vastus|^rectus_femoris|^biceps_femoris|^adductor_(longus|brevis|magnus)/,
  quads: /^vastus|^rectus_femoris/,
  quadriceps: /^vastus|^rectus_femoris/,
  hamstring: /biceps_femoris|^semitendinosus|^semimembranosus/,
  groin: /^adductor_(longus|brevis|magnus)|^gracilis|^pectineus/,
  knee: /^patella|^popliteus|^popliteal/,
  kneecap: /^patella/,
  shin: /^tibia_|^tibialis_anterior/,
  calf: /gastrocnemius|^soleus/,
  achilles: /^calcaneal_tendon/,
  ankle: /^talus|^calcaneus/,
  heel: /^calcaneus|^calcaneal_tendon/,
  toe: /finger_of_foot|hallucis/,
  foot: /finger_of_foot|metatarsal|cuneiform|^(talus|calcaneus|navicular|cuboid)/,
  sciatica: /^sciatic_nerve/,
  skull: /^(frontal|parietal|temporal|occipital|sphenoid|ethmoid)_bone/,
  forehead: /^frontal/,
  jaw: /^mandible|^maxilla_[lr]|masseter|temporalis/,
  cheek: /^zygomatic|^buccal/,
  cheekbone: /^zygomatic_bone/,
  chewing: /masseter|^temporalis|pterygoid_muscle/,
  chew: /masseter|^temporalis|pterygoid_muscle/,
  smile: /^zygomaticus|^risorius/,
  frown: /^corrugator|^depressor|^procerus/,
  eyelid: /orbicularis_oculi/,
  blink: /orbicularis_oculi/,
  lips: /orbicularis_oris|labi/,
  tongue: /^hypoglossal|^lingual/,
  toothache: /alveolar/,
  neck: /^sternocleidomastoid|^scalenus|^platysma|hyoid|^longus_co|^splenius/,
  windpipe: /^trachea/,
  'voice box': /^(thyroid|cricoid|arytenoid)_cartilage|^epiglottis/,
  larynx: /^(thyroid|cricoid|arytenoid)_cartilage|^epiglottis/,
  throat: /^(thyroid|cricoid)_cartilage|^epiglottis|^trachea/,
  lungs: /_of_(left|right)_lung$/,
  heart: /^(left|right)_(atrium|ventricle)$|coronary_artery$/,
  'heart attack': /coronary_artery$|interventricular_artery$|^circumflex_artery_of_heart/,
  'heart valve': /leaflet/,
  belly: /^(stomach|jejunum|ileum|liver)$|_colon$|^rectus_abdominis/,
  abs: /^rectus_abdominis|abdominal_oblique|^transversus_abdominis/,
  'six pack': /^rectus_abdominis/,
  'back muscles': /^(iliocostalis|longissimus|spinalis|multifidus|latissimus)/,
  'back pain': /^(quadratus_lumborum|multifidus_lumborum|iliocostalis_lumborum|intervertebral_disc)/,
  hernia: /abdominal_oblique|^transversus_abdominis|^linea_alba/,
  'pelvic floor': /^(pubococcygeus|iliococcygeus|coccygeus|pubo_analis)_/,
  brain: /gyrus|^(midbrain|pons|medulla_oblongata|thalamus|corpus_callosum|hippocampus)|_of_vermis$/,
  brainstem: /^(midbrain|pons|medulla_oblongata)_/,
  cerebellum: /semilunar_lobule|quadrangular_lobule|biventral|gracile_lobule|_of_vermis$|tonsil_of_cerebellum/,
  stroke: /^(anterior|middle|posterior)_cerebral_artery|^internal_carotid|striate_branches/,
  memory: /^hippocampus|^fornix/,
  speech: /inferior_frontal_gyrus|^superior_temporal_gyrus/,
  pituitary: /hypophysis$/,
  eye: /^(cornea|iris|lens|retina|sclera|optic_nerve_ii|vitreous_body)_|^(superior|inferior|medial|lateral)_rectus_muscle/,
  eardrum: /^tympanic_membrane/,
  ear: /^(tympanic_membrane|malleus|incus|stapes)_/,
  tears: /^lacrimal_(gland|sac|canaliculus)|^nasolacrimal/,
  cataract: /^lens_/,
  kidneys: /^kidney_|renal_(artery|vein)/,
  'kidney stone': /^ureter_|^kidney_/,
  urine: /^(kidney|ureter)_|^urinary_bladder|^urethra/,
  adrenal: /^suprarenal_gland/,
  testicle: /^testis|^epididymis/,
  vasectomy: /^ductus_deferens/,
  hormones: /^(thyroid|pineal)_gland|hypophysis$|(parathyroid|suprarenal)_gland/,
  goitre: /^thyroid_gland/,
  anus: /^anal_canal|^external_anal_sphincter/,
  haemorrhoids: /^anal_canal|^rectum/,
  gut: /^(oesophagus|stomach|duodenum|jejunum|ileum|caecum|vermiform_appendix|rectum)$|_colon$/,
  bowel: /^(duodenum|jejunum|ileum|caecum|rectum)$|_colon$/,
  intestine: /^(duodenum|jejunum|ileum|caecum|rectum)$|_colon$/,
  appendix: /^vermiform_appendix|^appendicular/,
  appendicitis: /^vermiform_appendix|^appendicular/,
  bile: /^bile_duct|^gallbladder|^liver$/,
  pulse: /^(radial|common_carotid|left_common_carotid|right_common_carotid|femoral|popliteal|dorsalis_pedis|posterior_tibial)_artery/,
};

export const SEARCH_EXAMPLES = ['Kneecap', 'Biceps', 'Chewing', 'Facial nerve', 'Heart attack', 'Calf'];

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/** Number of single-letter edits between two short words (a swap of neighbours counts as two). */
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** How well one structure matches; 0 = no match. Names count most, then everyday words, then the notes on the card. */
function score(s, q, words, everyday) {
  const name = norm(s.name_en);
  if (name.startsWith(q)) return 100 - name.length / 100;
  if (` ${name}`.includes(` ${q}`)) return 90 - name.length / 100;
  if (everyday.some((re) => re.test(s.id))) return 80 - name.length / 100;
  if (words.every((w) => name.includes(w)) || norm(s.name_la).includes(q)) return 70 - name.length / 100;
  const notes = norm([name, s.system, s.attachments?.action, s.supply?.nerve, s.supply?.artery, s.clinical_note].join(' '));
  return words.every((w) => ` ${notes}`.includes(` ${w}`)) ? 40 : 0;
}

function run(structures, query) {
  const q = norm(query);
  if (!q) return [];
  const words = q.split(' ');
  // "calf" also answers "calf muscle", and a word still being typed ("collarb") finds "collarbone"
  const everyday = Object.entries(EVERYDAY)
    .filter(([k]) => ` ${q} `.includes(` ${k} `) || ` ${q} `.includes(` ${k}s `) || (q.length >= 4 && k.startsWith(q)))
    .map(([, re]) => re);
  return structures
    .map((s) => ({ s, n: score(s, q, words, everyday) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || a.s.name_en.localeCompare(b.s.name_en))
    .map((x) => x.s);
}

/**
 * Find structures. Returns { results, corrected }: `corrected` is set when the query only matched after fixing the spelling.
 */
export function searchAtlas(structures, query) {
  const results = run(structures, query);
  if (results.length || norm(query).length < 4) return { results, corrected: '' };
  const vocab = new Set([...Object.keys(EVERYDAY).flatMap((k) => k.split(' ')), ...structures.flatMap((s) => norm(s.name_en).split(' '))]);
  const fixed = norm(query)
    .split(' ')
    .map((w) => {
      if (w.length < 4 || vocab.has(w)) return w;
      let best = { w, d: w.length > 6 ? 3 : 2 };
      for (const v of vocab) {
        if (v.length < 4 || Math.abs(v.length - w.length) > 2) continue;
        const d = distance(w, v);
        if (d < best.d) best = { w: v, d };
      }
      return best.w;
    })
    .join(' ');
  return fixed === norm(query) ? { results, corrected: '' } : { results: run(structures, fixed), corrected: fixed };
}
