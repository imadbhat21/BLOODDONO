"use strict";

const GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

// Red-cell compatibility: donor group -> groups it can give to
const CAN_GIVE = {
    "O-": ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
    "O+": ["O+", "A+", "B+", "AB+"],
    "A-": ["A-", "A+", "AB-", "AB+"],
    "A+": ["A+", "AB+"],
    "B-": ["B-", "B+", "AB-", "AB+"],
    "B+": ["B+", "AB+"],
    "AB-": ["AB-", "AB+"],
    "AB+": ["AB+"]
};

const canReceiveFrom = g => GROUPS.filter(d => CAN_GIVE[d].includes(g));

const STORAGE_KEY = "BloodDono.donors.v1";
const GAP_DAYS = 90; // minimum gap between donations (about 3 months)

const SEED = [
    { id: 1, name: "Aarav Sharma", group: "O+", city: "Pune", phone: "9876500001", last: "" },
    { id: 2, name: "Meera Iyer", group: "A+", city: "Chennai", phone: "9876500002", last: "2026-05-02" },
    { id: 3, name: "Rohan Das", group: "B+", city: "Kolkata", phone: "9876500003", last: "" },
    { id: 4, name: "Sana Khan", group: "O-", city: "Hyderabad", phone: "9876500004", last: "2026-01-15" },
    { id: 5, name: "Vikram Nair", group: "AB+", city: "Pune", phone: "9876500005", last: "" },
    { id: 6, name: "Neha Verma", group: "A-", city: "Delhi", phone: "9876500006", last: "2025-12-20" }
];

/* ---------- storage ---------- */
function loadDonors() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) return JSON.parse(raw);
    } catch (e) { /* fall back to seed */ }
    saveDonors(SEED);
    return SEED.slice();
}

function saveDonors(list) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); } catch (e) { /* ignore */ }
}

let donors = loadDonors();

/* ---------- helpers ---------- */
function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    Object.entries(props).forEach(([k, v]) => {
        if (k === "class") node.className = v;
        else if (k === "text") node.textContent = v;
        else node.setAttribute(k, v);
    });
    children.forEach(c => node.append(c));
    return node;
}
const $ = id => document.getElementById(id);

function availability(last) {
    if (!last) return { ok: true, text: "Available now" };
    const next = new Date(last);
    next.setDate(next.getDate() + GAP_DAYS);
    if (next <= new Date()) return { ok: true, text: "Available now" };
    return {
        ok: false,
        text: "Available from " + next.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
    };
}

/* ---------- FIND PAGE: donor results ---------- */
function renderResults(list) {
    const box = $("results");
    const count = $("resCount");
    box.replaceChildren();
    count.textContent = list.length === 1 ? "1 donor found" : list.length + " donors found";

    if (!list.length) {
        box.append(el("div", { class: "empty", text: "No donors match yet. Try another city, or choose “Any group”. You can also add yourself on the Become a donor page." }));
        return;
    }

    list.slice().sort((a, b) => availability(b.last).ok - availability(a.last).ok).forEach(d => {
        const a = availability(d.last);
        const digits = d.phone.replace(/\D/g, "");
        const wa = "https://wa.me/" + (digits.length === 10 ? "91" + digits : digits);
        const phone = el("div", { class: "phone" },
            el("p", { text: d.phone }),
            el("div", { class: "actions" },
                el("a", { class: "button small", href: "tel:" + digits, text: "Call" }),
                el("a", { class: "button small wa", href: wa, target: "_blank", rel: "noopener", text: "WhatsApp" })
            )
        );
        const btn = el("button", { class: "contact", type: "button", text: "Show contact" });
        btn.addEventListener("click", () => btn.replaceWith(phone));

        box.append(
            el("article", { class: "donor" },
                el("div", { class: "group-badge", text: d.group }),
                el("h3", { text: d.name }),
                el("span", { class: "city", text: d.city }),
                el("span", { class: "status " + (a.ok ? "ok" : "wait"), text: a.text }),
                btn,
                thanksBlock(d)
            )
        );
    });
}

function runSearch() {
    const group = $("searchGroup").value;
    const city = $("searchCity").value.trim().toLowerCase();
    renderResults(donors.filter(d =>
        !d.hidden &&
        (!group || d.group === group) &&
        (!availOnly() || availability(d.last).ok) &&
        (!city || d.city.toLowerCase().includes(city))
    ));
}

if ($("results")) {
    // prefill from the home page search (find.html?group=A%2B&city=Pune)
    const params = new URLSearchParams(location.search);
    if (params.get("group")) $("searchGroup").value = params.get("group");
    if (params.get("city")) $("searchCity").value = params.get("city");

    $("searchForm").addEventListener("submit", e => {
        e.preventDefault();
        runSearch();
    });
}

/* ---------- HOME PAGE: blood group picker ---------- */
if ($("tiles")) {
    GROUPS.forEach(g => {
        const b = el("button", { class: "tile", type: "button", "aria-pressed": "false", text: g });
        b.addEventListener("click", () => {
            $("tiles").querySelectorAll(".tile").forEach(t => t.setAttribute("aria-pressed", "false"));
            b.setAttribute("aria-pressed", "true");
            $("searchGroup").value = g;

            $("pickerOut").replaceChildren(
                el("p", {}, el("strong", { text: g + " can give to: " }), CAN_GIVE[g].join(", ")),
                el("p", {}, el("strong", { text: g + " can receive from: " }), canReceiveFrom(g).join(", "))
            );
        });
        $("tiles").append(b);
    });
}

/* ---------- COMPATIBILITY PAGE: table ---------- */
if ($("compTable")) {
    const table = $("compTable");
    const head = el("tr", {}, el("th", { text: "Donor ↓ / Patient →" }));
    GROUPS.forEach(g => head.append(el("th", { text: g })));
    table.append(el("thead", {}, head));

    const body = el("tbody");
    GROUPS.forEach(donor => {
        const row = el("tr", {}, el("th", { text: donor }));
        GROUPS.forEach(patient => {
            const yes = CAN_GIVE[donor].includes(patient);
            row.append(el("td", { class: yes ? "yes" : "no", text: yes ? "✓" : "–", "aria-label": yes ? "can give" : "cannot give" }));
        });
        body.append(row);
    });
    table.append(body);
}

/* ---------- REGISTER PAGE ---------- */
if ($("regForm")) {
    $("regForm").addEventListener("submit", e => {
        e.preventDefault();
        const msg = $("regMsg");

        const donor = {
            id: Date.now(),
            name: $("rName").value.trim(),
            group: $("rGroup").value,
            city: $("rCity").value.trim(),
            phone: $("rPhone").value.trim(),
            last: $("rLast").value,
            by: sessionEmail()
        };

        if (donors.some(d => d.phone === donor.phone)) {
            msg.className = "msg err";
            msg.textContent = "This phone number is already registered.";
            return;
        }

        donors.push(donor);
        saveDonors(donors);
        e.target.reset();

        msg.className = "msg ok";
        msg.textContent = "Thank you, " + donor.name.split(" ")[0] + ". You are now listed as a " + donor.group + " donor in " + donor.city + ". You can find your entry on the Find donors page.";
    });
}

