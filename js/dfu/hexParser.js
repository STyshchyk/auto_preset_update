/**
 * Intel HEX (.hex) parser for STM32 DFU flashing.
 * Supports record types:
 *  0x00 - Data
 *  0x01 - End Of File
 *  0x02 - Extended Segment Address
 *  0x04 - Extended Linear Address
 *  0x05 - Start Linear Address
 */

/**
 * Parses an Intel HEX string into contiguous memory blocks.
 * @param {string} hexText
 * @returns {{ blocks: Array<{ address: number, data: Uint8Array }>, bytesTotal: number, startLinearAddress: number | null }}
 */
export function parseIntelHex(hexText) {
    if (typeof hexText !== 'string' || !hexText.trim()) {
        throw new Error('Порожній або некоректний файл прошивки (.hex).');
    }

    const lines = hexText.split(/\r?\n/);
    let upperAddress = 0;
    let startLinearAddress = null;
    let eofReached = false;

    const rawChunks = [];

    for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
        const line = lines[lineIdx].trim();
        if (!line) continue;

        if (!line.startsWith(':')) {
            throw new Error(`Некоректний формат Intel HEX у рядку ${lineIdx + 1}: очікувався символ ':'.`);
        }

        const hexBody = line.slice(1);
        if (hexBody.length < 10 || hexBody.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hexBody)) {
            throw new Error(`Пошкоджений запис Intel HEX у рядку ${lineIdx + 1}.`);
        }

        const byteCount = parseInt(hexBody.slice(0, 2), 16);
        const expectedLen = (5 + byteCount) * 2;
        if (hexBody.length !== expectedLen) {
            throw new Error(`Невідповідність довжини запису Intel HEX у рядку ${lineIdx + 1}.`);
        }

        let checksum = 0;
        const recordBytes = new Uint8Array(5 + byteCount);
        for (let i = 0; i < recordBytes.length; i++) {
            const b = parseInt(hexBody.slice(i * 2, i * 2 + 2), 16);
            recordBytes[i] = b;
            checksum = (checksum + b) & 0xff;
        }

        if (checksum !== 0) {
            throw new Error(`Помилка контрольної суми Intel HEX у рядку ${lineIdx + 1}.`);
        }

        const addressOffset = (recordBytes[1] << 8) | recordBytes[2];
        const recordType = recordBytes[3];
        const data = recordBytes.subarray(4, 4 + byteCount);

        if (recordType === 0x00) {
            if (eofReached) continue;
            const fullAddress = (upperAddress + addressOffset) >>> 0;
            if (byteCount > 0) {
                rawChunks.push({ address: fullAddress, data: new Uint8Array(data) });
            }
        } else if (recordType === 0x01) {
            eofReached = true;
            break;
        } else if (recordType === 0x02) {
            if (byteCount !== 2) {
                throw new Error(`Некоректний запис Extended Segment Address у рядку ${lineIdx + 1}.`);
            }
            upperAddress = (((data[0] << 8) | data[1]) << 4) >>> 0;
        } else if (recordType === 0x04) {
            if (byteCount !== 2) {
                throw new Error(`Некоректний запис Extended Linear Address у рядку ${lineIdx + 1}.`);
            }
            upperAddress = (((data[0] << 8) | data[1]) << 16) >>> 0;
        } else if (recordType === 0x05) {
            if (byteCount !== 4) {
                throw new Error(`Некоректний запис Start Linear Address у рядку ${lineIdx + 1}.`);
            }
            startLinearAddress = (
                ((data[0] << 24) | (data[1] << 16) | (data[2] << 8) | data[3]) >>> 0
            );
        }
    }

    if (rawChunks.length === 0) {
        throw new Error('Файл прошивки (.hex) не містить даних для запису.');
    }

    rawChunks.sort((a, b) => a.address - b.address);

    const blocks = [];
    let currentBytes = [];
    let blockStart = rawChunks[0].address;
    let expectedNext = blockStart;

    for (const chunk of rawChunks) {
        if (chunk.address === expectedNext) {
            for (let i = 0; i < chunk.data.length; i++) {
                currentBytes.push(chunk.data[i]);
            }
            expectedNext = (expectedNext + chunk.data.length) >>> 0;
        } else {
            blocks.push({ address: blockStart, data: new Uint8Array(currentBytes) });
            blockStart = chunk.address;
            currentBytes = Array.from(chunk.data);
            expectedNext = (blockStart + chunk.data.length) >>> 0;
        }
    }
    blocks.push({ address: blockStart, data: new Uint8Array(currentBytes) });

    const bytesTotal = blocks.reduce((sum, b) => sum + b.data.length, 0);
    return { blocks, bytesTotal, startLinearAddress };
}
