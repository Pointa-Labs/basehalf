/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

import assert from 'assert';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/test/common/utils.js';
import { BaseHalfBoardUsbRecord, baseHalfBoardUsbPollFrames, decodeBaseHalfBoardHidReport, readBaseHalfBoardHidLayout, readBaseHalfBoardUsbConfiguration, readBaseHalfBoardUsbDevice, readBaseHalfBoardUsbString } from '../../common/basehalfBoardUsb.js';

/**
 * What the run's host makes of a device (docs/specs/board-running.md, "USB",
 * D212): its descriptors read by USB 2.0, a HID interface's report
 * descriptor read by HID 1.11, each report decoded by it, the host's polls,
 * and the report's `usb`. The report descriptors are those TinyUSB's macros
 * give a keyboard, a consumer control, and a mouse, each with its report ID.
 */
suite('BaseHalf boards: USB as the run\'s host reads it (D212)', () => {
	ensureNoDisposablesAreLeakedInTestSuite();

	const keyboard = [
		0x05, 0x01, 0x09, 0x06, 0xa1, 0x01, 0x85, 0x01,
		0x05, 0x07, 0x19, 0xe0, 0x29, 0xe7, 0x15, 0x00, 0x25, 0x01, 0x95, 0x08, 0x75, 0x01, 0x81, 0x02,
		0x95, 0x01, 0x75, 0x08, 0x81, 0x01,
		0x05, 0x08, 0x19, 0x01, 0x29, 0x05, 0x95, 0x05, 0x75, 0x01, 0x91, 0x02, 0x95, 0x01, 0x75, 0x03, 0x91, 0x01,
		0x05, 0x07, 0x19, 0x00, 0x2a, 0xff, 0x00, 0x15, 0x00, 0x26, 0xff, 0x00, 0x95, 0x06, 0x75, 0x08, 0x81, 0x00,
		0xc0
	];
	const consumer = [
		0x05, 0x0c, 0x09, 0x01, 0xa1, 0x01, 0x85, 0x02,
		0x15, 0x00, 0x26, 0xff, 0x03, 0x19, 0x00, 0x2a, 0xff, 0x03, 0x95, 0x01, 0x75, 0x10, 0x81, 0x00,
		0xc0
	];
	const mouse = [
		0x05, 0x01, 0x09, 0x02, 0xa1, 0x01, 0x85, 0x03, 0x09, 0x01, 0xa1, 0x00,
		0x05, 0x09, 0x19, 0x01, 0x29, 0x05, 0x15, 0x00, 0x25, 0x01, 0x95, 0x05, 0x75, 0x01, 0x81, 0x02,
		0x95, 0x01, 0x75, 0x03, 0x81, 0x01,
		0x05, 0x01, 0x09, 0x30, 0x09, 0x31, 0x15, 0x81, 0x25, 0x7f, 0x95, 0x02, 0x75, 0x08, 0x81, 0x06,
		0x09, 0x38, 0x15, 0x81, 0x25, 0x7f, 0x95, 0x01, 0x75, 0x08, 0x81, 0x06,
		0x05, 0x0c, 0x0a, 0x38, 0x02, 0x15, 0x81, 0x25, 0x7f, 0x95, 0x01, 0x75, 0x08, 0x81, 0x06,
		0xc0, 0xc0
	];
	const layout = readBaseHalfBoardHidLayout(new Uint8Array([...keyboard, ...consumer, ...mouse]));
	const decode = (...bytes: number[]) => decodeBaseHalfBoardHidReport(layout, new Uint8Array(bytes));

	test('a report descriptor gives each report ID what its application collection is', () => {
		assert.deepStrictEqual([layout.ids, [...layout.reports].map(([id, report]) => [id, report.is])], [true, [[1, 'keyboard'], [2, 'consumer control'], [3, 'mouse']]]);
	});

	test('a keyboard\'s report gives its modifiers and its keys by their names, and none where none is held', () => {
		assert.deepStrictEqual(decode(0x01, 0x02, 0x00, 0x04, 0x68, 0x00, 0x00, 0x00, 0x00), { report: 1, keys: ['Left Shift', 'A', 'F13'] });
		assert.deepStrictEqual(decode(0x01, 0x00, 0x00, 0x28, 0x29, 0x2c, 0x3a, 0x4f, 0xe7), { report: 1, keys: ['Enter', 'Escape', 'Space', 'F1', 'Right Arrow', 'Right GUI'] });
		assert.deepStrictEqual(decode(0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00), { report: 1, keys: [] });
	});

	test('a consumer control\'s report gives its usage by its name, an unnamed one by its page and number', () => {
		assert.deepStrictEqual([decode(0x02, 0xe9, 0x00), decode(0x02, 0xea, 0x00), decode(0x02, 0xe2, 0x00), decode(0x02, 0x00, 0x00), decode(0x02, 0x23, 0x01)], [
			{ report: 2, consumer: ['Volume Increment'] }, { report: 2, consumer: ['Volume Decrement'] }, { report: 2, consumer: ['Mute'] },
			{ report: 2, consumer: [] }, { report: 2, consumer: ['0x0c:0x0123'] }
		]);
	});

	test('a mouse\'s report gives its buttons and its moves, signed, with its wheel and its pan', () => {
		assert.deepStrictEqual(decode(0x03, 0x05, 0x05, 0xfb, 0x01, 0xff), { report: 3, buttons: [1, 3], moves: { x: 5, y: -5, wheel: 1, pan: -1 } });
		assert.deepStrictEqual(decode(0x03, 0x00, 0x00, 0x00, 0x00, 0x00), { report: 3, buttons: [], moves: { x: 0, y: 0, wheel: 0, pan: 0 } });
	});

	test('a device descriptor, a configuration with its interfaces, endpoints, and HID descriptor, and a string are read by USB 2.0', () => {
		const device = readBaseHalfBoardUsbDevice(new Uint8Array([18, 1, 0x00, 0x02, 0xef, 0x02, 0x01, 64, 0x8a, 0x2e, 0x0b, 0xf0, 0x00, 0x01, 1, 2, 3, 1]));
		assert.deepStrictEqual(device, { usb: 0x200, deviceClass: 0xef, packet0: 64, vendor: 0x2e8a, product: 0xf00b, release: 0x100, manufacturer: 1, name: 2, serial: 3, configurations: 1 });
		const configuration = readBaseHalfBoardUsbConfiguration(new Uint8Array([
			9, 2, 34, 0, 1, 1, 0, 0x80, 50,
			9, 4, 0, 0, 1, 3, 1, 1, 0,
			9, 0x21, 0x11, 0x01, 0, 1, 0x22, 63, 0,
			7, 5, 0x81, 3, 8, 0, 10
		]));
		assert.deepStrictEqual(configuration, { total: 34, value: 1, selfPowered: false, milliamps: 100, interfaces: [{ number: 0, interfaceClass: 3, subclass: 1, protocol: 1, reportLength: 63, endpoints: [{ address: 0x81, type: 'interrupt', bytes: 8, interval: 10 }] }] });
		assert.strictEqual(readBaseHalfBoardUsbString(new Uint8Array([10, 3, 0x4b, 0, 0x65, 0, 0x79, 0, 0x73, 0])), 'Keys');
	});

	test('the host polls an interrupt endpoint every power of two of frames not above its interval', () => {
		assert.deepStrictEqual([1, 2, 3, 4, 7, 8, 10, 16, 32, 255].map(baseHalfBoardUsbPollFrames), [1, 2, 2, 4, 4, 8, 8, 16, 32, 128]);
	});

	test('the report gives a device that attached, with its descriptors, its interfaces, its reports decoded, and what it refused', () => {
		const record = new BaseHalfBoardUsbRecord(200, value => Math.round(value * 1e6) / 1e6);
		const device = new Uint8Array([18, 1, 0x00, 0x02, 0x00, 0x00, 0x00, 64, 0x8a, 0x2e, 0x0b, 0xf0, 0x00, 0x01, 1, 2, 0, 1]);
		const configuration = new Uint8Array([9, 2, 34, 0, 1, 1, 0, 0x80, 250, 9, 4, 2, 0, 1, 3, 0, 0, 0, 9, 0x21, 0x11, 0x01, 0, 1, 0x22, 25, 0, 7, 5, 0x83, 3, 64, 0, 10]);
		const text = (value: string) => new Uint8Array([2 + 2 * value.length, 3, ...[...value].flatMap(letter => [letter.charCodeAt(0), 0])]);
		record.hear({ is: 'attached', settled: 0.1 }, 0.112);
		record.hear({ is: 'configured', device, configuration, strings: [{ index: 1, bytes: text('Maker') }, { index: 2, bytes: text('Keys') }] }, 0.19);
		record.hear({ is: 'refused', request: 'SET_IDLE(interface 2)', why: 'stalled' }, 0.191);
		record.hear({ is: 'report descriptor', interface: 2, descriptor: new Uint8Array(consumer) }, 0.192);
		record.hear({ is: 'report', interface: 2, bytes: new Uint8Array([0x02, 0xe2, 0x00]) }, 0.3);
		record.detach(0.5);
		assert.deepStrictEqual(record.report(), [{
			attached: 0.012, configured: 0.19, detached: 0.5,
			device: { vendor: '2e8a', product: 'f00b', release: '1.00', manufacturer: 'Maker', name: 'Keys' },
			configuration: { value: 1, amps: 0.5, selfPowered: false },
			interfaces: [{ number: 2, class: 'HID', endpoints: [{ address: '0x83', type: 'interrupt', bytes: 64, every: 0.008 }], reports: [{ id: 2, is: 'consumer control' }] }],
			hid: [{ at: 0.3, interface: 2, bytes: '02 e2 00', report: 2, consumer: ['Mute'] }],
			refused: [{ request: 'SET_IDLE(interface 2)', at: 0.191, why: 'the device stalled it' }]
		}]);
	});
});
