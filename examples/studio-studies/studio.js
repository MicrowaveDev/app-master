const $ = (selector) => document.querySelector(selector);
const shapes = {
  logo: "M2 5h8v14H2zM14 5h8v14h-8z",
  layers: "M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
  down: "M6 9l6 6 6-6",
  back: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  settings: "M3 7h3m5 0h10M3 17h10m5 0h3M6 5h5v4H6zM13 15h5v4h-5z",

  reset: "M4 10a8 8 0 1 1 1 7M4 4v6h6",
  link: "M10 14l4-4M9 8l4-4a5 5 0 0 1 7 7l-4 4M15 16l-4 4a5 5 0 0 1-7-7l4-4",
  focus: "M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6",
  note: "M4 4h16v13H9l-5 4zM8 9h8m-8 4h5",
  close: "M6 6l12 12M18 6L6 18",
  side: "M2 4h20v16H2zM9 4v16",
  search: "M16 16l5 5M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0",
  train: "M5 4q7-3 14 0v13H5zM5 11h14M12 4v7M8 17l-3 4m11-4 3 4M8 14h1m6 0h1",
  arrow: "M3 12h18m-6-6 6 6-6 6",
};
const icon = (name) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${shapes[name]}"/></svg>`;
const button = (action, name, label, content = "") =>
  `<button data-action="${action}" data-testid="${action}" title="${label}" aria-label="${label}">${icon(name)}${content}</button>`;
const names = [
  "Карточки",
  "Маршрут",
  "Расписание",
  "Билеты",
  "Экспресс",
  "Список",
  "Панорама",
];
const dates = [
  "18 дек, 14:30",
  "18 дек, 12:15",
  "17 дек, 18:40",
  "16 дек, 09:20",
  "15 дек, 16:10",
  "12 дек, 10:00",
  "08 дек, 15:45",
];
const status = (i) => (i === 0 ? "Текущий" : i < 5 ? "Предложен" : "В архиве");
const number = (i) => String(i + 1).padStart(2, "0");
const picker = $("#picker");
const options = $("#options");
const narrow = matchMedia("(max-width: 759px)");
const params = new URLSearchParams(location.search);
const study = ["A", "B", "C"].includes(params.get("study"))
  ? params.get("study")
  : "A";
document.body.className = study;
const valid = [
  ...new Set(
    (params.get("set") || "")
      .split(",")
      .filter((s) => /^[0-6]$/.test(s))
      .map(Number),
  ),
];
let selected = valid.length ? valid : [0, 1];
let current =
  selected.find((i) => String(i) === params.get("active")) ?? selected[0];
let width = [320, 390, 480].includes(+params.get("width"))
  ? +params.get("width")
  : 390;
let linked = params.get("sync") !== "off";
let preset = params.get("state") === "selected";
let focused = params.get("focus") === "1";
let draft, opener, noticeTimer;
const notes = new Map();
const fresh = () =>
  names.map(() => ({ day: 1, ride: preset ? 0 : -1, scroll: 0 }));
let data = fresh();

function syncUrl() {
  const values = {
    study,
    set: selected.join(","),
    active: current,
    width,
    sync: linked ? "on" : "off",
    state: preset ? "selected" : "initial",
    focus: Number(focused),
  };
  history.replaceState(history.state, "", "?" + new URLSearchParams(values));
}
function notify(text) {
  const el = $("[role=status]");
  el.textContent = text;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => (el.textContent = ""), 2500);
}

