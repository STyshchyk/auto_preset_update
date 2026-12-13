import { state } from '../core/state.js';

export function showPopup(type, title, message, autoCloseMs = 0, callback = null, options = {}) {
    const isSimplified = document.body && document.body.classList.contains('simplified-mode');

    // In Simplified Mode, suppress all step popups except explicitly permitted ones (e.g. final Save Setup)
    if (isSimplified && !options.allowInSimplified) {
        if (typeof callback === 'function') {
            try {
                callback();
            } catch (err) {
                console.warn('Popup suppressed callback error:', err);
            }
        }
        return;
    }

    const modal = document.getElementById('statusModal');
    const box = document.getElementById('modalBox');
    const closeBtn = document.getElementById('modalCloseBtn');

    if (state.popupTimer) {
        clearTimeout(state.popupTimer);
        state.popupTimer = null;
    }

    box.className = 'modal-box ' + type;
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalMsg').textContent = message;

    if (autoCloseMs > 0) {
        closeBtn.style.display = 'none';
        modal.classList.add('active');
        state.popupTimer = setTimeout(() => {
            closeModal();
            if (typeof callback === 'function') callback();
        }, autoCloseMs);
    } else {
        closeBtn.style.display = 'inline-block';
        modal.classList.add('active');
    }
}

export function closeModal() {
    document.getElementById('statusModal').classList.remove('active');
    if (state.popupTimer) {
        clearTimeout(state.popupTimer);
        state.popupTimer = null;
    }
}

const INSTRUCTIONS_ACK_STORAGE_KEY = 'drone_station_instructions_ack_v1';

/**
 * Checks if the operator has acknowledged reading the instructions.
 * If not, displays a modal dialog requiring confirmation before proceeding.
 * @param {Function} onConfirmed Callback executed once acknowledged
 */
export function ensureInstructionsAcknowledged(onConfirmed) {
    let isAcknowledged = false;
    try {
        isAcknowledged = localStorage.getItem(INSTRUCTIONS_ACK_STORAGE_KEY) === 'true';
    } catch (_) {}
    if (isAcknowledged) {
        if (typeof onConfirmed === 'function') onConfirmed();
        return;
    }

    const modal = document.getElementById('instructionsModal');
    const chk = document.getElementById('chkAgreeInstructions');
    const btnConfirm = document.getElementById('btnConfirmInstructions');
    const btnCancel = document.getElementById('btnCancelInstructions');
    const btnCancelX = document.getElementById('btnCancelInstructionsX');

    if (!modal || !btnConfirm) {
        if (typeof onConfirmed === 'function') onConfirmed();
        return;
    }

    chk.checked = false;
    btnConfirm.disabled = true;

    chk.onchange = () => {
        btnConfirm.disabled = !chk.checked;
    };

    const handleCancel = () => {
        modal.classList.remove('active');
        // Потрапляє сюди без виклику onConfirmed, отже прошивка НЕ розпочинається
    };

    if (btnCancel) btnCancel.onclick = handleCancel;
    if (btnCancelX) btnCancelX.onclick = handleCancel;

    btnConfirm.onclick = () => {
        if (chk.checked) {
            try {
                localStorage.setItem(INSTRUCTIONS_ACK_STORAGE_KEY, 'true');
            } catch (_) {}
            modal.classList.remove('active');
            if (typeof onConfirmed === 'function') onConfirmed();
        }
    };

    modal.classList.add('active');
}

/**
 * Displays an interactive Step 0 confirmation modal (never suppressed in Simplified Mode).
 * @param {{ title: string, message: string, confirmText?: string, cancelText?: string, type?: string }} opts
 * @returns {Promise<boolean>}
 */
export function showStep0ConfirmModal({
    title,
    message,
    confirmText = 'Підтвердити',
    cancelText = 'Скасувати',
    type = 'warning'
}) {
    return new Promise((resolve) => {
        const modal = document.getElementById('step0Modal');
        const box = document.getElementById('step0ModalBox');
        const titleEl = document.getElementById('step0ModalTitle');
        const msgEl = document.getElementById('step0ModalMsg');
        const liveEl = document.getElementById('step0ModalLiveStatus');
        const btnConfirm = document.getElementById('step0ModalConfirmBtn');
        const btnCancel = document.getElementById('step0ModalCancelBtn');

        if (!modal || !btnConfirm || !btnCancel) {
            resolve(true);
            return;
        }

        if (box) box.className = `modal-box ${type}`;
        if (titleEl) titleEl.textContent = title;
        if (msgEl) msgEl.textContent = message;
        if (liveEl) {
            liveEl.style.display = 'none';
            liveEl.textContent = '';
        }

        btnConfirm.textContent = confirmText;
        btnCancel.textContent = cancelText;
        btnConfirm.disabled = false;

        const cleanup = (result) => {
            modal.classList.remove('active');
            btnConfirm.onclick = null;
            btnCancel.onclick = null;
            resolve(result);
        };

        btnConfirm.onclick = () => cleanup(true);
        btnCancel.onclick = () => cleanup(false);
        modal.classList.add('active');
    });
}

