// 1. Put the current year in the footer
document.querySelector("#year").textContent = new Date().getFullYear();

// 2. Highlight the menu link for the section on screen
const sections = document.querySelectorAll("main section");
const menuLinks = document.querySelectorAll(".nav-links a");
const tabHighlight = document.querySelector(".tab-highlight");

function highlightMenu() {
  let currentId = "home";

  // The current section is the last one whose top has passed
  // a line 120 pixels down the screen, just below the menu bar
  sections.forEach((section) => {
    if (section.getBoundingClientRect().top <= 120) {
      currentId = section.id;
    }
  });

  // The last section is short, so it may never reach that line.
  // If we're at the bottom of the page, pick it anyway.
  const pageBottom = document.documentElement.scrollHeight;
  if (window.scrollY > 0 && window.scrollY + window.innerHeight >= pageBottom - 2) {
    currentId = sections[sections.length - 1].id;
  }

  // Add "active" to the matching link and remove it from the others
  let activeLink = null;
  menuLinks.forEach((link) => {
    const isActive = link.getAttribute("href") === "#" + currentId;
    link.classList.toggle("active", isActive);
    if (isActive) {
      activeLink = link;
    }
  });

  // Slide the highlight behind the active tab, or hide it at the top of the page
  tabHighlight.classList.toggle("showing", activeLink !== null);
  if (activeLink) {
    tabHighlight.style.width = activeLink.offsetWidth + "px";
    tabHighlight.style.transform = `translateX(${activeLink.offsetLeft}px)`;
  }
}

// Run it when the page scrolls or changes size, and once at the start
window.addEventListener("scroll", highlightMenu);
window.addEventListener("resize", highlightMenu);
highlightMenu();

// 3. Dark mode button
const page = document.documentElement;
const themeButton = document.querySelector(".theme-toggle");

// Tells screen readers whether dark mode is on
function updateThemeButton() {
  themeButton.setAttribute("aria-pressed", page.dataset.theme === "dark");
}

themeButton.addEventListener("click", () => {
  // Switch to the opposite of the current mode
  const newTheme = page.dataset.theme === "dark" ? "light" : "dark";
  page.dataset.theme = newTheme;
  updateThemeButton();

  // localStorage is a small notebook the browser keeps for this site.
  // The script at the top of index.html reads it when the page loads.
  try {
    localStorage.setItem("theme", newTheme);
  } catch (error) {
    // Saving is blocked, so the choice only lasts until the page closes
  }
});

updateThemeButton();

// 4. Typing effect for the tagline
const tagline = document.querySelector(".tagline");
const lessMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const START_DELAY = 900; // wait for the name to slide in (1000 = 1 second)
const TYPING_SPEED = 55; // time between letters. Smaller is faster.

function typeTagline() {
  const words = tagline.textContent;
  const typed = document.createElement("span");
  const untyped = document.createElement("span");
  typed.className = "typed";
  untyped.className = "untyped";
  untyped.textContent = words;
  tagline.replaceChildren(typed, untyped);

  let count = 0;

  function typeNextLetter() {
    count = count + 1;
    typed.textContent = words.slice(0, count);
    untyped.textContent = words.slice(count);

    if (count < words.length) {
      setTimeout(typeNextLetter, TYPING_SPEED);
    } else {
      typed.classList.add("finished"); // the cursor blinks, then disappears
    }
  }

  setTimeout(typeNextLetter, START_DELAY);
}

// 5. Eclipse opening: when it ends, the name slides in and the typing starts
let openingFinished = false;

function finishOpening() {
  if (openingFinished) {
    return; // it already ended, so don't start the typing twice
  }
  openingFinished = true;
  page.classList.remove("opening"); // CSS fades out the eclipse and slides in the name
  typeTagline();
}

// Some people set their computer to show less movement.
// They skip the opening and see the whole tagline straight away.
if (!lessMotion) {
  // sky.js draws the eclipse, then calls finishOpening.
  // If something goes wrong, skip straight to the page.
  try {
    window.playEclipse(finishOpening);
  } catch (error) {
    finishOpening();
  }

  // Clicking, scrolling or pressing a key skips the opening
  ["pointerdown", "wheel", "keydown"].forEach((action) => {
    window.addEventListener(action, finishOpening, { once: true, passive: true });
  });
}
