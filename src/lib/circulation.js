/**
 * Which vessel the blood comes from and where it goes next, so a supply view can show the whole way
 * from the heart to a structure and back. No imports and no browser APIs, so tests can use it.
 * Checked against the vessel table of the Human Reference Atlas (HRA-VCCF, CC BY 4.0).
 * Keys and values have no side (_l / _r). '@' in a name means left or right, e.g. '@_subclavian_artery'.
 */
const table = (rows) => Object.fromEntries(Object.entries(rows).flatMap(([to, froms]) => froms.split(' ').map((f) => [f, to])));

// artery -> the vessel or heart chamber that fills it (written as parent: 'its branches')
const FROM = table({
  left_ventricle: 'ascending_aorta',
  ascending_aorta: 'aortic_arch left_coronary_artery right_coronary_artery',
  left_coronary_artery: 'anterior_interventricular_artery circumflex_artery_of_heart',
  anterior_interventricular_artery: 'septal_branches_of_anterior_interventricular_artery',
  right_coronary_artery: 'right_inferolateral_branch_of_right_coronary_artery',
  aortic_arch: 'thoracic_aorta brachiocephalic_trunk left_subclavian_artery left_common_carotid_artery',
  brachiocephalic_trunk: 'right_subclavian_artery right_common_carotid_artery',
  right_ventricle: 'pulmonary_trunk',
  pulmonary_trunk: 'bifurcation_of_pulmonary_trunk',
  bifurcation_of_pulmonary_trunk: 'left_pulmonary_artery right_pulmonary_artery',
  // arm
  '@_subclavian_artery': 'axillary_artery thyrocervical_trunk costocervical_trunk vertebral_artery internal_thoracic_artery',
  axillary_artery: 'brachial_artery anterior_circumflex_humeral_artery posterior_circumflex_humeral_artery subscapular_artery lateral_thoracic_artery thoraco_acromial_artery',
  thoraco_acromial_artery: 'pectoral_branches_of_thoraco_acromial_artery',
  subscapular_artery: 'circumflex_scapular_artery thoracodorsal_artery',
  brachial_artery: 'radial_artery ulnar_artery deep_brachial_artery superior_ulnar_collateral_artery inferior_ulnar_collateral_artery',
  deep_brachial_artery: 'middle_collateral_artery radial_collateral_artery',
  radial_artery: 'deep_palmar_arch palmar_carpal_branch_of_radial_artery dorsal_metacarpal_arteries',
  ulnar_artery: 'superficial_palmar_arch common_interosseous_artery ulnar_recurrent_artery dorsal_carpal_branch_of_ulnar_artery',
  common_interosseous_artery: 'posterior_interosseous_artery',
  posterior_interosseous_artery: 'recurrent_interosseous_artery',
  deep_palmar_arch: 'palmar_metacarpal_arteries',
  superficial_palmar_arch: 'common_palmar_digital_arteries',
  common_palmar_digital_arteries: 'proper_palmar_digital_arteries',
  dorsal_metacarpal_arteries: 'dorsal_digital_arteries_of_hand',
  // neck and head
  thyrocervical_trunk: 'suprascapular_artery transverse_cervical_artery inferior_thyroid_artery',
  transverse_cervical_artery: 'superficial_branch_of_transverse_cervical_artery deep_branch_of_transverse_cervical_artery',
  costocervical_trunk: 'deep_cervical_artery supreme_intercostal_artery',
  vertebral_artery: 'posterior_inferior_cerebellar_artery anterior_spinal_artery',
  vertebral_artery_l: 'basilar_artery', // both vertebral arteries join to form it; the other one is in BRIDGES
  basilar_artery: 'posterior_cerebral_artery superior_cerebellar_artery anterior_inferior_cerebellar_artery lateral_pontine_branches_of_basilar_artery medial_pontine_branches_of_basilar_artery',
  posterior_cerebral_artery: 'medial_occipital_artery lateral_occipital_artery',
  medial_occipital_artery: 'parieto_occipital_artery',
  '@_common_carotid_artery': 'external_carotid_artery internal_carotid_artery',
  external_carotid_artery: 'facial_artery occipital_artery maxillary_artery superficial_temporal_artery ascending_pharyngeal_artery',
  facial_artery: 'angular_artery submental_artery superior_labial_artery inferior_labial_artery',
  superficial_temporal_artery: 'transverse_facial_artery frontal_branch_of_superficial_temporal_artery',
  maxillary_artery: 'buccal_artery inferior_alveolar_artery infra_orbital_artery middle_meningeal_artery anterior_deep_temporal_artery posterior_deep_temporal_artery',
  inferior_alveolar_artery: 'mylohyoid_branch_of_inferior_alveolar_artery',
  internal_carotid_artery: 'ophthalmic_artery anterior_cerebral_artery middle_cerebral_artery_m1_segment posterior_communicating_artery',
  ophthalmic_artery: 'supra_orbital_artery supratrochlear_artery central_retinal_artery lacrimal_artery long_posterior_ciliary_arteries short_posterior_ciliary_arteries anterior_ethmoidal_artery posterior_ethmoidal_artery',
  anterior_cerebral_artery: 'pericallosal_artery orbitofrontal_branches_of_anterior_cerebral_artery',
  anterior_cerebral_artery_l: 'anterior_communicating_artery',
  pericallosal_artery: 'callosomarginal_artery',
  callosomarginal_artery: 'frontal_branches_of_callosomarginal_artery',
  middle_cerebral_artery_m1_segment: 'insular_branches_of_middle_cerebral_artery_m2_segment proximal_lateral_striate_branches distal_lateral_striate_branches',
  insular_branches_of_middle_cerebral_artery_m2_segment: 'middle_cerebral_artery_m3_segment lateral_frontobasal_artery prefrontal_artery artery_of_precentral_sulcus artery_of_central_sulcus anterior_temporal_branch',
  middle_cerebral_artery_m3_segment: 'parietal_branches_of_middle_cerebral_artery temporal_branches_of_middle_cerebral_artery postcentral_arterial_branch posterior_parietal_artery posterior_temporal_branch temporo_occipital_branch branch_to_angular_gyrus',
  // chest wall
  supreme_intercostal_artery: 'first_posterior_intercostal_artery second_posterior_intercostal_artery',
  internal_thoracic_artery: 'musculophrenic_artery superior_epigastric_artery',
  thoracic_aorta: 'abdominal_aorta posterior_intercostal_arteries subcostal_artery superior_phrenic_arteries',
  // abdomen
  abdominal_aorta: 'inferior_phrenic_artery coeliac_trunk superior_mesenteric_artery inferior_mesenteric_artery lumbar_arteries common_iliac_artery left_renal_artery right_renal_artery left_testicular_artery right_testicular_artery median_sacral_artery',
  '@_renal_artery': 'anterior_branch_of_renal_artery posterior_branch_of_renal_artery inferior_suprarenal_artery',
  coeliac_trunk: 'common_hepatic_artery splenic_artery left_gastric_artery',
  common_hepatic_artery: 'proper_hepatic_artery gastroduodenal_artery',
  superior_mesenteric_artery: 'inferior_pancreaticoduodenal_artery middle_colic_artery right_colic_artery ileocolic_artery',
  inferior_pancreaticoduodenal_artery: 'anterior_inferior_pancreaticoduodenal_artery',
  ileocolic_artery: 'colic_branch_of_ileocolic_artery ileal_branch_of_ileocolic_artery',
  ileal_branch_of_ileocolic_artery: 'appendicular_artery',
  right_colic_artery: 'marginal_artery',
  inferior_mesenteric_artery: 'left_colic_artery sigmoid_arteries superior_anorectal_artery',
  left_colic_artery: 'ascending_branch_of_left_colic_artery descending_branch_of_left_colic_artery',
  // pelvis and leg
  common_iliac_artery: 'external_iliac_artery internal_iliac_artery',
  internal_iliac_artery: 'anterior_division_of_internal_iliac_artery posterior_division_of_internal_iliac_artery',
  anterior_division_of_internal_iliac_artery: 'inferior_gluteal_artery obturator_artery internal_pudendal_artery',
  internal_pudendal_artery: 'deep_artery_of_penis dorsal_artery_of_penis',
  posterior_division_of_internal_iliac_artery: 'superior_gluteal_artery iliolumbar_artery',
  iliolumbar_artery: 'iliacus_branch_of_iliolumbar_artery',
  external_iliac_artery: 'femoral_artery inferior_epigastric_artery',
  femoral_artery: 'deep_femoral_artery popliteal_artery',
  deep_femoral_artery: 'lateral_circumflex_femoral_artery medial_circumflex_femoral_artery perforating_femoral_arteries',
  lateral_circumflex_femoral_artery: 'descending_branch_of_lateral_circumflex_femoral_artery',
  popliteal_artery: 'anterior_tibial_artery posterior_tibial_artery',
  anterior_tibial_artery: 'dorsalis_pedis_artery',
  posterior_tibial_artery: 'fibular_artery medial_plantar_artery lateral_plantar_artery',
});

