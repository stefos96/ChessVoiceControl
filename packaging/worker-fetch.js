// Called only on Vosk cache misses. Reply on a dedicated port so the native
// Vosk command listener never sees download data as an unknown command.
function fetchChessModel(url) {
    if (url.endsWith('/vosk-model-small-en-us-0.15.zip')) return fetch(url);
    return new Promise((resolve, reject) => {
        const {port1, port2} = new MessageChannel();
        port1.onmessage = ({data}) => {
            port1.close();
            if (!(data instanceof ArrayBuffer)) return reject(new Error('Invalid model data'));
            resolve(new Response(data, {headers:{'Content-Length':String(data.byteLength)}}));
        };
        self.postMessage({event:'model-download', port:port2}, [port2]);
    });
}
