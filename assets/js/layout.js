/**
 * Shared Header & Footer Component for ku.js
 */
(function () {
  const isSubDir = window.location.pathname.includes('/examples/');
  const base = isSubDir ? '../' : '';
  const path = window.location.pathname;

  const isDocs = path.endsWith('docs.html');
  const isPos = path.endsWith('pos.html');

  // 1. Suntik Shared Header (Tanpa version tag untuk paparan mobile lebih bersih)
  const headerPlaceholder = document.getElementById('shared-header');
  if (headerPlaceholder) {
    headerPlaceholder.outerHTML = `
      <header class="navbar">
        <div class="container nav-inner">
          <div class="brand">
            <a href="${base}index.html">
              <img src="${base}assets/img/logo.png" alt="ku.js" class="brand-logo" />
            </a>
          </div>
          <nav class="nav-links">
            <a href="${base}index.html#playground">Playground</a>
            <a href="${base}index.html#tools">Features</a>
            <a href="${base}docs.html" class="${isDocs ? 'active-link' : ''}">Docs</a>
            <a href="${base}examples/pos.html" class="nav-cta ${isPos ? 'active-cta' : ''}">POS Demo</a>
          </nav>
        </div>
      </header>
    `;
  }

  // 2. Suntik Shared Footer (Dengan version tag & kredit Adam Yusoff)
  const footerPlaceholder = document.getElementById('shared-footer');
  if (footerPlaceholder) {
    footerPlaceholder.outerHTML = `
      <footer class="site-footer">
        <div class="container">
          <div class="footer-grid">
            <div class="footer-col">
              <h4>Framework</h4>
              <ul>
                <li><a href="${base}index.html#playground">Playground</a></li>
                <li><a href="${base}index.html#tools">Features</a></li>
                <li><a href="${base}docs.html#computed">Computed &amp; Hooks</a></li>
              </ul>
            </div>
            <div class="footer-col">
              <h4>Resources</h4>
              <ul>
                <li><a href="${base}docs.html">Documentation</a></li>
                <li><a href="${base}docs.html#quickstart">Quick Start</a></li>
                <li><a href="${base}docs.html#sync">Sync API</a></li>
              </ul>
            </div>
            <div class="footer-col">
              <h4>Use Cases</h4>
              <ul>
                <li><a href="${base}examples/pos.html">Offline POS Demo</a></li>
                <li><a href="${base}index.html#playground">Local Task Manager</a></li>
              </ul>
            </div>
            <div class="footer-col">
              <h4>Open Source</h4>
              <ul>
                <li><a href="${base}LICENSE">MIT License</a></li>
                <li><a href="${base}README.md">GitHub README</a></li>
              </ul>
            </div>
          </div>

          <div class="footer-bottom">
            <div style="display: flex; align-items: center; gap: 0.6rem; flex-wrap: wrap;">
              <img src="${base}assets/img/logo.png" alt="ku.js" class="brand-logo" />
              <span class="version-tag">v0.4</span>
              <span> - Zero-Config Local-First Micro-Framework</span>
            </div>
            <span>&copy; 2026 ku.js by Adam Yusoff &bull; MIT License</span>
          </div>
        </div>
      </footer>
    `;
  }
})();
