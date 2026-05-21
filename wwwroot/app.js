const DECK = ["0.5", "1", "2", "3", "5", "8", "13", "21", "34", "55", "89", "?", "☕"];
const emojis = ["👍", "🔥", "🎉", "💩", "☕"];

let connection = null;
let currentRoomName = "";
let myConnectionId = "";
let localState = null;

document.addEventListener("DOMContentLoaded", () => {
    const pathParts = window.location.pathname.split('/').filter(p => p);
    if (pathParts.length === 2 && pathParts[0] === "room") {
        currentRoomName = pathParts[1];
    } else {
        const randomRoom = "team-" + Math.floor(Math.random() * 10000);
        window.history.pushState({}, "", `/room/${randomRoom}`);
        currentRoomName = randomRoom;
    }

    document.getElementById("room-name-display").innerText = `Комната: ${currentRoomName}`;
    renderDeck();

    document.getElementById("join-btn").addEventListener("click", joinRoom);
    document.getElementById("username-input").addEventListener("keypress", (e) => {
        if (e.key === "Enter") joinRoom();
    });

    document.getElementById("reveal-btn").addEventListener("click", () => connection.invoke("RevealVotes"));
    document.getElementById("new-round-btn").addEventListener("click", () => connection.invoke("StartNewRound"));
});

async function joinRoom() {
    const userName = document.getElementById("username-input").value.trim();
    if (!userName) return;

    connection = new signalR.HubConnectionBuilder()
        .withUrl("/pokerhub")
        .withAutomaticReconnect()
        .build();

    connection.on("RoomUpdated", (roomState) => {
        localState = roomState;
        renderRoom();
    });
    
    connection.on("EmojiReceived", (fromId, toId, emoji) => {
        animateEmoji(fromId, toId, emoji);
    });
    
    connection.onreconnecting(() => {
        document.getElementById("connection-status").innerText = "⚠ Переподключение...";
        document.getElementById("connection-status").className = "status disconnected";
    });

    connection.onreconnected(() => {
        document.getElementById("connection-status").innerText = "● Подключено";
        document.getElementById("connection-status").className = "status connected";
    });

    try {
        await connection.start();
        myConnectionId = connection.connectionId;
        await connection.invoke("JoinRoom", currentRoomName, userName);

        document.getElementById("login-view").classList.remove("active");
        document.getElementById("room-view").classList.add("active");
        document.getElementById("header-room-name").innerText = `Комната: ${currentRoomName}`;
    } catch (err) {
        console.error("SignalR Connection Error: ", err);
        alert("Не удалось подключиться к серверу.");
    }
}

function renderDeck() {
    const deckContainer = document.getElementById("cards-deck");
    DECK.forEach(val => {
        const btn = document.createElement("button");
        btn.className = "poker-card";
        btn.innerText = val;
        btn.onclick = () => {
            if (localState && !localState.isRevealed) {
                connection.invoke("Vote", val);
            }
        };
        deckContainer.appendChild(btn);
    });
}

function renderRoom() {
    if (!localState) return;

    const participantsContainer = document.getElementById("participants");
    participantsContainer.innerHTML = "";

    localState.users.forEach(user => {
        const isMe = user.connectionId === myConnectionId;
        const card = document.createElement("div");
        card.className = "user-card";
        card.setAttribute("data-id", user.connectionId);
        
        if (!isMe) {
            const picker = document.createElement("div");
            picker.className = "emoji-picker";

            emojis.forEach(emo => {
                const btn = document.createElement("button");
                btn.className = "emoji-btn";
                btn.innerText = emo;
                btn.onclick = (e) => {
                    e.stopPropagation();
                    connection.invoke("SendEmoji", user.connectionId, emo);
                };
                picker.appendChild(btn);
            });
            card.appendChild(picker);
        }

        const nameDiv = document.createElement("div");
        nameDiv.className = "name";
        nameDiv.innerText = user.name + (user.isHost ? " 👑" : "");
        card.appendChild(nameDiv);

        const voteDiv = document.createElement("div");
        if (localState.isRevealed) {
            voteDiv.className = "vote-value";
            voteDiv.innerText = user.vote ? user.vote : "-";
        } else {
            voteDiv.className = `vote-status ${user.vote ? "voted" : ""}`;
            voteDiv.innerText = user.vote ? "✅" : "⏳";
        }
        card.appendChild(voteDiv);
        participantsContainer.appendChild(card);
    });

    const me = localState.users.find(u => u.connectionId === myConnectionId);
    const hostControls = document.getElementById("host-controls");
    if (me && me.isHost) {
        hostControls.style.display = "block";
        document.getElementById("reveal-btn").disabled = localState.isRevealed;
    } else {
        hostControls.style.display = "none";
    }

    const cards = document.querySelectorAll(".poker-card");
    cards.forEach(card => {
        card.classList.remove("selected");
        card.disabled = localState.isRevealed;
        if (me && me.vote === card.innerText) {
            card.classList.add("selected");
        }
    });

    renderStats();
}

function renderStats() {
    const statsPanel = document.getElementById("stats-panel");
    if (!localState.isRevealed) {
        statsPanel.style.display = "none";
        return;
    }

    const numericVotes = localState.users
        .map(u => parseFloat(u.vote))
        .filter(v => !isNaN(v));

    if (numericVotes.length === 0) {
        statsPanel.style.display = "none";
        return;
    }

    const sum = numericVotes.reduce((a, b) => a + b, 0);
    const avg = (sum / numericVotes.length).toFixed(1);
    const min = Math.min(...numericVotes);
    const max = Math.max(...numericVotes);

    statsPanel.innerHTML = `
        <div class="stat-item"><span>Среднее</span><strong>${avg}</strong></div>
        <div class="stat-item"><span>Мин</span><strong>${min}</strong></div>
        <div class="stat-item"><span>Макс</span><strong>${max}</strong></div>
    `;
    statsPanel.style.display = "flex";
}

function animateEmoji(fromId, toId, emoji) {
    const targetCard = document.querySelector(`.user-card[data-id="${toId}"]`);
    if (!targetCard) return;

    const rect = targetCard.getBoundingClientRect();
    const targetX = rect.left + rect.width / 2;
    const targetY = rect.top + rect.height / 2;

    const el = document.createElement("div");
    el.className = "flying-emoji";
    el.innerText = emoji;

    const edge = Math.floor(Math.random() * 4);
    let startX, startY;

    if (edge === 0) { startX = -50; startY = Math.random() * window.innerHeight; }
    else if (edge === 1) { startX = window.innerWidth + 50; startY = Math.random() * window.innerHeight; }
    else if (edge === 2) { startX = Math.random() * window.innerWidth; startY = -50; }
    else { startX = Math.random() * window.innerWidth; startY = window.innerHeight + 50; }

    el.style.left = `${startX}px`;
    el.style.top = `${startY}px`;
    document.body.appendChild(el);
    
    requestAnimationFrame(() => {
        el.style.left = `${targetX - 20}px`;
        el.style.top = `${targetY - 20}px`;
        el.style.transform = `scale(0.5) rotate(${Math.random() * 360}deg)`;
    });
    
    setTimeout(() => {
        el.style.opacity = "0";
    }, 600);
    
    setTimeout(() => {
        el.remove();
    }, 800);
}