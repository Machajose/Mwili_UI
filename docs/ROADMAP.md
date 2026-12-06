# Roadmap: what to do, in order

Do not skip the first two steps. Everything else depends on them.

## Step 0: Get a lecturer on board BEFORE you build content (1 conversation)
Ask one anatomy or clinical medicine lecturer to be the **content reviewer**. Show them the demo. Ask: which region first, which textbook is the standard, will they review cards, can their students pilot it. Get their agreement in writing (an email is enough). Without a reviewer, you can build the app but you must not call it study material.

## Step 1: Run the demo and read the code (1 evening)
`npm install && npm run dev`. Open `src/App.jsx`, `src/components/Viewer3D.jsx`, `tools/build-models.mjs`. Everything is commented. Break something on purpose and see the tests catch it.

## Step 2: One real region, end to end (the MVP, 1 to 3 weekends)
Pick **one** region (suggestion: upper limb: bones, muscles, main nerves). Follow `docs/GETTING-REAL-MODELS.md` to get real models into `raw/body.glb`, edit `data-src/region-map.json` to define the region (set `"placeholder": false`), run `npm run models:inspect`, then `npm run models:build`. Run `npm run content:skeleton` to create cards for every structure.
**Done when:** the region loads on a mid-range Android phone over mobile data in under ~15 s (Data saver), all names are correct and unique, and `npm run content:validate` passes.

## Step 3: Fill the cards and get them reviewed
Use `docs/CONTENT-GUIDE.md`. Reviewer marks entries `reviewed`. Aim for: every bone, muscle (origin, insertion, action, nerve), main nerves and arteries.
**Done when:** 100% of the region's structures are reviewed, and `quizOnlyReviewed` is `true` in `src/config.js`.

## Step 4: Pilot with 10 to 20 students
Deploy (`docs/DEPLOY.md`). Watch 3 students use it on their own phones without helping. Collect: what confused them, what was slow, what was wrong. Fix the top three.
**Done when:** students can find and learn structures without your help.

## Step 5: Add regions one at a time
Thorax → abdomen → head and neck → lower limb → pelvis → neuro. Repeat steps 2 and 3 for each. Do not add a region until the previous one is reviewed.

## Step 6: Only after real usage, consider extras
In rough priority: Swahili/English toggle; clinical correlations (reviewer-written); better quizzes (spaced repetition: plain logic, no AI); accounts/leaderboards (needs a privacy notice and Data Protection review first); CT/MRI atlas (hard: needs licensed datasets and a lot of annotation). An AI tutor is optional, last, and must only answer from the reviewed content.
