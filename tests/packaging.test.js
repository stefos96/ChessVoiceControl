const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const test = require('node:test');
const modelPath = require('./model-path.cjs');
const read = file => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
const downloader = {window: {addEventListener() {}}, AbortSignal, crypto};
vm.runInNewContext(read('model-download.js'), downloader);
const languages = vm.runInNewContext(read('languages.js') + ';vocalChessLanguages()');

test('only allowlisted models pass size and digest checks', async () => {
    await assert.rejects(downloader.downloadModel('../unexpected'), /Unsupported/);
    downloader.fetch = async () => new Response('bad data');
    await assert.rejects(downloader.downloadModel('fr-0.22'), /Incomplete/);
    downloader.fetch = async () => new Response(new Uint8Array(42233323));
    await assert.rejects(downloader.downloadModel('fr-0.22'), /checksum/);
});

test('release worker extracts verified optional packs once and reuses the offline cache', async () => {
    const bundle = read('lib/vosk.js');
    const worker = Buffer.from(bundle.split('"').find(value => value.length > 100000), 'base64').toString();
    const self = new EventTarget();
    self.location = {href:'blob:https://www.chess.com/'};
    const load = vm.runInNewContext(worker.replace('new RecognizerWorker();','new RecognizerWorker(); exports.load = LoadVosk;') + ';worker_code.load', {
        console: {log(){},warn(){},error(){}}, Uint8Array, ArrayBuffer, MessageChannel, WebAssembly, TextDecoder, TextEncoder, atob, URL, performance, setTimeout, clearTimeout,
        location:self.location, self, importScripts(){}, Response,
        fetch: url => {
            if (url.startsWith('data:')) return fetch(url);
            assert.ok(url.endsWith('en-us-0.15.zip'));
            return new Response(fs.readFileSync(path.resolve(__dirname,'..','models',url.split('/').pop())));
        }
    });
    for (const [id, lang] of Object.entries(languages)) {
        const file = 'vosk-model-small-' + lang.model + '.zip';
        if (id !== 'en' && !fs.existsSync(modelPath(id, file))) continue;
        const V = await load();
        const url = 'chrome-extension://example/models/' + file;
        let requests = 0;
        downloader.fetch = async (target, options) => {
            assert.equal(target, 'https://alphacephei.com/vosk/models/' + file);
            assert.equal(options.credentials, 'omit');
            return new Response(fs.readFileSync(modelPath(id, file)));
        };
        self.postMessage = async message => {
            assert.equal(message.event, 'model-download');
            requests++;
            const updates = [];
            const bytes = await downloader.downloadModel(lang.model, update => updates.push(update));
            assert.equal(updates.at(-1).received, bytes.byteLength);
            assert.equal(updates.at(-1).total, bytes.byteLength);
            message.port.postMessage(bytes, [bytes]);
            message.port.close();
        };
        await V.downloadAndExtract(url, '/model');
        const model = new V.Model('/model');
        model.delete();
        await V.downloadAndExtract(url, '/model');
        assert.equal(requests, id === 'en' ? 0 : 1);
    }
});

