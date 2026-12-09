// ========================================
// 1. APPLICATION INITIALIZATION
// ========================================

document.addEventListener("DOMContentLoaded", function () {

    const tabButtons = document.querySelectorAll(".tab-button");
    const tabContents = document.querySelectorAll(".tab-content");


    // ========================================
    // 2. TAB SWITCHING
    // ========================================

    function switchTab(tabId) {

        // Check whether the target tab exists
        const targetTab = document.getElementById(tabId);

        if (!targetTab) {
            console.error("Tab not found:", tabId);
            return;
        }

        // Update tab buttons
        tabButtons.forEach(function (button) {

            const isActive = button.dataset.tab === tabId;

            button.classList.toggle("active", isActive);
            button.setAttribute("aria-selected", String(isActive));

        });

        // Update tab contents
        tabContents.forEach(function (content) {

            const isActive = content.id === tabId;

            content.classList.toggle("active", isActive);
            content.hidden = !isActive;

        });

    }


    // ========================================
    // 3. EVENT LISTENERS
    // ========================================

    tabButtons.forEach(function (button) {

        button.addEventListener("click", function () {

            switchTab(button.dataset.tab);

        });

    });


    // ========================================
    // 4. DEFAULT TAB
    // ========================================

    switchTab("tab-theory");

    console.log("AR Simulator initialized successfully.");

});