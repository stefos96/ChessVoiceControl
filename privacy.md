# Privacy Policy for VocalChess: Voice Control for Chess.com
Last Updated: December 29, 2026

## 1. Introduction
"VocalChess: Voice Control for Chess.com" ("we," "our," or "the Extension") is committed to protecting your privacy. This Privacy Policy explains how information is handled within the Extension. Because we value transparency and follow the Principle of Least Privilege, our core design ensures that your data—especially your voice—never leaves your local machine.

## 2. Information Collection and Processing
We believe that your data belongs to you. VocalChess does not collect, store, or transmit any personally identifiable information (PII) or telemetry to external servers.

### Voice and Audio Data (audioCapture)
The Extension processes your voice commands locally on your device using bundled processing libraries (Vosk). Your audio recordings are:
- Never recorded to disk
- Never transmitted to any remote servers
- Never sent to the internet

Voice-to-text processing occurs entirely in memory within your browser environment. No audio data leaves your device.

### Web Page Interaction (activeTab / Content Scripts)
The Extension interacts with chess board elements exclusively on https://www.chess.com/ to:
- Visually highlight board spaces
- Execute the moves you speak

It does not:
- Monitor or scrape your personal profile data
- Access your credentials or authentication tokens
- Collect your chat logs or playing history
- Transmit any data to external servers

## 3. Use of Permissions
To enable hands-free chess control, the Extension requests the following permissions. Each is strictly utilized for core functionality:

### audioCapture
Used solely to access your microphone input when you choose to activate voice controls.

### storage
Used to store your local preference settings (e.g., custom voice command triggers, language/model configurations) directly in your browser's chrome.storage. These preferences use Chrome sync storage and may sync across signed-in devices according to your browser settings.

### activeTab
Used to securely interact with the specific Chess.com tab you are actively playing on, ensuring the extension doesn't passively read tabs in the background.

## 4. Script Execution Environments
VocalChess uses separate script environments to securely automate moves:

### Isolated Context
General orchestration and message passing logic run safely inside the extension's isolated sandbox.

### Main Page Context (MAIN world)
The core control script interacts strictly with Chess.com DOM elements on active boards to interpret and visually render overlays or trigger moves. No user data is captured or logged from the underlying website context.

## 5. Third-Party Services
The lightweight release bundles the recognition engine and the English speech model. When an optional language is selected and its model is missing from the browser cache, the extension requests a model archive from https://alphacephei.com/vosk/models/. The release requests access to this host for model downloads. The server receives standard network information such as the IP address and requested language model. The request omits cookies and referrer information. The extension verifies the model before extraction.

Microphone audio and game data are not included in model requests. Vosk caches extracted files in browser storage associated with Chess.com. Clearing site data removes this cache. Spoken announcements use the browser's speech synthesis voices, which can include network-based voices. The settings panel also references externally hosted images.

## 6. Compliance with Chrome Web Store Policies
This Extension fully complies with the Chrome Web Store User Data Policy, including its Limited Use requirements:

- We only utilize requested permissions to provide the direct user-facing voice functionality of the extension.
- We do not sell, rent, lease, or monetize your data under any circumstances.
- We do not utilize your audio inputs or data profiles for marketing, tracking, or profiling.
- All recognition of microphone audio occurs locally on your device.

## 7. Changes to This Policy
We may update this Privacy Policy from time to time to accommodate new features or regulatory requirements. Any updates will be reflected with a revised "Last Updated" date at the top of this document.

## 8. Contact Information
If you have any questions or feedback regarding this Privacy Policy or our local processing practices, please reach out via our GitHub repository at https://github.com/stefos96/ChessVoiceControl