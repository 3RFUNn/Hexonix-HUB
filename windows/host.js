// Added by the Windows app after the page has loaded. The game does not know about it.
(() => {
  const refuseDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'none';
  };
  for (const type of ['dragenter', 'dragover', 'drop']) addEventListener(type, refuseDrop, true);

  addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'F11') return;
      event.preventDefault();
      if (event.repeat) return;
      window.runtime.WindowIsFullscreen().then((full) => {
        if (full) window.runtime.WindowUnfullscreen();
        else window.runtime.WindowFullscreen();
      });
    },
    true,
  );

  // WebView2 does not tell the page that its window was minimised, and the game pauses on that event.
  const pageHidden = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden').get;
  let minimised = false;
  Object.defineProperty(document, 'hidden', {
    configurable: true,
    get: () => minimised || pageHidden.call(document),
  });
  setInterval(async () => {
    const now = await window.runtime.WindowIsMinimised();
    if (now === minimised) return;
    minimised = now;
    document.dispatchEvent(new Event('visibilitychange'));
  }, 250);
})();
