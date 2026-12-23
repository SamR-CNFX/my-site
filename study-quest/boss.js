// Boss Battles: one boss for each unit in cards.json.
// Right answers hit the boss, and wrong answers hit you.
// This file uses helpers from app.js, like find(), shuffle() and recordAnswer().

// ---------- Settings you can change ----------

const BOSS_QUESTIONS = 10;
const BOSS_SECONDS = 20; // time for each question
const BOSS_HEALTH = 7;   // right answers needed to win
const BOSS_MIN_CARDS = 4; // a unit needs this many cards to have a boss
const LONGEST_TYPED = 24; // longer answers are never "type it" questions

// You get just enough health that someone always wins by the last question
const MY_HEALTH = BOSS_QUESTIONS - BOSS_HEALTH + 1;

// The boss and badge for each unit. The names must match "unit" in cards.json.
const BOSSES = {
  "cells": { name: "Virus Vex", picture: "🦠", badge: "Cell Champion", badgePicture: "🔬" },
  "plants": { name: "Leaf Muncher", picture: "🐛", badge: "Plant Protector", badgePicture: "🌻" },
  "human body": { name: "Bone Baron", picture: "💀", badge: "Body Boss", badgePicture: "💪" }
};

// ---------- Things the battle remembers ----------

let battle = null;    // the battle being played, or null
let bossTimer = null; // the clock that ticks during a question, or null

// Finds a unit's boss. A new unit with no boss yet gets a dragon.
function getBoss(unit) {
  return (Object.hasOwn(BOSSES, unit) && BOSSES[unit]) ||
    { name: "Quiz Dragon", picture: "🐉", badge: `${capitalize(unit)} Hero`, badgePicture: "🏅" };
}

// Every unit with enough cards for a boss battle, once each
function getUnits() {
  const units = [...new Set(cards.map((card) => card.unit))];
  return units.filter((unit) => cards.filter((card) => card.unit === unit).length >= BOSS_MIN_CARDS);
}

// ---------- Choosing a boss ----------

function showBossList() {
  find("boss-list").replaceChildren(...getUnits().map(makeBossButton));
  showScreen("boss-list-screen");
}

// Makes one button on the "choose a boss" screen
function makeBossButton(unit) {
  const boss = getBoss(unit);
  const picture = document.createElement("span");
  picture.className = "boss-button-picture";
  picture.textContent = boss.picture;

  const words = document.createElement("span");
  words.className = "boss-button-words";
  const title = document.createElement("span");
  title.textContent = `${capitalize(unit)}: ${boss.name}`;
  const badge = document.createElement("span");
  badge.className = "boss-button-badge";
  badge.textContent = progress.badges[unit]
    ? `${boss.badgePicture} ${boss.badge} unlocked!`
    : `🔒 Win to unlock the ${boss.badge} badge`;
  words.append(title, badge);

  const button = document.createElement("button");
  button.className = "boss-button";
  button.append(picture, words);
  button.addEventListener("click", () => startBattle(unit));
  return button;
}

// ---------- Making the questions ----------

// There are three kinds of question:
//   "choose" shows the question, and you pick the answer
//   "flip"   shows the answer, and you pick the question
//   "type"   shows the question, and you type the answer
const KINDS = ["choose", "flip", "type"];

// Makes 10 mixed questions. A small unit has to use some cards twice,
// but in a different way each time. (Long answers are never "type" questions.)
function makeBossQuestions(unit) {
  const unitCards = shuffle(cards.filter((card) => card.unit === unit));
  const kinds = shuffle(KINDS);
  const questions = [];
  for (let i = 0; i < BOSS_QUESTIONS; i++) {
    const place = i % unitCards.length;
    const timesAround = Math.floor(i / unitCards.length);
    const card = unitCards[place];
    const kind = kinds[(place + timesAround) % kinds.length];
    const isTooLong = kind === "type" && card.back.length > LONGEST_TYPED;
    questions.push({ card: card, kind: isTooLong ? "choose" : kind });
  }
  return questions;
}

// ---------- The battle ----------

function startBattle(unit) {
  startRound("boss", []); // app.js counts the XP you earn in "round"
  battle = {
    unit: unit,
    boss: getBoss(unit),
    questions: makeBossQuestions(unit),
    number: 0, // which question we're on, starting from 0
    bossHealth: BOSS_HEALTH,
    myHealth: MY_HEALTH,
    missed: new Set(), // cards you got wrong, to show at the end
    isAnswered: false
  };
  find("boss-picture").textContent = battle.boss.picture;
  find("boss-name").textContent = battle.boss.name;
  updateHealthBars();
  showScreen("battle-screen");
  showBossQuestion();
}

