// Study Quest: this file controls how the game behaves.

// ---------- Settings you can change ----------

const XP_PER_RIGHT_ANSWER = 10;
const XP_PER_LEVEL = 100;
const QUIZ_CHOICES = 4;
const SAVE_KEY = "studyQuestProgress"; // the name of our save in the browser

// How many days a card waits in each Leitner box. 0 means every session.
// If you change these, update the Help screen in index.html too.
const BOX_DAYS = { 1: 0, 2: 2, 3: 4, 4: 7 };
const LAST_BOX = 4;

// ---------- Things the game remembers while it runs ----------

let cards = [];                // every card from cards.json, plus your own
let progress = loadProgress(); // XP, streak and boxes, saved in the browser

// The round being played right now
let round = {
  mode: "",         // "flashcards", "quiz" or "boss"
  queue: [],        // cards still to do; the first one is on screen
  total: 0,         // how many cards the round started with
  score: 0,         // right answers on the first try
  xpEarned: 0,
  missed: new Set() // flashcards missed at least once
};

// ---------- Small helpers ----------

// Shortcut for finding something on the page by its id
function find(id) {
  return document.getElementById(id);
}

// Returns a mixed-up copy of a list. The original list isn't changed.
function shuffle(list) {
  const mixed = [...list];
  for (let i = mixed.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [mixed[i], mixed[j]] = [mixed[j], mixed[i]]; // swap two items
  }
  return mixed;
}

// Makes the first letter a capital, so all answers look the same
function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// Shows one screen and hides all the others
function showScreen(id) {
  for (const screen of document.querySelectorAll(".screen")) {
    screen.hidden = screen.id !== id;
  }
}

// ---------- Saving and loading ----------

// Reads saved progress. If there is none, or it's damaged, starts fresh.
function loadProgress() {
  const fresh = { xp: 0, streak: 0, lastStudyDate: "", boxes: {}, badges: {}, trophies: {}, pet: makePet(null, 0) };
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    const isGood = saved && Number.isFinite(saved.xp) && Number.isFinite(saved.streak);
    if (!isGood) {
      return fresh;
    }
    // Older saves are missing some of these, so add empty lists
    return {
      ...saved,
      boxes: saved.boxes || {},
      badges: saved.badges || {},     // bosses you've beaten
      trophies: saved.trophies || {}, // all the other badges
      pet: makePet(saved.pet, saved.xp)
    };
  } catch {
    return fresh;
  }
}

// Writes progress to the browser so it's still there next time
function saveProgress() {
  localStorage.setItem(SAVE_KEY, JSON.stringify(progress));
}

// ---------- XP and levels ----------

// 0-99 XP is level 1, 100-199 is level 2, and so on
function getLevel(xp) {
  return Math.floor(xp / XP_PER_LEVEL) + 1;
}

// Gives XP for one right answer
function addXp() {
  round.xpEarned += XP_PER_RIGHT_ANSWER;
  addToXp(XP_PER_RIGHT_ANSWER);
}

// Adds any amount of XP, and celebrates if that's a new level
function addToXp(amount) {
  const oldLevel = getLevel(progress.xp);
  progress.xp += amount;

  const newLevel = getLevel(progress.xp);
  if (newLevel > oldLevel) {
    showLevelUp(newLevel);
  }
}

// ---------- Daily streak ----------

