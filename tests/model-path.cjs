const path = require('node:path');
const os = require('node:os');

function modelPath(id, filename) {
    const cache = process.env.VOCALCHESS_MODEL_DIR ||
        path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), '.cache'), 'VocalChess', 'models');
    return path.join(id === 'en' ? path.resolve(__dirname, '../models') : cache, filename);
}
module.exports = modelPath;