function updateHealthBars() {
  find("boss-health").max = BOSS_HEALTH;
  find("boss-health").value = battle.bossHealth;
  find("boss-health-text").textContent = `${battle.bossHealth} / ${BOSS_HEALTH}`;
  find("my-health").max = MY_HEALTH;
  find("my-health").value = battle.myHealth;
  find("my-health-text").textContent = `${battle.myHealth} / ${MY_HEALTH}`;
}

// Shows the question we're on and starts the clock
function showBossQuestion() {
  const { card, kind } = battle.questions[battle.number];
  battle.isAnswered = false;
  find("boss-count").textContent = `Question ${battle.number + 1} of ${BOSS_QUESTIONS}`;
  find("boss-feedback").textContent = "";
  find("next-boss-question").hidden = true;

  window.scrollTo(0, 0); // so small screens see the whole question

  const isTyping = kind === "type";
  find("boss-choices").hidden = isTyping;
  find("type-form").hidden = !isTyping;

  if (isTyping) {
    showTypeQuestion(card);
  } else {
    showChoiceQuestion(card, kind);
  }
  startBossTimer();
}

// "choose" and "flip" questions both have answer buttons
function showChoiceQuestion(card, kind) {
  const isFlipped = kind === "flip";
  find("boss-question").textContent = isFlipped
    ? `Which question has the answer "${capitalize(card.back)}"?`
    : card.front;
  // makeChoices in app.js picks answers, so turn each one back into its card
  const choices = makeChoices(card).map((answer) => {
    const choiceCard = answer === card.back ? card : cards.find((other) => other.back === answer);
    return makeBossChoice(isFlipped ? choiceCard.front : capitalize(answer), choiceCard === card);
  });
  find("boss-choices").replaceChildren(...choices);
}

function makeBossChoice(text, isRight) {
  const button = document.createElement("button");
  button.textContent = text;
  button.addEventListener("click", () => {
    // Color the buttons: green for the right one, red for a wrong pick
    button.classList.add(isRight ? "right" : "wrong");
    answerBoss(isRight);
  });
  if (isRight) {
    button.dataset.right = "yes";
  }
  return button;
}

// "type" questions give you the first letter as a hint
function showTypeQuestion(card) {
  find("boss-question").textContent = card.front;
  find("type-hint").textContent = `Hint: it starts with "${[...card.back][0].toUpperCase()}"`;
  find("typed-answer").value = "";
  find("typed-answer").disabled = false;
  find("type-submit").disabled = false;
  find("typed-answer").focus();
}

function submitTypedAnswer(event) {
  event.preventDefault(); // stops the browser from reloading the page
  const typed = find("typed-answer").value.trim();
  if (typed === "" || battle.isAnswered) {
    return;
  }
  answerBoss(isCloseEnough(typed, battle.questions[battle.number].card.back));
}

// Small spelling mistakes are OK in long words: this is biology, not a spelling test
function isCloseEnough(typed, answer) {
  // Keeps only letters and numbers, in any language
  const clean = (text) => text.toLowerCase().replace(/^(the|a|an) /, "").replace(/[^\p{L}\p{M}\p{N}]/gu, "");
  const right = clean(answer);
  if (right === "" || /\d/.test(right)) {
    return simplify(typed) === simplify(answer); // numbers and symbols must be exact
  }
  const allowed = right.length >= 10 ? 2 : right.length >= 5 ? 1 : 0;
  return countTypos(clean(typed), right) <= allowed;
}

// Counts how many letters must be added, removed or changed to turn one word
// into another. It works through the words one letter at a time.
function countTypos(from, to) {
  let row = Array.from({ length: to.length + 1 }, (_, i) => i);
  for (let i = 1; i <= from.length; i++) {
    const next = [i];
    for (let j = 1; j <= to.length; j++) {
      const change = row[j - 1] + (from[i - 1] === to[j - 1] ? 0 : 1);
      next.push(Math.min(change, row[j] + 1, next[j - 1] + 1));
    }
    row = next;
  }
  return row[to.length];
}

// ---------- The clock ----------