/**
 * Displays a 1-click action modal (e.g., Chrome WebUSB device picker requiring a user gesture).
 * @param {{ title: string, message: string, actionText?: string, cancelText?: string, onAction: () => Promise<any> }} opts
 * @returns {Promise<any>}
 */
export function showStep0ActionModal({
    title,
    message,
    actionText = 'Обрати DFU пристрій',
    cancelText = 'Скасувати',
    onAction
}) {
    return new Promise((resolve, reject) => {
        const modal = document.getElementById('step0Modal');
        const box = document.getElementById('step0ModalBox');
        const titleEl = document.getElementById('step0ModalTitle');
        const msgEl = document.getElementById('step0ModalMsg');
        const liveEl = document.getElementById('step0ModalLiveStatus');
        const btnConfirm = document.getElementById('step0ModalConfirmBtn');
        const btnCancel = document.getElementById('step0ModalCancelBtn');

        if (!modal || !btnConfirm || !btnCancel) {
            reject(new Error('Модальне вікно Step 0 не знайдено.'));
            return;
        }

        if (box) box.className = 'modal-box info';
        if (titleEl) titleEl.textContent = title;
        if (msgEl) msgEl.textContent = message;
        if (liveEl) {
            liveEl.style.display = 'none';
            liveEl.textContent = '';
        }

        btnConfirm.textContent = actionText;
        btnCancel.textContent = cancelText;
        btnConfirm.disabled = false;

        const cleanup = () => {
            modal.classList.remove('active');
            btnConfirm.onclick = null;
            btnCancel.onclick = null;
        };

        btnConfirm.onclick = async () => {
            btnConfirm.disabled = true;
            try {
                const res = await onAction();
                cleanup();
                resolve(res);
            } catch (err) {
                btnConfirm.disabled = false;
                if (liveEl) {
                    liveEl.style.display = 'inline-flex';
                    liveEl.textContent = err.message || 'Помилка вибору пристрою';
                }
            }
        };

        btnCancel.onclick = () => {
            cleanup();
            reject(new Error('Вибір DFU пристрою скасовано оператором.'));
        };

        modal.classList.add('active');
    });
}

/**
 * Displays the Post-DFU battery connection prompt and polls FC voltage via MSP.
 * Auto-resolves true when voltage >= thresholdV, or on manual Continue click.
 * @param {{ title: string, message: string, pollVoltageFn: () => Promise<number|null>, thresholdV?: number }} opts
 * @returns {Promise<boolean>}
 */
export function showStep0BatteryModal({
    title,
    message,
    pollVoltageFn,
    thresholdV = 5.0
}) {
    return new Promise((resolve) => {
        const modal = document.getElementById('step0Modal');
        const box = document.getElementById('step0ModalBox');
        const titleEl = document.getElementById('step0ModalTitle');
        const msgEl = document.getElementById('step0ModalMsg');
        const liveEl = document.getElementById('step0ModalLiveStatus');
        const btnConfirm = document.getElementById('step0ModalConfirmBtn');
        const btnCancel = document.getElementById('step0ModalCancelBtn');

        if (!modal || !btnConfirm || !btnCancel) {
            resolve(true);
            return;
        }

        if (box) box.className = 'modal-box warning';
        if (titleEl) titleEl.textContent = title;
        if (msgEl) msgEl.textContent = message;
        if (liveEl) {
            liveEl.style.display = 'inline-flex';
            liveEl.textContent = '🔋 Очікування LiPo (перевірка напруги...)';
        }

        btnConfirm.textContent = 'Батарею підключено — Продовжити';
        btnCancel.textContent = 'Скасувати';
        btnConfirm.disabled = false;

        let settled = false;
        let timerId = null;

        const cleanup = (result) => {
            if (settled) return;
            settled = true;
            if (timerId) {
                clearInterval(timerId);
                timerId = null;
            }
            modal.classList.remove('active');
            btnConfirm.onclick = null;
            btnCancel.onclick = null;
            resolve(result);
        };

        const checkVoltage = async () => {
            if (settled || typeof pollVoltageFn !== 'function') return;
            try {
                const v = await pollVoltageFn();
                if (settled) return;
                if (typeof v === 'number' && !Number.isNaN(v)) {
                    if (liveEl) {
                        liveEl.textContent = `🔋 Поточна напруга: ${v.toFixed(1)} V`;
                    }
                    if (v >= thresholdV) {
                        cleanup(true);
                    }
                }
            } catch (_) {
                // Ignore transient serial read errors while waiting for battery
            }
        };

        btnConfirm.onclick = () => cleanup(true);
        btnCancel.onclick = () => cleanup(false);
        modal.classList.add('active');

        checkVoltage();
        timerId = setInterval(checkVoltage, 600);
    });
}
