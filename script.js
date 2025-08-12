// Vokabeltrainer - lokal (PWA friendly)
let vocabList = [];
let direction = "de-it";
let currentWord = null;
let learned = {}; // key -> true if learned
const STORAGE_KEY = "vocabList_v1";
const LEARNED_KEY = "vocabLearned_v1";

// DOM
const csvInput = document.getElementById("csvInput");
const startBtn = document.getElementById("startBtn");
const switchDirBtn = document.getElementById("switchDirBtn");
const dirLabel = document.getElementById("dirLabel");
const quizDiv = document.getElementById("quiz");
const questionP = document.getElementById("question");
const answerInput = document.getElementById("answer");
const checkBtn = document.getElementById("checkBtn");
const nextBtn = document.getElementById("nextBtn");
const speakBtn = document.getElementById("speakBtn");
const resultP = document.getElementById("result");
const loadedCount = document.getElementById("loadedCount");
const progressSpan = document.getElementById("progress");

csvInput.addEventListener("change", handleCSV);
startBtn.addEventListener("click", startQuiz);
switchDirBtn.addEventListener("click", toggleDirection);
checkBtn.addEventListener("click", checkAnswer);
nextBtn.addEventListener("click", showQuestion);
speakBtn.addEventListener("click", speakWord);
answerInput.addEventListener("keydown", (e) => { if (e.key === "Enter") checkAnswer(); });

// Load any saved data
window.addEventListener("load", () => {
    const saved = localStorage.getItem(STORAGE_KEY);
    const savedLearned = localStorage.getItem(LEARNED_KEY);
    if (saved) {
        try {
            vocabList = JSON.parse(saved);
            updateStatus();
        } catch (e) {}
    }
    if (savedLearned) {
        try { learned = JSON.parse(savedLearned); } catch(e){}
    }
    // register service worker if available
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('service-worker.js').catch(()=>{});
    }
});

function parseCSV(text) {
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(l => l.length>0);
    const rows = lines.map(l => {
        // simple CSV split supporting quoted values
        const cols = [];
        let cur = "";
        let inQuotes = false;
        for (let i=0;i<l.length;i++){
            const ch = l[i];
            if (ch === '"' ) { inQuotes = !inQuotes; continue; }
            if (ch === ',' && !inQuotes) { cols.push(cur); cur = ""; continue; }
            cur += ch;
        }
        cols.push(cur);
        return cols.map(c => c.trim());
    });
    // Detect header: if first row contains 'de' or 'it' or non-word
    const first = rows[0];
    let startIndex = 0;
    if (first.length >= 2 && /[a-zA-Z]/.test(first[0]) && /[a-zA-Z]/.test(first[1]) &&
        (first[0].toLowerCase().includes('de') || first[1].toLowerCase().includes('it') || first[0].toLowerCase().includes('deutsch'))) {
        startIndex = 1;
    }
    const list = [];
    for (let i=startIndex;i<rows.length;i++){
        const r = rows[i];
        if (r.length < 2) continue;
        list.push({de: r[0], it: r[1]});
    }
    return list;
}

function handleCSV(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(ev) {
        try {
            const txt = ev.target.result;
            const parsed = parseCSV(txt);
            if (parsed.length === 0) return alert("Keine Vokabeln erkannt. CSV prüfen.");
            vocabList = parsed;
            localStorage.setItem(STORAGE_KEY, JSON.stringify(vocabList));
            updateStatus();
            alert("Vokabeln geladen: " + vocabList.length);
        } catch (err) {
            alert("Fehler beim Einlesen der Datei.");
        }
    };
    reader.readAsText(file);
}

function startQuiz() {
    if (vocabList.length === 0) return alert("Bitte zuerst eine CSV laden.");
    quizDiv.style.display = "block";
    showQuestion();
}

function toggleDirection() {
    direction = direction === "de-it" ? "it-de" : "de-it";
    dirLabel.textContent = direction === "de-it" ? "Deutsch → Italienisch" : "Italienisch → Deutsch";
    alert("Richtung geändert: " + dirLabel.textContent);
    showQuestion();
}

function showQuestion() {
    if (vocabList.length === 0) return;
    // choose random word, preferably not already learned
    const candidates = vocabList.filter(v => {
        const key = v.de + "||" + v.it;
        return !learned[key];
    });
    const pool = candidates.length ? candidates : vocabList;
    currentWord = pool[Math.floor(Math.random() * pool.length)];
    questionP.textContent = direction === "de-it" ? currentWord.de : currentWord.it;
    answerInput.value = "";
    resultP.textContent = "";
    updateStatus();
}

function normalize(s) {
    return (s||"").toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,"").trim();
}

function checkAnswer() {
    if (!currentWord) return;
    const given = normalize(answerInput.value);
    const correct = normalize(direction === "de-it" ? currentWord.it : currentWord.de);
    if (given === correct && given.length>0) {
        resultP.textContent = "✅ Richtig!";
        // mark learned
        const key = currentWord.de + "||" + currentWord.it;
        learned[key] = true;
        localStorage.setItem(LEARNED_KEY, JSON.stringify(learned));
    } else {
        resultP.textContent = "❌ Falsch. Richtige Antwort: " + (direction === "de-it" ? currentWord.it : currentWord.de);
    }
    updateStatus();
}

function speakWord() {
    if (!currentWord) return;
    const text = direction === "de-it" ? currentWord.it : currentWord.de;
    const ut = new SpeechSynthesisUtterance(text);
    ut.lang = direction === "de-it" ? "it-IT" : "de-DE";
    speechSynthesis.speak(ut);
}

function updateStatus() {
    loadedCount.textContent = "Vokabeln geladen: " + vocabList.length;
    const total = vocabList.length;
    const known = Object.keys(learned).length;
    progressSpan.textContent = "Fortschritt: " + known + " / " + total;
}
