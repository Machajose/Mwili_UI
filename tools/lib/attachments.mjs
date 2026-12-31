// Which source patches belong to which muscle. Pure data and functions, so they can be unit tested.
// 'o' = origin marker, 'e' = end (insertion) marker in Z-Anatomy.

// Muscles whose patches are filed under another name (a shared tendon, or the whole muscle instead of one head).
const FROM = {
  origin: {
    superficial_part_of_masseter: 'masseter',
    deep_part_of_masseter: 'masseter',
    extensor_carpi_radialis_brevis: 'common_extensor_tendon',
    extensor_digitorum: 'common_extensor_tendon',
    extensor_digiti_minimi: 'common_extensor_tendon',
    humeral_head_of_extensor_carpi_ulnaris: 'common_extensor_tendon',
    ulnar_head_of_extensor_carpi_ulnaris: 'extensor_carpi_ulnaris',
    flexor_carpi_radialis: 'common_flexor_tendon',
    palmaris_longus_muscle: 'common_flexor_tendon',
    humeral_head_of_flexor_carpi_ulnaris: 'common_flexor_tendon',
    humero_ulnar_head_of_flexor_digitorum_superficialis: 'common_flexor_tendon',
    radial_head_of_flexor_digitorum_superficialis: 'flexor_digitorum_superficialis',
    superficial_head_of_pronator_teres: 'pronator_teres',
    clavicular_head_of_pectoralis_major_muscle: 'pectoralis_major_muscle',
    oblique_head_of_adductor_pollicis: 'adductor_pollicis',
  },
  insertion: {
    superficial_part_of_masseter: 'masseter',
    deep_part_of_masseter: 'masseter',
    long_head_of_biceps_brachii: 'biceps_brachii_muscle',
    short_head_of_biceps_brachii: 'biceps_brachii_muscle',
    long_head_of_triceps_brachii: 'triceps_brachii_muscle',
    lateral_head_of_triceps_brachii: 'triceps_brachii_muscle',
    medial_head_of_triceps_brachii: 'triceps_brachii_muscle',
    acromial_part_of_deltoid_muscle: 'deltoid_muscle',
    clavicular_part_of_deltoid_muscle: 'deltoid_muscle',
    scapular_spinal_part_of_deltoid_muscle: 'deltoid_muscle',
    clavicular_head_of_pectoralis_major_muscle: 'pectoralis_major_muscle',
    sternocostal_head_of_pectoralis_major_muscle: 'pectoralis_major_muscle',
    abdominal_part_of_pectoralis_major_muscle: 'pectoralis_major_muscle',
    humeral_head_of_extensor_carpi_ulnaris: 'extensor_carpi_ulnaris',
    ulnar_head_of_extensor_carpi_ulnaris: 'extensor_carpi_ulnaris',
    humeral_head_of_flexor_carpi_ulnaris: 'flexor_carpi_ulnaris',
    ulnar_head_of_flexor_carpi_ulnaris: 'flexor_carpi_ulnaris',
    humero_ulnar_head_of_flexor_digitorum_superficialis: 'flexor_digitorum_superficialis',
    radial_head_of_flexor_digitorum_superficialis: 'flexor_digitorum_superficialis',
    superficial_head_of_pronator_teres: 'pronator_teres',
    deep_head_of_pronator_teres: 'pronator_teres',
    oblique_head_of_adductor_pollicis: 'adductor_pollicis',
    transverse_head_of_adductor_pollicis: 'adductor_pollicis',
    lateral_head_of_gastrocnemius: 'triceps_surae_muscle',
    medial_head_of_gastrocnemius: 'triceps_surae_muscle',
    soleus_muscle: 'triceps_surae_muscle',
    calcaneal_tendon: 'triceps_surae_muscle',
    long_head_of_biceps_femoris: 'biceps_femoris_muscle',
    short_head_of_biceps_femoris: 'biceps_femoris_muscle',
    iliacus_muscle: 'iliopsoas_muscle',
    psoas_major: 'iliopsoas_muscle',
    rectus_femoris_muscle: 'quadriceps_femoris_muscle',
    vastus_intermedius_muscle: 'quadriceps_femoris_muscle',
    vastus_lateralis_muscle: 'quadriceps_femoris_muscle',
    vastus_medialis_muscle: 'quadriceps_femoris_muscle',
  },
};

// Markers the source has the other way round, found by checking which bone each one lies on.
// An entry is a whole muscle, or one marker ("muscle|e1").
const FLIPPED = new Set([
  'pectoralis_minor_muscle',
  'serratus_anterior_muscle',
  'subclavius_muscle',
  'scalenus_anterior_muscle',
  'scalenus_medius_muscle',
  'scalenus_posterior_muscle',
  'longus_capitis_muscle',
  'procerus_muscle',
  'ascending_part_of_trapezius_muscle',
  'transverse_part_of_trapezius_muscle',
  'descending_part_of_trapezius_muscle',
  'sternocostal_head_of_pectoralis_major_muscle', // its 'e' markers lie on the sternum
  'latissimus_dorsi_muscle|e', // the slip from the inferior angle of the scapula
  'adductor_pollicis|e', // on the capitate
]);

// Markers that lie on a different bone from the one textbooks give. Left out rather than teach a contradiction.
const IGNORED = new Set([
  'lateral_pterygoid_muscle',
  'nasalis_muscle',
  'deep_head_of_flexor_pollicis_brevis',
  'extensor_carpi_ulnaris|e',
  'extensor_hallucis_longus|e',
]);

const listed = (set, base, marker) => set.has(base) || set.has(`${base}|${marker}`);
export const isFlipped = (base, marker) => listed(FLIPPED, base, marker);
export const isIgnored = (base, marker) => listed(IGNORED, base, marker);

/** Patches to use for a muscle (id without _l/_r): { origin: [[base, 'o']], insertion: [[base, 'e']] } */
export function patchNamesFor(base) {
  return {
    origin: [[FROM.origin[base] ?? base, 'o']],
    insertion: [[FROM.insertion[base] ?? base, 'e']],
  };
}
