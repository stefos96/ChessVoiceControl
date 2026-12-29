// Vocabulary is shared by the recognizer, move parser, help and speech synthesis.
function vocalChessLanguages() {
    return {
        en: {
            complete:'Download complete', verify:'Verifying download…', retry:'Retry',
            firstUse:'First use', download:'', size:0,
            status: {
                ready: 'Ready',
                loading: 'Loading...',
                off: 'Disabled',
                error: 'Vosk failed. Reload Chess.com.',
                permission: 'Allow microphone access for Chess.com and reload.',
                mic: 'Microphone unavailable. Connect or select another input.',
                audio: 'Audio setup failed. Reload Chess.com.'
            },
            name: 'English', locale: 'en-US', model: 'en-us-0.15',
            pieces: {p:'pawn', n:'knight', b:'bishop', r:'rook', q:'queen', k:'king'},
            aliases: {horse:'n', night:'n', tower:'r'},
            ranks: 'one two three four five six seven eight',
            sounds: {alpha:'a', bravo:'b', charlie:'c', delta:'d', echo:'e', foxtrot:'f', golf:'g', hotel:'h',
                won:'1', too:'2', tree:'3', for:'4', sex:'6', ate:'8', see:'c', sea:'c', be:'b', bee:'b', day:'d', do:'d'},
            // Only intentional commands go into Vosk. Homophones belong to the parser.
            vocabulary: 'horse takes capture from to castle castles side short long promote take back takeback yes no confirm cancel',
            short: ['castle kingside','castle king side','short castle','castle short','short','castles kingside','castles king side','castles short'],
            long: ['castle queenside','castle queen side','long castle','castle long','long','castles queenside','castles queen side','castles long'],
            promote: ['promote','promotion'], yes: ['yes','confirm'], no: ['no','cancel'], undo: ['take back','takeback'],
            to:'to', takes:'takes', ready:'Voice system ready.', moved:'Moving.', confirmed:'Confirmed.', cancelled:'Cancelled.',
            from:'from', whichPiece:'Which piece?',
            sourceHelp:'If both knights can reach d2, say the piece, its starting square, then the destination.',
            ambiguous:'Specify the starting square.', illegal:'Illegal move', check:'check', mate:'checkmate',
            language:'Language', voice:'Playback voice', auto:'Automatic', preview:'Preview voice', missing:'No natural voice available',
            mic:'Microphone', help:'Voice commands', options:['Auto-confirm','Speak moves','Voice input','Auto-advance puzzles'],
            bot:'Takeback is only available against bots.', unavailable:'Takeback unavailable.', undone:'Takeback requested.'
        },
        fr: {
            complete:'Téléchargement terminé', verify:'Vérification du fichier…', retry:'Réessayer',
            firstUse:'Premier téléchargement', download:'Téléchargement du modèle…', size:43,
            status: {
                ready: 'Prêt',
                loading: 'Chargement…',
                off: 'Désactivé',
                error: 'Échec de Vosk. Rechargez Chess.com.',
                permission: 'Autorisez le micro pour Chess.com et rechargez la page.',
                mic: 'Micro indisponible. Branchez ou sélectionnez un autre micro.',
                audio: 'Erreur audio. Rechargez Chess.com.'
            },
            name: 'Français', locale: 'fr-FR', model: 'fr-0.22',
            pieces: {p:'pion', n:'cavalier', b:'fou', r:'tour', q:'dame', k:'roi'},
            aliases: {reine:'q'}, ranks: 'un deux trois quatre cinq six sept huit',
            sounds: {une:'1', bé:'b', cé:'c', dé:'d', eu:'e', effe:'f', gé:'g', hache:'h'},
            fillers: 'jouer joue le la de en sur prend capture à',
            short:['petit roque','roque court'], long:['grand roque','roque long'],
            promote:['promotion','promouvoir'], yes:['oui','confirmer','confirme'], no:['non','annuler','annule'], undo:['reprendre le coup','reprendre','retour'],
            to:'en', takes:'prend', ready:'Commande vocale prête.', moved:'Coup joué.', confirmed:'Confirmé.', cancelled:'Annulé.',
            from:'de', whichPiece:'Quelle pièce jouer ?',
            sourceHelp:'Si deux cavaliers peuvent aller en d2, dites le nom de la pièce, sa case de départ puis sa case d’arrivée.',
            ambiguous:'Précisez la case de départ.', illegal:'Coup illégal', check:'échec', mate:'échec et mat',
            language:'Langue', voice:'Voix de lecture', auto:'Automatique', preview:'Écouter un exemple', missing:'Aucune voix naturelle disponible',
            mic:'Microphone', help:'Commandes vocales', options:['Confirmation automatique','Annoncer les coups','Commande vocale','Problème suivant automatique'],
            bot:'Reprise possible uniquement contre un robot.', unavailable:'Reprise impossible.', undone:'Reprise demandée.'
        },
        de: {
            complete:'Download abgeschlossen', verify:'Download wird geprüft…', retry:'Erneut versuchen',
            firstUse:'Erster Download', download:'Sprachmodell wird heruntergeladen…', size:47,
            status: {
                ready: 'Bereit',
                loading: 'Wird geladen…',
                off: 'Deaktiviert',
                error: 'Vosk-Fehler. Chess.com neu laden.',
                permission: 'Mikrofonzugriff für Chess.com erlauben und Seite neu laden.',
                mic: 'Mikrofon nicht verfügbar. Anderes Mikrofon anschließen oder auswählen.',
                audio: 'Audiofehler. Chess.com neu laden.'
            },
            name: 'Deutsch', locale: 'de-DE', model: 'de-0.15',
            pieces: {p:'Bauer', n:'Springer', b:'Läufer', r:'Turm', q:'Dame', k:'König'},
            aliases: {laeufer:'b', koenig:'k'}, ranks: 'eins zwei drei vier fünf sechs sieben acht',
            sounds: {ein:'1', zwo:'2', be:'b', ce:'c', zeh:'c', de:'d', eff:'f', ge:'g', ha:'h'},
            fillers: 'ziehe von nach auf schlägt nimmt zu in um',
            short:['kurze Rochade','Rochade kurz','kurz rochieren'], long:['lange Rochade','Rochade lang','lang rochieren'],
            promote:['Umwandlung','umwandeln','wandle'], yes:['ja','bestätigen'], no:['nein','abbrechen'], undo:['Zug zurück','zurücknehmen','zurück'],
            to:'nach', takes:'schlägt', ready:'Sprachsteuerung bereit.', moved:'Zug ausgeführt.', confirmed:'Bestätigt.', cancelled:'Abgebrochen.',
            from:'von', whichPiece:'Welche Figur?',
            sourceHelp:'Können beide Springer nach d2 ziehen, nenne die Figur, das Ausgangsfeld und dann das Zielfeld.',
            ambiguous:'Bitte das Ausgangsfeld angeben.', illegal:'Ungültiger Zug', check:'Schach', mate:'Schachmatt',
            language:'Sprache', voice:'Stimme', auto:'Automatisch', preview:'Stimme testen', missing:'Keine natürliche Stimme verfügbar',
            mic:'Mikrofon', help:'Sprachbefehle', options:['Automatisch bestätigen','Züge ansagen','Spracheingabe','Automatisch zur nächsten Aufgabe'],
            bot:'Zugrücknahme nur gegen Bots möglich.', unavailable:'Zugrücknahme nicht möglich.', undone:'Zugrücknahme angefordert.'
        },
        es: {
            complete:'Descarga completada', verify:'Verificando la descarga…', retry:'Reintentar',
            firstUse:'Primera descarga', download:'Descargando el modelo…', size:40,
            status: {
                ready: 'Listo',
                loading: 'Cargando…',
                off: 'Desactivado',
                error: 'Error de Vosk. Recarga Chess.com.',
                permission: 'Permite el acceso al micrófono en Chess.com y recarga la página.',
                mic: 'Micrófono no disponible. Conecta o selecciona otro.',
                audio: 'Error de audio. Recarga Chess.com.'
            },
            name: 'Español', locale: 'es-ES', model: 'es-0.42',
            pieces: {p:'peón', n:'caballo', b:'alfil', r:'torre', q:'dama', k:'rey'},
            aliases: {reina:'q'}, ranks: 'uno dos tres cuatro cinco seis siete ocho',
            sounds: {un:'1', be:'b', ce:'c', de:'d', efe:'f', ge:'g', hache:'h'},
            fillers: 'mueve el la de en por toma captura come a',
            short:['enroque corto'], long:['enroque largo'],
            promote:['coronar','corona','coronación','promoción','promover'], yes:['sí','confirmar','confirmo'], no:['no','cancelar'], undo:['deshacer jugada','deshacer','retroceder'],
            to:'a', takes:'captura en', ready:'Control por voz listo.', moved:'Jugada realizada.', confirmed:'Confirmado.', cancelled:'Cancelado.',
            from:'de', whichPiece:'¿Qué pieza mover?',
            sourceHelp:'Si ambos caballos pueden ir a d2, di la pieza, la casilla de origen y luego la de destino.',
            ambiguous:'Indica la casilla de origen.', illegal:'Jugada ilegal', check:'jaque', mate:'jaque mate',
            language:'Idioma', voice:'Voz de lectura', auto:'Automática', preview:'Probar voz', missing:'No hay voces naturales disponibles',
            mic:'Micrófono', help:'Comandos de voz', options:['Confirmar automáticamente','Anunciar jugadas','Control por voz','Siguiente problema automático'],
            bot:'Solo puedes deshacer jugadas contra bots.', unavailable:'No se puede deshacer.', undone:'Se solicitó deshacer la jugada.'
        },
        pt: {
            complete:'Download concluído', verify:'Verificando o download…', retry:'Tentar novamente',
            firstUse:'Primeiro download', download:'Baixando o modelo…', size:33,
            status: {
                ready: 'Pronto',
                loading: 'Carregando…',
                off: 'Desativado',
                error: 'Erro do Vosk. Recarregue o Chess.com.',
                permission: 'Permita o acesso ao microfone no Chess.com e recarregue a página.',
                mic: 'Microfone indisponível. Conecte ou selecione outro.',
                audio: 'Erro de áudio. Recarregue o Chess.com.'
            },
            name: 'Português', locale: 'pt-BR', model: 'pt-0.3',
            pieces: {p:'peão', n:'cavalo', b:'bispo', r:'torre', q:'dama', k:'rei'},
            aliases: {rainha:'q'}, ranks: 'um dois três quatro cinco seis sete oito',
            sounds: {uma:'1', duas:'2', bê:'b', cê:'c', dê:'d', é:'e', efe:'f', gê:'g', guê:'g', agá:'h'},
            fillers: 'mover jogue de para em toma captura a o',
            short:['roque pequeno','roque curto','pequeno roque'], long:['roque grande','roque longo','grande roque'],
            promote:['promoção','promover','promove'], yes:['sim','confirmar','confirmo'], no:['não','cancelar'], undo:['desfazer lance','desfazer','voltar'],
            to:'para', takes:'captura em', ready:'Controle por voz pronto.', moved:'Lance feito.', confirmed:'Confirmado.', cancelled:'Cancelado.',
            from:'de', whichPiece:'Qual peça mover?',
            sourceHelp:'Se os dois cavalos podem ir para d2, diga a peça, a casa de origem e depois a de destino.',
            ambiguous:'Indique a casa de origem.', illegal:'Lance ilegal', check:'xeque', mate:'xeque-mate',
            language:'Idioma', voice:'Voz de leitura', auto:'Automática', preview:'Testar voz', missing:'Nenhuma voz natural disponível',
            mic:'Microfone', help:'Comandos de voz', options:['Confirmar automaticamente','Anunciar lances','Controle por voz','Avançar automaticamente nos problemas'],
            bot:'Só é possível desfazer lances contra robôs.', unavailable:'Não é possível desfazer.', undone:'Solicitação enviada.'
        }
    };
}

