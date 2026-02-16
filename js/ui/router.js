// Simple hash-based router for panel switching

const routes = new Map();
let currentPanel = null;
let onRouteChange = null;

export function registerRoute(hash, renderFn) {
  routes.set(hash, renderFn);
}

export function setRouteChangeCallback(cb) {
  onRouteChange = cb;
}

export function navigate(hash) {
  window.location.hash = hash;
}

export function getCurrentRoute() {
  return window.location.hash.slice(1) || 'dashboard';
}

export function initRouter() {
  const handleRoute = () => {
    const hash = getCurrentRoute();
    const renderFn = routes.get(hash);

    // Hide all panels
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));

    // Show target panel
    const panel = document.getElementById(`panel-${hash}`);
    if (panel) {
      panel.classList.add('active');
    }

    // Update nav active state
    document.querySelectorAll('.sidebar-nav a').forEach(a => {
      a.classList.toggle('active', a.getAttribute('href') === `#${hash}`);
    });

    // Call render function if registered
    if (renderFn) {
      renderFn();
    }

    currentPanel = hash;

    if (onRouteChange) {
      onRouteChange(hash);
    }

    // Close mobile sidebar
    document.querySelector('.sidebar')?.classList.remove('open');
    document.querySelector('.sidebar-overlay')?.classList.remove('visible');
  };

  window.addEventListener('hashchange', handleRoute);
  // Initial route
  handleRoute();
}
