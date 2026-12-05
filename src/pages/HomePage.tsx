import { useTranslation } from 'react-i18next';

const INSTRUCTION_STEPS = ['listen', 'continue', 'compose'] as const;

export function HomePage() {
  const { t } = useTranslation();

  return (
    <main className="home-page">
      <header className="hero">
        <p className="hero-eyebrow" aria-hidden="true">
          {t('hero.eyebrow')}
        </p>
        <h1 className="hero-title">{t('hero.title')}</h1>
        <p className="hero-subtitle">{t('hero.subtitle')}</p>
      </header>

      <section className="phrase-section" aria-labelledby="phrase-heading">
        <h2 id="phrase-heading" className="visually-hidden">
          {t('phrase.heading')}
        </h2>
        <figure className="phrase-card">
          <svg
            className="staff-svg"
            viewBox="0 0 640 160"
            role="img"
            aria-label={t('phrase.staffAriaLabel')}
          >
            {/* Five staff lines */}
            <g className="staff-lines" strokeWidth="1.25">
              <line x1="28" y1="40" x2="612" y2="40" />
              <line x1="28" y1="58" x2="612" y2="58" />
              <line x1="28" y1="76" x2="612" y2="76" />
              <line x1="28" y1="94" x2="612" y2="94" />
              <line x1="28" y1="112" x2="612" y2="112" />
            </g>

            {/* Opening barline and subtle time-signature-style divider */}
            <line className="staff-barline" x1="28" y1="40" x2="28" y2="112" strokeWidth="2.5" />
            <line className="staff-barline" x1="364" y1="40" x2="364" y2="112" strokeWidth="1.25" />

            {/* Opening melodic phrase (4 notes) */}
            <g className="staff-notes">
              {/* Note 1: F4 (first space) */}
              <ellipse cx="96" cy="103" rx="9" ry="6.5" transform="rotate(-18 96 103)" />
              <line x1="104" y1="101" x2="104" y2="48" strokeWidth="1.75" />

              {/* Note 2: A4 (second space) */}
              <ellipse cx="168" cy="85" rx="9" ry="6.5" transform="rotate(-18 168 85)" />
              <line x1="176" y1="83" x2="176" y2="34" strokeWidth="1.75" />

              {/* Note 3: C5 (third space) */}
              <ellipse cx="240" cy="67" rx="9" ry="6.5" transform="rotate(-18 240 67)" />
              <line x1="248" y1="65" x2="248" y2="26" strokeWidth="1.75" />

              {/* Note 4: B4 (third line, unresolved leading feel) */}
              <ellipse cx="312" cy="76" rx="9" ry="6.5" transform="rotate(-18 312 76)" />
              <line x1="320" y1="74" x2="320" y2="30" strokeWidth="1.75" />

              {/* Phrase slur over the opening motif */}
              <path
                className="staff-slur"
                d="M 96 122 Q 204 146 312 106"
                fill="none"
                strokeWidth="1.5"
              />
            </g>

            {/* Unfinished continuation region */}
            <g className="staff-continuation">
              <rect
                x="384"
                y="32"
                width="212"
                height="88"
                rx="8"
                fill="none"
                strokeWidth="1.5"
                strokeDasharray="6 6"
              />
              <circle cx="444" cy="76" r="3.5" />
              <circle cx="490" cy="76" r="3.5" />
              <circle cx="536" cy="76" r="3.5" />
            </g>
          </svg>
          <figcaption className="phrase-caption">
            <span>{t('phrase.computerLabel')}</span>
            <span>{t('phrase.continuationLabel')}</span>
          </figcaption>
        </figure>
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
