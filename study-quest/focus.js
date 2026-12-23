// The focus timer: study for a while, then take a short break.
// It keeps running while you use flashcards, the quiz and boss battles.
// This file uses helpers from app.js and trophies.js.

// ---------- Settings you can change ----------

const FOCUS_MINUTES = 15;
const BREAK_MINUTES = 5;
const FOCUS_XP = 50; // bonus for finishing a focus session

// ---------- Things the timer remembers ----------

// sessionStorage is like localStorage, but the browser forgets it when you close
// the tab. So the timer survives a refresh, but doesn't run while you're gone.
const FOCUS_KEY = "studyQuestFocus";

// null means the timer is off. When it's on, it looks like this:
//   { phase: "focus" or "break", endTime: a time, pausedLeft: null or milliseconds }
let focus = loadFocus();
let focusSound = null; // makes the chime

function loadFocus() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(FOCUS_KEY));
    const isGood = saved && ["focus", "break"].includes(saved.phase) && Number.isFinite(saved.endTime);
    return isGood ? saved : null;
  } catch {
    return null;
  }
}

// Changes the timer, saves it, and shows the new time
function setFocus(newFocus) {
  focus = newFocus;
  try {
    sessionStorage.setItem(FOCUS_KEY, JSON.stringify(focus));
  } catch {
    // Saving is blocked, so the timer just won't survive a refresh
  }
  updateFocusDisplay();
}

// ---------- Starting, pausing and stopping ----------

function startPhase(phase) {
  getSoundReady();
  const minutes = phase === "focus" ? FOCUS_MINUTES : BREAK_MINUTES;
  setFocus({ phase: phase, endTime: Date.now() + minutes * 60 * 1000, pausedLeft: null });
}

// Pauses the timer, or carries on if it's already paused
function togglePause() {
  if (focus.pausedLeft === null) {
    setFocus({ ...focus, pausedLeft: getTimeLeft() });
  } else {
    setFocus({ ...focus, endTime: Date.now() + focus.pausedLeft, pausedLeft: null });
  }
}

function stopFocus() {
  setFocus(null);
}

// Milliseconds left. Using the end time keeps it exact, even in a hidden tab.
function getTimeLeft() {
  if (focus.pausedLeft !== null) {
    return focus.pausedLeft;
  }
  return Math.max(0, focus.endTime - Date.now());
}

// Runs a few times a second
function tickFocus() {
  if (focus === null) {
    return;
  }
  if (getTimeLeft() > 0) {
    updateFocusDisplay();
  } else if (focus.phase === "focus") {
    finishFocus();
  } else {
    finishBreak();
  }
}

// ---------- Finishing ----------

function finishFocus() {
  stopFocus();
  playChime();
  addToXp(FOCUS_XP);
  saveProgress();
  updateStatsBar();
  showFocusPopup({
    picture: "🎯",
    title: "Focus session done!",
    message: `You earned ${FOCUS_XP} bonus XP. Now rest your eyes and stretch.`,
    button: `Start my ${BREAK_MINUTES}-minute break`,
    nextPhase: "break"
  });
}

function finishBreak() {
  stopFocus();
  playChime();
  showFocusPopup({
    picture: "☕",
    title: "Break's over!",
    message: "Ready for another focus session?",
    button: `Focus for ${FOCUS_MINUTES} minutes`,
    nextPhase: "focus"
  });
}

// queuePopup is in trophies.js. It waits for a good moment to show this.
function showFocusPopup({ picture, title, message, button, nextPhase }) {
  queuePopup(() => {
    find("focus-picture").textContent = picture;
    find("focus-title").textContent = title;
    find("focus-message").textContent = message;
    find("focus-next").textContent = button;
    find("focus-next").onclick = () => {
      startPhase(nextPhase);
      find("focus-popup").close();
    };
    find("focus-confetti").replaceChildren(); // no confetti after a break
    if (nextPhase === "break") {
      makeConfetti("focus-confetti");
    }
    find("focus-popup").showModal();
  });
}

// ---------- The chime ----------

// Browsers only allow sound after a click, so this runs when you press Start
function getSoundReady() {
  const AudioMaker = window.AudioContext || window.webkitAudioContext;
  if (AudioMaker && !focusSound) {
    focusSound = new AudioMaker();
  }
}

// Three soft notes going up
function playChime() {
  if (!focusSound) {
    return;
  }
  [523, 659, 784].forEach((pitch, i) => {
    const start = focusSound.currentTime + i * 0.22;
    const note = focusSound.createOscillator();
    const volume = focusSound.createGain();
    note.frequency.value = pitch;
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(0.15, start + 0.03);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.8);
    note.connect(volume).connect(focusSound.destination);
    note.start(start);
    note.stop(start + 0.8);
  });
}

// ---------- Showing the time ----------

// Turns milliseconds into minutes and seconds, like "14:05"
function makeClockText(milliseconds) {
  const seconds = Math.ceil(milliseconds / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function updateFocusDisplay() {
  const isOn = focus !== null;
  const isBreak = isOn && focus.phase === "break";
  const isPaused = isOn && focus.pausedLeft !== null;
  const minutes = isBreak ? BREAK_MINUTES : FOCUS_MINUTES;
  const timeLeft = isOn ? getTimeLeft() : minutes * 60 * 1000;
  const clock = makeClockText(timeLeft);
  const label = (isBreak ? "☕ Break" : "🎯 Focus") + (isPaused ? " (paused)" : "");

  // The small bar you see on the other screens
  find("focus-bar").hidden = !isOn;
  find("focus-bar-label").textContent = label;
  find("focus-bar-clock").textContent = clock;
  find("focus-bar-pause").textContent = isPaused ? "Resume" : "Pause";

  // The Focus Timer screen
  find("focus-label").textContent = isOn ? label : "Ready?";
  find("focus-clock").textContent = clock;
  find("focus-progress").max = minutes * 60 * 1000;
  find("focus-progress").value = timeLeft;
  find("focus-start").hidden = isOn;
  find("focus-controls").hidden = !isOn;
  find("focus-pause").textContent = isPaused ? "Resume" : "Pause";
  find("focus-stop").textContent = isBreak ? "Skip break" : "Stop";

  // The browser tab shows the time too
  document.title = isOn ? `${clock} ${isBreak ? "Break" : "Focus"} | Study Quest` : "Study Quest: Biology";
}

// ---------- Buttons ----------

// app.js runs this when the game starts
function connectFocusButtons() {
  find("open-focus").addEventListener("click", () => showScreen("focus-screen"));
  find("focus-start").addEventListener("click", () => startPhase("focus"));
  find("focus-pause").addEventListener("click", togglePause);
  find("focus-bar-pause").addEventListener("click", togglePause);
  find("focus-stop").addEventListener("click", stopFocus);
  find("focus-later").addEventListener("click", () => find("focus-popup").close());

  find("focus-about").textContent =
    `Study for ${FOCUS_MINUTES} minutes, then take a ${BREAK_MINUTES}-minute break. ` +
    `Finish the ${FOCUS_MINUTES} minutes to earn ${FOCUS_XP} bonus XP.`;
  updateFocusDisplay();
  setInterval(tickFocus, 250);
}
