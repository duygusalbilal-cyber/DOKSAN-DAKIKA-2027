(() => {
  const splash = document.getElementById("dd27-splash");
  const status = document.getElementById("dd27-startup-status");
  if (!splash || !status) return;

  const visibleUntil = performance.now() + 2400;
  let timer;
  function update(event) {
    const {message, ready} = event.detail;
    status.textContent = message;
    if (!ready || timer !== undefined) return;

    splash.setAttribute("aria-busy", "false");
    timer = window.setTimeout(() => {
      window.removeEventListener("dd27:startup", update);
      splash.remove();
    }, Math.max(0, visibleUntil - performance.now()));
  }

  window.addEventListener("dd27:startup", update);
})();
