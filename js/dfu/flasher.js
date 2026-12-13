/**
 * High-level Step 0 Orchestrator:
 * Pre-DFU no-battery confirm -> CLI 'bl' / DFU detect -> WebUSB flash & verify -> COM wait -> Post-DFU LiPo prompt
 */

import { delay } from '../utils/bytes.js';
import { state } from '../core/state.js';
import { resolveSelectedPort, closeSerialSession, refreshPortList } from '../core/serial.js';
import { log } from '../ui/log.js';
import { setStepStatus, setDfuProgress } from '../ui/status.js';
import {
    showStep0ConfirmModal,
    showStep0ActionModal,
    showStep0BatteryModal
} from '../ui/modal.js';
import { readBatteryVoltage } from '../betaflight/msp.js';
import { createCliStreams, readCliResponse } from '../betaflight/cli.js';
import { resolvePresetProfile } from '../betaflight/presets.js';
import { parseIntelHex } from './hexParser.js';
import { STM32_DFU_FILTER, flashStm32Dfu } from './stm32dfu.js';

export function getBundledHexPath() {
    return resolvePresetProfile().hexPath;
}

async function findAuthorizedDfuDevice() {
    if (!navigator.usb) {
        throw new Error('WebUSB не підтримується у цьому браузері. Використовуйте Chrome або Edge.');
    }
    const devices = await navigator.usb.getDevices();
    return devices.find(
        (d) => d.vendorId === STM32_DFU_FILTER.vendorId && d.productId === STM32_DFU_FILTER.productId
    ) || null;
}

/**
 * Reboots a connected Betaflight FC into DFU bootloader via CLI ('bl').
 */
export async function rebootFcToDfu() {
    const port = await resolveSelectedPort(log);
    if (!port) {
        throw new Error('COM-порт FC не знайдено для переведення в DFU.');
    }

    if (!port.readable || !port.writable) {
        await port.open({ baudRate: 115200 });
    }

    log('[DFU] Переведення FC у режим DFU (CLI: bl)...');
    const { reader, writer } = createCliStreams(port);
    try {
        await writer.write('#\r\n');
        await delay(350);
        let initEcho = await readCliResponse(reader, 800);
        if (!initEcho.includes('#')) {
            await writer.write('\r\n#\r\n');
            await delay(350);
            initEcho += await readCliResponse(reader, 800);
        }

        state.ignoreRebootEventsUntil = Date.now() + 5000;
        try {
            await writer.write('bl\r\n');
            await delay(200);
        } catch (_) {
            // `bl` immediately drops USB VCP; ignore disconnect errors
        }
    } finally {
        await closeSerialSession(port, reader, writer);
        if (state.port === port) {
            state.port = null;
        }
    }
}

async function acquireDfuDevice() {
    let dfuDevice = await findAuthorizedDfuDevice();
    if (dfuDevice) {
        log('[DFU] Виявлено підключений пристрій у режимі STM32 DFU.');
        return dfuDevice;
    }

    // Try rebooting FC from normal COM port into DFU
    try {
        await rebootFcToDfu();
        const deadline = Date.now() + 5000;
        while (Date.now() < deadline) {
            await delay(250);
            dfuDevice = await findAuthorizedDfuDevice();
            if (dfuDevice) {
                log('[DFU] FC успішно перейшов у режим DFU.');
                return dfuDevice;
            }
        }
    } catch (err) {
        log(`[DFU] Автоперехід через COM не виконано: ${err.message}`, 'warning');
    }

    // Chrome requires a direct user gesture for navigator.usb.requestDevice() on new boards
    dfuDevice = await showStep0ActionModal({
        title: '🔌 Оберіть DFU пристрій',
        message: 'Натисніть кнопку нижче та оберіть "STM32 BOOTLOADER" у вікні браузера для прошивки контролера.',
        actionText: 'Обрати DFU пристрій',
        cancelText: 'Скасувати',
        onAction: async () => {
            const dev = await navigator.usb.requestDevice({ filters: [STM32_DFU_FILTER] });
            if (!dev) throw new Error('Пристрій не вибрано.');
            return dev;
        }
    });

    return dfuDevice;
}

async function loadFirmwareHex(customHexText = null) {
    if (typeof customHexText === 'string' && customHexText.trim()) {
        return parseIntelHex(customHexText);
    }

    const hexPath = getBundledHexPath();
    log(`[DFU] Завантаження прошивки: ${hexPath}`);
    const resp = await fetch(hexPath);
    if (!resp.ok) {
        throw new Error(
            `Не знайдено файл прошивки ${hexPath} (HTTP ${resp.status}). Додайте .hex файл у папку firmware/.`
        );
    }
    const text = await resp.text();
    return parseIntelHex(text);
}

