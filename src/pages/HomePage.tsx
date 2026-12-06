import { useTranslation } from 'react-i18next';
import { midiToNoteName } from '../audio/pitch.ts';
import { flattenMelodyEvents } from '../audio/timing.ts';
import { DEFAULT_DEMO_MELODY_CONFIG } from '../domain/music/demoConfig.ts';
import { generateMelody } from '../domain/music/melodyGenerator.ts';
import { useMelodyPlayback } from '../hooks/useMelodyPlayback.ts';

const INSTRUCTION_STEPS = ['listen', 'continue', 'compose'] as const;

export function HomePage() {
  const { t } = useTranslation();
  const {
    status,
    activeEventIndex,
    error,
    melody,
    setMelody,
    play,
    stop,
    replay,
  } = useMelodyPlayback();

  const isBusy = status === 'playing' || status === 'initializing';
  const hasMelody = melody !== null;
  const flattenedEvents = hasMelody ? flattenMelodyEvents(melody) : [];

  const handleGenerate = () => {
    const nextMelody = generateMelody(DEFAULT_DEMO_MELODY_CONFIG);
    setMelody(nextMelody);
  };

  return (
    <main className="home-page">
      <header className="hero">
        <p className="hero-eyebrow" aria-hidden="true">
          {t('hero.eyebrow')}
        </p>
        <h1 className="hero-title">{t('hero.title')}</h1>
        <p className="hero-subtitle">{t('hero.subtitle')}</p>
      </header>

      <section className="playback-section" aria-labelledby="playback-heading">
        <h2 id="playback-heading" className="section-heading">
          {t('playback.heading')}
        </h2>

        <div className="playback-panel">
          <fieldset className="playback-toolbar">
            <legend className="visually-hidden">{t('playback.controlsAriaLabel')}</legend>
            <button type="button" className="playback-button" onClick={handleGenerate}>
              {t('playback.generate')}
            </button>
            <button
              type="button"
              className="playback-button"
              onClick={() => {
                void play();
              }}
              disabled={!hasMelody || isBusy}
            >
              {t('playback.play')}
            </button>
            <button
              type="button"
              className="playback-button"
              onClick={stop}
              disabled={!isBusy}
            >
              {t('playback.stop')}
            </button>
            <button
              type="button"
              className="playback-button"
              onClick={() => {
                void replay();
              }}
              disabled={!hasMelody || isBusy}
            >
              {t('playback.replay')}
            </button>
          </fieldset>

          {hasMelody ? (
            <p className="playback-tempo" aria-live="polite">
              {t('playback.tempo', { bpm: melody.tempoBpm })}
            </p>
          ) : (
            <p className="playback-empty">{t('playback.empty')}</p>
          )}

          {hasMelody ? (
            <ol className="melody-event-strip" aria-label={t('playback.eventsAriaLabel')}>
              {flattenedEvents.map(({ index, event }) => {
                const isActive = activeEventIndex === index;
                const label =
                  event.kind === 'rest'
                    ? t('playback.restLabel')
                    : midiToNoteName(event.midi);

                return (
                  <li
                    key={index}
                    className={
                      isActive ? 'melody-event-tile melody-event-tile--active' : 'melody-event-tile'
                    }
                    aria-current={isActive ? 'true' : undefined}
                    data-note-value={event.noteValue}
                    data-kind={event.kind}
                  >
                    <span className="melody-event-label">{label}</span>
                    <span className="melody-event-duration">{event.noteValue}</span>
                  </li>
                );
              })}
            </ol>
          ) : null}

          {status === 'error' && error !== null ? (
            <p className="playback-error" role="alert">
              {t('playback.error', { message: error })}
            </p>
          ) : null}
        </div>
      </section>

      <section className="instructions-section" aria-labelledby="instructions-heading">
        <h2 id="instructions-heading" className="section-heading">
          {t('instructions.heading')}
        </h2>
        <ol className="instructions-list">
          {INSTRUCTION_STEPS.map((step, index) => (
            <li key={step} className="instruction-item">
              <span className="instruction-number" aria-hidden="true">
                {index + 1}
              </span>
              <h3 className="instruction-title">{t(`instructions.steps.${step}.title`)}</h3>
              <p className="instruction-description">
                {t(`instructions.steps.${step}.description`)}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="cta-section" aria-label={t('cta.sectionAriaLabel')}>
        <button
          type="button"
          className="start-button"
          disabled
          aria-describedby="start-game-note"
        >
          {t('cta.startButton')}
        </button>
        <p id="start-game-note" className="cta-note">
          {t('cta.comingSoon')}
        </p>
      </section>
    </main>
  );
}
