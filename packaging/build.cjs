const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

function build() {
    const dist = path.join(root, 'dist');
    const folder = path.join(dist, 'VocalChess');
    const zip = path.join(dist, 'VocalChess.zip');
    const manifest = JSON.parse(read('manifest.json'));
    const english = 'models/vosk-model-small-en-us-0.15.zip';
    const files = ['manifest.json', 'background.js', 'bridge.js', 'content.js', 'languages.js',
        'model-download.html', 'model-download.js', 'model-loader.js', 'lib/vosk.js', english,
        'models/LICENSE-2.0.txt', ...Object.values(manifest.icons)];
    for (const dir of ['icons','lib','models']) fs.mkdirSync(path.join(folder, dir), {recursive:true});
    for (const file of files) fs.copyFileSync(path.join(root, file), path.join(folder, file));
    if (process.platform === 'win32') {
        execFileSync('tar.exe', ['-a','-cf',zip,...files], {cwd:folder});
    } else {
        const temp = fs.mkdtempSync(path.join(dist, 'build-'));
        const archive = path.join(temp, 'VocalChess.zip');
        execFileSync('zip', ['-q', archive, ...files], {cwd:folder});
        fs.renameSync(archive, zip);
        fs.rmdirSync(temp);
    }
    console.log(zip, fs.statSync(zip).size, 'bytes');
}

if (require.main === module) build();
