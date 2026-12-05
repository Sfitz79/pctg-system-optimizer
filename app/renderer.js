let activeTier = null;
let demoMode = false;

document.addEventListener('click', (event) => {
  if (!demoMode || !event.target.closest('#app')) return;
  if (event.target.closest('#demo-navigation, #btn-check-updates, #btn-demo-exit, #btn-demo-scan, [data-store-link]')) return;
  event.preventDefault();
  event.stopImmediatePropagation();
}, true);

document.addEventListener('click', event => {
  const link = event.target.closest('[data-store-link]');
  if (!link) return;
  event.preventDefault();
  window.pctg.openUrl(link.href);
});

document.addEventListener('change', (event) => {
  if (!demoMode || !event.target.closest('#app')) return;
  event.preventDefault();
  event.stopImmediatePropagation();
}, true);

function setDemoMode(enabled) {
  demoMode = enabled;
  const app = document.getElementById('app');
  const banner = document.getElementById('demo-mode-banner');
  const navigation = document.getElementById('demo-navigation');
  const scanSection = document.getElementById('demo-system-scan');
  app.classList.toggle('demo-mode', enabled);
  banner.hidden = !enabled;
  navigation.hidden = false;
  scanSection.hidden = !enabled;
  renderUpdateStatus();
  app.querySelectorAll('.card[data-phase]').forEach(card => {
    card.setAttribute('aria-disabled', String(enabled));
    card.tabIndex = enabled ? -1 : 0;
  });
  if (enabled) {
    showLicensedTools(null);
    window.pctgNavigate?.('performance', false);
  }

  app.querySelectorAll('button, input, select, textarea').forEach((control) => {
    if (control.id === 'btn-check-updates' || control.id === 'btn-demo-exit' || control.id === 'btn-demo-scan') return;
    if (enabled) {
      if (!Object.hasOwn(control.dataset, 'demoWasDisabled')) control.dataset.demoWasDisabled = String(control.disabled);
      control.disabled = true;
    } else if (Object.hasOwn(control.dataset, 'demoWasDisabled')) {
      control.disabled = control.dataset.demoWasDisabled === 'true';
      delete control.dataset.demoWasDisabled;
    }
  });
}

let latestUpdate = null;
let updateCheckRunning = false;

function renderUpdateStatus() {
  const installButton = document.getElementById('btn-install-update');
  if (!installButton) return;
  installButton.hidden = !latestUpdate?.updateAvailable || demoMode || !activeTier;
  if (latestUpdate?.updateAvailable && (demoMode || !activeTier)) {
    document.getElementById('update-message').textContent = `Version ${latestUpdate.latest.version} is available. A paid licence is required to install it; your current key remains saved and will be revalidated after updating.`;
  } else if (latestUpdate?.updateAvailable && activeTier) {
    document.getElementById('update-message').textContent = `Version ${latestUpdate.latest.version} is available. Your saved licence will be revalidated after the update.`;
  }
}

async function checkForAppUpdates() {
  if (updateCheckRunning) return;
  updateCheckRunning = true;
  const message = document.getElementById('update-message');
  const checkButton = document.getElementById('btn-check-updates');
  checkButton.disabled = true;
  message.textContent = 'Checking for updates…';
  try {
    const result = await window.pctg.checkUpdate();
    latestUpdate = result;
    if (result?.error) {
      message.textContent = `Could not check for updates: ${result.error}`;
    } else if (result?.updateAvailable && result.latest?.version) {
      message.textContent = `Version ${result.latest.version} is available.`;
    } else {
      message.textContent = `PCTG Optimizer Pro is up to date (v${result?.latest?.version || 'current'}).`;
    }
    renderUpdateStatus();
  } catch (error) {
    message.textContent = `Could not check for updates: ${error.message || error}`;
  } finally {
    checkButton.disabled = false;
    updateCheckRunning = false;
  }
}

document.getElementById('btn-check-updates').addEventListener('click', checkForAppUpdates);
document.getElementById('btn-install-update').addEventListener('click', async () => {
  if (!activeTier || demoMode || !latestUpdate?.updateAvailable) return;
  const message = document.getElementById('update-message');
  const button = document.getElementById('btn-install-update');
  button.disabled = true;
  message.textContent = 'Downloading the verified installer… The app will close to install; your saved licence will be checked again when you reopen it.';
  try {
    const result = await window.pctg.downloadUpdate();
    if (!result?.success) {
      message.textContent = result?.message || 'The update could not be started.';
      button.disabled = false;
    }
  } catch (error) {
    message.textContent = `Update failed: ${error.message || error}`;
    button.disabled = false;
  }
});

document.getElementById('btn-demo-scan').addEventListener('click', async () => {
  const section = document.getElementById('demo-system-scan');
  const status = document.getElementById('demo-scan-status');
  const scanButton = document.getElementById('btn-demo-scan');
  const specsContainer = document.getElementById('demo-scan-specs');
  const recommendationsContainer = document.getElementById('demo-scan-recommendations');
  section.hidden = false;
  section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  scanButton.disabled = true;
  status.textContent = 'Reading local hardware details… No changes will be made.';
  specsContainer.replaceChildren();
  recommendationsContainer.replaceChildren();

  try {
    const result = await window.pctg.demoSystemScan();
    const { specs } = result;
    const fields = [
      ['Processor', `${specs.cpu.model} (${specs.cpu.cores} logical cores)`],
      ['Memory', `${specs.ram.totalGB} GB total · ${specs.ram.freeGB} GB currently free`],
      ['Graphics', `${specs.gpu.model} · ${specs.gpu.vram} VRAM`],
      ['Windows', `${specs.os.platform} ${specs.os.release}`],
      ['Motherboard', specs.motherboard],
      ['Storage', specs.storage.length ? specs.storage.map(drive => `${drive.model} (${drive.sizeGB} GB)`).join('; ') : 'Not detected']
    ];
    for (const [label, value] of fields) {
      const card = document.createElement('div');
      card.className = 'demo-scan-spec';
      const heading = document.createElement('strong');
      heading.textContent = label;
      const detail = document.createElement('span');
      detail.textContent = value;
      card.append(heading, detail);
      specsContainer.appendChild(card);
    }
    for (const recommendation of result.recommendations) {
      const item = document.createElement('li');
      item.textContent = recommendation;
      recommendationsContainer.appendChild(item);
    }
    status.textContent = `Scan completed ${new Date(result.scannedAt).toLocaleString()}. This scan was read-only.`;
  } catch (error) {
    status.textContent = `System scan failed: ${error.message || error}`;
  } finally {
    scanButton.disabled = false;
  }
});