// vein -> where it empties (written as destination: 'the veins that flow into it')
const INTO = table({
  right_atrium: 'superior_vena_cava inferior_vena_cava_thoracic_part coronary_sinus',
  left_atrium: 'left_superior_pulmonary_vein left_inferior_pulmonary_vein right_superior_pulmonary_vein right_inferior_pulmonary_vein',
  superior_vena_cava: 'left_brachiocephalic_vein right_brachiocephalic_vein azygos_vein',
  azygos_vein: 'hemi_azygos_vein accessory_hemi_azygos_vein right_subcostal_vein',
  hemi_azygos_vein: 'left_subcostal_vein',
  '@_brachiocephalic_vein': 'left_subclavian_vein right_subclavian_vein internal_jugular_vein vertebral_vein internal_thoracic_veins',
  internal_thoracic_veins: 'musculophrenic_veins superior_epigastric_veins',
  // arm
  '@_subclavian_vein': 'axillary_vein external_jugular_vein',
  axillary_vein: 'brachial_veins basilic_vein cephalic_vein subscapular_vein lateral_thoracic_vein anterior_circumflex_humeral_vein posterior_circumflex_humeral_vein',
  subscapular_vein: 'circumflex_scapular_vein thoracodorsal_vein',
  brachial_veins: 'radial_veins ulnar_veins',
  radial_veins: 'deep_venous_palmar_arch',
  ulnar_veins: 'superficial_venous_palmar_arch',
  superficial_venous_palmar_arch: 'palmar_digital_veins',
  basilic_vein: 'median_cubital_vein median_antebrachial_vein',
  cephalic_vein: 'dorsal_venous_network_of_hand',
  dorsal_venous_network_of_hand: 'dorsal_digital_veins_of_hand',
  // neck and head
  external_jugular_vein: 'suprascapular_vein posterior_division_of_retromandibular_vein occipital_vein anterior_jugular_vein',
  internal_jugular_vein: 'common_facial_vein lingual_vein superior_thyroid_vein sigmoid_sinus inferior_petrosal_sinus',
  // brain: the sagittal sinus usually turns right and the straight sinus left
  sigmoid_sinus: 'transverse_sinus',
  transverse_sinus: 'superior_petrosal_sinus',
  transverse_sinus_r: 'superior_sagittal_sinus',
  transverse_sinus_l: 'straight_sinus',
  straight_sinus: 'inferior_sagittal_sinus',
  inferior_petrosal_sinus: 'cavernous_sinus',
  inferior_petrosal_sinus_l: 'basilar_venous_plexus',
  cavernous_sinus: 'superior_ophthalmic_vein inferior_ophthalmic_vein',
  cavernous_sinus_l: 'anterior_intercavernous_sinus posterior_intercavernous_sinus',
  common_facial_vein: 'facial_vein anterior_division_of_retromandibular_vein',
  anterior_division_of_retromandibular_vein: 'retromandibular_vein',
  posterior_division_of_retromandibular_vein: 'posterior_auricular_vein',
  retromandibular_vein: 'maxillary_veins superficial_temporal_veins',
  facial_vein: 'angular_vein submental_vein superior_labial_vein inferior_labial_veins',
  // abdomen: blood from the gut and spleen goes through the liver first
  // (the model labels the vena cava behind the liver as its thoracic part, so the hepatic veins join it there)
  inferior_vena_cava_thoracic_part: 'inferior_vena_cava_abdominal_part hepatic_veins',
  inferior_vena_cava_abdominal_part: 'common_iliac_vein left_renal_vein right_renal_vein right_testicular_vein',
  left_renal_vein: 'left_testicular_vein',
  hepatic_veins: 'liver',
  liver: 'hepatic_portal_vein',
  hepatic_portal_vein: 'splenic_vein superior_mesenteric_vein',
  splenic_vein: 'inferior_mesenteric_vein left_gastro_omental_vein',
  superior_mesenteric_vein: 'middle_colic_vein right_colic_vein right_gastro_omental_vein',
  inferior_mesenteric_vein: 'sigmoid_veins',
  // pelvis and leg
  common_iliac_vein: 'external_iliac_vein internal_iliac_vein left_ascending_lumbar_vein right_ascending_lumbar_vein',
  '@_ascending_lumbar_vein': 'lumbar_veins',
  internal_iliac_vein: 'iliolumbar_vein superior_gluteal_veins inferior_gluteal_veins internal_pudendal_vein',
  internal_pudendal_vein_l: 'deep_dorsal_vein_of_penis',
  external_iliac_vein: 'femoral_vein inferior_epigastric_vein',
  femoral_vein: 'deep_femoral_vein popliteal_vein great_saphenous_vein lateral_circumflex_femoral_veins medial_circumflex_femoral_veins',
  popliteal_vein: 'anterior_tibial_veins posterior_tibial_veins small_saphenous_vein',
  posterior_tibial_veins: 'fibular_veins medial_plantar_veins lateral_plantar_veins',
  great_saphenous_vein: 'dorsal_venous_arch_of_foot',
});

