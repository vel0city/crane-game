const ICON = {
  on: '<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/>',
  off: '<path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="m16.5 9.5 5 5m0-5-5 5"/>',
};

/**
 * A round mute button, with M as its shortcut. It sits in the top right corner
 * unless `style` moves it. Pass parent: null to place `element` yourself.
 */
export function createMuteButton(audio, { parent = document.body, shortcut = 'm', style } = {}) {
  const button = document.createElement('button');
  button.type = 'button';
  Object.assign(button.style, {
    position: 'fixed', top: '16px', right: '16px', zIndex: 20, width: '48px', height: '48px', padding: '11px',
    border: '2px solid #f7e3b5', borderRadius: '50%', background: '#8f1019', color: '#fff6e4', cursor: 'pointer',
    ...style,
  });

  const render = () => {
    const icon = audio.muted ? ICON.off : ICON.on;
    button.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" style="display:block">${icon}</svg>`;
    button.setAttribute('aria-pressed', String(audio.muted));
    button.setAttribute('aria-label', 'Mute sound');
    button.title = `${audio.muted ? 'Unmute' : 'Mute'} (${shortcut.toUpperCase()})`;
  };
  const toggle = () => {
    audio.toggleMuted();
    audio.unlock();
  };
  const onClick = () => {
    toggle();
    // Give focus back, or Space would press this button instead of the claw.
    button.blur();
  };
  const onKey = (event) => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (event.key.toLowerCase() === shortcut) toggle();
  };

  button.addEventListener('click', onClick);
  window.addEventListener('keydown', onKey);
  const unsubscribe = audio.onChange(render);
  render();
  parent?.append(button);
  return {
    element: button,
    dispose() {
      window.removeEventListener('keydown', onKey);
      unsubscribe();
      button.remove();
    },
  };
}
