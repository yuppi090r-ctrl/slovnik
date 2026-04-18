# slovnik

Сайт для изучения немецких слов (A1). PWA, 279 слов, 18 категорий.

Наследую правила из родительских CLAUDE.md (`~/CLAUDE.md`, `../../CLAUDE.md`). Здесь — только специфика.

## Живой сайт

https://yuppi090r-ctrl.github.io/slovnik/ · репо `yuppi090r-ctrl/slovnik` · ветка `master` (Pages корень)

## Архитектура

Статика без сборщика. Ваниль: ES6 модуль + CSS + HTML + SW.

- `index.html` — разметка (DOM-ID стабильны, см. ниже)
- `style.css` — mobile-first, dark theme, amber/violet/teal палитра, медиа-брейки 320/380/600/900/landscape
- `app.js` — один `state`, один `render()`, dispatch по режиму. Persistence в `localStorage['slovnik:v1']`
- `sw.js` — precache статики + cache-first; `CACHE_NAME` бампается при релизах
- `data/words.json` — источник истины для UI
- `data/source.txt` + `scripts/parse.py` + `scripts/add_emojis.py` — регенерация JSON

## Критичные DOM-контракты

Эти ID/class читаются из `app.js`, НЕ переименовывать без апдейта кода:

`#card`, `.face.front`, `.face.back`, `.flipped`, `#c-cat`, `#c-word`, `#c-ipa`, `#c-image`, `#c-trans`, `#c-back-ipa`, `#c-ex`, `#c-ex-ipa`, `#c-ex-ru`, `#prev`, `#next`, `#pos`, `#total`, `#count`, `#categories`, `.chip`, `#shuffleToggle`, `#hideTranslit`, `#autoSpeak`, `.hide-ipa .ipa, .hide-ipa .ex-ipa, .hide-ipa .back-ipa`, `#search`, `#list`, `.row`, `.row-detail`, `#q-prompt`, `#q-sub`, `#q-options`, `.q-opt`, `.q-opt.correct`, `.q-opt.wrong`, `#q-ok`, `#q-err`, `#q-reset`, `#q-direction`, `#q-streak`, `#q-progress`, `#q-hint`, `#view-cards`, `#view-list`, `#view-quiz`, `.view.hidden`, `.modes button[data-mode=…]`, `#settingsBtn`, `#settingsPop`, `#bot-words`, `#bot-cats`.

## Как обновить слова

1. Положи свежий список в `data/source.txt`
2. `python3 scripts/parse.py` → перегенерит `data/words.json` (эмодзи слетают)
3. `python3 scripts/add_emojis.py` → вернёт эмодзи по словарю; незнакомые слова получат `null` — допиши в `EMOJI_MAP`
4. Бамп `CACHE_NAME` в `sw.js` (`slovnik-vN` → `vN+1`) чтобы PWA-клиенты получили новое
5. `git commit && git push` — Pages пересоберёт за 1–2 минуты

## Локальный dev

```bash
python3 -m http.server 5173
# → http://localhost:5173/
```

SW агрессивно кэширует в dev — для чистой проверки: DevTools → Application → Service Workers → Unregister, или `await caches.keys().then(ks => ks.forEach(k => caches.delete(k)))` в консоли.

## Тестирование

Через playwright MCP (mobile 390×844, desktop 1280×800). Ключевые сценарии:
- Flip по Space/клику/свайпу вниз, навигация стрелками/свайпами, long-press speak
- Квиз: направление DE↔RU, streak, progress, правильный/неправильный ответ
- Список: поиск с умляутами (`oeffnen` = `öffnen`), раскрытие `.row` с клавиатуры
- Popover настроек: Esc закрывает, Tab внутри трапа
- localStorage persistence после reload

## Известные ограничения

- 34 слова без примеров (короткие существительные, цвета, части тела) — это исходник, не баг
- `data/words.json` регенерируется из `data/source.txt` через парсер — не правь JSON напрямую, правь источник и перезапусти `parse.py` + `add_emojis.py`
- SW precache cache-first: изменения подхватываются только при бампе `CACHE_NAME`. Для более мягкой стратегии нужен network-first на `words.json`

## Опыт роя

Весь проект собран волнами агентов: ⟁ Дизайн, ⟁ Интеракции, ⟁ PWA, ⟁ Эмодзи+UI, ⟁ QA-человек, ⟁ Code Review, ⟁ Content Data, ⟁ QA2 UX+A11y+Perf. Конфликты по файлам решаются разделением владения (у каждого агента свои файлы). Метка роя — ⟁.
