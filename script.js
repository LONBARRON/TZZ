(() => {
  const spinBtn = document.getElementById('spinBtn');
  const hint = document.getElementById('hint');
  const card = document.getElementById('card');
  const choiceImg = document.getElementById('choiceImg');
  const choiceLabel = document.getElementById('choiceLabel');

  const options = [
    { key: 'zaino',   label: 'ZAINO',   img: 'assets/zaino.svg',   className: '' },
    { key: 'trolley', label: 'TROLLEY', img: 'assets/trolley.svg', className: '' },
  ];

  // ------------------------
  // Vegas Slot Sounds (WebAudio)
  // ------------------------
  let audioCtx = null;
  let masterGain = null;

  function ensureAudio() {
    if (audioCtx) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    audioCtx = new Ctx();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.55;
    masterGain.connect(audioCtx.destination);
  }

  function now() { return audioCtx.currentTime; }

  function playClick() {
    // short "lever click": filtered noise + tiny sine pop
    ensureAudio();
    const t0 = now();

    // noise
    const bufferSize = audioCtx.sampleRate * 0.05;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);

    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;

    const hp = audioCtx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1200, t0);

    const g = audioCtx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.28, t0 + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.045);

    noise.connect(hp).connect(g).connect(masterGain);
    noise.start(t0);
    noise.stop(t0 + 0.06);

    // pop
    const osc = audioCtx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(180, t0);

    const g2 = audioCtx.createGain();
    g2.gain.setValueAtTime(0.0001, t0);
    g2.gain.exponentialRampToValueAtTime(0.18, t0 + 0.003);
    g2.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.03);

    osc.connect(g2).connect(masterGain);
    osc.start(t0);
    osc.stop(t0 + 0.04);
  }

  function playTick(speed = 1) {
    // "reel tick": quick pitchy blip. speed>1 = faster/higher
    ensureAudio();
    const t0 = now();

    const osc = audioCtx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(900 * speed, t0);

    const g = audioCtx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.22, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.03);

    const bp = audioCtx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1200 * speed, t0);
    bp.Q.setValueAtTime(8, t0);

    osc.connect(bp).connect(g).connect(masterGain);
    osc.start(t0);
    osc.stop(t0 + 0.04);
  }

  function playDingWin() {
    // Classic "ding-ding-ding" chord with a sparkle tail
    ensureAudio();
    const t0 = now();

    const notes = [880, 1108.73, 1320]; // A5, C#6-ish, E6-ish
    notes.forEach((f, i) => {
      const osc = audioCtx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t0 + i * 0.035);

      const g = audioCtx.createGain();
      g.gain.setValueAtTime(0.0001, t0 + i * 0.035);
      g.gain.exponentialRampToValueAtTime(0.25, t0 + i * 0.035 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.035 + 0.35);

      osc.connect(g).connect(masterGain);
      osc.start(t0 + i * 0.035);
      osc.stop(t0 + i * 0.035 + 0.4);
    });

    // sparkle noise tail
    const bufferSize = audioCtx.sampleRate * 0.25;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2);

    const noise = audioCtx.createBufferSource();
    noise.buffer = buffer;

    const hp = audioCtx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2500, t0);

    const g = audioCtx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.16, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);

    noise.connect(hp).connect(g).connect(masterGain);
    noise.start(t0);
    noise.stop(t0 + 0.3);
  }

  // ------------------------
  // Slot animation logic
  // ------------------------
  let spinning = false;

  function setChoice(opt) {
    choiceImg.src = opt.img;
    choiceImg.alt = opt.label;
    choiceLabel.textContent = opt.label;
  }

  async function spin() {
    if (spinning) return;
    spinning = true;

    // Required for mobile autoplay policies: create/resume audio on user gesture
    ensureAudio();
    if (audioCtx.state === 'suspended') {
      try { await audioCtx.resume(); } catch (_) {}
    }

    playClick();
    hint.textContent = "";
    spinBtn.disabled = true;

    // Decide final result 50/50
    const finalIndex = Math.random() < 0.5 ? 0 : 1;

    // Phase 1: fast alternation
    let i = 0;
    let delay = 60; // ms
    let ticks = 0;

    const totalFlips = 40 + Math.floor(Math.random() * 14); // 40–53
    const slowStart = Math.floor(totalFlips * 0.65);

    while (ticks < totalFlips) {
      const opt = options[i % 2];
      setChoice(opt);

      // Sound tick: higher at start, lower when slowing
      const speed = Math.max(0.7, 1.7 - (ticks / totalFlips));
      playTick(speed);

      // tiny card "bounce"
      card.classList.remove('pop');
      // force reflow
      void card.offsetWidth;
      card.classList.add('pop');

      // slow down after slowStart
      if (ticks >= slowStart) {
        delay = Math.min(260, delay + 18 + Math.floor(Math.random() * 8));
      } else {
        delay = Math.max(45, delay - 1);
      }

      await new Promise(r => setTimeout(r, delay));
      i++;
      ticks++;
    }

    // Land on final
    setChoice(options[finalIndex]);
    playDingWin();
    hint.textContent = (finalIndex === 0)
      ? "RISULTATO: ZAINO 😈"
      : "RISULTATO: TROLLEY 🧳";

    spinBtn.disabled = false;
    spinning = false;
  }

  spinBtn.addEventListener('click', spin);

  // initial
  setChoice(options[0]);
})();
