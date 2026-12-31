import { CONFIG } from '../config.js';

export default function About({ onClose, anyPlaceholder }) {
  return (
    <section className="card about" aria-label="About, credits and licences">
      <div className="card-head">
        <h2>About, credits &amp; licences</h2>
        <button className="icon" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>
      <p>{CONFIG.disclaimer}</p>
      {CONFIG.pilotLine && <p>{CONFIG.pilotLine}</p>}
      {anyPlaceholder && (
        <p className="banner-warn">
          This build contains DEMO placeholder shapes made for software testing. They are not anatomically accurate.
        </p>
      )}
      <h3>Privacy</h3>
      <p>
        This app does not ask you to sign in and sends no personal data anywhere. Your quiz results are saved only in this browser on this device
        (local storage). Clearing site data removes them. If accounts or online scoreboards are added later, a privacy notice will be shown first.
      </p>
      <h3>Credits (keep these if you reuse the models)</h3>
      <ul>
        <li>
          3D anatomy models (when real models are installed): derived from <strong>Z-Anatomy</strong> (Gauthier Kervyn, Marcin Zielinski, Lluís Vinent and
          contributors), licensed <strong>CC BY-SA 4.0</strong>, which is itself based on <strong>BodyParts3D</strong>, © The Database Center for Life
          Science (DBCLS). Changes were made (split into regions, compressed, renamed).
        </li>
        <li>
          Kidneys: <strong>BodyParts3D</strong>, © The Database Center for Life Science licensed under <strong>CC Attribution 4.0 International</strong>. Changed: made
          smaller and moved to fit the model.
        </li>
        <li>
          Drawn or cut by this project, not from the sources: the straight sinus, dashed small branches, and the borders between the parts of the bowel.
        </li>
        <li>
          Cranial nerves: adapted in part by Z-Anatomy from <strong>Cranial Nerves and Foramina</strong>, University of Dundee CAHID, <strong>CC BY-SA 4.0</strong>.
        </li>
        <li>Anatomical terminology follows Terminologia Anatomica where available.</li>
        <li>Built with React and three.js (MIT licences).</li>
        <li>Demo placeholder shapes were generated for this project; they are not from any atlas.</li>
      </ul>
      <p className="small muted">
        Because the models are CC BY-SA, the model files and descriptions in this app are shared under the same licence (CC BY-SA 4.0). See ATTRIBUTION.md
        and LICENSE-DATA.md in the project.
      </p>
    </section>
  );
}
