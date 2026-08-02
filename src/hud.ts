export interface Hud {
  update(speedKmh: number, elapsedSeconds: number, checkpointsPassed: number, totalCheckpoints: number): void;
  showFinish(totalSeconds: number): void;
  showStart(): void;
}

function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toFixed(2).padStart(5, "0")}`;
}

export function createHud(container: HTMLElement): Hud {
  const root = document.createElement("div");
  root.className = "hud";
  root.innerHTML = `
    <div class="hud-top">
      <div class="hud-timer" id="hud-timer">0:00.00</div>
      <div class="hud-checkpoints" id="hud-checkpoints">Checkpoint 0 / 0</div>
    </div>
    <div class="hud-bottom">
      <div class="hud-speed"><span id="hud-speed-value">0</span><span class="hud-speed-unit">km/h</span></div>
    </div>
    <div class="hud-overlay" id="hud-overlay">
      <div class="hud-overlay-box">
        <h1>DK28 Rajd</h1>
        <p>Wadowice &rarr; Sucha Beskidzka</p>
        <p class="hud-hint">WASD / strzalki - gaz, hamulec, skret</p>
      </div>
    </div>
  `;
  container.appendChild(root);

  const timerEl = root.querySelector<HTMLDivElement>("#hud-timer")!;
  const checkpointsEl = root.querySelector<HTMLDivElement>("#hud-checkpoints")!;
  const speedEl = root.querySelector<HTMLSpanElement>("#hud-speed-value")!;
  const overlayEl = root.querySelector<HTMLDivElement>("#hud-overlay")!;

  return {
    update(speedKmh, elapsedSeconds, checkpointsPassed, totalCheckpoints) {
      speedEl.textContent = Math.max(0, Math.round(speedKmh)).toString();
      timerEl.textContent = formatTime(elapsedSeconds);
      checkpointsEl.textContent = `Checkpoint ${checkpointsPassed} / ${totalCheckpoints}`;
    },
    showFinish(totalSeconds) {
      overlayEl.innerHTML = `
        <div class="hud-overlay-box">
          <h1>META!</h1>
          <p>Sucha Beskidzka osiagnieta</p>
          <p class="hud-time">Czas: ${formatTime(totalSeconds)}</p>
        </div>
      `;
      overlayEl.classList.add("visible");
    },
    showStart() {
      overlayEl.classList.add("visible");
      window.setTimeout(() => overlayEl.classList.remove("visible"), 3000);
    },
  };
}
