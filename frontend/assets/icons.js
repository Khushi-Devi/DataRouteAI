/* ============================================================
   DataRoute AI — Inline SVG icon library
   ============================================================
   Usage:
     icon('dashboard')            → <svg ...>...</svg>
     icon('traffic', 16)          → icon at 16px
     icon('check', 14, '#6FCF97') → icon with custom color

   All icons are stroke-based, 1.8px weight, matching the
   Space Grotesk / Inter typography pairing.
   ============================================================ */

(function (global) {
  'use strict';

  const ICONS = {
    /* --- Navigation --- */
    dashboard:
      '<rect x="3" y="3" width="7" height="9" rx="1.5"/>' +
      '<rect x="14" y="3" width="7" height="5" rx="1.5"/>' +
      '<rect x="14" y="12" width="7" height="9" rx="1.5"/>' +
      '<rect x="3" y="16" width="7" height="5" rx="1.5"/>',

    route:
      '<circle cx="6" cy="6" r="2.5"/>' +
      '<circle cx="18" cy="6" r="2.5"/>' +
      '<circle cx="6" cy="18" r="2.5"/>' +
      '<circle cx="18" cy="18" r="2.5"/>' +
      '<path d="M8.5 6h7M6 8.5v7M18 8.5v7M8.5 18h7"/>',

    traffic:
      '<path d="M3 17l5-6 4 4 8-9"/>' +
      '<path d="M14 6h6v6"/>',

    /* --- Status / feedback --- */
    check:
      '<polyline points="20 6 9 17 4 12"/>',

    'check-circle':
      '<circle cx="12" cy="12" r="10"/>' +
      '<polyline points="8 12 11 15 16 9"/>',

    warning:
      '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>' +
      '<line x1="12" y1="9" x2="12" y2="13"/>' +
      '<line x1="12" y1="17" x2="12.01" y2="17"/>',

    error:
      '<circle cx="12" cy="12" r="10"/>' +
      '<line x1="15" y1="9" x2="9" y2="15"/>' +
      '<line x1="9" y1="9" x2="15" y2="15"/>',

    info:
      '<circle cx="12" cy="12" r="10"/>' +
      '<line x1="12" y1="16" x2="12" y2="12"/>' +
      '<line x1="12" y1="8" x2="12.01" y2="8"/>',

    /* --- Actions --- */
    'arrow-right':
      '<line x1="5" y1="12" x2="19" y2="12"/>' +
      '<polyline points="12 5 19 12 12 19"/>',

    'arrow-up-right':
      '<line x1="7" y1="17" x2="17" y2="7"/>' +
      '<polyline points="7 7 17 7 17 17"/>',

    close:
      '<line x1="18" y1="6" x2="6" y2="18"/>' +
      '<line x1="6" y1="6" x2="18" y2="18"/>',

    menu:
      '<line x1="4" y1="6" x2="20" y2="6"/>' +
      '<line x1="4" y1="12" x2="20" y2="12"/>' +
      '<line x1="4" y1="18" x2="20" y2="18"/>',

    refresh:
      '<polyline points="23 4 23 10 17 10"/>' +
      '<path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',

    /* --- Metrics --- */
    globe:
      '<circle cx="12" cy="12" r="10"/>' +
      '<line x1="2" y1="12" x2="22" y2="12"/>' +
      '<path d="M12 2a15 15 0 0 1 4 10 15 15 0 0 1-4 10 15 15 0 0 1-4-10 15 15 0 0 1 4-10z"/>',

    network:
      '<circle cx="12" cy="5" r="2.5"/>' +
      '<circle cx="5" cy="19" r="2.5"/>' +
      '<circle cx="19" cy="19" r="2.5"/>' +
      '<path d="M12 7.5v4M12 11.5l-5.5 5M12 11.5l5.5 5"/>',

    clock:
      '<circle cx="12" cy="12" r="10"/>' +
      '<polyline points="12 6 12 12 16 14"/>',

    dollar:
      '<line x1="12" y1="1" x2="12" y2="23"/>' +
      '<path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',

    trend:
      '<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/>' +
      '<polyline points="17 6 23 6 23 12"/>',

    target:
      '<circle cx="12" cy="12" r="10"/>' +
      '<circle cx="12" cy="12" r="6"/>' +
      '<circle cx="12" cy="12" r="2"/>',

    shield:
      '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',

    /* --- Providers (subtle brand marks) --- */
    'provider-aws':
      '<path d="M4 14c2 3 6 5 8 5s6-2 8-5" stroke-width="2"/>' +
      '<path d="M8 11l4-3 4 3" stroke-width="2"/>',

    'provider-gcp':
      '<circle cx="12" cy="12" r="8"/>' +
      '<circle cx="12" cy="12" r="3" fill="currentColor"/>',

    'provider-azure':
      '<path d="M5 17l7-12 7 12z"/>',
  };

  /**
   * Return an inline SVG string for the given icon.
   * @param {string} name - icon key from ICONS
   * @param {number} [size=18] - width & height in px
   * @param {string} [color] - stroke color (defaults to currentColor)
   * @param {number} [strokeWidth=1.8] - stroke thickness
   * @returns {string} SVG markup
   */
  function icon(name, size, color, strokeWidth) {
    const inner = ICONS[name];
    if (!inner) {
      if (typeof console !== 'undefined') {
        console.warn('[icons] Unknown icon: ' + name);
      }
      return '';
    }
    size = size || 18;
    const stroke = color || 'currentColor';
    const sw = strokeWidth != null ? strokeWidth : 1.8;
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" ' +
      'width="' + size + '" height="' + size + '" ' +
      'viewBox="0 0 24 24" fill="none" ' +
      'stroke="' + stroke + '" ' +
      'stroke-width="' + sw + '" ' +
      'stroke-linecap="round" stroke-linejoin="round" ' +
      'aria-hidden="true">' + inner + '</svg>'
    );
  }

  /**
   * Replace every element with [data-icon] attribute with its SVG.
   * Usage in HTML: <span data-icon="dashboard"></span>
   *                <span data-icon="traffic" data-size="20"></span>
   */
  function hydrate(root) {
    const scope = root || document;
    scope.querySelectorAll('[data-icon]').forEach(function (el) {
      const name = el.getAttribute('data-icon');
      const size = parseInt(el.getAttribute('data-size'), 10) || undefined;
      const color = el.getAttribute('data-color') || undefined;
      el.innerHTML = icon(name, size, color);
    });
  }

  /* Expose globally so plain <script> tags can call icon(...) */
  global.icon = icon;
  global.hydrateIcons = hydrate;

  /* Auto-hydrate when the DOM is ready */
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { hydrate(); });
    } else {
      hydrate();
    }
  }

})(window);