/* =====================================================
   LOGIN / DASHBOARD  (demo only: data stays in this browser)
   ===================================================== */
const USERS_KEY = "BloodDono.users.v1";
const SESSION_KEY = "BloodDono.session.v1";
const REQUESTS_KEY = "BloodDono.requests.v1";

function readJSON(key, fallback) {
    try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch (e) { return fallback; }
}

function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* ignore */ }
}

const loadUsers = () => readJSON(USERS_KEY, []);
const SEED_REQUESTS = [
    { id: 1, group: "B+", units: 2, hospital: "City Care Hospital", city: "Pune", contact: "9876500101", by: "demo", urgent: true, date: "22 Nov" },
    { id: 2, group: "O-", units: 1, hospital: "Lakeview Hospital", city: "Hyderabad", contact: "9876500102", by: "demo", urgent: false, date: "21 Nov" }
];

function loadRequests() {
    const saved = readJSON(REQUESTS_KEY, null);
    if (saved) return saved;
    writeJSON(REQUESTS_KEY, SEED_REQUESTS);
    return SEED_REQUESTS.slice();
}

function sessionEmail() {
    try { return localStorage.getItem(SESSION_KEY) || ""; } catch (e) { return ""; }
}

function currentUser() {
    const email = sessionEmail();
    return email ? (loadUsers().find(u => u.email === email) || null) : null;
}

async function hashPass(p) {
    try {
        const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(p));
        return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
    } catch (e) {
        let h = 0;
        for (const c of p) h = (h * 31 + c.charCodeAt(0)) | 0;
        return "x" + h;
    }
}

function say(node, text, ok) {
    node.className = "msg " + (ok ? "ok" : "err");
    node.textContent = text;
}

/* ---------- nav link: Login <-> Dashboard ---------- */
(function navAuth() {
    const link = $("authLink");
    if (!link) return;
    const onPage = name => location.pathname.endsWith(name);
    if (currentUser()) {
        link.textContent = "Dashboard";
        link.setAttribute("href", "dashboard.html");
        if (onPage("dashboard.html")) link.setAttribute("aria-current", "page");
    } else if (onPage("login.html")) {
        link.setAttribute("aria-current", "page");
    }
})();


/* ---------- admin accounts ---------- */
// Anyone who signs up / logs in with one of these emails gets the Admin panel.
// Change this to your own email, then create an account with it.
const ADMIN_EMAILS = ["admin@BloodDono.demo"];
const isAdmin = u => !!u && ADMIN_EMAILS.includes(u.email);

/* ---------- login gate: features open only after login ---------- */
const NEXT_OK = /^(find|requests|compatibility|register|eligibility|wall|dashboard)\.html$/;

function afterLogin() {
    const n = new URLSearchParams(location.search).get("next") || "";
    location.href = NEXT_OK.test(n) ? n : "dashboard.html";
}
(function gate() {
    const user = currentUser();
    document.querySelectorAll(".auth-only").forEach(n => { n.hidden = !user; });
    document.querySelectorAll(".guest-only").forEach(n => { n.hidden = !!user; });
    document.querySelectorAll(".admin-only").forEach(n => { n.hidden = !isAdmin(user); });
    if (document.body.hasAttribute("data-protected")) {
        if (user && document.body.hasAttribute("data-admin") && !isAdmin(user)) location.replace("index.html");
        else if (user) document.body.classList.add("ok");
        else location.replace("login.html?next=" + encodeURIComponent(location.pathname.split("/").pop() || "index.html"));
    }
})();

/* ---------- LOGIN PAGE ---------- */
if ($("authTabs")) {
    if (currentUser()) location.replace("dashboard.html");

    if (new URLSearchParams(location.search).get("next")) {
        say($("loginMsg"), "Please log in to use that feature.", true);
    }

    const show = which => {
        const login = which === "login";
        $("loginForm").hidden = !login;
        $("signupForm").hidden = login;
        $("tabLogin").setAttribute("aria-selected", String(login));
        $("tabSignup").setAttribute("aria-selected", String(!login));
        $("authTitle").textContent = login ? "Log in" : "Create account";
    };
    $("tabLogin").addEventListener("click", () => show("login"));
    $("tabSignup").addEventListener("click", () => show("signup"));


    /* ---- Google / DigiLocker sign-in ---- */
    // To use REAL Google sign-in, paste your OAuth "Web client ID" here
    // (Google Cloud Console > APIs & Services > Credentials). Leave empty for demo mode.
    const GOOGLE_CLIENT_ID = "";

    function socialSignIn(provider, name, id) {
        const users = loadUsers();
        if (!users.some(u => u.email === id)) {
            users.push({ name, email: id, passHash: "", provider });
            writeJSON(USERS_KEY, users);
        }
        localStorage.setItem(SESSION_KEY, id);
        afterLogin();
    }

    // Opens the DigiLocker app (Android), its App Store page (iPhone) or the website (computer)
    const DIGI = {
        web: "https://digitallocker.gov.in/",
        play: "https://play.google.com/store/apps/details?id=com.digilocker.android",
        ios: "https://apps.apple.com/app/id1320618078"
    };

    function launchDigiLocker() {
        const ua = navigator.userAgent;
        if (/android/i.test(ua)) {
            location.href = "intent://#Intent;package=com.digilocker.android;S.browser_fallback_url=" +
                encodeURIComponent(DIGI.play) + ";end";
        } else if (/iphone|ipad|ipod/i.test(ua)) {
            location.href = DIGI.ios;
        } else {
            window.open(DIGI.web, "_blank", "noopener");
        }
    }

    let socialProvider = "";

    function openSocial(provider) {
        socialProvider = provider;
        const dl = provider === "digilocker";
        $("socialNote").textContent = dl ?
            "DigiLocker has been opened. Add or download your document there, then come back here and continue. This step is a demo: it is not verified with DigiLocker, so do not enter your Aadhaar number here." :
            "Google demo: this is a simulated sign-in. Add your Google Client ID in script.js for real Google sign-in.";
        $("soIdText").textContent = dl ? "Mobile number (10 digits)" : "Gmail address";
        const id = $("soId");
        id.type = dl ? "tel" : "email";
        if (dl) { id.setAttribute("pattern", "[0-9]{10}");
            id.setAttribute("inputmode", "numeric"); } else { id.removeAttribute("pattern");
            id.removeAttribute("inputmode"); }
        id.value = "";
        $("socialMsg").textContent = "";
        $("loginForm").hidden = true;
        $("signupForm").hidden = true;
        $("authTabs").hidden = true;
        $("socialBox").hidden = true;
        $("authTitle").textContent = dl ? "Continue with DigiLocker" : "Continue with Google";
        $("soDocWrap").hidden = !dl;
        $("soDoc").required = dl;
        $("soDoc").checked = false;
        $("soTerms").checked = false;
        $("digiAgain").hidden = !dl;
        $("socialForm").hidden = false;
    }
    $("googleBtn").addEventListener("click", () => openSocial("google"));
    $("digiBtn").addEventListener("click", () => { openSocial("digilocker");
        launchDigiLocker(); });
    $("digiAgain").addEventListener("click", launchDigiLocker);
    $("socialCancel").addEventListener("click", () => {
        $("socialForm").hidden = true;
        $("authTabs").hidden = false;
        $("socialBox").hidden = false;
        show("login");
    });
    $("socialForm").addEventListener("submit", e => {
        e.preventDefault();
        const name = $("soName").value.trim();
        const raw = $("soId").value.trim().toLowerCase();
        if (socialProvider === "digilocker") {
            if (!/^[0-9]{10}$/.test(raw)) { say($("socialMsg"), "Enter a 10-digit mobile number.", false); return; }
            socialSignIn("digilocker", name, raw + "@digilocker.demo");
        } else {
            socialSignIn("google", name, raw);
        }
    });

    // Real Google sign-in (only when a client ID is set)
    if (GOOGLE_CLIENT_ID) {
        const gs = document.createElement("script");
        gs.src = "https://accounts.google.com/gsi/client";
        gs.async = true;
        gs.onload = () => {
            google.accounts.id.initialize({
                client_id: GOOGLE_CLIENT_ID,
                callback: resp => {
                    const b64 = resp.credential.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
                    const p = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b64), c => c.charCodeAt(0))));
                    socialSignIn("google", p.name || p.email, p.email.toLowerCase());
                }
            });
            google.accounts.id.renderButton($("googleReal"), { theme: "outline", size: "large", width: 300 });
            $("googleBtn").hidden = true;
        };
        document.head.append(gs);
    }

    $("signupForm").addEventListener("submit", async e => {
        e.preventDefault();
        const msg = $("signupMsg");
        const name = $("sName").value.trim();
        const email = $("sEmail").value.trim().toLowerCase();
        const pass = $("sPass").value;

        const users = loadUsers();
        if (users.some(u => u.email === email)) {
            say(msg, "This email already has an account. Use Log in instead.", false);
            return;
        }
        users.push({ name, email, passHash: await hashPass(pass) });
        writeJSON(USERS_KEY, users);
        localStorage.setItem(SESSION_KEY, email);
        afterLogin();
    });

    $("loginForm").addEventListener("submit", async e => {
        e.preventDefault();
        const msg = $("loginMsg");
        const email = $("lEmail").value.trim().toLowerCase();
        const user = loadUsers().find(u => u.email === email);

        if (!user || user.passHash !== await hashPass($("lPass").value)) {
            say(msg, "Email or password is wrong. Check both, or create an account.", false);
            return;
        }
        localStorage.setItem(SESSION_KEY, email);
        afterLogin();
    });
}


