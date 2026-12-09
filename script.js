
const questionInput = document.getElementById("questionInput");
const sendButton = document.getElementById("sendButton");
const chatMessages = document.getElementById("chatMessages");
const newChatButton = document.getElementById("newChatButton");

async function sendMessage() {

    const question = questionInput.value.trim();

    if (!question) {
        alert("Please enter a question!");
        return;
    }

    const userMessage = document.createElement("div");
    userMessage.className = "user-message";
    userMessage.textContent = "You: " + question;
    chatMessages.appendChild(userMessage);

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

    // Loading messages
    const loadingMessages = [
        "Understanding your question",
        "Preparing your answer",
        "Finding useful examples",
        "Almost ready"
    ];

    let messageIndex = 0;

    const messageInterval = setInterval(() => {
        messageIndex = (messageIndex + 1) % loadingMessages.length;

        const loadingText = loadingMessage.querySelector(".loading-text");

        if (loadingText) {
            loadingText.textContent = loadingMessages[messageIndex];
        }
    }, 3000);

    // Animated dots
    let dotCount = 0;

    const dotInterval = setInterval(() => {
        dotCount = (dotCount + 1) % 4;

        const dots = loadingMessage.querySelector(".loading-dots");

        if (dots) {
            dots.textContent = ".".repeat(dotCount);
        }
    }, 500);

    // Stop loading animations
    function stopLoading() {
        clearInterval(messageInterval);
        clearInterval(dotInterval);
    }

    // Request timeout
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
            body: JSON.stringify({ question: question }),
            signal: controller.signal
        });

        const data = await response.json();

        stopLoading();

        if (!response.ok) {
            loadingMessage.textContent =
                "LearnAI: " + (data.answer || "Something went wrong.");
            return;
        }

        loadingMessage.innerHTML =
            "<strong>LearnAI:</strong><br>" +
            DOMPurify.sanitize(
                marked.parse(data.answer || "No answer received.")
            );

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

    } finally {

        clearTimeout(timeoutId);
        stopLoading();
        sendButton.disabled = false;

    }
}

// Send button
sendButton.addEventListener("click", sendMessage);

// Enter key
questionInput.addEventListener("keydown", function(event) {
    if (event.key === "Enter") {
        sendMessage();
    }
});

// New Chat button
newChatButton.addEventListener("click", function () {
    chatMessages.innerHTML = "";
    questionInput.value = "";
    questionInput.focus();
});
