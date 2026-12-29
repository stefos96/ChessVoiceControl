const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync(require.resolve('../content.js'), 'utf8');

function run(pathname, phrase, {disabled = false, enabled = true, label = 'Undo'} = {}) {
    let clicks = 0;
    const button = {
        getAttribute: name => name === 'aria-label' ? label : null,
        getClientRects: () => [{}],
        matches: () => disabled,
        click: () => clicks++
    };
    const context = {
        language: 'en',
        window: {location: {pathname}},
        document: {querySelectorAll: () => [button, {...button}]},
        settings: {enableVoice: enabled},
        updateHUD() {},
        pendingMove: {}, isAwaitingConfirmation: true, phrase
    };
    // Exercise the real dispatcher without starting the browser microphone.
    vm.runInNewContext(require('node:fs').readFileSync(require.resolve('../languages.js'), 'utf8') +
        ';var lang = vocalChessLanguages().en;', context);
    vm.runInNewContext(source.slice(source.indexOf('function updateBoard()'),
        source.indexOf('async function initVosk')) + '\nhandleVoiceCommand(phrase)', context);
    assert.equal(context.isAwaitingConfirmation, clicks === 0);
    if (clicks) assert.equal(context.pendingMove, null);
    return clicks;
}

test('bot takeback clicks once and clears pending confirmation', () => {
    assert.equal(run('/play/computer', 'takeback'), 1);
    assert.equal(run('/en/play/computer/', ' Take Back '), 1);
});
test('ignore human games and puzzles even with an Undo button', () => {
    for (const path of ['/game/live/123', '/game/daily/123', '/puzzles/', '/play/online'])
        assert.equal(run(path, 'takeback'), 0);
});
test('respect disabled controls, voice settings and exact command', () => {
    for (const options of [{disabled: true}, {enabled: false}, {label: 'Previous Move'}, {label: 'Take Back'}])
        assert.equal(run('/play/computer', 'takeback', options), 0);
    assert.equal(run('/play/computer', 'take back rook'), 0);
});