// ======== Three.js 3D Intro ========
function initIntro() {
  const container = document.getElementById('intro-3d-webgl');
  const canvas = document.getElementById('intro-canvas');
  if (!container || !canvas || typeof THREE === 'undefined') {
    if (container) container.style.display = 'none';
    return;
  }

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x000000);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.position.z = 30;

  // === Ambient red particles ===
  const pCount = 600;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(pCount * 3);
  const pVel = new Float32Array(pCount * 3);
  const pCol = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 80;
    pPos[i * 3 + 1] = (Math.random() - 0.5) * 80;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 80;
    pVel[i * 3] = (Math.random() - 0.5) * 0.015;
    pVel[i * 3 + 1] = (Math.random() - 0.5) * 0.015;
    pVel[i * 3 + 2] = (Math.random() - 0.5) * 0.015;
    pCol[i * 3] = 1.0;
    pCol[i * 3 + 1] = Math.random() * 0.15;
    pCol[i * 3 + 2] = Math.random() * 0.15;
  }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const pMat = new THREE.PointsMaterial({
    size: 0.3, vertexColors: true, transparent: true, opacity: 0.6,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const particles = new THREE.Points(pGeo, pMat);
  scene.add(particles);

  // === Energy burst particles (for logo reveal) ===
  const bCount = 250;
  const bGeo = new THREE.BufferGeometry();
  const bPos = new Float32Array(bCount * 3);
  const bVel = new Float32Array(bCount * 3);
  const bCol = new Float32Array(bCount * 3);
  for (let i = 0; i < bCount; i++) {
    bPos[i * 3] = 0; bPos[i * 3 + 1] = 0; bPos[i * 3 + 2] = 0;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const speed = 0.25 + Math.random() * 0.45;
    bVel[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
    bVel[i * 3 + 1] = Math.sin(phi) * Math.sin(theta) * speed;
    bVel[i * 3 + 2] = Math.cos(phi) * speed;
    bCol[i * 3] = 1.0;
    bCol[i * 3 + 1] = Math.random() * 0.25;
    bCol[i * 3 + 2] = Math.random() * 0.25;
  }
  bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
  bGeo.setAttribute('color', new THREE.BufferAttribute(bCol, 3));
  const bMat = new THREE.PointsMaterial({
    size: 0.5, vertexColors: true, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const burst = new THREE.Points(bGeo, bMat);
  scene.add(burst);

  // === DOM refs ===
  const scanline = document.getElementById('intro-scanline');
  const statsPanel = document.getElementById('intro-stats');
  const valCpu = document.getElementById('intro-val-cpu');
  const valRam = document.getElementById('intro-val-ram');
  const valFps = document.getElementById('intro-val-fps');
  const barCpu = document.getElementById('intro-bar-cpu');
  const barRam = document.getElementById('intro-bar-ram');
  const effects = document.getElementById('intro-effects');
  const fx1 = document.getElementById('intro-fx-1');
  const fx2 = document.getElementById('intro-fx-2');
  const fx3 = document.getElementById('intro-fx-3');
  const logoContainer = document.getElementById('intro-logo-container');
  const tagline = document.getElementById('intro-tagline');
  const boosted = document.getElementById('intro-boosted');

  function lerp(a, b, t) { return a + (b - a) * Math.min(Math.max(t, 0), 1); }
  function easeOut(t) { return 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3); }

let burstFired = false;
    const t0 = performance.now();

    // THE INTRO MUST ALWAYS GET OUT OF THE WAY.
    //
    // Everything below here is driven by the Three.js animate loop. If WebGL or the
    // renderer fails to initialise, animate() throws or is never scheduled, the
    // `ms > 8700` branch never runs, and the app sits on an empty intro screen
    // forever - which is exactly what it did, and it looked like "the app is blank".
    //
    // This independent timer does the reveal regardless. It is idempotent, so it is
    // harmless if the animation reached 8700ms first and it is the ONLY thing that
    // reveals the app when the animation died.
    let revealed = false;
    function revealApp() {
      if (revealed) return;
      revealed = true;
      try {
        container.classList.add('hidden');
        container.style.display = 'none';
      } catch {}
      try {
        checkLicense();
        initOptimizer();
        initBenchmarks();
        refreshStats();
        refreshReport();
        setInterval(refreshStats, 2000);
      } catch (e) {
        console.error('[intro] reveal failed', e);
      }
    }
    setTimeout(revealApp, 9600);
    // Safety net: if even the timer context is wedged, force it much later.
    setTimeout(() => revealApp(), 20000);

    function animate() {
      const ms = performance.now() - t0;
      const s = ms / 1000;

      if (ms > 8700) {
        setTimeout(revealApp, 600);
        return;
      }

    // --- Three.js ambient particles ---
    const pos = pGeo.attributes.position.array;
    for (let i = 0; i < pCount; i++) {
      pos[i * 3] += pVel[i * 3];
      pos[i * 3 + 1] += pVel[i * 3 + 1];
      pos[i * 3 + 2] += pVel[i * 3 + 2];
    }
    pGeo.attributes.position.needsUpdate = true;
    particles.rotation.y += 0.0015;
    particles.rotation.x = Math.sin(s * 0.25) * 0.06;
    const gFade = Math.min(1, s * 1.5) * (1 - Math.max(0, (s - 7.2) / 1.2));
    pMat.opacity = gFade * 0.6;

    // --- SCENE 1: System Wake-Up (0 - 1.5 s) ---
    if (s < 1.5) {
      const sp = s / 1.5;
      scanline.style.opacity = String(1 - sp * 0.6);
      scanline.style.top = (sp * 100) + '%';
      if (s > 0.35) {
        const sf = easeOut((s - 0.35) / 0.4);
        statsPanel.style.opacity = String(sf);
        barCpu.style.width = '100%';
        barRam.style.width = '100%';
      }
    } else {
      scanline.style.opacity = '0';
    }

    // --- SCENE 2: Optimization (1.5 - 3.5 s) ---
    if (s >= 1.5 && s < 3.5) {
      const ot = (s - 1.5) / 2;
      effects.style.opacity = '1';
      if (ot > 0.05) fx1.style.opacity = String(easeOut((ot - 0.05) / 0.15));
      if (ot > 0.25) fx2.style.opacity = String(easeOut((ot - 0.25) / 0.15));
      if (ot > 0.45) fx3.style.opacity = String(easeOut((ot - 0.45) / 0.15));
      const cpu = Math.round(lerp(100, 42, easeOut(ot)));
      const ram = Math.round(lerp(87, 38, easeOut(ot)));
      const fps = Math.round(lerp(45, 240, easeOut(ot)));
      valCpu.textContent = cpu + '%';
      valRam.textContent = ram + '%';
      valFps.textContent = String(fps);
      barCpu.style.width = cpu + '%';
      barRam.style.width = ram + '%';
    }
    if (s >= 3.0 && s < 4.2) {
      const fade = 1 - (s - 3.0) / 1.2;
      effects.style.opacity = String(Math.max(0, fade));
      statsPanel.style.opacity = String(Math.max(0, fade));
    }

    // --- SCENE 3: Logo Reveal (3.5 - 5.5 s) ---
    if (s >= 3.5 && s < 5.5) {
      const lt = (s - 3.5) / 2;
      if (!burstFired) {
        burstFired = true;
        bMat.opacity = 1;
        const bp = bGeo.attributes.position.array;
        for (let i = 0; i < bCount; i++) { bp[i * 3] = 0; bp[i * 3 + 1] = 0; bp[i * 3 + 2] = 0; }
      }
      const bp = bGeo.attributes.position.array;
      for (let i = 0; i < bCount; i++) {
        bp[i * 3] += bVel[i * 3];
        bp[i * 3 + 1] += bVel[i * 3 + 1];
        bp[i * 3 + 2] += bVel[i * 3 + 2];
      }
      bGeo.attributes.position.needsUpdate = true;
      bMat.opacity = Math.max(0, 1 - lt * 1.4);
      const lf = easeOut(lt / 0.45);
      logoContainer.style.opacity = String(lf);
      logoContainer.style.transform = 'translate(-50%,-50%) scale(' + (0.4 + lf * 0.6) + ')';
    }

    // --- SCENE 4: Hero Shot (5.5 - 8 s) ---
    if (s >= 5.5) {
      const ht = (s - 5.5) / 2.5;
      tagline.style.opacity = String(easeOut(ht / 0.35));
      if (ht > 0.25) {
        const bf = easeOut((ht - 0.25) / 0.3);
        boosted.style.opacity = String(bf);
        boosted.style.transform = 'translateX(-50%) scale(' + (0.5 + bf * 0.5) + ')';
      }
    }

    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }

  animate();

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

// ======== License / Activation ========
async function checkLicense() {
  const result = await window.pctg.checkLicense();
  if (result.valid) {
    await openLicensedApp(result.tier);
  } else {
    document.getElementById('license-screen').style.display = 'flex';
    document.getElementById('app').style.display = 'none';
    document.getElementById('license-error').textContent = result.message || '';
  }
}

async function openLicensedApp(tier) {
  if (activeTier === tier && measurement) return;
  activeTier = tier;
  setDemoMode(false);
  document.getElementById('license-screen').style.display = 'none';
  const app = document.getElementById('app');
  app.style.display = 'block';
  setTimeout(() => { app.style.opacity = '1'; }, 10);
  document.getElementById('license-input').value = '';
  showTierBadge();
  resetInactivityTimer();
  const isPro = tier === 'pro';
  document.getElementById('pro-first-run').style.display = isPro ? 'block' : 'none';
  document.getElementById('startup-manager').style.display = isPro ? 'block' : 'none';
  measurement = { baseline: null, latest: null, pending: null };
  document.getElementById('measurement-panel').hidden = false;
  document.getElementById('measurement-live').hidden = false;
  document.getElementById('measurement-hardware').replaceChildren();
  renderMeasurement();
  const session = measurement;
  const catalogue = await window.pctg.getTierInfo().catch(() => null);
  if (measurement !== session) return;
  const phases = catalogue?.tiers?.[tier]?.unlocks || [];
  showLicensedTools(phases);
  configureAutomaticPlan(phases);
  window.pctgNavigate?.('performance');
  await startBaseline();
  if (measurement === session && isPro) loadProStartupTools();
  checkForAppUpdates();
}

function showLicensedTools(phases) {
  const allowed = phase => !phases || phases.includes(phase);
  for (const control of document.querySelectorAll('[data-licensed-phase]')) {
    control.hidden = !allowed(control.dataset.licensedPhase);
  }
  for (const card of document.querySelectorAll('.card[data-phase]')) {
    const phase = card.dataset.phase;
    card.hidden = phase === 'gpu-select'
      ? !['gpu-nvidia', 'gpu-amd', 'gpu-intel'].some(allowed)
      : !allowed(phase === 'restore-open' ? 'restore' : phase);
  }
  for (const button of document.querySelectorAll('.gpu-brand-btn')) {
    button.hidden = !allowed('gpu-' + button.dataset.gpuBrand);
  }
}

document.getElementById('activate-btn').onclick = async () => {
  const input = document.getElementById('license-input');
  const button = document.getElementById('activate-btn');
  const status = document.getElementById('license-error');
  const key = input.value.trim();
  if (!key) { status.textContent = 'Enter a licence key.'; return; }
  status.textContent = 'Activating...';
  button.disabled = true;
  try {
    const result = await window.pctg.activateLicense(key);
    if (!result.success) {
      status.textContent = result.message || 'Invalid or already-used key.';
      return;
    }
    await openLicensedApp(result.tier);
  } catch (error) {
    status.textContent = error.message || 'Activation failed.';
  } finally {
    button.disabled = false;
  }
};

document.getElementById("license-input").addEventListener("keydown", (e) => {
  if (e.key === "Enter") document.getElementById("activate-btn").click();
});

document.getElementById('btn-demo').addEventListener('click', async () => {
  const result = await window.pctg.startDemo();
  if (!result?.success) {
    document.getElementById('license-error').innerText = result?.message || 'Demo mode could not be opened.';
    return;
  }
  activeTier = null;
  setDemoMode(true);
  document.getElementById('license-screen').style.display = 'none';
  const app = document.getElementById('app');
  app.style.display = 'block';
  setTimeout(() => { app.style.opacity = '1'; }, 10);
});

document.getElementById('btn-demo-exit').addEventListener('click', () => {
  setDemoMode(false);
  document.getElementById('app').style.display = 'none';
  document.getElementById('app').style.opacity = '0';
  document.getElementById('license-screen').style.display = 'flex';
});

/*
 * PURCHASE = HAND OFF TO THE WEBSITE CHECKOUT.
 *
 * The in-app PayPal flow and the "generate key from a receipt" box are gone.
 * The receipt box accepted any 8+ characters and issued a working licence without
 * verifying a payment - a self-service Pro licence. The in-app PayPal path could not
 * work in a release anyway (placeholder credentials), would have required shipping a
 * live PayPal secret inside the app, and minted keys the server had never issued.
 *
 * Payment now happens at pctgopt.pctechguyonline.com, where PayPal verifies the money
 * and the key is written to Postgres. The customer pastes that key in the box above.
 */
document.getElementById('btn-pay-paypal').onclick = async () => {
  const tier = document.getElementById('purchase-tier-select').value;
  const statusEl = document.getElementById('paypal-status');
  statusEl.style.color = '#aaa';
  statusEl.textContent = 'Opening secure checkout...';
  try {
    const result = await window.pctg.beginPurchase({ tier });
    if (result.success && result.url) {
      window.pctg.openUrl(result.url);
      statusEl.innerHTML = 'Checkout opened in your browser. Pay there, then paste the licence key you are given into the box above.';
    } else {
      statusEl.style.color = '#ff4444';
      statusEl.textContent = 'Could not open checkout. Visit pctgopt.pctechguyonline.com';
    }
  } catch (e) {
    statusEl.style.color = '#ff4444';
    statusEl.textContent = 'Error: ' + e.message;
  }
};

// ======== Optimizer ========
function initOptimizer() {
  const logEl = document.getElementById('log');
  const progressContainer = document.getElementById('progress-container');
  const progressLabel = document.getElementById('progress-label');
  const progressStatus = document.getElementById('progress-status');
  const log = (msg) => {
    logEl.textContent += msg + '\n';
    logEl.scrollTop = logEl.scrollHeight;
  };
  function showProgress(label, status) {
    progressContainer.style.display = 'block';
    progressLabel.textContent = label;
    progressStatus.textContent = status || '';
  }
  function hideProgress() {
    progressContainer.style.display = 'none';
  }
  window.pctg.onPhaseProgress((data) => {
    showProgress(data.label, data.line);
    log(data.line);
  });
  function trackPhase(label) {
    const phases = JSON.parse(localStorage.getItem('pctg_completed_phases') || '[]');
    if (!phases.includes(label)) {
      phases.push(label);
      localStorage.setItem('pctg_completed_phases', JSON.stringify(phases));
    }
    refreshReport();
  }
  let phaseRunning = false;
  let progressTimer;
  let recoveredBytes = 0;
  const stopAuto = document.getElementById('auto-stop');
  let stopRequested = false;
  stopAuto.onclick = () => {
    stopRequested = true;
    stopAuto.disabled = true;
    log('Stop requested. The current tool will finish before the follow-up benchmark.');
  };
  document.getElementById('auto-optimize-all').onclick = () =>
    runMeasuredAction('Auto Optimize All', async () => {
      const steps = automaticPlan;
      stopRequested = false;
      stopAuto.hidden = false;
      stopAuto.disabled = false;
      let completed = 0;
      try {
        for (const step of steps) {
          if (stopRequested || !activeTier || demoMode) break;
          log(`▶ Auto Optimize All · ${step.label}`);
          if (step.regular) {
            if (await runPhase(step.phase, step.label)) completed++;
            continue;
          }
          try {
            await window.pctg.runAutomaticStep(step.phase);
            completed++;
            trackPhase(step.label);
            log(`✔ ${step.label} finished.`);
          } catch (error) {
            log(`✖ ${step.label}: ${error.message || error}`);
          }
        }
        log(`Auto Optimize All ${stopRequested ? 'stopped' : 'finished'}. ${completed} of ${steps.length} steps completed.`);
        return completed > 0;
      } finally {
        stopAuto.hidden = true;
      }
    });
  async function runPhase(phase, label) {
    if (demoMode || !activeTier || phaseRunning) return false;
    phaseRunning = true;
    clearTimeout(progressTimer);
    let beforeSpace;
    if (phase === 'cleanup' || phase === 'disk') {
      try { beforeSpace = await window.pctg.getDiskSpace(); } catch {}
    }
    showProgress(label, 'Starting...');
    log(`▶ ${label}`);
    try {
      await window.pctg.runPhase(phase);
      trackPhase(label);
      showProgress(label, 'Complete');
      log(`✔ ${label} done.`);
      if (Number.isFinite(beforeSpace?.free)) {
        try {
          const afterSpace = await window.pctg.getDiskSpace();
          if (Number.isFinite(afterSpace.free)) {
            recoveredBytes += Math.max(0, afterSpace.free - beforeSpace.free);
            document.getElementById('report-disk').textContent = (recoveredBytes / 1073741824).toFixed(2) + ' GiB';
          }
        } catch {}
      }
      progressTimer = setTimeout(hideProgress, 2500);
      return true;
    } catch (e) {
      progressStatus.textContent = 'Failed';
      log(`✖ ${label}: ${e}`);
      return false;
    } finally { phaseRunning = false; }
  }
  document.addEventListener('pctg:request-phase', event => {
    if (phaseRunning || demoMode || !activeTier) return;
    runMeasuredAction(event.detail.label, () => runPhase(event.detail.phase, event.detail.label));
  });
  // Wire feature grid cards
  const phaseMap = {
    registry: 'Registry Optimization',
    disk: 'Disk Optimization',
    fps: 'Windows Gaming Tweaks',
    winfix: 'Windows System Repair',
    internet: 'DNS Optimization',
    cleanup: 'Temporary File Cleanup',
    deep: 'Deep Optimisation',
    restore: 'Create a Restore Point',
    'restore-open': 'Open System Restore',
    security: 'Security Hardening',
    master: 'PCTG System Master',
    repair: 'System Test & Repair',
    uninstaller: 'Software Uninstaller',
    duplicates: 'Duplicate File Finder',
    contextmenu: 'Context Menu Manager',
    'gpu-nvidia': 'NVIDIA GPU Tweaks',
    'gpu-amd': 'AMD GPU Tweaks',
    'gpu-intel': 'Intel GPU Tweaks'
  };
  document.querySelectorAll('.card[data-phase]').forEach(card => {
    card.setAttribute('role', 'button');
    card.tabIndex = 0;
    card.addEventListener('keydown', event => {
      if (event.target === card && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); card.click(); }
    });
    const phase = card.dataset.phase;
    const label = phaseMap[phase] || phase;
    if (phase === 'gpu-select') return;
    card.addEventListener('click', async () => {
      if (demoMode || !activeTier || phaseRunning) return;
      card.classList.add('running');
      await runMeasuredAction(label, async () => {
        const completed = await runPhase(phase, label);
        return completed && phase !== 'restore-open';
      });
      card.classList.remove('running');
    });
  });
  document.querySelectorAll('.gpu-brand-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const brand = btn.dataset.gpuBrand;
      const phase = 'gpu-' + brand;
      const label = phaseMap[phase] || phase;
      btn.disabled = true;
      btn.style.opacity = '0.5';
      try {
        await runMeasuredAction(label, () => runPhase(phase, label));
      } catch (err) {
        log('✖ ' + label + ': ' + (err.message || err));
      }
      btn.disabled = false;
      btn.style.opacity = '1';
    });
  });
  for (const id of ['start-optimize', 'btn-tuneup']) {
    document.getElementById(id).onclick = () =>
      runMeasuredAction(phaseMap.cleanup, () => runPhase('cleanup', phaseMap.cleanup));
  }
  // Gaming Mode - safe, reversible tweaks only (R&D finding 1d9e37ba97).
  // The result panel shows what was done, what was deliberately NOT done, and what
  // could not be checked, because "it reported success" and "it did the safe thing"
  // are different claims and only one of them is worth anything.
  const btnGamingMode = document.getElementById('btn-gaming-mode');
  const gamingResult = document.getElementById('gaming-mode-result');
  if (btnGamingMode) {
    btnGamingMode.onclick = async () => {
      btnGamingMode.disabled = true;
      const original = btnGamingMode.textContent;
      btnGamingMode.textContent = 'Running Gaming Mode...';
      try {
        await runMeasuredAction('Gaming Mode', async () => {
          log('Gaming Mode (safe tweaks only)');
          const disableStartup = !!document.getElementById('gaming-disable-startup')?.checked;
          const result = await window.pctg.runGamingMode({ disableStartup });
          const lines = [];
          (result.performed || []).forEach(l => lines.push('✓ ' + l));
          (result.skipped || []).forEach(l => lines.push('– ' + l));
          (result.notChecked || []).forEach(l => lines.push('? Could not check: ' + l));
          if (result.startup && result.startup.available) {
            lines.push(`Startup entries read: ${result.startup.considered} found, ${result.startup.alreadyDisabled} already off.`);
          }
          lines.push('');
          lines.push(result.disclaimer || '');
          if (result.restorePointSuggested) {
            lines.push('You can create a restore point under Common System Fixes if your licence includes it.');
          }
          if (gamingResult) {
            gamingResult.textContent = lines.join('\n');
            gamingResult.style.display = 'block';
          }
          lines.filter(Boolean).forEach(l => log('  ' + l));
          trackPhase('Gaming Mode');
          return result.startup?.disabled?.length > 0;
        });
      } catch (e) {
        if (gamingResult) {
          gamingResult.textContent = 'Gaming Mode could not run: ' + (e?.message || e);
          gamingResult.style.display = 'block';
        }
        log('Gaming Mode failed: ' + (e?.message || e));
      } finally {
        btnGamingMode.disabled = false;
        btnGamingMode.textContent = original;
      }
    };
  }

  // Export PDF
  const btnExportPdf = document.getElementById('btn-export-pdf');
  if (btnExportPdf) {
    btnExportPdf.onclick = async () => {
      try {
        log('Exporting PDF report...');
        const reportData = {
          os: navigator.platform || 'Unknown',
          cpu: document.getElementById('stat-cpu-info').textContent || '\u2014',
          ram: document.getElementById('stat-ram-info').textContent || '\u2014',
          gpu: document.getElementById('stat-gpu-info').textContent || '\u2014',
          hardware: measurement?.hardware ? hardwareRows(measurement.hardware) : [],
          benchmark: measurementRows(measurement),
          benchmarkLabel: measurement?.latestLabel,
          phases: logEl.textContent.split('\n').filter(line => line.startsWith('✔')),
          recommendations: []
        };
        const exported = await window.pctg.exportPdf(reportData);
        if (exported?.saved) log('PDF report saved.');
      } catch (e) {
        log(`✖ Export error: ${e.message || e}`);
      }
    };
  }
  // View Report
  const btnReport = document.getElementById('btn-report');
  if (btnReport) {
    btnReport.onclick = async () => {
      refreshReport();
      log('In-app report updated.');
    };
  }
  // Logout
  document.getElementById('btn-logout').onclick = logout;
}

