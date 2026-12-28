const API = "https://pokeapi.co/api/v2/pokemon";
const CARDS_TO_SHOW = 12;   // try changing this!

// Find the parts of the page we need
const form = document.querySelector("#search-form");
const searchBox = document.querySelector("#search-box");
const message = document.querySelector("#message");
const tryAgain = document.querySelector("#try-again");
const spinner = document.querySelector("#spinner");
const cards = document.querySelector("#cards");
const favoritesButton = document.querySelector("#favorites-button");
const details = document.querySelector("#details");
const detailsContent = document.querySelector("#details-content");

let allPokemon = [];    // every name and web address, loaded once
let searchNumber = 0;   // counts searches, so old slow ones can be ignored
let lastSearch = "";    // what to search for when Try Again is clicked

let favorites = loadFavorites();   // a list of names, like ["pikachu", "mew"]
let showingFavorites = false;      // true while the Favorites list is open

// ---------- Favorites ----------

// Read the saved list. Like json.load() in Python.
function loadFavorites() {
  try {
    const saved = JSON.parse(localStorage.getItem("favorites"));
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    return [];   // nothing we can read, so start empty
  }
}

// Save the list in the browser. Like json.dump() in Python.
function saveFavorites() {
  try {
    localStorage.setItem("favorites", JSON.stringify(favorites));
  } catch (error) {
    console.warn("Couldn't save favorites:", error);
  }
}

function updateFavoritesButton() {
  favoritesButton.textContent = showingFavorites
    ? "Back to all Pokémon"
    : `Favorites (${favorites.length})`;
}

function favoritesMessage() {
  if (favorites.length === 0) {
    return "No favorites yet. Click the heart on a card to save one.";
  }
  return `Your favorites: ${favorites.length}`;
}

function updateHeart(heart, name) {
  const saved = favorites.includes(name);
  heart.textContent = saved ? "♥" : "♡";
  heart.setAttribute("aria-label", "Favorite " + niceName(name));
  heart.setAttribute("aria-pressed", saved);
}

// Add the Pokemon if it isn't a favorite, or remove it if it is
function toggleFavorite(name, heart, card) {
  if (favorites.includes(name)) {
    favorites = favorites.filter(favorite => favorite !== name);
  } else {
    favorites.push(name);
  }
  saveFavorites();
  updateHeart(heart, name);
  updateFavoritesButton();

  // In the Favorites list, a removed Pokemon's card goes away
  if (showingFavorites) {
    card.remove();
    message.textContent = favoritesMessage();
    favoritesButton.focus();
  }
}

// ---------- Getting data ----------

// Ask a web address for data. Like requests.get() and .json() in Python.
async function getData(url) {
  const response = await fetch(url);
  if (!response.ok) {
    const error = new Error("Status " + response.status);
    error.status = response.status;   // remember that the site did answer
    throw error;
  }
  return await response.json();
}

// Pick a friendly message for what went wrong
function errorMessage(error) {
  if (error.status) {
    return "PokeAPI is having trouble right now. Wait a moment, then try again.";
  }
  return "Couldn't connect to PokeAPI. Check your internet, then try again.";
}

// Make typed words look like PokeAPI's names: " Mr Mime" becomes "mr-mime"
function cleanText(text) {
  return text.trim().toLowerCase().replace(/\s+/g, "-");
}