// tissue fed by this artery drains into these veins. An artery that is not listed drains like the artery it comes from.
const DRAINS = {
  left_coronary_artery: ['coronary_sinus'],
  right_coronary_artery: ['coronary_sinus'],
  left_pulmonary_artery: ['left_superior_pulmonary_vein', 'left_inferior_pulmonary_vein'],
  right_pulmonary_artery: ['right_superior_pulmonary_vein', 'right_inferior_pulmonary_vein'],
  '@_subclavian_artery': ['@_subclavian_vein'],
  axillary_artery: ['axillary_vein'],
  brachial_artery: ['brachial_veins'],
  radial_artery: ['radial_veins'],
  ulnar_artery: ['ulnar_veins'],
  deep_palmar_arch: ['deep_venous_palmar_arch'],
  superficial_palmar_arch: ['superficial_venous_palmar_arch'],
  common_palmar_digital_arteries: ['palmar_digital_veins'],
  dorsal_metacarpal_arteries: ['dorsal_venous_network_of_hand'],
  dorsal_digital_arteries_of_hand: ['dorsal_digital_veins_of_hand'],
  anterior_circumflex_humeral_artery: ['anterior_circumflex_humeral_vein'],
  posterior_circumflex_humeral_artery: ['posterior_circumflex_humeral_vein'],
  subscapular_artery: ['subscapular_vein'],
  circumflex_scapular_artery: ['circumflex_scapular_vein'],
  thoracodorsal_artery: ['thoracodorsal_vein'],
  lateral_thoracic_artery: ['lateral_thoracic_vein'],
  suprascapular_artery: ['suprascapular_vein'],
  transverse_cervical_artery: ['external_jugular_vein'],
  inferior_thyroid_artery: ['@_brachiocephalic_vein'],
  vertebral_artery: ['vertebral_vein'],
  deep_cervical_artery: ['vertebral_vein'],
  internal_thoracic_artery: ['internal_thoracic_veins'],
  musculophrenic_artery: ['musculophrenic_veins'],
  '@_common_carotid_artery': ['internal_jugular_vein'],
  occipital_artery: ['occipital_vein'],
  superficial_temporal_artery: ['superficial_temporal_veins'],
  maxillary_artery: ['maxillary_veins'],
  facial_artery: ['facial_vein'],
  angular_artery: ['angular_vein'],
  submental_artery: ['submental_vein'],
  superior_labial_artery: ['superior_labial_vein'],
  inferior_labial_artery: ['inferior_labial_veins'],
  ophthalmic_artery: ['superior_ophthalmic_vein'],
  // brain: outer surface to the sagittal sinus, deep parts to the straight sinus, back and below to the transverse sinus
  anterior_cerebral_artery: ['superior_sagittal_sinus'],
  middle_cerebral_artery_m1_segment: ['superior_sagittal_sinus'],
  proximal_lateral_striate_branches: ['straight_sinus'],
  distal_lateral_striate_branches: ['straight_sinus'],
  posterior_cerebral_artery: ['transverse_sinus'],
  basilar_artery: ['superior_petrosal_sinus_l', 'superior_petrosal_sinus_r'],
  superior_cerebellar_artery: ['straight_sinus'],
  anterior_inferior_cerebellar_artery: ['superior_petrosal_sinus'],
  posterior_inferior_cerebellar_artery: ['transverse_sinus'],
  supra_orbital_artery: ['angular_vein'],
  supratrochlear_artery: ['angular_vein'],
  thoracic_aorta: ['azygos_vein'],
  posterior_intercostal_arteries_l: ['hemi_azygos_vein', 'accessory_hemi_azygos_vein'],
  subcostal_artery: ['@_subcostal_vein'],
  abdominal_aorta: ['inferior_vena_cava_abdominal_part'],
  lumbar_arteries: ['lumbar_veins'],
  '@_renal_artery': ['@_renal_vein'],
  '@_testicular_artery': ['@_testicular_vein'],
  superior_epigastric_artery: ['superior_epigastric_veins'],
  inferior_epigastric_artery: ['inferior_epigastric_vein'],
  internal_pudendal_artery: ['internal_pudendal_vein'],
  dorsal_artery_of_penis: ['deep_dorsal_vein_of_penis'],
  coeliac_trunk: ['hepatic_portal_vein'],
  splenic_artery: ['splenic_vein'],
  gastroduodenal_artery: ['right_gastro_omental_vein'],
  superior_mesenteric_artery: ['superior_mesenteric_vein'],
  middle_colic_artery: ['middle_colic_vein'],
  right_colic_artery: ['right_colic_vein'],
  inferior_mesenteric_artery: ['inferior_mesenteric_vein'],
  sigmoid_arteries: ['sigmoid_veins'],
  common_iliac_artery: ['common_iliac_vein'],
  external_iliac_artery: ['external_iliac_vein'],
  internal_iliac_artery: ['internal_iliac_vein'],
  superior_gluteal_artery: ['superior_gluteal_veins'],
  inferior_gluteal_artery: ['inferior_gluteal_veins'],
  iliolumbar_artery: ['iliolumbar_vein'],
  femoral_artery: ['femoral_vein'],
  deep_femoral_artery: ['deep_femoral_vein'],
  lateral_circumflex_femoral_artery: ['lateral_circumflex_femoral_veins'],
  medial_circumflex_femoral_artery: ['medial_circumflex_femoral_veins'],
  popliteal_artery: ['popliteal_vein'],
  anterior_tibial_artery: ['anterior_tibial_veins'],
  posterior_tibial_artery: ['posterior_tibial_veins'],
  fibular_artery: ['fibular_veins'],
  medial_plantar_artery: ['medial_plantar_veins'],
  lateral_plantar_artery: ['lateral_plantar_veins'],
};

