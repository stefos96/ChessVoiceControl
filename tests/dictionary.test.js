const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const definitions = fs.readFileSync(require.resolve('../languages.js'), 'utf8');
const source = fs.readFileSync(require.resolve('../content.js'), 'utf8');
const dispatcher = source.slice(source.indexOf('function requestTakeback'), source.indexOf('async function initVosk'));
const api = {};
vm.runInNewContext(definitions, api);
const languages = api.vocalChessLanguages();
const {en} = languages;
const parse = text => api.parseVoiceMove(text, en);
const squares = [...'abcdefgh'].flatMap(file => [...'12345678'].map(rank => file + rank));

test('English recognition vocabulary excludes parser repairs and arbitrary words', () => {
    const words = new Set(api.voiceGrammar(en).join(' ').split(' '));
    for (const word of ['hi','the','night','tower',...Object.keys(en.sounds)]) assert.ok(!words.has(word), word);
    for (const word of [...'abcdefgh', ...Object.values(en.pieces), ...en.ranks.split(' '),
        'yes','no','cancel','confirm','castle','side','promote','take','back','[unk]']) {
        assert.ok(words.has(word), word);
    }
});

test('stable English substitutions across files and ranks', () => {
    const files = ['a alpha','b bravo bee be','c charlie see sea','d delta day do','e echo','f foxtrot','g golf','h hotel eight ate'];
    const ranks = ['one won','two too to','three tree','four for','five','six sex','seven','eight ate'];
    for (const [i, file] of files.entries()) for (const [j, rank] of ranks.entries()) {
        for (const f of file.split(' ')) for (const r of rank.split(' ')) {
            const text = 'night ' + f + ' ' + r;
            const move = parse(text);
            assert.equal(move?.piece, 'n', text);
            assert.equal(move.targetSquare, 'abcdefgh'[i] + (j + 1), text);
        }
    }
    assert.equal(parse('tower hotel won').piece, 'r');
    assert.equal(parse('horse bee one').piece, 'n');
    assert.equal(parse('a pawn takes bee four').fromFile, 'a');
    assert.equal(parse('knight b to to d four').fromSquare, 'b2');
    assert.equal(parse('move the night to the square bee tree').targetSquare, 'b3');
});

test('reported transcript selects only the legal b1 knight and never displays the raw transcript', () => {
    const moved = [], hud = [];
    let legal = ['f3','b1'].map(from => ({piece:'n', from, to:'d2'}));
    const context = {
        lang:en, settings:{enableVoice:true}, pendingMove:null, isAwaitingConfirmation:false,
        speak() {}, updateHUD(text) { hud.push(text); },
        chessGame:{getLegalMoves:()=>legal, move:m=>moved.push(m.from + m.to), moveForward() {}}
    };
    vm.runInNewContext(definitions + '\n' + dispatcher, context);
    const say = context.handleVoiceCommand;
    for (const noise of ['night','hi','bee','[unk]','knight b one [unk] two']) say(noise);
    assert.deepEqual(hud, []);
    say('night bee one the two');
    assert.equal(context.pendingMove.from, 'b1');
    assert.match(hud.at(-1), /knight from B one to D two/i);
    say('hi');
    assert.deepEqual(moved, []);
    say('yes');
    assert.deepEqual(moved, ['b1d2']);
    legal = legal.slice(0,1);
    context.settings.autoConfirm = true;
    say('night bee one the two');
    assert.deepEqual(moved, ['b1d2']);
    assert.equal(hud.at(-1), en.illegal);
});

test('incomplete or conflicting English commands cannot become moves', () => {
    for (const text of ['night','hi','bee','knight from b one','rook e4 f','knight e4 f3 d2',
        'knight queen e4','promote a eight king','promote b eight rook queen','hi e four',
        '[unk] e4','e four [unk]','night bee one the two extra']) assert.equal(parse(text), null, text);
});

