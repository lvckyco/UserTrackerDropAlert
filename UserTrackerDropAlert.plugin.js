/**
 * @name User Tracker & Drop Alert
 * @author Lvckyco
 * @description 🎁 Läuft im Hintergrund und meldet Drops von ausgewählten Usern in ausgewählten Channels. Einstellungen über das Zahnrad.
 * @version 4.0.0
 */

module.exports = class UserTrackerDropAlert {
    constructor(meta) {
        this.meta = meta;
        this.defaults = {
            users: [],          // Usernamen (lowercase-Vergleich)
            channels: [],       // Channel-IDs; leer = alle Channels
            keywords: ["drop incoming", "enter drop", "drop id"], // Wörter, nach denen gesucht wird
            checkContent: true, // auch normalen Nachrichtentext prüfen
            sound: true,
            webhookUrl: ""      // optional: Discord-Webhook für Weiterleitung der Meldung
        };
    }

    /* ---------- Speicher ---------- */
    get settings() {
        const s = BdApi.Data.load(this.meta.name, "settings") || {};
        return Object.assign({}, this.defaults, s);
    }
    save(s) { BdApi.Data.save(this.meta.name, "settings", s); }

    /* ---------- Discord-Module ---------- */
    loadModules() {
        const W = BdApi.Webpack;
        this.Dispatcher = W.getModule(m => m?.dispatch && m?.subscribe && m?.unsubscribe, { searchExports: true });
        this.GuildStore = W.getStore("GuildStore");
        this.ChannelStore = W.getStore("ChannelStore");
        this.GuildChannelStore = W.getStore("GuildChannelStore");
        this.Nav = W.getByKeys("transitionTo") || W.getModule(m => typeof m?.transitionTo === "function", { searchExports: true });
    }

    /* ---------- Start/Stop ---------- */
    start() {
        this.loadModules();
        this.onMessage = e => this.handleMessage(e);
        if (this.Dispatcher) this.Dispatcher.subscribe("MESSAGE_CREATE", this.onMessage);
        else BdApi.UI.showToast("Drop Alert: Dispatcher nicht gefunden", { type: "error" });

        BdApi.DOM.addStyle(this.meta.name, `
            @keyframes dropIn { from { opacity:0; transform:translateX(400px) } to { opacity:1; transform:none } }
            .uta-toast { position:fixed; right:20px; z-index:10001; cursor:pointer; max-width:350px;
                background:linear-gradient(135deg,#FF6B6B,#FF8E72); color:#fff; padding:14px 18px;
                border-radius:8px; box-shadow:0 4px 20px rgba(0,0,0,.4); animation:dropIn .35s ease-out;
                font-family:'gg sans','Segoe UI',sans-serif; transition:opacity .3s; }
            .uta-panel { color:var(--text-normal); font-size:14px; }
            .uta-panel h3 { color:var(--header-primary); font-weight:700; margin:16px 0 8px; font-size:15px; }
            .uta-panel input[type=text], .uta-panel select { width:100%; box-sizing:border-box; padding:8px 10px;
                background:var(--input-background, #1e1f22); color:var(--text-normal); border:none; border-radius:4px; }
            .uta-row { display:flex; gap:8px; margin-bottom:8px; }
            .uta-btn { padding:8px 14px; border:none; border-radius:4px; color:#fff; font-weight:600; cursor:pointer; background:#5865F2; white-space:nowrap; }
            .uta-btn.red { background:#DA373C; padding:4px 10px; font-size:12px; }
            .uta-list { max-height:220px; overflow-y:auto; }
            .uta-item { display:flex; align-items:center; justify-content:space-between; padding:8px 10px;
                background:var(--background-secondary); border-radius:4px; margin-bottom:6px; }
            .uta-check { display:flex; align-items:center; gap:8px; padding:4px 0; cursor:pointer; }
            .uta-hint { color:var(--text-muted); font-size:12px; margin-bottom:8px; }
        `);
    }

    stop() {
        if (this.Dispatcher && this.onMessage) this.Dispatcher.unsubscribe("MESSAGE_CREATE", this.onMessage);
        BdApi.DOM.removeStyle(this.meta.name);
        document.querySelectorAll(".uta-toast").forEach(n => n.remove());
    }

    /* ---------- Nachrichten-Check ---------- */
    handleMessage(event) {
        try {
            const msg = event?.message;
            if (!msg?.author) return;
            const s = this.settings;
            if (!s.users.length) return;

            const names = [msg.author.username, msg.author.global_name].filter(Boolean).map(n => n.toLowerCase());
            if (!s.users.some(u => names.includes(u.toLowerCase()))) return;

            if (s.channels.length && !s.channels.includes(msg.channel_id)) return;

            const keys = s.keywords.map(k => k.toLowerCase()).filter(Boolean);
            let text = JSON.stringify(msg.embeds || []) + " ";
            text += JSON.stringify(msg.components || []) + " "; // Components V2 (Container, Text, Buttons)
            if (s.checkContent) text += msg.content || "";
            text = text.toLowerCase();
            if (keys.length && !keys.some(k => text.includes(k))) return;

            this.notify(msg);
        } catch (err) {
            console.error("[DropAlert]", err);
        }
    }

    notify(msg, verbose = false) {
        const channel = this.ChannelStore?.getChannel(msg.channel_id);
        const guild = channel?.guild_id ? this.GuildStore?.getGuild(channel.guild_id) : null;
        const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

        const offset = 20 + document.querySelectorAll(".uta-toast").length * 95;
        const el = document.createElement("div");
        el.className = "uta-toast";
        el.style.top = offset + "px";
        el.innerHTML = `
            <div style="font-weight:700;font-size:16px;margin-bottom:6px">🎁 DROP!</div>
            <div style="font-size:13px">
                <b>Von:</b> ${esc(msg.author.global_name || msg.author.username)}<br>
                <b>In:</b> #${esc(channel?.name || "unbekannt")}${guild ? " · " + esc(guild.name) : ""}
            </div>`;
        el.onclick = () => {
            const path = `/channels/${channel?.guild_id || "@me"}/${msg.channel_id}/${msg.id}`;
            if (this.Nav?.transitionTo) this.Nav.transitionTo(path);
            el.remove();
        };
        document.body.appendChild(el);
        setTimeout(() => { el.style.opacity = "0"; setTimeout(() => el.remove(), 300); }, 8000);

        if (this.settings.sound) this.beep();
        this.sendWebhook(msg, channel, guild, verbose);
    }

    async sendWebhook(msg, channel, guild, verbose = false) {
        const raw = this.settings.webhookUrl?.trim();
        const toast = (t, type) => verbose && BdApi.UI.showToast(t, { type });
        if (!raw) return toast("Webhook: keine URL eingetragen", "warning");
        // nur den sauberen Teil behalten (ohne /slack, /github, Leerzeichen, ?…)
        const m = raw.match(/^https:\/\/(?:canary\.|ptb\.)?discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\/(\d+)\/([\w-]+)/);
        if (!m) return toast("Webhook: URL ungültig", "error");
        const url = `https://discord.com/api/webhooks/${m[1]}/${m[2]}`;
        const link = `https://discord.com/channels/${channel?.guild_id || "@me"}/${msg.channel_id}/${msg.id}`;
        const body = {
            username: "Drop Alert",
            embeds: [{
                title: "🎁 Drop erkannt!",
                color: 0xFF6B6B,
                fields: [
                    { name: "Von", value: msg.author.global_name || msg.author.username || "?", inline: true },
                    { name: "Channel", value: `#${channel?.name || "unbekannt"}${guild ? " · " + guild.name : ""}`, inline: true },
                    { name: "Link", value: link }
                ],
                timestamp: new Date().toISOString()
            }]
        };
        const opts = {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        };
        // Über BetterDiscords Netzwerk (läuft außerhalb des Fensters, kein Origin-Header).
        // window.fetch wird von Discord mit Fehler 50067 "Ungültige Anfrageherkunft" abgelehnt.
        const send = async b => {
            if (!BdApi.Net?.fetch) throw new Error("BdApi.Net.fetch nicht verfügbar – BetterDiscord aktualisieren");
            const bytes = new TextEncoder().encode(b);
            const variants = [
                { method: "POST", headers: { "Content-Type": "application/json" }, body: bytes, timeout: 10000 },
                { method: "POST", headers: { "Content-Type": "application/json" }, body: bytes.buffer, timeout: 10000 },
                { method: "POST", headers: { "Content-Type": "application/json" }, body: b, timeout: 10000 }
            ];
            let lastErr;
            for (const [i, v] of variants.entries()) {
                try {
                    const r = await BdApi.Net.fetch(url, v);
                    console.log("[DropAlert] Webhook-Variante", i + 1, "→", r.status);
                    return r;
                } catch (e) {
                    console.warn("[DropAlert] Variante", i + 1, "fehlgeschlagen:", e);
                    lastErr = e;
                }
            }
            throw lastErr;
        };
        let res;
        try {
            res = await send(opts.body);
        } catch (e) {
            console.error("[DropAlert] Webhook:", e);
            return toast("Webhook: " + (e?.message || "Verbindung fehlgeschlagen"), "error");
        }
        if (res.status === 400) {
            // Fallback: reine Textnachricht ohne Embed
            const errTxt = await res.text().catch(() => "");
            console.warn("[DropAlert] 400 mit Embed:", errTxt);
            const plain = {
                content: `🎁 **Drop erkannt!**\nVon: ${msg.author.global_name || msg.author.username || "?"}\nChannel: #${channel?.name || "unbekannt"}${guild ? " · " + guild.name : ""}\n${link}`,
                allowed_mentions: { parse: [] }
            };
            try {
                res = await send(JSON.stringify(plain));
            } catch (e) {
                return toast("Webhook: Verbindung fehlgeschlagen", "error");
            }
        }
        if (res.ok || res.status === 204) toast("Webhook gesendet ✅", "success");
        else {
            const txt = await res.text().catch(() => "");
            console.warn("[DropAlert] Webhook-Fehler:", res.status, txt);
            BdApi.UI.alert?.("Webhook-Fehler " + res.status, txt || "Keine Details");
            toast(`Webhook-Fehler ${res.status}${res.status === 404 ? " – Webhook existiert nicht mehr" : res.status === 401 ? " – URL falsch" : ""}`, "error");
        }
    }

    beep() {
        try {
            const ctx = new AudioContext();
            const o = ctx.createOscillator(), g = ctx.createGain();
            o.frequency.value = 880;
            g.gain.setValueAtTime(0.15, ctx.currentTime);
            g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
            o.connect(g).connect(ctx.destination);
            o.start(); o.stop(ctx.currentTime + 0.4);
            o.onended = () => ctx.close();
        } catch {}
    }

    /* ---------- Hilfen für Server/Channels ---------- */
    getGuilds() {
        const g = this.GuildStore?.getGuilds?.() || {};
        return Object.values(g).sort((a, b) => a.name.localeCompare(b.name));
    }
    getTextChannels(guildId) {
        const data = this.GuildChannelStore?.getChannels?.(guildId);
        const list = (data?.SELECTABLE || []).map(x => x.channel);
        return list.filter(c => c && [0, 5, 15].includes(c.type)); // Text, Ankündigung, Forum
    }

    /* ---------- Einstellungen ---------- */
    getSettingsPanel() {
        if (!this.GuildStore) this.loadModules();
        const panel = document.createElement("div");
        panel.className = "uta-panel";
        this.renderPanel(panel);
        return panel;
    }

    renderPanel(panel, selectedGuild) {
        const s = this.settings;
        const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
        panel.innerHTML = "";

        /* --- User --- */
        panel.insertAdjacentHTML("beforeend", `<h3>👤 Verfolgte User</h3>
            <div class="uta-hint">Username oder Anzeigename, z.B. Syncie</div>`);
        const userRow = document.createElement("div");
        userRow.className = "uta-row";
        userRow.innerHTML = `<input type="text" placeholder="Name eingeben…"><button class="uta-btn">Hinzufügen</button>`;
        const uInput = userRow.querySelector("input");
        const addUser = () => {
            const name = uInput.value.split("#")[0].trim();
            if (!name) return;
            const cur = this.settings;
            if (!cur.users.some(u => u.toLowerCase() === name.toLowerCase())) cur.users.push(name);
            this.save(cur);
            this.renderPanel(panel, selectedGuild);
        };
        userRow.querySelector("button").onclick = addUser;
        uInput.onkeydown = e => { if (e.key === "Enter") addUser(); };
        panel.append(userRow);

        const userList = document.createElement("div");
        userList.className = "uta-list";
        if (!s.users.length) userList.innerHTML = `<div class="uta-hint">Noch keine User.</div>`;
        s.users.forEach(u => {
            const item = document.createElement("div");
            item.className = "uta-item";
            item.innerHTML = `<span>✓ ${esc(u)}</span><button class="uta-btn red">Entfernen</button>`;
            item.querySelector("button").onclick = () => {
                const cur = this.settings;
                cur.users = cur.users.filter(x => x !== u);
                this.save(cur);
                this.renderPanel(panel, selectedGuild);
            };
            userList.append(item);
        });
        panel.append(userList);

        /* --- Channels --- */
        panel.insertAdjacentHTML("beforeend", `<h3>#️⃣ Channels</h3>
            <div class="uta-hint">Keine Auswahl = alle Channels überwachen. Aktuell ausgewählt: <b>${s.channels.length || "alle"}</b></div>`);

        const guildSelect = document.createElement("select");
        guildSelect.innerHTML = `<option value="">— Server auswählen —</option>` +
            this.getGuilds().map(g => `<option value="${g.id}" ${g.id === selectedGuild ? "selected" : ""}>${esc(g.name)}</option>`).join("");
        guildSelect.onchange = () => this.renderPanel(panel, guildSelect.value);
        panel.append(guildSelect);

        if (selectedGuild) {
            const chList = document.createElement("div");
            chList.className = "uta-list";
            chList.style.marginTop = "8px";
            const chans = this.getTextChannels(selectedGuild);
            if (!chans.length) chList.innerHTML = `<div class="uta-hint">Keine Text-Channels gefunden.</div>`;
            chans.forEach(c => {
                const lbl = document.createElement("label");
                lbl.className = "uta-check";
                lbl.innerHTML = `<input type="checkbox" ${s.channels.includes(c.id) ? "checked" : ""}> # ${esc(c.name)}`;
                lbl.querySelector("input").onchange = e => {
                    const cur = this.settings;
                    cur.channels = e.target.checked ? [...new Set([...cur.channels, c.id])] : cur.channels.filter(x => x !== c.id);
                    this.save(cur);
                    this.renderPanel(panel, selectedGuild);
                };
                chList.append(lbl);
            });
            panel.append(chList);
        }

        // Liste aller gewählten Channels (serverübergreifend)
        if (s.channels.length) {
            const sel = document.createElement("div");
            sel.className = "uta-list";
            sel.style.marginTop = "8px";
            s.channels.forEach(id => {
                const c = this.ChannelStore?.getChannel(id);
                const g = c?.guild_id ? this.GuildStore?.getGuild(c.guild_id) : null;
                const item = document.createElement("div");
                item.className = "uta-item";
                item.innerHTML = `<span># ${esc(c?.name || id)} <span style="color:var(--text-muted)">${g ? "· " + esc(g.name) : ""}</span></span><button class="uta-btn red">Entfernen</button>`;
                item.querySelector("button").onclick = () => {
                    const cur = this.settings;
                    cur.channels = cur.channels.filter(x => x !== id);
                    this.save(cur);
                    this.renderPanel(panel, selectedGuild);
                };
                sel.append(item);
            });
            panel.append(sel);
        }

        /* --- Optionen --- */
        panel.insertAdjacentHTML("beforeend", `<h3>⚙️ Optionen</h3>
            <div class="uta-hint">Suchwörter, mit Komma getrennt. Leer = jede Nachricht der User melden.</div>`);
        const kw = document.createElement("input");
        kw.type = "text";
        kw.value = s.keywords.join(", ");
        kw.onchange = () => {
            const cur = this.settings;
            cur.keywords = kw.value.split(",").map(x => x.trim()).filter(Boolean);
            this.save(cur);
        };
        panel.append(kw);

        const opt = (key, label) => {
            const l = document.createElement("label");
            l.className = "uta-check";
            l.innerHTML = `<input type="checkbox" ${s[key] ? "checked" : ""}> ${label}`;
            l.querySelector("input").onchange = e => { const cur = this.settings; cur[key] = e.target.checked; this.save(cur); };
            panel.append(l);
        };
        opt("checkContent", "Auch normalen Nachrichtentext prüfen (nicht nur Embeds)");
        opt("sound", "Ton bei Drop abspielen");

        panel.insertAdjacentHTML("beforeend", `<h3>🔗 Webhook (optional)</h3>
            <div class="uta-hint">Webhook-URL einfügen – jeder Drop wird zusätzlich dorthin geschickt. Leer = aus.</div>`);
        const wh = document.createElement("input");
        wh.type = "text";
        wh.placeholder = "https://discord.com/api/webhooks/…";
        wh.value = s.webhookUrl || "";
        wh.oninput = () => { const cur = this.settings; cur.webhookUrl = wh.value.trim(); this.save(cur); };
        panel.append(wh);

        const test = document.createElement("button");
        test.className = "uta-btn";
        test.style.marginTop = "12px";
        test.textContent = "🔔 Test-Benachrichtigung";
        test.onclick = () => this.notify({ id: "0", channel_id: s.channels[0] || "0", author: { username: "Test" } }, true);
        panel.append(test);
    }
};