function initDashboard(user) {
    $("welcome").textContent = "Hello, " + user.name.split(" ")[0];
    $("logoutBtn").addEventListener("click", () => {
        localStorage.removeItem(SESSION_KEY);
        location.href = "login.html";
    });

    let requests = loadRequests();

    function removeBtn(label, onClick) {
        const b = el("button", { type: "button", class: "ghost small", text: label });
        b.addEventListener("click", onClick);
        return b;
    }

    function render() {
        // stats
        $("stTotal").textContent = donors.filter(d => !d.hidden).length;
        $("stAvail").textContent = donors.filter(d => !d.hidden && availability(d.last).ok).length;
        $("stReq").textContent = requests.length;
        $("stMine").textContent = donors.filter(d => d.by === user.email).length;

        // requests
        const rl = $("reqList");
        rl.replaceChildren();
        if (!requests.length) {
            rl.append(el("div", { class: "empty", text: "No blood requests yet. Use “Post a blood request” if someone needs blood." }));
        }
        requests.slice().reverse().forEach(r => {
            const item = el("article", { class: "row-item" + (r.urgent ? " urgent" : "") },
                el("div", { class: "group-badge", text: r.group }),
                el("div", { class: "row-main" },
                    el("strong", { text: (r.urgent ? "Urgent: " : "") + r.units + (r.units === 1 ? " unit" : " units") + " needed at " + r.hospital }),
                    el("span", { class: "muted", text: r.city + " · Contact " + r.contact + " · Posted " + r.date })
                )
            );
            if (r.by === user.email) {
                item.append(removeBtn("Mark fulfilled", () => {
                    requests = requests.filter(x => x.id !== r.id);
                    writeJSON(REQUESTS_KEY, requests);
                    render();
                }));
            }
            rl.append(item);
        });

        // bars
        const bars = $("bars");
        bars.replaceChildren();
        const counts = GROUPS.map(g => donors.filter(d => d.group === g).length);
        const max = Math.max(1, ...counts);
        GROUPS.forEach((g, i) => {
            const fill = el("span", { class: "bar-fill" });
            fill.style.width = (counts[i] / max * 100) + "%";
            bars.append(el("div", { class: "bar-row" },
                el("span", { class: "bar-label", text: g }),
                el("span", { class: "bar-track" }, fill),
                el("span", { class: "bar-count", text: String(counts[i]) })
            ));
        });

        // my donors
        const ml = $("mineList");
        ml.replaceChildren();
        const mine = donors.filter(d => d.by === user.email);
        if (!mine.length) {
            ml.append(el("div", { class: "empty", text: "You have not added any donors yet. Use “Add a donor” above." }));
        }
        mine.forEach(d => ml.append(donorRow(d, render)));
    }

    $("addDonorForm").addEventListener("submit", e => {
        e.preventDefault();
        const msg = $("dMsg");
        const donor = {
            id: Date.now(),
            name: $("dName").value.trim(),
            group: $("dGroup").value,
            city: $("dCity").value.trim(),
            phone: $("dPhone").value.trim(),
            last: $("dLast").value,
            by: user.email
        };
        if (donors.some(d => d.phone === donor.phone)) {
            say(msg, "This phone number is already listed.", false);
            return;
        }
        donors.push(donor);
        saveDonors(donors);
        e.target.reset();
        say(msg, donor.name + " was added as a " + donor.group + " donor.", true);
        render();
    });

    $("reqForm").addEventListener("submit", e => {
        e.preventDefault();
        requests.push({
            id: Date.now(),
            group: $("qGroup").value,
            units: Number($("qUnits").value),
            urgent: $("qUrgency").value === "urgent",
            hospital: $("qHospital").value.trim(),
            city: $("qCity").value.trim(),
            contact: $("qContact").value.trim(),
            by: user.email,
            date: new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short" })
        });
        writeJSON(REQUESTS_KEY, requests);
        e.target.reset();
        $("qUnits").value = 1;
        say($("qMsg"), "Request posted.", true);
        render();
    });

    render();
    initBadges(user);
    initCard(user);
    initTracker(user);
    initCsv();
    initThanksMine(user);
}

/* =====================================================
   EXTRA FEATURES
   ===================================================== */
function fmtDate(d) { return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }); }