// Find Pokemon whose name contains the text, then show them as cards.
// When the Favorites list is open, show the favorites instead.
async function search(text) {
  searchNumber = searchNumber + 1;
  const mySearch = searchNumber;
  lastSearch = text;

  cards.replaceChildren();
  message.textContent = "";
  tryAgain.hidden = true;
  spinner.hidden = false;

  try {
    let matches;
    let firstFew;

    if (showingFavorites) {
      matches = favorites.map(name => ({ name: name, url: API + "/" + name }));
      firstFew = matches;   // show every favorite
    } else {
      // Get the big list of names, but only the first time
      if (allPokemon.length === 0) {
        const list = await getData(API + "?limit=2000");
        allPokemon = list.results;
      }
      const wanted = cleanText(text);
      matches = allPokemon.filter(p => p.name.includes(wanted));
      firstFew = matches.slice(0, CARDS_TO_SHOW);
    }

    // Ask for all of these at once, and wait until every answer is back
    const pokemonList = await Promise.all(firstFew.map(p => getData(p.url)));

    // A newer search has started, so forget this one
    if (mySearch !== searchNumber) return;

    if (showingFavorites) {
      message.textContent = favoritesMessage();
    } else if (matches.length === 0) {
      message.textContent = `No matches for "${text.trim()}". Check the spelling and try again.`;
    } else {
      message.textContent = `Showing ${firstFew.length} of ${matches.length} Pokémon`;
    }

    for (const pokemon of pokemonList) {
      cards.append(makeCard(pokemon));
    }
  } catch (error) {
    console.warn("Search failed:", error);
    if (mySearch === searchNumber) {
      message.textContent = errorMessage(error);
      tryAgain.hidden = false;
    }
  } finally {
    // This runs whether it worked or not
    if (mySearch === searchNumber) spinner.hidden = true;
  }
}

// ---------- Building the page ----------