// Returns a date as text, like "2026-01-31".
// 0 is today, 1 is yesterday, and -1 is tomorrow.
function getDateText(daysAgo) {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  const month = String(date.getMonth() + 1).padStart(2, "0"); // months start at 0
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

// Counts today as a study day. Only the first answer each day changes it.
function updateStreak() {
  const today = getDateText(0);
  if (progress.lastStudyDate === today) {
    return;
  }
  const studiedYesterday = progress.lastStudyDate === getDateText(1);
  progress.streak = studiedYesterday ? progress.streak + 1 : 1;
  progress.lastStudyDate = today;
}

// The streak to show: 0 if a whole day was missed
function getCurrentStreak() {
  const isAlive = [getDateText(0), getDateText(1)].includes(progress.lastStudyDate);
  return isAlive ? progress.streak : 0;
}

// ---------- Leitner boxes (spaced repetition) ----------

// Finds a card's box and the day it was last reviewed.
// Cards are saved by their question. A card with no save is in box 1.
function getCardRecord(card) {
  return progress.boxes[card.front] || { box: 1, lastReviewed: "" };
}

// Puts a card in a box and remembers that it was reviewed today
function putInBox(card, box) {
  progress.boxes[card.front] = { box: box, lastReviewed: getDateText(0) };
}

// "Got it" moves a card up one box, but never past the last box
function moveUpABox(card) {
  putInBox(card, Math.min(getCardRecord(card).box + 1, LAST_BOX));
}

// How many days until a card should be reviewed. 0 means it's due now.
function getDaysUntilDue(card) {
  const { box, lastReviewed } = getCardRecord(card);
  let daysLeft = 0;
  // Dates written like "2026-01-31" can be compared like words in a dictionary
  while (lastReviewed > getDateText(BOX_DAYS[box] - daysLeft) && daysLeft < BOX_DAYS[box]) {
    daysLeft += 1;
  }
  return daysLeft;
}

// The cards to review in this session
function getDueCards() {
  return cards.filter((card) => getDaysUntilDue(card) === 0);
}

// Shows how many cards are in each box
function updateBoxCounts() {
  for (let box = 1; box <= LAST_BOX; box++) {
    const cardsInBox = cards.filter((card) => getCardRecord(card).box === box);
    find(`box-${box}`).textContent = cardsInBox.length;
  }
}

// ---------- Stats bar ----------

// Puts the latest level, XP, streak and box counts on the page
function updateStatsBar() {
  const xpThisLevel = progress.xp % XP_PER_LEVEL;
  const streak = getCurrentStreak();
  find("level").textContent = getLevel(progress.xp);
  find("xp-bar").max = XP_PER_LEVEL;
  find("xp-bar").value = xpThisLevel;
  find("xp-text").textContent = `${xpThisLevel} / ${XP_PER_LEVEL} XP`;
  find("streak").textContent = streak === 1 ? "1 day" : `${streak} days`;
  updateBoxCounts();
}

// Runs after every answer in both modes
function recordAnswer(isRight) {
  updateStreak();
  if (isRight) {
    addXp();
  }
  petSawAnswer(isRight);
  saveProgress();
  updateStatsBar();
  checkTrophies();
}

// ---------- Level-up pop-up ----------

// Drops colorful pieces from random spots along the top
function makeConfetti(id) {
  const colors = ["#ffd166", "#7ddf90", "#ff9b8f", "#8fd3ff"];
  const confetti = find(id);
  confetti.replaceChildren(); // clear out the old pieces
  for (let i = 0; i < 40; i++) {
    const piece = document.createElement("span");
    piece.className = "confetti-piece";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.animationDelay = `${Math.random()}s`;
    confetti.append(piece);
  }
}

function showLevelUp(level) {
  queuePopup(() => {
    find("new-level").textContent = level;
    makeConfetti("confetti");
    find("level-up").showModal();
  });
}

// ---------- Menu ----------

// Shows the menu, with the number of flashcards due right now
function showMenu() {
  stopBossTimer(); // in case you left in the middle of a boss battle
  updateStatsBar();
  find("due-count").textContent = `${getDueCards().length} due now`;
  updateTrophyCount();
  showScreen("menu-screen");
  checkTrophies(); // an older save may already have earned some
  showNextPopup();
}

// ---------- Starting and ending a round ----------

// Starts a round with the cards it's given, in a mixed-up order
function startRound(mode, roundCards) {
  round = {
    mode: mode,
    queue: shuffle(roundCards),
    total: roundCards.length,
    score: 0,
    xpEarned: 0,
    missed: new Set()
  };
}

function showResults() {
  const firstTry = round.mode === "flashcards" ? " on the first try" : "";
  find("results-score").textContent = `You got ${round.score} of ${round.total} right${firstTry}.`;
  find("results-xp").textContent = `You earned ${round.xpEarned} XP.`;
  showScreen("results-screen");
  if (round.mode === "quiz" && round.score === round.total) {
    earnTrophy("perfect-quiz");
  }
}

function playAgain() {
  if (round.mode === "quiz") {
    startQuiz();
  } else {
    startFlashcards();
  }
}

// ---------- Flashcards mode ----------

// Starts a round with only the cards that are due
function startFlashcards() {
  const dueCards = getDueCards();
  if (dueCards.length === 0) {
    showCaughtUp();
    return;
  }
  startRound("flashcards", dueCards);
  showScreen("flashcards-screen");
  showCard();
}

// Tells you when to come back if no cards are due
function showCaughtUp() {
  const days = Math.min(...cards.map(getDaysUntilDue));
  const when = days === 1 ? "tomorrow" : `in ${days} days`;
  find("next-review").textContent = `Your next flashcards are due ${when}.`;
  showScreen("caught-up-screen");
}

// Shows one side of the current card
function showSide(isBack) {
  const card = round.queue[0];
  find("card").classList.toggle("flipped", isBack);
  find("card-side").textContent = isBack ? "Answer" : "Question";
  find("card-text").textContent = isBack ? capitalize(card.back) : card.front;
}

// Shows the next card, question side up
function showCard() {
  if (round.queue.length === 0) {
    showResults();
    return;
  }
  showSide(false);
  find("cards-left").textContent = `Cards left: ${round.queue.length}`;
  find("flip-hint").hidden = false;
  find("mark-buttons").hidden = true;
}

// Turns the card over, and lets you mark it once you've seen the answer
function flipCard() {
  const card = find("card");
  showSide(!card.classList.contains("flipped"));

  // Remove and re-add the class so the animation plays every time
  card.classList.remove("flipping");
  void card.offsetWidth; // makes the browser notice the class was removed
  card.classList.add("flipping");

  find("flip-hint").hidden = true;
  find("mark-buttons").hidden = false;
}

// Handles "Got it" and "Missed it"
function markCard(gotIt) {
  const card = round.queue.shift(); // take the first card off the queue
  if (!gotIt) {
    round.missed.add(card);
    round.queue.push(card); // missed cards go to the back to try again
    putInBox(card, 1);
  } else if (!round.missed.has(card)) {
    // Only a first-try "Got it" moves up. A card you missed this round
    // stays in box 1, so you see it again next session.
    round.score += 1;
    moveUpABox(card);
  }
  recordAnswer(gotIt);
  showCard();
}

// ---------- Quiz mode ----------

// The quiz always uses every card, and never moves cards between boxes
function startQuiz() {
  startRound("quiz", cards);
  showScreen("quiz-screen");
  showQuestion();
}

// Builds the answer choices: the right one plus wrong ones from other cards
function makeChoices(card) {
  // Capitals don't matter, so "Nucleus" can't be a wrong choice for "nucleus"
  const others = shuffle(cards).filter((other) => simplify(other.back) !== simplify(card.back));
  const sameUnit = others.filter((other) => other.unit === card.unit);
  const otherUnits = others.filter((other) => other.unit !== card.unit);

  // Same-unit answers go first because they make better wrong choices.
  // A Map keeps only one of each answer, so there are no repeats.
  const different = new Map();
  for (const other of [...sameUnit, ...otherUnits]) {
    if (!different.has(simplify(other.back))) {
      different.set(simplify(other.back), other.back);
    }
  }
  const wrongAnswers = [...different.values()];
  return shuffle([card.back, ...wrongAnswers.slice(0, QUIZ_CHOICES - 1)]);
}

// Shows the next question and its answer buttons
function showQuestion() {
  if (round.queue.length === 0) {
    showResults();
    return;
  }
  const card = round.queue[0];
  const questionNumber = round.total - round.queue.length + 1;
  find("quiz-count").textContent = `Question ${questionNumber} of ${round.total}`;
  find("question").textContent = card.front;
  find("feedback").textContent = "";
  find("next-question").hidden = true;
  find("choices").replaceChildren(...makeChoices(card).map(makeChoiceButton));
}

// Makes one answer button
function makeChoiceButton(answer) {
  const button = document.createElement("button");
  button.textContent = capitalize(answer);
  button.dataset.answer = answer; // remember the exact answer for checking
  button.addEventListener("click", () => checkAnswer(button));
  return button;
}

// Checks the button you picked and shows the right answer
function checkAnswer(picked) {
  const card = round.queue.shift();
  const isRight = picked.dataset.answer === card.back;

  for (const button of find("choices").children) {
    button.disabled = true; // stops a second click from earning more XP
    if (button.dataset.answer === card.back) {
      button.classList.add("right");
    }
  }

  if (isRight) {
    round.score += 1;
    find("feedback").textContent = `Correct! +${XP_PER_RIGHT_ANSWER} XP`;
  } else {
    picked.classList.add("wrong");
    find("feedback").textContent = `Not quite. It was ${capitalize(card.back)}.`;
  }

  find("next-question").hidden = false;
  find("next-question").focus(); // so keyboard players can just press Enter
  recordAnswer(isRight);
}

// ---------- Starting the game ----------

// Reads the flashcards from cards.json
async function loadCards() {
  const response = await fetch("cards.json");
  if (!response.ok) {
    throw new Error("cards.json was not found");
  }
  return response.json();
}

// Connects each button to the function it should run
function connectButtons() {
  find("start-flashcards").addEventListener("click", startFlashcards);
  find("start-quiz").addEventListener("click", startQuiz);
  find("open-help").addEventListener("click", () => showScreen("help-screen"));
  find("card").addEventListener("click", flipCard);
  find("got-it").addEventListener("click", () => markCard(true));
  find("missed-it").addEventListener("click", () => markCard(false));
  find("next-question").addEventListener("click", showQuestion);
  find("play-again").addEventListener("click", playAgain);
  find("close-level-up").addEventListener("click", () => find("level-up").close());
  connectBossButtons();
  connectTrophyButtons();
  connectFocusButtons();
  connectMyCardsButtons();
  connectPet();
  for (const button of document.querySelectorAll(".menu-button")) {
    button.addEventListener("click", showMenu);
  }
}

// The first thing that runs when the page opens
async function startGame() {
  connectButtons();
  updateStatsBar();
  try {
    cards = addMyCards(await loadCards());
    showMenu();
  } catch (error) {
    console.error(error);
    showScreen("error-screen");
  }
}

startGame();
