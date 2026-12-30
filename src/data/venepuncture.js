// Draft teaching content: choosing a vein for venepuncture in the arm.
// For learning only. Always follow your own laboratory or hospital SOP. A lecturer should check this before students rely on it.
export const ROLE = {
  first: { label: 'First choice', colour: '#3ddc84' },
  backup: { label: 'Backup', colour: '#ffb000' },
  avoid: { label: 'Avoid', colour: '#ff4d4d' },
};

// base ids; the app adds _r or _l for the chosen arm
export const ITEMS = [
  {
    id: 'median_cubital_vein',
    role: 'first',
    why: 'Large, close to the surface and held in place. In the cubital fossa it lies over the bicipital aponeurosis, which separates it from the brachial artery and the median nerve below.',
  },
  {
    id: 'cephalic_vein',
    role: 'backup',
    why: 'Runs along the thumb side of the forearm and arm. A good second choice, but it moves under the needle more easily, and the lateral antebrachial cutaneous nerve lies close to it.',
  },
  {
    id: 'basilic_vein',
    role: 'backup',
    why: 'Runs along the little-finger side. Often large but the riskiest of the three, because the brachial artery, the median nerve and the medial antebrachial cutaneous nerve run close to it. Use it last, with great care.',
  },
  {
    id: 'dorsal_venous_network_of_hand',
    role: 'backup',
    why: 'Veins on the back of the hand. Used with a small needle when the elbow veins cannot be used. The sticks are more painful and the veins smaller.',
  },
  {
    id: 'brachial_artery',
    role: 'avoid',
    why: 'Lies deep in the cubital fossa, just medial to the biceps tendon. If you hit it you see bright red, pulsing blood. Withdraw and press firmly.',
  },
  {
    id: 'median_nerve',
    role: 'avoid',
    why: 'Runs beside the brachial artery. Hitting it gives a sudden electric shock down the forearm or hand. Withdraw the needle at once.',
  },
  {
    id: 'medial_antebrachial_cutaneous_nerve',
    role: 'avoid',
    why: 'A skin nerve close to the basilic vein. Injury causes numbness or burning on the inner forearm.',
  },
  {
    id: 'lateral_antebrachial_cutaneous_nerve',
    role: 'avoid',
    why: 'A skin nerve close to the cephalic vein. Injury causes numbness or burning on the outer forearm.',
  },
];

export const STEPS = [
  'Check the request form and the patient identity before anything else.',
  'Wash your hands and put on gloves.',
  'Apply the tourniquet about 7 to 10 cm above the site, and release it within one minute.',
  'Feel for the vein with a fingertip. A vein feels springy; an artery pulses.',
  'Clean the site, let it dry, and do not touch it again.',
  'Insert the needle with the bevel up at a shallow angle, then fill the tubes in the correct order.',
  'Release the tourniquet, withdraw the needle, and press on the site with gauze.',
];

// correct answer first; the screen rotates the order so it is not always option A
export const QUESTIONS = [
  {
    q: 'Which vein is the first choice for venepuncture in the arm?',
    options: ['Median cubital vein', 'Basilic vein', 'Brachial vein', 'Cephalic vein at the wrist'],
    why: 'The median cubital vein is large and fixed, and the bicipital aponeurosis lies between it and the artery and nerve.',
  },
  {
    q: 'Which of the three arm veins lies closest to the brachial artery and median nerve?',
    options: ['Basilic vein', 'Cephalic vein', 'Median cubital vein', 'Dorsal venous network'],
    why: 'The basilic vein runs on the medial side, near the artery, the median nerve and the medial antebrachial cutaneous nerve.',
  },
  {
    q: 'After the needle goes in, bright red blood pulses into the tube. What most likely happened?',
    options: ['You entered the brachial artery', 'You entered the cephalic vein correctly', 'The tourniquet is too loose', 'The tube has too much vacuum'],
    why: 'Bright red, pulsing blood points to an artery. Withdraw the needle, press firmly on the site, and report it.',
  },
  {
    q: 'The patient suddenly says they feel an electric shock down the forearm. What do you do?',
    options: ['Withdraw the needle at once', 'Keep going, it will pass', 'Push the needle in further', 'Tighten the tourniquet'],
    why: 'A sudden shooting pain suggests nerve contact. Stop immediately and withdraw the needle.',
  },
  {
    q: 'What is the usual limit for leaving a tourniquet on?',
    options: ['One minute', 'Five minutes', 'Ten minutes', 'Until the tubes are full'],
    why: 'A tourniquet left longer than about one minute can change some test results and causes discomfort.',
  },
];
