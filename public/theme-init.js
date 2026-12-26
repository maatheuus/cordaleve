(function () {
  try {
    var saved = localStorage.getItem('cordaleve:theme');
    var theme = saved === 'light' || saved === 'dark' ? saved : 'dark';
    var root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#000000' : '#F6F5F0');
    }
  } catch {
    document.documentElement.classList.add('dark');
  }
})();