// ======== Toggle Cards ========
// These actions run phases, not reversible switches. Use the same licensed
// module controls instead of the old deep.ps1 toggles that ignored off-state.
function setupToggleSwitches() {
  const phases = {proMode:'pro', internet:'internet', gpuBoost:'fps'};
  document.querySelectorAll('.toggle-card[data-toggle]').forEach(card => {
    card.querySelector('.advanced-run')?.addEventListener('click', () => {
      if (demoMode || !activeTier) return;
      document.dispatchEvent(new CustomEvent('pctg:request-phase', {detail:{phase:phases[card.dataset.toggle],label:card.querySelector('h3').textContent}}));
    });
  });
}

function setupGameSettings() {
  const profiles = {
    fortnite: 'Open Fortnite’s Video settings and try Performance rendering mode if you want higher frame rates. Apply the setting and restart Fortnite.',
    minecraft: 'In Java Edition’s Video Settings, reduce Render Distance and Simulation Distance one step at a time. Test the same world and location after each change.',
    other: 'Start with the game’s built-in graphics preset. Test the same scene after changing resolution or graphics quality.'
  };
  const select = document.getElementById('game-profile');
  const advice = document.getElementById('game-settings-advice');
  const status = document.getElementById('game-settings-status');
  select.onchange = () => { advice.textContent = profiles[select.value]; };
  select.onchange();
  document.getElementById('game-open-graphics').onclick = async () => {
    try {
      await window.pctg.openGameGraphicsSettings();
      status.textContent = 'After saving your settings, return here to run a comparison.';
    } catch (error) {
      status.textContent = error.message;
    }
  };
  document.getElementById('game-bench-after').onclick = () =>
    runMeasuredAction(select.selectedOptions[0].textContent + ' settings', async () => true);
}

