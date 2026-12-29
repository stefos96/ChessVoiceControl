const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../content.js'), 'utf8');
const definitions = fs.readFileSync(require.resolve('../languages.js'), 'utf8');
const script = new vm.Script(definitions + '\n' +
    source.slice(source.indexOf('function requestTakeback'), source.indexOf('async function initVosk')));

// Independent expectations: a typo in the production dictionary must fail these tests.
const cases = {
    en: ['pawn knight bishop rook queen king', 'one two three four five six seven eight', 'from', 'to', 'promote'],
    fr: ['pion cavalier fou tour dame roi', 'un deux trois quatre cinq six sept huit', 'de', 'en', 'promotion'],
    de: ['Bauer Springer Läufer Turm Dame König', 'eins zwei drei vier fünf sechs sieben acht', 'von', 'nach', 'Umwandlung'],
    es: ['peón caballo alfil torre dama rey', 'uno dos tres cuatro cinco seis siete ocho', 'de', 'a', 'coronar'],
    pt: ['peão cavalo bispo torre dama rei', 'um dois três quatro cinco seis sete oito', 'de', 'para', 'promoção']
};
const files = 'abcdefgh';
const pieces = 'pnbrqk';
const squares = [...files].flatMap(file => [...'12345678'].map(rank => file + rank));

function game(id) {
    const state = {
        legal: [], played: [], feedback: [], speech: [], advances: 0,
        settings: {enableVoice:true, autoConfirm:false}, pendingMove:null, isAwaitingConfirmation:false,
        speak(text) { state.speech.push(text); },
        updateHUD(text) { state.feedback.push(text); },
        chessGame: {
            getLegalMoves: () => state.legal,
            move(move) { state.played.push(move); },
            moveForward() { state.advances++; }
        }
    };
    script.runInNewContext(state);
    state.lang = state.vocalChessLanguages()[id];
    return state;
}

// Mock only the legal-move list supplied by Chess.com. Use adjacent origins for
// sliders so pieces cannot block one another. Knights can have eight origins.
// For pawns use captures, switching sides to cover both back ranks.
function origins(piece, to) {
    const x = files.indexOf(to[0]), y = Number(to[1]);
    return squares.filter(from => {
        const dx = Math.abs(files.indexOf(from[0]) - x);
        const dy = Math.abs(Number(from[1]) - y);
        switch (piece) {
            case 'p': return dx === 1 && Number(from[1]) === (y < 5 ? y + 1 : y - 1);
            case 'n': return dx * dy === 2;
            case 'b': return dx === 1 && dy === 1;
            case 'r': return dx + dy === 1;
            case 'q': return Math.max(dx,dy) === 1;
            case 'k': return dy === 0 && files.indexOf(from[0]) === (x ? x - 1 : 1);
        }
    });
}

function expectMove(g, phrase, expected) {
    const count = g.played.length;
    g.handleVoiceCommand(phrase);
    if (!g.settings.autoConfirm) {
        assert.equal(g.played.length, count, phrase);
        assert.equal(g.isAwaitingConfirmation, true, phrase);
        assert.equal(g.pendingMove, expected, phrase);
        g.handleVoiceCommand(g.lang.yes[0]);
    }
    assert.equal(g.played.length, count + 1, phrase);
    assert.deepEqual({...g.played.at(-1)}, {...expected, userGenerated:true}, phrase);
    assert.equal(g.advances, count + 1, phrase);
}

