/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * The firmware the tests of a run use (docs/specs/board-running.md,
 * "Acceptance criteria"), as the Intel HEX files a compiler would write.
 * They were written by hand, instruction by instruction, on 2026-11-29,
 * since the machine had no compiler for these chips, and what each does is
 * said here in place of its source.
 */

/**
 * For an ATmega328P at 16 MHz, 288 bytes:
 * - timer 1 makes a wave of 1 kHz on PB1 by its own output;
 * - its compare interrupt toggles PB5 every quarter of a second;
 * - the serial port sends `hello from avr` and a new line at 9600 baud;
 * - PD2 is read with its pull-up, and PD3 is high while PD2 is low; `D` is
 *   sent when PD2 goes low and `U` when it goes high again.
 */
export const MEASURED_FIRMWARE = [
	':100000000C9435000C9434000C9434000C9434009F',
	':100010000C9434000C9434000C9434000C94340090',
	':100020000C9434000C9434000C9434000C947B0039',
	':100030000C9434000C9434000C9434000C94340070',
	':100040000C9434000C9434000C9434000C94340060',
	':100050000C9434000C9434000C9434000C94340050',
	':100060000C9434000C94340018950FEF0DBF08E089',
	':100070000EBF02E204B908E00AB904E00BB900E0DF',
	':100080000093C50007E60093C40008E00093C10098',
	':1000900006E00093C200E0E1F1E00591003011F0CC',
	':1000A00023D0FBCF0FE1009389000FE3009388007A',
	':1000B00000E40093800009E00093810002E00093D7',
	':1000C0006F0084EF91E044E0789419B11470141734',
	':1000D000E1F3412F103021F05B9805E505D0F5CF15',
	':1000E0005B9A04E401D0F1CF2091C00025FFFCCF42',
	':1000F0000093C60008950F930FB70F93815090405F',
	':1001000019F484EF91E01D9A0F910FBF0F9118958C',
	':1001100068656C6C6F2066726F6D206176720A0084',
	':00000001FF'
].join('\n');

/** The same without the pull-up of PD2: the button's pin is read with nothing holding it. */
export const MEASURED_FIRMWARE_WITHOUT_PULL_UP = [
	':100000000C9435000C9434000C9434000C9434009F',
	':100010000C9434000C9434000C9434000C94340090',
	':100020000C9434000C9434000C9434000C947B0039',
	':100030000C9434000C9434000C9434000C94340070',
	':100040000C9434000C9434000C9434000C94340060',
	':100050000C9434000C9434000C9434000C94340050',
	':100060000C9434000C94340018950FEF0DBF08E089',
	':100070000EBF02E204B908E00AB900E00BB900E0E3',
	':100080000093C50007E60093C40008E00093C10098',
	':1000900006E00093C200E0E1F1E00591003011F0CC',
	':1000A00023D0FBCF0FE1009389000FE3009388007A',
	':1000B00000E40093800009E00093810002E00093D7',
	':1000C0006F0084EF91E044E0789419B11470141734',
	':1000D000E1F3412F103021F05B9805E505D0F5CF15',
	':1000E0005B9A04E401D0F1CF2091C00025FFFCCF42',
	':1000F0000093C60008950F930FB70F93815090405F',
	':1001000019F484EF91E01D9A0F910FBF0F9118958C',
	':1001100068656C6C6F2066726F6D206176720A0084',
	':00000001FF'
].join('\n');

/**
 * For an ATtiny85 at 8 MHz, 88 bytes:
 * - timer 0 clears on its compare at 124 with the clock over 64, a compare
 *   each millisecond, and toggles its own output OC0A on PB0: 500 Hz;
 * - its compare interrupt, the chip's vector 10, counts 250 of them and
 *   toggles PB4 by writing its input register: every quarter of a second;
 * - PB3 is read with its pull-up, and PB1 is high while PB3 is low.
 * It holds the chip's own tables to its data sheet: the port at 0x36 to
 * 0x38, the timer's registers, flags, and vector.
 */
