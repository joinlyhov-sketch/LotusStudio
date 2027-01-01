interface Props {
  available: boolean;
  busy: boolean;
  projectTitle?: string;
  dirty: boolean;
  showGuideButton: boolean;
  onNew(): void;
  onOpen(): void;
  onSample(): void;
  onContinue(): void;
  onGuide(): void;
}

export function Home({ available, busy, projectTitle, dirty, showGuideButton, onNew, onOpen, onSample, onContinue, onGuide }: Props) {
  return <main className="home-screen" aria-labelledby="home-title">
    <div className="home-content">
      <section className="home-intro">
        <h1 id="home-title">Start a Khmer story</h1>
        <p>Build a story scene by scene, then edit captions and timing in the editor.</p>
        <div className="home-actions">
          <button data-guide="new-story" className="primary" disabled={!available || busy} onClick={onNew}>New story…</button>
          <button disabled={!available || busy} onClick={onOpen}>Open project…</button>
          {showGuideButton && <button disabled={busy} onClick={onGuide}>First video guide</button>}
        </div>
        {projectTitle && <section className="home-current" aria-labelledby="current-project-title">
          <div>
            <h2 id="current-project-title">Current project</h2>
            <p><strong>{projectTitle}</strong>{dirty && <span className="unsaved">Unsaved changes</span>}</p>
          </div>
          <button data-guide="continue-editing" onClick={onContinue}>Continue editing</button>
        </section>}
        {!available && <p role="status">Launch Lotus Studio in Electron to use the editor.</p>}
      </section>
      <section className="home-sample" aria-labelledby="market-sample-title">
        <img src="./market-preview.webp" alt="A rendered Khmer market stall with a vendor and fruit" width="832" height="468" />
        <div className="sample-details">
          <div>
            <h2 id="market-sample-title">Khmer market sample</h2>
            <p lang="km">ផ្សារពេលព្រឹក</p>
          </div>
          <button data-guide="market-sample" disabled={!available || busy} onClick={onSample}>Open market sample</button>
        </div>
      </section>
    </div>
  </main>;
}