// Each preview owns its date, choice and scroll offset.
function preview(i) {
  const { day, ride } = data[i];
  const days = ["Пт", "Сб", "Вс", "Пн", "Вт"];
  const routes = ["IR 15", "IC 1", "IR 17", "IC 3", "IR 19", "IC 5"];
  const price = (n) => 24 + n * 2 + day;
  return `<div class="product v${i}">
    <div class="route">${icon("train")} Цюрих ${icon("arrow")} Люцерн</div>
    <img src="alps.svg" alt="">
    <div class="journey"><strong>Январь</strong><span>1 пассажир</span></div>
    <div class="days">${days.map((d, n) => `<button data-day="${n}" data-testid="day-${n}" aria-pressed="${day === n}">${d}<b>${15 + n}</b></button>`).join("")}</div>
    <div class="trains">${routes
      .map((r, n) => {
        const hour = String(8 + n).padStart(2, "0");
        return `<button data-ride="${n}" data-testid="ride-${n}" aria-pressed="${n === ride}">
        <span class="time">${hour}:10 <i></i> ${hour}:55</span>
        <span class="info">${r} · 45 мин</span><strong>${price(n)} CHF</strong>
      </button>`;
      })
      .join("")}</div>
    <footer>${ride < 0 ? "Выберите поезд" : `${routes[ride]} · ${15 + day} янв.`} <b>${ride < 0 ? "—" : price(ride) + " CHF"}</b></footer>
  </div>`;
}
function panel(i) {
  const title = `<span class="index">${number(i)}</span>${names[i]}`;
  return `<article data-id="${i}" aria-label="${names[i]}">
    <div class="panel">
      ${study === "C" ? `<button data-action="pick" data-testid="pick" title="Изменить варианты" aria-label="Выбрать варианты · ${names[i]}">${title}${icon("down")}</button>` : title}
      <div class="space"></div>
      ${button("note", "note", "Комментарий к варианту " + names[i], notes.get(i) ? "<em></em>" : "")}
      ${focused ? button("return", "close", "Вернуться к просмотру") : button("focus", "focus", "На весь экран")}
    </div>
    <div class="frame" tabindex="0">${preview(i)}</div>
  </article>`;
}
function render() {
  if (picker.open) picker.close();
  if (picker.parentElement === $("aside")) document.body.append(picker);
  syncUrl();
  document.body.classList.toggle("focused", focused);
  const pick =
    study === "A"
      ? button(
          "pick",
          "layers",
          "Выбрать варианты",
          `Варианты <b>${selected.length}</b>${icon("down")}`,
        )
      : "";
  $("header").innerHTML =
    `<div class="brand">${icon("logo")}<span>Review Studio</span></div>
    <h1>Выбор поезда</h1>${pick}<div class="space"></div>
    ${button("settings", "settings", "Настройки вида", `<span>${width} px</span>`)}
    ${button("reset", "reset", "Сбросить превью")}
    ${button("share", "link", "Скопировать ссылку", "<span>Ссылка</span>")}`;
  $("aside").innerHTML =
    study === "B"
      ? button(
          "pick",
          "side",
          "Выбрать варианты",
          `Варианты <b>${selected.length}</b>`,
        )
      : "";
  const single = narrow.matches || focused;
  $("nav").innerHTML =
    single && selected.length > 1
      ? `
    ${button("prev", "back", "Предыдущий вариант")}
    <select aria-label="Активный вариант">${selected.map((i, n) => `<option value="${i}" ${i === current ? "selected" : ""}>${n + 1} из ${selected.length}${i === current ? "" : " · " + names[i]}</option>`).join("")}</select>
    ${button("next", "next", "Следующий вариант")}`
      : "";
  if ($("nav select"))
    $("nav select").onchange = (e) => switchTo(+e.target.value, "nav select");
  const canvas = $("#canvas");
  canvas.style.setProperty("--width", width + "px");
  canvas.innerHTML = (single ? [current] : selected).map(panel).join("");
  for (const frame of document.querySelectorAll(".frame")) {
    const id = +frame.parentElement.dataset.id;
    frame.scrollTop = data[id].scroll;
    frame.onscroll = () => {
      if (frame.scrollTop === data[id].scroll) return;
      data[id].scroll = frame.scrollTop;
      if (linked)
        for (const other of document.querySelectorAll(".frame")) {
          if (other !== frame && other.scrollTop !== frame.scrollTop) {
            other.scrollTop = frame.scrollTop;
            data[+other.parentElement.dataset.id].scroll = other.scrollTop;
          }
        }
    };
  }
}
function switchTo(i, selector) {
  current = i;
  render();
  $(selector)?.focus();
}
function openPicker(target) {
  if (picker.parentElement === $("aside")) document.body.append(picker);
  opener = target;
  draft = new Set(selected);
  picker.innerHTML = `<div class="heading">Для просмотра ${button("cancel", "close", "Закрыть")}</div>
    <label class="search">${icon("search")}<input type="search" placeholder="Поиск вариантов" aria-label="Поиск вариантов"></label>
    <div class="results"></div>
    <div class="actions"><button data-action="cancel">Отмена</button><button class="primary" data-action="apply" data-testid="apply"></button></div>`;
  const input = $("input[type=search]");
  input.oninput = list;
  list();
  if (study === "A")
    picker.style.left =
      Math.max(
        8,
        Math.min(innerWidth - 348, target.getBoundingClientRect().left),
      ) + "px";
  if (study === "B" && !narrow.matches) {
    $("aside").append(picker);
    picker.show();
  } else if (study === "C") {
    $("#workspace").prepend(picker);
    picker.show();
    picker.scrollIntoView({ block: "nearest" });
  } else picker.showModal();
  input.focus({ preventScroll: true });
}
function list() {
  const query = $(".search input").value.trim().toLowerCase();
  const rows = names.map((name, i) =>
    !name.toLowerCase().includes(query)
      ? ""
      : `<label class="row"><input type="checkbox" data-choice="${i}" data-testid="choice-${i}" ${draft.has(i) ? "checked" : ""}>
      <span>${name}<small>${dates[i]}</small></span><small class="badge">${status(i)}</small></label>`,
  );
  const active = rows.slice(0, 5).join("");
  const archive = rows.slice(5).join("");
  $(".results").innerHTML =
    active +
      (archive
        ? `<details ${query || [5, 6].some((i) => draft.has(i)) ? "open" : ""}><summary>Архив</summary>${archive}</details>`
        : "") || "<p>Ничего не найдено. Измените запрос.</p>";
  updateCount();
}
function updateCount() {
  const apply = $("[data-action=apply]");
  apply.disabled = !draft.size;
  apply.textContent = draft.size
    ? "Показать · " + draft.size
    : "Выберите вариант";
}
picker.onchange = (e) => {
  const i = +e.target.dataset.choice;
  if (e.target.checked) draft.add(i);
  else draft.delete(i);
  updateCount();
};
function modal(title, body, save = "") {
  options.innerHTML = `<div class="heading">${title}${button("cancel", "close", "Закрыть")}</div>
    ${body}${save ? `<div class="actions"><button data-action="cancel">Отмена</button><button class="primary" data-action="${save}" data-testid="${save}">Применить</button></div>` : ""}`;
  options.showModal();
}
function dismiss() {
  if (options.open) options.close();
  else if (picker.open) {
    picker.close();
    opener.focus({ preventScroll: true });
    opener.scrollIntoView({ block: "nearest" });
  }
}
function returnToSet() {
  if (history.state?.zoom) {
    history.back();
    return;
  }
  focused = false;
  switchTo(current, `[data-id="${current}"] [data-action=focus]`);
}
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  e.preventDefault();
  if (picker.open || options.open) dismiss();
  else if (focused) returnToSet();
});
document.addEventListener("click", async (e) => {
  if (e.target === picker && picker.matches(":modal")) {
    const rect = picker.getBoundingClientRect();
    if (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    )
      dismiss();
  }
  const target = e.target.closest("button");
  if (!target) return;
  const i = +target.closest("article")?.dataset.id;
  if (target.closest(".product")) {
    const { day, ride } = target.dataset;
    if (day != null) {
      data[i].day = +day;
      data[i].ride = -1;
    } else data[i].ride = data[i].ride === +ride ? -1 : +ride;
    const frame = target.closest(".frame");
    frame.innerHTML = preview(i);
    frame
      .querySelector(
        day != null ? `[data-day="${day}"]` : `[data-ride="${ride}"]`,
      )
      .focus({ preventScroll: true });
    return;
  }
  const action = target.dataset.action;
  if (picker.open && !picker.contains(target)) {
    dismiss();
    if (action === "pick") return;
  }
  switch (action) {
    case "pick":
      openPicker(target);
      break;
    case "cancel":
      dismiss();
      break;
    case "apply":
      selected = [...draft].sort((a, b) => a - b);
      if (!selected.includes(current)) current = selected[0];
      dismiss();
      if (focused) {
        returnToSet();
        break;
      }
      switchTo(current, "[data-action=pick]");
      break;
    case "focus":
      if (!history.state?.zoom)
        history.pushState({ zoom: true }, "", location.href);
      focused = true;
      switchTo(i, "[data-action=return]");
      break;
    case "return":
      returnToSet();
      break;
    case "prev":
    case "next":
      switchTo(
        selected[
          (selected.indexOf(current) +
            (action === "next" ? 1 : -1) +
            selected.length) %
            selected.length
        ],
        `[data-action=${action}]`,
      );
      break;
    case "settings":
      modal(
        "Настройки вида",
        `<label>Ширина до<select id="width">${[320, 390, 480].map((w) => `<option value="${w}" ${width === w ? "selected" : ""}>${w} px</option>`).join("")}</select></label>
        <label>Состояние<select id="state"><option>Начальное</option><option ${preset ? "selected" : ""}>Поезд выбран</option></select></label>
        <label><input id="sync" type="checkbox" ${linked ? "checked" : ""}> Синхронная прокрутка</label>`,
        "configure",
      );
      break;
    case "configure": {
      width = +$("#width").value;
      linked = $("#sync").checked;
      const changed = preset !== Boolean($("#state").selectedIndex);
      preset = Boolean($("#state").selectedIndex);
      if (changed) data = fresh();
      if (linked) for (const entry of data) entry.scroll = data[current].scroll;
      dismiss();
      switchTo(current, "[data-action=settings]");
      break;
    }
    case "reset":
      data = fresh();
      switchTo(current, "[data-action=reset]");
      notify("Превью сброшены");
      break;
    case "share":
      try {
        await navigator.clipboard.writeText(location.href);
        notify("Ссылка на набор и настройки скопирована");
      } catch {
        modal("Ссылка на просмотр", '<input readonly aria-label="Ссылка">');
        $("#options input").value = location.href;
        $("#options input").select();
      }
      break;
    case "note":
      options.dataset.id = i;
      modal(
        "Комментарий · " + names[i],
        '<textarea aria-label="Комментарий" placeholder="Что стоит изменить?"></textarea><small>Только в этой вкладке до перезагрузки</small>',
        "save",
      );
      $("textarea").value = notes.get(i) || "";
      $("textarea").focus();
      break;
    case "save": {
      const id = +options.dataset.id;
      notes.set(id, $("textarea").value.trim());
      dismiss();
      switchTo(current, `[data-id="${id}"] [data-action=note]`);
      notify(
        notes.get(id) ? "Комментарий сохранён в памяти" : "Комментарий удалён",
      );
    }
  }
});
window.onpopstate = () => {
  dismiss();
  focused = Boolean(history.state?.zoom);
  switchTo(
    current,
    focused
      ? "[data-action=return]"
      : `[data-id="${current}"] [data-action=focus]`,
  );
};
narrow.onchange = () => {
  dismiss();
  render();
};
render();
