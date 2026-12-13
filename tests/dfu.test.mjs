import test from 'node:test';
import assert from 'node:assert/strict';

import { parseIntelHex } from '../js/dfu/hexParser.js';
import { flashStm32Dfu } from '../js/dfu/stm32dfu.js';

function makeHexLine(byteCount, addr, type, dataBytes) {
    const bytes = [byteCount, (addr >> 8) & 0xff, addr & 0xff, type, ...dataBytes];
    const sum = bytes.reduce((a, b) => (a + b) & 0xff, 0);
    const checksum = ((~sum + 1) & 0xff);
    bytes.push(checksum);
    return ':' + bytes.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join('');
}

test('parseIntelHex parses extended linear addresses, contiguous blocks, and start linear address', () => {
    const hex = [
        makeHexLine(2, 0x0000, 0x04, [0x08, 0x00]), // 0x08000000
        makeHexLine(4, 0x0000, 0x00, [0x01, 0x02, 0x03, 0x04]),
        makeHexLine(4, 0x0004, 0x00, [0x05, 0x06, 0x07, 0x08]), // contiguous
        makeHexLine(2, 0x0000, 0x00, [0xAA, 0xBB]), // non-contiguous -> new block? No, addr 0x08000000 < 0x08000008, let's use 0x0100
        makeHexLine(4, 0x0000, 0x05, [0x08, 0x00, 0x00, 0x01]),
        makeHexLine(0, 0x0000, 0x01, [])
    ];
    // Replace line 3 with non-contiguous 0x0100
    hex[3] = makeHexLine(2, 0x0100, 0x00, [0xAA, 0xBB]);

    const parsed = parseIntelHex(hex.join('\n'));
    assert.equal(parsed.blocks.length, 2);
    assert.equal(parsed.blocks[0].address, 0x08000000);
    assert.deepEqual(Array.from(parsed.blocks[0].data), [1, 2, 3, 4, 5, 6, 7, 8]);
    assert.equal(parsed.blocks[1].address, 0x08000100);
    assert.deepEqual(Array.from(parsed.blocks[1].data), [0xaa, 0xbb]);
    assert.equal(parsed.bytesTotal, 10);
    assert.equal(parsed.startLinearAddress, 0x08000001);
});

test('parseIntelHex rejects bad checksum and empty input', () => {
    assert.throws(() => parseIntelHex(''), /Порожній/);
    assert.throws(() => parseIntelHex(':020000040800F1'), /контрольної суми/);
});

function createMockDfuDevice({ corruptReadback = false } = {}) {
    const memory = new Map();
    let currentAddr = 0x08000000;
    let state = 2; // dfuIDLE
    let erased = false;
    let left = false;

    return {
        get erased() { return erased; },
        get left() { return left; },
        configuration: { configurationValue: 1 },
        async open() {},
        async close() {},
        async claimInterface() {},
        async releaseInterface() {},
        async controlTransferOut({ request, value }, data) {
            const bytes = data instanceof Uint8Array ? data : new Uint8Array(data || []);
            if (request === 0x04 || request === 0x06) { // CLRSTATUS / ABORT
                state = 2;
                return { status: 'ok' };
            }
            if (request === 0x01) { // DFU_DNLOAD
                if (state === 9) {
                    throw new Error('DFU_DNLOAD illegal in dfuUPLOAD-IDLE');
                }
                if (value === 0) {
                    if (bytes.length === 0) {
                        left = true;
                        state = 5;
                        return { status: 'ok' };
                    }
                    if (bytes[0] === 0x41) {
                        erased = true;
                        memory.clear();
                        state = 5;
                        return { status: 'ok' };
                    }
                    if (bytes[0] === 0x21) {
                        currentAddr = (bytes[1] | (bytes[2] << 8) | (bytes[3] << 16) | (bytes[4] << 24)) >>> 0;
                        state = 5;
                        return { status: 'ok' };
                    }
                } else if (value >= 2) {
                    const offset = (value - 2) * 4;
                    for (let i = 0; i < bytes.length; i++) {
                        memory.set((currentAddr + offset + i) >>> 0, bytes[i]);
                    }
                    state = 5;
                    return { status: 'ok' };
                }
            }
            return { status: 'ok' };
        },
        async controlTransferIn({ request, value }, length) {
            if (request === 0x03) { // DFU_GETSTATUS
                return { status: 'ok', data: new DataView(new Uint8Array([0, 1, 0, 0, state, 0]).buffer) };
            }
            if (request === 0x02) { // DFU_UPLOAD
                state = 9; // dfuUPLOAD-IDLE
                const offset = (value - 2) * 4;
                const out = new Uint8Array(length);
                for (let i = 0; i < length; i++) {
                    out[i] = memory.get((currentAddr + offset + i) >>> 0) ?? 0xff;
                }
                if (corruptReadback && out.length > 0) {
                    out[0] ^= 0xff;
                }
                return { status: 'ok', data: new DataView(out.buffer) };
            }
            return { status: 'ok', data: new DataView(new Uint8Array(0).buffer) };
        }
    };
}