function availOnly() { return !!($("searchAvail") && $("searchAvail").checked); }

/* ---------- FIND PAGE: live filtering ---------- */
if ($("results")) {
    ["searchGroup", "searchCity", "searchAvail"].forEach(id => $(id).addEventListener("input", runSearch));
}

/* ---------- shared request row ---------- */
function requestItem(r, onRemove) {
    const digits = r.contact.replace(/\D/g, "");
    const item = el("article", { class: "row-item" + (r.urgent ? " urgent" : "") },
        el("div", { class: "group-badge", text: r.group }),
        el("div", { class: "row-main" },
            el("strong", { text: (r.urgent ? "Urgent: " : "") + r.units + (r.units === 1 ? " unit" : " units") + " at " + r.hospital }),
            el("span", { class: "muted", text: r.city + " · Posted " + r.date })
        ),
        el("a", { class: "button small", href: "tel:" + digits, text: "Call " + r.contact })
    );
    if (onRemove) {
        const b = el("button", { type: "button", class: "ghost small", text: "Mark fulfilled" });
        b.addEventListener("click", onRemove);
        item.append(b);
    }
    return item;
}

/* ---------- HOME: stats + open requests ---------- */
function countUp(node, to) {
    if (to === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        node.textContent = to;
        return;
    }
    const t0 = performance.now();
    (function step(t) {
        const p = Math.min(1, (t - t0) / 900);
        node.textContent = Math.round(to * p);
        if (p < 1) requestAnimationFrame(step);
    })(t0);
}

if ($("homeStats")) {
    const reqs = loadRequests();
    countUp($("hDonors"), donors.filter(d => !d.hidden).length);
    countUp($("hAvail"), donors.filter(d => !d.hidden && availability(d.last).ok).length);
    countUp($("hReq"), reqs.length);

    const box = $("homeUrgent");
    if (!reqs.length) {
        box.append(el("div", { class: "empty", text: "No open requests right now." }));
    }
    reqs.slice().sort((a, b) => (b.urgent - a.urgent) || (b.id - a.id)).slice(0, 3)
        .forEach(r => box.append(requestItem(r)));
}

/* ---------- REQUESTS PAGE ---------- */
if ($("reqPageList")) {
    const draw = () => {
        const g = $("fGroup").value;
        const c = $("fCity").value.trim().toLowerCase();
        const list = loadRequests()
            .filter(r => (!g || r.group === g) && (!c || r.city.toLowerCase().includes(c)))
            .sort((a, b) => (b.urgent - a.urgent) || (b.id - a.id));

        $("reqPageCount").textContent = list.length === 1 ? "1 request" : list.length + " requests";
        const box = $("reqPageList");
        box.replaceChildren();
        if (!list.length) box.append(el("div", { class: "empty", text: "No requests match. Try another group or city." }));
        list.forEach(r => box.append(requestItem(r)));
    };
    $("fGroup").addEventListener("input", draw);
    $("fCity").addEventListener("input", draw);
    draw();
}

/* ---------- ELIGIBILITY CHECKER ---------- */
if ($("eligForm")) {
    $("eligForm").addEventListener("submit", e => {
        e.preventDefault();
        const age = Number($("eAge").value);
        const weight = Number($("eWeight").value);
        const hb = Number($("eHb").value);
        const male = $("eGender").value === "male";
        const last = $("eLast").value;
        const gap = male ? 90 : 120;

        const checks = [
            { ok: age >= 18 && age <= 65, text: "Age 18–65", why: "Donors should be between 18 and 65 years old." },
            { ok: weight >= 45, text: "Weight 45 kg or more", why: "Weight should be at least 45 kg." },
            { ok: hb >= 12.5, text: "Hemoglobin 12.5 g/dL or more", why: "Hemoglobin should be at least 12.5 g/dL." }
        ];
        let waitText = "";
        if (last) {
            const next = new Date(last);
            next.setDate(next.getDate() + gap);
            const okGap = next <= new Date();
            if (!okGap) waitText = "You can donate again from " + fmtDate(next) + ".";
            checks.push({ ok: okGap, text: "Enough gap since last donation", why: waitText });
        }

        const out = $("eResult");
        out.replaceChildren();
        const allOk = checks.every(c => c.ok);
        out.className = "span2 result " + (allOk ? "pass" : "fail");
        out.append(el("strong", { text: allOk ? "You look eligible to donate." : "You may not be able to donate right now." }));
        const ul = el("ul");
        checks.forEach(c => ul.append(el("li", { text: (c.ok ? "✓ " : "✗ ") + (c.ok ? c.text : c.why) })));
        out.append(ul);
        out.append(el("p", { class: "muted", text: "This is a quick guide. The doctor at the donation centre decides on the day." }));
    });
}

/* ---------- DASHBOARD: donation tracker ---------- */
const DONATIONS_KEY = "BloodDono.donations.v1";
const LEVELS = [
    [10, "Champion"],
    [5, "Hero Donor"],
    [3, "Life Saver"],
    [1, "First Drop"]
];

function initTracker(user) {
    let all = readJSON(DONATIONS_KEY, []);
    const mine = () => all.filter(x => x.email === user.email).sort((a, b) => b.date.localeCompare(a.date));

    function draw() {
        const list = mine();
        $("trkTotal").textContent = list.length;
        $("trkLives").textContent = list.length * 3;
        $("trkLevel").textContent = (LEVELS.find(l => list.length >= l[0]) || [0, "Not started"])[1];

        if (list.length) {
            const last = new Date(list[0].date);
            const next = new Date(last);
            next.setDate(next.getDate() + GAP_DAYS);
            $("trkLast").textContent = fmtDate(last);
            $("trkNext").textContent = next <= new Date() ? "Now" : fmtDate(next);
        } else {
            $("trkLast").textContent = "—";
            $("trkNext").textContent = "Now";
        }

        const box = $("trkList");
        box.replaceChildren();
        if (!list.length) box.append(el("div", { class: "empty", text: "No donations logged yet. Add your first one above." }));
        list.forEach(x => {
            const b = el("button", { type: "button", class: "ghost small", text: "Remove" });
            b.addEventListener("click", () => {
                all = all.filter(y => y.id !== x.id);
                writeJSON(DONATIONS_KEY, all);
                draw();
            });
            box.append(el("article", { class: "row-item" },
                el("div", { class: "row-main" },
                    el("strong", { text: fmtDate(new Date(x.date)) }),
                    el("span", { class: "muted", text: x.place })
                ), b));
        });
        document.dispatchEvent(new Event("donations-changed"));
    }

    $("trkForm").addEventListener("submit", e => {
        e.preventDefault();
        const date = $("tDate").value;
        if (new Date(date) > new Date()) {
            say($("tMsg"), "The date cannot be in the future.", false);
            return;
        }
        all.push({ id: Date.now(), email: user.email, date, place: $("tPlace").value.trim() });
        writeJSON(DONATIONS_KEY, all);
        e.target.reset();
        say($("tMsg"), "Donation logged. Thank you.", true);
        draw();
    });

    draw();
}