// The model draws these with a gap to the vessel they belong to; these neighbours fill it, so they are lit too.
const BRIDGES = {
  basilar_artery: ['vertebral_artery_r'],
  deep_artery_of_penis: ['dorsal_artery_of_penis'],
  internal_pudendal_vein: ['inferior_gluteal_veins'],
  obturator_artery: ['inferior_gluteal_artery'],
  anterior_circumflex_humeral_artery: ['brachial_artery'],
  superficial_branch_of_transverse_cervical_artery: ['deep_branch_of_transverse_cervical_artery'],
  subcostal_artery: ['abdominal_aorta'],
  superior_phrenic_arteries: ['inferior_phrenic_artery', 'abdominal_aorta'],
  posterior_tibial_veins: ['anterior_tibial_veins'],
  posterior_auricular_vein: ['retromandibular_vein'],
};

// organs whose veins are not the partners of their arteries
const ORGAN_DRAINS = {
  liver: ['hepatic_veins'],
  suprarenal_gland_l: ['left_renal_vein'],
  suprarenal_gland_r: ['inferior_vena_cava_abdominal_part'],
  superior_lobe_of_left_lung: ['left_superior_pulmonary_vein'],
  inferior_lobe_of_left_lung: ['left_inferior_pulmonary_vein'],
  superior_lobe_of_right_lung: ['right_superior_pulmonary_vein'],
  middle_lobe_of_right_lung: ['right_superior_pulmonary_vein'],
  inferior_lobe_of_right_lung: ['right_inferior_pulmonary_vein'],
};