function startBossTimer() {
  stopBossTimer();
  const endTime = Date.now() + BOSS_SECONDS * 1000;
  find("boss-clock").max = BOSS_SECONDS;

  function tick() {
    const secondsLeft = Math.max(0, (endTime - Date.now()) / 1000);
    find("boss-clock").value = secondsLeft;
    find("boss-seconds").textContent = `⏱️ ${Math.ceil(secondsLeft)}`;
    find("boss-clock").classList.toggle("hurry", secondsLeft <= 5);
    if (secondsLeft === 0) {
      answerBoss(false, true);
    }
  }
  bossTimer = setInterval(tick, 100);
  tick();
}

function stopBossTimer() {
  clearInterval(bossTimer);
  bossTimer = null;
}

// ---------- Answering ----------

// Runs once for each question: after you answer, or when time runs out
function answerBoss(isRight, isTimeUp = false) {
  if (battle.isAnswered) {
    return;
  }
  battle.isAnswered = true;
  stopBossTimer();
  lockAnswers();

  const { card, kind } = battle.questions[battle.number];
  if (isRight) {
    battle.bossHealth -= 1;
    playHit("boss-picture");
    find("boss-feedback").textContent = `Direct hit! +${XP_PER_RIGHT_ANSWER} XP`;
  } else {
    battle.myHealth -= 1;
    battle.missed.add(card);
    playHit("my-side");
    const start = isTimeUp ? "Time's up!" : "Ouch!";
    const answer = kind === "flip" ? "The right question is in green." : `It was ${capitalize(card.back)}.`;
    find("boss-feedback").textContent = `${start} ${battle.boss.name} hits you. ${answer}`;
  }
  updateHealthBars();

  const isOver = battle.bossHealth === 0 || battle.myHealth === 0;
  find("next-boss-question").textContent = isOver ? "See what happened" : "Next";
  find("next-boss-question").hidden = false;
  find("next-boss-question").focus(); // so you can just press Enter
  recordAnswer(isRight); // XP, streak and saving
  showNextPopup(); // anything that waited for the clock to stop
}

// Stops more answers, and shows which one was right
function lockAnswers() {
  for (const button of find("boss-choices").children) {
    button.disabled = true;
    if (button.dataset.right) {
      button.classList.add("right");
    }
  }
  find("typed-answer").disabled = true;
  find("type-submit").disabled = true;
}

// Shakes whoever got hit
function playHit(id) {
  const target = find(id);
  target.classList.remove("hit");
  void target.offsetWidth; // makes the browser notice, so the shake plays every time
  target.classList.add("hit");
}

function nextBossQuestion() {
  if (battle.bossHealth === 0 || battle.myHealth === 0) {
    endBattle();
    return;
  }
  battle.number += 1;
  showBossQuestion();
}

// ---------- Winning and losing ----------

function endBattle() {
  const { boss, unit } = battle;
  const didWin = battle.bossHealth === 0;
  const isNewBadge = didWin && !progress.badges[unit];
  if (isNewBadge) {
    progress.badges[unit] = getDateText(0); // the day you won it
    saveProgress();
  }

  find("battle-title").textContent = didWin ? `You beat ${boss.name}!` : `${boss.name} wins this time`;
  find("battle-picture").textContent = didWin ? boss.badgePicture : boss.picture;
  if (isNewBadge) {
    find("battle-message").textContent = `New badge unlocked: ${boss.badge}!`;
  } else if (didWin) {
    find("battle-message").textContent = `You already have the ${boss.badge} badge. Nice defending!`;
  } else {
    find("battle-message").textContent = `The boss had ${battle.bossHealth} health left. Try again!`;
  }
  find("battle-xp").textContent = `You earned ${round.xpEarned} XP.`;
  showMissedCards();
  showScreen("battle-end-screen");
  find("fight-again").focus();
  if (isNewBadge) {
    celebrate({ name: boss.badge, picture: boss.badgePicture, how: `You beat ${boss.name}!` });
  }
}

// Lists what you got wrong, so you know what to study
function showMissedCards() {
  find("missed-cards").hidden = battle.missed.size === 0;
  find("missed-list").replaceChildren(...[...battle.missed].map((card) => {
    const item = document.createElement("li");
    const answer = document.createElement("strong");
    answer.textContent = capitalize(card.back);
    item.append(`${card.front} `, answer);
    return item;
  }));
}

// ---------- Buttons ----------

// app.js runs this when the game starts
function connectBossButtons() {
  find("open-bosses").addEventListener("click", showBossList);
  find("type-form").addEventListener("submit", submitTypedAnswer);
  find("next-boss-question").addEventListener("click", nextBossQuestion);
  find("fight-again").addEventListener("click", () => startBattle(battle.unit));
  find("other-boss").addEventListener("click", showBossList);
}