// ======== Auto-Logout ========
let inactivityTimer = null;
const INACTIVITY_TIMEOUT = 30 * 60 * 1000;

function resetInactivityTimer() {
  if (inactivityTimer) clearTimeout(inactivityTimer);
  inactivityTimer = setTimeout(logout, INACTIVITY_TIMEOUT);
}

function logout() {
  const overlay = document.getElementById("license-screen");
  const appContainer = document.getElementById("app");
  if (overlay) overlay.style.display = "flex";
  if (appContainer) { appContainer.style.display = "none"; appContainer.style.opacity = "0"; }
  document.getElementById("license-error").innerText = "Logged out - reactivate to continue.";
  document.getElementById("license-input").value = "";
  if (inactivityTimer) clearTimeout(inactivityTimer);
  inactivityTimer = null;
  activeTier = null;
  measurement = null;
  document.getElementById('measurement-panel').hidden = true;
  document.getElementById('measurement-live').hidden = true;
  document.getElementById('auto-optimise').hidden = true;
  const badge = document.getElementById('tier-badge');
  if (badge) badge.textContent = '';
  renderUpdateStatus();
}

document.addEventListener('mousemove', resetInactivityTimer);
document.addEventListener('keydown', resetInactivityTimer);
document.addEventListener('click', resetInactivityTimer);
document.addEventListener('scroll', resetInactivityTimer);

