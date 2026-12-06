const LEVELS = window.LUMALineLevels;
const getLevelLength = window.LUMALineGetLevelLength;
const SKINS = [
  { id: "mint", name: "Harbor Mint", cost: 0, color: "#86f5df", description: "Mica's original sea-glass signal." },
  { id: "solar", name: "Solar Flare", cost: 6, color: "#ffc472", description: "A warm streak through the midnight city." },
  { id: "orchid", name: "Glass Orchid", cost: 12, color: "#c5a5ff", description: "Soft violet light from the overgrown district." },
  { id: "ion", name: "Ion Pulse", cost: 18, color: "#79eaff", description: "A bright charge from the high-voltage grid." }
];

(() => {
  const canvas = document.querySelector("#game");
  const ctx = canvas.getContext("2d");
  const overlay = document.querySelector("#game-overlay");
  const overlayTitle = document.querySelector("#overlay-title");
  const overlayText = document.querySelector("#overlay-text");
  const startButton = document.querySelector("#start-button");
  const pauseButton = document.querySelector("#pause-button");
  const soundButton = document.querySelector("#sound-button");
  const shopButton = document.querySelector("#shop-button");
  const fullscreenButton = document.querySelector("#fullscreen-button");
  const shopDialog = document.querySelector("#shop-dialog");
  const shopCloseButton = document.querySelector("#shop-close");
  const skinGrid = document.querySelector("#skin-grid");
  const currencyCountLabel = document.querySelector("#currency-count");
  const progressBar = document.querySelector("#progress-fill");
  const progressText = document.querySelector("#progress-text");
  const beatIndicator = document.querySelector("#beat-indicator");
  const levelIndexLabel = document.querySelector("#level-index");
  const levelTitle = document.querySelector("#level-title");
  const levelSubtitle = document.querySelector("#level-subtitle");
  const bpmValue = document.querySelector("#bpm-value");
  const heroLevelTag = document.querySelector("#hero-level-tag");
  const heroBpmValue = document.querySelector("#hero-bpm-value");
  const echoCountLabel = document.querySelector("#echo-count");
  const levelSelect = document.querySelector("#level-select");
  const saveStatus = document.querySelector("#save-status");
  const width = canvas.width;
  const height = canvas.height;
  const groundY = 420;
  const playerX = 174;
  const playerSize = 42;
  const playerHitboxSize = 32;
  let state = "menu";
  let selectedLevelIndex = 0;
  let activeLevel = LEVELS[selectedLevelIndex];
  let previousFrame = 0;
  let elapsed = 0;
  let distance = 0;
  let playerY = groundY - playerSize;
  let velocityY = 0;
  let coyoteTimer = 0;
  let jumpBuffer = 0;
  let resonanceTimer = 0;
  let pulse = 0;
  let echoCount = 0;
  let collectedEchoes = new Set();
  let audioContext = null;
  let audioEnabled = false;
  let lastBeat = -1;
  let particles = [];
  let saveData = {
    unlocked: 1,
    cleared: [],
    sound: false,
    bestEcho: {},
    bestProgress: {},
    selected: 0,
    currency: 0,
    ownedSkins: ["mint"],
    selectedSkin: "mint"
  };
  let saveAvailable = true;

  const beatDuration = () => 60 / activeLevel.bpm;
  const palette = () => activeLevel.palette;
  const selectedSkin = () => SKINS.find((skin) => skin.id === saveData.selectedSkin) || SKINS[0];

  function loadSave() {
    try {
      const saved = localStorage.getItem("luma-line-save");
      if (!saved) return;
      const parsed = JSON.parse(saved);
      if (!parsed || typeof parsed !== "object") throw new Error("Save data has an invalid shape.");
      const unlocked = Math.max(1, Math.min(LEVELS.length, Math.floor(Number(parsed.unlocked) || 1)));
      const ownedSkins = Array.isArray(parsed.ownedSkins)
        ? Array.from(new Set(["mint", ...parsed.ownedSkins.filter((id) => SKINS.some((skin) => skin.id === id))]))
        : ["mint"];
      const cleared = Array.isArray(parsed.cleared)
        ? parsed.cleared.filter((index) => Number.isInteger(index) && index >= 0 && index < LEVELS.length)
        : [];
      const bestProgress = {};
      if (parsed.bestProgress && typeof parsed.bestProgress === "object") {
        Object.entries(parsed.bestProgress).forEach(([index, progress]) => {
          const levelIndex = Number(index);
          const value = Number(progress);
          if (Number.isInteger(levelIndex) && levelIndex >= 0 && levelIndex < LEVELS.length && Number.isFinite(value)) {
            bestProgress[levelIndex] = Math.max(0, Math.min(100, Math.floor(value)));
          }
        });
      }
      cleared.forEach((index) => {
        bestProgress[index] = Math.max(bestProgress[index] || 0, 100);
      });
      saveData = {
        unlocked,
        cleared,
        sound: parsed.sound === true,
        bestEcho: parsed.bestEcho && typeof parsed.bestEcho === "object" ? parsed.bestEcho : {},
        bestProgress,
        selected: Math.max(0, Math.min(Math.floor(Number(parsed.selected) || 0), unlocked - 1)),
        currency: Math.max(0, Math.min(9999999, Math.floor(Number(parsed.currency) || 0))),
        ownedSkins,
        selectedSkin: ownedSkins.includes(parsed.selectedSkin) ? parsed.selectedSkin : "mint"
      };
    } catch (error) {
      saveAvailable = false;
      saveStatus.textContent = "SAVE UNAVAILABLE — PROGRESS WON'T PERSIST";
      console.error("Could not load LUMA//LINE progress:", error);
    }
  }

  function persistSave() {
    if (!saveAvailable) return;
    try {
      localStorage.setItem("luma-line-save", JSON.stringify(saveData));
      saveStatus.textContent = "PROGRESS SAVES ON THIS DEVICE";
    } catch (error) {
      saveAvailable = false;
      saveStatus.textContent = "SAVE FAILED — PROGRESS WON'T PERSIST";
      console.error("Could not save LUMA//LINE progress:", error);
    }
  }

  function updateLevelDisplay() {
    activeLevel = LEVELS[selectedLevelIndex];
    levelIndexLabel.textContent = String(selectedLevelIndex + 1).padStart(2, "0");
    levelTitle.textContent = activeLevel.name.toUpperCase();
    levelSubtitle.textContent = activeLevel.subtitle.toUpperCase();
    bpmValue.textContent = String(activeLevel.bpm);
    heroLevelTag.textContent = `${String(selectedLevelIndex + 1).padStart(2, "0")} / ${activeLevel.name.toUpperCase()}`;
    heroBpmValue.textContent = String(activeLevel.bpm);
    updateProgress();
    renderLevelPicker();
  }

  function updateCurrencyDisplay() {
    currencyCountLabel.textContent = saveData.currency.toLocaleString();
  }

  function renderShop() {
    skinGrid.replaceChildren();
    SKINS.forEach((skin) => {
      const owned = saveData.ownedSkins.includes(skin.id);
      const equipped = saveData.selectedSkin === skin.id;
      const card = document.createElement("article");
      card.className = `skin-card${equipped ? " equipped" : ""}`;

      const preview = document.createElement("div");
      preview.className = "skin-preview";
      preview.style.setProperty("--skin-color", skin.color);
      const sprite = document.createElement("i");
      preview.append(sprite);

      const title = document.createElement("h3");
      title.textContent = skin.name;
      const description = document.createElement("p");
      description.textContent = skin.description;
      const action = document.createElement("button");
      action.className = "skin-action";
      action.type = "button";
      action.disabled = equipped || (!owned && saveData.currency < skin.cost);
      action.textContent = equipped ? "EQUIPPED" : owned ? "EQUIP SKIN" : `BUY  ◇ ${skin.cost}`;
      action.addEventListener("click", () => purchaseOrEquipSkin(skin));

      card.append(preview, title, description, action);
      skinGrid.append(card);
    });
  }

  function purchaseOrEquipSkin(skin) {
    if (saveData.ownedSkins.includes(skin.id)) {
      saveData.selectedSkin = skin.id;
    } else {
      if (saveData.currency < skin.cost) return;
      saveData.currency -= skin.cost;
      saveData.ownedSkins.push(skin.id);
      saveData.selectedSkin = skin.id;
    }
    persistSave();
    updateCurrencyDisplay();
    renderShop();
  }

  function renderLevelPicker() {
    levelSelect.replaceChildren();
    const inRun = state === "playing" || state === "paused";
    LEVELS.forEach((level, index) => {
      const button = document.createElement("button");
      const unlocked = index < saveData.unlocked;
      const cleared = saveData.cleared.includes(index);
      button.className = `district-option${index === selectedLevelIndex ? " selected" : ""}${cleared ? " cleared" : ""}`;
      button.type = "button";
      button.disabled = !unlocked || inRun;
      button.setAttribute("aria-pressed", String(index === selectedLevelIndex));
      button.setAttribute("aria-label", `${level.name}${unlocked ? "" : ", locked"}`);
      const bestProgress = saveData.bestProgress[index] || 0;
      const stateLabel = !unlocked
        ? "LOCKED"
        : inRun && index === selectedLevelIndex
          ? "IN RUN"
          : cleared
            ? `BEST ${bestProgress || 100}%`
            : bestProgress > 0
              ? `BEST ${bestProgress}%`
              : "PLAY";
      button.innerHTML = `<span class="district-number">${String(index + 1).padStart(2, "0")}</span><span class="district-option-copy"><strong>${level.name}</strong><small>${level.bpm} BPM · ${unlocked ? level.subtitle : "CLEAR THE PREVIOUS DISTRICT"}</small></span><span class="district-state">${stateLabel}</span>`;
      button.addEventListener("click", () => selectLevel(index));
      levelSelect.append(button);
    });
  }

  function selectLevel(index) {
    if (index >= saveData.unlocked || state === "playing" || state === "paused") return;
    selectedLevelIndex = index;
    saveData.selected = index;
    distance = 0;
    echoCount = 0;
    collectedEchoes.clear();
    echoCountLabel.textContent = "00";
    persistSave();
    updateLevelDisplay();
  }

  function drawBackground() {
    const colors = palette();
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, colors.skyTop);
    sky.addColorStop(0.58, colors.skyMid);
    sky.addColorStop(1, colors.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.globalAlpha = 0.12 + pulse * 0.08;
    ctx.fillStyle = colors.accent;
    ctx.beginPath();
    ctx.arc(730, 160, 110 + pulse * 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    for (let i = 0; i < 50; i += 1) {
      ctx.globalAlpha = 0.18 + ((i * 13) % 7) * 0.055;
      ctx.fillStyle = i % 4 === 0 ? colors.blockEdge : colors.star;
      ctx.fillRect((i * 197 + 38) % width, 28 + ((i * 83) % 252), i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1);
    }
    ctx.globalAlpha = 1;

    for (let layer = 0; layer < 3; layer += 1) {
      const base = 332 + layer * 24;
      const parallax = distance * (0.12 + layer * 0.16);
      const buildingWidth = 122;
      const offset = -((parallax % buildingWidth) + buildingWidth) % buildingWidth;
      for (let i = -1; i < 10; i += 1) {
        const index = Math.floor((i * buildingWidth + parallax) / buildingWidth);
        const buildingHeight = 28 + Math.abs((index * 47 + layer * 29) % 90);
        const x = i * buildingWidth + offset;
        ctx.fillStyle = colors.skyline[layer];
        ctx.fillRect(x, base - buildingHeight, buildingWidth - 8, buildingHeight + 88);
        ctx.fillStyle = `${colors.accent}22`;
        for (let wy = base - buildingHeight + 14; wy < base; wy += 20) {
          ctx.fillRect(x + 12, wy, 3, 5);
          ctx.fillRect(x + 30, wy, 3, 5);
        }
      }
    }
  }

  function drawPlayer() {
    const x = playerX;
    const y = playerY;
    const skin = selectedSkin();
    ctx.save();
    ctx.translate(x + playerSize / 2, y + playerSize / 2);
    ctx.rotate(playerRotation());
    ctx.shadowColor = resonanceTimer > 0 ? "#fff0a5" : skin.color;
    ctx.shadowBlur = resonanceTimer > 0 ? 28 : 15;
    ctx.fillStyle = resonanceTimer > 0 ? "#fff0a5" : skin.color;
    ctx.strokeStyle = ctx.fillStyle;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2;
    ctx.strokeRect(-20, -20, 40, 40);
    ctx.globalAlpha = 1;
    ctx.fillRect(-playerHitboxSize / 2, -playerHitboxSize / 2, playerHitboxSize, playerHitboxSize);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#142238";
    ctx.fillRect(-10, -7, 5, 6);
    ctx.fillRect(6, -7, 5, 6);
    ctx.fillRect(-7, 8, 15, 3);
    ctx.restore();

    if (resonanceTimer > 0) {
      ctx.globalAlpha = Math.min(0.65, resonanceTimer * 0.7);
      ctx.strokeStyle = "#fff0a5";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + playerSize / 2, y + playerSize / 2, 34 + (0.8 - resonanceTimer) * 46, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    if (state === "playing" && Math.abs(velocityY) > 20) {
      for (let i = 1; i <= 3; i += 1) {
        ctx.globalAlpha = 0.16 / i;
        ctx.fillStyle = resonanceTimer > 0 ? "#fff0a5" : skin.color;
        ctx.fillRect(x - i * 12, y + 10 + i * 4, 10, 20);
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawParticles() {
    particles.forEach((particle) => {
      ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      ctx.fillStyle = particle.color;
      ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
    });
    ctx.globalAlpha = 1;
  }

  function drawWorld() {
    const colors = palette();
    drawBackground();
    ctx.fillStyle = colors.ground;
    ctx.fillRect(0, groundY, width, height - groundY);
    ctx.fillStyle = colors.accent;
    ctx.fillRect(0, groundY, width, 3);
    ctx.globalAlpha = 0.22;
    ctx.fillRect(0, groundY + 3, width, 16);
    ctx.globalAlpha = 1;

    const stripeOffset = (distance * 0.75) % 80;
    ctx.fillStyle = `${colors.accent}33`;
    for (let x = -stripeOffset; x < width; x += 80) ctx.fillRect(x, groundY + 36, 34, 2);

    activeLevel.echoes.forEach((echo, index) => {
      if (collectedEchoes.has(index)) return;
      const x = playerX + echo.x - distance;
      if (x < -40 || x > width + 40) return;
      const bob = Math.sin(elapsed * 4 + index) * 5;
      ctx.save();
      ctx.translate(x, echo.y + bob);
      ctx.rotate(Math.PI / 4);
      ctx.shadowColor = colors.accent;
      ctx.shadowBlur = 17;
      ctx.fillStyle = colors.accent;
      ctx.fillRect(-7, -7, 14, 14);
      ctx.restore();
    });

    activeLevel.obstacles.forEach((obstacle) => {
      const x = playerX + obstacle.x - distance;
      if (x < -100 || x > width + 100) return;
      if (obstacle.type === "spike" || obstacle.type === "shard") {
        const spikeWidth = obstacle.width || 48;
        for (let sx = x; sx < x + spikeWidth; sx += 48) {
          ctx.beginPath();
          ctx.moveTo(sx, groundY);
          ctx.lineTo(sx + 24, groundY - (obstacle.type === "shard" ? 58 : 48));
          ctx.lineTo(sx + 48, groundY);
          ctx.closePath();
          ctx.fillStyle = colors.hazard;
          ctx.fill();
          ctx.strokeStyle = colors.hazardEdge;
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = "rgba(255,255,255,0.2)";
          ctx.fillRect(sx + 23, groundY - 35, 2, 20);
        }
      } else if (obstacle.type === "drone") {
        const droneY = groundY - 142 + Math.sin(elapsed * 2.2 + obstacle.x) * 12;
        ctx.save();
        ctx.shadowColor = colors.hazard;
        ctx.shadowBlur = 15;
        ctx.fillStyle = colors.hazard;
        ctx.beginPath();
        ctx.arc(x + 20, droneY, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = colors.ground;
        ctx.fillRect(x + 14, droneY - 3, 4, 4);
        ctx.fillRect(x + 23, droneY - 3, 4, 4);
        ctx.strokeStyle = colors.hazardEdge;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 6, droneY - 20);
        ctx.lineTo(x + 34, droneY - 20);
        ctx.stroke();
        ctx.restore();
      } else {
        const obstacleHeight = obstacle.type === "gate" ? 72 : 54;
        const obstacleWidth = obstacle.type === "gate" ? 34 : 46;
        ctx.fillStyle = colors.block;
        ctx.fillRect(x, groundY - obstacleHeight, obstacleWidth, obstacleHeight);
        ctx.strokeStyle = colors.blockEdge;
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, groundY - obstacleHeight + 1, obstacleWidth - 2, obstacleHeight - 2);
        ctx.fillStyle = colors.ground;
        ctx.fillRect(x + 9, groundY - obstacleHeight + 12, 5, 5);
        ctx.fillRect(x + obstacleWidth - 15, groundY - obstacleHeight + 12, 5, 5);
        if (obstacle.type === "gate") {
          ctx.globalAlpha = 0.45;
          ctx.fillStyle = colors.accent;
          ctx.fillRect(x + obstacleWidth / 2 - 1, groundY - obstacleHeight + 25, 2, obstacleHeight - 35);
          ctx.globalAlpha = 1;
        }
      }
    });

    ctx.globalAlpha = 0.2 + pulse * 0.22;
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(playerX + 250, groundY - 8, 14 + pulse * 23, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    drawPlayer();
    drawParticles();
  }

  function addJumpParticles(color) {
    for (let i = 0; i < 12; i += 1) {
      particles.push({
        x: playerX + 14 + Math.random() * 22,
        y: playerY + 20 + Math.random() * 18,
        vx: -50 - Math.random() * 130,
        vy: -100 + Math.random() * 200,
        size: 2 + Math.random() * 4,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        color
      });
    }
  }

  function updateParticles(delta) {
    particles = particles.filter((particle) => particle.life > 0);
    particles.forEach((particle) => {
      particle.x += particle.vx * delta;
      particle.y += particle.vy * delta;
      particle.life -= delta;
    });
  }

  function isBeatWindow() {
    const duration = beatDuration();
    const phase = ((elapsed % duration) + duration) % duration;
    return Math.min(phase, duration - phase) <= 0.12;
  }

  function jump() {
    if (state !== "playing") return;
    jumpBuffer = 0.14;
    tryBufferedJump();
  }

  function tryBufferedJump() {
    if (jumpBuffer <= 0 || coyoteTimer <= 0 || state !== "playing") return;
    const onBeat = isBeatWindow();
    velocityY = onBeat ? -770 : -650;
    coyoteTimer = 0;
    jumpBuffer = 0;
    resonanceTimer = onBeat ? 0.8 : 0;
    addJumpParticles(onBeat ? "#fff0a5" : selectedSkin().color);
    if (audioEnabled) playTone(onBeat ? 880 : 440, onBeat ? 0.2 : 0.08, onBeat ? 0.07 : 0.035);
    if (onBeat) pulse = 1;
  }

  function startGame() {
    if (audioEnabled && !audioContext) {
      initializeAudio().catch(handleAudioError);
    }
    state = "playing";
    elapsed = 0;
    distance = 0;
    playerY = groundY - playerSize;
    velocityY = 0;
    coyoteTimer = 0.14;
    jumpBuffer = 0;
    particles = [];
    resonanceTimer = 0;
    echoCount = 0;
    collectedEchoes = new Set();
    echoCountLabel.textContent = "00";
    lastBeat = -1;
    overlay.classList.add("hidden");
    canvas.focus({ preventScroll: true });
    renderLevelPicker();
    pauseButton.textContent = "Pause";
    pauseButton.setAttribute("aria-label", "Pause game");
    updateProgress();
  }

  function showOverlay(title, text, label) {
    overlayTitle.textContent = title;
    overlayText.textContent = text;
    startButton.textContent = label;
    overlay.classList.remove("hidden");
  }

  function resumeGame() {
    state = "playing";
    overlay.classList.add("hidden");
    renderLevelPicker();
    pauseButton.textContent = "Pause";
    pauseButton.setAttribute("aria-label", "Pause game");
  }

  function pauseGame() {
    if (state === "playing") {
      recordBestProgress();
      persistSave();
      state = "paused";
      showOverlay("Signal held", "Take a breath. Your run is right where you left it.", "Resume run");
      renderLevelPicker();
      pauseButton.textContent = "Resume";
      pauseButton.setAttribute("aria-label", "Resume game");
    } else if (state === "paused") {
      resumeGame();
    }
  }

  function crash() {
    recordBestProgress();
    persistSave();
    state = "crashed";
    renderLevelPicker();
    if (audioEnabled) playTone(110, 0.22, 0.06);
    showOverlay("Signal dropped", "The city is still humming. Find the beat and try again.", "Retry level");
  }

  function completeLevel() {
    recordBestProgress();
    state = "complete";
    if (!saveData.cleared.includes(selectedLevelIndex)) saveData.cleared.push(selectedLevelIndex);
    saveData.bestEcho[selectedLevelIndex] = Math.max(Number(saveData.bestEcho[selectedLevelIndex]) || 0, echoCount);
    saveData.unlocked = Math.max(saveData.unlocked, Math.min(LEVELS.length, selectedLevelIndex + 2));
    const hasNext = selectedLevelIndex + 1 < LEVELS.length;
    if (hasNext) selectedLevelIndex += 1;
    saveData.selected = selectedLevelIndex;
    persistSave();
    updateLevelDisplay();
    showOverlay(
      "Signal restored",
      hasNext ? `${activeLevel.name} is unlocked. The city is coming back online.` : `All ${LEVELS.length} districts are singing again. The city is yours.`,
      hasNext ? `Enter ${activeLevel.name}` : "Run it again"
    );
  }

  function playerRotation() {
    return state === "playing" ? elapsed * 2.4 : 0.15;
  }

  function rectanglePolygon(x, y, width, height) {
    return [
      { x, y },
      { x: x + width, y },
      { x: x + width, y: y + height },
      { x, y: y + height }
    ];
  }

  function playerCollisionPolygon() {
    const centerX = playerX + playerSize / 2;
    const centerY = playerY + playerSize / 2;
    const halfSize = playerHitboxSize / 2;
    const cosine = Math.cos(playerRotation());
    const sine = Math.sin(playerRotation());
    return [
      { x: -halfSize, y: -halfSize },
      { x: halfSize, y: -halfSize },
      { x: halfSize, y: halfSize },
      { x: -halfSize, y: halfSize }
    ].map((point) => ({
      x: centerX + point.x * cosine - point.y * sine,
      y: centerY + point.x * sine + point.y * cosine
    }));
  }

  function polygonsIntersect(first, second) {
    const polygons = [first, second];
    for (const polygon of polygons) {
      for (let index = 0; index < polygon.length; index += 1) {
        const start = polygon[index];
        const end = polygon[(index + 1) % polygon.length];
        const axisX = end.y - start.y;
        const axisY = start.x - end.x;
        const firstProjection = first.map((point) => point.x * axisX + point.y * axisY);
        const secondProjection = second.map((point) => point.x * axisX + point.y * axisY);
        if (Math.max(...firstProjection) <= Math.min(...secondProjection)
          || Math.max(...secondProjection) <= Math.min(...firstProjection)) return false;
      }
    }
    return true;
  }

  function circleIntersectsPlayer(centerX, centerY, radius) {
    const playerCenterX = playerX + playerSize / 2;
    const playerCenterY = playerY + playerSize / 2;
    const cosine = Math.cos(playerRotation());
    const sine = Math.sin(playerRotation());
    const offsetX = centerX - playerCenterX;
    const offsetY = centerY - playerCenterY;
    const localX = offsetX * cosine + offsetY * sine;
    const localY = -offsetX * sine + offsetY * cosine;
    const halfSize = playerHitboxSize / 2;
    const dx = localX - Math.max(-halfSize, Math.min(localX, halfSize));
    const dy = localY - Math.max(-halfSize, Math.min(localY, halfSize));
    return dx * dx + dy * dy < radius * radius;
  }

  function checkCollision() {
    const playerPolygon = playerCollisionPolygon();
    for (const obstacle of activeLevel.obstacles) {
      const x = playerX + obstacle.x - distance;
      if (obstacle.type === "spike" || obstacle.type === "shard") {
        const obstacleWidth = obstacle.width || 48;
        const spikeHeight = obstacle.type === "shard" ? 58 : 48;
        for (let offset = 0; offset < obstacleWidth; offset += 48) {
          const baseX = x + offset;
          const triangle = [
            { x: baseX, y: groundY },
            { x: baseX + 24, y: groundY - spikeHeight },
            { x: baseX + 48, y: groundY }
          ];
          if (polygonsIntersect(playerPolygon, triangle)) {
            crash();
            return;
          }
        }
      } else if (obstacle.type === "drone") {
        const droneY = groundY - 142 + Math.sin(elapsed * 2.2 + obstacle.x) * 12;
        if (circleIntersectsPlayer(x + 20, droneY, 16)) {
          crash();
          return;
        }
      } else {
        const obstacleHeight = obstacle.type === "gate" ? 72 : 54;
        const obstacleWidth = obstacle.type === "gate" ? 34 : 46;
        if (polygonsIntersect(playerPolygon, rectanglePolygon(x, groundY - obstacleHeight, obstacleWidth, obstacleHeight))) {
          crash();
          return;
        }
      }
    }

    activeLevel.echoes.forEach((echo, index) => {
      if (collectedEchoes.has(index)) return;
      const x = playerX + echo.x - distance;
      const y = echo.y + Math.sin(elapsed * 4 + index) * 5;
      const dx = playerX + playerSize / 2 - x;
      const dy = playerY + playerSize / 2 - y;
      if (dx * dx + dy * dy < 30 * 30) {
        collectedEchoes.add(index);
        echoCount += 1;
        saveData.currency = Math.min(9999999, saveData.currency + 1);
        echoCountLabel.textContent = String(echoCount).padStart(2, "0");
        updateCurrencyDisplay();
        persistSave();
        addJumpParticles(palette().accent);
        if (audioEnabled) playTone(1046, 0.12, 0.05);
      }
    });
  }

  function updateProgress() {
    const progress = Math.min(100, Math.floor((distance / getLevelLength(activeLevel)) * 100));
    progressBar.style.width = `${progress}%`;
    progressText.textContent = `${String(progress).padStart(2, "0")}%`;
  }

  function recordBestProgress() {
    const progress = Math.min(100, Math.floor((distance / getLevelLength(activeLevel)) * 100));
    saveData.bestProgress[selectedLevelIndex] = Math.max(saveData.bestProgress[selectedLevelIndex] || 0, progress);
  }

  function playTone(frequency, duration, volume) {
    if (!audioContext || !audioEnabled) return;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const now = audioContext.currentTime;
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
  }

  function playBeat(time) {
    if (!audioEnabled || !audioContext) return;
    const beat = Math.floor(elapsed / beatDuration());
    if (beat === lastBeat) return;
    lastBeat = beat;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = beat % 4 === 0 ? activeLevel.bpm * 2 : activeLevel.bpm * 1.5;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.045, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.12);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(time);
    oscillator.stop(time + 0.13);
  }

  async function initializeAudio() {
    if (!audioContext) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) throw new Error("Web Audio is not supported in this browser.");
      audioContext = new AudioContextClass();
    }
    if (audioContext.state === "suspended") await audioContext.resume();
  }

  function handleAudioError(error) {
    audioEnabled = false;
    saveData.sound = false;
    soundButton.textContent = "Sound unavailable";
    soundButton.setAttribute("aria-pressed", "false");
    soundButton.disabled = true;
    persistSave();
    saveStatus.textContent = "AUDIO COULD NOT START";
    console.error("Could not start LUMA//LINE audio:", error);
  }

  async function toggleAudio() {
    if (!audioEnabled) {
      try {
        await initializeAudio();
      } catch (error) {
        handleAudioError(error);
        return;
      }
    }
    audioEnabled = !audioEnabled;
    saveData.sound = audioEnabled;
    persistSave();
    soundButton.textContent = audioEnabled ? "Sound on" : "Sound off";
    soundButton.setAttribute("aria-pressed", String(audioEnabled));
    if (!audioEnabled) lastBeat = -1;
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.querySelector(".game-shell").requestFullscreen();
    } catch (error) {
      saveStatus.textContent = "FULL SCREEN IS NOT AVAILABLE HERE";
      console.error("Could not change LUMA//LINE fullscreen mode:", error);
    }
  }

  function openShop() {
    if (state === "playing") pauseGame();
    renderShop();
    shopDialog.showModal();
  }

  function updateFullscreenButton() {
    const fullscreen = document.fullscreenElement !== null;
    fullscreenButton.textContent = fullscreen ? "Exit full screen" : "Full screen";
    fullscreenButton.setAttribute("aria-label", fullscreen ? "Exit full screen" : "Enter full screen");
  }

  function tick(timestamp) {
    const delta = Math.min((timestamp - (previousFrame || timestamp)) / 1000, 0.04);
    previousFrame = timestamp;

    if (state === "playing") {
      elapsed += delta;
      distance += activeLevel.speed * delta;
      const floor = groundY - playerSize;
      if (playerY >= floor - 1 && velocityY >= 0) {
        playerY = floor;
        velocityY = 0;
        coyoteTimer = 0.12;
      } else {
        coyoteTimer = Math.max(0, coyoteTimer - delta);
      }
      jumpBuffer = Math.max(0, jumpBuffer - delta);
      tryBufferedJump();
      velocityY += 1900 * delta;
      playerY = Math.min(floor, playerY + velocityY * delta);
      if (playerY >= floor) {
        playerY = floor;
        velocityY = 0;
      }
      resonanceTimer = Math.max(0, resonanceTimer - delta);
      pulse = Math.max(0, pulse - delta * 2.2);
      updateParticles(delta);
      checkCollision();
      updateProgress();
      playBeat(audioContext ? audioContext.currentTime : 0);
      if (distance >= getLevelLength(activeLevel) && state === "playing") completeLevel();
    } else {
      pulse = Math.max(0, pulse - delta * 1.4);
    }

    const duration = beatDuration();
    const phase = ((elapsed % duration) + duration) % duration;
    beatIndicator.classList.toggle("on-beat", phase < 0.12 || phase > duration - 0.12);
    drawWorld();
    requestAnimationFrame(tick);
  }

  startButton.addEventListener("click", () => {
    if (state === "paused") resumeGame();
    else startGame();
  });
  pauseButton.addEventListener("click", pauseGame);
  soundButton.addEventListener("click", toggleAudio);
  shopButton.addEventListener("click", openShop);
  shopCloseButton.addEventListener("click", () => shopDialog.close());
  shopDialog.addEventListener("click", (event) => {
    if (event.target === shopDialog) shopDialog.close();
  });
  fullscreenButton.addEventListener("click", toggleFullscreen);
  document.addEventListener("fullscreenchange", updateFullscreenButton);
  canvas.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    jump();
  });
  window.addEventListener("keydown", (event) => {
    if (shopDialog.open || (event.target instanceof Element && event.target.closest("button, a, input, select, textarea, [contenteditable='true']"))) return;
    if (["Space", "ArrowUp", "KeyW"].includes(event.code)) {
      event.preventDefault();
      if (!event.repeat) {
        if (state === "menu" || state === "crashed" || state === "complete") startGame();
        else jump();
      }
    } else if (event.code === "KeyP" || event.code === "Escape") {
      pauseGame();
    } else if (event.code === "KeyR") {
      startGame();
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state === "playing") pauseGame();
  });

  loadSave();
  selectedLevelIndex = Math.min(saveData.selected, saveData.unlocked - 1, LEVELS.length - 1);
  audioEnabled = saveData.sound;
  soundButton.textContent = audioEnabled ? "Sound on" : "Sound off";
  soundButton.setAttribute("aria-pressed", String(audioEnabled));
  updateCurrencyDisplay();
  updateLevelDisplay();
  updateProgress();
  requestAnimationFrame(tick);
})();