/* ---------- DASHBOARD: CSV download ---------- */
function initCsv() {
    $("csvBtn").addEventListener("click", () => {
        const esc = v => '"' + String(v || "").replace(/"/g, '""') + '"';
        const rows = [
                ["Name", "Blood group", "City", "Phone", "Last donated"]
            ]
            .concat(donors.filter(d => !d.hidden).map(d => [d.name, d.group, d.city, d.phone, d.last]));
        const csv = rows.map(r => r.map(esc).join(",")).join("\n");
        const a = el("a", { href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })), download: "BloodDono-donors.csv" });
        document.body.append(a);
        a.click();
        a.remove();
    });
}

/* =====================================================
   THANK-YOU WALL
   ===================================================== */
const THANKS_KEY = "BloodDono.thanks.v1";
const SEED_THANKS = [
    { id: 1, donorId: 1, donorName: "Aarav Sharma", group: "O+", city: "Pune", from: "Rahul", by: "demo", text: "Thank you, Aarav. Your blood gave my father a second chance. We will never forget it.", date: "2026-11-20" },
    { id: 2, donorId: 4, donorName: "Sana Khan", group: "O-", city: "Hyderabad", from: "Fatima", by: "demo", text: "You came at midnight for a stranger. Our baby is safe because of you.", date: "2026-11-12" }
];

function loadThanks() {
    const saved = readJSON(THANKS_KEY, null);
    if (saved) return saved;
    writeJSON(THANKS_KEY, SEED_THANKS);
    return SEED_THANKS.slice();
}

function noteCard(n, onRemove) {
    const card = el("article", { class: "note" },
        el("p", { class: "note-text", text: "“" + n.text + "”" }),
        el("p", { class: "note-by muted", text: "— " + n.from + ", for " + n.donorName + " (" + n.group + ", " + n.city + ") · " + fmtDate(new Date(n.date)) })
    );
    if (onRemove) card.append(smallBtn("Remove", onRemove));
    return card;
}

// The "♥ N thank-yous" strip and the "Say thank you" form on a donor card
function thanksBlock(d) {
    const notes = loadThanks().filter(n => n.donorId === d.id).sort((a, b) => b.id - a.id);
    const box = el("div", { class: "thanks-box" });
    const form = el("form", { class: "thanks-form", autocomplete: "off", hidden: "" });
    const text = el("textarea", { maxlength: "200", required: "", rows: "2", placeholder: "Write a short thank-you (max 200 characters)" });
    const msg = el("p", { class: "msg", role: "status" });
    form.append(text, el("button", { type: "submit", text: "Send thank-you" }), msg);

    box.append(el("div", { class: "thanks-top" },
        el("span", { class: "thanks-count", text: "♥ " + (notes.length === 1 ? "1 thank-you" : notes.length + " thank-yous") }),
        smallBtn("Say thank you", () => { form.hidden = !form.hidden; })
    ));
    notes.slice(0, 2).forEach(n => box.append(el("p", { class: "thanks-line", text: "“" + n.text + "” — " + n.from })));
    box.append(form);

    form.addEventListener("submit", e => {
        e.preventDefault();
        const user = currentUser();
        if (!user) { location.href = "login.html"; return; }
        if (d.by === user.email) { say(msg, "You cannot thank your own entry.", false); return; }
        const all = loadThanks();
        if (all.some(n => n.donorId === d.id && n.by === user.email)) {
            say(msg, "You have already thanked " + d.name.split(" ")[0] + ".", false);
            return;
        }
        all.push({
            id: Date.now(),
            donorId: d.id,
            donorName: d.name,
            group: d.group,
            city: d.city,
            from: user.name.split(" ")[0],
            by: user.email,
            text: text.value.trim(),
            date: new Date().toISOString().slice(0, 10)
        });
        writeJSON(THANKS_KEY, all);
        runSearch();
    });
    return box;
}

if ($("wallList")) {
    const draw = () => {
        const g = $("wGroup").value;
        const list = loadThanks().filter(n => !g || n.group === g).sort((a, b) => b.id - a.id);
        $("wallCount").textContent = list.length === 1 ? "1 thank-you" : list.length + " thank-yous";
        const box = $("wallList");
        box.replaceChildren();
        if (!list.length) box.append(el("div", { class: "empty", text: "No thank-you notes yet. Find a donor and say thank you." }));
        list.forEach(n => box.append(noteCard(n)));
    };
    $("wGroup").addEventListener("input", draw);
    draw();
}

if ($("homeThanks")) {
    const list = loadThanks().sort((a, b) => b.id - a.id).slice(0, 3);
    if (!list.length) $("homeThanks").append(el("div", { class: "empty", text: "No thank-you notes yet." }));
    list.forEach(n => $("homeThanks").append(noteCard(n)));
}

function initThanksMine(user) {
    const ids = donors.filter(d => d.by === user.email).map(d => d.id);
    const list = loadThanks().filter(n => ids.includes(n.donorId)).sort((a, b) => b.id - a.id);
    const box = $("thMine");
    if (!list.length) box.append(el("div", { class: "empty", text: "No thank-you notes yet. When someone you helped writes one, it will show here." }));
    list.forEach(n => box.append(noteCard(n)));
}

/* =====================================================
   BADGES + STREAK
   ===================================================== */
const STREAK_DAYS = 180; // a streak continues if donations are at most about 6 months apart
const BADGES = [
    { icon: "💧", name: "First Drop", need: "Log 1 donation", test: s => s.count >= 1 },
    { icon: "🩸", name: "Life Saver", need: "Log 3 donations", test: s => s.count >= 3 },
    { icon: "🦸", name: "Hero Donor", need: "Log 5 donations", test: s => s.count >= 5 },
    { icon: "🏆", name: "Champion", need: "Log 10 donations", test: s => s.count >= 10 },
    { icon: "🔥", name: "On a Roll", need: "Donate twice within 6 months", test: s => s.best >= 2 },
    { icon: "❤️", name: "Steady Heart", need: "Reach a streak of 4", test: s => s.best >= 4 },
    { icon: "💌", name: "Thanked", need: "Get a thank-you note", test: s => s.thanks >= 1 }
];

function dayDiff(a, b) { return Math.round((new Date(a) - new Date(b)) / 86400000); }

function donationStats(user) {
    const list = readJSON(DONATIONS_KEY, []).filter(x => x.email === user.email)
        .sort((a, b) => b.date.localeCompare(a.date)); // newest first
    let best = 0,
        run = 0,
        prev = null;
    list.slice().reverse().forEach(x => {
        run = prev && dayDiff(x.date, prev) <= STREAK_DAYS ? run + 1 : 1;
        best = Math.max(best, run);
        prev = x.date;
    });
    let current = 0;
    const today = new Date().toISOString().slice(0, 10);
    if (list.length && dayDiff(today, list[0].date) <= STREAK_DAYS) {
        current = 1;
        for (let i = 1; i < list.length && dayDiff(list[i - 1].date, list[i].date) <= STREAK_DAYS; i++) current++;
    }
    const mine = donors.filter(d => d.by === user.email).map(d => d.id);
    const thanks = loadThanks().filter(n => mine.includes(n.donorId)).length;
    return { count: list.length, current, best, thanks, last: list.length ? list[0].date : null };
}

