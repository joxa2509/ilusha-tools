const soundToggle = document.getElementById("sound-toggle");
const NEXUS_SOUND_VOLUME = 0.32;
let soundEnabled = true;
let audioContext = null;

function getAudioContext() {
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    audioContext = new AudioContextClass();
  }
  if (audioContext.state === "suspended") audioContext.resume();
  return audioContext;
}

function playTone(
  frequency,
  duration = 0.07,
  type = "sine",
  delay = 0,
  endFrequency = null,
) {
  if (!soundEnabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (endFrequency !== null) {
    oscillator.frequency.exponentialRampToValueAtTime(
      Math.max(1, endFrequency),
      start + duration,
    );
  }
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(
    NEXUS_SOUND_VOLUME * 0.18,
    start + 0.012,
  );
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

const nexusSounds = {
  hover() {
    playTone(720, 0.035, "sine");
  },
  click() {
    playTone(480, 0.045, "square");
  },
  open() {
    playTone(360, 0.09, "sine", 0, 620);
    playTone(620, 0.11, "sine", 0.08, 880);
  },
  back() {
    playTone(620, 0.1, "sine", 0, 390);
  },
  success() {
    playTone(520, 0.08, "sine");
    playTone(780, 0.12, "sine", 0.09);
  },
  error() {
    playTone(190, 0.16, "triangle", 0, 125);
  },
};

function updateSoundButton() {
  if (!soundToggle) return;
  soundToggle.textContent = soundEnabled ? "🔊 ЗВУК ВКЛ" : "🔇 ЗВУК ВЫКЛ";
  soundToggle.classList.toggle("is-muted", !soundEnabled);
  soundToggle.setAttribute("aria-pressed", String(soundEnabled));
  soundToggle.title = soundEnabled ? "Отключить звуки" : "Включить звуки";
}

if (soundToggle) {
  soundToggle.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    updateSoundButton();
    if (soundEnabled) nexusSounds.success();
  });
  updateSoundButton();
}

document.addEventListener("pointerover", (event) => {
  if (event.pointerType && event.pointerType !== "mouse") return;
  const btn = event.target.closest(".tool-card button");
  if (btn && !btn.contains(event.relatedTarget)) nexusSounds.hover();
});
document.addEventListener("click", (event) => {
  const btn = event.target.closest("button");
  if (btn && btn !== soundToggle) nexusSounds.click();
});

const toolsSection = document.getElementById("tools");
const welcomeSection = document.getElementById("welcome");
const toolScreen = document.getElementById("tool-screen");
const toolContent = document.getElementById("tool-content");
const backButton = document.getElementById("back-button");

const toolTitles = {
  calculator: "Калькулятор",
  words: "Счётчик слов",
  converter: "Конвертер",
  generator: "Генератор случайных строк",
  json: "JSON Formatter",
  timer: "Таймер и секундомер",
  todo: "Список задач",
};

let currentCleanup = null;
function runCleanup() {
  if (currentCleanup) {
    currentCleanup();
    currentCleanup = null;
  }
}