export const TINY_FIRMWARE = [
	':100000000EC0189518951895189518951895189567',
	':10001000189518951CC0189518951895189502E014',
	':100020000EBF0FE50DBF03E107BB08E008BB02E40C',
	':100030000ABD0CE709BD00E109BF03E003BF1AEFE9',
	':100040007894B39902C0C19AFCCFC198FACF1150ED',
	':0800500011F41AEFB49A18959F',
	':00000001FF'
].join('\n');

/**
 * For an ATmega328P at 16 MHz, 214 bytes, with no interrupt: it reads two
 * registers of the part at the address 72 on the I2C bus, writes one back,
 * blinks a light as often as the first says, and then sends back what its
 * serial input takes, in upper case. Block by block, with each
 * instruction:
 *
 * - The stack: `ldi r16, 0xff; out SPL, r16; ldi r16, 0x08; out SPH, r16`.
 * - PB5 as an output: `sbi DDRB, 5`.
 * - The serial port at 9600 baud, eight bits, receiver and transmitter on:
 *   `ldi r16, 0; sts UBRR0H, r16; ldi r16, 103; sts UBRR0L, r16;
 *   ldi r16, 0x18; sts UCSR0B, r16; ldi r16, 0x06; sts UCSR0C, r16`.
 * - The bus at 100 kHz, which is 16 MHz over 16 + 2 * 72:
 *   `ldi r16, 72; sts TWBR, r16`. And `ldi r20, 0`: r20 is how many times
 *   to blink, 0 when nobody answers.
 * - A start, and the address to write: `rcall start; ldi r16, 0x90;
 *   rcall send`. When the status is not that the address was acknowledged,
 *   on to the stop: `lds r18, TWSR; andi r18, 0xf8; cpi r18, 0x18;
 *   brne stop`.
 * - The pointer to register 0: `ldi r16, 0; rcall send`.
 * - A start again, without a stop, and the address to read:
 *   `rcall start; ldi r16, 0x91; rcall send`.
 * - Register 0, acknowledged, into r20, and register 1, the last and not
 *   acknowledged, into r21: `ldi r17, 0xc4; rcall read; mov r20, r16;
 *   ldi r17, 0x84; rcall read; mov r21, r16`.
 * - A start, the address to write, the pointer to register 2, and
 *   register 1 plus one: `rcall start; ldi r16, 0x90; rcall send;
 *   ldi r16, 2; rcall send; mov r16, r21; inc r16; rcall send`.
 * - `stop`: `ldi r16, 0x94; sts TWCR, r16`, and a wait until the stop is
 *   out: `lds r18, TWCR; sbrc r18, 4; rjmp` back.
 * - `blink`: `cpi r20, 0; breq echo; sbi PORTB, 5; rcall delay;
 *   cbi PORTB, 5; rcall delay; dec r20; rjmp blink`: on for 20 ms and off
 *   for 20 ms, r20 times.
 * - `echo`: a wait for a byte, `lds r18, UCSR0A; sbrs r18, 7; rjmp echo`;
 *   the byte, `lds r16, UDR0`; a letter from `a` to `z` made upper case,
 *   `cpi r16, 0x61; brcs put; cpi r16, 0x7b; brcc put; subi r16, 0x20`;
 *   and `put`: `rcall putc; rjmp echo`.
 * - `putc` waits for the sending register to be empty and writes r16:
 *   `lds r18, UCSR0A; sbrs r18, 5; rjmp putc; sts UDR0, r16; ret`.
 * - `start` is `ldi r17, 0xa4` (the flag, a start, the bus on) and on to
 *   `go`; `send` is `sts TWDR, r16; ldi r17, 0x84` (the flag, the bus on)
 *   and `go`: `sts TWCR, r17`, then a wait for the flag,
 *   `lds r18, TWCR; sbrs r18, 7; rjmp` back, and `ret`. `read` is
 *   `rcall go; lds r16, TWDR; ret`.
 * - `delay` counts 64000 rounds of five cycles, 20 ms: `ldi r24, 0x00;
 *   ldi r25, 0xfa; ldi r26, 0x00`, then `subi r24, 1; sbci r25, 0;
 *   sbci r26, 0; brne` back, and `ret`.
 */
