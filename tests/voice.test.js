const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync(require.resolve('../content.js'), 'utf8');

test('English prefers Google US English, respects natural alternatives and skips generic voices', () => {
    const voices = [{name: 'Natural', lang: 'fr-FR', voiceURI: 'fr'},
        {name: 'Microsoft UK (Natural)', lang: 'en-GB', voiceURI: 'uk'}];
    let spoken;
    const context = {
        language: 'en',
        synth: {getVoices: () => voices, addEventListener() {}, speak(u) { spoken = u; }},
        document: {getElementById() {}}, settings: {enableTTS: true},
        SpeechSynthesisUtterance: class {}
    };
    vm.runInNewContext(require('node:fs').readFileSync(require.resolve('../languages.js'), 'utf8') +
        ';var lang = vocalChessLanguages().en;', context);
    vm.runInNewContext(source.slice(source.indexOf('function loadBestVoice'), source.indexOf('// 2. BOARD LOGIC')), context);
    context.speak('test');
    assert.equal(spoken.voice, voices[1]);
    voices.push({name: 'Google US English', lang: 'en-US', voiceURI: 'us'});
    context.loadBestVoice();
    context.speak('test');
    assert.equal(spoken.voice, voices[2]);
    context.settings.voices = {en: 'uk'};
    context.loadBestVoice();
    context.speak('test');
    assert.equal(spoken.lang, 'en-GB');
    voices.splice(1, 2, {name:'Microsoft David Desktop', lang:'en-US', voiceURI:'uk'});
    spoken = null;
    context.loadBestVoice();
    context.speak('test');
    assert.equal(spoken, null);
    voices.length = 0;
    context.loadBestVoice();
    context.speak('test');
    assert.equal(spoken, null);
});

async function start(id, error, enabled = true) {
    const script = {};
    const result = {};
    const context = {
        language: 'en',
        generation: 0, settings: {enableVoice: enabled, selectedMicrophoneId: id},
        document: {getElementById() {}, documentElement: {getAttribute: () => '/'}, createElement: () => script,
            head: {appendChild() {}}},
        Vosk: {createModel: async () => ({terminate() {}, KaldiRecognizer: class { on() {} }})},
        navigator: {mediaDevices: {getUserMedia({audio}) {
            result.audio = audio;
            if (error) throw {name: error};
            return {getTracks: () => []};
        }}},
        window: {AudioContext: class {
            createMediaStreamSource() { return {connect() {}}; }
            createScriptProcessor() { return {connect() {}}; }
        }},
        voskStream: null, voskAudioContext: null, activeModel: null, loadingModel: null,
        updateHUD() {}, speak() {}, updateModelStatus(status) { result.status = status; }
    };
    vm.runInNewContext(require('node:fs').readFileSync(require.resolve('../languages.js'), 'utf8') +
        ';var lang = vocalChessLanguages().en;', context);
    vm.runInNewContext(source.slice(source.indexOf('async function initVosk'), source.indexOf('// Helper for detecting')), context);
    await context.initVosk();
    await script.onload?.();
    return result;
}

test('first run uses default input and disabled control skips capture', async () => {
    const result = await start('');
    assert.equal(result.audio.autoGainControl, true);
    assert.equal(result.audio.deviceId, undefined);
    assert.equal(result.status, 'Ready');
    assert.deepEqual(await start('', null, false), {status: 'Disabled'});
});

test('distinguish unavailable saved input from blocked permission', async () => {
    const result = await start('saved', 'OverconstrainedError');
    assert.equal(result.audio.deviceId.exact, 'saved');
    assert.match(result.status, /unavailable/);
    assert.match((await start('', 'NotAllowedError')).status, /Allow microphone/);
});
