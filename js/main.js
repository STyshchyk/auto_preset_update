/**
 * Drone Setup Station - Main Application Entry Point
 * Orchestrates event bindings and subsystem initialization.
 */

import { initSerialEvents } from './core/serial.js';
import { log, exportLogsToJson, clearTerminalAndDbLogs } from './ui/log.js';
import { resetAllStepStatuses } from './ui/status.js';
import { resetInfoPanel } from './ui/infoPanel.js';
import { showPopup, closeModal, ensureInstructionsAcknowledged } from './ui/modal.js';
import { 
    flashBetaflightPreset, 
    skipToEsc, 
    comparePresetWithFc, 
    flashCleanPreset, 
    exportNewHwDumpFromFile, 
    restoreFcDiffFromDb, 
    restoreFcDumpFromDb,
    triggerFcRestoreFileSelect,
    handleFcRestoreFileChange
} from './betaflight/preset.js';
import { backupBetaflightConfig } from './betaflight/backup.js';
import { readAllEscSettings } from './blheli/eeprom.js';
import { backupAllEscs, triggerRestoreFileSelect, handleRestoreFileChange, exportEscBackupFromDb, restoreEscFromDb } from './blheli/backup.js';
import { applyEscPreset } from './blheli/preset.js';
import { connectEscSession, disconnectEscSession } from './blheli/session.js';
import { runFullDroneSequence } from './core/pipeline.js';
import { flashFcFirmware, rebootFcToDfu } from './dfu/flasher.js';
import { renderStatsWidget, resetDailyStats } from './utils/stats.js';
import { initMotorControls, updateMotorUi } from './motors/test.js';
import { initVersionBadge } from './core/version.js';
import { initPresetProfile } from './betaflight/presets.js';

// Expose closeModal globally for modal HTML onclick handler
window.closeModal = closeModal;

// Global error boundary for unhandled async/sync failures
window.addEventListener('unhandledrejection', (event) => {
    const msg = event.reason?.message || String(event.reason || 'Unknown async error');
    log(`Необроблена помилка: ${msg}`, 'error');
});

window.addEventListener('error', (event) => {
    if (event.message) {
        log(`Системна помилка: ${event.message}`, 'error');
    }
});

if (!('serial' in navigator)) {
    const msg = 'Web Serial API не підтримується цим браузером. Використовуйте Chrome або Edge через HTTPS.';
    log(msg, 'error');
    showPopup('error', 'Браузер не підтримується', msg);
}

// DOM Elements
const btnRebootDfu        = document.getElementById('btnRebootDfu');
const btnFlashFirmware    = document.getElementById('btnFlashFirmware');
const btnSelectHexFile    = document.getElementById('btnSelectHexFile');
const fileHexInput        = document.getElementById('fileHexInput');
const btnFlashFC          = document.getElementById('btnFlashFC');
const btnComparePreset    = document.getElementById('btnComparePreset');
const btnExportNewHwDump   = document.getElementById('btnExportNewHwDump');
const btnRestoreDiffFromDb = document.getElementById('btnRestoreDiffFromDb');
const btnRestoreDumpFromDb = document.getElementById('btnRestoreDumpFromDb');
const btnFlashCleanFC     = document.getElementById('btnFlashCleanFC');
const btnBackup            = document.getElementById('btnBackup');
const btnRestoreFCFromFile = document.getElementById('btnRestoreFCFromFile');
const fileRestoreFC        = document.getElementById('fileRestoreFC');
const btnConnectESC       = document.getElementById('btnConnectESC');
const btnDisconnectESC    = document.getElementById('btnDisconnectESC');
const btnReadESC          = document.getElementById('btnReadESC');
const btnBackupESC        = document.getElementById('btnBackupESC');
const btnRestoreESC       = document.getElementById('btnRestoreESC');
const btnExportEscDb      = document.getElementById('btnExportEscDb');
const btnRestoreEscDb     = document.getElementById('btnRestoreEscDb');
const fileRestoreESC      = document.getElementById('fileRestoreESC');
const btnConfigureESC     = document.getElementById('btnConfigureESC');
const modalCloseBtn       = document.getElementById('modalCloseBtn');
const btnToggleMode       = document.getElementById('btnToggleMode');
const btnRunSimplified    = document.getElementById('btnRunSimplified');
const btnToggleCleanPreset = document.getElementById('btnToggleCleanPreset');
const cleanPresetWrapper  = document.getElementById('cleanPresetWrapper');
const btnResetDailyStats  = document.getElementById('btnResetDailyStats');
const btnExportLogsJson   = document.getElementById('btnExportLogsJson');
const btnClearLogs        = document.getElementById('btnClearLogs');