function openTool(name) {
  runCleanup();
  nexusSounds.open();
  toolsSection.classList.add("hidden");
  welcomeSection.classList.add("hidden");
  toolScreen.classList.remove("hidden");
  toolContent.innerHTML = `<div class="tool-heading"><p class="eyebrow">ILUBA / ИНСТРУМЕНТ</p><h2>${toolTitles[name]}</h2></div>`;
  const views = {
    calculator: calculatorView,
    words: wordsView,
    converter: converterView,
    generator: generatorView,
    json: jsonView,
    timer: timerView,
    todo: todoView,
  };
  views[name]();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll("[data-tool]").forEach((button) => {
  button.addEventListener("click", () => openTool(button.dataset.tool));
});

backButton.addEventListener("click", () => {
  runCleanup();
  nexusSounds.back();
  toolScreen.classList.add("hidden");
  toolsSection.classList.remove("hidden");
  welcomeSection.classList.remove("hidden");
  toolContent.innerHTML = "";
  window.scrollTo({ top: 0, behavior: "smooth" });
});

function addPanel(content) {
  toolContent.insertAdjacentHTML(
    "beforeend",
    `<div class="tool-panel">${content}</div>`,
  );
}

function evaluateExpression(source) {
  const s = source
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/[−–—]/g, "-")
    .replace(/\s+/g, "");
  let i = 0;

  function parseExpr() {
    let value = parseTerm();
    while (s[i] === "+" || s[i] === "-") {
      const op = s[i++];
      const right = parseTerm();
      value = op === "+" ? value + right : value - right;
    }
    return value;
  }

  function parseTerm() {
    let value = parseFactor();
    while (s[i] === "*" || s[i] === "/" || s[i] === "(") {
      if (s[i] === "(") {
        value *= parseFactor();
      } else {
        const op = s[i++];
        const right = parseFactor();
        value = op === "*" ? value * right : value / right;
      }
    }
    return value;
  }

  function parseFactor() {
    if (s[i] === "-") {
      i++;
      return -parseFactor();
    }
    if (s[i] === "+") {
      i++;
      return parseFactor();
    }
    if (s[i] === "(") {
      i++;
      const value = parseExpr();
      if (s[i] !== ")") throw new Error("Нет закрывающей скобки");
      i++;
      return value;
    }
    const match = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i));
    if (!match) throw new Error("Ожидалось число");
    i += match[0].length;
    return parseFloat(match[0]);
  }

  if (!s) throw new Error("Пусто");
  const result = parseExpr();
  if (i !== s.length) throw new Error("Лишние символы");
  return result;
}

function calculatorView() {
  const keys = [
    "C", "⌫", "÷", "×",
    "7", "8", "9", "−",
    "4", "5", "6", "+",
    "1", "2", "3", "=",
    "0", ".", "(", ")",
  ];
  addPanel(`
        <div class="calculator">
            <input id="calc-display" class="calc-display" value="0" readonly aria-label="Результат">
            <div class="calc-grid">
                ${keys.map((x) => `<button class="calc-key ${["=", "C"].includes(x) ? "accent" : ""}" data-key="${x}">${x}</button>`).join("")}
            </div>
        </div>
    `);
  const display = document.getElementById("calc-display");
  let expression = "";
  let justEvaluated = false;

  function show() {
    display.value = expression || "0";
    display.classList.remove("is-error");
  }

  function press(value) {
    const isOperator = ["+", "−", "×", "÷"].includes(value);

    if (value === "C") {
      expression = "";
    } else if (value === "⌫") {
      expression = expression.slice(0, -1);
    } else if (value === "=") {
      if (!expression) return;
      try {
        const result = evaluateExpression(expression);
        if (!Number.isFinite(result)) throw new Error("Не число");
        let txt = String(Number(result.toFixed(10)));
        if (txt.includes("e")) txt = String(result);
        expression = txt.replace("-", "−");
        justEvaluated = true;
        nexusSounds.success();
        show();
      } catch {
        display.value = "Ошибка";
        display.classList.add("is-error");
        expression = "";
        nexusSounds.error();
      }
      return;
    } else {
      if (justEvaluated && !isOperator) expression = "";
      expression += value;
    }
    justEvaluated = false;
    show();
  }

  toolContent.querySelectorAll("[data-key]").forEach((key) => {
    key.addEventListener("click", () => press(key.dataset.key));
  });

  const keyMap = { "*": "×", "/": "÷", "-": "−", Enter: "=", Backspace: "⌫", Escape: "C" };
  function onKeyDown(event) {
    const t = event.target;
    if (
      t.tagName === "TEXTAREA" ||
      t.tagName === "SELECT" ||
      (t.tagName === "INPUT" && !t.readOnly)
    )
      return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    let value = keyMap[event.key] || event.key;
    if (event.key === ",") value = ".";
    if (/^[0-9.+−×÷()=⌫C]$/.test(value)) {
      event.preventDefault();
      press(value);
    }
  }
  document.addEventListener("keydown", onKeyDown);
  currentCleanup = () => document.removeEventListener("keydown", onKeyDown);
}

