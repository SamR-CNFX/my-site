// Your pet dog! It lives at the bottom of the screen. Every right answer makes
// it bigger, brighter, faster and more playful. Wrong answers never hurt it.
// This file uses helpers from app.js, trophies.js and focus.js.

// ---------- Settings you can change ----------

const FULL_ENERGY = 150; // right answers needed for the liveliest dog

// The stages it grows through, and the right answers needed for each one
const PET_STAGES = [
  { need: 0, name: "Sleepy Pup" },
  { need: 10, name: "Playful Puppy" },
  { need: 30, name: "Young Dog" },
  { need: 75, name: "Happy Dog" },
  { need: 150, name: "Super Dog" }
];

// ---------- What we know about the dog ----------

// The dog is saved inside "progress", with your XP. If you played before the
// dog existed, your old XP counts, so it doesn't have to start from nothing.
function makePet(saved, xp) {
  const pet = saved || {};
  return {
    name: typeof pet.name === "string" ? pet.name : "",
    right: Number.isFinite(pet.right) ? pet.right : Math.floor(xp / XP_PER_RIGHT_ANSWER),
    sound: pet.sound !== false
  };
}

function getPetName() {
  return progress.pet.name || "Your dog";
}

// How lively the dog is, from 0 to 1. The first few right answers count the
// most, so you see a change quickly.
function getEnergy() {
  return Math.min(1, Math.sqrt(progress.pet.right / FULL_ENERGY));
}

// Which stage it's in: 0 is the first one
function getPetStage() {
  return PET_STAGES.findLastIndex((stage) => progress.pet.right >= stage.need);
}

// ---------- Moving around ----------

const calmPet = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// What the dog is doing right now
const dog = {
  x: 40,            // how far it is from the left side
  direction: 1,     // 1 is right, -1 is left
  action: "stand",  // "stand", "walk" or "sleep"
  timeLeft: 1,      // seconds until it does something else
  nextBark: 12,     // seconds until it barks by itself
  lastFrame: null
};

function random(from, to) {
  return from + Math.random() * (to - from);
}

// Picks the next thing to do. More energy means more walking and shorter rests.
function chooseAction() {
  const energy = getEnergy();
  const wasWalking = dog.action === "walk";
  if (!wasWalking || Math.random() < energy * 0.5) {
    dog.action = "walk";
    dog.timeLeft = random(2, 4) + energy * 4;
    if (Math.random() < 0.4) {
      dog.direction *= -1;
    }
  } else {
    // A tired pup naps. A lively dog only stops for a moment.
    dog.action = energy < 0.35 ? "sleep" : "stand";
    dog.timeLeft = random(0.7, 1.3) * (8 - energy * 7);
  }
  showAction();
}

function showAction() {
  find("dog").dataset.action = dog.action;
}

// Runs for every picture the screen shows
function movePet(now) {
  requestAnimationFrame(movePet);
  const seconds = dog.lastFrame === null ? 0 : Math.min(0.1, (now - dog.lastFrame) / 1000);
  dog.lastFrame = now;

  dog.timeLeft -= seconds;
  if (dog.timeLeft <= 0) {
    chooseAction();
  }
  if (dog.action === "walk") {
    dog.x += dog.direction * (14 + getEnergy() * 110) * seconds;
  }
  keepOnScreen();

  dog.nextBark -= seconds;
  if (dog.nextBark <= 0 && dog.action !== "sleep") {
    bark();
  }
}

// Turns the dog around at the sides of the screen
function keepOnScreen() {
  const farRight = document.documentElement.clientWidth - find("dog").offsetWidth - 6;
  if (dog.x < 6) {
    dog.x = 6;
    dog.direction = 1;
  } else if (dog.x > farRight) {
    dog.x = farRight;
    dog.direction = -1;
  }
  find("dog").style.transform = `translateX(${dog.x}px)`;
  find("dog-picture").style.transform = `scaleX(${dog.direction})`; // -1 flips the drawing
}

// ---------- Barking ----------

function bark() {
  const words = getPetStage() < 2 ? ["Yip!", "Arf!"] : ["Woof!", "Bark!", "Woof woof!"];
  say(words[Math.floor(Math.random() * words.length)]);
  playMove("bark");
  playBarkSound();
  dog.nextBark = random(0.7, 1.3) * (45 - getEnergy() * 30); // lively dogs bark more often
}

// Shows a speech bubble for a moment
let bubbleTimer = null;
function say(words) {
  find("dog-bubble").textContent = words;
  find("dog-bubble").hidden = false;
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => { find("dog-bubble").hidden = true; }, 1600);
}

// Plays a short move, like "jump", "bark" or "sad"
function playMove(move) {
  const picture = find("dog-moves");
  picture.className = "";
  void picture.getBoundingClientRect(); // makes the browser notice, so it plays every time
  picture.className = move;
}