function showTierBadge() {
  const badge = document.getElementById('tier-badge');
  if (badge && activeTier) {
    const names = { pro: 'Pro Gaming', standard: 'Standard', repair: 'Test & Repair', fps: 'FPS Booster', security: 'Security', internet: 'Internet / WiFi', winfix: 'WinFix', deep: 'Deep Optimize' };
    badge.textContent = names[activeTier] || activeTier;
    badge.style.display = 'inline';
  }
}

// ======== Dashboard Stats ========
async function refreshStats() {
  if (measurementBusy) return;
  try {
    const stats = await window.pctg.getStats();
    document.getElementById("stat-cpu").textContent = stats.cpu.usage + "%";
    document.getElementById("bar-cpu").style.width = stats.cpu.usage + "%";
    document.getElementById("stat-cpu-info").textContent = stats.cpu.model + " (" + stats.cpu.cores + " cores)";
    document.getElementById("stat-ram").textContent = stats.memory.percent + "%";
    document.getElementById("bar-ram").style.width = stats.memory.percent + "%";
    const gb = (v) => (v / 1073741824).toFixed(1);
    document.getElementById("stat-ram-info").textContent = gb(stats.memory.used) + " GB / " + gb(stats.memory.total) + " GB";
    const days = Math.floor(stats.os.uptime / 86400);
    const hours = Math.floor((stats.os.uptime % 86400) / 3600);
    document.getElementById("stat-uptime").textContent = days + "d " + hours + "h";
    if (stats.gpu) {

      document.getElementById("stat-gpu-info").textContent = stats.gpu.model;
    }
    if (stats.disk) {
      document.getElementById("stat-disk").textContent = stats.disk.percent + "%";
      document.getElementById("bar-disk").style.width = stats.disk.percent + "%";
      document.getElementById("stat-disk-info").textContent = gb(stats.disk.used) + " GB / " + gb(stats.disk.total) + " GB";
    }
  } catch {}
}

