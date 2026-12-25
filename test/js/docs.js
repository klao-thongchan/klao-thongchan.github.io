/** Test site documentation page: bilingual i18n, glossary popovers, version stamp, and isolated preferences. */
import { BUILD_META } from './version-meta.js';
import { initTheme } from './theme.js';
import { initCurrentYear, initVersionIndicator } from './utilities.js';
import { initI18n, syncLocalizedThemeLabel } from './i18n.js';
import { initGlossary } from './glossary.js';

initTheme();
initCurrentYear();
initVersionIndicator();
initI18n('docs');
initGlossary();

const previewVer = document.getElementById('preview-version');
if (previewVer) {
  previewVer.textContent = `Documents / ${BUILD_META.version}`;
}

const themeButton = document.querySelector('.theme-toggle');
syncLocalizedThemeLabel();

if (themeButton) {
  themeButton.addEventListener('click', () => {
    const dark = document.documentElement.classList.toggle('dark');
    try {
      localStorage.setItem('klao:test:theme', dark ? 'dark' : 'light');
    } catch {
      /* The visual choice still works without persistent storage. */
    }
    syncLocalizedThemeLabel();
  });
}

// Optional decoration loads independently of the page controls.
import('./cursor-field.js').then(({ initCursorField }) => initCursorField()).catch(() => {});
