# Legal, licensing and safety checklist

I am not a lawyer. This is a practical checklist from what I found; confirm with the university/ODPC where it matters.

## 1. What you may and may not take from Easy Anat
- I only read Easy Anat's **public pages**. I did **not** copy or reverse-engineer its code, and you should not either: its code, design, wording, quiz questions and branding are not licensed for reuse (I found no open-source licence).
- Its 3D models say they come from Z-Anatomy / BodyParts3D (open). **Use those sources directly.**
- Do not use its name, logo, colours or layout. Do not copy its text or questions. Features and ideas are free to reimplement.

## 2. Model licences
CC BY-SA 4.0 needs: credit (About page + ATTRIBUTION.md), a note that you changed it, and the same licence on your derived models. **Exclude any non-commercial sub-models** (use `excludeNodePatterns`). `npm run build:release` fails if the licence files are missing.

## 3. Naming the university
Do not put "Murang'a University of Technology", its logo or its name in the app, domain or social posts without **written permission** from the school. Implying endorsement can cause trouble even if well-meant. `pilotLine` in `src/config.js` is blank for this reason.

## 4. Personal data (Kenya Data Protection Act 2019)
This version collects **nothing** (quiz results stay in the browser's local storage). That is the simplest compliant position. If you later add accounts, scoreboards, analytics or Supabase: you become a data controller; tell users what you collect and why, collect the minimum, secure it, and check ODPC registration and guidance (the ODPC publishes guidance notes, including for education). Do this **before** collecting anything. Students are adults, but ask your school before using class lists.

## 5. Medical-accuracy safeguards (built in, keep them)
- Every card shows **Draft** or **Reviewed by NAME (date)**.
- `quizOnlyReviewed: true` before students use it, so quizzes never test unreviewed text.
- "Report an error" on every card; set a monitored address.
- Disclaimer in the footer and About page: educational use only, not for clinical decisions.
- The slice tool is labelled as not real cross-sectional imaging. Do not market it as CT/MRI.
- AI-written text must be checked against a textbook, then reviewed. See `CONTENT-GUIDE.md`.

## 6. Do not
Publish placeholder shapes as real anatomy; present unreviewed content as verified; add patient images or data; copy textbook figures or text; add tracking without telling users.