function voiceGrammar(lang) {
    if (lang.vocabulary) {
        // Give the decoder real piece/file/rank sequences as well as individual
        // words, so short files such as "A" are less likely to disappear.
        const files = [...'abcdefgh'];
        const ranks = lang.ranks.split(' ');
        const pieces = Object.values(lang.pieces);
        const squares = files.flatMap(file => ranks.map(rank => file + ' ' + rank));
        // The small English model confuses "king E" and "queen E" with
        // A-file moves at low levels. Reinforce those bigrams using normal
        // source-square phrases. Never substitute one legal file for another.
        const eFileSources = ['queen', 'king'].flatMap(piece => ranks.flatMap(rank =>
            [piece + ' e ' + rank + ' takes', piece + ' e ' + rank + ' to']));
        // Preserve the starting rank in e.g. "rook from A eight to A four".
        // Cover both back ranks on every file without guessing a missing rank.
        const rookMoves = files.flatMap(file => ['one', 'eight'].flatMap(from =>
            ranks.filter(to => to !== from).map(to => `rook from ${file} ${from} to ${file} ${to}`)));
        return [...files, ...ranks, ...pieces, ...lang.vocabulary.split(' '), '[unk]',
            ...files.flatMap(file => ['promote ' + file + ' eight', 'promote ' + file + ' one']),
            ...pieces.flatMap(piece => squares.map(square => piece + ' ' + square)),
            'take back', ...pieces.map(piece => piece + ' takes'), ...eFileSources, ...rookMoves];
    }
    const terms = [...'abcdefgh', ...Object.values(lang.pieces), ...Object.keys(lang.aliases),
        ...Object.keys(lang.sounds), lang.ranks, lang.fillers, ...lang.short, ...lang.long,
        ...lang.promote, ...lang.yes, ...lang.no, ...lang.undo,
        '[unk]'];
    // The small models omit some spelling variants. Keep those as parser aliases only.
    const unavailable = {'de-DE':['eff','laeufer'], 'pt-BR':['efe','gê','guê']};
    return [...new Set(terms.join(' ').toLowerCase().split(' '))]
        .filter(word => word && !unavailable[lang.locale]?.includes(word));
}

