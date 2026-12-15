/**
 * Drone Sequential Orchestrator
 * Coordinates automated pipeline execution:
 * Step 1 (FC Flashing & UID Extraction) ➔ FC Reboot Delay ➔ Step 2 (BLHeli_32 ESC Configuration)
 * Updates Progression UI and Daily/All-Time statistics by Unique Device ID.
 */

import { state } from '../core/state.js';
import { log, setLogDeviceId } from '../ui/log.js';
import { flashBetaflightPreset } from '../betaflight/preset.js';
import { flashFcFirmware } from '../dfu/flasher.js';
import { setProgressionStep, setProgressionBanner, resetProgression } from '../ui/progression.js';
import { recordDeviceResult } from '../utils/stats.js';
import { showPopup } from '../ui/modal.js';

export async function runFullDroneSequence() {
    const btnRun = document.getElementById('btnRunSimplified');
    if (btnRun) btnRun.disabled = true;
    state.isPipelineRunning = true;

    resetProgression();
    setProgressionBanner('working', 'Запуск автоматичної прошивки...', 'Ініціалізація зв\'язку з польотним контролером.');

    let capturedDeviceId = null;

    try {
        // --- STEP 0: FIRMWARE FLASH (WEBUSB DFU) ---
        const tDfuStart = performance.now();
        setProgressionStep(0, 'working', 'Очікування DFU...');
        setProgressionBanner('working', 'Крок 0: Прошивка FC (DFU)...', 'Підготовка до запису базової прошивки Betaflight.');
        log('\n=== [АВТО-КОНВЕЄР] ЕТАП 0: ПРОШИВКА FC (WEBUSB DFU) ===');

        await flashFcFirmware({
            requireNoBatteryConfirm: false,
            requirePostBatteryConnect: false,
            onProgress: (info) => {
                if (info.phase === 'erase') {
                    setProgressionStep(0, 'working', 'Очищення пам\'яті (Full Chip Erase)...');
                } else if (info.phase === 'write') {
                    setProgressionStep(0, 'working', `Запис прошивки: ${info.percent}%`);
                } else if (info.phase === 'verify') {
                    setProgressionStep(0, 'working', `Перевірка (Readback): ${info.percent}%`);
                } else if (info.phase === 'leave') {
                    setProgressionStep(0, 'working', 'Перезавантаження FC у Betaflight...');
                }
            }
        });

        const durDfu = ((performance.now() - tDfuStart) / 1000).toFixed(1);
        setProgressionStep(0, 'success', 'Прошивку FC записано та перевірено', durDfu);

        // --- STEP 1: BETAFLIGHT FC PRESET FLASHING ---
        const t0 = performance.now();
        setProgressionStep(1, 'working', 'Підключення та зчитування UID...');
        log('\n=== [АВТО-КОНВЕЄР] ЕТАП 1: ПРОШИВКА ПОЛЬОТНОГО КОНТРОЛЕРА ===');

        let tFlashStart = performance.now();

        // Execute Step 1 with onTelemetryReady callback (skip pre-flash diff/NEW_HARDWARE check right after DFU)
        const flashResult = await flashBetaflightPreset((fcDetails) => {
            const t1 = performance.now();
            const durValidation = ((t1 - t0) / 1000).toFixed(1);
            // As soon as board target, BTFL version, and device UID are identified:
            if (fcDetails && fcDetails.deviceId) {
                capturedDeviceId = fcDetails.deviceId;
                setLogDeviceId(capturedDeviceId);
            }
            // Transition Step 1 to success and immediately activate Step 2 as working!
            setProgressionStep(1, 'success', `Target: ${fcDetails.board} | UID: ${capturedDeviceId || 'OK'}`, durValidation);
            tFlashStart = performance.now();
            setProgressionStep(2, 'working', 'Заливання CLI команд пресету...');
            setProgressionBanner('working', 'Заливання пресету FC...', 'Передача команд конфігурації у польотний контролер.');
        }, null, 'Пресет', { skipPreCheck: true });

        const durFlash = ((performance.now() - tFlashStart) / 1000).toFixed(1);

        const elDeviceId = document.getElementById('infoDeviceId');
        if (elDeviceId && elDeviceId.textContent && elDeviceId.textContent !== '—') {
            capturedDeviceId = elDeviceId.textContent.trim().toLowerCase();
        }

        // Verify if step 1 succeeded
        const stepStatus1 = document.getElementById('stepStatus1');
        if (stepStatus1 && stepStatus1.classList.contains('fail')) {
            throw new Error('Помилка під час прошивки Betaflight (Крок 1 не пройдено).');
        }

        const isSkipped = flashResult && flashResult.skipped;
        if (isSkipped) {
            setProgressionStep(2, 'success', 'Вже прошитий (0% розбіжностей, пропущено)', durFlash);
        } else {
            // Пресет FC успішно записано та перевірено (Крок 1 пройшов)
            setProgressionStep(2, 'success', 'Пресет FC успішно записано', durFlash);
        }

        recordDeviceResult(capturedDeviceId, true);
        setProgressionBanner(
            'success',
            'ПРОШИВКУ ЗАВЕРШЕНО!',
            isSkipped
                ? 'Пресет FC вже актуальний (0% розбіжностей). Можна відключати дрон.'
                : 'Прошивку та пресет FC успішно записано і перевірено. Можна відключати дрон.'
        );
        log('\n✅ [АВТО-КОНВЕЄР] ПРОШИВКУ ТА ПРЕСЕТ FC УСПІШНО ЗАВЕРШЕНО.');
        showPopup(
            'success',
            '✅ Готово!',
            'Прошивку та пресет FC успішно записано та перевірено.',
            1000,
            null,
            { allowInSimplified: true }
        );

    } catch (err) {
        console.error('[Pipeline Error]:', err);
        const errMsg = err.message || 'Невідома помилка під час прошивки.';
        setProgressionBanner('fail', 'ЗБІЙ ПРОШИВКИ ДРОНА', errMsg);

        // Mark corresponding progression steps as failed
        const stepStatus0 = document.getElementById('stepStatus0');
        const stepStatus1 = document.getElementById('stepStatus1');
        if (stepStatus0 && stepStatus0.classList.contains('fail')) {
            setProgressionStep(0, 'fail', 'Збій DFU');
        } else if (stepStatus1 && stepStatus1.classList.contains('fail')) {
            setProgressionStep(1, 'fail', 'Збій FC');
            setProgressionStep(2, 'fail', 'Не записано');
        } else {
            setProgressionStep(2, 'fail', 'Збій FC');
        }

        // Record failure
        recordDeviceResult(capturedDeviceId, false);
        log(`\n❌ [АВТО-КОНВЕЄР] ПОМИЛКА: ${errMsg}`);
    } finally {
        state.isPipelineRunning = false;
        if (btnRun) btnRun.disabled = false;
    }
}
