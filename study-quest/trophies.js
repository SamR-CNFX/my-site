// The trophy shelf: badges you earn, and the celebration when you get one.
// This file uses helpers from app.js, and the bosses from boss.js.

// ---------- The badges ----------

// To add a badge, copy one of these. "isEarned" is checked after every answer.
// A badge without "isEarned" is given out by calling earnTrophy("its id").
const TROPHIES = [
  {
    id: "first-study", name: "First Study", picture: "🌱",
    how: "Answer your first card",
    isEarned: () => progress.lastStudyDate !== ""
  },
  {
    id: "streak-3", name: "3-Day Streak", picture: "🔥",
    how: "Study 3 days in a row",
    isEarned: () => progress.streak >= 3
  },
  {
    id: "streak-7", name: "7-Day Streak", picture: "☄️",
    how: "Study 7 days in a row",
    isEarned: () => progress.streak >= 7
  },
  {
    id: "perfect-quiz", name: "100% Perfect Quiz", picture: "💯",
    how: "Get every quiz question right"
  }
];

// Turns each unit's boss into a badge too. boss.js saves these in
// progress.badges, using the unit's name.
function getBossTrophies() {
  // Badges you've won stay on the shelf, even if you delete that unit's cards
  const units = new Set([...getUnits(), ...Object.keys(progress.badges)]);
  return [...units].map((unit) => {
    const boss = getBoss(unit);
    return {
      name: boss.badge,
      picture: boss.badgePicture,
      how: `Beat ${boss.name}`,
      date: progress.badges[unit]
    };
  });
}

// Every badge, with the date you earned it. Locked ones have no date.
function getAllTrophies() {
  const trophies = TROPHIES.map((trophy) => ({ ...trophy, date: progress.trophies[trophy.id] }));
  return [...trophies, ...getBossTrophies()];
}

// ---------- Earning badges ----------

// Looks for badges you've just earned
function checkTrophies() {
  for (const trophy of TROPHIES) {
    if (trophy.isEarned && trophy.isEarned()) {
      earnTrophy(trophy.id);
    }
  }
}

// Saves a badge and celebrates, but only the first time
function earnTrophy(id) {
  if (progress.trophies[id]) {
    return;
  }
  progress.trophies[id] = getDateText(0);
  saveProgress();
  updateTrophyCount();
  celebrate(TROPHIES.find((trophy) => trophy.id === id));
}

// ---------- Pop-ups and celebrations ----------

let waiting = []; // pop-ups that haven't been shown yet

// Every pop-up in the game goes through here, so they take turns.
// "show" is a function that opens the pop-up.
function queuePopup(show) {
  waiting.push(show);
  showNextPopup();
}

// Shows the next pop-up, unless one is already open or a boss's clock is
// ticking. It would be unfair to cover up the question!
function showNextPopup() {
  if (waiting.length === 0 || document.querySelector("dialog[open]") || bossTimer !== null) {
    return;
  }
  const show = waiting.shift();
  show();
}

function celebrate(trophy) {
  queuePopup(() => {
    find("trophy-label").textContent = trophy.label || "New badge!";
    find("trophy-picture").textContent = trophy.picture;
    find("trophy-name").textContent = trophy.name;
    find("trophy-how").textContent = trophy.how;
    makeConfetti("trophy-confetti");
    find("trophy-popup").showModal();
  });
}

// ---------- The shelf ----------

function showTrophyShelf() {
  const trophies = getAllTrophies();
  find("trophy-total").textContent = `You have ${countEarned()} of ${trophies.length} badges.`;
  find("trophy-shelf").replaceChildren(...trophies.map(makeShelfItem));
  showScreen("trophy-screen");
}

function countEarned() {
  return getAllTrophies().filter((trophy) => trophy.date).length;
}

// Makes one badge standing on the shelf
function makeShelfItem(trophy) {
  const item = document.createElement("li");
  item.className = trophy.date ? "trophy" : "trophy locked";
  item.append(
    makeText("trophy-picture", trophy.date ? trophy.picture : "🔒"),
    makeText("trophy-name", trophy.name),
    makeText("trophy-note", trophy.date ? `Earned ${makeFriendlyDate(trophy.date)}` : trophy.how)
  );
  return item;
}

function makeText(className, text) {
  const span = document.createElement("span");
  span.className = className;
  span.textContent = text;
  return span;
}

// Turns "2026-01-31" into "Jan 31, 2026"
function makeFriendlyDate(dateText) {
  const [year, month, day] = dateText.split("-").map(Number);
  const date = new Date(year, month - 1, day); // months start at 0
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

// Shows how many badges you have on the menu button
function updateTrophyCount() {
  find("trophy-count").textContent = `${countEarned()} of ${getAllTrophies().length} badges`;
}

// ---------- Buttons ----------

// app.js runs this when the game starts
function connectTrophyButtons() {
  find("open-trophies").addEventListener("click", showTrophyShelf);
  find("close-trophy").addEventListener("click", () => find("trophy-popup").close());
  // When any pop-up closes, show the next one if there is one
  for (const popup of document.querySelectorAll("dialog")) {
    popup.addEventListener("close", showNextPopup);
  }
}
