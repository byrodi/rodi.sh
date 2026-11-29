const groups = {
  all: "Все",
  apps: "Приложения",
  games: "Игры и моды",
  tools: "Инструменты",
  archive: "Архив",
};

const projects = [
  {
    id: "tidebot", name: "Tidebot", group: "games", type: "Браузерная игра",
    description: "Напишите скрипт, и рыбацкая лодка выполнит его. Автоматизируйте ловлю, улучшайте лодку и постройте маяк.",
    url: "https://byrodi.github.io/tidebot/", action: "Играть", preview: "tide-demo", featured: true,
  },
  {
    id: "easyappoint.online", name: "easyappoint", group: "apps", type: "Сервис онлайн-записи",
    description: "Календарь и бот для частных специалистов. Клиент выбирает свободное время, а бот напоминает о визите.",
    url: "https://easyappoint.online/", action: "Открыть сервис", codeLabel: "О проекте на GitHub", preview: "appointment-demo", featured: true,
  },
  {
    id: "dwarf-builds-drg", name: "Dwarf Builds", group: "games", type: "Мод для Deep Rock Galactic",
    description: "Посмотрите снаряжение всей команды прямо в игре. Скопируйте понравившийся билд и поделитесь им через код.",
    url: "https://mod.io/g/drg/m/dwarf-builds", action: "Открыть на mod.io", image: "dwarf", alt: "Окно со снаряжением команды в Deep Rock Galactic", featured: true,
  },
  {
    id: "smart-laser-pointer-drg", name: "Smart Laser Pointer", group: "games", type: "Мод для Deep Rock Galactic",
    description: "Наведите лазерный указатель на объект, чтобы узнать, что перед вами и зачем оно нужно.",
    url: "https://mod.io/g/drg/m/smart-laser-pointer", action: "Открыть на mod.io", image: "laser", alt: "Подсказки сканера Smart Laser Pointer в игре", featured: true,
  },
  {
    id: "umbra-shadows-drg", name: "Umbra Shadows", group: "games", type: "Мод для Deep Rock Galactic",
    description: "Сигнальные ракеты отбрасывают мягкие тени и светят цветом класса. У налобных фонарей тоже появляются тени.",
    url: "https://mod.io/g/drg/m/umbra-shadows", action: "Открыть на mod.io", image: "umbra", alt: "Одна сцена до и после включения Umbra Shadows", featured: true,
  },
  {
    id: "dwarf-builds-web", name: "Dwarf Builds Web", group: "games",
    description: "Веб-каталог билдов Deep Rock Galactic с кодами для импорта в мод.",
    url: "https://dwarfbuilds.pages.dev/", action: "Открыть каталог", image: "dwarf-web", alt: "Веб-каталог Dwarf Builds",
  },
  {
    id: "personaltube", name: "PersonalTube", group: "apps",
    description: "Персональная лента YouTube, которую ИИ подбирает по истории просмотров. Запускается локально.",
    url: "https://byrodi.github.io/personaltube/", action: "Открыть сайт",
  },
  {
    id: "proxyrun-releases", name: "Proxyrun", group: "apps",
    description: "Прокси-клиент с профилями для отдельных приложений на Windows и Linux.",
    url: "https://stependiant.github.io/proxyrun-releases/", action: "Открыть сайт", codeLabel: "Релизы на GitHub",
  },
  {
    id: "wynncard", name: "wynncard", group: "games",
    description: "Редактор карточек предметов Wynncraft с экспортом в PNG.",
    url: "https://byrodi.github.io/wynncard/", action: "Открыть редактор",
  },
  {
    id: "wynncraft-collection", name: "Wynncraft Collection", group: "games",
    description: "Личная галерея мифических предметов и список комплектов для коллекции.",
    url: "https://byrodi.github.io/wynncraft-collection/", action: "Открыть коллекцию",
  },
  {
    id: "wynnhermes", name: "wynnhermes", group: "games",
    description: "Сканер рынка Wynncraft, который присылает в Telegram подборку подходящих предметов.",
  },
  {
    id: "frontend-design", name: "Frontend Design", group: "tools",
    description: "Розово-сливовая дизайн-система для веба и приложений. Токены CSS, интерактивный шаблон и бренд rodi.",
    url: "https://byrodi.github.io/frontend-design/", action: "Открыть демо", image: "design", alt: "Палитра и компоненты дизайн-системы Frontend Design",
  },
  { id: "skills", name: "Skills", group: "tools", description: "Каталог навыков для Claude Code и Codex." },
  { id: "sketchdraw", name: "sketchdraw", group: "tools", description: "Превращает Mermaid и JSON в рисованные диаграммы и эскизы интерфейсов." },
  { id: "ui-gallery", name: "UI Gallery", group: "tools", description: "Собирает состояния интерфейса на одной странице с живыми примерами." },
  { id: "humanizer", name: "Humanizer", group: "tools", description: "Навык для правки канцелярита и шаблонных фраз на русском и английском." },
  { id: "project-docs", name: "Project Docs", group: "tools", description: "Навык для ведения документации проекта рядом с кодом." },
  { id: "github-publish", name: "GitHub Publish", group: "tools", description: "Проверяет проект на секреты и подготавливает репозиторий к публикации." },
  { id: "chrome-devtools", name: "Chrome DevTools", group: "tools", description: "Навык для работы с браузером через Chrome DevTools MCP." },
  { id: "java-code-style", name: "Java Code Style", group: "tools", description: "Стиль Java на основе Google Java Style и конфигурация Checkstyle." },
  { id: "typescript-code-style", name: "TypeScript Code Style", group: "tools", description: "Стиль TypeScript и JavaScript с настройками типизации и форматирования." },
  { id: "minimal-code-discipline", name: "Minimal Code Discipline", group: "archive", description: "Навык для точечных правок с переиспользованием существующего кода." },
  { id: "rust-code-style", name: "Rust Code Style", group: "archive", description: "Стиль Rust и настройки rustfmt и Clippy." },
];
