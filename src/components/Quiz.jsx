import { useEffect, useMemo, useRef, useState } from 'react';
import { CONFIG } from '../config.js';
import { buildQuiz, makeRng, summarize, MIN_POOL } from '../lib/quiz.js';
import { load, save } from '../lib/storage.js';

export default function Quiz({ pool, nameOf, lastPick, onHighlight, onActive }) {
  const [mode, setMode] = useState('name');
  const [count, setCount] = useState(CONFIG.quizLengths[0]);
  const [quiz, setQuiz] = useState(null); // { questions }
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [feedback, setFeedback] = useState(null); // { correct, text }
  const [done, setDone] = useState(false);
  const handledPick = useRef(0);

  const q = quiz?.questions[index];
  const canStart = pool.length >= MIN_POOL;
  const weak = useMemo(() => {
    const missed = load('missed', {});
    return Object.entries(missed)
      .filter(([id]) => pool.some((s) => s.id === id))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [pool, done]);

  // tell the app which structure to highlight / whether a quiz is running
  useEffect(() => {
    onActive(!!quiz && !done);
    if (!quiz || done || !q) {
      onHighlight(null);
      return;
    }
    if (feedback) onHighlight(q.answerId);
    else onHighlight(mode === 'name' ? q.answerId : null);
  }, [quiz, done, q, feedback, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { onActive(false); onHighlight(null); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function start() {
    const result = buildQuiz({ pool, mode, count, rng: makeRng() });
    if (!result.ok) return;
    setQuiz(result);
    setIndex(0);
    setAnswers([]);
    setFeedback(null);
    setDone(false);
    handledPick.current = lastPick.n;
  }

  function record(correct, pickedId) {
    setAnswers((a) => [...a, { id: q.answerId, correct }]);
    setFeedback({
      correct,
      text: correct ? 'Correct.' : pickedId ? `Not quite – that was ${nameOf(pickedId)}. The answer is ${q.prompt}.` : `The answer is ${q.prompt}.`,
    });
  }

  // "locate" mode: the player taps a structure in the 3D view
  useEffect(() => {
    if (!quiz || done || !q || mode !== 'locate' || feedback) return;
    if (lastPick.n === handledPick.current) return;
    handledPick.current = lastPick.n;
    if (lastPick.id) record(lastPick.id === q.answerId, lastPick.id);
  }, [lastPick]); // eslint-disable-line react-hooks/exhaustive-deps

  function next() {
    setFeedback(null);
    if (index + 1 >= quiz.questions.length) finish();
    else setIndex(index + 1);
  }

  function finish() {
    setDone(true);
    const all = answers;
    const sum = summarize(all);
    const history = load('quizHistory', []);
    save('quizHistory', [...history, { date: new Date().toISOString().slice(0, 10), mode, correct: sum.correct, total: sum.total }].slice(-30));
    const missed = load('missed', {});
    for (const a of all) {
      if (!a.correct) missed[a.id] = (missed[a.id] || 0) + 1;
      else if (missed[a.id]) missed[a.id] = Math.max(0, missed[a.id] - 1);
    }
    save('missed', missed);
  }

  if (!quiz) {
    return (
      <section className="card">
        <h2>Quiz</h2>
        <p className="small muted">
          Questions use only the names of structures in the regions you have loaded. Names come from the model data, so treat the quiz as practice, not an
          exam.
        </p>
        <fieldset>
          <legend>Type</legend>
          <label>
            <input type="radio" name="mode" checked={mode === 'name'} onChange={() => setMode('name')} /> Name it (a structure is highlighted, choose its name)
          </label>
          <label>
            <input type="radio" name="mode" checked={mode === 'locate'} onChange={() => setMode('locate')} /> Find it (tap the named structure in the 3D view;
            needs a mouse or touch)
          </label>
        </fieldset>
        <fieldset>
          <legend>Questions</legend>
          {CONFIG.quizLengths.map((n) => (
            <label key={n}>
              <input type="radio" name="count" checked={count === n} onChange={() => setCount(n)} /> {n}
            </label>
          ))}
        </fieldset>
        {!canStart && (
          <p className="banner-warn">
            {CONFIG.quizOnlyReviewed
              ? `The quiz needs at least ${MIN_POOL} lecturer-reviewed structures in the regions you have loaded. Load more regions, or ask your lecturer to review more entries.`
              : `Load at least ${MIN_POOL} structures (open one or more regions) to start.`}
          </p>
        )}
        <button className="primary" disabled={!canStart} onClick={start}>
          Start quiz
        </button>
        {weak.length > 0 && (
          <div>
            <h3>Your weak spots</h3>
            <ul>
              {weak.map(([id, n]) => (
                <li key={id}>
                  {nameOf(id)} <span className="muted">(missed {n}×)</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    );
  }

  if (done) {
    const sum = summarize(answers);
    return (
      <section className="card" aria-live="polite">
        <h2>
          Score: {sum.correct} / {sum.total} ({sum.percent}%)
        </h2>
        {sum.missed.length > 0 && (
          <>
            <p>Review these:</p>
            <ul>
              {sum.missed.map((id) => (
                <li key={id}>{nameOf(id)}</li>
              ))}
            </ul>
          </>
        )}
        <button className="primary" onClick={() => setQuiz(null)}>
          Back to quiz menu
        </button>
      </section>
    );
  }

  return (
    <section className="card" aria-live="polite">
      <p className="small muted">
        Question {index + 1} of {quiz.questions.length}
      </p>
      {mode === 'name' ? <h2>What is the highlighted structure?</h2> : <h2>Tap: {q.prompt}</h2>}
      {mode === 'name' && (
        <div className="options">
          {q.options.map((o) => (
            <button key={o.id} disabled={!!feedback} onClick={() => record(o.id === q.answerId, o.id)}>
              {o.label}
            </button>
          ))}
        </div>
      )}
      {mode === 'locate' && !feedback && (
        <button onClick={() => record(false, null)}>I don&apos;t know (show me)</button>
      )}
      {feedback && (
        <>
          <p className={feedback.correct ? 'ok-text' : 'bad-text'}>{feedback.text}</p>
          <button className="primary" onClick={next}>
            {index + 1 >= quiz.questions.length ? 'See score' : 'Next'}
          </button>
        </>
      )}
    </section>
  );
}