function initBadges(user) {
    const draw = () => {
        const s = donationStats(user);
        $("stkNow").textContent = s.current;
        $("stkBest").textContent = s.best;
        if (s.last) {
            const keep = new Date(s.last);
            keep.setDate(keep.getDate() + STREAK_DAYS);
            $("stkNote").textContent = s.current ?
                "Donate again by " + fmtDate(keep) + " to keep your streak going." :
                "Your streak has ended. Log a new donation to start again.";
        } else {
            $("stkNote").textContent = "Log your first donation to start a streak.";
        }

        const next = LEVELS.slice().reverse().find(l => s.count < l[0]);
        if (next) {
            const left = next[0] - s.count;
            $("lvlFill").style.width = (s.count / next[0] * 100) + "%";
            $("lvlText").textContent = left + (left === 1 ? " more donation" : " more donations") + " to reach " + next[1] + ".";
        } else {
            $("lvlFill").style.width = "100%";
            $("lvlText").textContent = "You have reached the top level. Thank you!";
        }

        const grid = $("badgeGrid");
        grid.replaceChildren();
        BADGES.forEach(b => {
            const on = b.test(s);
            grid.append(el("div", { class: "badge" + (on ? "" : " locked"), title: b.need },
                el("span", { class: "badge-icon", text: b.icon }),
                el("strong", { text: b.name }),
                el("span", { class: "muted", text: on ? "Earned" : b.need })
            ));
        });
    };
    document.addEventListener("donations-changed", draw);
    draw();
}

/* =====================================================
   SHAREABLE DONOR CARD (drawn on a canvas, 9:16 for status)
   ===================================================== */
const CARD_KEY = "BloodDono.card.v1";

function drawCard(c, o) {
    const x = c.getContext("2d"),
        W = c.width,
        H = c.height;
    const HEAD = '"Bricolage Grotesque", "Segoe UI", system-ui, sans-serif';
    const BODY = '"Hanken Grotesk", "Segoe UI", system-ui, sans-serif';
    const box = (px, py, w, h, r) => {
        x.beginPath();
        x.moveTo(px + r, py);
        x.arcTo(px + w, py, px + w, py + h, r);
        x.arcTo(px + w, py + h, px, py + h, r);
        x.arcTo(px, py + h, px, py, r);
        x.arcTo(px, py, px + w, py, r);
        x.closePath();
    };

    x.clearRect(0, 0, W, H);
    const g = x.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "#b3122d");
    g.addColorStop(1, "#4d0613");
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    x.fillStyle = "rgba(255,255,255,0.07)";
    x.beginPath();
    x.arc(W * 0.92, H * 0.1, 340, 0, Math.PI * 2);
    x.fill();
    x.beginPath();
    x.arc(W * 0.04, H * 0.92, 420, 0, Math.PI * 2);
    x.fill();

    x.textAlign = "center";
    x.textBaseline = "alphabetic";
    x.fillStyle = "#fff";
    x.font = "800 68px " + HEAD;
    x.fillText("BloodDono", W / 2, 170);

    x.fillStyle = "#fff";
    box(90, 260, W - 180, 1400, 56);
    x.fill();

    // small heading
    if ("letterSpacing" in x) x.letterSpacing = "8px";
    x.fillStyle = "#b3122d";
    x.font = "700 38px " + BODY;
    x.fillText("I DONATE BLOOD", W / 2, 375);
    if ("letterSpacing" in x) x.letterSpacing = "0px";

    // blood drop with the group inside
    const cx = W / 2,
        cy = 760,
        s = 190;
    x.beginPath();
    x.moveTo(cx, cy - s * 1.5);
    x.bezierCurveTo(cx + s * 0.3, cy - s * 0.9, cx + s, cy - s * 0.1, cx + s, cy + s * 0.55);
    x.arc(cx, cy + s * 0.55, s, 0, Math.PI, false);
    x.bezierCurveTo(cx - s, cy - s * 0.1, cx - s * 0.3, cy - s * 0.9, cx, cy - s * 1.5);
    x.closePath();
    x.fillStyle = "#b3122d";
    x.fill();
    x.fillStyle = "#fff";
    x.textBaseline = "middle";
    x.font = "800 " + ((o.group || "?").length > 2 ? 150 : 190) + "px " + HEAD;
    x.fillText(o.group || "?", cx, cy + 95);
    x.textBaseline = "alphabetic";

    // name (shrinks to fit)
    let size = 88;
    do { x.font = "800 " + size + "px " + HEAD;
        size -= 4; } while (x.measureText(o.name).width > 760 && size > 36);
    x.fillStyle = "#14202b";
    x.fillText(o.name, W / 2, 1240);

    // level pill
    x.font = "700 42px " + BODY;
    const pw = x.measureText(o.level).width + 100;
    x.fillStyle = "#f2c14e";
    box(W / 2 - pw / 2, 1290, pw, 84, 42);
    x.fill();
    x.fillStyle = "#14202b";
    x.fillText(o.level, W / 2, 1347);

    // numbers
    x.fillStyle = "#14202b";
    x.font = "800 64px " + HEAD;
    x.fillText(o.count ? o.count + (o.count === 1 ? " donation" : " donations") : "My Donor Certificate", W / 2, 1488);
    x.fillStyle = "#5b6b7a";
    x.font = "500 42px " + BODY;
    x.fillText(o.count ? "Up to " + o.count * 3 + " lives helped" : "Ready to save a life", W / 2, 1560);

    // footer on the red background
    x.fillStyle = "#fff";
    x.font = "800 58px " + HEAD;
    x.fillText("Be someone’s hero.", W / 2, 1780);
    x.fillStyle = "rgba(255,255,255,0.8)";
    x.font = "500 38px " + BODY;
    x.fillText("Join me on BloodDono", W / 2, 1845);
}

