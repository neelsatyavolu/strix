'use client';
import React from 'react';
import * as SixteenNS from '@/components/sixteen';
import { TabSlide, usePresence } from '@/components/sixteen';
import renderMathInElement from 'katex/contrib/auto-render';
import SessionStats from '@/components/sixteen/panels/SessionStats';
import Highlightable from '@/components/sixteen/test/Highlightable';
import { ExitTest } from '@/components/sixteen/test/ExitTest';
import ModuleCountdown from '@/components/sixteen/test/ModuleCountdown';
import { PaletteOverlay } from '@/components/sixteen/test/PaletteOverlay';
import ModuleReview from '@/components/sixteen/test/ModuleReview';
import DesmosPanel from '@/components/sixteen/test/DesmosPanel';
import { DirectionsModal, DoneAlreadyButton, DrillFeedback, EliminatorToggle } from '@/components/sixteen/test/QuestionAids';
import { FormulaSheet, GridIn } from '@/components/sixteen/test/MathAids';
import { AfterAnswer } from '@/components/sixteen/test/AfterAnswer';
import { GuideDialog } from '@/components/sixteen/study/Guide';
import { usePracticeSession } from '@/components/sixteen/session/SessionContext';
import { useLiveBroadcast } from '@/components/sixteen/session/LiveBroadcastContext';
import { throttle } from '@/lib/tutor/throttle';
import TeachRegion from '@/components/tutor/TeachRegion';
import { regionId } from '@/lib/tutor/anchors';
import dialogs from '@/components/sixteen/test/dialogs.module.css';
import chrome from '@/components/sixteen/test/chrome.module.css';
import { TestLoading, TestMessage } from '@/components/sixteen/screens/TestStates';
import { moduleReviewAction, moduleSubmitDisabled, moduleTimerIsRunning, moduleTimerResetKey, moduleTimerSeconds } from '@/lib/practice/sessionLogic.mjs';

// QuestionMath — Bluebook-faithful Math question (real CB items), with Desmos
// calculator + reference sheet. Renders MathML natively and KaTeX for \(...\).

