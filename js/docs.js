/** Production site documentation page: bilingual i18n, glossary popovers, version stamp, and isolated preferences. */
import { initTheme } from './theme.js';
import { initCurrentYear, initVersionIndicator } from './utilities.js';
import { initI18n, syncLocalizedThemeLabel } from './i18n.js';
import { initGlossary } from './glossary.js';

initTheme();
initCurrentYear();
initVersionIndicator();
initI18n('docs');
initGlossary();

const themeButton = document.querySelector('.theme-toggle');
syncLocalizedThemeLabel();

if (themeButton) {
  themeButton.addEventListener('click', () => {
    const dark = document.documentElement.classList.toggle('dark');
    try {
      localStorage.setItem('klao:prod:theme', dark ? 'dark' : 'light');
    } catch {
      /* The visual choice still works without persistent storage. */
    }
    syncLocalizedThemeLabel();
  });
}

// Optional decoration loads independently of the page controls.
import('./cursor-field.js').then(({ initCursorField }) => initCursorField()).catch(() => {});
