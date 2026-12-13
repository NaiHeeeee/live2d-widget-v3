import defaults from "../../../waifu-tips.json";
import showMessage, { clearMessage } from "./message.js";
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

    const waifu = document.getElementById("waifu");
    // 给鼠标留出从模型跨过透明间隙移到工具栏的时间。
    let hideTools;
    waifu.addEventListener("pointerenter", () => {
        clearTimeout(hideTools);
        waifu.classList.add("waifu-tools-active");
    });
    waifu.addEventListener("pointerleave", () => {
        hideTools = setTimeout(() => waifu.classList.remove("waifu-tools-active"), 350);
    });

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
        const messageArray = [...result.message.default];
        const canvas = document.getElementById("live2d");
        canvas.addEventListener("live2d:tap", event => {
            const lines = result.firefly?.[event.detail] || result.firefly?.default;
            showMessage(lines, 3200, 11);
        });

        // 隐藏、收起或切到后台时停止页面监听，恢复时重新计算待机时间。
        let controller;
        let welcomed = false;
        let lastAction, hoverTimer;
        function resetMessages() {
            lastAction = Date.now();
            clearTimeout(hoverTimer);
            clearMessage();
        }
        config.onReady?.({
            clear: resetMessages,
            notify(text) {
                if (controller && !waifu.classList.contains("waifu-closing") && canvas.getClientRects().length) {
                    showMessage(escapeText(text), 3200, 10);
                }
            }
        });
        function sync() {
            const visible = !document.hidden && !waifu.classList.contains("waifu-closing") && canvas.getClientRects().length;
            if (!visible) {
                controller?.abort();
                controller = null;
                return;
            }
            if (controller) return;
            controller = new AbortController();
            const { signal } = controller;
            const options = { passive: true, signal };
            lastAction = Date.now();
            let hoverTarget;
            const active = () => { lastAction = Date.now(); };
            window.addEventListener("pointermove", active, options);
            window.addEventListener("pointerdown", active, options);
            window.addEventListener("keydown", active, options);
            window.addEventListener("scroll", active, options);
            const idleTimer = setInterval(() => {
                if (Date.now() - lastAction >= (config.idleDelay?.() ?? 20000) && !document.body.classList.contains("read-mode")) {
                    showMessage(messageArray, 6000, 9);
                    lastAction = Date.now();
                }
            }, 20000);
            signal.addEventListener("abort", () => {
                clearInterval(idleTimer);
                resetMessages();
            });
            if (!welcomed) {
                showMessage(welcomeMessage(), 7000, 11);
                welcomed = true;
            }

            function interact(event) {
                const hover = event.type === "mouseover";
                if (!hover) clearTimeout(hoverTimer);
                for (const { selector, text } of result[event.type]) {
                    const target = event.target.closest(selector);
                    if (!target) continue;
                    if (hover && event.relatedTarget instanceof Node && target.contains(event.relatedTarget)) return;
                    const speak = () => {
                        if (!target.isConnected) return;
                        const line = randomSelection(text);
                        showMessage(line.replace("{text}", () => escapeText(target.textContent.trim())), 4000, 8);
                    };
                    if (hover) {
                        clearTimeout(hoverTimer);
                        hoverTarget = target;
                        hoverTimer = setTimeout(speak, 250);
                    } else speak();
                    return;
                }
            }
            window.addEventListener("mouseover", interact, options);
            window.addEventListener("mouseout", event => {
                if (!hoverTarget || (event.relatedTarget instanceof Node && hoverTarget.contains(event.relatedTarget))) return;
                clearTimeout(hoverTimer);
                hoverTarget = null;
            }, options);
            window.addEventListener("click", interact, options);
            window.addEventListener("copy", () => showMessage(result.message.copy, 6000, 9), options);
        }
        document.addEventListener("visibilitychange", () => {
            sync();
            if (controller && !document.body.classList.contains("read-mode")) showMessage(result.message.visibilitychange, 6000, 9);
        });
        new ResizeObserver(sync).observe(canvas);
        sync();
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
    }

    /**
     * 注册移动事件
     */
    function registerMoveEventListener() {
        if (config.dragEnable === false) {
            return;
        }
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
        loadTips(config.waifuPath).then(registerEventListener);
    })();
}

async function loadTips(url) {
    for (let attempt = 0; attempt < 2; attempt++) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        try {
            const response = await fetch(url, { signal: controller.signal, cache: attempt ? "reload" : "default" });
            if (!response.ok) continue;
            const data = await response.json();
            if (Array.isArray(data?.message?.default) && ["mouseover", "click", "time", "seasons"].every(key => Array.isArray(data[key]))) return data;
        } catch {
            // 请求失败或 JSON 无效时重试一次，然后使用随组件打包的配置。
        } finally {
            clearTimeout(timer);
        }
    }
    return defaults;
}

function escapeText(value) {
    const span = document.createElement("span");
    span.textContent = value;
    return span.innerHTML;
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
            clearMessage();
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

let jsonData = defaults;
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
    const text = `欢迎阅读<span>「${escapeText(document.title.split(" - ")[0])}」</span>`;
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