function renderStartupApps(items) {
  const list = document.getElementById('startup-app-list');
  if (!list) return;
  list.replaceChildren();
  if (!items.length) {
    const empty = document.createElement('p');
    empty.textContent = 'No supported startup items were found.';
    list.appendChild(empty);
    return;
  }
  for (const item of items) {
    const row = document.createElement('label');
    row.className = 'startup-app-row';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.dataset.startupId = item.id;
    checkbox.dataset.enabled = String(item.enabled);
    checkbox.disabled = !item.manageable || (item.enabled === false && item.available === false);
    const name = document.createElement('span');
    name.className = 'startup-app-name';
    name.textContent = item.name;
    const command = document.createElement('span');
    command.className = 'startup-app-command';
    command.textContent = (item.command || item.location || '').slice(0, 240);
    command.title = item.command || item.location || '';
    const state = document.createElement('span');
    state.className = 'startup-app-state';
    state.textContent = item.enabled ? 'Enabled' : item.available === false ? 'Backup missing' : 'Disabled by PCTG';
    row.append(checkbox, name, command, state);
    list.appendChild(row);
  }
}

function renderHardwareTuningTools(result) {
  const container = document.getElementById('hardware-tuning-tools');
  if (!container) return;
  container.replaceChildren();
  const heading = document.createElement('h4');
  heading.textContent = 'Hardware-matched tuning and performance tools';
  container.appendChild(heading);
  const safetyNote = document.createElement('p');
  safetyNote.className = 'pro-recommendation-note';
  safetyNote.textContent = 'Tools are matched to the detected CPU/GPU. Opening a tool or support page never applies settings automatically. Confirm exact model support and understand stability, temperature, warranty and data-loss risks before making manual clock, voltage, power or fan changes.';
  container.appendChild(safetyNote);
  if (result.availabilityError) {
    const warning = document.createElement('p');
    warning.className = 'pro-recommendation-note';
    warning.textContent = `Could not confirm which utilities are installed: ${result.availabilityError}. The buttons open the vendor support pages instead.`;
    container.appendChild(warning);
  }

  if (!result.tools.length) {
    const unavailable = document.createElement('p');
    unavailable.className = 'pro-recommendation-note';
    unavailable.textContent = 'The CPU or graphics model could not be identified confidently, so no vendor tuning utility is recommended.';
    container.appendChild(unavailable);
    return;
  }

  for (const tool of result.tools) {
    const card = document.createElement('div');
    card.className = 'hardware-tool-card';
    const details = document.createElement('div');
    const name = document.createElement('strong');
    name.textContent = tool.label;
    const match = document.createElement('span');
    match.className = 'hardware-tool-match';
    match.textContent = tool.kind === 'cpu' ? `Matched to ${result.cpuVendor.toUpperCase()} CPU` :
      tool.kind === 'gpu' ? `Matched to ${result.gpuVendor.toUpperCase()} graphics` : 'Performance measurement only';
    const note = document.createElement('p');
    note.textContent = `${tool.compatibility} ${tool.guidance}`;
    details.append(name, match, note);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn';
    button.textContent = tool.installed === true ? 'Open utility' : 'Open official support page';
    button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        const opened = await window.pctg.openHardwareTuningTool(tool.id);
        button.textContent = opened.launched ? 'Utility opened' : 'Official support page opened';
        if (opened.warning) note.textContent = `${tool.compatibility} ${tool.guidance} ${opened.warning}`;
      } catch (error) {
        note.textContent = `${tool.compatibility} ${tool.guidance} Could not open it: ${error.message || error}`;
      } finally {
        button.disabled = false;
      }
    });
    const supportButton = document.createElement('button');
    supportButton.type = 'button';
    supportButton.className = 'btn';
    supportButton.textContent = 'Official compatibility info';
    supportButton.addEventListener('click', async () => {
      supportButton.disabled = true;
      try {
        await window.pctg.openUrl(tool.url);
      } catch (error) {
        note.textContent = `${tool.compatibility} ${tool.guidance} Could not open the vendor page: ${error.message || error}`;
      } finally {
        supportButton.disabled = false;
      }
    });
    const actions = document.createElement('div');
    actions.className = 'hardware-tool-actions';
    actions.append(button, supportButton);
    card.append(details, actions);
    container.appendChild(card);
  }
}

async function refreshStartupApps() {
  const status = document.getElementById('startup-manager-status');
  if (status) status.textContent = 'Reading Windows startup entries...';
  try {
    const items = await window.pctg.getStartupApps();
    renderStartupApps(items);
    if (status) status.textContent = `${items.length} startup item${items.length === 1 ? '' : 's'} found. Nothing was changed.`;
    return items;
  } catch (error) {
    if (status) status.textContent = `Could not read startup items: ${error.message || error}`;
    throw error;
  }
}

function selectedStartupItems(expectedEnabled) {
  return [...document.querySelectorAll('#startup-app-list input[data-startup-id]:checked')]
    .filter(input => input.dataset.enabled === String(expectedEnabled))
    .map(input => input.dataset.startupId);
}

async function changeStartupItems(ids, enabled) {
  const failures = [];
  let changed = 0;
  for (const id of ids) {
    try {
      await window.pctg.setStartupAppEnabled({ id, enabled });
      changed++;
    } catch (error) {
      failures.push(error.message || String(error));
    }
  }
  try {
    await refreshStartupApps();
  } catch (error) {
    failures.push(error.message || String(error));
  }
  return { changed, failures };
}

const BENCH_DURATION = 6000;
let measurement = null;
let measurementBusy = false;
let automaticPlan = [];