// --- SIMPLIFIED MODE TOGGLE ---
const MODE_STORAGE_KEY = 'drone_station_mode';

function applyMode(isSimplified) {
    if (isSimplified) {
        document.body.classList.add('simplified-mode');
        if (btnToggleMode) {
            btnToggleMode.textContent = '⚡ Спрощений режим: УВІМК';
            btnToggleMode.classList.add('active');
        }
    } else {
        document.body.classList.remove('simplified-mode');
        if (btnToggleMode) {
            btnToggleMode.textContent = '⚙️ Експертний режим: УВІМК';
            btnToggleMode.classList.remove('active');
        }
    }
    try {
        localStorage.setItem(MODE_STORAGE_KEY, isSimplified ? 'simplified' : 'expert');
    } catch (_) {}
    updateMotorUi();
}

// Default to simplified mode unless explicitly set to expert
let savedMode = null;
try {
    savedMode = localStorage.getItem(MODE_STORAGE_KEY);
} catch (_) {}
const initialIsSimplified = savedMode !== 'expert';
applyMode(initialIsSimplified);

if (btnToggleMode) {
    btnToggleMode.addEventListener('click', () => {
        const currentlySimplified = document.body.classList.contains('simplified-mode');
        applyMode(!currentlySimplified);
    });
}

// --- ON-DEMAND FAQ MODAL (SIMPLIFIED MODE) ---
const btnOpenFaq = document.getElementById('btnOpenFaq');
const faqModal = document.getElementById('faqModal');
const faqModalBody = document.getElementById('faqModalBody');
const btnCloseFaqModal = document.getElementById('btnCloseFaqModal');

if (btnOpenFaq && faqModal && faqModalBody) {
    btnOpenFaq.addEventListener('click', () => {
        if (!faqModalBody.hasChildNodes()) {
            const sourceFaq = document.querySelector('.faq-card .faq-content');
            if (sourceFaq) {
                faqModalBody.innerHTML = sourceFaq.innerHTML;
            }
        }
        faqModal.classList.add('active');
    });
}
if (btnCloseFaqModal && faqModal) {
    btnCloseFaqModal.addEventListener('click', () => {
        faqModal.classList.remove('active');
    });
}
if (faqModal) {
    faqModal.addEventListener('click', (e) => {
        if (e.target === faqModal) {
            faqModal.classList.remove('active');
        }
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && faqModal.classList.contains('active')) {
            faqModal.classList.remove('active');
        }
    });
}

// --- STATS INITIALIZATION ---
renderStatsWidget();
initVersionBadge();
initPresetProfile();
if (btnResetDailyStats) {
    btnResetDailyStats.addEventListener('click', () => {
        if (window.confirm('Скинути статистику за сьогодні?')) {
            resetDailyStats();
        }
    });
}

// --- MASTER ACTION BUTTON FOR SIMPLIFIED MODE ---
if (btnRunSimplified) {
    btnRunSimplified.addEventListener('click', () => {
        ensureInstructionsAcknowledged(runFullDroneSequence);
    });
}

// --- PORT MANAGEMENT ---
initSerialEvents(log, () => {
    resetAllStepStatuses();
    resetInfoPanel();
});

