// Bridge to the BotPenguin website widget. BotPenguin publishes no JavaScript API
// that this project relies on: opening is a click on the widget's own (hidden)
// launcher and "open" means its chat frame is displayed. If BotPenguin changes its
// markup, these selectors are the only thing to update.
const SCRIPT_ID = 'messenger-widget-b';
const SCRIPT_SRC = 'https://cdn.botpenguin.com/website-bot.js';
const BOT_KEYS = '6b23bd76f5205d047ffee11d,6b22d5ab94ad5ae9aaaf3525';
const FRAME = '#BotPenguin-messenger';
const LAUNCHER = '#botpenguin-launcher-12 .botpenguin-launcher-image-12';

// The widget opens itself on page load; CSS keeps it hidden until this class is set.
const REQUESTED = 'assistant-requested';

const TIMEOUT_MS = 20000;
// A freshly loaded widget may open by itself; give it this long before clicking.
const AUTO_OPEN_GRACE_MS = 2500;

export function isAssistantOpen(): boolean {
  if (!document.documentElement.classList.contains(REQUESTED)) return false;
  const frame = document.querySelector<HTMLElement>(FRAME);
  return frame !== null && window.getComputedStyle(frame).display !== 'none';
}

function loadWidget() {
  if (document.getElementById(SCRIPT_ID)) return;
  const script = document.createElement('script');
  script.id = SCRIPT_ID;
  script.src = SCRIPT_SRC;
  script.defer = true;
  // The widget reads its bot keys from the script tag's own text.
  script.textContent = BOT_KEYS;
  script.onerror = () => script.remove();
  document.body.appendChild(script);
}

/** Opens the chat. Rejects if it never appears. */
export function openAssistant(): Promise<void> {
  loadWidget();
  document.documentElement.classList.add(REQUESTED);
  return new Promise((resolve, reject) => {
    const started = Date.now();
    // Already loaded means it will not open by itself, so click straight away.
    const grace = document.querySelector(LAUNCHER) ? 0 : AUTO_OPEN_GRACE_MS;
    let launcherSeen = 0;
    const tick = () => {
      if (isAssistantOpen()) {
        resolve();
        return;
      }
      const launcher = document.querySelector<HTMLElement>(LAUNCHER);
      if (launcher) {
        launcherSeen ||= Date.now();
        if (Date.now() - launcherSeen >= grace) launcher.click();
      }
      if (Date.now() - started > TIMEOUT_MS) {
        // Drop a script that never produced a widget so the next try reloads it.
        if (!launcher) document.getElementById(SCRIPT_ID)?.remove();
        reject(new Error('Assistant did not open'));
      }
      else window.setTimeout(tick, 250);
    };
    tick();
  });
}
