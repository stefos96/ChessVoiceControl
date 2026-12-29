const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Refresh the adapter after editing worker-fetch.js or installing vosk-browser 0.0.8.
const file = path.resolve(__dirname, '../lib/vosk.js');
const bundle = fs.readFileSync(file, 'utf8');
const encoded = bundle.split('"').find(part => part.length > 100000);
const worker = Buffer.from(encoded, 'base64').toString();
const end = worker.indexOf('})({});', worker.indexOf('new RecognizerWorker();'));
if (end < 0 || !worker.includes('this.Vosk.downloadAndExtract')) {
    throw new Error('Incompatible Vosk version');
}
const original = worker.slice(0, end + '})({});'.length);
const patched = original.replace('yield fetch(url)', 'yield fetchChessModel(url)');
if (patched.split('yield fetchChessModel(url)').length !== 2) throw new Error('Missing Vosk fetch hook');
const output = patched + '\n' + fs.readFileSync(path.join(__dirname, 'worker-fetch.js'), 'utf8');
new vm.Script(output);
fs.writeFileSync(file, bundle.replace(encoded, Buffer.from(output).toString('base64')));
