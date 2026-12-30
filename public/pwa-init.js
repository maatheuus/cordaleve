(function () {
  window.__pwaInstallPrompt = null;

  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    window.__pwaInstallPrompt = event;
    window.dispatchEvent(new CustomEvent('pwa:beforeinstallprompt'));
  });

  window.addEventListener('appinstalled', function () {
    window.__pwaInstallPrompt = null;
  });
})();