// A bark is a buzzy note that drops quickly. Small dogs have higher voices.
function playBarkSound() {
  if (!progress.pet.sound || document.hidden || !navigator.userActivation?.hasBeenActive) {
    return; // browsers don't allow sound until you've clicked something
  }
  getSoundReady(); // from focus.js
  if (!focusSound) {
    return;
  }
  const pitch = 620 - getEnergy() * 300;
  for (const delay of [0, 0.2]) {
    const start = focusSound.currentTime + delay;
    const voice = focusSound.createOscillator();
    const mouth = focusSound.createBiquadFilter();
    const volume = focusSound.createGain();
    voice.type = "sawtooth";
    voice.frequency.setValueAtTime(pitch, start);
    voice.frequency.exponentialRampToValueAtTime(pitch * 0.4, start + 0.13);
    mouth.type = "bandpass";
    mouth.frequency.value = pitch * 2;
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(0.16, start + 0.015);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.15);
    voice.connect(mouth).connect(volume).connect(focusSound.destination);
    voice.start(start);
    voice.stop(start + 0.16);
  }
}

// ---------- Reacting to you ----------

// app.js runs this after every answer in every game mode
function petSawAnswer(isRight) {
  if (!isRight) {
    wakeUp();
    playMove("sad"); // it only tilts its head. It still loves you!
    return;
  }
  const oldStage = getPetStage();
  progress.pet.right += 1;
  updatePetLook();
  wakeUp();
  bark();
  playMove("jump");

  if (getPetStage() > oldStage) {
    celebrate({
      label: `${getPetName()} grew!`,
      picture: "🐶",
      name: PET_STAGES[getPetStage()].name,
      how: `You've got ${progress.pet.right} answers right.`
    });
  }
}

function wakeUp() {
  if (dog.action === "sleep") {
    dog.action = "stand";
    dog.timeLeft = 1;
    showAction();
  }
}

function patDog() {
  wakeUp();
  bark();
  playMove("jump");
  say("❤️");
}

// The dog never blocks a button: a click only counts as a pat if there's
// nothing else to click in that spot
function checkForPat(event) {
  if (event.target.closest("button, a, input, textarea, label, dialog")) {
    return;
  }
  const box = find("dog-picture").getBoundingClientRect();
  const isOnDog = event.clientX > box.left && event.clientX < box.right &&
    event.clientY > box.top && event.clientY < box.bottom;
  if (isOnDog) {
    patDog();
  }
}

// ---------- How it looks ----------

// Sets the dog's size, color and speed to match its energy.
// style.css uses these numbers.
function updatePetLook() {
  const energy = getEnergy();
  const style = find("dog").style;
  style.setProperty("--size", 0.5 + energy * 0.5);         // grows to full size
  style.setProperty("--head", 1.3 - energy * 0.3);         // puppies have big heads
  style.setProperty("--color", 0.35 + energy * 0.75);      // gray to bright
  style.setProperty("--step", `${0.9 - energy * 0.55}s`);  // how quickly the legs move
  style.setProperty("--wag", `${1.4 - energy * 1.15}s`);   // how quickly the tail wags
  find("dog").dataset.stage = getPetStage();
  find("dog-name").textContent = progress.pet.name;
  find("dog-name").hidden = progress.pet.name === "";
}

// ---------- The My Dog screen ----------

function openPetScreen() {
  find("pet-name").value = progress.pet.name;
  find("pet-message").textContent = "";
  updatePetScreen();
  showScreen("pet-screen");
}

function updatePetScreen() {
  const { right, sound } = progress.pet;
  const stage = getPetStage();
  const next = PET_STAGES[stage + 1];
  find("pet-stage").textContent = `${getPetName()} is a ${PET_STAGES[stage].name}`;
  find("pet-progress").max = next ? next.need - PET_STAGES[stage].need : 1;
  find("pet-progress").value = next ? right - PET_STAGES[stage].need : 1;
  find("pet-next").textContent = next
    ? `${next.need - right} more right to become a ${next.name}`
    : `Fully grown, with ${right} right answers!`;
  find("pat-dog").textContent = `❤️ Pat ${progress.pet.name || "your dog"}`;
  find("pet-sound").textContent = sound ? "🔊 Barking sound: on" : "🔇 Barking sound: off";
}

function savePetName(event) {
  event.preventDefault(); // stops the browser from reloading the page
  progress.pet.name = find("pet-name").value.trim();
  saveProgress();
  updatePetLook();
  updatePetScreen();
  find("pet-message").textContent = progress.pet.name ? `${progress.pet.name} loves that name!` : "Type a name first.";
  if (progress.pet.name) {
    patDog();
  }
}

function togglePetSound() {
  progress.pet.sound = !progress.pet.sound;
  saveProgress();
  updatePetScreen();
}

// ---------- Starting ----------

// app.js runs this when the game starts
function connectPet() {
  find("open-pet").addEventListener("click", openPetScreen);
  find("pet-form").addEventListener("submit", savePetName);
  find("pat-dog").addEventListener("click", patDog);
  find("pet-sound").addEventListener("click", togglePetSound);
  document.addEventListener("click", checkForPat);

  updatePetLook();
  showAction();
  if (calmPet) {
    keepOnScreen(); // for people who prefer less movement, the dog stays in one place
  } else {
    requestAnimationFrame(movePet);
  }
}
