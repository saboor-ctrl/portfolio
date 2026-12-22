/** Footer: a shy raccoon that ducks and changes its line when clicked. */
(() => {
  const raccoon = document.getElementById("coon");
  const line = document.getElementById("line");
  const LINES = ["The raccoon is shy. I’m not.", "It says it’s “just browsing.”", "Fine. The raccoon says hi too."];
  let current = 0;

  raccoon.addEventListener("click", () => {
    current = (current + 1) % LINES.length;
    line.textContent = LINES[current];
    raccoon.classList.add("hid");
    setTimeout(() => raccoon.classList.remove("hid"), 700);
  });
})();
