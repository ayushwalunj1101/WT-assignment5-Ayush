import useTheme from '../../hooks/useTheme.js';

const THEME_LABELS = {
  light: 'Light',
  dark: 'Dark',
  system: 'System',
};

const NEXT_THEME = {
  light: 'dark',
  dark: 'system',
  system: 'light',
};

/*
 * components.css puts `stroke: currentColor` on `.theme-toggle svg`, which every child
 * inherits. Filled shapes therefore say `stroke="none"` explicitly - an attribute on the
 * element itself beats an inherited value, and without it the sun and moon come out
 * 1.5px fatter than drawn.
 */
function ThemeGlyph({ theme }) {
  if (theme === 'light') {
    return (
      <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <circle cx="8" cy="8" r="3.1" fill="currentColor" stroke="none" />
        <g fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
          <line x1="8" y1="1" x2="8" y2="2.6" />
          <line x1="8" y1="13.4" x2="8" y2="15" />
          <line x1="1" y1="8" x2="2.6" y2="8" />
          <line x1="13.4" y1="8" x2="15" y2="8" />
          <line x1="3.05" y1="3.05" x2="4.18" y2="4.18" />
          <line x1="11.82" y1="11.82" x2="12.95" y2="12.95" />
          <line x1="12.95" y1="3.05" x2="11.82" y2="4.18" />
          <line x1="4.18" y1="11.82" x2="3.05" y2="12.95" />
        </g>
      </svg>
    );
  }

  if (theme === 'dark') {
    return (
      <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <path
          d="M13.4 10.1A5.6 5.6 0 0 1 6.2 2.7a5.9 5.9 0 1 0 7.2 7.4Z"
          fill="currentColor"
          stroke="none"
        />
      </svg>
    );
  }

  // 'system' - a disc split light and dark, the conventional "follow the OS" mark.
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <circle cx="8" cy="8" r="5.9" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path d="M8 2.1A5.9 5.9 0 0 0 8 13.9Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * Ghost icon button cycling light -> dark -> system. The label names both the current
 * setting and what a press will do, because one glyph cannot say which of three states
 * is active; aria-pressed reports whether the dark palette is the one on screen.
 */
export function ThemeToggle() {
  const { theme, resolvedTheme, cycleTheme } = useTheme();
  const label = `Theme: ${THEME_LABELS[theme]}. Switch to ${THEME_LABELS[NEXT_THEME[theme]]}.`;

  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={cycleTheme}
      aria-label={label}
      aria-pressed={resolvedTheme === 'dark'}
      title={label}
    >
      <ThemeGlyph theme={theme} />
    </button>
  );
}

export default ThemeToggle;
