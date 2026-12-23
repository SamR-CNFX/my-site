// My Cards: paste lines like "question - answer" to add your own flashcards.
// They're saved in this browser and mixed in with the cards from cards.json.
// This file uses helpers from app.js.

// ---------- Settings you can change ----------

const MY_CARDS_KEY = "studyQuestMyCards"; // the name of the save in the browser
const DEFAULT_UNIT = "my cards";          // used if you don't type a unit

let myCards = loadMyCards();

// ---------- Saving and loading ----------

function loadMyCards() {
  try {
    const saved = JSON.parse(localStorage.getItem(MY_CARDS_KEY));
    // Skip anything damaged, so one bad card can't break the game
    return saved.filter((card) => card && [card.front, card.back, card.unit].every(isRealText));
  } catch {
    return []; // nothing saved yet
  }
}

function isRealText(value) {
  return typeof value === "string" && value.trim() !== "";
}

// Returns true if saving worked. It can fail if the browser's storage is full.
function saveMyCards(newCards) {
  try {
    localStorage.setItem(MY_CARDS_KEY, JSON.stringify(newCards));
  } catch {
    return false;
  }
  myCards = newCards;
  return true;
}

// Puts your cards after the ones from cards.json. app.js runs this at the start.
function addMyCards(fileCards) {
  const used = new Set(fileCards.map((card) => simplify(card.front)));
  return [...fileCards, ...myCards.filter((card) => !used.has(simplify(card.front)))];
}

// Makes texts easy to compare: "What is DNA?" and "what is dna? " count as the same
function simplify(text) {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

// ---------- Reading the pasted lines ----------

// Turns one line into { front, back }, or null if it isn't "question - answer".
// The dash needs a space on each side, so words like "jelly-like" are safe.
// If there are many dashes, the last one counts: "What is 5 - 3? - 2"
function readLine(line) {
  const text = line.trim().replace(/^([-*•]|\d+[.)])\s+/, ""); // removes bullets and numbers like "1."
  const match = text.match(/^(.*\S)\s+[-–—]\s+(\S.*)$/);
  return match ? { front: match[1], back: match[2] } : null;
}

// Sorts the pasted lines into good cards, repeats, and lines that need fixing
function readPastedText(text) {
  const result = { good: [], repeats: 0, bad: [] };
  const used = new Set(cards.map((card) => simplify(card.front)));

  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === "") {
      continue; // empty lines are fine
    }
    const card = readLine(line);
    if (!card) {
      result.bad.push(line.trim());
    } else if (used.has(simplify(card.front))) {
      result.repeats += 1;
    } else {
      used.add(simplify(card.front));
      result.good.push(card);
    }
  }
  return result;
}

function countText(count, word) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

// Shows what will be added while you type or paste
function updatePreview() {
  const { good, repeats, bad } = readPastedText(find("paste-box").value);
  const notes = [];
  if (repeats > 0) {
    notes.push(`${countText(repeats, "question")} you already have will be skipped.`);
  }
  if (bad.length > 0) {
    notes.push(`${countText(bad.length, "line")} can't be read. Use a space, a dash and a space between the question and answer.`);
  }
  find("paste-notes").textContent = notes.join(" ");
  find("bad-lines").replaceChildren(...bad.slice(0, 5).map((line) => makeListItem(line)));
  find("card-preview").replaceChildren(...good.slice(0, 3).map((card) => makeListItem(card.front, card.back)));
  find("preview-title").hidden = good.length === 0;
  find("add-cards").disabled = good.length === 0;
  find("add-cards").textContent = good.length === 0 ? "Add cards" : `Add ${countText(good.length, "card")}`;
}

// Makes a list line. The answer is optional, and shows in bold.
function makeListItem(text, answer) {
  const item = document.createElement("li");
  item.append(text);
  if (answer) {
    const bold = document.createElement("strong");
    bold.textContent = capitalize(answer);
    item.append(" → ", bold);
  }
  return item;
}

