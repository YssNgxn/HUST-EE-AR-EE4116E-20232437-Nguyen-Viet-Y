// ========================================
// 1. THEORY INITIALIZATION
// ========================================

document.addEventListener("DOMContentLoaded", function () {

    const theoryButtons = document.querySelectorAll(".theory-button");
    const theoryTopics = document.querySelectorAll(".theory-topic");

    if (theoryButtons.length === 0) {
        return;
    }


    // ========================================
    // 2. TOPIC SWITCHING
    // ========================================

    function switchTheoryTopic(topicId) {

        const targetTopic = document.getElementById(topicId);

        if (!targetTopic) {
            console.error("Theory topic not found:", topicId);
            return;
        }

        theoryButtons.forEach(function (button) {

            const isActive = button.dataset.topic === topicId;

            button.classList.toggle("active", isActive);
            button.setAttribute("aria-pressed", String(isActive));

        });

        theoryTopics.forEach(function (topic) {

            const isActive = topic.id === topicId;

            topic.classList.toggle("active", isActive);
            topic.hidden = !isActive;

        });

    }


    // ========================================
    // 3. EVENT LISTENERS
    // ========================================

    theoryButtons.forEach(function (button) {

        button.addEventListener("click", function () {

            switchTheoryTopic(button.dataset.topic);

        });

    });


    // ========================================
    // 4. DEFAULT TOPIC
    // ========================================

    switchTheoryTopic("theory-introduction");

    console.log("Theory module initialized successfully.");

});