function wordsView() {
  addPanel(`
        <label for="word-input">Вставь или напиши текст</label>
        <textarea id="word-input" rows="8" placeholder="Начни вводить текст здесь..."></textarea>
        <div class="stats-grid">
            <div class="stat"><strong id="word-count">0</strong><span>Слов</span></div>
            <div class="stat"><strong id="char-count">0</strong><span>Символов</span></div>
            <div class="stat"><strong id="line-count">0</strong><span>Строк</span></div>
        </div>
    `);
  const input = document.getElementById("word-input");
  input.addEventListener("input", () => {
    const value = input.value;
    document.getElementById("word-count").textContent = (
      value.trim().match(/\S+/g) || []
    ).length;
    document.getElementById("char-count").textContent = value.length;
    document.getElementById("line-count").textContent = value
      ? value.split(/\r\n|\r|\n/).length
      : 0;
  });
}

function converterView() {
  addPanel(`
        <label for="convert-value">Значение</label>
        <input id="convert-value" type="number" value="1" step="any">
        <label for="convert-type">Тип преобразования</label>
        <select id="convert-type">
            <option value="km-m">Километры → метры</option>
            <option value="m-km">Метры → километры</option>
            <option value="kg-g">Килограммы → граммы</option>
            <option value="g-kg">Граммы → килограммы</option>
            <option value="cm-mm">Сантиметры → миллиметры</option>
            <option value="mm-cm">Миллиметры → сантиметры</option>
        </select>
        <div class="result-box">Результат: <strong id="convert-result">1000</strong></div>
    `);
  const value = document.getElementById("convert-value");
  const type = document.getElementById("convert-type");
  const factors = {
    "km-m": 1000,
    "m-km": 0.001,
    "kg-g": 1000,
    "g-kg": 0.001,
    "cm-mm": 10,
    "mm-cm": 0.1,
  };
  function update() {
    const out = document.getElementById("convert-result");
    if (value.value.trim() === "") {
      out.textContent = "—";
      return;
    }
    const result = Number(value.value) * factors[type.value];
    out.textContent = Number.isFinite(result)
      ? Number(result.toPrecision(10)).toString()
      : "—";
  }
  value.addEventListener("input", update);
  type.addEventListener("change", update);
  update();
}

function generatorView() {
  addPanel(`
        <label for="string-length">Длина строки</label>
        <input id="string-length" type="number" min="4" max="128" value="16">
        <label for="string-chars">Набор символов</label>
        <select id="string-chars">
            <option value="abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789">Буквы и цифры</option>
            <option value="abcdefghijklmnopqrstuvwxyz0123456789">Строчные буквы и цифры</option>
            <option value="0123456789">Только цифры</option>
            <option value="ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789">Заглавные буквы и цифры</option>
        </select>
        <button class="action-button" id="generate-button">Сгенерировать</button>
        <div class="result-box generated" id="generated-result">Нажми кнопку для генерации</div>
        <button class="secondary-button" id="copy-generated">Копировать результат</button>
        <p class="hint" id="generator-hint" aria-live="polite"></p>
    `);
  const resultBox = document.getElementById("generated-result");
  const hint = document.getElementById("generator-hint");
  let generated = "";

  document.getElementById("generate-button").addEventListener("click", () => {
    const length = Math.min(
      128,
      Math.max(4, Math.floor(Number(document.getElementById("string-length").value)) || 16),
    );
    const chars = document.getElementById("string-chars").value;
    const limit = Math.floor(0x100000000 / chars.length) * chars.length;
    let out = "";
    const buf = new Uint32Array(1);
    while (out.length < length) {
      crypto.getRandomValues(buf);
      if (buf[0] < limit) out += chars[buf[0] % chars.length];
    }
    generated = out;
    resultBox.textContent = out;
    hint.textContent = "";
    nexusSounds.success();
  });

  document.getElementById("copy-generated").addEventListener("click", async () => {
    if (!generated) {
      hint.textContent = "Сначала сгенерируй строку.";
      return;
    }
    try {
      await navigator.clipboard.writeText(generated);
      hint.textContent = "Скопировано!";
    } catch {
      hint.textContent =
        "Не удалось скопировать автоматически — выдели строку и скопируй вручную.";
    }
  });
}

