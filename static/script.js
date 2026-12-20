
const form = document.getElementById("chatForm");
const input = document.getElementById("userInput");
const messages = document.getElementById("messages");
const welcomeScreen = document.getElementById("welcomeScreen");
const historyList = document.getElementById("historyList");

const STORAGE_KEY = "edubot_chat_history";

let chats = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
let activeChatId = null;

marked.setOptions({
    breaks: true,
    gfm: true
});

function createId() {
    return crypto.randomUUID();
}

function saveChats() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
}

function getActiveChat() {
    return chats.find(chat => chat.id === activeChatId);
}

function createChat() {
    const chat = {
        id: createId(),
        title: "New conversation",
        messages: []
    };

    chats.unshift(chat);
    activeChatId = chat.id;

    saveChats();
    renderHistory();
    renderConversation();

    return chat;
}


// Display Markdown safely
function renderMarkdown(text) {
    return DOMPurify.sanitize(marked.parse(text));
}


// Add message to screen

function addMessage(text, type) {

    welcomeScreen.style.display = "none";

    const message = document.createElement("div");
    message.className = `message ${type}-message`;

    const avatar = document.createElement("div");
    avatar.className = "chat-avatar";
    avatar.textContent = "E";

    const content = document.createElement("div");
    content.className = "message-content";

    const name = document.createElement("span");
    name.className = "sender-name";
    name.textContent = type === "bot" ? "EduBot" : "You";

    const bubble = document.createElement("div");
    bubble.className = "bubble";

    if (type === "bot") {
        bubble.innerHTML = renderMarkdown(text);
        addCodeCopyButtons(bubble);
    } else {
        bubble.textContent = text;
    }

    content.appendChild(name);
    content.appendChild(bubble);

    if (type === "bot" && text !== "EduBot is thinking...") {

        const actions = document.createElement("div");
        actions.className = "message-actions";

        const copy = document.createElement("button");
        copy.textContent = "▢ Copy";
        copy.title = "Copy answer";

        copy.onclick = async () => {
            try {
                await navigator.clipboard.writeText(text);
                copy.textContent = "✓ Copied";
                setTimeout(() => copy.textContent = "▢ Copy", 1500);
            } catch {
                copy.textContent = "Copy unavailable";
            }
        };

        const like = document.createElement("button");
        like.textContent = "👍";
        like.title = "Helpful";

        like.onclick = () => {
            like.textContent = "✓ Thanks";
        };

        const dislike = document.createElement("button");
        dislike.textContent = "👎";
        dislike.title = "Not helpful";

        dislike.onclick = () => {
            dislike.textContent = "Feedback noted";
        };

        actions.append(copy, like, dislike);
        content.appendChild(actions);
    }

    message.appendChild(avatar);
    message.appendChild(content);

    messages.appendChild(message);
    messages.scrollTop = messages.scrollHeight;

    return bubble;
}


// Copy code buttons
function addCodeCopyButtons(container) {

    container.querySelectorAll("pre").forEach(pre => {

        const button = document.createElement("button");
        button.className = "code-copy";
        button.textContent = "Copy code";

        button.onclick = async () => {

            const code = pre.querySelector("code")?.innerText || pre.innerText;

            try {
                await navigator.clipboard.writeText(code);
                button.textContent = "Copied!";
                setTimeout(() => button.textContent = "Copy code", 1500);
            } catch {
                button.textContent = "Copy unavailable";
            }
        };

        pre.appendChild(button);
    });
}

// Render complete conversation
function renderConversation() {

    messages.innerHTML = "";

    const chat = getActiveChat();

    if (!chat || chat.messages.length === 0) {
        welcomeScreen.style.display = "block";
        return;
    }

    welcomeScreen.style.display = "none";

    chat.messages.forEach(item => {
        addMessage(
            item.text,
            item.role === "assistant" ? "bot" : "user"
        );
    });
}


// Render sidebar history
function renderHistory() {

    historyList.innerHTML = "";

    if (chats.length === 0) {
        const empty = document.createElement("div");
        empty.className = "history-empty";
        empty.textContent = "No conversations yet";
        historyList.appendChild(empty);
        return;
    }

    chats.forEach(chat => {

        const item = document.createElement("div");
        item.className = "history-item";

        if (chat.id === activeChatId) {
            item.classList.add("active");
        }

        const openButton = document.createElement("button");
        openButton.className = "history-open";
        openButton.textContent = chat.title;

        openButton.addEventListener("click", () => {
            activeChatId = chat.id;
            renderHistory();
            renderConversation();

            document.getElementById("sidebar").classList.remove("open");
        });

        const deleteButton = document.createElement("button");
        deleteButton.className = "history-delete";
        deleteButton.textContent = "×";
        deleteButton.title = "Delete conversation";

        deleteButton.addEventListener("click", event => {
            event.stopPropagation();

            chats = chats.filter(c => c.id !== chat.id);

            if (activeChatId === chat.id) {
                activeChatId = null;
                renderConversation();
            }

            saveChats();
            renderHistory();
        });

        item.appendChild(openButton);
        item.appendChild(deleteButton);

        historyList.appendChild(item);
    });
}


// Send message to backend
form.addEventListener("submit", async function(event) {

    event.preventDefault();

    const question = input.value.trim();

    if (!question) return;

    let chat = getActiveChat();

    if (!chat) {
        chat = createChat();
    }

    chat.messages.push({
        role: "user",
        text: question
    });

    if (chat.messages.filter(m => m.role === "user").length === 1) {
        chat.title = question.slice(0, 35) +
            (question.length > 35 ? "..." : "");
    }

    saveChats();
    renderHistory();

    addMessage(question, "user");

    input.value = "";
    input.disabled = true;

    const loading = addMessage("EduBot is thinking...", "bot");

    try {

        const response = await fetch(
            "http://127.0.0.1:5000/api/chat",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    message: question,
                    history: chat.messages.slice(0, -1)
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Something went wrong");
        }

        loading.innerHTML = renderMarkdown(data.reply);
        addCodeCopyButtons(loading);

        chat.messages.push({
            role: "assistant",
            text: data.reply
        });

        saveChats();

    } catch (error) {

        loading.textContent = "Error: " + error.message;

        chat.messages.pop();
        saveChats();

    } finally {

        input.disabled = false;
        input.focus();

        messages.scrollTop = messages.scrollHeight;
    }
});


// New conversation
function newChat() {

    activeChatId = null;

    messages.innerHTML = "";
    welcomeScreen.style.display = "block";

    input.value = "";
    input.focus();

    renderHistory();

    document.getElementById("sidebar").classList.remove("open");
}


// Quick suggestions
function quickMessage(text) {
    input.value = text;
    form.requestSubmit();
}


// Mobile sidebar
function toggleSidebar() {
    document.getElementById("sidebar").classList.toggle("open");
}


// Initial setup
renderHistory();
renderConversation();