function normalizeSpeech(text) {
    return text.toLowerCase().trim().normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ');
}

function matchesCommand(text, phrases) {
    return phrases.some(phrase => normalizeSpeech(phrase) === normalizeSpeech(text));
}

// Keep corrections out of the acoustic vocabulary. Resolve ambiguous sounds
// only in the slots where a file, rank or separator is expected.
function parseEnglishMove(text, lang) {
    const words = normalizeSpeech(text).split(' ');
    const ranks = lang.ranks.split(' ');
    const pieces = {...lang.aliases};
    for (const [code, name] of Object.entries(lang.pieces)) pieces[name] = code;
    const promoting = words.some(word => lang.promote.includes(word));
    let piece = null, promotion = null, coordinates = '';
    let requiresSource = false;
    for (const [i, word] of words.entries()) {
        if (lang.promote.includes(word)) continue;
        if (Object.hasOwn(pieces, word)) {
            const code = pieces[word];
            if (promoting && code !== 'p') {
                if (promotion || !'qrbn'.includes(code)) return null;
                promotion = code;
            } else {
                if (piece) return null;
                piece = code;
            }
            continue;
        }
        if (word === 'from') {
            requiresSource = true;
            continue;
        }
        if (word === 'the') {
            // "night bee one the two": only repair D after a complete source.
            if (/^[a-h8][1-8T][T2]?$/.test(coordinates) && i === words.length - 2) coordinates += 'd';
            continue;
        }
        if (['move','piece','square','on'].includes(word)) continue;
        // In the legacy "eight rook to G one" form the file precedes
        // the piece, so "to" cannot be a rank on that file.
        if (['to','too','two','2'].includes(word) && Object.hasOwn(pieces, words[i - 1])) coordinates += 'X';
        else if (word === 'to') coordinates += 'T';
        else if (['takes','capture'].includes(word)) coordinates += 'X';
        else if (Object.hasOwn(lang.sounds, word)) coordinates += lang.sounds[word];
        else if (ranks.includes(word)) coordinates += ranks.indexOf(word) + 1;
        else if (/^(?:[a-h1-8]|(?:[a-h][1-8]){1,2})$/.test(word)) coordinates += word;
        else return null;
    }
    // "eight" can stand for H, and "to" for rank two. Match the entire
    // utterance so an incomplete source never silently becomes a destination.
    const match = coordinates.match(/^(?:([a-h8])([1-8T])?)?[TX2]?([a-h8])([1-8T])$/);
    if (!match) return null;
    const [, file, rank, target, number] = match;
    if (requiresSource && !file) return null;
    const letter = value => value === '8' ? 'h' : value;
    const digit = value => value === 'T' ? '2' : value;
    const fromSquare = rank ? letter(file) + digit(rank) : null;
    return {piece: piece || 'p', fromSquare, fromFile: file && !rank ? letter(file) : '',
        targetSquare: letter(target) + digit(number), promotion: promoting ? promotion || 'q' : null};
}

