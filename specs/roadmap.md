# Mwili: roadmap

Small phases. Tick a box only after seeing it work on your own build.

## Done
- [x] Viewer, quiz, content pipeline
- [x] Regions built: upper limb, shoulder girdle muscles, thoracic cage, thoracic wall muscles,
      lower limb bones, lower limb muscles, spine and pelvis, head and neck, heart, lungs, digestive
- [x] Nerve and blood supply view
- [x] Lighting upgrade
- [x] Phone layout: body picture to start, model on most of the screen, sliding panels

## Improvements  <- current
Agreed order. The numbered phases below continue after or alongside these.
1. Built, tick after checking on your own phone:
   - [ ] Search the whole atlas from the first screen (everyday words, spelling help, examples)
   - [ ] Supply on the 3D model: the structure, its arteries and nerves stay lit, the rest is dimmed
   - [ ] The blood's whole journey, heart to structure and back, with "Follow the blood" step by step
   - [ ] Veins added: head and neck, lower limb, abdomen, chest wall, shoulder
   - [ ] Attachments on the 3D model: origin red, insertion blue, on the bones
   - [ ] Vessels and nerves added: head and neck, lower limb, abdomen, chest wall
2. [ ] Tendons that fade into muscle, and soft shadows (upper limb first)
3. [ ] Spotter mode and spaced review
4. [ ] Better limb vessels and nerves from Open3DModel (AnatomyTOOL, CC BY-SA), and other missing organs (Human Reference Atlas, CC BY 4.0; it also has renal and cystic vessels,
       but no limb vessels)
5. [ ] Swahili names and local examples, once there is a reviewer

## Phase 1: Remaining regions
Built, tick after checking on your own build:
- [ ] Trunk muscles (abdominal wall, back, pelvic floor)
- [ ] Brain, with its arteries and venous sinuses
- [ ] Eye, middle ear and their cranial nerves (the other cranial nerves are in the head and neck region)
- [ ] Urogenital and endocrine: kidneys, bladder, male organs, glands

Not built:
- [ ] Female reproductive organs (Human Reference Atlas, CC BY 4.0; they need fitting to this male body)

## Phase 2: System layers
- [ ] Add Urinary, Reproductive, Endocrine, Sensory (built, tick after checking)
- [ ] Add natural tissue colours (in the repo, check on your own build)

## Phase 3: Structure details
- [ ] Muscles (drafts written)
- [ ] Bones
- [ ] Organs
- [ ] Nerves and vessels

## Phase 4: Publish properly
- [ ] Credits page
- [ ] Real report e-mail and licence name
- [ ] Phone load test, then deploy

## Phase 5: Classmate test
- [ ] 3 to 5 students use it unaided; fix the top 3 problems

## Later
- Venepuncture view (written, not in the repo yet), then check it on real data
- Disease modules (hypertension, diabetes, haemolytic anaemia)
- Lecturer review
- Mirror and Hand modes

## Known gaps
Female reproductive organs are missing. The kidneys show only the outside; the renal pelvis is left out (licence).
The borders between parts of the bowel were set by this project (ileocaecal opening, pelvic brim, S3, pelvic floor;
jejunum two fifths, ileum three fifths). Confirm them at lecturer review.
The straight sinus is drawn by this project; the occipital sinus is left out (wrong place in the source model).
The spinal cord, foot muscles and deep hip rotators are in the source model but not in a region yet.
Only one vertebral artery is listed as the way to the basilar artery; both are lit.
Inferior gluteal nerve, phrenic nerve and ansa cervicalis are missing from the model.
Cranial nerve VIII is left out until the inner ear's licence is clear.
Supply routes follow the usual textbook pattern, not the variations. Where a vein is not in the model (e.g. the
obturator vein), the larger vein it joins is shown. Confirm the routes at lecturer review.
Some muscles have no marked attachment areas; bones have no supply notes yet.
Trapezius part names were swapped in the source model; corrected here, confirm at lecturer review.