// --- STEP 1: BETAFLIGHT CLI PRESET FLASHER ---
if (btnRebootDfu) {
    btnRebootDfu.addEventListener('click', () => {
        rebootFcToDfu().catch((err) => log(`[DFU] Помилка переходу в DFU: ${err.message}`, 'error'));
    });
}
if (btnFlashFirmware) {
    btnFlashFirmware.addEventListener('click', () => {
        flashFcFirmware({ requireNoBatteryConfirm: false, requirePostBatteryConnect: false })
            .catch((err) => log(`[DFU] Помилка прошивки: ${err.message}`, 'error'));
    });
}
if (btnSelectHexFile && fileHexInput) {
    btnSelectHexFile.addEventListener('click', () => fileHexInput.click());
    fileHexInput.addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
            const hexText = await file.text();
            await flashFcFirmware({
                hexText,
                requireNoBatteryConfirm: false,
                requirePostBatteryConnect: false
            });
        } catch (err) {
            log(`[DFU] Помилка прошивки (${file.name}): ${err.message}`, 'error');
        } finally {
            fileHexInput.value = '';
        }
    });
}
if (btnFlashFC) {
    btnFlashFC.addEventListener('click', () => {
        ensureInstructionsAcknowledged(flashBetaflightPreset);
    });
}
if (btnComparePreset) {
    btnComparePreset.addEventListener('click', () => {
        ensureInstructionsAcknowledged(comparePresetWithFc);
    });
}
if (btnExportNewHwDump) {
    btnExportNewHwDump.addEventListener('click', () => {
        exportNewHwDumpFromFile();
    });
}
if (btnRestoreDiffFromDb) {
    btnRestoreDiffFromDb.addEventListener('click', () => {
        ensureInstructionsAcknowledged(restoreFcDiffFromDb);
    });
}
if (btnRestoreDumpFromDb) {
    btnRestoreDumpFromDb.addEventListener('click', () => {
        ensureInstructionsAcknowledged(restoreFcDumpFromDb);
    });
}
if (btnFlashCleanFC) {
    btnFlashCleanFC.addEventListener('click', () => {
        ensureInstructionsAcknowledged(flashCleanPreset);
    });
}
if (btnToggleCleanPreset && cleanPresetWrapper) {
    btnToggleCleanPreset.addEventListener('click', () => {
        const isHidden = cleanPresetWrapper.style.display === 'none';
        cleanPresetWrapper.style.display = isHidden ? 'block' : 'none';
        btnToggleCleanPreset.textContent = isHidden 
            ? '⚙️ Еталонний чистий пресет (Clean Diff) ▴' 
            : '⚙️ Еталонний чистий пресет (Clean Diff) ▾';
    });
}
if (btnBackup) btnBackup.addEventListener('click', backupBetaflightConfig);
if (btnRestoreFCFromFile) {
    btnRestoreFCFromFile.addEventListener('click', () => {
        ensureInstructionsAcknowledged(triggerFcRestoreFileSelect);
    });
}
if (fileRestoreFC) {
    fileRestoreFC.addEventListener('change', handleFcRestoreFileChange);
}

// --- STEP 2: BLHELI_32 ESC OPERATIONS ---
if (btnConnectESC) btnConnectESC.addEventListener('click', connectEscSession);
if (btnDisconnectESC) btnDisconnectESC.addEventListener('click', disconnectEscSession);
if (btnReadESC) btnReadESC.addEventListener('click', readAllEscSettings);
if (btnBackupESC) btnBackupESC.addEventListener('click', backupAllEscs);
if (btnExportEscDb) {
    btnExportEscDb.addEventListener('click', () => {
        exportEscBackupFromDb();
    });
}
if (btnRestoreEscDb) {
    btnRestoreEscDb.addEventListener('click', () => {
        ensureInstructionsAcknowledged(restoreEscFromDb);
    });
}
if (btnRestoreESC) btnRestoreESC.addEventListener('click', triggerRestoreFileSelect);
if (fileRestoreESC) fileRestoreESC.addEventListener('change', handleRestoreFileChange);
if (btnConfigureESC) btnConfigureESC.addEventListener('click', applyEscPreset);

// --- MODAL CONTROLS ---
if (modalCloseBtn) modalCloseBtn.addEventListener('click', closeModal);

// --- EXPERT LOGGING CONTROLS ---
if (btnExportLogsJson) {
    btnExportLogsJson.addEventListener('click', exportLogsToJson);
}
if (btnClearLogs) {
    btnClearLogs.addEventListener('click', () => {
        if (window.confirm('Очистити термінал та видалити всі збережені логи операцій?')) {
            clearTerminalAndDbLogs();
        }
    });
}

// --- STEP 3: MOTOR TESTING & DIRECTION REVERSAL ---
initMotorControls();