function parseVoiceMove(text, lang) {
    if (lang.locale === 'en-US') return parseEnglishMove(text, lang);
    const names = new Map(Object.entries(lang.pieces).map(([code, name]) => [normalizeSpeech(name), code]));
    for (const [word, code] of Object.entries(lang.aliases)) names.set(normalizeSpeech(word), code);
    const ranks = normalizeSpeech(lang.ranks).split(' ');
    const sounds = new Map(Object.entries(lang.sounds).map(([word, value]) => [normalizeSpeech(word), value]));
    const tokens = normalizeSpeech(text).split(' ');
    const promoting = tokens.some(word => matchesCommand(word, lang.promote));
    let piece = 'p', promotion = promoting ? 'q' : null;
    const coordinates = [];
    for (const word of tokens) {
        if (names.has(word)) {
            const code = names.get(word);
            if (promoting && 'qrbn'.includes(code)) promotion = code;
            else if (!promoting) piece = code;
            continue;
        }
        if (matchesCommand(word, lang.promote)) continue;
        if (/^(?:[a-h][1-8]){1,2}$/.test(word)) {
            coordinates.push(...word);
            continue;
        }
        if (ranks.includes(word)) coordinates.push(String(ranks.indexOf(word) + 1));
        else if (/^[a-h1-8]$/.test(word)) coordinates.push(word);
        else if (sounds.has(word)) coordinates.push(sounds.get(word));
        else if (!normalizeSpeech(lang.fillers).split(' ').includes(word)) return null;
    }
    // Spanish "a" and "de" can be prepositions or files. Prefer a file immediately before a rank.
    const squares = [];
    let fromFile = '';
    for (let i = 0; i < coordinates.length; i++) {
        const file = coordinates[i];
        if (!/^[a-h]$/.test(file)) return null;
        if (/^[1-8]$/.test(coordinates[i+1])) squares.push(file + coordinates[++i]);
        else if (!squares.length && !lang.fillers.split(' ').includes(file)) fromFile = file;
    }
    if (!squares.length || squares.length > 2) return null;
    return {piece, promotion, fromFile, fromSquare: squares.length === 2 ? squares[0] : null,
        targetSquare: squares.at(-1)};
}

