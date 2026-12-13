/**
 * WebUSB STM32 DFU 1.1a Flashing & Readback Verification Engine
 * Target: STM32 BOOTLOADER (VID 0x0483, PID 0xDF11)
 */

export const STM32_DFU_FILTER = { vendorId: 0x0483, productId: 0xdf11 };

// DFU 1.1a Class-Specific Requests
const DFU_DNLOAD    = 0x01;
const DFU_UPLOAD    = 0x02;
const DFU_GETSTATUS = 0x03;
const DFU_CLRSTATUS = 0x04;
const DFU_ABORT     = 0x06;

// DFU Device States
const STATE_DFU_IDLE        = 2;
const STATE_DFU_DNLOAD_IDLE = 5;
const STATE_DFU_ERROR       = 10;

// STM32 DfuSe Special Commands (sent with wValue = 0)
const DFUSE_CMD_SET_ADDRESS = 0x21;
const DFUSE_CMD_ERASE       = 0x41;

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatHexAddr(addr) {
    return '0x' + (addr >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

async function dfuControlOut(device, interfaceNumber, request, value, data = new Uint8Array(0)) {
    let res;
    try {
        res = await device.controlTransferOut({
            requestType: 'class',
            recipient: 'interface',
            request,
            value,
            index: interfaceNumber
        }, data);
    } catch (err) {
        const wrapped = new Error(`DFU controlTransferOut (req=0x${request.toString(16)}, val=${value}, len=${data.length}): ${err.message}`);
        wrapped.name = err.name || 'Error';
        throw wrapped;
    }
    if (res && res.status && res.status !== 'ok') {
        throw new Error(`DFU controlTransferOut failed (req=0x${request.toString(16)}, status=${res.status})`);
    }
    return res;
}

async function dfuControlIn(device, interfaceNumber, request, value, length) {
    let res;
    try {
        res = await device.controlTransferIn({
            requestType: 'class',
            recipient: 'interface',
            request,
            value,
            index: interfaceNumber
        }, length);
    } catch (err) {
        const wrapped = new Error(`DFU controlTransferIn (req=0x${request.toString(16)}, val=${value}, len=${length}): ${err.message}`);
        wrapped.name = err.name || 'Error';
        throw wrapped;
    }
    if (!res || (res.status && res.status !== 'ok')) {
        throw new Error(`DFU controlTransferIn failed (req=0x${request.toString(16)}, status=${res?.status})`);
    }
    return new Uint8Array(res.data.buffer, res.data.byteOffset, res.data.byteLength);
}

async function getStatus(device, interfaceNumber) {
    const bytes = await dfuControlIn(device, interfaceNumber, DFU_GETSTATUS, 0, 6);
    const status = bytes[0];
    const pollTimeout = bytes[1] | (bytes[2] << 8) | (bytes[3] << 16);
    const state = bytes[4];
    return { status, pollTimeout, state };
}

async function pollUntilState(device, interfaceNumber, targetStates, maxWaitMs = 45000) {
    const allowed = Array.isArray(targetStates) ? targetStates : [targetStates];
    const deadline = Date.now() + maxWaitMs;
    let transientErrors = 0;
    while (true) {
        let st;
        try {
            st = await getStatus(device, interfaceNumber);
            transientErrors = 0;
        } catch (err) {
            const isTransient = err && (err.name === 'NetworkError' || /transfer error/i.test(err.message));
            if (isTransient && device.opened !== false && Date.now() < deadline && transientErrors < 10) {
                transientErrors += 1;
                await sleep(500);
                continue;
            }
            throw err;
        }
        if (st.state === STATE_DFU_ERROR || st.status !== 0) {
            throw new Error(`Помилка DFU пристрою (state=${st.state}, status=${st.status}).`);
        }
        if (allowed.includes(st.state)) {
            return st;
        }
        if (Date.now() > deadline) {
            throw new Error(`Таймаут очікування стану DFU (поточний state=${st.state}).`);
        }
        const remaining = Math.max(0, deadline - Date.now());
        const waitMs = Math.min(Math.max(st.pollTimeout || 10, 5), Math.max(remaining, 5));
        await sleep(waitMs);
    }
}

async function ensureDfuIdle(device, interfaceNumber) {
    let st = await getStatus(device, interfaceNumber);
    if (st.state === STATE_DFU_ERROR) {
        await dfuControlOut(device, interfaceNumber, DFU_CLRSTATUS, 0);
        st = await getStatus(device, interfaceNumber);
    }
    if (st.state !== STATE_DFU_IDLE) {
        await dfuControlOut(device, interfaceNumber, DFU_ABORT, 0);
        await pollUntilState(device, interfaceNumber, STATE_DFU_IDLE, 5000);
    }
}

async function setAddressPointer(device, interfaceNumber, address) {
    const payload = new Uint8Array([
        DFUSE_CMD_SET_ADDRESS,
        address & 0xff,
        (address >>> 8) & 0xff,
        (address >>> 16) & 0xff,
        (address >>> 24) & 0xff
    ]);
    await dfuControlOut(device, interfaceNumber, DFU_DNLOAD, 0, payload);
    await pollUntilState(device, interfaceNumber, [STATE_DFU_DNLOAD_IDLE, STATE_DFU_IDLE]);
}

async function massErase(device, interfaceNumber) {
    await dfuControlOut(device, interfaceNumber, DFU_DNLOAD, 0, new Uint8Array([DFUSE_CMD_ERASE]));
    await pollUntilState(device, interfaceNumber, [STATE_DFU_DNLOAD_IDLE, STATE_DFU_IDLE], 45000);
}

/**
 * Flashes parsed Intel HEX onto an STM32 DFU WebUSB device, verifies byte-for-byte readback,
 * and sends DFU Leave to reboot back into Betaflight.
 *
 * @param {USBDevice} device
 * @param {{ blocks: Array<{ address: number, data: Uint8Array }>, bytesTotal: number, startLinearAddress: number | null }} parsedHex
 * @param {{ onProgress?: (info: { phase: string, percent: number, bytesDone?: number, bytesTotal?: number }) => void, log?: (msg: string) => void, transferSize?: number, interfaceNumber?: number }} [options]
 */
export async function flashStm32Dfu(device, parsedHex, options = {}) {
    const {
        onProgress = () => {},
        log = () => {},
        transferSize = 2048,
        interfaceNumber = 0
    } = options;

    if (!device) {
        throw new Error('DFU пристрій не вибрано.');
    }
    if (!parsedHex || !parsedHex.blocks || parsedHex.blocks.length === 0) {
        throw new Error('Немає блоків прошивки для запису.');
    }

    await device.open();
    try {
        if (device.configuration === null && typeof device.selectConfiguration === 'function') {
            await device.selectConfiguration(1);
        }
        await device.claimInterface(interfaceNumber);
        if (typeof device.selectAlternateInterface === 'function') {
            await device.selectAlternateInterface(interfaceNumber, 0);
        }
        await ensureDfuIdle(device, interfaceNumber);

        // 1. Full Chip Erase
        log('[DFU] Очищення пам\'яті (Full Chip Erase)...');
        onProgress({ phase: 'erase', percent: 0, bytesDone: 0, bytesTotal: parsedHex.bytesTotal });
        await massErase(device, interfaceNumber);
        onProgress({ phase: 'erase', percent: 100, bytesDone: 0, bytesTotal: parsedHex.bytesTotal });

        // 2. Write Flash Blocks
        log(`[DFU] Запис прошивки (${parsedHex.bytesTotal} байт у ${parsedHex.blocks.length} блоках)...`);
        let bytesWritten = 0;
        for (const block of parsedHex.blocks) {
            let offset = 0;
            let blockNum = 2;
            await setAddressPointer(device, interfaceNumber, block.address);
            while (offset < block.data.length) {
                if (blockNum > 0xffff) {
                    await setAddressPointer(device, interfaceNumber, block.address + offset);
                    blockNum = 2;
                }
                const chunk = block.data.subarray(offset, offset + transferSize);
                await dfuControlOut(device, interfaceNumber, DFU_DNLOAD, blockNum, chunk);
                await pollUntilState(device, interfaceNumber, [STATE_DFU_DNLOAD_IDLE, STATE_DFU_IDLE]);
                blockNum += 1;
                offset += chunk.length;
                bytesWritten += chunk.length;
                const percent = Math.round((bytesWritten / parsedHex.bytesTotal) * 100);
                onProgress({
                    phase: 'write',
                    percent,
                    bytesDone: bytesWritten,
                    bytesTotal: parsedHex.bytesTotal
                });
            }
        }

        // 3. Readback Verification
        log('[DFU] Перевірка записаної прошивки (Readback Verify)...');
        await dfuControlOut(device, interfaceNumber, DFU_ABORT, 0);
        await pollUntilState(device, interfaceNumber, STATE_DFU_IDLE, 5000);

        let bytesVerified = 0;
        for (const block of parsedHex.blocks) {
            let offset = 0;
            let blockNum = 2;
            await setAddressPointer(device, interfaceNumber, block.address);
            await dfuControlOut(device, interfaceNumber, DFU_ABORT, 0);
            await pollUntilState(device, interfaceNumber, STATE_DFU_IDLE, 5000);

            while (offset < block.data.length) {
                if (blockNum > 0xffff) {
                    await dfuControlOut(device, interfaceNumber, DFU_ABORT, 0);
                    await pollUntilState(device, interfaceNumber, STATE_DFU_IDLE, 5000);
                    await setAddressPointer(device, interfaceNumber, block.address + offset);
                    await dfuControlOut(device, interfaceNumber, DFU_ABORT, 0);
                    await pollUntilState(device, interfaceNumber, STATE_DFU_IDLE, 5000);
                    blockNum = 2;
                }
                const expectedChunk = block.data.subarray(offset, offset + transferSize);
                const actualChunk = await dfuControlIn(
                    device,
                    interfaceNumber,
                    DFU_UPLOAD,
                    blockNum,
                    expectedChunk.length
                );
                blockNum += 1;

                if (actualChunk.length !== expectedChunk.length) {
                    throw new Error(
                        `Помилка перевірки DFU за адресою ${formatHexAddr(block.address + offset)}: очікувалось ${expectedChunk.length} байт, отримано ${actualChunk.length}.`
                    );
                }

                for (let i = 0; i < expectedChunk.length; i++) {
                    if (actualChunk[i] !== expectedChunk[i]) {
                        throw new Error(
                            `Розбіжність перевірки DFU за адресою ${formatHexAddr(block.address + offset + i)}: очікувалось 0x${expectedChunk[i].toString(16).padStart(2, '0')}, отримано 0x${actualChunk[i].toString(16).padStart(2, '0')}.`
                        );
                    }
                }

                offset += expectedChunk.length;
                bytesVerified += expectedChunk.length;
                const percent = Math.round((bytesVerified / parsedHex.bytesTotal) * 100);
                onProgress({
                    phase: 'verify',
                    percent,
                    bytesDone: bytesVerified,
                    bytesTotal: parsedHex.bytesTotal
                });
            }

            await dfuControlOut(device, interfaceNumber, DFU_ABORT, 0);
            await pollUntilState(device, interfaceNumber, STATE_DFU_IDLE, 5000);
        }

        // 4. DFU Leave (Reboot back to Betaflight)
        const jumpAddress = parsedHex.startLinearAddress || parsedHex.blocks[0].address || 0x08000000;
        log(`[DFU] Завершення DFU та перезавантаження (Leave -> ${formatHexAddr(jumpAddress)})...`);
        onProgress({ phase: 'leave', percent: 100, bytesDone: parsedHex.bytesTotal, bytesTotal: parsedHex.bytesTotal });

        await dfuControlOut(device, interfaceNumber, DFU_ABORT, 0);
        await pollUntilState(device, interfaceNumber, STATE_DFU_IDLE, 5000);
        await setAddressPointer(device, interfaceNumber, jumpAddress);
        await dfuControlOut(device, interfaceNumber, DFU_DNLOAD, 0, new Uint8Array(0));
        try {
            await getStatus(device, interfaceNumber);
        } catch (_) {
            // Expected: STM32 resets USB immediately upon DFU Leave
        }
    } finally {
        try {
            if (typeof device.releaseInterface === 'function') {
                await device.releaseInterface(interfaceNumber);
            }
        } catch (_) {}
        try {
            if (typeof device.close === 'function') {
                await device.close();
            }
        } catch (_) {}
    }
}