// ---------- Adding cards ----------

// Uses a unit you already have if the name matches, so "Cells" joins "cells"
function getChosenUnit() {
  const typed = simplify(find("unit-name").value) || DEFAULT_UNIT;
  const match = cards.find((card) => simplify(card.unit) === typed);
  return match ? match.unit : typed;
}

function addPastedCards() {
  const { good, bad } = readPastedText(find("paste-box").value);
  const unit = getChosenUnit();
  const newCards = good.map((card) => ({ ...card, unit: unit }));

  if (!saveMyCards([...myCards, ...newCards])) {
    find("add-message").textContent = "Your browser couldn't save these cards, so they weren't added.";
    return;
  }
  cards = [...cards, ...newCards];
  find("paste-box").value = bad.join("\n"); // leaves only the lines that need fixing
  updatePreview();
  showMyCards();
  updateStatsBar();
  find("add-message").textContent = `Added ${countText(newCards.length, "card")} to ${capitalize(unit)}! ${getBossMessage(unit)}`;
}

// Tells you if the unit has enough cards for a boss battle
function getBossMessage(unit) {
  const missing = BOSS_MIN_CARDS - cards.filter((card) => card.unit === unit).length;
  return missing > 0
    ? `Add ${missing} more to unlock its boss battle.`
    : `You can fight ${getBoss(unit).name} in Boss Battles.`;
}

// ---------- Your list of cards ----------

function showMyCards() {
  find("my-cards-title").textContent = `My cards (${myCards.length})`;
  find("my-cards-empty").hidden = myCards.length > 0;
  find("delete-all-cards").hidden = myCards.length < 2;
  find("my-card-list").replaceChildren(...myCards.map(makeMyCardItem));
  // Suggests the units you already have
  const units = [...new Set(cards.map((card) => card.unit))];
  find("unit-list").replaceChildren(...units.map((unit) => new Option("", capitalize(unit))));
}

function makeMyCardItem(card) {
  const item = document.createElement("li");
  const words = document.createElement("div");
  const answer = document.createElement("strong");
  answer.textContent = capitalize(card.back);
  const unit = document.createElement("span");
  unit.className = "my-card-unit";
  unit.textContent = capitalize(card.unit);
  words.append(card.front, answer, unit);

  const button = document.createElement("button");
  button.className = "plain-button";
  button.textContent = "Delete";
  button.setAttribute("aria-label", `Delete: ${card.front}`);
  button.addEventListener("click", () => deleteMyCards([card]));
  item.append(words, button);
  return item;
}

// Only ever deletes cards you added. The ones in cards.json are always safe.
function deleteMyCards(unwanted) {
  const kept = myCards.filter((card) => !unwanted.includes(card));
  if (!saveMyCards(kept)) {
    find("add-message").textContent = "Your browser couldn't save that change.";
    return;
  }
  const fronts = new Set(unwanted.map((card) => card.front));
  cards = cards.filter((card) => !fronts.has(card.front));
  for (const front of fronts) {
    delete progress.boxes[front]; // forget which box it was in
  }
  saveProgress();
  updateStatsBar();
  updatePreview();
  showMyCards();
  find("add-message").textContent = `Deleted ${countText(unwanted.length, "card")}.`;
}

function deleteAllMyCards() {
  if (confirm(`Delete all ${myCards.length} cards you added? This can't be undone.`)) {
    deleteMyCards(myCards);
  }
}

// ---------- Buttons ----------

function openMyCards() {
  find("add-message").textContent = "";
  updatePreview();
  showMyCards();
  showScreen("my-cards-screen");
}

// app.js runs this when the game starts
function connectMyCardsButtons() {
  find("open-my-cards").addEventListener("click", openMyCards);
  find("paste-box").addEventListener("input", updatePreview);
  find("add-cards").addEventListener("click", addPastedCards);
  find("delete-all-cards").addEventListener("click", deleteAllMyCards);
}
