import showMessage from "./message.js";
import { randomSelection } from "./utils.js";
import tools from "./tools.js";

function loadWidget(config) {
    if (document.getElementById("waifu")) return;
    localStorage.removeItem("waifu-display");
    sessionStorage.removeItem("waifu-text");
    document.body.insertAdjacentHTML("beforeend", `<div id="waifu">
            <div id="waifu-tips" role="status"></div>
            <canvas id="live2d" aria-label="流萤" width="800" height="800"></canvas>
            <div id="waifu-tool"></div>
        </div>`);
    // https://stackoverflow.com/questions/24148403/trigger-css-transition-on-appended-element
    setTimeout(() => {
        document.getElementById("waifu").style.bottom = 0;
    }, 0);

    (function registerTools() {
        if (!Array.isArray(config.tools)) {
            config.tools = Object.keys(tools);
        }
        const labels = { hitokoto: "一言", asteroids: "小游戏", express: "换个表情", photo: "截图", info: "项目信息", quit: "隐藏流萤" };
        for (const tool of new Set(config.tools)) {
            if (Object.prototype.hasOwnProperty.call(tools, tool) && labels[tool]) {
                const { icon, callback } = tools[tool];
                document.getElementById("waifu-tool").insertAdjacentHTML("beforeend", `<button type="button" title="${labels[tool]}" aria-label="${labels[tool]}" id="waifu-tool-${tool}">${icon}</button>`);
                document.getElementById(`waifu-tool-${tool}`).addEventListener("click", callback);
            }
        }
    })();

    function registerEventListener(result) {
        jsonData = result;
        // 检测用户活动状态，并在空闲时显示消息
        const messageArray = result.message.default;
        let lastAction = Date.now();
        const active = () => { lastAction = Date.now(); };
        window.addEventListener("pointermove", active, { passive: true });
        window.addEventListener("pointerdown", active, { passive: true });
        window.addEventListener("keydown", active);
        setInterval(() => {
            if (!document.hidden && Date.now() - lastAction >= 20000 && document.getElementById("waifu").getClientRects().length) {
                showMessage(messageArray, 6000, 9);
            }
        }, 20000);
        showMessage(welcomeMessage(), 7000, 11);
        window.addEventListener("mouseover", event => {
            for (let { selector, text } of result.mouseover) {
                if (!event.target.closest(selector)) continue;
                text = randomSelection(text);
                text = text.replace("{text}", event.target.innerText);
                showMessage(text, 4000, 8);
                return;
            }
        });
        document.getElementById("live2d").addEventListener("live2d:tap", event => {
            const lines = result.firefly?.[event.detail] || result.firefly?.default;
            showMessage(lines, 3200, 11);
        });
        window.addEventListener("click", event => {
            for (let { selector, text } of result.click) {
                if (!event.target.closest(selector)) continue;
                text = randomSelection(text);
                text = text.replace("{text}", event.target.innerText);
                showMessage(text, 4000, 8);
                return;
            }
        });
        result.seasons.forEach(({ date, text }) => {
            const now = new Date(),
                after = date.split("-")[0],
                before = date.split("-")[1] || after;
            if ((after.split("/")[0] <= now.getMonth() + 1 && now.getMonth() + 1 <= before.split("/")[0]) && (after.split("/")[1] <= now.getDate() && now.getDate() <= before.split("/")[1])) {
                text = randomSelection(text);
                text = text.replace("{year}", now.getFullYear());
                messageArray.push(text);
            }
        });

        const devtools = () => { };
        console.log("%c", devtools);
        devtools.toString = () => {
            showMessage(result.message.console, 6000, 9);
        };
        window.addEventListener("copy", () => {
            showMessage(result.message.copy, 6000, 9);
        });
        window.addEventListener("visibilitychange", () => {
            if (!document.hidden && document.getElementById("waifu").getClientRects().length) showMessage(result.message.visibilitychange, 6000, 9);
        });
    }

    /**
     * 注册移动事件
     */
    function registerMoveEventListener() {
        if (config.dragEnable === false) {
            return;
        }
        const waifu = document.getElementById("waifu");
        const live2d = document.getElementById("live2d")
        const directions = config.dragDirection?.length ? config.dragDirection : ["x", "y"];
        live2d.style.touchAction = "none";
        live2d.style.cursor = "grab";
        let start;
        live2d.addEventListener("pointerdown", e => {
            if (!e.isPrimary || e.button !== 0) return;
            start = { id: e.pointerId, x: e.clientX, y: e.clientY, left: waifu.offsetLeft, top: waifu.offsetTop };
            live2d.setPointerCapture(e.pointerId);
        });
        live2d.addEventListener("pointermove", e => {
            if (start?.id !== e.pointerId) return;
            const dx = e.clientX - start.x, dy = e.clientY - start.y;
            if (!start.moved && Math.hypot(dx, dy) <= 8) return;
            start.moved = true;
            if (directions.includes("x")) waifu.style.left = Math.max(0, Math.min(innerWidth - live2d.clientWidth, start.left + dx)) + "px";
            if (directions.includes("y")) waifu.style.top = Math.min(Math.max(0, innerHeight - live2d.clientHeight), Math.max(32, start.top + dy)) + "px";
        });
        live2d.addEventListener("lostpointercapture", () => { start = null; });
    }

    (function initModel() {
        if (window.live2d.init(config.cdnPath + "model/") === false) {
            document.getElementById("waifu").style.display = "none";
            return;
        }
        window.live2d.loadModel(config.cdnPath + "model/Firefly/");
        registerMoveEventListener();
        fetch(config.waifuPath)
            .then(response => response.json())
            .then(registerEventListener)
            .catch(() => showMessage("你好，我是流萤！", 3200, 9));
    })();
}