test('model handoff sends only the selected pack and removes the iframe on cancellation', async () => {
    const base = 'chrome-extension://example/';
    let model, frame, removed, terminated;
    class Model extends EventTarget {
        constructor() {
            super();
            model = this;
            this.worker = new EventTarget();
            this.worker.terminate = () => { terminated = true; };
            this.worker.postMessage = () => assert.fail('Unexpected Vosk command');
        }
        on(key, handler) { this[key] = handler; }
    }
    const document = {
        createElement(tag) {
            assert.equal(tag, 'iframe');
            frame = {remove() {removed = true;}, contentWindow:{
                postMessage(payload, target, [port]) {
                    assert.equal(target, base.slice(0,-1));
                    assert.equal(payload.model, languages.fr.model);
                    assert.equal(payload.language, 'fr');
                    port.postMessage({type:'progress',received:4,total:8});
                    port.postMessage(new ArrayBuffer(8));
                    port.close();
                }
            }};
            return frame;
        },
        body:{appendChild(element) {
            assert.equal(element.src, base + 'model-download.html');
            element.onload();
        }}
    };
    const context = {document, Vosk:{Model}, setTimeout, clearTimeout, MessageChannel, ArrayBuffer};
    vm.runInNewContext(read('model-loader.js'), context);
    const updates = [];
    function request() {
        const {port1, port2} = new MessageChannel();
        port1.onmessage = ({data}) => {
            assert.equal(data.byteLength, 8);
            port1.close();
            model.load({result:true});
        };
        model['model-download']({port:port2});
    }
    const start = signal => context.loadChessModel('path',base,'fr',languages.fr,
        (status, progress) => updates.push(progress), signal);
    const controller = new AbortController();
    const success = start(controller.signal);
    assert.equal(frame, undefined);
    request();
    assert.equal(await success, model);
    assert.ok(removed);
    assert.ok(!terminated);
    assert.deepEqual(updates.map(update => update.received ?? update.complete), [0,4,true]);
    removed = false;
    const pending = start(controller.signal);
    request();
    controller.abort();
    await assert.rejects(pending,/Unable to load/);
    assert.ok(removed && terminated);
    const failed = start(new AbortController().signal);
    model.dispatchEvent(new CustomEvent('error', {detail:{error:'IndexedDB unavailable'}}));
    await assert.rejects(failed, /IndexedDB unavailable/);
});

test('German download reports byte progress and refuses a truncated stream', async () => {
    const updates = [];
    downloader.fetch = async () => new Response(new ReadableStream({
        start(controller) {
            controller.enqueue(new Uint8Array(1000000));
            controller.enqueue(new Uint8Array(2000000));
            controller.close();
        }
    }));
    await assert.rejects(downloader.downloadModel('de-0.15', event => updates.push(event)), /Incomplete/);
    assert.deepEqual(updates.map(event => [event.received,event.total]), [[1000000,46499967],[3000000,46499967]]);
});

test('both progress bars follow the transfer and notification waits for verified bytes', () => {
    const source = read('content.js');
    const notices = [];
    const elements = {};
    for (const id of ['hudModelProgress','settingsModelProgress','settingsModelStatus','retryModel']) {
        elements[id] = {style:{}, setAttribute(){}, removeAttribute(){}};
    }
    const lang = languages.de;
    const context = {
        lang, modelProgress:null, modelStatus:'', downloadNotice:null, noticeTimer:null,
        clearTimeout(){}, setTimeout(){}, updateHUD(){},
        document:{
            getElementById: id => elements[id],
            createElement: () => ({style:{},setAttribute(){},remove(){}}),
            body:{appendChild: el => notices.push(el.textContent)}
        }
    };
    vm.runInNewContext(source.slice(source.indexOf('function renderModelStatus'),source.indexOf('// Create settings button')), context);
    const report = context.updateModelStatus;
    report(lang.status.loading);
    report(lang.status.ready);
    assert.equal(notices.length, 0);
    report(lang.download,{received:10000000,total:46499967});
    assert.match(elements.settingsModelStatus.textContent, /21% · 10.0 \/ 46.5 MB/);
    for (const bar of [elements.hudModelProgress,elements.settingsModelProgress]) {
        assert.equal(bar.hidden,false);
        assert.equal(bar.value,10000000);
        assert.equal(bar.max,46499967);
    }
    report(lang.download,{received:46499967,total:46499967});
    assert.equal(elements.settingsModelStatus.textContent,lang.verify);
    report('Checksum mismatch',{failed:true});
    assert.equal(notices.length,0);
    assert.equal(elements.retryModel.hidden,false);
    report(lang.status.loading,{complete:true});
    assert.deepEqual(notices,['✓ Deutsch · Download abgeschlossen']);
    assert.equal(elements.retryModel.hidden,true);
    assert.equal(elements.hudModelProgress.hidden,true);
    assert.equal(elements.settingsModelProgress.hidden,true);
});