for (const [id, lang] of Object.entries(languages)) {
    test(id + ' every piece, source and destination, including captures', () => {
        for (const [piece, name] of Object.entries(lang.pieces)) {
            for (const to of squares) {
                const target = api.spokenSquare(to,lang);
                for (const command of [name + ' ' + target, name + ' ' + lang.takes + ' ' + target]) {
                    const move = api.parseVoiceMove(command, lang);
                    assert.equal(move?.piece, piece, command);
                    assert.equal(move.targetSquare, to, command);
                    assert.equal(move.fromSquare, null, command);
                    assert.equal(move.fromFile, '', command);
                    assert.equal(move.promotion, null, command);
                }
                for (const from of squares) {
                    if (from === to) continue;
                    const command = api.sourceCommand(piece,from,to,lang);
                    const move = api.parseVoiceMove(command,lang);
                    assert.equal(move?.piece,piece,command);
                    assert.equal(move.fromSquare,from,command);
                    assert.equal(move.targetSquare,to,command);
                    assert.equal(move.promotion,null,command);
                }
            }
        }
        for (const to of squares) {
            assert.equal(api.parseVoiceMove(api.spokenSquare(to,lang),lang).piece, 'p');
            if (!'18'.includes(to[1])) continue;
            for (const p of ['q','r','b','n',null]) {
                const command = [lang.promote[0], api.spokenSquare(to,lang), lang.pieces[p]].join(' ');
                const move = api.parseVoiceMove(command,lang);
                assert.equal(move?.piece,'p',command);
                assert.equal(move.promotion,p || 'q',command);
                assert.equal(move.targetSquare,to,command);
            }
        }
    });
}

test('English commands match only supplied legal moves, including special cases', () => {
    const moves = [];
    let legal = [];
    const context = {
        lang: en, settings: {enableVoice:true, autoConfirm:true},
        pendingMove:null, isAwaitingConfirmation:false, speak() {}, updateHUD() {},
        chessGame: {getLegalMoves: () => legal, move: move => moves.push(move.san), moveForward() {}}
    };
    vm.runInNewContext(definitions + '\n' + dispatcher, context);
    const say = context.handleVoiceCommand;
    legal = [{piece:'p', from:'e5', to:'d6', san:'exd6'}, {piece:'p', from:'c5', to:'d6', san:'cxd6'}];
    say('pawn takes d six');
    say('e pawn takes d five');
    assert.deepEqual(moves, []);
    say('e pawn takes day six');
    say('see five capture delta six');
    assert.deepEqual(moves, ['exd6','cxd6']);

    legal = [{piece:'r',from:'a1',to:'a4',san:'R1a4'}, {piece:'r',from:'a8',to:'a4',san:'R8a4'}];
    say('tower a four');
    assert.equal(moves.length, 2);
    say('rook from alpha eight to alpha four');
    assert.equal(moves.at(-1), 'R8a4');

    legal = [{san:'O-O+'}, {san:'O-O-O'}];
    for (const phrase of en.short) {
        const count = moves.length;
        say(phrase);
        assert.equal(moves.length, count + 1, phrase);
        assert.equal(moves.at(-1), 'O-O+', phrase);
    }
    for (const phrase of en.long) {
        const count = moves.length;
        say(phrase);
        assert.equal(moves.length, count + 1, phrase);
        assert.equal(moves.at(-1), 'O-O-O', phrase);
    }

    legal = [...'qrbn'].map(promotion => ({piece:'p',from:'b7',to:'a8',promotion,san:'bxa8='+promotion.toUpperCase()}));
    for (const [word,code] of [['queen','Q'],['tower','R'],['bishop','B'],['night','N'],['','Q']]) {
        const count = moves.length;
        say('promote bee seven takes a eight ' + word);
        assert.equal(moves.length, count + 1);
        assert.equal(moves.at(-1), 'bxa8=' + code);
    }

    legal = [{piece:'n',from:'b1',to:'d2',san:'Nd2'}];
    context.settings.autoConfirm = false;
    for (const answer of [...en.no,...en.yes]) {
        const count = moves.length;
        say('night bee one the two');
        say('yes no');
        assert.equal(moves.length, count);
        say(answer);
        assert.equal(moves.length, count + Number(en.yes.includes(answer)));
        assert.equal(context.pendingMove, null);
        assert.equal(context.isAwaitingConfirmation, false);
    }
});

test('file before piece uses the file, never rank two, for the stable help shorthand', () => {
    for (const [file, word] of Object.entries({a:'alpha', b:'bee', c:'sea', d:'day', e:'echo', f:'foxtrot', g:'golf', h:'eight'})) {
        for (const separator of ['to','too','two','takes']) {
            const move = parse(word + ' rook ' + separator + ' g one');
            assert.equal(move.fromFile, file);
            assert.equal(move.fromSquare, null);
            assert.equal(move.targetSquare, 'g1');
        }
    }
    assert.equal(parse('rook h two to g two').fromSquare, 'h2');
    assert.equal(parse('rook h to to g two').fromSquare, 'h2');
    assert.equal(parse('rook h to').targetSquare, 'h2');
});