const WORD = { l: 'left', r: 'right' };
const sideOf = (id) => id.match(/_([lr])$/)?.[1] ?? (/^left_/.test(id) ? 'l' : /^right_/.test(id) ? 'r' : '');

function lookup(map, id) {
  const base = id.replace(/_[lr]$/, '');
  return map[id] ?? map[base] ?? map[base.replace(/^(left|right)_/, '@_')];
}
// name from a table -> real structure id, keeping the side of the vessel we come from
function resolve(name, side, known) {
  const n = name.replace('@', WORD[side]);
  return [n, `${n}_${side}`].find((x) => known.has(x));
}

export const nextFrom = (id, known) => (lookup(FROM, id) ? resolve(lookup(FROM, id), sideOf(id), known) : undefined);
export const nextInto = (id, known) => (lookup(INTO, id) ? resolve(lookup(INTO, id), sideOf(id), known) : undefined);

export const bridgesOf = (id, known) => (lookup(BRIDGES, id) ?? []).map((n) => resolve(n, sideOf(id), known)).filter(Boolean);

function veinsOf(artery, known) {
  for (let a = artery; a; a = nextFrom(a, known)) {
    const v = lookup(DRAINS, a);
    if (v) return v.map((x) => resolve(x, sideOf(a), known)).filter(Boolean);
  }
  return [];
}

