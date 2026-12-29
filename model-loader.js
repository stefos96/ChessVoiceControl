// Vosk's native createModel only listens for "load". Keep the underlying
// worker error and release resources on failure or a language change.
function loadChessModel(path, basePath, language, lang, report, signal) {
    return new Promise((resolve, reject) => {
        const model = new Vosk.Model(path);
        let frame, port, workerPort, finished = false;
        const timeout = setTimeout(() => fail('Model loading timed out'), 330000);
        function cleanup() {
            finished = true;
            clearTimeout(timeout);
            frame?.remove();
            port?.close();
            workerPort?.close();
            signal.removeEventListener('abort', fail);
            model.worker.removeEventListener('error', fail);
            model.removeEventListener('error', fail);
        }
        function fail(event) {
            if (finished) return;
            cleanup();
            model.worker.terminate();
            const reason = typeof event === 'string' ? event :
                event?.detail?.error || event?.message || event?.type || 'Unknown worker error';
            reject(new Error('Unable to load ' + lang.model + ' — ' + reason));
        }
        signal.addEventListener('abort', fail, {once:true});
        model.worker.addEventListener('error', fail);
        model.addEventListener('error', fail);
        model.on('load', event => {
            if (finished) return;
            if (!event.result) return fail(event.error);
            cleanup();
            resolve(model);
        });
        model.on('model-download', event => {
            if (finished) return;
            workerPort = event.port;
            if (!workerPort) return fail('Reload Chess.com to update the Vosk worker');
            report(lang.download, {received:0});
            const channel = new MessageChannel();
            port = channel.port1;
            port.onmessage = ({data}) => {
                if (finished) return;
                if (data?.error) return fail(data.error);
                if (data?.type === 'progress') return report(lang.download, data);
                if (!(data instanceof ArrayBuffer)) return fail('Invalid download response');
                report(lang.status.loading, {complete:true});
                workerPort.postMessage(data, [data]);
            };
            frame = document.createElement('iframe');
            frame.hidden = true;
            frame.src = basePath + 'model-download.html';
            frame.onerror = () => fail('Could not open the model downloader');
            frame.onload = () => {
                if (finished) return;
                frame.contentWindow.postMessage({language, model:lang.model}, basePath.replace(/\/$/, ''), [channel.port2]);
            };
            document.body.appendChild(frame);
        });
    });
}
