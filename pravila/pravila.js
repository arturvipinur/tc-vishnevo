(function () {
  var tocToggle = document.getElementById("pr-toc-toggle");
  var tocPanel = document.getElementById("pr-toc-panel");
  if (tocToggle && tocPanel) {
    tocToggle.addEventListener("click", function () {
      var open = tocPanel.classList.toggle("is-open");
      tocToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    if (window.matchMedia("(min-width: 961px)").matches) {
      tocPanel.classList.add("is-open");
      tocToggle.setAttribute("aria-expanded", "true");
    }
  }

  var printBtn = document.getElementById("pr-print");
  if (printBtn) {
    printBtn.addEventListener("click", function () {
      window.print();
    });
  }

  var topBtn = document.getElementById("pr-to-top");
  if (topBtn) {
    window.addEventListener(
      "scroll",
      function () {
        if (window.scrollY > 400) {
          topBtn.classList.add("is-visible");
        } else {
          topBtn.classList.remove("is-visible");
        }
      },
      { passive: true }
    );
    topBtn.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }
})();