// Extension origin only. Never accept a URL or checksum from the web page.
const models = {
    'fr-0.22': [42233323, 'cabf6180e177eb9b3a9a9d43a437bd5e549f3a7d09525e5d69a3fed787be12ad'],
    'de-0.15': [46499967, 'b7e53c90b1f0a38456f4cd62b366ecd58803cd97cd42b06438e2c131713d5e43'],
    'es-0.42': [39817833, '09b239888f633ef2f0b4e09736e3d9936acfd810bc65d53fad45261762c6511f'],
    'pt-0.3': [32453112, '6e1ce909032e1afa7a88e68a3d628ecafff302bdf195befab308826c395e93b7']
};

async function downloadModel(id, progress = () => {}) {
    if (!Object.hasOwn(models, id)) throw new Error('Unsupported model');
    const [size, hash] = models[id];
    const response = await fetch('https://alphacephei.com/vosk/models/vosk-model-small-' + id + '.zip', {
        credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
        signal: AbortSignal.timeout(300000)
    });
    if (!response.ok) throw new Error('Download failed (HTTP ' + response.status + ')');
    const reader = response.body.getReader();
    const buffer = new Uint8Array(size);
    let received = 0, lastPercent = -1;
    while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        if (received + value.length > size) {
            await reader.cancel();
            throw new Error('Unexpected model size');
        }
        buffer.set(value, received);
        received += value.length;
        const percent = Math.floor(received * 100 / size);
        if (percent !== lastPercent) {
            progress({type:'progress', received, total:size});
            lastPercent = percent;
        }
    }
    if (received !== size) throw new Error('Incomplete model (' + received + '/' + size + ' bytes)');
    const bytes = buffer.buffer;
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    if (Array.from(digest, b => b.toString(16).padStart(2, '0')).join('') !== hash) {
        throw new Error('Model checksum mismatch');
    }
    return bytes;
}

window.addEventListener('message', async event => {
    if (event.origin !== 'https://www.chess.com' || event.source !== parent || !event.ports[0]) return;
    const port = event.ports[0];
    try {
        const {language, model} = event.data;
        // Only a language selected in extension settings may initiate a download.
        const saved = await chrome.storage.sync.get('language');
        if (saved.language !== language || model.split('-')[0] !== language) throw new Error('Inactive model');
        const bytes = await downloadModel(model, update => port.postMessage(update));
        port.postMessage(bytes, [bytes]);
    } catch (error) {
        console.error('VocalChess model download:', error);
        port.postMessage({error:error.message || 'Download failed'});
    } finally {
        port.close();
    }
});