for (const [id, [names, ranks, fromWord, toWord, promote]] of Object.entries(cases)) {
    const name = code => names.split(' ')[pieces.indexOf(code)];
    const say = square => square[0].toUpperCase() + ' ' + ranks.split(' ')[Number(square[1]) - 1];

    for (const piece of pieces) {
        test(id + ' ' + name(piece) + ' selects the exact origin on all 64 destinations', () => {
            const g = game(id);
            for (const to of squares) {
                const sources = origins(piece, to);
                assert.ok(sources.length, to);
                const promoting = piece === 'p' && '18'.includes(to[1]);
                const choices = promoting ? [...'qrbn'] : [null];
                const moves = sources.flatMap(from => choices.map(promotion =>
                    promotion ? {piece, from, to, promotion} : {piece, from, to}));
                for (const promotion of choices) {
                    const prefix = promoting ? promote : name(piece);
                    const suffix = say(to) + (promotion ? ' ' + name(promotion) : '');
                    const short = prefix + ' ' + suffix;
                    const candidates = moves.filter(m => (m.promotion || null) === promotion);
                    const command = m => [prefix, fromWord, say(m.from), toWord, suffix].join(' ');
                    // Include distractors with the same target or the same piece.
                    const distractors = [
                        {piece:piece === 'n' ? 'r' : 'n', from:origins(piece === 'n' ? 'r' : 'n',to)[0], to},
                        {piece, from:to, to:sources[0]}
                    ];
                    for (const auto of [false,true]) {
                        g.settings.autoConfirm = auto;
                        g.legal = [...distractors, ...moves];
                        if (auto) g.legal.reverse();
                        if (candidates.length > 1) {
                            const count = g.played.length;
                            g.handleVoiceCommand(short);
                            assert.equal(g.played.length, count, short);
                            assert.equal(g.isAwaitingConfirmation, false, short);
                            const offered = g.feedback.at(-1).split(' / ');
                            assert.equal(offered.length, candidates.length, short);
                            for (const option of offered) assert.ok(g.speech.at(-1).includes(option), option);
                            // Players must be able to repeat every suggested command verbatim.
                            for (const m of candidates) {
                                const option = offered.find(text => text.includes(' ' + say(m.from) + ' '));
                                assert.ok(option, command(m));
                                expectMove(g, option, m);
                            }
                        } else {
                            expectMove(g, short, candidates[0]);
                        }
                        for (const m of candidates) expectMove(g, command(m), m);
                    }
                }
            }
        });
    }
}

test('file hints narrow the choices without guessing between knights on the same file', () => {
    const g = game('en');
    g.settings.autoConfirm = true;
    g.legal = ['b3','b5','f3'].map(from => ({piece:'n', from, to:'d4'}));
    for (const phrase of ['knight d four','bee knight to day four','knight from b four to d four','yes']) {
        g.handleVoiceCommand(phrase);
        assert.equal(g.played.length, 0, phrase);
        assert.equal(g.isAwaitingConfirmation, false, phrase);
    }
    assert.equal(g.feedback[0].split(' / ').length, 3);
    assert.equal(g.feedback[1].split(' / ').length, 2);
    assert.doesNotMatch(g.feedback[1], /F three/);
    expectMove(g, 'night bee tree day for', g.legal[0]);
    expectMove(g, 'night bee five to day four', g.legal[1]);
    expectMove(g, 'F knight to D four', g.legal[2]);
});

test('same-file rooks on H1 and H8 require the rank, even with repeated eight sounds', () => {
    const g = game('en');
    g.legal = ['h8','h1'].map(from => ({piece:'r',from,to:'h2'}));
    g.handleVoiceCommand('eight rook to h two');
    assert.equal(g.pendingMove, null);
    assert.equal(g.feedback.at(-1).split(' / ').length, 2);
    expectMove(g, 'rook eight eight to eight two', g.legal[0]);
    expectMove(g, 'rook hotel won to hotel too', g.legal[1]);
});

test('A/E, B/D, C/G and A8/H8 are never interchangeable, even with only one legal destination', () => {
    for (const [left, right] of [['a4','e4'],['a5','e5'],['b2','d2'],['c6','g6'],['a8','h8']]) {
        for (const [allowed, forbidden] of [[left,right],[right,left]]) {
            const g = game('en');
            g.settings.autoConfirm = true;
            const from = origins('q', allowed)[0];
            g.legal = [{piece:'q',from,to:allowed}];
            g.handleVoiceCommand('queen ' + forbidden);
            assert.equal(g.played.length, 0, forbidden);
            expectMove(g, 'queen ' + allowed, g.legal[0]);
        }
    }
});

test('a pinned or blocked alternative must never replace a requested source', () => {
    const g = game('en');
    // White king e1, knights e2 and b1, black rook e8. The e2 knight is pinned.
    g.legal = [{piece:'n',from:'b1',to:'c3'}];
    g.handleVoiceCommand('knight from e two to c three');
    assert.equal(g.pendingMove, null);
    assert.equal(g.feedback.at(-1), g.lang.illegal);
    expectMove(g, 'knight c three', g.legal[0]);
    // The rook on a3 blocks the one on a1.
    g.legal = [{piece:'r',from:'a3',to:'a8'}];
    g.handleVoiceCommand('rook a one a eight');
    assert.equal(g.pendingMove, null);
    expectMove(g, 'rook a three a eight', g.legal[0]);
});
