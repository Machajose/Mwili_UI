# Writing and reviewing content

All text lives in `public/data/structures.json`. One entry per node in the models. Never rename `id`: it must equal the node name in the GLB (the validator checks this).

```json
{ "id": "biceps_brachii_r", "name_en": "Biceps brachii (right)", "name_la": "Musculus biceps brachii",
  "system": "Muscular", "region": "upper-limb", "summary": "...", "clinical_note": "",
  "status": "draft", "source": "original", "reviewed_by": "", "reviewed_on": "" }
```

## Rules
1. **Source of truth:** write from the textbook your school uses (Gray's, Moore, Snell, etc.). Do not paste text from books, Easy Anat, or any website: it is copyrighted. Write your own words. Record the source in `source` (`original` if you wrote it yourself).
2. **AI is allowed for first drafts only**, and every sentence must be checked against a textbook by a human, then by the reviewer. AI states wrong nerve supplies and attachments with confidence.
3. **Every card starts as `draft`.** Only the lecturer changes it to `reviewed` and fills `reviewed_by` and `reviewed_on` (the validator rejects `reviewed` without both).
4. **Muscle template:** origin · insertion · action · nerve supply · (artery) · one clinical note.
5. **Names:** use the English name students are examined on, plus the Latin (Terminologia Anatomica) in `name_la`. Keep left/right in the name; they are separate structures.
6. **Clinical notes** are for the reviewer to write or approve. Keep them short and factual (e.g. injury, sign, test).
7. **No patient information, ever.**
8. After adding nodes: `npm run content:skeleton` (adds stubs only), then `npm run content:validate`.

## Review workflow
Reviewer gets a spreadsheet or the JSON (you can export to CSV yourself), checks each entry, and you apply their edits. Reviewer's name and date go in the entry. Students can use "Report an error" on each card; set a real monitored address in `src/config.js`.