// Make one piece of the page, such as <span class="name">pikachu</span>
function make(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

// "mr-mime" becomes "Mr Mime"
function niceName(name) {
  return name
    .split("-")
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function makePicture(pokemon) {
  const art = pokemon.sprites.other?.["official-artwork"]?.front_default;
  const url = art || pokemon.sprites.front_default;
  if (!url) return make("span", "picture no-picture", "No picture");

  const picture = make("img", "picture");
  picture.src = url;
  picture.alt = niceName(pokemon.name);
  return picture;
}

function makeTypes(pokemon) {
  const row = make("span", "types");
  for (const item of pokemon.types) {
    const type = item.type.name;
    const badge = make("span", "type type-" + type, niceName(type));
    badge.style.setProperty("--type-color", typeColor(type));
    row.append(badge);
  }
  return row;
}

// Use the color from style.css, or gray for a type we don't know
function typeColor(type) {
  return `var(--${type}, #d5dae1)`;
}

// Color a card or the details view to match the Pokemon's types
function setTypeColors(element, pokemon) {
  const first = pokemon.types[0].type.name;
  const second = pokemon.types[1]?.type.name || first;   // some have only one type
  element.style.setProperty("--color1", typeColor(first));
  element.style.setProperty("--color2", typeColor(second));
}

const STAT_NAMES = {
  "hp": "HP",
  "attack": "Attack",
  "defense": "Defense",
  "special-attack": "Sp. Atk",
  "special-defense": "Sp. Def",
  "speed": "Speed"
};

function makeStats(pokemon) {
  const box = make("span", "stats");
  for (const item of pokemon.stats) {
    const row = make("span", "stat");
    const bar = make("span", "bar");
    const fill = make("span", "bar-fill");
    fill.style.width = (item.base_stat / 255) * 100 + "%";   // 255 is the highest
    bar.append(fill);

    const label = STAT_NAMES[item.stat.name] || niceName(item.stat.name);
    row.append(make("span", "", label), make("span", "stat-number", item.base_stat), bar);
    box.append(row);
  }
  return box;
}

function makeCard(pokemon) {
  const card = make("div", "card");
  setTypeColors(card, pokemon);

  // The big part of the card opens the details
  const openButton = make("button", "card-open");
  openButton.type = "button";
  openButton.append(
    makePicture(pokemon),
    make("span", "number", "#" + pokemon.id),
    make("span", "name", niceName(pokemon.name)),
    makeTypes(pokemon),
    makeStats(pokemon)
  );
  openButton.addEventListener("click", () => showDetails(pokemon));

  // The heart in the corner saves it as a favorite
  const heart = make("button", "heart");
  heart.type = "button";
  updateHeart(heart, pokemon.name);
  heart.addEventListener("click", () => toggleFavorite(pokemon.name, heart, card));

  // The button at the bottom picks it for the Compare view
  const pickButton = make("button", "compare-pick");
  pickButton.type = "button";
  pickButton.dataset.name = pokemon.name;
  updatePickButton(pickButton);
  pickButton.addEventListener("click", () => togglePick(pokemon));

  card.append(openButton, heart, pickButton);
  return card;
}

function showDetails(pokemon) {
  const title = make("h2", "", niceName(pokemon.name));
  title.id = "details-name";

  // PokeAPI counts height and weight in tenths, so divide by 10
  const facts = make("dl", "facts");
  const abilities = pokemon.abilities.map(a => niceName(a.ability.name)).join(", ");
  facts.append(
    make("dt", "", "Height"), make("dd", "", pokemon.height / 10 + " m"),
    make("dt", "", "Weight"), make("dd", "", pokemon.weight / 10 + " kg"),
    make("dt", "", "Abilities"), make("dd", "", abilities || "None listed")
  );

  detailsContent.replaceChildren(
    makePicture(pokemon),
    make("span", "number", "#" + pokemon.id),
    title,
    makeTypes(pokemon),
    facts,
    makeStats(pokemon),
    makeTradingCard(pokemon)
  );
  setTypeColors(details, pokemon);
  details.showModal();
}

// ---------- Trading card and attacks (our second API, TCGdex) ----------

const CARD_API = "https://api.tcgdex.net/v2/en/cards";

// Keep only plain letters and numbers, so "mr-mime" matches "Mr. Mime"
function simpleName(name) {
  return name
    .toLowerCase()
    .replace("♀", "f")
    .replace("♂", "m")
    .normalize("NFD")   // splits letters like é into e and its accent
    .replace(/[^a-z0-9]/g, "");
}

// Find a trading card that has a picture and at least one attack
async function findTradingCard(pokemon) {
  const name = pokemon.species.name;   // "charizard", even for Charizard Mega X

  // Search with 4 letters of the longest word, then keep the exact matches.
  // Punctuation can differ: PokeAPI has "farfetchd", TCGdex has "Farfetch'd".
  const longestWord = name.split("-").sort((a, b) => b.length - a.length)[0];
  const found = await getData(CARD_API + "?name=" + encodeURIComponent(longestWord.slice(0, 4)));
  const matches = found.filter(c => c.image && simpleName(c.name) === simpleName(name));

  // Some cards have no attacks, so try up to 5
  for (const match of matches.slice(0, 5)) {
    const card = await getData(CARD_API + "/" + encodeURIComponent(match.id));
    if (card.attacks?.length > 0) return card;
  }
  return null;
}

// Make the trading card part of the details view. It loads by itself,
// so the rest of the details still work if TCGdex is down.
function makeTradingCard(pokemon) {
  const section = make("section", "trading-card");
  const content = make("div");
  section.append(make("h3", "", "Trading card attacks"), content);

  async function load() {
    const loading = make("div", "card-spinner");
    loading.setAttribute("role", "status");
    loading.setAttribute("aria-label", "Loading trading card");
    content.replaceChildren(loading);

    try {
      const card = await findTradingCard(pokemon);
      if (card) {
        content.replaceChildren(makeCardRow(card));
      } else {
        content.replaceChildren(make("p", "", "No trading card found for this Pokémon."));
      }
    } catch (error) {
      console.warn("Trading card failed:", error);
      const retry = make("button", "card-retry", "Try Again");
      retry.type = "button";
      retry.addEventListener("click", load);
      content.replaceChildren(make("p", "", "Couldn't load the trading card."), retry);
    }
  }

  load();
  return section;
}

// The card's picture, with its attacks next to it
function makeCardRow(card) {
  const row = make("div", "card-row");
  const picture = make("img", "card-picture");
  picture.src = card.image + "/high.webp";
  picture.alt = card.name + " trading card";
  picture.addEventListener("error", () => picture.remove());   // no broken picture

  const info = make("div", "card-info");
  info.append(make("p", "", "From the set: " + card.set.name));

  for (const attack of card.attacks) {
    const box = make("div", "attack");
    const top = make("div", "attack-top");
    top.append(make("span", "", attack.name));
    if (attack.damage) top.append(make("span", "", attack.damage + " damage"));
    box.append(top);

    // Some descriptions have HTML tags like <em> in them, so take those out
    const effect = (attack.effect || "").replace(/<[^>]*>/g, "");
    box.append(make("p", "attack-effect", effect));
    info.append(box);
  }

  row.append(picture, info);
  return row;
}

// ---------- Compare ----------

const compareBar = document.querySelector("#compare-bar");
const compareText = document.querySelector("#compare-text");
const compareNow = document.querySelector("#compare-now");
const compareView = document.querySelector("#compare");
const compareTable = document.querySelector("#compare-table");

const COMPARE_COLORS = ["#2a78d6", "#eb6834"];   // first pick blue, second orange

let picked = [];           // the Pokemon picked to compare, two at most
let compareChart = null;   // the chart on the page right now

function isPicked(name) {
  return picked.some(pokemon => pokemon.name === name);
}

// Pick a Pokemon, or un-pick it if it was already picked
function togglePick(pokemon) {
  if (isPicked(pokemon.name)) {
    picked = picked.filter(p => p.name !== pokemon.name);
  } else if (picked.length < 2) {
    picked.push(pokemon);
  }
  updateCompare();
}

function updatePickButton(button) {
  const name = button.dataset.name;
  const on = isPicked(name);
  button.textContent = on ? "Picked ✓" : "Compare";
  button.setAttribute("aria-label", "Compare " + niceName(name));
  button.setAttribute("aria-pressed", on);
  button.disabled = picked.length === 2 && !on;   // two is the most you can pick
}

// Make the buttons and the bottom bar match what is picked
function updateCompare() {
  document.querySelectorAll(".compare-pick").forEach(updatePickButton);
  compareBar.hidden = picked.length === 0;
  compareNow.disabled = picked.length < 2;

  const names = picked.map(p => niceName(p.name));
  if (names.length === 1) compareText.textContent = names[0] + " picked. Pick one more.";
  if (names.length === 2) compareText.textContent = names[0] + " vs " + names[1];
}

function showCompare() {
  const [first, second] = picked;
  const labels = first.stats.map(s => STAT_NAMES[s.stat.name] || niceName(s.stat.name));
  document.querySelector("#compare-title").textContent =
    niceName(first.name) + " vs " + niceName(second.name);

  makeCompareTable(labels);
  compareView.showModal();   // open it first, so the chart knows how big to be

  // If Chart.js didn't load, the table still shows the numbers
  const chartWorks = typeof Chart !== "undefined";
  document.querySelector("#chart-error").hidden = chartWorks;
  document.querySelector("#chart-box").hidden = !chartWorks;
  if (chartWorks) drawChart(labels);
}

function drawChart(labels) {
  if (compareChart) compareChart.destroy();   // clear away the old chart

  compareChart = new Chart(document.querySelector("#compare-chart"), {
    type: "bar",
    data: {
      labels: labels,
      // One set of bars for each Pokemon
      datasets: picked.map((pokemon, i) => ({
        label: niceName(pokemon.name),
        data: pokemon.stats.map(s => s.base_stat),
        backgroundColor: COMPARE_COLORS[i],
        borderColor: "white",
        borderWidth: { left: 1, right: 1 },   // a small gap between the bars
        borderRadius: 4,
        maxBarThickness: 28
      }))
    },
    options: {
      maintainAspectRatio: false,   // fill the box instead
      interaction: { mode: "index", intersect: false },   // hovering shows both numbers
      plugins: { legend: { labels: { color: "#22252b" } } },
      scales: {
        x: { grid: { display: false }, ticks: { color: "#5b626d", autoSkip: false } },
        y: { beginAtZero: true, grid: { color: "#e2e6eb" }, ticks: { color: "#5b626d" } }
      }
    }
  });
}

// Make one row of the table: a label, then a number for each Pokemon
function makeRow(label, numbers) {
  const row = make("tr");
  const heading = make("th", "", label);
  heading.scope = "row";
  row.append(heading, ...numbers.map(number => make("td", "", number)));
  return row;
}

function makeCompareTable(labels) {
  const head = make("thead");
  const headRow = make("tr");
  headRow.append(make("td"));
  picked.forEach((pokemon, i) => {
    const heading = make("th");
    heading.scope = "col";
    const swatch = make("span", "swatch");
    swatch.style.background = COMPARE_COLORS[i];
    heading.append(swatch, niceName(pokemon.name));
    headRow.append(heading);
  });
  head.append(headRow);

  const body = make("tbody");
  labels.forEach((label, i) => {
    body.append(makeRow(label, picked.map(p => p.stats[i].base_stat)));
  });

  const totals = picked.map(p => p.stats.reduce((sum, s) => sum + s.base_stat, 0));
  body.append(makeRow("Total", totals));
  compareTable.replaceChildren(head, body);
}

compareNow.addEventListener("click", showCompare);
document.querySelector("#close-compare").addEventListener("click", () => compareView.close());
document.querySelector("#compare-clear").addEventListener("click", () => {
  picked = [];
  updateCompare();
});

// ---------- Search suggestions ----------

const suggestions = document.querySelector("#suggestions");
const MOST_SUGGESTIONS = 8;
let highlighted = -1;   // which suggestion the arrow keys are on (-1 means none)

// Find names for what has been typed so far. No fetch needed: we have the list!
function findSuggestions(text) {
  const wanted = cleanText(text);
  if (wanted === "") return [];

  const names = allPokemon.map(p => p.name).filter(name => name.includes(wanted));
  // Names that start with the text go first
  const starts = names.filter(name => name.startsWith(wanted));
  const others = names.filter(name => !name.startsWith(wanted));
  return [...starts, ...others].slice(0, MOST_SUGGESTIONS);
}

function showSuggestions() {
  const names = findSuggestions(searchBox.value);
  suggestions.replaceChildren(...names.map((name, i) => {
    const item = make("li", "", niceName(name));
    item.id = "suggestion-" + i;
    item.setAttribute("role", "option");
    item.addEventListener("click", () => chooseSuggestion(item));
    return item;
  }));
  suggestions.hidden = names.length === 0;
  searchBox.setAttribute("aria-expanded", names.length > 0);
  highlight(-1);
}

function hideSuggestions() {
  suggestions.hidden = true;
  searchBox.setAttribute("aria-expanded", false);
  highlight(-1);
}

function highlight(number) {
  highlighted = number;
  [...suggestions.children].forEach((item, i) => {
    item.setAttribute("aria-selected", i === number);
  });
  if (number === -1) {
    searchBox.removeAttribute("aria-activedescendant");
  } else {
    searchBox.setAttribute("aria-activedescendant", "suggestion-" + number);
  }
}

// Put the name in the search box and search for it
function chooseSuggestion(item) {
  searchBox.value = item.textContent;
  form.requestSubmit();
}

searchBox.addEventListener("input", showSuggestions);   // runs on every letter
searchBox.addEventListener("blur", hideSuggestions);    // runs when you leave the box
suggestions.addEventListener("mousedown", event => event.preventDefault());   // stay in the box while clicking

searchBox.addEventListener("keydown", event => {
  if (suggestions.hidden) return;
  const count = suggestions.children.length;

  if (event.key === "ArrowDown") {
    event.preventDefault();
    highlight((highlighted + 1) % count);   // after the last one, go back to the first
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    highlight(highlighted <= 0 ? count - 1 : highlighted - 1);
  } else if (event.key === "Enter" && highlighted >= 0) {
    event.preventDefault();
    chooseSuggestion(suggestions.children[highlighted]);
  } else if (event.key === "Escape") {
    event.preventDefault();
    hideSuggestions();
  }
});

// ---------- Listening for clicks and searches ----------

form.addEventListener("submit", event => {
  event.preventDefault();   // stops the page from reloading
  hideSuggestions();
  showingFavorites = false;   // searching always looks through all Pokemon
  updateFavoritesButton();
  search(searchBox.value);
});

// Switch between the Favorites list and all Pokemon
favoritesButton.addEventListener("click", () => {
  showingFavorites = !showingFavorites;
  updateFavoritesButton();
  search(lastSearch);
});

tryAgain.addEventListener("click", () => search(lastSearch));

document.querySelector("#close-details").addEventListener("click", () => details.close());

// Show the first few Pokemon when the page opens
updateFavoritesButton();
search("");
