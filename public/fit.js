// On an iPhone in Safari the page is made tall enough to reach the bottom of the glass, behind
// the toolbar. 47 points is the smallest strip that Safari keeps for the clock at the top.
// --bar keeps the last button clear of the address bar.
(() => {
  function fitScreen() {
    const phone = /iPhone/.test(navigator.userAgent) && matchMedia('(orientation: portrait)').matches;
    const app = navigator.standalone;
    const root = document.documentElement.style;
    root.setProperty('--page', phone ? screen.height - (app ? 0 : 47) + 'px' : '0px');
    root.setProperty('--bar', phone && !app ? '46px' : '0px');
  }
  fitScreen();
  window.addEventListener('resize', fitScreen);
})();