function initWidget(config, apiPath) {
    if (typeof config === "string") {
        config = {
            waifuPath: config,
            apiPath
        };
    }
    if (document.getElementById("waifu-toggle")) return;
    homePath = config.homePath;
    document.body.insertAdjacentHTML("beforeend", `<button type="button" id="waifu-toggle" aria-label="显示流萤">流萤</button>`);
    const toggle = document.getElementById("waifu-toggle");
    toggle.addEventListener("click", () => {
        toggle.classList.remove("waifu-toggle-active");
        if (toggle.getAttribute("first-time")) {
            loadWidget(config);
            toggle.removeAttribute("first-time");
        } else {
            localStorage.removeItem("waifu-display");
            document.getElementById("waifu").classList.remove("waifu-closing");
            document.getElementById("waifu").style.display = "";
            setTimeout(() => {
                document.getElementById("waifu").style.bottom = 0;
            }, 0);
        }
    });
    if (localStorage.getItem("waifu-display") && Date.now() - localStorage.getItem("waifu-display") <= 86400000) {
        toggle.setAttribute("first-time", true);
        setTimeout(() => {
            toggle.classList.add("waifu-toggle-active");
        }, 0);
    } else {
        loadWidget(config);
    }
}

let jsonData = null;
let homePath = '/';
function welcomeMessage() {
    if (location.pathname === homePath) { // 如果是主页
        for (let { hour, text } of jsonData.time) {
            const now = new Date(),
                after = hour.split("-")[0],
                before = hour.split("-")[1] || after;
            if (after <= now.getHours() && now.getHours() <= before) {
                return text;
            }
        }
    }
    const text = `欢迎阅读<span>「${document.title.split(" - ")[0]}」</span>`;
    let from;
    if (document.referrer !== "") {
        const referrer = new URL(document.referrer),
            domain = referrer.hostname.split(".")[1];
        const domains = {
            "baidu": "百度",
            "so": "360搜索",
            "google": "谷歌搜索"
        };
        if (location.hostname === referrer.hostname) return text;

        if (domain in domains) from = domains[domain];
        else from = referrer.hostname;
        return `Hello！来自 <span>${from}</span> 的朋友<br>${text}`;
    }
    return text;
}

function showWelcomeMessage() {
    showMessage(welcomeMessage(), 7000, 11);
}

export {initWidget, showWelcomeMessage};
