import { randomSelection } from "./utils.js";

let messageTimer;

export function clearMessage() {
    clearTimeout(messageTimer);
    sessionStorage.removeItem("waifu-text");
    const tips = document.getElementById("waifu-tips");
    tips.classList.remove("waifu-tips-active");
    tips.replaceChildren();
}

function showMessage(text, timeout, priority) {
    if (!text || (sessionStorage.getItem("waifu-text") && sessionStorage.getItem("waifu-text") > priority)) return;
    clearTimeout(messageTimer);
    text = randomSelection(text);
    sessionStorage.setItem("waifu-text", priority);
    const tips = document.getElementById("waifu-tips");
    tips.innerHTML = text;
    tips.classList.add("waifu-tips-active");
    messageTimer = setTimeout(clearMessage, timeout);
}

export default showMessage;
