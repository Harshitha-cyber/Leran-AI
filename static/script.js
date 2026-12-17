
const questionInput = document.getElementById("questionInput");
const sendButton = document.getElementById("sendButton");
const chatMessages = document.getElementById("chatMessages");
const newChatButton = document.getElementById("newChatButton");

const topicInput = document.getElementById("topicInput");
const levelSelect = document.getElementById("levelSelect");
const languageSelect = document.getElementById("languageSelect");
const customLanguageField = document.getElementById("customLanguageField");
const customLanguageInput = document.getElementById("customLanguageInput");

const fileInput = document.getElementById("fileInput");
const filePreview = document.getElementById("filePreview");
const fileName = document.getElementById("fileName");
const removeFileButton = document.getElementById("removeFileButton");

let selectedFile = null;

const allowedExtensions = ["pdf", "docx", "txt", "jpg", "jpeg", "png"];
const maxFileSize = 10 * 1024 * 1024;

// Show or hide custom language input
languageSelect.addEventListener("change", () => {
    if (languageSelect.value === "custom") {
        customLanguageField.hidden = false;
    } else {
        customLanguageField.hidden = true;
        customLanguageInput.value = "";
    }
});

// Select a file
fileInput.addEventListener("change", () => {
    const file = fileInput.files[0];

    if (!file) return;

    const extension = file.name.split(".").pop().toLowerCase();

    if (!allowedExtensions.includes(extension)) {
        alert("Unsupported file type. Please upload PDF, DOCX, TXT, JPG, JPEG or PNG.");
        fileInput.value = "";
        return;
    }

    if (file.size > maxFileSize) {
        alert("File is too large. Please choose a file smaller than 10 MB.");
        fileInput.value = "";
        return;
    }

    selectedFile = file;
    fileName.textContent = "📎 " + file.name;
    filePreview.hidden = false;
});

// Remove selected file
removeFileButton.addEventListener("click", () => {
    selectedFile = null;
    fileInput.value = "";
    filePreview.hidden = true;
    fileName.textContent = "";
});

// Scroll to latest message
function scrollToLatest() {
    requestAnimationFrame(() => {
        chatMessages.scrollTop = chatMessages.scrollHeight;

        const lastMessage = chatMessages.lastElementChild;

        if (lastMessage) {
            lastMessage.scrollIntoView({
                behavior: "smooth",
                block: "end"
            });
        }
    });
}

// Add a message to the chat
function addMessage(sender, content, isHTML = false) {
    const message = document.createElement("div");
    message.className = sender.toLowerCase() + "-message";

    const heading = document.createElement("strong");
    heading.textContent = sender + ":";
    message.appendChild(heading);

    const body = document.createElement("div");

    if (isHTML) {
        body.innerHTML = content;
    } else {
        body.textContent = content;
    }

    message.appendChild(body);
    chatMessages.appendChild(message);

    scrollToLatest();
    return message;
}

// Send question and optional file
async function sendMessage() {
    const originalQuestion = questionInput.value.trim();

    if (!originalQuestion && !selectedFile) {
        alert("Please type a question or select a file.");
        return;
    }

    let language = languageSelect.value;

    if (language === "custom") {
        language = customLanguageInput.value.trim();

        if (!language) {
            alert("Please enter your preferred language.");
            return;
        }
    }

    const topic = topicInput.value.trim() || "General";
    const level = levelSelect.value;

    const personalisedQuestion = `
You are helping a student learn.

Topic: ${topic}
Student level: ${level}
Response language: ${language}

Student's question:
${originalQuestion || "Please explain the uploaded study material."}

If a file is attached, use its contents to answer the student's question.
Explain clearly and step by step at the selected student level.
`;

    // Display user's message
    let displayText = originalQuestion || "Please explain this uploaded file.";

    if (selectedFile) {
        displayText += "\n📎 Attached file: " + selectedFile.name;
    }

    addMessage("You", displayText);

    // Show loading message
    const loadingMessage = addMessage(
        "LearnAI",
        "✨ LearnAI is reading and preparing your answer..."
    );

    sendButton.disabled = true;
    sendButton.textContent = "Thinking...";

    const formData = new FormData();
    formData.append("question", personalisedQuestion);

    if (selectedFile) {
        formData.append("file", selectedFile);
    }

    // Keep a reference so the selected file can be restored if the request fails
    const fileBeingSent = selectedFile;

    // Clear input and file preview
    questionInput.value = "";
    selectedFile = null;
    fileInput.value = "";
    filePreview.hidden = true;
    fileName.textContent = "";

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 90000);

    try {
        const response = await fetch("/ask", {
            method: "POST",
            body: formData,
            signal: controller.signal
        });

        clearTimeout(timeout);

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Something went wrong.");
        }

        const answer = data.answer || "I couldn't generate an answer.";

        const formattedAnswer = DOMPurify.sanitize(
            marked.parse(answer)
        );

        loadingMessage.innerHTML = `
            <strong>LearnAI:</strong>
            <div>${formattedAnswer}</div>
        `;

        scrollToLatest();

    } catch (error) {
        clearTimeout(timeout);

        let errorMessage = error.message;

        if (error.name === "AbortError") {
            errorMessage = "The request took too long. Please try again.";
        }

        loadingMessage.textContent = "LearnAI: " + errorMessage;

        // Restore the file so the user can retry
        if (fileBeingSent && !selectedFile) {
            selectedFile = fileBeingSent;
            fileInput.value = "";
            fileName.textContent = "📎 " + fileBeingSent.name;
            filePreview.hidden = false;
        }

        scrollToLatest();

    } finally {
        sendButton.disabled = false;
        sendButton.innerHTML = 'Ask LearnAI <span>➤</span>';
    }
}

// Send button
sendButton.addEventListener("click", sendMessage);

// Press Enter to send
questionInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        event.preventDefault();
        sendMessage();
    }
});

// New Chat button
newChatButton.addEventListener("click", () => {
    chatMessages.innerHTML = "";
    questionInput.value = "";

    selectedFile = null;
    fileInput.value = "";
    filePreview.hidden = true;
    fileName.textContent = "";

    questionInput.focus();
});