function initCard(user) {
    const canvas = $("cardCanvas");
    const saved = readJSON(CARD_KEY, {})[user.email] || {};
    const own = donors.find(d => d.by === user.email && d.name.trim().toLowerCase() === user.name.trim().toLowerCase());
    $("cName").value = saved.name || user.name;
    $("cGroup").value = saved.group || (own ? own.group : "");

    const render = () => {
        const s = donationStats(user);
        const level = (LEVELS.find(l => s.count >= l[0]) || [0, "New donor"])[1];
        const name = $("cName").value.trim() || user.name;
        drawCard(canvas, { name, group: $("cGroup").value, level, count: s.count });
        const all = readJSON(CARD_KEY, {});
        all[user.email] = { name: $("cName").value.trim(), group: $("cGroup").value };
        writeJSON(CARD_KEY, all);
    };
    const withImage = fn => {
        if (!$("cGroup").value) { say($("cMsg"), "Pick your blood group first.", false); return; }
        canvas.toBlob(blob => blob && fn(blob), "image/png");
    };
    const save = blob => {
        const a = el("a", { href: URL.createObjectURL(blob), download: "BloodDono-donor-card.png" });
        document.body.append(a);
        a.click();
        a.remove();
    };

    ["cName", "cGroup"].forEach(id => $(id).addEventListener("input", render));
    $("cardForm").addEventListener("submit", e => e.preventDefault());
    document.addEventListener("donations-changed", render);

    $("cDownload").addEventListener("click", () => withImage(blob => {
        save(blob);
        say($("cMsg"), "Card saved. Post it on your WhatsApp status.", true);
    }));
    $("cShare").addEventListener("click", () => withImage(async blob => {
        const file = new File([blob], "BloodDono-donor-card.png", { type: "image/png" });
        try {
            if (navigator.canShare && navigator.canShare({ files: [file] })) {
                await navigator.share({ files: [file], title: "I donate blood", text: "I am a " + $("cGroup").value + " blood donor on BloodDono. Be someone’s hero too." });
                return;
            }
        } catch (err) {
            if (err && err.name === "AbortError") return;
        }
        save(blob);
        say($("cMsg"), "Sharing is not supported here, so the image was saved. Post it from your gallery.", true);
    }));

    render();
    if (document.fonts && document.fonts.load) {
        Promise.all([document.fonts.load('800 80px "Bricolage Grotesque"'), document.fonts.load('500 40px "Hanken Grotesk"')])
            .then(render).catch(() => {});
    }
}

// first render of the Find page (all constants above now exist)
if ($("results")) runSearch();

/* ---------- DASHBOARD PAGE ---------- */
if ($("dash")) {
    const user = currentUser();
    if (!user) {
        location.replace("login.html");
    } else {
        initDashboard(user);
    }
}


/* =====================================================
   DONOR PROFILE EDIT  (shared by dashboard and admin)
   ===================================================== */
function smallBtn(label, onClick) {
    const b = el("button", { type: "button", class: "ghost small", text: label });
    b.addEventListener("click", onClick);
    return b;
}

function donorEditForm(d, done) {
    const name = el("input", { type: "text", required: "", minlength: "2", value: d.name });
    const group = el("select", { required: "" });
    GROUPS.forEach(g => group.append(el("option", { text: g })));
    group.value = d.group;
    const city = el("input", { type: "text", required: "", value: d.city });
    const phone = el("input", { type: "tel", required: "", pattern: "[0-9+\\s\\-]{8,15}", value: d.phone });
    const last = el("input", { type: "date", value: d.last || "" });
    const msg = el("p", { class: "msg", role: "status" });

    const form = el("form", { class: "row-item edit-form", autocomplete: "off" },
        el("label", {}, "Full name", name),
        el("label", {}, "Blood group", group),
        el("label", {}, "City", city),
        el("label", {}, "Phone", phone),
        el("label", {}, "Last donated", last),
        el("button", { type: "submit", text: "Save changes" }),
        smallBtn("Cancel", done),
        msg
    );
    form.addEventListener("submit", e => {
        e.preventDefault();
        const p = phone.value.trim();
        if (donors.some(x => x.id !== d.id && x.phone === p)) {
            say(msg, "This phone number is already listed for another donor.", false);
            return;
        }
        d.name = name.value.trim();
        d.group = group.value;
        d.city = city.value.trim();
        d.phone = p;
        d.last = last.value;
        saveDonors(donors);
        done();
    });
    return form;
}

function donorRow(d, redraw, showOwner) {
    const a = availability(d.last);
    const row = el("article", { class: "row-item" },
        el("div", { class: "group-badge", text: d.group }),
        el("div", { class: "row-main" },
            el("strong", { text: d.name + (d.hidden ? " (hidden from search)" : "") }),
            el("span", { class: "muted", text: d.city + " · " + d.phone + " · " + a.text + (showOwner ? " · Added by " + (d.by || "sample data") : "") })
        )
    );
    row.append(
        smallBtn("Edit", () => row.replaceWith(donorEditForm(d, redraw))),
        smallBtn(d.hidden ? "Show in search" : "Hide", () => { d.hidden = !d.hidden;
            saveDonors(donors);
            redraw(); }),
        smallBtn("Remove", () => {
            if (!confirm("Remove " + d.name + " from the donor list?")) return;
            donors = donors.filter(x => x.id !== d.id);
            saveDonors(donors);
            redraw();
        })
    );
    return row;
}

/* =====================================================
   ADMIN PANEL
   ===================================================== */
function initAdmin(me) {
    let requests = loadRequests();
    let users = loadUsers();
    let thanks = loadThanks();
    const search = $("aSearch");
    const emptyBox = text => el("div", { class: "empty", text });

    function render() {
        $("aUsers").textContent = users.length;
        $("aDonors").textContent = donors.length;
        $("aHidden").textContent = donors.filter(d => d.hidden).length;
        $("aReq").textContent = requests.length;
        $("aDon").textContent = readJSON(DONATIONS_KEY, []).length;

        const term = search.value.trim().toLowerCase();
        const dl = $("aDonorList");
        dl.replaceChildren();
        const shown = donors.filter(d => !term || [d.name, d.city, d.phone, d.group].join(" ").toLowerCase().includes(term));
        if (!shown.length) dl.append(emptyBox("No donors match."));
        shown.forEach(d => dl.append(donorRow(d, render, true)));

        const rl = $("aReqList");
        rl.replaceChildren();
        if (!requests.length) rl.append(emptyBox("No open blood requests."));
        requests.slice().sort((a, b) => (b.urgent - a.urgent) || (b.id - a.id)).forEach(r =>
            rl.append(requestItem(r, () => {
                requests = requests.filter(x => x.id !== r.id);
                writeJSON(REQUESTS_KEY, requests);
                render();
            })));

        const tl = $("aThanksList");
        tl.replaceChildren();
        if (!thanks.length) tl.append(emptyBox("No thank-you notes."));
        thanks.slice().sort((a, b) => b.id - a.id).forEach(n =>
            tl.append(noteCard(n, () => {
                thanks = thanks.filter(x => x.id !== n.id);
                writeJSON(THANKS_KEY, thanks);
                render();
            })));

        const ul = $("aUserList");
        ul.replaceChildren();
        if (!users.length) ul.append(emptyBox("No accounts yet."));
        users.forEach(u => {
            const row = el("article", { class: "row-item" },
                el("div", { class: "row-main" },
                    el("strong", { text: u.name + (ADMIN_EMAILS.includes(u.email) ? " (admin)" : "") }),
                    el("span", { class: "muted", text: u.email + " · " + (u.provider || "email & password") })
                )
            );
            if (u.email !== me.email) {
                row.append(smallBtn("Remove account", () => {
                    if (!confirm("Remove the account of " + u.name + "?")) return;
                    users = users.filter(x => x.email !== u.email);
                    writeJSON(USERS_KEY, users);
                    render();
                }));
            }
            ul.append(row);
        });
    }

    search.addEventListener("input", render);
    render();
}

