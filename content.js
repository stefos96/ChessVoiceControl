console.log("Chess.com Board State Logger + Vosk Initialized");

// Guard against multiple injections of this script
if (window.__CHESS_VOICE_INITIALIZED) {
    console.log("Chess Voice already initialized, skipping duplicate initialization");
} else {
    window.__CHESS_VOICE_INITIALIZED = true;
    initializeChessVoice();
}

function initializeChessVoice() {
const synth = window.speechSynthesis;
let selectedVoice = null;
let boardArray = [];

let isAwaitingConfirmation = false;
let pendingMove = null;

let chessGame = null; // Placeholder for the chess game object

let hudElement = null;

const languages = vocalChessLanguages();
let language = 'en';
let lang = languages.en;

// content.js (MAIN)
let settings = {autoConfirm: false, enableTTS: true, enableVoice: true, autoNextPuzzle: false, selectedMicrophoneId: ''};
let voskStream = null;
let voskAudioContext = null;
let voskRecognizer = null;
let boardReady = false;
let voiceEnabled = true;
let lastMicrophoneDeviceId = '';
let generation = 0;
let activeModel = null;
let loadingModel = null;
const onDemand = typeof loadChessModel === 'function';

// 1. Setup the listener first
window.addEventListener('CHESS_VOICE_SETTINGS', (event) => {
    const newSettings = event.detail;
    const changedLanguage = Object.hasOwn(languages, newSettings.language) && newSettings.language !== language;
    if (changedLanguage) {
        language = newSettings.language;
        lang = languages[language];
        pendingMove = null;
        isAwaitingConfirmation = false;
        synth.cancel();
        modelStatus = lang.status.loading;
        modelProgress = null;
        downloadNotice?.remove();
    }
    if (newSettings.voices) settings.voices = newSettings.voices;
    if (changedLanguage || newSettings.voices) loadBestVoice();
    if (newSettings.autoConfirm !== undefined) settings.autoConfirm = newSettings.autoConfirm;
    if (newSettings.enableTTS !== undefined) settings.enableTTS = newSettings.enableTTS;
    if (newSettings.autoNextPuzzle !== undefined) settings.autoNextPuzzle = newSettings.autoNextPuzzle;

    if (newSettings.enableVoice !== undefined) {
        settings.enableVoice = newSettings.enableVoice;

        if (!settings.enableVoice) {
            hideHUD();
        } else {
            showHUD();
        }
    }

    if (newSettings.selectedMicrophoneId !== undefined) {
        settings.selectedMicrophoneId = newSettings.selectedMicrophoneId;
    }
    const changed = voiceEnabled !== settings.enableVoice ||
        lastMicrophoneDeviceId !== settings.selectedMicrophoneId;
    voiceEnabled = settings.enableVoice;
    lastMicrophoneDeviceId = settings.selectedMicrophoneId;
    if ((changed || changedLanguage) && boardReady) restartVosk();
    if (changedLanguage && settingsPopupElement) {
        settingsPopupElement.remove();
        createSettingsPopup();
    }
});

window.addEventListener('TOGGLE_CHESS_POPUP_DOM', () => {
    toggleSettingsPopup();
});

// 2. Immediate request for settings
window.dispatchEvent(new CustomEvent('REQUEST_CHESS_SETTINGS'));

// 3. Backup request after 500ms (to ensure bridge.js is awake)
setTimeout(() => {
    window.dispatchEvent(new CustomEvent('REQUEST_CHESS_SETTINGS'));
}, 500);

// 1. VOICE SYNTHESIS SETUP
function loadBestVoice() {
    // Web Speech exposes names and locales, but no quality rating.
    function priority(voice) {
        if (voice.name === 'Google US English') return 4;
        if (/\b(natural|neural|premium)\b/i.test(voice.name)) return 3;
        if (/^Google /i.test(voice.name)) return 2;
        if (/\benhanced\b/i.test(voice.name)) return 1;
        return 0;
    }

    const voices = synth.getVoices()
        .filter(v => v.lang.toLowerCase().split(/[-_]/)[0] === language && priority(v))
        .sort((a, b) => priority(b) - priority(a) ||
            Number(b.lang === lang.locale) - Number(a.lang === lang.locale));
    selectedVoice = voices.find(v => v.voiceURI === settings.voices?.[language]) || voices[0];

    const picker = document.getElementById('playbackVoice');
    if (!picker) return;
    picker.disabled = !selectedVoice;
    document.getElementById('previewVoice').disabled = !selectedVoice;
    const automatic = voices.length ? lang.auto + ' · ' + voices[0].name : lang.missing;
    picker.replaceChildren(new Option(automatic, ''));
    for (const voice of voices) picker.add(new Option(voice.name + ' (' + voice.lang + ')', voice.voiceURI));
    picker.value = selectedVoice && selectedVoice.voiceURI === settings.voices?.[language]
        ? selectedVoice.voiceURI : '';
}

synth.addEventListener('voiceschanged', loadBestVoice);
loadBestVoice();

function speak(text, preview = false) {
    if (selectedVoice && (settings.enableTTS || preview)) {
        if (synth.speaking) synth.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = selectedVoice.lang;
        utterance.voice = selectedVoice;
        utterance.rate = 1.1;
        synth.speak(utterance);
    }
}

// 2. BOARD LOGIC
function fenTo2DArray(fen) {
    const setup = fen.split(' ')[0];
    const ranks = setup.split('/');
    return ranks.map(rank => {
        const row = [];
        for (let char of rank) {
            if (isNaN(char)) {
                const color = (char === char.toUpperCase()) ? 'w' : 'b';
                row.push(color + char.toUpperCase());
            } else {
                for (let i = 0; i < parseInt(char); i++) row.push(null);
            }
        }
        return row;
    });
}

function updateBoard() {
    const boardElement = document.querySelector('wc-chess-board');
    if (boardElement && boardElement.game) {
        const fen = boardElement.game.getFEN();
        boardArray = fenTo2DArray(fen);
    }
}

// 3. VOSK VOICE COMMAND PROCESSING
function requestTakeback() {
    // Human games can also expose a takeback button. Only use the bot page.
    if (!/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?play\/computer\/?$/i.test(window.location.pathname)) {
        updateHUD(lang.bot, "error");
        return;
    }

    // Let Chess.com handle the bot's reply and enforce the game's undo limits.
    const button = Array.from(document.querySelectorAll('button, [role="button"]')).find(el => {
        const labels = ["aria-label", "title", "data-cy", "data-test", "data-tooltip"]
            .map(attr => el.getAttribute(attr));
        labels.push(el.textContent);
        return labels.some(label => /^(?:[\w-]+-)?undo(?:[ -]move)?(?:-button)?$/i.test(label?.trim()))
            && el.getClientRects().length && !el.matches(':disabled, [aria-disabled="true"]');
    });
    if (!button) {
        updateHUD(lang.unavailable, "error");
        return;
    }

    pendingMove = null;
    isAwaitingConfirmation = false;
    button.click();
    updateHUD(lang.undone, "success");
}

function handleVoiceCommand(text) {
    // If the user toggled voice off in the popup, stop here.
    if (!settings.enableVoice) return;

    const lowerText = text.toLowerCase().trim();

    if (matchesCommand(lowerText, lang.undo)) {
        requestTakeback();
        return;
    }

    // --- State: Confirmation ---
    if (isAwaitingConfirmation) {
        if (matchesCommand(lowerText, lang.yes)) {
            // 1. Execute the logical move
            chessGame.move({...pendingMove, userGenerated: true});
            chessGame.moveForward();

            updateHUD(lang.confirmed, 'success');

            speak(lang.confirmed);
            isAwaitingConfirmation = false;
            pendingMove = null;
        } else if (matchesCommand(lowerText, lang.no)) {
            speak(lang.cancelled);

            updateHUD(lang.cancelled, 'error');

            isAwaitingConfirmation = false;
            pendingMove = null;
        }
        return;
    }

    // --- NEW: Castling Logic ---
    const isQueenside = matchesCommand(lowerText, lang.long);
    const isKingside = matchesCommand(lowerText, lang.short);
    if (isQueenside || isKingside) {
        const legalMoves = chessGame.getLegalMoves();
        // O-O is Kingside, O-O-O is Queenside
        const castleMove = legalMoves.find(m =>
            (isQueenside && /^O-O-O[+#]?$/.test(m.san)) ||
            (isKingside && /^O-O[+#]?$/.test(m.san))
        );

        if (castleMove) {
            updateHUD(isQueenside ? lang.long[0] : lang.short[0], 'success');
            if (settings.autoConfirm) {
                chessGame.move({...castleMove, userGenerated: true});
            } else {
                pendingMove = castleMove;
                isAwaitingConfirmation = true;
                speak((isQueenside ? lang.long[0] : lang.short[0]) + '?');
            }

            return; // Exit so we don't run normal parsing
        } else {
            speak(lang.illegal);
            return;
        }
    }

    // --- State: Parsing New Move ---
    const parsed = parseVoiceMove(text, lang);
    if (!parsed) return;

    const legalMoves = chessGame.getLegalMoves();

    const matches = legalMoves.filter(m => {
        const matchTarget = m.to === parsed.targetSquare;
        const matchPiece = (m.piece === parsed.piece); // Pawn moves are 'p'
        const matchPromotion = parsed.promotion ? (m.promotion === parsed.promotion) : !m.promotion;

        let matchSource = true;
        if (parsed.fromSquare) {
            matchSource = m.from === parsed.fromSquare;
        } else if (parsed.fromFile) {
            matchSource = m.from.startsWith(parsed.fromFile);
        }

        return matchTarget && matchPiece && matchPromotion && matchSource;
    });

    const origin = parsed.fromSquare ? lang.from + ' ' + spokenSquare(parsed.fromSquare, lang) : parsed.fromFile;
    const moveStr = [lang.pieces[parsed.piece], origin,
        lang.to, spokenSquare(parsed.targetSquare, lang), lang.pieces[parsed.promotion]].filter(Boolean).join(' ');

    if (matches.length === 1) {
        pendingMove = matches[0];

        if (settings.autoConfirm) {
            chessGame.move({...pendingMove, userGenerated: true});
            chessGame.moveForward();
            speak(lang.moved);
            updateHUD(moveStr, 'success');
        } else {
            isAwaitingConfirmation = true;
            updateHUD(moveStr + '?', 'parsing');
            speak(moveStr + '?');
        }
    } else if (matches.length > 1) {
        const options = matches.map(move => sourceCommand(parsed.piece, move.from, parsed.targetSquare, lang, parsed.promotion));
        updateHUD(options.join(' / '), 'error');
        speak(lang.ambiguous + ' ' + options.join('. '));
    } else {
        updateHUD(lang.illegal, 'error');
    }
}

async function initVosk() {
    const run = ++generation;
    if (!settings.enableVoice) return updateModelStatus(lang.status.off);
    const basePath = document.documentElement.getAttribute('data-ext-path');
    if (!basePath) return updateModelStatus(lang.status.error);
    updateModelStatus(lang.status.loading);

    const script = document.createElement('script');
    script.src = basePath + "lib/vosk.js";
    script.onerror = () => run === generation && updateModelStatus(lang.status.error);

    script.onload = async () => {
        if (run !== generation) return;
        let failure = lang.status.error;
        try {
            const modelPath = basePath + "models/vosk-model-small-" + lang.model + ".zip";
            console.log("🛠️ Loading Vosk Model...");

            let model;
            if (typeof loadChessModel === 'function') {
                loadingModel = new AbortController();
                model = await loadChessModel(modelPath, basePath, language, lang,
                    (status, progress) => {
                        if (run === generation) updateModelStatus(status, progress);
                    }, loadingModel.signal);
                if (run === generation) loadingModel = null;
            } else {
                model = await Vosk.createModel(modelPath);
            }
            if (run !== generation) return model.terminate();
            activeModel = model;
            // 0.0.8 requires the sample rate (16000) here
            voskRecognizer = new model.KaldiRecognizer(16000, JSON.stringify(voiceGrammar(lang)));

            // 1. Get the Microphone - use selected device
            const audioConstraints = {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
                channelCount: 1,
                sampleRate: 16000,
            };

            failure = lang.status.mic;
            if (settings.selectedMicrophoneId) {
                audioConstraints.deviceId = { exact: settings.selectedMicrophoneId };
            }
            const stream = await navigator.mediaDevices.getUserMedia({ audio: audioConstraints });
            if (run !== generation) return stream.getTracks().forEach(track => track.stop());
            voskStream = stream;
            failure = lang.status.audio;

            // 2. Setup the Audio Context
            // We force 16000Hz to match the Vosk model's requirement
            voskAudioContext = new (window.AudioContext || window.webkitAudioContext)({sampleRate: 16000});
            const source = voskAudioContext.createMediaStreamSource(voskStream);

            // 3. Create a Processor Node (The bridge to Vosk)
            // Buffer size 4096, 1 input channel, 1 output channel
            const recognizerNode = voskAudioContext.createScriptProcessor(4096, 1, 1);

            recognizerNode.onaudioprocess = (event) => {
                if (run !== generation) return;
                try {
                    // Send the audio buffer directly to the recognizer
                    voskRecognizer.acceptWaveform(event.inputBuffer);
                } catch (error) {
                    console.error('Vosk Processing Error:', error);
                }
            };

            // 4. Connect the chain
            // Mic -> RecognizerNode -> Destination (Muted output)
            source.connect(recognizerNode);
            recognizerNode.connect(voskAudioContext.destination);

            // 5. Handle Recognition Results
            voskRecognizer.on("result", (message) => {
                if (run === generation && message.result && message.result.text) {
                    handleVoiceCommand(message.result.text);
                }
            });

            if (settings.enableVoice) {
                console.log("✅ Vosk 0.0.8 is LIVE and listening!");
                updateHUD(lang.ready, 'success');
                updateModelStatus(lang.status.ready);
                if (document.getElementById('microphoneSelect')) loadAudioDevicesToPopup();
                speak(lang.ready);
            }
        } catch (err) {
            if (run !== generation) return;
            stopVosk();
            console.error("Vosk Initialization Error:", err);
            if (err?.name === 'NotAllowedError') failure = lang.status.permission;
            if (err?.name === 'NotFoundError' || err?.name === 'OverconstrainedError') {
                failure = lang.status.mic;
            }
            if (failure === lang.status.error && err?.message) failure += ' ' + err.message;
            updateModelStatus(failure, {failed:true});
        }
    };
    if (window.Vosk) await script.onload();
    else document.head.appendChild(script);
}

function stopVosk() {
    loadingModel?.abort();
    loadingModel = null;
    generation++;
    voskStream?.getTracks().forEach(track => track.stop());
    voskStream = null;
    voskAudioContext?.close();
    voskAudioContext = null;
    voskRecognizer = null;
    activeModel?.terminate();
    activeModel = null;
}

function restartVosk() {
    stopVosk();
    initVosk();
}

// Helper for detecting if we're in a puzzle
function isPuzzlePage() {
    return !!document.querySelector('.rated-sidebar-clock-and-rating') || window.location.href.includes('/puzzles/');
}

// Trigger next puzzle function - uses the provided function
function triggerNextPuzzle() {
    // Target by the primary green button classes or text content
    const nextButton = document.querySelector('.ui_v5-button-component.ui_v5-button-primary') || 
                       document.querySelector('.puzzles-next-button') ||
                       Array.from(document.querySelectorAll('button')).find(el => el.textContent.includes('Next') || el.textContent.includes('Continue')) || document.querySelector('[aria-label="Next Puzzle"]');

    if (nextButton) {
        nextButton.click();
        console.log("Advancing to next puzzle via auto-advance.");
    } else {
        console.log("Next puzzle button not found on screen.");
    }
}

// 5. MAIN BOOTSTRAP
const initInterval = setInterval(() => {
    const boardElement = document.querySelector('wc-chess-board');

    if (boardElement && boardElement.game) {
        console.log('Success! Game object found.');

        chessGame = boardElement.game;

        boardElement.game.on('Move', (event) => {
            updateBoard();
            // Handle TTS for opponent/own moves
            if (event?.data?.move?.san) {
                speak(translateMoveToSpeech(event.data.move.san, lang));
            }

            // Auto-advance to next puzzle if enabled and puzzle is finished
            if (settings.autoNextPuzzle && isPuzzlePage()) {
                // Check if the game is over or if we need to wait for puzzle completion UI


                setTimeout(() => {
                    // Add a small delay to ensure puzzle completion is registered
                    const redoButton = document.querySelector('[aria-label="Retry"].cc-button-danger');
                    const isPuzzleFalse = redoButton != null;

                    if (isPuzzleFalse) { // Check if button is visible
                        redoButton.click();
                    } else {
                        triggerNextPuzzle();
                    }
                }, 1200);
            }
        });

        updateBoard();
        boardReady = true;
        initVosk();
        clearInterval(initInterval);
    }
}, 1000);

function createSpeechHUD() {
    hudElement = document.createElement('div');
    hudElement.id = 'chess-voice-hud';

    // Load saved position or use defaults
    const savedPosition = localStorage.getItem('chess-voice-hud-position');
    let defaultTop = '80%', defaultLeft = '50%', defaultTransform = 'translate(-50%, -50%)';
    
    if (savedPosition) {
        const pos = JSON.parse(savedPosition);
        defaultTop = pos.top;
        defaultLeft = pos.left;
        defaultTransform = pos.transform;
    }

    Object.assign(hudElement.style, {
        position: 'fixed',
        top: defaultTop,
        left: defaultLeft,
        padding: '5px 20px',
        backgroundColor: 'rgba(38, 36, 33, 0.95)',
        color: '#bababa',
        borderRadius: '25px',
        fontSize: '16px',
        fontFamily: 'sans-serif',
        zIndex: '10000',
        border: '2px solid #81b64c',
        boxShadow: 'rgba(0, 0, 0, 0.5) 0px 0px 10px 0px',
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        userSelect: 'none',
        cursor: 'grab',
        transform: defaultTransform,
        maxWidth: '90vw',
        whiteSpace: 'normal'
    });

    hudElement.innerHTML = `<span id="hud-icon">🎤</span> <span><span id="hud-text">VocalChess</span>
        <progress hidden id="hudModelProgress" style="width:100%;height:6px;accent-color:#81b64c"></progress></span>`;
    document.body.appendChild(hudElement);

    let isDragging = false;
    let shiftX, shiftY;

    hudElement.addEventListener('mousedown', (e) => {
        isDragging = true;
        hudElement.style.cursor = 'grabbing';

        // Get the current position of the element
        const rect = hudElement.getBoundingClientRect();

        // Calculate the mouse position relative to the element's top-left corner
        shiftX = e.clientX - rect.left;
        shiftY = e.clientY - rect.top;
    });

    document.addEventListener('mousemove', (e) => {
        if (!isDragging) return;

        // Move the element to the new coordinates, removing the transform
        // We use the calculated shift to ensure the mouse stays at the same
        // spot relative to the div throughout the drag
        hudElement.style.left = `${e.clientX - shiftX}px`;
        hudElement.style.top = `${e.clientY - shiftY}px`;
        hudElement.style.transform = 'none';
    });

    document.addEventListener('mouseup', () => {
        if (!isDragging) return;
        isDragging = false;
        hudElement.style.cursor = 'grab';
        
        // Save the current position to localStorage
        const position = {
            top: hudElement.style.top,
            left: hudElement.style.left,
            transform: hudElement.style.transform
        };
        localStorage.setItem('chess-voice-hud-position', JSON.stringify(position));
    });
}

function updateHUD(text, type = 'neutral') {
    if (!hudElement) createSpeechHUD();
    const textEl = document.getElementById('hud-text');

    textEl.innerText = text;

    // Visual feedback colors
    if (type === 'success') hudElement.style.borderColor = '#81b64c'; // Green
    if (type === 'error') hudElement.style.borderColor = '#fa4343';   // Red
    if (type === 'parsing') hudElement.style.borderColor = '#ffaa00'; // Orange
}

function hideHUD() {
    if (!hudElement) return;

    hudElement.classList.add('hide');
}

function showHUD() {
    if (!hudElement) return;

    hudElement.classList.remove('hide');
}

// Initialize HUD on load
createSpeechHUD();

// ============================================
// DOM-BASED SETTINGS POPUP
// ============================================

let settingsPopupElement = null;
let modelStatus = lang.status.loading;
let modelProgress = null;
let downloadNotice, noticeTimer;

function createSettingsPopup() {
    const overlay = document.createElement('div');
    overlay.id = 'chess-voice-settings-overlay';
    Object.assign(overlay.style, {
        position: 'fixed',
        top: '0',
        left: '0',
        width: '100%',
        height: '100%',
        backgroundColor: 'rgba(0, 0, 0, 0)',
        zIndex: '20000',
        display: 'flex',
        justifyContent: 'flex-end',
        alignItems: 'flex-start',
        fontFamily: 'sans-serif',
        padding: '20px',
    });

    const popup = document.createElement('div');
    popup.id = 'chess-voice-settings-popup';
    Object.assign(popup.style, {
        backgroundColor: '#262421',
        color: '#bababa',
        borderRadius: '8px',
        padding: '20px',
        width: '300px',
        maxHeight: '80vh',
        overflow: 'hidden',
        boxShadow: '0 4px 20px rgba(0, 0, 0, 0.8)',
        border: '2px solid #81b64c',
        zIndex: '20001',
        position: 'relative'
    });

    const coffeeUrl = "https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png";
    const queenImg = "https://raw.githubusercontent.com/stefos96/ChessVoiceControl/refs/heads/master/icons/queen.png";

    popup.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
            <h2 style="color: #81b64c; font-size: 16px; margin: 0; border-bottom: none; padding-bottom: 0;">VocalChess</h2>
            <button id="chess-voice-close-btn" style="background: none; border: none; color: #81b64c; font-size: 20px; cursor: pointer; padding: 0; width: 30px; height: 30px;">✕</button>
        </div>

        <div style="margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center;">
            <div>${lang.options[0]}</div>
            <input type="checkbox" id="settingsAutoConfirm" style="cursor: pointer; accent-color: #81b64c; box-shadow: 0 0 7px 4px #262421;">
        </div>

        <div style="margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center;">
            <div>${lang.options[1]}</div>
            <input type="checkbox" id="settingsEnableTTS" style="cursor: pointer; accent-color: #81b64c; box-shadow: 0 0 7px 4px #262421;">
        </div>

        <div style="margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center;">
            <div>${lang.options[2]}</div>
            <input type="checkbox" id="settingsEnableVoice" style="cursor: pointer; accent-color: #81b64c; box-shadow: 0 0 7px 4px #262421;">
        </div>

        <div style="margin-bottom: 12px; display: flex; justify-content: space-between; align-items: center;">
            <div>${lang.options[3]}</div>
            <input type="checkbox" id="settingsAutoNextPuzzle" style="cursor: pointer; accent-color: #81b64c; box-shadow: 0 0 7px 4px #262421;">
        </div>

        <div style="margin:15px 0; display:flex; flex-direction:column; gap:6px;">
            <label for="voiceLanguage">${lang.language}</label>
            <select id="voiceLanguage" style="width:100%;padding:6px;background:#3b3834;color:white">
                ${Object.entries(languages).map(([id, item]) =>
                    `<option value="${id}" ${id === language ? 'selected' : ''}>${item.name}${onDemand && item.size ? ' · ' + lang.firstUse + ' ≤ ' + item.size + ' MB' : ''}</option>`).join('')}
            </select>
            <div style="font-size:12px;line-height:1.5;overflow-wrap:anywhere">
                Vosk (${lang.name}) · <span id="settingsModelStatus" role="status"></span>
                <progress hidden id="settingsModelProgress" aria-label="${lang.download}" style="width:100%;accent-color:#81b64c"></progress>
                <button hidden id="retryModel" type="button" style="color:#81b64c;cursor:pointer">${lang.retry}</button>
            </div>
            <label for="playbackVoice">${lang.voice}</label>
            <select id="playbackVoice" style="width:100%; padding:6px; background:#3b3834; color:#bababa; border:1px solid #555;"></select>
            <button type="button" id="previewVoice" style="align-self:flex-start; color:#81b64c; cursor:pointer">▶ ${lang.preview}</button>
            <span>${lang.mic}</span>
            <select id="microphoneSelect" style="width: 100%; padding: 6px; background: #3b3834; color: #bababa; border: 1px solid #555; border-radius: 3px; cursor: pointer; font-size: 14px;">
                <option value="">…</option>
            </select>
        </div>

        <details style="background: rgb(49 46 43 / 0.55); border-radius: 4px; margin-top: 15px; border: 1px solid #444;">
            <summary style="padding: 8px; cursor: pointer; color: #81b64c; font-weight: bold; font-size: 13px; outline: none;">${lang.help}</summary>
            <div style="padding:10px;font-size:13px;line-height:1.7">
                ${Object.values(lang.pieces).join(' · ')}<br>
                ${lang.pieces.n} f3 · ${lang.pieces.b} c4 · e4<br>
                <div style="margin:8px 0;padding:8px;background:#262421;border-radius:4px;line-height:1.5">
                    <strong style="color:#81b64c">${lang.whichPiece}</strong>
                    <div style="margin:4px 0">${lang.sourceHelp}</div>
                    <div>b1 → d2 · “${sourceCommand('n', 'b1', 'd2', lang)}”</div>
                    <div>f3 → d2 · “${sourceCommand('n', 'f3', 'd2', lang)}”</div>
                </div>
                ${lang.short[0]} · ${lang.long[0]}<br>
                ${lang.promote[0]} a8 ${lang.pieces.q}<br>
                ${lang.yes.join(' / ')} · ${lang.no.join(' / ')}<br>
                ${lang.undo[0]}
            </div>
        </details>


        <div style="margin-top: 15px; text-align: center;">
            <a href="https://buymeacoffee.com/stefanoskarakasis" target="_blank" style="text-decoration: none;">
                <img src="${coffeeUrl}" alt="Buy Me A Coffee" style="height: 35px !important; width: 130px !important;">
            </a>
        </div>
        
        <img src="${queenImg}" alt="queen-image" style="height: auto; width: 100%; position: absolute; bottom: 0; right: -40%; z-index: -2;">
    `;

    overlay.appendChild(popup);
    document.body.appendChild(overlay);

    // Close button handler
    document.getElementById('chess-voice-close-btn').addEventListener('click', toggleSettingsPopup);

    // Click outside to close
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) toggleSettingsPopup();
    });

    // Prevent escape key from closing (optional - can be enabled)
    overlay.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            e.stopPropagation();
            toggleSettingsPopup();
        }
    });

    settingsPopupElement = overlay;

    // Load and bind settings
    loadSettingsToPopup();
    bindSettingsCheckboxes();
}

function toggleSettingsPopup() {
    if (settingsPopupElement) {
        settingsPopupElement.remove();
        settingsPopupElement = null;
    } else {
        createSettingsPopup();
    }
}

function loadSettingsToPopup() {
    // Rely on the live in-memory settings content.js already maintains
    document.getElementById('settingsAutoConfirm').checked = settings.autoConfirm || false;
    document.getElementById('settingsEnableTTS').checked = settings.enableTTS !== false;
    document.getElementById('settingsEnableVoice').checked = settings.enableVoice !== false;
    document.getElementById('settingsAutoNextPuzzle').checked = settings.autoNextPuzzle || false;

    loadBestVoice();
    // Load audio devices
    loadAudioDevicesToPopup();

    renderModelStatus();
    document.getElementById('retryModel').addEventListener('click', restartVosk);
}

async function loadAudioDevicesToPopup() {
    try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const audioInputs = devices.filter(device => device.kind === 'audioinput');
        console.log('🎤 Found audio input devices:', audioInputs.length, audioInputs);
        
        const micSelect = document.getElementById('microphoneSelect');
        
        if (!micSelect) {
            console.warn('⚠️ microphoneSelect element not found');
            return;
        }

        // Clear existing options
        micSelect.innerHTML = '';
        
        if (audioInputs.length === 0) {
            micSelect.replaceChildren(new Option(lang.status.mic, ''));
            return;
        }
        
        // Add all available microphones
        audioInputs.forEach((device, index) => {
            const option = document.createElement('option');
            option.value = device.deviceId;
            option.textContent = device.label || `${lang.mic} ${index + 1}`;
            micSelect.appendChild(option);
        });
        
        micSelect.prepend(new Option(lang.auto, ''));
        const saved = settings.selectedMicrophoneId;
        if (saved && !audioInputs.some(d => d.deviceId === saved)) {
            micSelect.add(new Option(lang.status.mic, saved));
        }
        micSelect.value = saved;
    } catch (error) {
        console.error('Error enumerating audio devices:', error);
        const micSelect = document.getElementById('microphoneSelect');
        if (micSelect) {
            micSelect.replaceChildren(new Option(lang.status.mic, ''));
        }
    }
}

function bindSettingsCheckboxes() {
    document.getElementById('previewVoice').addEventListener('click', () =>
        speak(translateMoveToSpeech('Nf3', lang), true));
    document.getElementById('playbackVoice').addEventListener('change', event =>
        saveAndNotify('voices', {...settings.voices, [language]: event.target.value}));
    document.getElementById('voiceLanguage').addEventListener('change', event =>
        saveAndNotify('language', event.target.value));
    const autoConfirm = document.getElementById('settingsAutoConfirm');
    const enableTTS = document.getElementById('settingsEnableTTS');
    const enableVoice = document.getElementById('settingsEnableVoice');
    const autoNextPuzzle = document.getElementById('settingsAutoNextPuzzle');
    const microphoneSelect = document.getElementById('microphoneSelect');

    autoConfirm.addEventListener('change', () => saveAndNotify('autoConfirm', autoConfirm.checked));
    enableTTS.addEventListener('change', () => saveAndNotify('enableTTS', enableTTS.checked));
    enableVoice.addEventListener('change', () => saveAndNotify('enableVoice', enableVoice.checked));
    autoNextPuzzle.addEventListener('change', () => saveAndNotify('autoNextPuzzle', autoNextPuzzle.checked));
    
    if (microphoneSelect) {
        microphoneSelect.addEventListener('change', () => {
            const selectedId = microphoneSelect.value;
            console.log('🎤 User selected microphone:', selectedId, '(' + microphoneSelect.options[microphoneSelect.selectedIndex].text + ')');
            saveAndNotify('selectedMicrophoneId', selectedId);
        });
    } else {
        console.warn('⚠️ microphoneSelect element not found in bindSettingsCheckboxes');
    }
}

// content.js
function saveAndNotify(key, value) {
    // 1. Instantly update local memory so the UI feels snappy
    settings[key] = value;

    // 2. Dispatch a CustomEvent to let bridge.js save it into actual extension storage
    window.dispatchEvent(new CustomEvent('SAVE_CHESS_SETTING', {
        detail: { key: key, value: value }
    }));

    // The release downloader validates the saved language. Wait for the
    // storage change relay before starting a new model on this device.
    if (key === 'language' && onDemand) return;

    // 3. Fire your existing handler to immediately toggle UI states (like HUD visibility)
    window.dispatchEvent(new CustomEvent('CHESS_VOICE_SETTINGS', {
        detail: { [key]: value }
    }));
}

function renderModelStatus() {
    for (const id of ['hudModelProgress','settingsModelProgress']) {
        const bar = document.getElementById(id);
        if (!bar) continue;
        bar.hidden = modelProgress?.received == null;
        bar.setAttribute('aria-label', lang.download);
        if (modelProgress?.total) {
            bar.max = modelProgress.total;
            bar.value = modelProgress.received;
        } else {
            bar.removeAttribute('value');
        }
    }
    const label = document.getElementById('settingsModelStatus');
    if (!label) return;
    label.textContent = modelStatus;
    label.style.color = modelProgress?.failed ? '#ff938b' : '#a9d879';
    document.getElementById('retryModel').hidden = !modelProgress?.failed;
}

function updateModelStatus(status, progress = null) {
    modelProgress = progress;
    modelStatus = status;
    if (progress?.total) {
        const {received, total} = progress;
        const mb = bytes => (bytes / 1e6).toFixed(1);
        modelStatus = received === total ? lang.verify :
            `${status} ${Math.floor(received * 100 / total)}% · ${mb(received)} / ${mb(total)} MB`;
    }
    renderModelStatus();

    // Keep progress visible when the settings panel is closed.
    if (progress?.received != null) {
        clearTimeout(noticeTimer);
        downloadNotice?.remove();
        updateHUD(modelStatus, 'parsing');
    } else if (progress?.complete) {
        updateHUD(status, 'parsing');
        downloadNotice = document.createElement('div');
        downloadNotice.setAttribute('role', 'status');
        downloadNotice.textContent = '✓ ' + lang.name + ' · ' + lang.complete;
        Object.assign(downloadNotice.style, {
            position:'fixed', bottom:'24px', left:'50%', transform:'translateX(-50%)',
            zIndex:'2147483647', padding:'12px 20px', borderRadius:'10px', pointerEvents:'none',
            background:'#262421', color:'#bde88c', fontSize:'15px', boxShadow:'0 4px 20px #0006'
        });
        document.body.appendChild(downloadNotice);
        noticeTimer = setTimeout(() => downloadNotice.remove(), 5000);
    } else if (progress?.failed) {
        updateHUD(status, 'error');
    }
}

// Create settings button/icon in HUD area
function addSettingsButton() {
    const btn = document.createElement('button');
    btn.id = 'chess-voice-settings-btn';
    btn.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" data-glyph="utility-cogwheel" aria-hidden="true" viewBox="0 0 24 24"><path fill="#73a045" d="M9.57,20.53 l-1.17,1.27 c-0.37,0.4,-0.67,0.43,-1.13,0.17 l-1.53,-0.87 c-0.47,-0.27,-0.57,-0.57,-0.43,-1.07 l0.53,-1.67 c0.13,-0.5,0.1,-0.87,-0.17,-1.33 l-1.17,-2.07 c-0.27,-0.47,-0.57,-0.67,-1.07,-0.8 l-1.73,-0.4 c-0.5,-0.13,-0.7,-0.37,-0.7,-0.9 l0,-1.77 c0,-0.5,0.2,-0.73,0.7,-0.87 l1.73,-0.4 c0.5,-0.13,0.8,-0.33,1.07,-0.8 l1.17,-2.07 c0.27,-0.47,0.3,-0.83,0.17,-1.33 l-0.53,-1.67 c-0.13,-0.5,-0.03,-0.8,0.43,-1.07 l1.53,-0.87 c0.47,-0.27,0.77,-0.23,1.13,0.17 l1.17,1.27 c0.37,0.4,0.7,0.53,1.23,0.53 l2.43,0 c0.5,0,0.83,-0.13,1.2,-0.53 l1.17,-1.27 c0.37,-0.4,0.67,-0.43,1.13,-0.17 l1.53,0.87 c0.47,0.27,0.57,0.57,0.43,1.07 l-0.53,1.67 c-0.13,0.5,-0.1,0.87,0.17,1.33 l1.17,2.07 c0.27,0.47,0.57,0.67,1.07,0.8 l1.73,0.4 c0.5,0.13,0.7,0.37,0.7,0.87 l0,1.77 c0,0.53,-0.2,0.77,-0.7,0.9 l-1.73,0.4 c-0.5,0.13,-0.8,0.33,-1.07,0.8 l-1.17,2.07 c-0.27,0.47,-0.3,0.83,-0.17,1.33 l0.53,1.67 c0.13,0.5,0.03,0.8,-0.43,1.07 l-1.53,0.87 c-0.47,0.27,-0.77,0.23,-1.13,-0.17 l-1.17,-1.27 c-0.37,-0.4,-0.7,-0.53,-1.2,-0.53 l-2.43,0 c-0.53,0,-0.87,0.13,-1.23,0.53 Z M12.03,15.5 c1.9,0,3.5,-1.57,3.5,-3.53 c0,-1.9,-1.6,-3.47,-3.5,-3.47 c-1.93,0,-3.5,1.57,-3.5,3.47 c0,1.97,1.57,3.53,3.5,3.53 Z M12.03,15.5"></path></svg>';
    Object.assign(btn.style, {
        width: '25px',
        height: '25px',
        borderRadius: '50%',
        border: 'none',
        color: '#262421',
        fontSize: '15px',
        cursor: 'pointer',
        transition: 'all 0.1s',
        zIndex: '10001',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxSizing: 'border-box',
        background: '#101010'
    });

    btn.addEventListener('mouseover', () => btn.style.transform = 'scale(.9)');
    btn.addEventListener('mouseout', () => btn.style.transform = 'scale(1)');
    btn.addEventListener('click', toggleSettingsPopup);

    const voiceHud = document.querySelector('#chess-voice-hud');

    if (voiceHud) {
        voiceHud.appendChild(btn);
    }
}

// Keyboard shortcut: Alt + S to toggle settings
document.addEventListener('keydown', (e) => {
    if ((e.altKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        toggleSettingsPopup();
    }
});

// Add settings button when page loads
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', addSettingsButton);
} else {
    addSettingsButton();
}
}