export const I2C_SERIAL_FIRMWARE = [
	':100000000FEF0DBF08E00EBF259A00E00093C5007A',
	':1000100007E60093C40008E10093C10006E00093E6',
	':10002000C20008E40093B80040E03DD000E93DD0B4',
	':100030002091B900287F283199F400E036D033D0E0',
	':1000400001E933D014EC3BD0402F14E838D0502FC6',
	':100050002AD000E92AD002E028D0052F039525D028',
	':1000600004E90093BC002091BC0024FDFCCF40308B',
	':1000700031F02D9A28D02D9826D04A95F8CF20918E',
	':10008000C00027FFFCCF0091C600013618F00B37E7',
	':1000900008F4005201D0F3CF2091C00025FFFCCF1F',
	':1000A0000093C600089514EA03C00093BB0014E84F',
	':1000B0001093BC002091BC0027FFFCCF0895F8DF0F',
	':1000C0000091BB00089580E09AEFA0E0815090403D',
	':0600D000A040E1F70895D5',
	':00000001FF'
].join('\n');

/**
 * For an ATmega328P at 16 MHz, 150 bytes, with no interrupt: it sends
 * three bytes on the SPI bus, the third being what came in with the
 * second, then measures PC0 against its supply and sends the reading as
 * four digits and a new line. Block by block, with each instruction:
 *
 * - The stack: `ldi r16, 0xff; out SPL, r16; ldi r16, 0x08; out SPH, r16`.
 * - The serial port at 9600 baud, eight bits, transmitter on:
 *   `ldi r16, 0; sts UBRR0H, r16; ldi r16, 103; sts UBRR0L, r16;
 *   ldi r16, 0x08; sts UCSR0B, r16; ldi r16, 0x06; sts UCSR0C, r16`.
 * - PB2, PB3, and PB5 (the select line, MOSI, and SCK) as outputs:
 *   `ldi r16, 0x2c; out DDRB, r16`. The SPI hardware on, as the master,
 *   with the clock over 16, 1 MHz: `ldi r16, 0x51; out SPCR, r16`.
 * - The bytes: `ldi r16, 0x9f; rcall spi; ldi r16, 0xa5; rcall spi;
 *   rcall spi`. `spi` leaves in r16 what came in, so the third byte out is
 *   what came in with the second.
 * - The measuring: against the supply, channel 0, `ldi r16, 0x40;
 *   sts ADMUX, r16`; on, a start, the clock over 128, `ldi r16, 0xc7;
 *   sts ADCSRA, r16`; a wait until it is done, `lds r18, ADCSRA;
 *   sbrc r18, 6; rjmp` back; and the reading into r25:r24,
 *   `lds r24, ADCL; lds r25, ADCH`.
 * - The digits: for 1000, 100, and 10 in r23:r22, `rcall digit`
 *   (`ldi r22, 0xe8; ldi r23, 0x03; rcall digit; ldi r22, 100; ldi r23, 0;
 *   rcall digit; ldi r22, 10; ldi r23, 0; rcall digit`); the ones as they
 *   are left, `mov r16, r24; subi r16, 0xd0; rcall putc`; and the new
 *   line, `ldi r16, 0x0a; rcall putc`. Then it stands still: `rjmp` to
 *   itself.
 * - `spi`: `out SPDR, r16`, a wait for the flag, `in r18, SPSR;
 *   sbrs r18, 7; rjmp` back, then `in r16, SPDR; ret`.
 * - `digit` counts in r16, from the character `0`, how many times r23:r22
 *   goes into r25:r24: `ldi r16, 0x30`, then `cp r24, r22; cpc r25, r23;
 *   brcs putc; sub r24, r22; sbc r25, r23; inc r16; rjmp` back. It ends in
 *   `putc`, which sends the digit and returns for it.
 * - `putc`: `lds r18, UCSR0A; sbrs r18, 5; rjmp putc; sts UDR0, r16; ret`.
 */