async function waitForComPortAfterDfu(timeoutMs = 8000) {
    await delay(1500);
    if ('serial' in navigator) {
        const deadline = Date.now() + timeoutMs;
        while (Date.now() < deadline) {
            const ports = await navigator.serial.getPorts();
            if (ports && ports.length > 0) {
                await refreshPortList();
                state.port = ports[0];
                log('[DFU] COM-порт FC успішно виявлено після перезавантаження.');
                return state.port;
            }
            await delay(250);
        }
    }

    const selectedPort = await showStep0ActionModal({
        title: '🔌 Оберіть COM-порт FC',
        message: 'Контролер перезавантажився після прошивки. Натисніть кнопку нижче та оберіть COM-порт польотного контролера.',
        actionText: 'Обрати COM-порт',
        cancelText: 'Скасувати',
        onAction: async () => {
            const p = await resolveSelectedPort(log);
            if (!p) throw new Error('COM-порт FC не вибрано.');
            state.port = p;
            return p;
        }
    });

    return selectedPort;
}

/**
 * Executes Step 0: Firmware Flash over WebUSB DFU.
 * @param {{ hexText?: string|null, requireNoBatteryConfirm?: boolean, requirePostBatteryConnect?: boolean, onProgress?: (info: any) => void }} [options]
 */
export async function flashFcFirmware(options = {}) {
    const {
        hexText = null,
        requireNoBatteryConfirm = false,
        requirePostBatteryConnect = false,
        onProgress = null
    } = options;

    if (requireNoBatteryConfirm) {
        const confirmed = await showStep0ConfirmModal({
            title: '⚠️ Крок 0: Від\'єднайте LiPo батарею',
            message: 'Перед входом у режим DFU та прошивкою контролера переконайтеся, що силова батарея (LiPo) ВІДКЛЮЧЕНА. Підключений має бути лише USB-кабель.',
            confirmText: 'Батарею відключено — Почати',
            cancelText: 'Скасувати',
            type: 'warning'
        });
        if (!confirmed) {
            throw new Error('Прошивку скасовано оператором (підтвердження відключення батареї).');
        }
    }

    setStepStatus(0, 'working');
    setDfuProgress('prepare', 0, 'Підготовка прошивки...');

    try {
        const parsedHex = await loadFirmwareHex(hexText);
        const dfuDevice = await acquireDfuDevice();

        await flashStm32Dfu(dfuDevice, parsedHex, {
            log: (m) => log(m),
            onProgress: (info) => {
                const phaseLabels = {
                    erase: 'Очищення пам\'яті (Full Chip Erase)...',
                    write: `Запис прошивки: ${info.percent}%`,
                    verify: `Перевірка (Readback): ${info.percent}%`,
                    leave: 'Перезавантаження FC у Betaflight...'
                };
                setDfuProgress(info.phase, info.percent, phaseLabels[info.phase] || 'Прошивка...');
                if (typeof onProgress === 'function') onProgress(info);
            }
        });

        setDfuProgress('done', 100, 'Прошивку FC успішно записано та перевірено!');
        setStepStatus(0, 'success');
        log('✅ [КРОК 0] Прошивку FC успішно записано та перевірено.');

        // Wait for STM32F722 to re-enumerate as USB CDC COM port
        log('[DFU] Очікування повторного підключення COM-порту FC...');
        await waitForComPortAfterDfu();

        if (requirePostBatteryConnect) {
            const batteryOk = await showStep0BatteryModal({
                title: '🔋 Підключіть LiPo батарею',
                message: 'Прошивку FC успішно оновлено! Тепер підключіть силову батарею (LiPo) для налаштування пресету, ESC та перевірки моторів.',
                pollVoltageFn: () => readBatteryVoltage(state.port),
                thresholdV: 5.0
            });
            if (!batteryOk) {
                throw new Error('Продовження скасовано оператором (очікування підключення батареї).');
            }
            // Allow Betaflight's VBAT ADC and battery state machine to settle before entering CLI.
            await delay(1500);
        }
    } catch (err) {
        setStepStatus(0, 'fail');
        setDfuProgress('fail', 0, `Помилка: ${err.message}`);
        throw err;
    }
}
