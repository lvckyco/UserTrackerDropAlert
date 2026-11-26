# 🎁 User Tracker & Drop Alert

**Version:** 4.0.0 · **Autor:** Lvckyco · **Typ:** BetterDiscord-Plugin

Ein BetterDiscord-Plugin, das im Hintergrund läuft und dich sofort benachrichtigt, wenn **ausgewählte User** in **ausgewählten Channels** einen **Drop / Giveaway** posten – mit Popup, Ton und optionaler Weiterleitung an einen Discord-Webhook.

---

## ✨ Funktionen

- 👤 **User-Tracking** – überwacht bestimmte User (Username oder Anzeigename, Groß-/Kleinschreibung egal)
- #️⃣ **Channel-Filter** – nur bestimmte Channels überwachen (serverübergreifend), oder alle
- 🔍 **Suchwörter** – meldet nur Nachrichten, die bestimmte Wörter enthalten (z. B. `drop`, `giveaway`)
- 📦 **Durchsucht alles** – normalen Text, Embeds und Components V2 (Container, Text, Buttons)
- 🔔 **Popup-Benachrichtigung** oben rechts – Klick darauf springt direkt zur Nachricht
- 🔊 **Ton** bei jedem Drop (abschaltbar)
- 🔗 **Webhook-Weiterleitung** – jeder Drop wird zusätzlich an einen Discord-Webhook geschickt (z. B. aufs Handy)
- 🧪 **Test-Button** – Benachrichtigung und Webhook mit einem Klick testen

---

## 📥 Installation

1. [BetterDiscord](https://betterdiscord.app/) installieren (falls noch nicht vorhanden).
2. Die Datei `UserTrackerDropAlert.plugin.js` in den Plugin-Ordner kopieren:
   - **Windows:** `%appdata%\BetterDiscord\plugins`
   - **macOS:** `~/Library/Application Support/BetterDiscord/plugins`
   - **Linux:** `~/.config/BetterDiscord/plugins`
3. Discord → **Einstellungen → Plugins** → *User Tracker & Drop Alert* aktivieren.

> 💡 Optional: Die mitgelieferte `User Tracker & Drop Alert.config.json` in denselben Ordner legen, um die fertigen Einstellungen (User, Channels, Suchwörter) direkt zu übernehmen. **Discord muss dabei geschlossen sein.**

---

## ⚙️ Einstellungen

Öffnen über **Einstellungen → Plugins → Zahnrad ⚙️** beim Plugin.

| Bereich | Beschreibung |
|---|---|
| **👤 Verfolgte User** | Namen eingeben und *Hinzufügen* drücken (oder Enter). Ohne User wird **nichts** gemeldet. |
| **#️⃣ Channels** | Server auswählen → Channels anhaken. Keine Auswahl = **alle Channels** werden überwacht. Unten siehst du alle gewählten Channels und kannst sie entfernen. |
| **Suchwörter** | Mit Komma getrennt, z. B. `drop, giveaway`. Leer = **jede** Nachricht der User wird gemeldet. |
| **Nachrichtentext prüfen** | An = auch normaler Text wird durchsucht, nicht nur Embeds/Components. |
| **Ton abspielen** | Kurzer Piepton bei jedem Drop. |
| **🔗 Webhook** | Webhook-URL einfügen → jeder Drop wird zusätzlich dorthin gesendet. Leer = aus. |
| **🔔 Test-Benachrichtigung** | Zeigt ein Test-Popup und testet den Webhook (mit Rückmeldung). |

---

## 📄 Config-Datei (`config.json`)

```json
{
  "settings": {
    "users": ["Syncie"],
    "channels": ["1493168400837382196", "..."],
    "keywords": ["drop", "giveaway"],
    "checkContent": true,
    "sound": true,
    "webhookUrl": ""
  }
}
```

| Feld | Typ | Bedeutung |
|---|---|---|
| `users` | Liste | Usernamen / Anzeigenamen, die überwacht werden |
| `channels` | Liste | Channel-IDs; leer = alle Channels |
| `keywords` | Liste | Suchwörter (Groß-/Kleinschreibung egal – `drop`, `Drop`, `DROP` reicht also einmal) |
| `checkContent` | true/false | Normalen Nachrichtentext mit durchsuchen |
| `sound` | true/false | Ton bei Drop |
| `webhookUrl` | Text | Discord-Webhook-URL (optional) |

**Aktuell eingestellt:** User *Syncie*, 18 Channels, Suchwörter *drop* und *giveaway*, Ton an, kein Webhook.

> 💡 **Channel-ID herausfinden:** Discord → Einstellungen → Erweitert → *Entwicklermodus* an → Rechtsklick auf Channel → *Channel-ID kopieren*.

---

## 🔗 Webhook einrichten (optional)

1. In deinem eigenen Server: **Channel bearbeiten → Integrationen → Webhooks → Neuer Webhook**.
2. **Webhook-URL kopieren** und im Plugin einfügen.
3. Mit **🔔 Test-Benachrichtigung** prüfen – es sollte „Webhook gesendet ✅“ erscheinen.

Die Meldung enthält: wer gepostet hat, Channel + Server und einen direkten Link zur Nachricht.

> ⚠️ Die Webhook-URL ist wie ein Passwort – **nicht teilen**. Wer sie hat, kann in deinen Channel posten.

---

## 🛠️ Fehlerbehebung

| Problem | Lösung |
|---|---|
| „Dispatcher nicht gefunden“ | Discord/BetterDiscord wurde aktualisiert → BetterDiscord neu installieren, Discord neu starten. |
| Keine Meldung trotz Drop | Stimmt der Name? Ist der Channel ausgewählt? Kommt ein Suchwort wirklich vor? |
| Zu viele Meldungen | Suchwörter genauer machen, z. B. `drop incoming` statt `drop`. |
| „Webhook: URL ungültig“ | URL muss mit `https://discord.com/api/webhooks/…` beginnen. |
| „Webhook-Fehler 404“ | Webhook wurde gelöscht → neuen erstellen. |
| „Webhook-Fehler 401“ | URL falsch kopiert. |
| „BdApi.Net.fetch nicht verfügbar“ | BetterDiscord aktualisieren. |

Details stehen in der Konsole (**Strg + Shift + I** → Console, nach `[DropAlert]` filtern).

---

## ⚠️ Hinweis

Client-Mods wie BetterDiscord verstoßen gegen die Nutzungsbedingungen von Discord. Die Nutzung erfolgt auf eigenes Risiko.