function configureAutomaticPlan(phases) {
  const steps = [
    { phase: 'cleanup', label: 'Temporary File Cleanup', regular: true },
    { phase: 'disk', label: 'Windows drive free-space check' },
    { phase: 'registry', label: 'Desktop registry review' },
    { phase: 'deep', label: 'Startup command review' },
    { phase: 'fps', label: 'Gaming settings check' },
    { phase: 'internet', label: 'Network adapter check and DNS cache refresh' },
    { phase: 'security', label: 'Defender and firewall status check' },
    { phase: phases.includes('repair') ? 'repair' : 'winfix', label: 'Windows file and component verification' },
    { phase: 'duplicates', label: 'Duplicate File Scan', regular: true },
    { phase: 'contextmenu', label: 'Context Menu Review', regular: true }
  ];
  automaticPlan = steps.filter(step => phases.includes(step.phase));
  document.getElementById('auto-optimise').hidden = automaticPlan.length === 0;
  document.getElementById('auto-plan').textContent =
    automaticPlan.map(step => step.label).join(' → ');
  setMeasurementBusy(measurementBusy);
}

function setMeasurementBusy(busy) {
  measurementBusy = busy;
  document.getElementById('auto-optimize-all').disabled = busy || !measurement?.baseline || !automaticPlan.length;
}

function setMeasurementStatus(message, retry = false) {
  document.getElementById('measurement-status').textContent = message;
  document.getElementById('measurement-retry').hidden = !retry;
  const log = document.getElementById('log');
  log.textContent += message + '\n';
  log.scrollTop = log.scrollHeight;
}

function hardwareRows(specs) {
  const adapters = specs.gpu.adapters?.length ? specs.gpu.adapters : [specs.gpu.model];
  const drives = specs.storage.map(drive => drive.sizeGB
    ? `${drive.model} (${drive.sizeGB} GB)` : drive.model);
  return [
    ['Processor', `${specs.cpu.model} (${specs.cpu.cores} logical cores)`],
    ['Memory', `${specs.ram.totalGB} GB RAM`],
    ['Graphics', adapters.join(', ')],
    ['Motherboard', specs.motherboard],
    ['Storage', drives.join(', ')],
    ['Windows', specs.os.build || specs.os.release]
  ];
}

function showHardware(specs) {
  const list = document.getElementById('measurement-hardware');
  list.replaceChildren();
  for (const [label, value] of hardwareRows(specs)) {
    const term = document.createElement('dt');
    const description = document.createElement('dd');
    term.textContent = label;
    description.textContent = value || 'Unavailable';
    list.append(term, description);
  }
}

const formatGiB = bytes => `${(bytes / 1073741824).toFixed(2)} GiB`;
const measurementMetrics = [
  ['Canvas rendering', sample => sample.fps.avg, value => `${value} FPS`],
  ['Web response', sample => sample.net.avg, value => `${value} ms`, true],
  ['Available memory', sample => sample.snapshot.freeMemory, formatGiB],
  ['Free space on Windows drive', sample => sample.snapshot.diskFree, formatGiB]
];

function measurementRows(session) {
  const baseline = session?.baseline;
  const latest = session?.latest;
  if (!baseline) return [];
  return measurementMetrics.map(([label, read, format, lowerIsBetter]) => {
    const before = read(baseline);
    const after = latest ? read(latest) : null;
    const comparable = Number.isFinite(before) && before > 0 && Number.isFinite(after);
    const rate = comparable ? Math.round((after - before) * (lowerIsBetter ? -100 : 100) / before) : null;
    return [
      label,
      Number.isFinite(before) ? format(before) : 'Unavailable',
      Number.isFinite(after) ? format(after) : latest ? 'Unavailable' : 'Pending',
      rate === null ? '—' : `${rate > 0 ? '+' : ''}${rate}%`
    ];
  });
}

function renderMeasurement() {
  const table = document.getElementById('measurement-results');
  const body = table.querySelector('tbody');
  const rows = measurementRows(measurement);
  table.hidden = rows.length === 0;
  body.replaceChildren();
  for (const [label, ...values] of rows) {
    const row = document.createElement('tr');
    const name = document.createElement('th');
    name.scope = 'row';
    name.textContent = label;
    row.appendChild(name);
    for (const value of values) {
      const cell = document.createElement('td');
      cell.textContent = value;
      row.appendChild(cell);
    }
    body.appendChild(row);
  }
}

async function collectMeasurement() {
  const fps = await runFpsBenchmark();
  const net = await runNetworkBenchmark();
  const snapshot = await window.pctg.getBenchmarkSnapshot();
  return { fps, net, snapshot };
}

async function startBaseline() {
  if (!activeTier || demoMode || !measurement || measurementBusy) return false;
  const session = measurement;
  setMeasurementBusy(true);
  try {
    setMeasurementStatus('Scanning your hardware…');
    const specs = await window.pctg.scanLicensedSystem();
    if (measurement !== session) return false;
    session.hardware = specs;
    showHardware(specs);
    setMeasurementStatus('Running the baseline benchmark. Keep Optimizer Pro visible until it finishes.');
    const sample = await collectMeasurement();
    if (measurement !== session) return false;
    session.baseline = sample;
    session.latest = null;
    session.latestLabel = null;
    session.pending = null;
    renderMeasurement();
    setMeasurementStatus('Baseline complete. Choose a tool to run the follow-up benchmark automatically when it finishes.');
    return true;
  } catch (error) {
    if (measurement === session) setMeasurementStatus(`Baseline could not finish. ${error.message}`, true);
    return false;
  } finally {
    setMeasurementBusy(false);
  }
}

async function measureAfter(session) {
  const label = session.pending;
  setMeasurementStatus(`Running the follow-up benchmark after ${label}. Keep Optimizer Pro visible.`);
  try {
    const sample = await collectMeasurement();
    if (measurement !== session) return;
    session.latest = sample;
    session.latestLabel = label;
    session.pending = null;
    renderMeasurement();
    setMeasurementStatus(`Comparison with this launch’s baseline after ${label}.`);
    window.pctgNavigate?.('performance');
  } catch (error) {
    if (measurement === session) {
      setMeasurementStatus(`Follow-up benchmark could not finish. ${error.message} Retry to measure again without rerunning the tool.`, true);
    }
  }
}

async function runMeasuredAction(label, action) {
  if (demoMode || !activeTier || !measurement || measurementBusy) return false;
  if (!measurement.baseline) {
    setMeasurementStatus('Complete the baseline benchmark before running a tool.', true);
    return false;
  }
  const session = measurement;
  setMeasurementBusy(true);
  try {
    if (!await action() || measurement !== session) return false;
    session.pending = label;
    session.latest = null;
    session.latestLabel = null;
    renderMeasurement();
    await measureAfter(session);
    return true;
  } finally {
    setMeasurementBusy(false);
  }
}

async function retryMeasurement() {
  if (measurementBusy || !activeTier || demoMode || !measurement) return;
  if (!measurement.pending) return startBaseline();
  setMeasurementBusy(true);
  try {
    await measureAfter(measurement);
  } finally {
    setMeasurementBusy(false);
  }
}

