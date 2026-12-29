const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const definitions = fs.readFileSync(require.resolve('../languages.js'), 'utf8');
const source = fs.readFileSync(require.resolve('../content.js'), 'utf8');
const dispatcher = source.slice(source.indexOf('function requestTakeback'), source.indexOf('async function initVosk'));
const cases = {
    en: ['pawn knight bishop rook queen king', 'knight f three', 'castle king side', 'yes', 'no', 'promote a eight bishop'],
    fr: ['pion cavalier fou tour dame roi', 'cavalier en f trois', 'petit roque', 'oui', 'non', 'promotion a huit fou'],
    de: ['Bauer Springer Läufer Turm Dame König', 'springer nach f drei', 'kurze rochade', 'ja', 'nein', 'umwandlung a acht läufer'],
    es: ['peón caballo alfil torre dama rey', 'caballo a efe tres', 'enroque corto', 'sí', 'no', 'coronar a ocho alfil'],
    pt: ['peão cavalo bispo torre dama rei', 'cavalo para efe três', 'roque pequeno', 'sim', 'não', 'promoção a oito bispo']
};

for (const [language, [pieces, knight, castle, yes, no, promote]] of Object.entries(cases)) {
    test(language + ' vocabulary, spoken notation and confirmed moves', () => {
        const moves = [];
        const context = {
            language, settings: {enableVoice:true}, pendingMove:null, isAwaitingConfirmation:false,
            speak() {}, updateHUD() {},
            chessGame: {
                getLegalMoves: () => [{piece:'n', to:'f3', san:'Nf3'}, {san:'O-O+'}, {san:'O-O-O'},
                    {piece:'p', to:'a8', promotion:'b', san:'a8=B'}],
                move: m => moves.push(m.san), moveForward() {}
            }
        };
        vm.runInNewContext(definitions + '\nvar lang = vocalChessLanguages()[language];\n' + dispatcher, context);
        const {lang, handleVoiceCommand: say, parseVoiceMove: parse, translateMoveToSpeech: speak} = context;
        pieces.split(' ').forEach((word, i) => {
            assert.equal(parse(word + ' d4', lang).piece, 'pnbrqk'[i]);
            assert.ok(context.voiceGrammar(lang).includes(word.toLowerCase()));
        });
        assert.equal(parse(lang.pieces.r + ' h1 ' + lang.to + ' g1', lang).fromSquare, 'h1');
        assert.equal(parse('[unk] e4', lang), null);
        assert.equal(speak('Nxf3+', lang), [lang.pieces.n, lang.takes, 'F', lang.ranks.split(' ')[2] + ',', lang.check].join(' '));
        assert.equal(speak('O-O-O#', lang), lang.long[0] + ', ' + lang.mate);
        say(knight);
        assert.ok(context.isAwaitingConfirmation);
        say(no);
        assert.equal(context.pendingMove, null);
        assert.deepEqual(moves, []);
        for (const command of [knight, castle, lang.long[0], promote]) {
            say(command);
            say(yes);
        }
        assert.deepEqual(moves, ['Nf3','O-O+','O-O-O','a8=B']);
    });
}

test('language changes reload the model, discard pending moves and restore voices', () => {
    const listeners = {};
    const voices = ['en-US', 'fr-FR', 'fr-CA', 'de-DE'].map(lang => ({lang, name:'Microsoft (Natural)', voiceURI:lang}));
    const context = {
        window: {
            speechSynthesis: {getVoices: () => voices, cancel() {}, addEventListener() {}},
            addEventListener: (key, fn) => { listeners[key] = fn; },
            dispatchEvent() {}
        },
        document: {getElementById() {}},
        CustomEvent: class {}, setTimeout() {}, settingsPopupElement:null, modelStatus:'', modelProgress:null, downloadNotice:null,
        restarted: [], restartVosk() { context.restarted.push(vm.runInContext('lang.model', context)); }
    };
    vm.createContext(context);
    vm.runInContext(definitions + '\n' + source.slice(source.indexOf('const synth ='), source.indexOf('// 2. BOARD LOGIC')), context);
    const read = expression => vm.runInContext(expression, context);
    assert.equal(read('language'), 'en');
    read('boardReady = true; pendingMove = {}; isAwaitingConfirmation = true;');
    const change = detail => listeners.CHESS_VOICE_SETTINGS({detail});
    change({language:'fr', voices:{fr:'fr-CA'}});
    assert.equal(read('selectedVoice.lang'), 'fr-CA');
    assert.equal(read('pendingMove'), null);
    assert.equal(read('isAwaitingConfirmation'), false);
    change({language:'de'});
    assert.equal(read('selectedVoice.lang'), 'de-DE');
    change({language:'fr'});
    change({language:'fr'});
    change({language:'invalid'});
    assert.equal(read('selectedVoice.lang'), 'fr-CA');
    assert.deepEqual(context.restarted, ['fr-0.22','de-0.15','fr-0.22']);
});

for (const language of Object.keys(cases)) {
    test(language + ' resolves two legal knights with the exact help commands', () => {
        const moved = [];
        const context = {
            settings: {enableVoice:true}, pendingMove:null, isAwaitingConfirmation:false,
            speak(text) { context.audio = text; }, updateHUD(text) { context.hud = text; },
            chessGame: {
                getLegalMoves: () => ['b1','f3'].map(from => ({piece:'n', from, to:'d2'})),
                move: move => moved.push(move.from), moveForward() {}
            }
        };
        vm.runInNewContext(definitions + '\nvar lang = vocalChessLanguages().' + language + ';\n' + dispatcher, context);
        const {lang, handleVoiceCommand: say, sourceCommand} = context;
        say(lang.pieces.n + ' d2');
        assert.equal(context.pendingMove, null);
        assert.equal(context.isAwaitingConfirmation, false);
        const {hud, audio} = context;
        for (const from of ['b1','f3']) {
            const command = sourceCommand('n', from, 'd2', lang);
            assert.ok(hud.includes(command) && audio.includes(command));
            for (const word of command.toLowerCase().split(' ')) assert.ok(context.voiceGrammar(lang).includes(word), word);
            say(command);
            assert.equal(context.pendingMove.from, from);
            say(lang.yes[0]);
        }
        assert.deepEqual(moved, ['b1','f3']);
        if (language === 'en') {
            say('knight b one two d two');
            assert.equal(context.pendingMove.from, 'b1');
        }
    });
}