export const SPI_ANALOG_FIRMWARE = [
	':100000000FEF0DBF08E00EBF00E00093C50007E64C',
	':100010000093C40008E00093C10006E00093C20012',
	':100020000CE204B901E50CBD0FE920D005EA1ED0B1',
	':100030001DD000E400937C0007EC00937A0020912F',
	':100040007A0026FDFCCF809178009091790068EECF',
	':1000500073E012D064E670E00FD06AE070E00CD07C',
	':10006000082F005D11D00AE00FD0FFCF0EBD2DB5D7',
	':1000700027FFFDCF0EB5089500E38617970720F000',
	':10008000861B970B0395F9CF2091C00025FFFCCF6D',
	':060090000093C600089574',
	':00000001FF'
].join('\n');

/**
 * For an ATtiny85 at 8 MHz, 28 bytes: it measures PB4 against its supply
 * again and again, and holds PB0 high while PB4 is at half of the supply
 * or more. It holds the chip's own registers of its measuring to its data
 * sheet. Each instruction:
 *
 * - `sbi DDRB, 0`: PB0 is an output.
 * - `ldi r16, 0x22; out ADMUX, r16`: against the supply, the upper eight
 *   bits of the reading in ADCH, channel 2, which is PB4.
 * - `again`: `ldi r16, 0xc6; out ADCSRA, r16`: on, a start, the clock
 *   over 64.
 * - `sbic ADCSRA, 6; rjmp` back: a wait until it is done.
 * - `in r17, ADCH; cpi r17, 128; brcs low`: below half.
 * - `sbi PORTB, 0; rjmp again`, and `low`: `cbi PORTB, 0; rjmp again`.
 */
export const TINY_ANALOG_FIRMWARE = [
	':10000000B89A02E207B906EC06B93699FECF15B1E7',
	':0C001000103810F0C09AF7CFC098F5CF60',
	':00000001FF'
].join('\n');

/**
 * For an ATtiny85 at 8 MHz, 28 bytes: the firmware above, measuring the
 * chip's temperature against its own 1.1 V in place of PB4 against the
 * supply, and holding PB0 high while the upper eight bits of the reading
 * are `least` or more. Its two changed instructions:
 *
 * - `ldi r16, 0xaf; out ADMUX, r16`: against the 1.1 V inside the chip
 *   (REFS1 set, REFS0 and REFS2 clear), the upper eight bits of the
 *   reading in ADCH, channel 15, which is its temperature.
 * - `in r17, ADCH; cpi r17, least; brcs low`: below `least`.
 *
 * By the chip's data sheet, 2586Q Table 17-2, it reads 300 at 25 degrees,
 * whose upper eight bits are 75.
 */
export function tinyTemperatureFirmware(least: number): string {
	// A line of an Intel HEX file: its count, its address, its type 0, its bytes, and the sum that makes them all 0.
	const line = (address: number, bytes: readonly number[]) => {
		const all = [bytes.length, address >> 8, address & 0xff, 0, ...bytes];
		const sum = (0x100 - all.reduce((total, byte) => total + byte, 0) % 0x100) % 0x100;
		return `:${[...all, sum].map(byte => byte.toString(16).toUpperCase().padStart(2, '0')).join('')}`;
	};
	return [
		// sbi DDRB, 0; ldi r16, 0xaf; out ADMUX, r16; ldi r16, 0xc6; out ADCSRA, r16; sbic ADCSRA, 6; rjmp back; in r17, ADCH
		line(0x00, [0xb8, 0x9a, 0x0f, 0xea, 0x07, 0xb9, 0x06, 0xec, 0x06, 0xb9, 0x36, 0x99, 0xfe, 0xcf, 0x15, 0xb1]),
		// cpi r17, least; brcs low; sbi PORTB, 0; rjmp again; low: cbi PORTB, 0; rjmp again
		line(0x10, [0x10 | (least & 0x0f), 0x30 | (least >> 4), 0x10, 0xf0, 0xc0, 0x9a, 0xf7, 0xcf, 0xc0, 0x98, 0xf5, 0xcf]),
		':00000001FF'
	].join('\n');
}
