(() => {
  const app = document.getElementById('app');
  const sections = {
    general: ['demo-optimise', 'advanced-actions', 'startup-manager'],
    gaming: ['game-settings', 'gaming-section', 'gaming-mode-result', 'pro-first-run'],
    fixes: [],
    performance: ['measurement-panel', 'auto-optimise', 'system-stats', 'system-specs', 'demo-system-scan', 'demo-benchmark', 'report-section', 'update-status']
  };
  const tools = {
    general: ['registry', 'disk', 'internet', 'uninstaller', 'duplicates', 'contextmenu', 'deep'],
    gaming: ['fps', 'gpu-select'],
    fixes: ['winfix', 'security', 'master', 'repair', 'restore', 'restore-open'],
    performance: []
  };
  const descriptions = {
    general: 'Clean up files, manage startup apps and tune Windows.',
    gaming: 'Choose a game for graphics settings and tuning guidance.',
    fixes: 'Repair Windows and manage restore points.',
    performance: 'Review hardware, live stats and your benchmark comparison.'
  };
  const legacy = { overview: 'performance', optimiser: 'general', toolkit: 'fixes', startup: 'general', benchmark: 'performance', activity: 'performance', settings: 'performance' };
  const modules = document.getElementById('demo-modules');
  const cards = [...modules.querySelectorAll('[data-phase]')];
  const notice = document.getElementById('section-licence-notice');
  const links = [...document.querySelectorAll('[data-blade]')];

  window.pctgNavigate = function (section, focus = true) {
    if (Object.hasOwn(legacy, section)) section = legacy[section];
    if (!Object.hasOwn(sections, section)) section = 'performance';
    app.dataset.activeBlade = section;
    for (const [name, ids] of Object.entries(sections)) {
      for (const id of ids) document.getElementById(id).toggleAttribute('data-blade-hidden', name !== section);
    }
    for (const card of cards) card.toggleAttribute('data-blade-hidden', !tools[section].includes(card.dataset.phase));
    const visibleCards = cards.some(card => !card.hidden && tools[section].includes(card.dataset.phase));
    const visibleControls = sections[section].some(id => {
      const node = document.getElementById(id);
      return node.hasAttribute('data-licensed-phase') && !node.hidden;
    });
    modules.hidden = !visibleCards;
    notice.hidden = section === 'performance' || visibleCards || visibleControls;
    for (const link of links) {
      if (link.dataset.blade === section) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    const title = document.getElementById('blade-title');
    title.textContent = links.find(link => link.dataset.blade === section).textContent;
    document.getElementById('blade-description').textContent = descriptions[section];
    if (focus) {
      history.replaceState(null, '', '#' + section);
      title.focus({ preventScroll: true });
      window.scrollTo({ top: 0 });
    }
  };

  document.getElementById('demo-navigation').addEventListener('click', event => {
    const link = event.target.closest('[data-blade]');
    if (link) {
      event.preventDefault();
      window.pctgNavigate(link.dataset.blade);
    }
  });
  window.addEventListener('hashchange', () => window.pctgNavigate(location.hash.slice(1)));
  window.pctgNavigate(location.hash.slice(1), false);
})();