function QuestionMath({ go, tutorOn, setTutorOn, statsOn, setStatsOn, kind = 'drill' }) {
  const NS = SixteenNS;
  const {
    TestHeader, DirectionsBar, Timer, TestFooter,
    OptionRow, FlagButton, QuestionNumberBadge, ToolButton,
  } = NS;
  const session = usePracticeSession();
  const report = useLiveBroadcast();
  // Mirror the calculator to a watching tutor. The separate updates (open toggle,
  // Desmos change, drag/resize) each report a partial `calc`; report() deep-merges
  // the calc key so they accumulate into {open,state,pos,size} without clobbering.
  // 800ms: Desmos change events fire very often; each one rebuilds the full
  // live session broadcast. Faster rates thrash Realtime under math practice.
  const reportCalc = React.useMemo(() => throttle((state) => report({ calc: { state } }), 800), [report]);
  const q = session.current;
  // Review answers like a drill: checked right away, retried until correct.
  const isDrill = session.mode === 'drill' || session.mode === 'review';

  const [seconds, setSeconds] = React.useState(moduleTimerSeconds('math'));
  const [hidden, setHidden] = React.useState(false);
  const [paletteOpen, setPaletteOpen] = React.useState(false);
  const [calcOpen, setCalcOpen] = React.useState(false);
  const [formulaOpen, setFormulaOpen] = React.useState(false);
  const calcShown = usePresence(calcOpen);
  const formulaShown = usePresence(formulaOpen);
  const [directionsOpen, setDirectionsOpen] = React.useState(false);
  const [guideOpen, setGuideOpen] = React.useState(false);
  const closeGuide = React.useCallback(() => setGuideOpen(false), []);
  const closeDirections = React.useCallback(() => setDirectionsOpen(false), []);
  const [eliminator, setEliminator] = React.useState(false);
  const [elim, setElim] = React.useState({});
  const [annotate, setAnnotate] = React.useState(false);
  const [reviewOpen, setReviewOpen] = React.useState(false);
  const closePalette = React.useCallback(() => setPaletteOpen(false), []);
  const [marks, setMarks] = React.useState({}); // questionId -> { stem } highlighted HTML
  const [dismissing, setDismissing] = React.useState(false);
  const timerResetKey = moduleTimerResetKey({ section: 'math', moduleKey: session.activeModule?.key });
  const canDismiss = session.mode !== 'review' && session.status === 'active';
  const timerRunning = moduleTimerIsRunning({
    status: session.status,
    timing: session.config?.timing,
    hasQuestion: !!q,
  });

  React.useEffect(() => {
    const el = document.getElementById('math-q-area');
    if (el) {
      try {
        renderMathInElement(el, {
          delimiters: [
            { left: '\\(', right: '\\)', display: false },
            { left: '\\[', right: '\\]', display: true },
          ],
          throwOnError: false,
        });
      } catch { /* MathML renders natively; ignore KaTeX failures */ }
    }
  }, [q?.id, q?.rationaleHtml, calcOpen, formulaOpen, marks, reviewOpen]);

  // Stream this screen's genuinely-local UI state (highlights, strikethroughs,
  // annotate mode, timer) to a watching tutor. Selection/flag/palette/section
  // label are derived from the session in SixteenApp, not reported here.
  React.useEffect(() => {
    const qq = session.current;
    if (session.status !== 'active' || !qq) return;
    report({
      marks: marks[qq.id] || null,
      eliminated: [...(elim[qq.id] || new Set())],
      annotateActive: annotate,
      seconds,
      timerRunning,
    });
    // Depending on the whole `session` object would re-broadcast every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [report, session.status, session.current, marks, elim, annotate, seconds, timerRunning]);

  // Report the calculator open/close the instant the student toggles it, so the
  // tutor's mirror opens it without waiting for Desmos to finish loading.
  React.useEffect(() => { report({ calc: { open: calcOpen } }); }, [calcOpen, report]);

  if (session.status === 'loading') return <TestLoading label="Loading Math questions…" />;
  if (session.status === 'error') return <TestMessage title="Couldn't load questions" body={session.error} onRetry={session.canRetryModule2 ? () => session.finishModule(go) : undefined} onHome={() => go('practice-setup', { domain: 'math' })} />;
  if (!q) return <TestMessage icon="circle-play" title="No active session" body="Start a practice session to begin." onHome={() => go('practice-setup', { domain: 'math' })} />;

  const total = session.questions.length;
  const resp = session.responses[q.id] || {};
  const ans = resp.value || null;
  const marked = !!resp.flagged;
  // General practice: no skipping. Every question retries until correct; a missed
  // SPR (grid-in) can also be moved past by showing its answer.
  const solved = !!resp.solved;
  const revealed = !!resp.revealed;
  const triedWrong = new Set(resp.tried || []);
  const blocked = isDrill && !solved && !revealed;
  // General practice stays no-skip; scored modules can be submitted with blanks,
  // which count wrong in the section score.
  const isLast = session.index >= total - 1;
  const submitDisabled = moduleSubmitDisabled({ isDrill, blocked });
  const elimSet = elim[q.id] || new Set();
  const tog = (l) =>
    setElim((prev) => {
      const s = new Set(prev[q.id] || []);
      s.has(l) ? s.delete(l) : s.add(l);
      return { ...prev, [q.id]: s };
    });

  const items = session.questions.map((qq, i) => {
    let status = 'unanswered';
    if (session.responses[qq.id]?.value) status = 'answered';
    if (i === session.index) status = 'current';
    return {
      n: i + 1,
      status,
      answered: !!session.responses[qq.id]?.value,
      marked: !!session.responses[qq.id]?.flagged,
      onClick: () => { session.goTo(i); setPaletteOpen(false); },
    };
  });

  const onNext = () => {
    if (blocked) return;
    if (isLast) {
      session.finishModule(go);
    } else session.next();
  };

  // Palette "Go to Review Page": open the in-module review page.
  const onReviewAll = () => {
    setPaletteOpen(false);
    const action = moduleReviewAction({ isDrill, blocked });
    if (action === 'blocked') return;
    setReviewOpen(true);
  };

  const title = session.config?.study ? session.activeModule?.label : session.activeModule?.label === 'Drill' ? 'Math drill' : `Math, ${session.activeModule?.label || 'Module 1'}`;
  const answered = session.answeredCount;
  const liveCorrect = (session.result?.review || []).filter((r) => r.response?.value && r.isCorrect).length;
  const liveAcc = answered ? Math.round((liveCorrect / answered) * 100) : 0;
  const median = answered ? Math.round((session.result?.elapsedMs || 0) / 1000 / answered) : 0;

  return (
    <div className={chrome.surface}>
      <TestHeader
        sectionLabel={title}
        timer={session.config?.timing === 'untimed' ? null : (
          <ModuleCountdown
            key={timerResetKey}
            Timer={Timer}
            section="math"
            timerRunning={timerRunning}
            hidden={hidden}
            onToggleHide={() => setHidden(!hidden)}
            onSecondsChange={setSeconds}
            onExpire={() => session.finishModule(go)}
          />
        )}
        tools={<>
          <ExitTest mode={session.mode} onConfirm={() => session.exitSession(go)} />
          <ToolButton label="Calculator" icon="square-function" active={calcOpen} onClick={() => setCalcOpen(!calcOpen)} />
          <ToolButton label="Reference" icon="book-marked" active={formulaOpen} onClick={() => setFormulaOpen(!formulaOpen)} />
          <ToolButton label="Annotate" icon="pencil-line" active={annotate} onClick={() => setAnnotate((a) => !a)} />
          <ToolButton label="Tutor" icon="message-circle" active={tutorOn} onClick={() => setTutorOn(!tutorOn)} />
          {isDrill && <ToolButton label="Guide" icon="book-open" active={guideOpen} onClick={() => setGuideOpen(true)} />}
        </>}
      />

      <DirectionsBar onDirections={() => setDirectionsOpen((v) => !v)} />

      <div className={chrome.body}>
      <TabSlide index={reviewOpen ? total : session.index} className={chrome.stage}>
      {reviewOpen ? (
        <ModuleReview
          title={title}
          items={items}
          onSelect={(n) => { session.goTo(n - 1); setReviewOpen(false); }}
        />
      ) : (
        <div key={q.id} id="math-q-area" className={chrome.mathArea}>
          <div className={`${chrome.mathPane} ${calcOpen || formulaOpen ? chrome.mathPaneDocked : ''}`}>
            <QuestionNumberBadge
              n={session.index + 1}
              flag={<>
                {q.type === 'mcq' && !isDrill && <EliminatorToggle on={eliminator} onClick={() => setEliminator((e) => !e)} />}
                <FlagButton marked={marked} onClick={() => session.toggleFlag()} />
              </>}
            />
            {q.stimulusHtml && (
              <TeachRegion id={regionId(q.id, 'passage')}>
                <Highlightable
                  className="cb-passage"
                  html={q.stimulusHtml}
                  active={annotate}
                  value={marks[q.id]?.passage}
                  onChange={(h) => setMarks((m) => ({ ...m, [q.id]: { ...m[q.id], passage: h } }))}
                  style={{ marginBottom: 18 }}
                />
              </TeachRegion>
            )}
            {q.teach && isDrill && (
              <button type="button" className={`${chrome.linkBtn} ${chrome.teach}`} onClick={() => setGuideOpen(true)}>
                See how to do this kind of question
              </button>
            )}
            <TeachRegion id={regionId(q.id, 'stem')}>
              <Highlightable
                className="cb-stem"
                html={q.stemHtml}
                active={annotate}
                value={marks[q.id]?.stem}
                onChange={(h) => setMarks((m) => ({ ...m, [q.id]: { ...m[q.id], stem: h } }))}
              />
            </TeachRegion>

            {q.type === 'spr' ? (
              <TeachRegion id={regionId(q.id, 'spr')}>
                {isDrill ? (
                  <GridIn
                    key={q.id}
                    value={resp.draft ?? ans ?? ''}
                    onChange={session.setDraft}
                    onCheck={session.answerDrill}
                    result={solved ? 'correct' : triedWrong.size > 0 ? 'wrong' : null}
                    locked={solved || revealed}
                  />
                ) : (
                  <GridIn value={ans || ''} onChange={(v) => session.setValue(v)} />
                )}
              </TeachRegion>
            ) : (
              <div className={chrome.choices}>
                {q.choices.map((o) => (
                  <TeachRegion key={o.letter} id={regionId(q.id, `choice-${o.letter}`)}>
                  <OptionRow
                    letter={o.letter}
                    selected={isDrill ? (solved && resp.value === o.letter) : ans === o.letter}
                    feedback={isDrill ? (solved && resp.value === o.letter ? 'correct' : triedWrong.has(o.letter) ? 'wrong' : null) : null}
                    locked={isDrill && solved}
                    eliminated={!isDrill && elimSet.has(o.letter)}
                    showEliminator={!isDrill && eliminator}
                    onSelect={() => (isDrill ? session.answerDrill(o.letter) : session.setValue(o.letter))}
                    onToggleEliminate={() => tog(o.letter)}
                  >
                    <span className="cb-choice" dangerouslySetInnerHTML={{ __html: o.html }} />
                  </OptionRow>
                  </TeachRegion>
                ))}
              </div>
            )}
            {isDrill && (
              <DrillFeedback
                key={q.id}
                solved={solved}
                triedAny={triedWrong.size > 0}
                rationaleHtml={q.rationaleHtml}
                answer={revealed ? (q.correct || []).join(' or ') : null}
                onShowAnswer={q.type === 'spr' ? session.showDrillAnswer : null}
              />
            )}
            {isDrill && (
              <AfterAnswer
                key={`after-${q.id}`}
                done={solved || revealed}
                missed={triedWrong.size > 0}
                response={resp}
                onNote={session.noteAnswer}
                onGuide={() => setGuideOpen(true)}
              />
            )}
            {canDismiss && (
              <DoneAlreadyButton
                busy={dismissing}
                onClick={async () => {
                  if (dismissing) return;
                  setDismissing(true);
                  try {
                    const result = await session.dismissAndReplace();
                    if (!result?.ok) window.alert(result?.error || "Couldn't replace this question.");
                  } finally {
                    setDismissing(false);
                  }
                }}
              />
            )}
          </div>
        </div>
      )}
      </TabSlide>
      {kind === 'drill' && !reviewOpen && (
        <SessionStats answered={answered} total={total} accuracy={liveAcc} median={median} correct={liveCorrect} incorrect={answered - liveCorrect} skipped={total - answered} hidden={!statsOn} onToggle={() => setStatsOn(!statsOn)} />
      )}
      </div>

      {calcShown && (
        <TeachRegion id={regionId(q.id, 'calc')}>
          <DesmosPanel
            leaving={!calcOpen}
            onClose={() => setCalcOpen(false)}
            onStateChange={reportCalc}
            onGeometry={({ pos, size }) => report({ calc: { pos, size } })}
          />
        </TeachRegion>
      )}
      {formulaShown && <FormulaSheet leaving={!formulaOpen} onClose={() => setFormulaOpen(false)} />}

      <PaletteOverlay
        open={paletteOpen}
        onClose={closePalette}
        items={items}
        title={title}
        onSelect={(n) => { session.goTo(n - 1); setPaletteOpen(false); }}
        onReviewAll={onReviewAll}
      />

      <GuideDialog skill={q.skill} open={guideOpen} onClose={closeGuide} />
      <DirectionsModal open={directionsOpen} onClose={closeDirections}>
        {MATH_DIRECTIONS.map((p) => <p key={p} className={dialogs.dialogText}>{p}</p>)}
      </DirectionsModal>

      <TestFooter
        studentName="You"
        current={session.index + 1}
        total={total}
        onPalette={() => setPaletteOpen((o) => !o)}
        paletteOpen={paletteOpen}
        onBack={reviewOpen ? () => setReviewOpen(false) : () => session.prev()}
        onNext={reviewOpen ? () => !submitDisabled && session.finishModule(go) : onNext}
        nextDisabled={reviewOpen ? submitDisabled : isLast ? submitDisabled : blocked}
        nextLabel={reviewOpen || isLast ? 'Submit' : 'Next'}
      />
    </div>
  );
}

const MATH_DIRECTIONS = [
  'The questions in this section address a number of important math skills. Use of a calculator is permitted for all questions.',
  'A reference sheet, the calculator, and these directions can be opened at any time during the test.',
];

export default QuestionMath;