function chain(id, next, known) {
  const out = [id];
  for (let n = next(id, known); n; n = next(n, known)) out.push(n);
  return out;
}

// Put chains that all end at the heart into steps: step 0 is the heart, vessels equally far from it share a step.
function levels(chains) {
  const steps = [];
  const seen = new Set();
  for (const c of chains) {
    [...c].reverse().forEach((id, i) => {
      if (seen.has(id)) return;
      seen.add(id);
      (steps[i] ??= []).push(id);
    });
  }
  return steps;
}

/**
 * The way from the heart to a structure and back, as steps of structure ids:
 * out[0] is the heart chamber that pumps, the last step of back is the chamber the blood returns to.
 * bridges are vessels to light as well, so the route has no holes in 3D.
 * A selected artery only has a way out, a selected vein only a way back. Null when there is nothing to show.
 */
export function routeOf(id, arteries, known) {
  const isArtery = !!lookup(FROM, id);
  const isVein = !isArtery && id !== 'liver' && !!lookup(INTO, id);
  // the lungs: show the trip that fetches oxygen; their small bronchial arteries stay in the text
  const pulmonary = arteries.filter((a) => /pulmonary/.test(a));
  const feeders = isArtery ? [id] : isVein ? [] : pulmonary.length ? pulmonary : arteries;
  const filled = feeders.filter((a) => lookup(FROM, a));
  const out = levels(filled.map((a) => chain(a, nextFrom, known)));
  // the portal vein also feeds the liver but does not come straight from the heart
  const others = feeders.filter((a) => !filled.includes(a));
  if (others.length) (out[out.length - 1] ?? (out[0] = [])).push(...others);
  const veins = isArtery ? [] : isVein ? [id] : ORGAN_DRAINS[id] ?? [...new Set(feeders.flatMap((a) => veinsOf(a, known)))];
  const back = levels(veins.map((v) => chain(v, nextInto, known))).reverse();
  if (!out.length && !back.length) return null;
  // feeders and drains are the vessels right next to the structure
  return { out, back, feeders: isArtery || isVein ? [] : feeders, drains: isArtery || isVein ? [] : veins, bridges: [...out, ...back].flat().flatMap((x) => bridgesOf(x, known)) };
}

/** Pulmonary arteries carry oxygen-poor blood and pulmonary veins oxygen-rich blood: the opposite of the rest of the body. */
export const isOxygenRich = (id) => (/pulmonary_vein|^left_(atrium|ventricle)$/.test(id) ? true : /pulmonary|^right_(atrium|ventricle)$/.test(id) ? false : !!lookup(FROM, id));
