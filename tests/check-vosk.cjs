const fs = require('node:fs');
const vm = require('node:vm');
const modelPath = require('./model-path.cjs');
// Exercise the bundled WebAssembly engine without a browser or microphone.
// The worker is embedded as base64 in vosk-browser 0.0.8.
const worker = Buffer.from(fs.readFileSync('lib/vosk.js','utf8').split('"').find(l=>l.length>100000),'base64').toString();
const load = vm.runInNewContext(worker.replace('new RecognizerWorker();','exports.load = LoadVosk;')+';worker_code.load', {
    console, WebAssembly, TextDecoder, TextEncoder, atob, URL, performance, setTimeout, clearTimeout,
    location:{href:"http://localhost/"}, self:{location:{href:'blob:http://localhost/'}}, importScripts(){}, fetch
});
const {languages,voiceGrammar,parseVoiceMove} = vm.runInNewContext(fs.readFileSync('languages.js','utf8')+';({languages:vocalChessLanguages(),voiceGrammar,parseVoiceMove})');
async function check(id) {
    const lang = languages[id];
    if (process.argv.includes('--speech') && id !== 'en') return;
    const archive = modelPath(id, 'vosk-model-small-' + lang.model + '.zip');
    if (id !== 'en' && !fs.existsSync(archive)) {
        console.log(id, 'optional archive absent, skipping', archive);
        return;
    }
    const V = await load();
    // Populate Vosk's download cache so the actual extractor can open the local zip.
    V.FS.mkdir('/model');
    V.FS.writeFile('/model/downloaded.tar.gz', fs.readFileSync(archive));
    V.FS.writeFile('/model/downloaded.ok','');
    await V.downloadAndExtract('', '/model');
    const model = new V.Model('/model');
    const recognizer = new V.Recognizer(model,16000,JSON.stringify(voiceGrammar(lang)));
    console.log(id, 'recognizer initialized');
    recognizer.delete();
    if (process.argv.includes('--speech')) checkSpeech(V, model, lang);
    model.delete();
}
async function main() {
    for (const id of Object.keys(languages)) await check(id);
}
main().catch(e => { console.error(e); process.exitCode = 1; });


// Optional Windows acoustic smoke test. No network, microphone or audio playback.
function checkSpeech(V, model, lang) {
    const samples = [
        ['knight B one D two','nb1d2'], ['knight from B one to D two','nb1d2'],
        ['knight F three','nf3'], ['knight F three to D two','nf3d2'],
        ['E four','pe4'], ['D four','pd4'], ['bishop C four','bc4'],
        ['rook H one to G one','rh1g1'], ['queen H five','qh5'], ['king E two','ke2'],
        ['promote A eight queen','pa8q'], ['castle king side','castle king side'],
        ['yes','yes'], ['no','no'], ['confirm','confirm'], ['cancel','cancel']
    ];
    // Independent English labels keep missing pieces and swapped ranks visible.
    const expectedPieces = {p:'pawn', n:'knight', b:'bishop', r:'rook', q:'queen', k:'king'};
    const expectedRanks = 'one two three four five six seven eight'.split(' ');
    for (const file of 'abcdefgh') {
        for (const [rank, number] of expectedRanks.entries()) {
            for (const [piece, name] of Object.entries(expectedPieces)) {
                samples.push([name + ' ' + file.toUpperCase() + ' ' + number, piece + file + (rank + 1)]);
            }
        }
    }
    // Each pair shares a destination. Score the exact source, not just the target.
    samples.push(
        ['rook from A one to A four','ra1a4'], ['rook from A eight to A four','ra8a4'],
        ['rook from A one to E one','ra1e1'], ['rook from H one to E one','rh1e1'],
        ['knight from B three to D four','nb3d4'], ['knight from B five to D four','nb5d4'],
        ['bishop from C one to E three','bc1e3'], ['bishop from G one to E three','bg1e3'],
        ['queen from A four to E four','qa4e4'], ['queen from E eight to E four','qe8e4'],
        ['pawn from C five to D six','pc5d6'], ['pawn from E five to D six','pe5d6']
    );
    const script = `
        Add-Type -AssemblyName System.Speech
        $voice = [System.Speech.Synthesis.SpeechSynthesizer]::new()
        $format = [System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(16000,16,1)
        foreach ($phrase in ($env:CHESS_SAMPLES | ConvertFrom-Json)) {
            $audio = [IO.MemoryStream]::new()
            $voice.SetOutputToAudioStream($audio,$format)
            $voice.Speak($phrase)
            [Convert]::ToBase64String($audio.ToArray())
            $audio.Dispose()
        }
        $voice.Dispose()`;
    const lines = require('node:child_process').execFileSync('pwsh',
        ['-NoProfile','-NonInteractive','-Command',script], {
            encoding:'utf8', maxBuffer:100e6,
            env:{...process.env,CHESS_SAMPLES:JSON.stringify(samples.map(([text]) => text))}
        }).trim().split(/\s+/);
    if (lines.length !== samples.length) throw new Error('Incomplete synthesized speech samples');
    const grammar = JSON.stringify(voiceGrammar(lang));
    for (const gain of process.argv.includes('--quiet-only') ? [0.1] : [1, 0.1]) {
        let passed = 0;
        samples.forEach(([phrase, expected], index) => {
            const audio = Buffer.from(lines[index], 'base64');
            const data = Float32Array.from(new Int16Array(audio.buffer, audio.byteOffset, audio.length/2), n => n * gain);
            const rec = new V.Recognizer(model,16000,grammar);
            const address = V._malloc(data.byteLength);
            V.HEAPF32.set(data, address / 4);
            rec.AcceptWaveform(address, data.length);
            const text = JSON.parse(rec.FinalResult()).text;
            V._free(address);
            rec.delete();
            const move = parseVoiceMove(text, lang);
            const actual = move ? [move.piece, move.fromSquare || move.fromFile, move.targetSquare, move.promotion].join('') : text;
            if (actual === expected) passed++;
            else console.log('Mismatch:', phrase, '=>', text, 'expected', expected, 'got', actual);
        });
        console.log('Gain', gain, passed, '/', samples.length);
        if (passed !== samples.length) process.exitCode = 1;
    }
}