function jsonView() {
  addPanel(`
        <label for="json-input">JSON</label>
        <textarea id="json-input" rows="9" placeholder='{"name":"ILUBA","active":true}'></textarea>
        <div class="button-row">
            <button class="action-button" id="format-json">Форматировать</button>
            <button class="secondary-button" id="minify-json">Минифицировать</button>
        </div>
        <p class="hint" id="json-message" aria-live="polite"></p>
    `);
  const input = document.getElementById("json-input");
  const message = document.getElementById("json-message");
  function process(compact) {
    try {
      const parsed = JSON.parse(input.value);
      input.value = JSON.stringify(parsed, null, compact ? 0 : 4);
      message.textContent = "JSON корректен.";
      message.className = "hint success";
      nexusSounds.success();
    } catch (error) {
      message.textContent = input.value.trim()
        ? "Ошибка JSON: " + error.message
        : "Вставь JSON в поле выше.";
      message.className = "hint error";
      nexusSounds.error();
    }
  }
  document.getElementById("format-json").addEventListener("click", () => process(false));
  document.getElementById("minify-json").addEventListener("click", () => process(true));
}

function timerView() {
  addPanel(`
        <div class="timer-display" id="timer-display">00:00</div>
        <div class="timer-inputs">
            <label>Минуты <input id="timer-minutes" type="number" min="0" max="999" value="1"></label>
            <label>Секунды <input id="timer-seconds" type="number" min="0" max="59" value="0"></label>
        </div>
        <div class="button-row">
            <button class="action-button" id="timer-start">Старт</button>
            <button class="secondary-button" id="timer-reset">Сброс</button>
            <button class="secondary-button" id="stopwatch-toggle">Секундомер</button>
        </div>
        <p class="hint" id="timer-status" aria-live="polite"></p>
    `);
  let remaining = 60;
  let elapsed = 0;
  let interval = null;
  let stopwatch = false;
  let started = false;

  const display = document.getElementById("timer-display");
  const status = document.getElementById("timer-status");
  const start = document.getElementById("timer-start");
  const minutesInput = document.getElementById("timer-minutes");
  const secondsInput = document.getElementById("timer-seconds");

  function readInput() {
    const m = Math.min(999, Math.max(0, Math.floor(Number(minutesInput.value)) || 0));
    const s = Math.min(59, Math.max(0, Math.floor(Number(secondsInput.value)) || 0));
    return m * 60 + s;
  }
  function render() {
    const seconds = stopwatch ? elapsed : remaining;
    display.textContent = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  }
  function stop() {
    clearInterval(interval);
    interval = null;
    start.textContent = started ? "Продолжить" : "Старт";
  }
  function finish() {
    started = false;
    stop();
    status.textContent = "Время вышло!";
    nexusSounds.success();
  }

  function syncFromInputs() {
    if (!stopwatch && !started) {
      remaining = readInput();
      render();
    }
  }
  minutesInput.addEventListener("input", syncFromInputs);
  secondsInput.addEventListener("input", syncFromInputs);

  start.addEventListener("click", () => {
    if (interval) {
      stop();
      status.textContent = "Пауза";
      return;
    }
    if (!stopwatch && !started) {
      remaining = readInput();
      if (remaining === 0) {
        status.textContent = "Укажи время больше нуля.";
        return;
      }
    }
    started = true;
    start.textContent = "Пауза";
    status.textContent = "";
    render();
    interval = setInterval(() => {
      if (stopwatch) {
        elapsed++;
        render();
      } else {
        remaining--;
        render();
        if (remaining <= 0) finish();
      }
    }, 1000);
  });

  document.getElementById("timer-reset").addEventListener("click", () => {
    started = false;
    stop();
    elapsed = 0;
    remaining = readInput();
    status.textContent = "";
    render();
  });

  document.getElementById("stopwatch-toggle").addEventListener("click", () => {
    started = false;
    stop();
    stopwatch = !stopwatch;
    elapsed = 0;
    remaining = readInput();
    status.textContent = stopwatch ? "Режим секундомера" : "Режим таймера";
    document.getElementById("stopwatch-toggle").textContent = stopwatch ? "Таймер" : "Секундомер";
    render();
  });

  currentCleanup = () => {
    clearInterval(interval);
    interval = null;
  };

  render();
}