async function loadProStartupTools() {
  const status = document.getElementById('pro-first-run-status');
  status.textContent = 'Loading startup items and hardware tools…';
  const results = await Promise.allSettled([refreshStartupApps(), window.pctg.getHardwareTuningTools()]);
  if (activeTier !== 'pro') return;
  const [apps, tools] = results;
  if (tools.status === 'fulfilled') renderHardwareTuningTools(tools.value);
  status.textContent = apps.status === 'fulfilled'
    ? 'Review the startup apps below. Select apps to change, then use the Startup Apps manager to apply your selection.'
    : 'Startup apps could not be read. Use Refresh in the Startup Apps manager to try again.';
}

function initBenchmarks() {
  document.getElementById('measurement-retry').onclick = retryMeasurement;
  document.getElementById('startup-refresh').onclick = () => refreshStartupApps().catch(() => {});
  for (const [button, enabled] of [['startup-disable-selected', false], ['startup-restore-selected', true]]) {
    document.getElementById(button).onclick = () => {
      const label = enabled ? 'restoring startup apps' : 'disabling startup apps';
      return runMeasuredAction(label, async () => {
        const status = document.getElementById('startup-manager-status');
        const ids = selectedStartupItems(!enabled);
        if (!ids.length) {
          status.textContent = `Select one or more ${enabled ? 'disabled' : 'enabled'} startup apps first.`;
          return false;
        }
        status.textContent = `Working on ${label}…`;
        const { changed, failures } = await changeStartupItems(ids, enabled);
        status.textContent = `${changed} startup item(s) ${enabled ? 'restored' : 'disabled'}.${failures.length ? ' Issues: ' + failures.join(', ') : ''}`;
        return changed > 0;
      });
    };
  }
  for (const [button, runCanvas, runNetwork] of [
    ['btn-bench-full', true, true], ['btn-bench-fps', true, false], ['btn-bench-net', false, true]
  ]) {
    document.getElementById(button).onclick = async () => {
      if (!activeTier || demoMode || measurementBusy) return;
      const box = document.getElementById('bench-results-box');
      setMeasurementBusy(true);
      box.style.display = 'block';
      box.textContent = 'Running a standalone benchmark…';
      try {
        const results = [];
        if (runCanvas) {
          const fps = await runFpsBenchmark();
          results.push(`Canvas rendering ${fps.avg} FPS`);
        }
        if (runNetwork) {
          const net = await runNetworkBenchmark();
          results.push(Number.isFinite(net.avg) ? `Web response ${net.avg} ms` : 'Web response unavailable');
        }
        box.textContent = results.join(' · ');
      } catch (error) {
        box.textContent = error.message;
      } finally {
        setMeasurementBusy(false);
      }
    };
  }
}

function runFpsBenchmark() {
  return new Promise((resolve, reject) => {
    const canvas = document.getElementById('bench-canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return reject(new Error('Canvas rendering is unavailable.'));
    if (document.hidden) return reject(new Error('Open the Optimizer Pro window before retrying.'));
    let frameId;
    let start;
    let frames = 0;
    const timeout = setTimeout(() => {
      cancelAnimationFrame(frameId);
      reject(new Error('Canvas benchmark timed out. Keep Optimizer Pro visible and retry.'));
    }, BENCH_DURATION + 4000);
    function draw(now) {
      if (document.hidden) {
        clearTimeout(timeout);
        reject(new Error('Optimizer Pro was hidden during the canvas benchmark.'));
        return;
      }
      start ??= now;
      const elapsed = now - start;
      if (elapsed >= BENCH_DURATION) {
        clearTimeout(timeout);
        if (frames < 2) reject(new Error('Too few frames were rendered to benchmark this run.'));
        else resolve({ avg: Math.round((frames * 1000) / elapsed) });
        return;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.shadowBlur = 15;
      ctx.shadowColor = '#00ff41';
      for (let i = 0; i < 500; i++) {
        const x = ((i * 73) + frames) % canvas.width;
        const y = ((i * 137) + frames) % canvas.height;
        ctx.beginPath();
        ctx.arc(x, y, 10 + (i % 30), 0, Math.PI * 2);
        ctx.fillStyle = 'hsl(' + (i % 360) + ', 80%, 50%)';
        ctx.fill();
      }
      frames++;
      frameId = requestAnimationFrame(draw);
    }
    frameId = requestAnimationFrame(draw);
  });
}

async function runNetworkBenchmark() {
  const urls = ['https://www.google.com', 'https://www.cloudflare.com', 'https://github.com'];
  const timings = await Promise.all(urls.map(async url => {
    const start = performance.now();
    try {
      await fetch(url, {
        mode: 'no-cors',
        cache: 'no-store',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(5000)
      });
      return performance.now() - start;
    } catch {
      return null;
    }
  }));
  const comparable = timings.every(Number.isFinite);
  const avg = comparable ? Math.round(timings.reduce((sum, ms) => sum + ms, 0) / timings.length) : null;
  return { avg };
}

// ======== Report ========
function refreshReport() {
  const legacyPlaceholders = ['Phase 1 — Clean & Clear', 'Clean & Clear', 'Phase 2 — Performance Boost', 'Performance Boost', 'Phase 3 — Final Sweep', 'Final Sweep'];
  const phases = JSON.parse(localStorage.getItem('pctg_completed_phases') || '[]')
    .filter(phase => !legacyPlaceholders.includes(phase));
  const list = document.getElementById('report-phases-list');
  if (list) {
    list.replaceChildren();
    for (const phase of phases.length ? phases : ['None yet. Run a tool to record it here.']) {
      const row = document.createElement('div');
      row.textContent = phase;
      list.appendChild(row);
    }
  }
  if (!document.getElementById('report-disk').textContent || document.getElementById('report-disk').textContent === '--') document.getElementById('report-disk').textContent = 'Not measured yet';
  const log = document.getElementById('log');
  const changes = log ? log.textContent.split('\n').filter(l => l.includes('\u2714') || l.includes('>') || l.includes('complete')).slice(-20) : [];
  const changelog = document.getElementById('report-changelog');
  changelog.replaceChildren();
  for (const change of changes.length ? changes : ['No changes recorded yet.']) {
    const row = document.createElement('div');
    row.textContent = change.trim();
    changelog.appendChild(row);
  }
  const reportSection = document.getElementById('report-section');
  if (reportSection) reportSection.style.display = 'block';
}

// ======== Keyboard shortcuts ========
document.addEventListener('keydown', (e) => {
  if (demoMode || !activeTier) return;
  if (e.ctrlKey && e.shiftKey && e.key === 'R') {
    startBaseline();
  }
  if (e.ctrlKey && e.shiftKey && e.key === 'U' && !measurementBusy) {
    window.location.reload();
  }
});

// ======== Init ========
setupToggleSwitches();
setupGameSettings();

if (typeof THREE !== 'undefined') {
  initIntro();
} else {
  document.getElementById('intro-3d-webgl').style.display = 'none';
  window.addEventListener('DOMContentLoaded', () => {
    checkLicense();
    initOptimizer();
    initBenchmarks();
    refreshStats();
    refreshReport();
    setInterval(refreshStats, 2000);
  });
}