if ($("adminPage")) {
    const me = currentUser();
    if (isAdmin(me)) initAdmin(me);
}


/* =====================================================
   BACKGROUND: blood cells drifting in a vessel + heartbeat line
   - one fixed canvas behind the whole page (light pages)
   - one canvas inside each red area (hero, banners, login) with lighter cells
   ===================================================== */
(function bloodBackground() {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rand = (a, b) => a + Math.random() * (b - a);
    const flows = [];

    // one heartbeat (P wave, QRS spike, T wave), repeated along the bottom of the screen
    const BEAT = [
        [0, 0],
        [60, 0],
        [75, -8],
        [90, 0],
        [120, 0],
        [135, 6],
        [150, -64],
        [166, 42],
        [182, 0],
        [220, 0],
        [245, -14],
        [270, 0],
        [330, 0]
    ];
    const BW = 330;

    function makeFlow(host) {
        const canvas = document.createElement("canvas");
        canvas.setAttribute("aria-hidden", "true");
        canvas.className = host ? "bg-zone" : "bg-blood";
        if (host) host.prepend(canvas);
        else document.body.prepend(canvas);
        const ctx = canvas.getContext("2d");
        if (!ctx) return null;
        const f = { canvas, ctx, host, light: !!host, W: 0, H: 0, cells: [], platelets: [], visible: true, t: 0 };

        f.size = () => {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            const r = host ? host.getBoundingClientRect() : { width: window.innerWidth, height: window.innerHeight };
            f.W = Math.max(1, Math.round(r.width));
            f.H = Math.max(1, Math.round(r.height));
            canvas.width = Math.round(f.W * dpr);
            canvas.height = Math.round(f.H * dpr);
            if (!host) { canvas.style.width = f.W + "px";
                canvas.style.height = f.H + "px"; }
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            const n = Math.max(6, Math.min(26, Math.round(f.W * f.H / 42000)));
            f.cells = Array.from({ length: n }, () => {
                const depth = rand(0.4, 1); // far (small, faint) to near (big, clearer)
                return {
                    x: rand(0, f.W),
                    y: rand(0, f.H),
                    r: 12 + depth * 26,
                    vx: 5 + depth * 14, // px per second, flowing left to right
                    wob: rand(0, 6.28),
                    wobSpeed: rand(0.2, 0.6),
                    wobAmp: rand(6, 18),
                    tilt: rand(0, 6.28),
                    tiltSpeed: rand(0.3, 0.8),
                    a: 0.07 + depth * 0.13
                };
            });
            f.platelets = Array.from({ length: Math.round(n * 0.8) }, () => ({
                x: rand(0, f.W),
                y: rand(0, f.H),
                r: rand(2.5, 5.5),
                vx: rand(10, 26),
                wob: rand(0, 6.28),
                wobAmp: rand(4, 12),
                a: rand(0.18, 0.35)
            }));
            if (still) f.draw(0);
        };

        f.drawCell = c => {
            const ry = c.r * (0.5 + 0.5 * Math.abs(Math.cos(c.tilt))); // looks like it is turning in 3D
            const k = f.light ? 1.25 : 1;
            ctx.save();
            ctx.translate(c.x, c.y + Math.sin(c.wob) * c.wobAmp);
            ctx.rotate(Math.sin(c.tilt * 0.5) * 0.6);
            const g = ctx.createRadialGradient(0, 0, c.r * 0.1, 0, 0, c.r);
            if (f.light) { // pink-white cells on the dark red areas
                g.addColorStop(0, "rgba(255,110,135," + c.a * k * 0.8 + ")");
                g.addColorStop(0.45, "rgba(255,170,185," + c.a * k * 0.6 + ")");
                g.addColorStop(1, "rgba(255,225,230," + c.a * k + ")");
                ctx.strokeStyle = "rgba(255,235,238," + c.a * k * 0.8 + ")";
            } else { // red cells with a darker dip on light pages
                g.addColorStop(0, "rgba(120,8,28," + c.a * 0.9 + ")");
                g.addColorStop(0.45, "rgba(179,18,45," + c.a * 0.55 + ")");
                g.addColorStop(1, "rgba(179,18,45," + c.a + ")");
                ctx.strokeStyle = "rgba(138,13,34," + c.a * 0.7 + ")";
            }
            ctx.fillStyle = g;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.ellipse(0, 0, c.r, ry, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        };

        f.drawEcg = () => {
            const base = f.H - 70,
                offset = (f.t * 70) % BW;
            ctx.beginPath();
            for (let x0 = -BW - offset, first = true; x0 < f.W + BW; x0 += BW) {
                BEAT.forEach(p => {
                    if (first) { ctx.moveTo(x0 + p[0], base + p[1]);
                        first = false; } else ctx.lineTo(x0 + p[0], base + p[1]);
                });
            }
            ctx.strokeStyle = "rgba(179,18,45,0.16)";
            ctx.lineWidth = 2.5;
            ctx.lineJoin = "round";
            ctx.stroke();
        };

        f.draw = dt => {
            f.t += dt;
            ctx.clearRect(0, 0, f.W, f.H);
            if (!f.light) f.drawEcg();
            f.platelets.forEach(p => {
                p.x += p.vx * dt;
                p.wob += dt * 0.8;
                if (p.x > f.W + 10) { p.x = -10;
                    p.y = rand(0, f.H); }
                ctx.fillStyle = "rgba(242,193,78," + p.a + ")";
                ctx.beginPath();
                ctx.ellipse(p.x, p.y + Math.sin(p.wob) * p.wobAmp, p.r * 1.3, p.r, 0, 0, Math.PI * 2);
                ctx.fill();
            });
            f.cells.forEach(c => {
                c.x += c.vx * dt;
                c.wob += dt * c.wobSpeed;
                c.tilt += dt * c.tiltSpeed;
                if (c.x > f.W + c.r * 2) { c.x = -c.r * 2;
                    c.y = rand(0, f.H); }
                f.drawCell(c);
            });
        };

        f.size();
        return f;
    }

    const page = makeFlow(null);
    if (page) flows.push(page);
    const zones = document.querySelectorAll(".hero-wrap, .banner, .login-wrap");
    const io = "IntersectionObserver" in window ?
        new IntersectionObserver(entries => entries.forEach(e => { const f = flows.find(x => x.host === e.target); if (f) f.visible = e.isIntersecting; })) :
        null;
    zones.forEach(z => {
        const f = makeFlow(z);
        if (!f) return;
        flows.push(f);
        if (io) io.observe(z);
        if ("ResizeObserver" in window) new ResizeObserver(() => f.size()).observe(z);
    });
    window.addEventListener("resize", () => { if (page) page.size(); });

    if (!still) {
        let last = 0;
        const loop = now => {
            const dt = Math.min((now - last) / 1000 || 0, 0.05);
            last = now;
            flows.forEach(f => { if (f.visible) f.draw(dt); });
            requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
    }
})();