function todoView() {
  addPanel(`
        <div class="todo-form">
            <input id="todo-input" type="text" maxlength="200" placeholder="Что нужно сделать?" autocomplete="off" aria-label="Новая задача">
            <button class="action-button" id="todo-add" type="button">Добавить</button>
        </div>
        <div class="todo-filters" role="tablist" aria-label="Фильтр задач">
            <button type="button" class="filter-chip is-active" data-filter="all">Все</button>
            <button type="button" class="filter-chip" data-filter="active">Активные</button>
            <button type="button" class="filter-chip" data-filter="done">Готовые</button>
        </div>
        <ul class="todo-list" id="todo-list"></ul>
        <div class="todo-footer">
            <span class="hint" id="todo-count" aria-live="polite"></span>
            <button type="button" class="secondary-button" id="todo-clear">Удалить готовые</button>
        </div>
    `);

  const STORAGE_KEY = "iluba-todos";
  const input = document.getElementById("todo-input");
  const list = document.getElementById("todo-list");
  const count = document.getElementById("todo-count");
  const clearBtn = document.getElementById("todo-clear");
  const chips = toolContent.querySelectorAll("[data-filter]");
  let filter = "all";
  let todos = [];

  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(saved)) {
      todos = saved
        .filter((t) => t && typeof t.text === "string")
        .map((t) => ({ id: String(t.id), text: t.text, done: Boolean(t.done) }));
    }
  } catch {
    todos = [];
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
    } catch {
      /* хранилище недоступно — работаем без сохранения */
    }
  }

  function render() {
    list.textContent = "";
    const visible = todos.filter(
      (t) => filter === "all" || (filter === "done" ? t.done : !t.done),
    );

    if (!visible.length) {
      const empty = document.createElement("li");
      empty.className = "todo-empty";
      empty.textContent = todos.length
        ? "В этом фильтре пока пусто."
        : "Задач пока нет — добавь первую!";
      list.append(empty);
    }

    for (const t of visible) {
      const li = document.createElement("li");
      li.className = "todo-item" + (t.done ? " done" : "");
      li.dataset.id = t.id;

      const check = document.createElement("input");
      check.type = "checkbox";
      check.className = "todo-check";
      check.checked = t.done;
      check.setAttribute("aria-label", "Отметить выполненной");

      const text = document.createElement("span");
      text.className = "todo-text";
      text.textContent = t.text;

      const del = document.createElement("button");
      del.type = "button";
      del.className = "todo-delete";
      del.textContent = "×";
      del.title = "Удалить задачу";
      del.setAttribute("aria-label", "Удалить задачу");

      li.append(check, text, del);
      list.append(li);
    }

    const left = todos.filter((t) => !t.done).length;
    const doneCount = todos.length - left;
    count.textContent = todos.length
      ? `Осталось: ${left} из ${todos.length}`
      : "";
    clearBtn.disabled = doneCount === 0;
    chips.forEach((c) =>
      c.classList.toggle("is-active", c.dataset.filter === filter),
    );
  }

  function addTodo() {
    const value = input.value.trim();
    if (!value) {
      input.focus();
      nexusSounds.error();
      return;
    }
    todos.unshift({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), text: value, done: false });
    input.value = "";
    input.focus();
    save();
    render();
    nexusSounds.success();
  }

  document.getElementById("todo-add").addEventListener("click", addTodo);
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") addTodo();
  });

  list.addEventListener("click", (event) => {
    const li = event.target.closest(".todo-item");
    if (!li) return;
    const todo = todos.find((t) => t.id === li.dataset.id);
    if (!todo) return;
    if (event.target.closest(".todo-delete")) {
      todos = todos.filter((t) => t !== todo);
    } else if (event.target.closest(".todo-check, .todo-text")) {
      todo.done = !todo.done;
    } else {
      return;
    }
    save();
    render();
  });

  chips.forEach((chip) =>
    chip.addEventListener("click", () => {
      filter = chip.dataset.filter;
      render();
    }),
  );

  clearBtn.addEventListener("click", () => {
    todos = todos.filter((t) => !t.done);
    save();
    render();
  });

  render();
  input.focus();
}