test('flashStm32Dfu erases, writes, verifies readback, and leaves DFU', async () => {
    const device = createMockDfuDevice();
    const parsedHex = {
        blocks: [{ address: 0x08000000, data: new Uint8Array([10, 20, 30, 40, 50, 60]) }],
        bytesTotal: 6,
        startLinearAddress: 0x08000000
    };

    const phases = [];
    await flashStm32Dfu(device, parsedHex, {
        transferSize: 4,
        onProgress: (p) => phases.push(p.phase)
    });

    assert.equal(device.erased, true);
    assert.equal(device.left, true);
    assert.ok(phases.includes('erase'));
    assert.ok(phases.includes('write'));
    assert.ok(phases.includes('verify'));
    assert.ok(phases.includes('leave'));
});

test('flashStm32Dfu throws on readback verification mismatch', async () => {
    const device = createMockDfuDevice({ corruptReadback: true });
    const parsedHex = {
        blocks: [{ address: 0x08000000, data: new Uint8Array([10, 20, 30, 40]) }],
        bytesTotal: 4,
        startLinearAddress: 0x08000000
    };

    await assert.rejects(
        () => flashStm32Dfu(device, parsedHex, { transferSize: 4 }),
        /Розбіжність перевірки DFU/
    );
});

test('flashStm32Dfu respects bwPollTimeout > 500ms and recovers from transient transfer errors during massErase', async () => {
    const baseDevice = createMockDfuDevice();
    let eraseBusyRemaining = 2; // 1st GETSTATUS: dfuDNBUSY (600ms), 2nd GETSTATUS: transient NetworkError, 3rd: dfuDNLOAD-IDLE
    let lastBusyPollAt = 0;
    let pollElapsedMs = 0;

    const device = {
        ...baseDevice,
        opened: true,
        async controlTransferIn(setup, length) {
            if (setup.request === 0x03 && baseDevice.erased && eraseBusyRemaining > 0) {
                if (eraseBusyRemaining === 2) {
                    eraseBusyRemaining -= 1;
                    lastBusyPollAt = Date.now();
                    // state=4 (dfuDNBUSY), bwPollTimeout = 600ms (0x58, 0x02, 0x00)
                    return { status: 'ok', data: new DataView(new Uint8Array([0, 0x58, 0x02, 0x00, 4, 0]).buffer) };
                }
                if (eraseBusyRemaining === 1) {
                    eraseBusyRemaining -= 1;
                    pollElapsedMs = Date.now() - lastBusyPollAt;
                    const err = new Error("Failed to execute 'controlTransferIn' on 'USBDevice': A transfer error has occurred.");
                    err.name = 'NetworkError';
                    throw err;
                }
            }
            return baseDevice.controlTransferIn(setup, length);
        }
    };

    const parsedHex = {
        blocks: [{ address: 0x08000000, data: new Uint8Array([10, 20, 30, 40]) }],
        bytesTotal: 4,
        startLinearAddress: 0x08000000
    };

    await flashStm32Dfu(device, parsedHex, { transferSize: 4 });
    assert.ok(pollElapsedMs >= 550, `Expected poll wait >= 550ms, got ${pollElapsedMs}ms`);
    assert.equal(baseDevice.left, true);
});

test('flashStm32Dfu defaults to 1024-byte transfers and succeeds on >1024-byte blocks', async () => {
    const baseDevice = createMockDfuDevice();
    const device = {
        ...baseDevice,
        async controlTransferOut(setup, data) {
            const bytes = data instanceof Uint8Array ? data : new Uint8Array(data || []);
            if (bytes.length > 1024) {
                throw new Error('Transfer size exceeds 1024 bytes');
            }
            return baseDevice.controlTransferOut(setup, data);
        },
        async controlTransferIn(setup, length) {
            if (length > 1024) {
                throw new Error('Transfer size exceeds 1024 bytes');
            }
            return baseDevice.controlTransferIn(setup, length);
        }
    };

    const bigBlock = new Uint8Array(1500);
    for (let i = 0; i < bigBlock.length; i++) {
        bigBlock[i] = i & 0xff;
    }

    await flashStm32Dfu(device, {
        blocks: [{ address: 0x08008000, data: bigBlock }],
        bytesTotal: bigBlock.length,
        startLinearAddress: 0x08000000
    });

    assert.equal(baseDevice.erased, true);
    assert.equal(baseDevice.left, true);
});
