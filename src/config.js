
export const CONFIG = {
  appName: 'Anatomy Atlas',
  // Where "Report an issue" e-mails go. Use a monitored address (a class-rep or lecturer e-mail).
  reportEmail: 'machajose608@gmail.com',
  // Leave empty unless you have WRITTEN permission to name your university. Naming an institution can
  // imply endorsement. Example: 'Pilot with the School of Health Sciences'.
  pilotLine: '',
  // Shown in the footer and About page.
  disclaimer:
    'Educational use only. Not for diagnosis, treatment or clinical decisions. Content marked "Draft" has not been reviewed by a qualified anatomy teacher and may contain errors.',
  // SAFETY: when true, the quiz only uses structures a lecturer has marked 'reviewed'. Set this to true before
  // students use the real atlas. It is false here only so the demo quiz works with placeholder data.
  quizOnlyReviewed: false,
  // Number of questions offered in the quiz setup.
  quizLengths: [5, 10],
};
