
const questionInput = document.getElementById("questionInput");
const sendButton = document.getElementById("sendButton");
const chatMessages = document.getElementById("chatMessages");
const newChatButton = document.getElementById("newChatButton");

const topicInput = document.getElementById("topicInput");
const levelSelect = document.getElementById("levelSelect");
const languageSelect = document.getElementById("languageSelect");
const customLanguageField = document.getElementById("customLanguageField");
const customLanguageInput = document.getElementById("customLanguageInput");

// Show or hide the custom language input
languageSelect.addEventListener("change", function () {
    const isCustom = languageSelect.value === "custom";

    customLanguageField.hidden = !isCustom;

    if (isCustom) {
        customLanguageInput.focus();
    } else {
        customLanguageInput.value = "";
    }
});

// Automatically scroll to the latest message
function scrollToLatest() {
    requestAnimationFrame(() => {
        chatMessages.scrollTop = chatMessages.scrollHeight;

        const latestMessage = chatMessages.lastElementChild;

        if (latestMessage) {
            latestMessage.scrollIntoView({
                behavior: "smooth",
                block: "end"
            });
        }
    });
}

async function sendMessage() {

    const question = questionInput.value.trim();

    if (!question) {
        alert("Please enter a question!");
        return;
    }

    // Get personalisation settings
    const topic = topicInput.value.trim();
    const level = levelSelect.value;

    let language = languageSelect.value;

    if (language === "custom") {
        language = customLanguageInput.value.trim();

        if (!language) {
            alert("Please enter your preferred language!");
            customLanguageInput.focus();
            return;
        }
    }

    // Prepare personalised instructions for LearnAI
    const personalisedQuestion = `
Preferred response language: ${language}.
Student learning level: ${level}.
Learning topic: ${topic || "Use the topic from the question"}.

Please explain the answer in ${language}.
Adjust the explanation to the ${level} level.
Use simple language and helpful examples when appropriate.

Student's question: ${question}
`;

    // Display the student's original question
    const userMessage = document.createElement("div");
    userMessage.className = "user-message";
    userMessage.textContent = "You: " + question;

    chatMessages.appendChild(userMessage);
    scrollToLatest();

    questionInput.value = "";
    sendButton.disabled = true;

    // Create loading message
    const loadingMessage = document.createElement("div");
    loadingMessage.className = "bot-message";

    loadingMessage.innerHTML =
        "<strong>LearnAI:</strong> " +
        '<span class="loading-text">Understanding your question</span>' +
        '<span class="loading-dots"></span>';

    chatMessages.appendChild(loadingMessage);
    scrollToLatest();

    const loadingMessages = [
        "Understanding your question",
        "Preparing your answer",
        "Finding useful examples",
        "Almost ready"
    ];

    let messageIndex = 0;

    const messageInterval = setInterval(() => {
        messageIndex = (messageIndex + 1) % loadingMessages.length;

        const loadingText =
            loadingMessage.querySelector(".loading-text");

        if (loadingText) {
            loadingText.textContent =
                loadingMessages[messageIndex];
        }
    }, 3000);

    let dotCount = 0;

    const dotInterval = setInterval(() => {
        dotCount = (dotCount + 1) % 4;

        const dots =
            loadingMessage.querySelector(".loading-dots");

        if (dots) {
            dots.textContent = ".".repeat(dotCount);
        }
    }, 500);

    function stopLoading() {
        clearInterval(messageInterval);
        clearInterval(dotInterval);
    }

    const controller = new AbortController();

    const timeoutId = setTimeout(() => {
        controller.abort();
    }, 90000);

    try {

        const response = await fetch("/ask", {
            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                question: personalisedQuestion
            }),

            signal: controller.signal
        });

        const data = await response.json();

        stopLoading();

        if (!response.ok) {
            loadingMessage.textContent =
                "LearnAI: " +
                (data.answer || "Something went wrong.");

            scrollToLatest();
            return;
        }

        loadingMessage.innerHTML =
            "<strong>LearnAI:</strong><br>" +
            DOMPurify.sanitize(
                marked.parse(data.answer || "No answer received.")
            );

        scrollToLatest();

    } catch (error) {

        stopLoading();

        console.error("LearnAI ERROR:", error);

        if (error.name === "AbortError") {
            loadingMessage.textContent =
                "LearnAI is taking longer than expected. Please try again.";
        } else {
            loadingMessage.textContent =
                "LearnAI Error: " + error.message;
        }

        scrollToLatest();

    } finally {

        clearTimeout(timeoutId);
        stopLoading();

        sendButton.disabled = false;
        questionInput.focus();
    }
}

// Send button
sendButton.addEventListener("click", sendMessage);

// Enter key
questionInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
        sendMessage();
    }
});

// New Chat button
newChatButton.addEventListener("click", function () {
    chatMessages.innerHTML = "";
    questionInput.value = "";
    questionInput.focus();
    scrollToLatest();
});
