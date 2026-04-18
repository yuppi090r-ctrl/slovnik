#!/usr/bin/env python3
"""
Slovnik — добавление поля `emoji` к каждой записи data/words.json.

Маппинг — по ключу `word` (точно как в JSON: с артиклем для существительных,
lemma для глаголов, точные фразы для выражений). Для служебных/предлогов/абстрактных
без прямого визуала — None (экспортируется как JSON null).

Запуск:
    python3 scripts/add_emojis.py

Проверка (вне скрипта):
    python3 -c "import json; d=json.load(open('data/words.json')); \
      print('with:', sum(1 for w in d['words'] if w.get('emoji'))); \
      print('null:', sum(1 for w in d['words'] if w.get('emoji') is None)); \
      print('missing:', sum(1 for w in d['words'] if 'emoji' not in w))"
"""

import json
from pathlib import Path

# Ключ — поле `word` из data/words.json (в точности как в JSON).
EMOJI_MAP = {
    # --- ГЛАГОЛЫ (ДЕЙСТВИЯ) ---
    "arbeiten": "💼",
    "wohnen": "🏡",
    "lernen": "📚",
    "haben": "🫴",
    "sein": "✨",
    "gehen": "🚶",
    "kommen": "🏃",
    "sprechen": "🗣️",
    "finden": "🔎",
    "helfen": "🤝",
    "antworten": "💬",
    "lesen": "📖",
    "erzählen": "📢",
    "ändern": "🔄",
    "holen": "🧺",
    "suchen": "🔍",
    "besuchen": "🚪",
    "schreiben": "✍️",
    "verstehen": "🧠",
    "glauben": "🙏",
    "machen": "🛠️",
    "essen": "🍽️",
    "trinken": "🥤",
    "schlafen": "😴",
    "sehen": "👀",
    "wissen": "💡",
    "können": "💪",
    "müssen": "❗",
    "wollen": "🙋",
    "geben": "🤲",
    "nehmen": "✊",
    "bringen": "📦",
    "sagen": "💬",
    "fragen": "❓",
    "hören": "👂",
    "kaufen": "🛒",
    "verkaufen": "🏷️",
    "bezahlen": "💳",
    "warten": "⏳",
    "öffnen": "🔓",
    "schließen": "🔒",
    "reisen": "🧳",
    "fahren": "🚗",
    "fliegen": "✈️",
    "schwimmen": "🏊",
    "kochen": "🍳",
    "backen": "🥐",
    "tanzen": "💃",
    "singen": "🎤",
    "lachen": "😂",

    # --- РАБОТА И ОФИС ---
    "der Kollege": "👥",
    "der Chef": "👔",
    "die Firma": "🏢",
    "das Büro": "🏢",
    "der Computer": "💻",
    "die E-Mail": "📧",
    "der Termin": "📅",
    "die Arbeit": "💼",
    "der Beruf": "🎓",
    "das Gehalt": "💰",

    # --- ДОМ И БЫТ ---
    "das Haus": "🏠",
    "die Wohnung": "🏢",
    "das Zimmer": "🛏️",
    "der Tisch": "🪑",
    "der Stuhl": "🪑",
    "das Bett": "🛏️",
    "der Schrank": "🗄️",
    "die Küche": "🍳",
    "das Fenster": "🪟",
    "die Tür": "🚪",
    "die Lampe": "💡",
    "das Glas": "🥛",
    "der Teller": "🍽️",
    "das Messer": "🔪",
    "die Gabel": "🍴",
    "der Löffel": "🥄",
    "die Seife": "🧼",
    "das Handtuch": "🧻",
    "der Schlüssel": "🔑",
    "das Handy": "📱",

    # --- ЕДА И НАПИТКИ ---
    "das Essen": "🍲",
    "das Trinken": "🥛",
    "das Brot": "🍞",
    "die Milch": "🥛",
    "der Kaffee": "☕",
    "der Tee": "🍵",
    "das Wasser": "💧",
    "der Saft": "🧃",
    "das Fleisch": "🥩",
    "der Fisch": "🐟",
    "das Gemüse": "🥦",
    "das Obst": "🍎",
    "der Apfel": "🍏",
    "die Banane": "🍌",
    "der Zucker": "🍬",
    "das Salz": "🧂",
    "das Ei": "🥚",
    "der Käсе": "🧀",      # внимание: в JSON здесь кириллические с/е — сохраняем точный ключ
    "die Butter": "🧈",
    "der Reis": "🍚",

    # --- ВОПРОСЫ И УКАЗАТЕЛИ ---
    "wer": "🙋",
    "was": "❓",
    "wo": "📍",
    "wann": "🕒",
    "warum": "🤔",
    "wie": "❓",
    "wohin": "➡️",
    "woher": "⬅️",
    "wessen": "🫵",
    "welcher": "🔸",
    "hier": "📍",
    "da": "👉",
    "dort": "🫳",
    "hierher": "↩️",
    "dorthin": "↪️",
    "rechts": "➡️",
    "links": "⬅️",
    "oben": "⬆️",
    "unten": "⬇️",
    "überall": "🌐",

    # --- ВРЕМЯ ---
    "heute": "📆",
    "morgen": "🌅",
    "gestern": "🌒",
    "jetzt": "⏱️",
    "bald": "⏭️",
    "spät": "🌙",
    "früh": "🌄",
    "immer": "♾️",
    "nie": "🚫",
    "manchmal": "🤷",
    "oft": "🔁",
    "selten": "🌘",
    "der Tag": "☀️",
    "die Nacht": "🌃",
    "die Woche": "🗓️",
    "der Monat": "📅",
    "das Jahr": "🎉",
    "die Zeit": "⏰",
    "die Stunde": "🕐",
    "die Minute": "⏲️",

    # --- КАЧЕСТВА И ЦВЕТА ---
    "gut": "👍",
    "schlecht": "👎",
    "schön": "😍",
    "hässlich": "🫣",
    "groß": "📏",
    "klein": "🤏",
    "neu": "🆕",
    "alt": "👴",
    "jung": "🧒",
    "schnell": "⚡",
    "langsam": "🐢",
    "teuer": "💎",
    "billig": "🪙",
    "rot": "🟥",
    "blau": "🟦",
    "grün": "🟩",
    "gelb": "🟨",
    "schwarz": "⬛",
    "weiß": "⬜",
    "grau": "🔘",

    # --- ЛЮДИ И СЕМЬЯ ---
    "der Mensch": "🧑",
    "die Frau": "👩",
    "der Mann": "👨",
    "das Kind": "🧒",
    "die Eltern": "👨‍👩‍👧",
    "der Vater": "👨‍🦱",
    "die Mutter": "👩‍🦰",
    "der Sohn": "👦",
    "die Tochter": "👧",
    "der Bruder": "👬",
    "die Schwester": "👭",
    "der Freund": "🧑‍🤝‍🧑",
    "die Freundin": "👯",
    "die Leute": "👥",
    "die Familie": "👨‍👩‍👧‍👦",

    # --- ПРЕДЛОГИ И СЛУЖЕБНЫЕ (всё null) ---
    "mit": None,
    "ohne": None,
    "für": None,
    "und": None,
    "oder": None,
    "aber": None,
    "sehr": None,
    "viel": "🧺",     # много — корзина
    "wenig": "🤏",
    "auch": None,
    "nur": None,
    "zusammen": "🫂",
    "selbst": "🪞",
    "von": None,
    "zu": None,

    # --- ТРАНСПОРТ И ПУТЬ ---
    "das Auto": "🚗",
    "der Zug": "🚆",
    "das Flugzeug": "✈️",
    "das Ticket": "🎫",
    "der Bahnhof": "🚉",
    "der Flughafen": "🛫",
    "das Hotel": "🏨",
    "die Stadt": "🏙️",
    "das Land": "🌍",
    "der Weg": "🛤️",

    # --- ЗДОРОВЬЕ И ТЕЛО ---
    "der Körper": "🧍",
    "der Kopf": "🗣️",
    "der Rücken": "🔙",
    "der Bauch": "🤰",
    "das Bein": "🦵",
    "der Arm": "💪",
    "die Hand": "✋",
    "das Auge": "👁️",
    "der Mund": "👄",
    "die Nase": "👃",
    "krank": "🤒",
    "gesund": "💚",
    "die Medizin": "💊",
    "der Arzt": "🧑‍⚕️",
    "die Apotheke": "🏥",
    "wehtun": "🤕",
    "das Fieber": "🌡️",

    # --- ГОРОД И ДЕНЬГИ ---
    "die Straße": "🛣️",
    "die Haltestelle": "🚏",
    "die Ampel": "🚦",
    "geradeaus": "⬆️",
    "das Geld": "💵",
    "bar": "💶",
    "der Bankautomat": "🏧",
    "der Preis": "🏷️",

    # --- ОДЕЖДА И ПОКУПКИ ---
    "die Kleidung": "👕",
    "das T-Shirt": "👕",
    "die Hose": "👖",
    "die Jacke": "🧥",
    "die Größe": "📐",
    "anprobieren": "🪞",

    # --- КАК ДЕЛА И МОЙ ДЕНЬ ---
    "Wie geht es dir?": "👋",
    "Mir geht es gut.": "😊",
    "Ich bin müde.": "😪",
    "aufstehen": "⏰",
    "frühstücken": "🥐",
    "zur Arbeit gehen": "🚶‍♂️",
    "nach Hause kommen": "🏡",
    "Zähne putzen": "🪥",
    "Der Tag war super.": "🌟",
    "Ich habe Deutsch gelernt.": "🇩🇪",
    "zuerst": "1️⃣",
    "dann": "2️⃣",
    "danach": "3️⃣",

    # --- ИЗ КНИГИ (УЧЕБА И ДОМ) ---
    "das Heft": "📓",
    "das Lehrbuch": "📘",
    "der Kuli": "🖊️",
    "der Bleistift": "✏️",
    "das Wörterbuch": "📖",
    "die Übung": "🏋️",
    "der Fehler": "❌",
    "richtig": "✅",
    "falsch": "❎",
    "die Wand": "🧱",
    "der Teppich": "🟫",
    "der Sessel": "🛋️",

    # --- ЖИВОТНЫЕ И ПРИРОДА ---
    "der Hund": "🐕",
    "die Katze": "🐈",
    "das Pferd": "🐎",
    "der Vogel": "🐦",
    "die Maus": "🐁",
    "der Baum": "🌳",
    "die Blume": "🌸",
    "der Berg": "⛰️",
    "der See": "🏞️",
    "die Sonne": "☀️",
    "der Regen": "🌧️",
    "warm": "🔥",

    # --- ГЛАГОЛЫ ИЗ ПРАКТИКУМА ---
    "brauchen": "🧲",
    "zeichnen": "✏️",
    "spielen": "🎲",
    "übersetzen": "🔤",
    "wiederholen": "🔁",
    "korrigieren": "✏️",

    # --- ВЫРАЖЕНИЯ ---
    "Wie bitte?": "🤨",
    "Ich verstehe das nicht.": "🤷",
    "Langsam, bitte.": "🐢",
    "Keine Ahnung.": "🤷‍♂️",
    "Viel Glück!": "🍀",
}


def main() -> None:
    root = Path(__file__).resolve().parent.parent
    path = root / "data" / "words.json"

    data = json.loads(path.read_text(encoding="utf-8"))
    words = data["words"]

    missing = []
    with_emoji = 0
    null_emoji = 0

    for w in words:
        key = w["word"]
        if key in EMOJI_MAP:
            emoji = EMOJI_MAP[key]
            w["emoji"] = emoji
            if emoji is None:
                null_emoji += 1
            else:
                with_emoji += 1
        else:
            missing.append(key)
            w["emoji"] = None
            null_emoji += 1

    path.write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    print(f"total: {len(words)}")
    print(f"with emoji: {with_emoji}")
    print(f"null emoji: {null_emoji}")
    print(f"missing in map: {len(missing)}")
    if missing:
        print("Missing keys (получили null):")
        for k in missing:
            print(f"  - {k!r}")


if __name__ == "__main__":
    main()
