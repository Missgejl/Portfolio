const projectFilters = document.querySelectorAll(".project-filter");
const projectCards = document.querySelectorAll(".overview-card");
const projectFilterStatus = document.querySelector("#project-filter-status");

projectFilters.forEach((filterButton) => {
  filterButton.addEventListener("click", () => {
    const selectedCategory = filterButton.dataset.filter;
    let visibleProjects = 0;

    projectFilters.forEach((button) => {
      button.setAttribute("aria-pressed", String(button === filterButton));
    });

    projectCards.forEach((card) => {
      const categories = card.dataset.categories.split(" ");
      const shouldShow = selectedCategory === "all" || categories.includes(selectedCategory);

      card.hidden = !shouldShow;
      if (shouldShow) visibleProjects += 1;
    });

    projectFilterStatus.textContent = `Viser ${visibleProjects} ${visibleProjects === 1 ? "projekt" : "projekter"}`;
  });
});