function spokenSquare(square, lang) {
    return square[0].toUpperCase() + ' ' + lang.ranks.split(' ')[Number(square[1]) - 1];
}

function sourceCommand(piece, from, to, lang, promotion) {
    const action = promotion ? lang.promote[0] : lang.pieces[piece];
    const command = [action, lang.from, spokenSquare(from, lang), lang.to, spokenSquare(to, lang)].join(' ');
    return promotion ? command + ' ' + lang.pieces[promotion] : command;
}

function translateMoveToSpeech(san, lang) {
    const suffix = san.endsWith('#') ? lang.mate : san.endsWith('+') ? lang.check : '';
    const move = san.replace(/[+#]+$/, '');
    let description;
    if (move === 'O-O' || move === 'O-O-O') {
        description = move === 'O-O' ? lang.short[0] : lang.long[0];
    } else {
        const match = move.match(/^([KQRBN])?([a-h]?[1-8]?)(x)?([a-h][1-8])(?:=([QRBN]))?$/);
        if (!match) return san;
        const [, piece, source, capture, target, promotion] = match;
        description = [lang.pieces[piece?.toLowerCase() || 'p'], source.length === 2 ? spokenSquare(source, lang) : source,
            capture ? lang.takes : lang.to, spokenSquare(target, lang),
            promotion && lang.promote[0], promotion && lang.pieces[promotion.toLowerCase()]].filter(Boolean).join(' ');
    }
    return suffix ? description + ', ' + suffix : description;
}
