// 1. Put the current year in the footer
document.querySelector("#year").textContent = new Date().getFullYear();

// 2. Highlight the menu link for the section on screen
const sections = document.querySelectorAll("main section");
const menuLinks = document.querySelectorAll(".nav-links a");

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
  menuLinks.forEach((link) => {
    link.classList.toggle("active", link.getAttribute("href") === "#" + currentId);
  });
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
