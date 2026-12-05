/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// A world that runs in its view (docs/specs/world-running.md, "A run in the world view", D184, D215): a conveyor whose
// board runs firmware that the Arduino command line built goes from Arrange to Run; its start button, a control of the
// world, is pressed in 3D; the belt's joint moves and carries the parcel to the end switch, which closes; the firmware
// brakes the motor and lights its lamp, which a lamp of the world shows; Arrange puts everything back; and no file
// changes. And a world with a loose crate, which the pointer takes in Run and pulls up as a person's hand does (D217).

import fs from 'fs';
import path from 'path';
import { workspacePath } from '../../context.mts';
import { assertCardDetail } from '../../lib/cardDetail.mts';
import { decodePng } from '../../lib/png.mts';
import { quickOpen } from '../../lib/quickInput.mts';
import { waitForReading } from '../../lib/steps.mts';

const FOLDER = 'running';
const WORLD_PATH = `${FOLDER}/conveyor.world.json`;
const BOARD_PATH = `${FOLDER}/conveyor.board.json`;
const FIRMWARE_PATH = `${FOLDER}/conveyor.hex`;

/** The sketch the firmware was built from, as it was built. */
export const CONVEYOR_SKETCH = `// A conveyor: the start button runs the belt's motor through a bridge, by a
// wave of 80% on IN1, and the switch at the belt's end brakes it and lights
// the lamp DONE; the stop button brakes it where it is. The lamp RUN is lit
// while the belt runs. The serial port says what it does, and takes "start"
// and "stop" as the buttons do.
const int START = 2, END = 3, STOP = 4, IN1 = 5, IN2 = 6, RUN = 12, DONE = 13;
bool running = false;
char line[16];
int length = 0;

void go() {
	running = true;
	digitalWrite(DONE, LOW);
	digitalWrite(RUN, HIGH);
	digitalWrite(IN2, LOW);
	analogWrite(IN1, 204);
	Serial.println("start");
}

void brake(const char *why) {
	running = false;
	// Both inputs high: the bridge brakes.
	digitalWrite(IN1, HIGH);
	digitalWrite(IN2, HIGH);
	digitalWrite(RUN, LOW);
	Serial.println(why);
}

void setup() {
	Serial.begin(9600);
	pinMode(START, INPUT_PULLUP);
	pinMode(END, INPUT_PULLUP);
	pinMode(STOP, INPUT_PULLUP);
	pinMode(IN1, OUTPUT);
	pinMode(IN2, OUTPUT);
	pinMode(RUN, OUTPUT);
	pinMode(DONE, OUTPUT);
	Serial.println("ready");
}

void loop() {
	if (!running && digitalRead(START) == LOW && digitalRead(END) == HIGH) {
		go();
	}
	if (running && digitalRead(END) == LOW) {
		brake("end");
		digitalWrite(DONE, HIGH);
	}
	if (running && digitalRead(STOP) == LOW) {
		brake("stop");
	}
	while (Serial.available()) {
		char c = Serial.read();
		if (c == '\\r') {
			continue;
		}
		if (c != '\\n') {
			if (length < 15) {
				line[length++] = c;
			}
			continue;
		}
		line[length] = 0;
		length = 0;
		if (strcmp(line, "start") == 0 && !running && digitalRead(END) == HIGH) {
			go();
		} else if (strcmp(line, "stop") == 0 && running) {
			brake("stop");
		} else {
			Serial.print("? ");
			Serial.println(line);
		}
	}
}
`;

/**
 * {@link CONVEYOR_SKETCH} built on 2026-11-30 by the Arduino command line 1.5.1, with its AVR core `arduino:avr`
 * 1.8.8 and that core's avr-gcc 7.3.0, for an ATmega328P at 16 MHz: `arduino-cli compile --fqbn arduino:avr:uno
 * --output-dir build conveyor`. It is `build/conveyor.ino.hex`, without the bootloader.
 * What the firmware holds of others, and their licenses, are in `src/vs/platform/basehalfBoards/test/testFirmwareNotices.txt`.
 */
const CONVEYOR_FIRMWARE = [
	':100000000C9462000C948A000C948A000C948A0070',
	':100010000C948A000C948A000C948A000C948A0038',
	':100020000C948A000C948A000C948A000C948A0028',
	':100030000C948A000C948A000C948A000C948A0018',
	':100040000C94DC020C948A000C944C030C94260350',
	':100050000C948A000C948A000C948A000C948A00F8',
	':100060000C948A000C948A000000000024002700F1',
	':100070002A0000000000250028002B0000000000DE',
	':1000800023002600290004040404040404040202DA',
	':100090000202020203030303030301020408102007',
	':1000A0004080010204081020010204081020000012',
	':1000B0000008000201000003040700000000000027',
	':1000C0000000A50411241FBECFEFD8E0DEBFCDBFD6',
	':1000D00011E0A0E0B1E0E6ECF9E002C005900D927D',
	':1000E000AE32B107D9F721E0AEE2B1E001C01D9216',
	':1000F000A73EB207E1F710E0C2E6D0E004C02197C6',
	':10010000FE010E94D204C136D107C9F70E947E03C6',
	':100110000C94E1040C940000833081F028F48130C9',
	':1001200099F08230A9F008958730A9F08830C9F09D',
	':100130008430B1F4809180008F7D03C08091800075',
	':100140008F7780938000089584B58F7784BD08955C',
	':1001500084B58F7DFBCF8091B0008F778093B00006',
	':1001600008958091B0008F7DF9CFCF93DF93282F32',
	':1001700030E0F901E255FF4F8491F901E656FF4F57',
	':10018000D491F901EA57FF4FC491CC23A1F081111A',
	':100190000E948C00EC2FF0E0EE0FFF1FE458FF4FA1',
	':1001A000A591B491EC91ED2381E090E009F480E019',
	':1001B000DF91CF91089580E090E0FACF1F93CF9325',
	':1001C000DF93282F30E0F901E255FF4F8491F901C8',
	':1001D000E656FF4FD491F901EA57FF4FC491CC2363',
	':1001E000A9F0162F81110E948C00EC2FF0E0EE0F89',
	':1001F000FF1FEE58FF4FA591B4918FB7F894EC9183',
	':10020000111108C0D095DE23DC938FBFDF91CF9111',
	':100210001F910895DE2BF8CFCF93DF9390E0FC0180',
	':10022000E656FF4F24918A579F4FFC018491882303',
	':10023000D1F090E0880F991FFC01E859FF4FA5917C',
	':10024000B491FC01EE58FF4FC591D491623071F426',
	':100250009FB7F8943C91822F809583238C93E881FB',
	':100260002E2B28839FBFDF91CF9108958FB7F894ED',
	':10027000EC912E2B2C938FBFF6CFAF92BF92CF92E3',
	':10028000DF92EF92FF920F931F93CF93DF936C0156',
	':100290007B018B01040F151FEB015E01AE18BF0837',
	':1002A000C017D10759F06991D601ED91FC910190E9',
	':1002B000F081E02DC6010995892B79F7C501DF9101',
	':1002C000CF911F910F91FF90EF90DF90CF90BF9053',
	':1002D000AF900895FC01538D448D252F30E0842F7D',
	':1002E00090E0821B930B541710F0CF96089501975E',
	':1002F0000895FC01918D828D981761F0A28DAE0F4B',
	':10030000BF2FB11D5D968C91928D9F5F9F73928FD1',
	':1003100090E008958FEF9FEF0895FC01918D828DFD',
	':10032000981731F0828DE80FF11D858D90E00895CA',
	':100330008FEF9FEF0895FC01918D228D892F90E022',
	':10034000805C9F4F821B91098F73992708958AE4DF',
	':1003500091E00E949B0121E0892B09F420E0822F8B',
	':10036000089580E090E0892B29F00E94A701811177',
	':100370000C9400000895FC01A48DA80FB92FB11DA5',
	':10038000A35ABF4F2C91848D90E001968F739927CB',
	':10039000848FA689B7892C93A089B1898C918370A9',
	':1003A00080648C93938D848D981306C00288F389A2',
	':1003B000E02D80818F7D80830895EF92FF920F93CF',
	':1003C0001F93CF93DF93EC0181E0888F9B8D8C8D01',
	':1003D00098131AC0E889F989808185FF15C09FB7F5',
	':1003E000F894EE89FF896083E889F98980818370B8',
	':1003F000806480839FBF81E090E0DF91CF911F9167',
	':100400000F91FF90EF900895F62E0B8D10E00F5F87',
	':100410001F4F0F731127E02E8C8D8E110CC00FB65D',
	':1004200007FCFACFE889F989808185FFF5CFCE01F5',
	':100430000E94BB01F1CFEB8DEC0FFD2FF11DE35AB4',
	':10044000FF4FF0829FB7F8940B8FEA89FB89808178',
	':100450008062CFCFCF93DF93EC01888D8823B9F0F2',
	':10046000AA89BB89E889F9898C9185FD03C08081BF',
	':1004700086FD0DC00FB607FCF7CF8C9185FFF2CF3C',
	':10048000808185FFEDCFCE010E94BB01E9CFDF91D6',
	':10049000CF910895FC0101900020E9F73197AF0159',
	':1004A000481B590BBC018AE491E00C943D01CF93A9',
	':1004B000DF930E944A02EC0182E191E00E944A022D',
	':1004C0008C0F9D1FDF91CF910895CF93DF93EC01A7',
	':1004D0001092400161E085E00E94DE0061E086E06C',
	':1004E0000E94DE0060E08CE00E94DE00CE01DF9121',
	':1004F000CF910C94570281E08093400160E08DE041',
	':100500000E94DE0061E08CE00E94DE0060E086E098',
	':100510000E94DE0061E085E00E940C01E3EBF0E068',
	':10052000E491E33059F148F4E130C9F0E23001F1EF',
	':1005300061E085E00E94DE0017C0E73059F1E83045',
	':1005400091F1E430A9F7809180008062809380006F',
	':100550008CEC90E090938B0080938A0005C084B56A',
	':10056000806884BD8CEC87BD85E191E00C945702D6',
	':1005700084B5806284BD8CEC88BDF6CF809180000C',
	':100580008068809380008CEC90E090938900809349',
	':100590008800EACF8091B00080688093B0008CEC36',
	':1005A0008093B300E1CF8091B00080628093B0006F',
	':1005B0008CEC8093B400D8CF1F920F920FB60F929D',
	':1005C00011242F933F938F939F93AF93BF93809169',
	':1005D000460190914701A0914801B09149013091A5',
	':1005E000450123E0230F2D3758F50196A11DB11DBC',
	':1005F000209345018093460190934701A0934801C1',
	':10060000B09349018091410190914201A091430131',
	':10061000B09144010196A11DB11D809341019093B9',
	':100620004201A0934301B0934401BF91AF919F91C8',
	':100630008F913F912F910F900FBE0F901F901895A3',
	':1006400026E8230F0296A11DB11DD2CF1F920F9253',
	':100650000FB60F9211242F933F934F935F936F9395',
	':100660007F938F939F93AF93BF93EF93FF938AE40E',
	':1006700091E00E94BB01FF91EF91BF91AF919F91DB',
	':100680008F917F916F915F914F913F912F910F903B',
	':100690000FBE0F901F9018951F920F920FB60F92DA',
	':1006A00011242F938F939F93EF93FF93E0915A011F',
	':1006B000F0915B018081E0916001F091610182FD28',
	':1006C0001BC09081809163018F5F8F7320916401C3',
	':1006D000821741F0E0916301F0E0E65BFE4F958FF9',
	':1006E00080936301FF91EF919F918F912F910F90D4',
	':1006F0000FBE0F901F9018958081F4CF789484B529',
	':10070000826084BD84B5816084BD85B5826085BD0D',
	':1007100085B5816085BD80916E00816080936E009B',
	':10072000109281008091810082608093810080918D',
	':10073000810081608093810080918000816080933E',
	':1007400080008091B10084608093B1008091B000FE',
	':1007500081608093B00080917A00846080937A00F9',
	':1007600080917A00826080937A0080917A00816023',
	':1007700080937A0080917A00806880937A0010924A',
	':10078000C100E0915A01F0915B0182E08083E09129',
	':100790005601F09157011082E0915801F0915901F2',
	':1007A0008FEC808310926201E0915E01F0915F0115',
	':1007B00086E08083E0915C01F0915D018081806141',
	':1007C0008083E0915C01F0915D018081886080838D',
	':1007D000E0915C01F0915D01808180688083E0910F',
	':1007E0005C01F0915D0180818F7D808362E082E019',
	':1007F0000E940C0162E083E00E940C0162E084E050',
	':100800000E940C0161E085E00E940C0161E086E03D',
	':100810000E940C0161E08CE00E940C0161E08DE01F',
	':100820000E940C018BE191E00E945702C0E0D0E0F1',
	':1008300080914001811110C082E00E94B500892B97',
	':1008400039F483E00E94B500019711F40E947B0205',
	':10085000809140018823D1F083E00E94B500892B6C',
	':1008600061F481E291E00E94650261E08DE00E9406',
	':10087000DE0080914001882349F084E00E94B500A9',
	':10088000892B21F485E291E00E9465028AE491E0DF',
	':100890000E949B01892B09F44DC08AE491E00E94DB',
	':1008A00079018D3099F320913E0130913F018A30DA',
	':1008B00079F02F30310554F7A9014F5F5F4F509306',
	':1008C0003F0140933E01225D3E4FF9018083DECF20',
	':1008D000225D3E4FF901108210923F0110923E01BD',
	':1008E00065E171E08EE291E00E94D804892B89F0E5',
	':1008F00065E271E08EE291E00E94D804892BA9F0B4',
	':100900008AE291E00E944A028EE291E00E94570240',
	':10091000BDCF809140018111EBCF83E00E94B500F3',
	':10092000019731F70E947B02B1CF8091400188236B',
	':1009300039F3A8CF209709F47BCF0E94A701882321',
	':1009400009F476CF0E94000073CFEAE4F1E013824D',
	':10095000128288EE93E0A0E0B0E084839583A683C2',
	':10096000B78384E091E09183808385EC90E0958764',
	':10097000848784EC90E09787868780EC90E0918B69',
	':10098000808B81EC90E0938B828B82EC90E0958B56',
	':10099000848B86EC90E0978B868B118E128E138E53',
	':1009A000148E0895EE0FFF1F0590F491E02D099429',
	':1009B000FB01DC018D91019080190110D9F3990B95',
	':0609C0000895F894FFCF3A',
	':1009C60000000000DD013D016A012A029B01790158',
	':1009D6008D010D0A00737461727400726561647929',
	':0E09E60000656E640073746F70003F200000A7',
	':00000001FF'
].join('\n');

/** The board: a supply, the chip, a bridge, the motor's connector, the start and stop buttons and the end switch, and two lights; the nets of the motor's 0.78 A are 0.3 mm wide (D191). */
const CONVEYOR_BOARD = `{
	"board": 1,
	"outline": { "rect": [70, 44], "round": 2 },
	"parts": [
		{ "name": "J1", "footprint": "pinrow3", "at": [-30, 0], "rotate": 90, "height": 8, "value": "supply 6 V and 5 V", "pins": { "VM": 1, "VCC": 2, "GND": 3 }, "model": { "is": "supply", "volts": { "VM": 6, "VCC": 5, "GND": 0 } } },
		{ "name": "U1", "footprint": "dip28", "at": [-8, 0], "height": 4, "value": "ATmega328P",
			"pins": { "PD0": 2, "PD1": 3, "PD2": 4, "PD3": 5, "PD4": 6, "VCC": 7, "GND": 8, "PD5": 11, "PD6": 12, "PB4": 18, "PB5": 19 },
			"model": { "is": "atmega328p", "clock": 16000000, "firmware": "conveyor.hex" } },
		{ "name": "U2", "footprint": "pinrow6", "at": [14, 13], "height": 3, "value": "DRV8833 carrier", "pins": { "IN1": 1, "IN2": 2, "OUT1": 3, "OUT2": 4, "VM": 5, "GND": 6 }, "model": "bridge" },
		{ "name": "J2", "footprint": "pinrow2", "at": [29, 13], "height": 8, "value": "belt motor", "model": "motor" },
		{ "name": "J3", "footprint": "pinrow2", "at": [14, -13], "height": 8, "value": "start button", "model": "button" },
		{ "name": "J6", "footprint": "pinrow2", "at": [22, -13], "height": 8, "value": "stop button", "model": "button" },
		{ "name": "J4", "footprint": "pinrow2", "at": [30, -13], "height": 8, "value": "end switch", "model": "button" },
		{ "name": "J5", "footprint": "pinrow2", "at": [14, 0], "height": 8, "value": "serial", "pins": { "RX": 1, "TX": 2 } },
		{ "name": "J7", "footprint": "pinrow4", "at": [27, 0], "height": 8, "value": "panel lamps", "pins": { "RUN": 1, "DONE": 2, "K1": 3, "K2": 4 } },
		{ "name": "R1", "footprint": "0603", "at": [-23, -16], "value": "330", "model": "resistor" },
		{ "name": "D1", "footprint": "0805", "at": [-18, -16], "height": 1, "value": "red, done", "pins": { "K": 1, "A": 2 }, "model": "led" },
		{ "name": "R2", "footprint": "0603", "at": [-23, -19.5], "value": "330", "model": "resistor" },
		{ "name": "D2", "footprint": "0805", "at": [-18, -19.5], "height": 1, "value": "green, run", "pins": { "K": 1, "A": 2 }, "model": "led" }
	],
	"nets": [
		{ "name": "VM", "pins": ["J1.VM", "U2.VM"], "width": 0.3 },
		{ "name": "5V", "pins": ["J1.VCC", "U1.VCC"] },
		{ "name": "GND", "pins": ["J1.GND", "U1.GND", "U2.GND", "J3.2", "J4.2", "J6.2", "D1.K", "D2.K", "J7.K1", "J7.K2"], "width": 0.3 },
		{ "name": "START", "pins": ["U1.PD2", "J3.1"] },
		{ "name": "END", "pins": ["U1.PD3", "J4.1"] },
		{ "name": "STOP", "pins": ["U1.PD4", "J6.1"] },
		{ "name": "IN1", "pins": ["U1.PD5", "U2.IN1"] },
		{ "name": "IN2", "pins": ["U1.PD6", "U2.IN2"] },
		{ "name": "MA", "pins": ["U2.OUT1", "J2.1"], "width": 0.3 },
		{ "name": "MB", "pins": ["U2.OUT2", "J2.2"], "width": 0.3 },
		{ "name": "RX", "pins": ["U1.PD0", "J5.RX"] },
		{ "name": "TX", "pins": ["U1.PD1", "J5.TX"] },
		{ "name": "DONE", "pins": ["U1.PB5", "R1.1"] },
		{ "name": "DONE_A", "pins": ["R1.2", "D1.A", "J7.DONE"] },
		{ "name": "RUN", "pins": ["U1.PB4", "R2.1"] },
		{ "name": "RUN_A", "pins": ["R2.2", "D2.A", "J7.RUN"] }
	]
}
`;

/** The conveyor: a belt between two rollers, a parcel, an end plate, a switch near the end, and a panel with the start button and two lamps. */
const CONVEYOR_WORLD = `{
	// A conveyor: a belt between two rollers, a parcel it carries to an end plate, a switch near the end, and a panel with
	// a start button, a stop button, and two lamps, wired to the board.
	"world": 1,
	"parameters": {
		"belt": 0,
		"travel": { "value": 0, "range": [0, 300] },
		"roller": "belt / (pi * 16) * 360"
	},
	"objects": [
		{ "name": "frame", "color": "#9aa3ad", "steps": [
			{ "name": "base", "do": "box", "from": [-30, -50, 0], "to": [350, 50, 8] },
			{ "name": "post", "do": "box", "from": [-14, -6, 8], "to": [-6, 6, 12], "copies": [[336, 0, 0]] }
		] },
		{ "name": "bed", "color": "#2b2f36", "steps": [{ "name": "belt", "do": "box", "from": [-2, -35, 24], "to": [322, 35, 28] }] },
		// The rollers turn touching nothing in a run: the belt runs over them, and the parcel rides the belt's own joint (D193).
		{ "name": "rollerIn", "color": "#c8ccd2", "collides": false, "turn": { "around": "y", "at": [-10, 0, 20], "angle": "roller" }, "steps": [
			{ "name": "drum", "do": "cylinder", "from": [-10, -36, 20], "to": [-10, 36, 20], "radius": 8 },
			{ "name": "spoke", "do": "box", "from": [-11, -37, 13], "to": [-9, -36, 27] }
		] },
		{ "name": "rollerOut", "color": "#c8ccd2", "collides": false, "turn": { "around": "y", "at": [330, 0, 20], "angle": "roller" }, "steps": [
			{ "name": "drum", "do": "cylinder", "from": [330, -36, 20], "to": [330, 36, 20], "radius": 8 },
			{ "name": "spoke", "do": "box", "from": [329, -37, 13], "to": [331, -36, 27] }
		] },
		{ "name": "parcel", "color": "#b07d48", "at": ["travel", 0, 0], "steps": [{ "name": "box", "do": "box", "from": [0, -15, 28], "to": [30, 15, 56] }] },
		{ "name": "endPlate", "color": "#9aa3ad", "steps": [{ "name": "plate", "do": "box", "from": [340, -35, 8], "to": [344, 35, 48] }] },
		{ "name": "endSwitch", "color": "#30343b", "steps": [{ "name": "case", "do": "box", "from": [316, 37, 26], "to": [326, 45, 34] }] },
		{ "name": "panel", "color": "#d9dde2", "steps": [{ "name": "box", "do": "box", "from": [-110, -70, 0], "to": [-50, -30, 30] }] },
		{ "name": "startButton", "color": "#2fa84f", "steps": [{ "name": "cap", "do": "cylinder", "from": [-95, -60, 30], "to": [-95, -60, 36], "radius": 6 }] },
		{ "name": "runLamp", "color": "#3cb371", "steps": [{ "name": "lens", "do": "cylinder", "from": [-95, -42, 30], "to": [-95, -42, 33], "radius": 4 }] },
		{ "name": "doneLamp", "color": "#e8a33d", "steps": [{ "name": "lens", "do": "cylinder", "from": [-65, -42, 30], "to": [-65, -42, 33], "radius": 4 }] },
		{ "name": "pcb", "board": "conveyor.board.json", "at": [-80, 30, 0] }
	],
	"drives": [{ "part": "pcb.J2", "joint": "belt", "per": 40 }, { "part": "pcb.J2", "joint": "travel", "per": 40 }],
	"senses": [{ "part": "pcb.J4", "closed": "travel >= 290" }],
	"controls": [{ "object": "startButton", "part": "pcb.J3" }],
	"lights": [{ "object": "runLamp", "part": "pcb.D2" }, { "object": "doneLamp", "part": "pcb.D1" }]
}
`;

const view = page => page.locator('.basehalf-card-detail-surface.active .basehalf-world-view');
const readRun = page => view(page).evaluate(element => ({
	state: element.getAttribute('data-world-state'),
	run: element.getAttribute('data-world-run'),
	time: element.getAttribute('data-world-run-time'),
	// The state of the view, as it says it and as its switch shows it, or nothing where the world has no switch.
	mode: element.getAttribute('data-world-mode'),
	chosen: [...element.querySelectorAll('[data-testid="world-states"]:not(.hidden) [aria-checked="true"]')].map(word => word.textContent).join(' '),
	control: element.querySelector('[data-testid="world-run"]:not(.hidden)')?.textContent ?? null,
	fields: element.querySelectorAll('[data-testid="world-numbers"] input[data-place]').length,
	typed: [...element.querySelectorAll('[data-testid="world-numbers"] input[data-place]')].filter(field => !field.readOnly).length,
	handle: element.hasAttribute('data-world-handle'),
	preview: element.getAttribute('data-world-preview'),
	travel: Number(/(?:^| )travel=([0-9.]+)/.exec(element.getAttribute('data-world-preview') ?? '')?.[1] ?? 0),
	lights: (element.getAttribute('data-world-lights') ?? '').split(' ').filter(Boolean),
	pressed: element.getAttribute('data-world-pressed'),
	numbers: [...element.querySelectorAll('.basehalf-world-view-run-row')].map(row => row.textContent),
	serial: [...element.querySelectorAll('.basehalf-world-view-serial-text')].map(text => text.textContent).join(''),
	strip: [...element.querySelectorAll('.basehalf-world-view-problem')].map(line => line.textContent),
	selected: element.querySelector('[data-testid="world-selected"]')?.textContent ?? ''
}));

/**
 * The place of the window over the start button: where the view shows a hand over a control, found as it finds it,
 * by the pointer moving over the world. The world has one control.
 */
async function controlPlace(page) {
	return view(page).locator('.basehalf-world-view-stage').evaluate(stage => {
		const box = stage.getBoundingClientRect();
		for (let y = box.top + 4; y < box.bottom - 4; y += 6) {
			for (let x = box.left + 4; x < box.right - 4; x += 6) {
				stage.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, bubbles: true }));
				if (stage.classList.contains('over-control')) {
					return { x, y };
				}
			}
		}
		return undefined;
	});
}

/** Whether anything is drawn beside the world: at the left of its room, where the grid of the ground lies in Arrange and no body does. */
async function isGroundDrawn(page) {
	await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(undefined)))));
	const box = await view(page).locator('.basehalf-world-view-stage').boundingBox();
	const shot = decodePng(await page.screenshot({ clip: { x: Math.round(box.x) + 4, y: Math.round(box.y + box.height * 0.35), width: 24, height: Math.round(box.height * 0.3) } }));
	for (let index = 0; index < shot.width * shot.height * shot.channels; index += shot.channels) {
		if (Math.abs(shot.pixels[index] - shot.pixels[0]) + Math.abs(shot.pixels[index + 1] - shot.pixels[1]) + Math.abs(shot.pixels[index + 2] - shot.pixels[2]) > 6) {
			return true;
		}
	}
	return false;
}

/**
 * Criterion 12 of running a world, and 63 and 64 (D215): the conveyor opens in Arrange with the ground and goes to Run,
 * which runs it; its start button pressed in 3D starts the belt, the parcel closes the end switch, the firmware brakes
 * the motor and lights its lamp; Arrange puts the parcel back; and every file keeps its bytes.
 */
export async function assertWorldRunsAndItsControlIsPressed(page) {
	fs.mkdirSync(path.join(workspacePath, FOLDER), { recursive: true });
	fs.writeFileSync(path.join(workspacePath, FIRMWARE_PATH), `${CONVEYOR_FIRMWARE}\n`, 'utf8');
	fs.writeFileSync(path.join(workspacePath, BOARD_PATH), CONVEYOR_BOARD, 'utf8');
	fs.writeFileSync(path.join(workspacePath, WORLD_PATH), CONVEYOR_WORLD, 'utf8');
	const files = [WORLD_PATH, BOARD_PATH, FIRMWARE_PATH].map(file => ({ file, bytes: fs.readFileSync(path.join(workspacePath, file)) }));
	await quickOpen(page, WORLD_PATH);
	await assertCardDetail(page, WORLD_PATH);
	const opened = await waitForReading(() => readRun(page), read => read.state === 'built', 'the conveyor to be built', 120_000);
	if (opened.mode !== 'arrange' || opened.chosen !== 'Arrange' || opened.control !== null || opened.run !== null || opened.fields === 0 || opened.typed !== opened.fields) {
		throw new Error(`A world whose board runs a firmware opens in Arrange, where a hand changes it, and nothing runs before Run is chosen: ${JSON.stringify(opened)}`);
	}
	if (!(await isGroundDrawn(page))) {
		throw new Error('In Arrange the grid of the ground is drawn beside the world');
	}

	await view(page).locator('[data-testid="world-state-run"]').click();
	const running = await waitForReading(() => readRun(page), read => read.run === 'running' && read.serial.includes('ready'), 'the conveyor to run and its board to say it is ready', 30_000);
	if (running.mode !== 'run' || running.chosen !== 'Run' || running.control !== 'Stop' || running.fields === 0 || running.typed !== 0) {
		throw new Error(`In Run the world runs, Stop is at its controls, and no field of the panel takes text: ${JSON.stringify(running)}`);
	}
	if (await isGroundDrawn(page)) {
		throw new Error('In Run the grid of the ground is not drawn');
	}
	// The press in 3D: the pointer going down on the start button's body presses the board's button, and selects nothing.
	const place = await controlPlace(page);
	if (!place) {
		throw new Error(`The start button shows a hand where the pointer is over it, while the world runs: ${JSON.stringify(await readRun(page))}`);
	}
	await page.mouse.move(place.x, place.y);
	await page.mouse.down();
	const held = await waitForReading(() => readRun(page), read => read.pressed === 'startButton', 'the start button to be held');
	await page.waitForTimeout(150);
	await page.mouse.up();
	if (held.selected !== '') {
		throw new Error(`A press on a control of a world that runs selects nothing: ${JSON.stringify(held)}`);
	}
	// The belt's joint moves the parcel, and the RUN light is lit.
	const moving = await waitForReading(() => readRun(page), read => read.travel > 20 && read.lights.includes('pcb.D2:1'), 'the belt to carry the parcel', 15_000);
	console.log(`[basehalf-smoke] the parcel stood at ${moving.travel} mm at ${moving.time} (the world's time and how far behind)`);
	// The parcel closes the end switch: the firmware brakes the motor, says so, and lights the lamp DONE, which the lamp of the world shows.
	// The brake stops the motor within some tens of milliseconds, and the parcel with it.
	const done = await waitForReading(() => readRun(page), read => read.numbers.includes('pcb.J4closed') && read.numbers.includes('pcb.J20.0 rpm') && read.lights.includes('pcb.D1:1') && read.serial.includes('end'), 'the end switch to close, the motor to stand, and the lamp to light', 20_000);
	await page.waitForTimeout(300);
	const after = await readRun(page);
	if (!(done.travel >= 290 && done.travel < 300) || Math.abs(after.travel - done.travel) > 0.05 || after.lights.includes('pcb.D2:1') || after.strip.length > 0) {
		throw new Error(`The parcel stops past the switch at 290 and short of 300, the motor stands, the RUN light is out, and nothing is found: ${JSON.stringify({ done, after })}`);
	}
	if (after.serial.replace(/\n/g, ' ').trim() !== 'ready start end') {
		throw new Error(`The board says ready, start, and end: ${JSON.stringify(after.serial)}`);
	}

	// Stop leaves the parcel where the run left it, in Run; Escape goes to Arrange, which puts it back, and a second Escape closes Card Detail.
	await view(page).locator('[data-testid="world-run"]').click();
	const stopped = await waitForReading(() => readRun(page), read => read.run === 'off' && read.lights.length === 0, 'Stop to end the run');
	if (Math.abs(stopped.travel - after.travel) > 0.05 || stopped.mode !== 'run' || stopped.control !== 'Run' || stopped.handle) {
		throw new Error(`Stop leaves the parcel where the run left it, and the view in Run: ${JSON.stringify({ after, stopped })}`);
	}
	await view(page).locator('.basehalf-world-view-stage').focus();
	await page.keyboard.press('Escape');
	const arranged = await waitForReading(() => readRun(page), read => read.mode === 'arrange' && read.preview === null, 'Escape to go to Arrange, which puts the world back');
	if (arranged.chosen !== 'Arrange' || arranged.control !== null || arranged.serial !== '' || arranged.numbers.length > 0 || arranged.typed !== arranged.fields || !(await isGroundDrawn(page))) {
		throw new Error(`Arrange has the world as it was before the run, with the ground, and nothing of the run: ${JSON.stringify(arranged)}`);
	}
	await page.keyboard.press('Escape');
	await page.locator('.basehalf-card-detail.visible').waitFor({ state: 'hidden', timeout: 10_000 });
	for (const { file, bytes } of files) {
		if (!fs.readFileSync(path.join(workspacePath, file)).equals(bytes)) {
			throw new Error(`A run in the view writes no file: ${file} changed`);
		}
	}
}

/** A floor, a loose crate of 100 g on it, and the conveyor's board, which makes it a world that runs. */
const CRATE_PATH = `${FOLDER}/crate.world.json`;
const CRATE_WORLD = `{
	"world": 1,
	"objects": [
		{ "name": "floor", "color": "#9aa3ad", "steps": [{ "name": "slab", "do": "box", "from": [-120, -80, -8], "to": [120, 80, 0] }] },
		{ "name": "crate", "color": "#b07d48", "moves": "free", "mass": 100, "steps": [{ "name": "box", "do": "box", "from": [20, -20, 0], "to": [60, 20, 40] }] },
		{ "name": "pcb", "board": "conveyor.board.json", "at": [-80, 30, 0] }
	]
}
`;

/** The middle of the places of the window where the view shows that a hand can take a body, found as it finds them, by the pointer moving over the world. */
async function loosePlace(page) {
	return view(page).locator('.basehalf-world-view-stage').evaluate(stage => {
		const box = stage.getBoundingClientRect();
		const places = [];
		for (let y = box.top + 4; y < box.bottom - 4; y += 6) {
			for (let x = box.left + 4; x < box.right - 4; x += 6) {
				stage.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, bubbles: true }));
				if (stage.classList.contains('over-loose')) {
					places.push({ x, y });
				}
			}
		}
		if (places.length === 0) {
			return undefined;
		}
		const middle = { x: places.reduce((sum, place) => sum + place.x, 0) / places.length, y: places.reduce((sum, place) => sum + place.y, 0) / places.length };
		return places.reduce((best, place) => Math.hypot(place.x - middle.x, place.y - middle.y) < Math.hypot(best.x - middle.x, best.y - middle.y) ? place : best);
	});
}

/** What the view says of a hand that pulls: the object it has, and its line from the point it took to the pointer's place, in the window's pixels. */
const readPull = page => view(page).evaluate(element => {
	const stage = element.querySelector('.basehalf-world-view-stage');
	const box = stage.getBoundingClientRect();
	const drawing = element.querySelector('.basehalf-world-view-pull');
	const line = drawing?.querySelector('line');
	const number = name => Number(line?.getAttribute(name));
	return {
		pulled: element.getAttribute('data-world-pulled'),
		pulling: stage.classList.contains('pulling'),
		line: drawing && !drawing.classList.contains('hidden') ? { from: { x: box.left + number('x1'), y: box.top + number('y1') }, to: { x: box.left + number('x2'), y: box.top + number('y2') } } : null
	};
});

/**
 * Criteria 65 and 68 of running a world (D217), in a window: in Run the pointer over a loose crate is a hand; a press
 * and a move take it, the crate comes up after the pointer and hangs under it, the line from the point taken to the
 * pointer no longer than its swing; let go, it falls back to the floor; and no file changes.
 */
export async function assertWorldHandPullsALooseBody(page) {
	fs.mkdirSync(path.join(workspacePath, FOLDER), { recursive: true });
	fs.writeFileSync(path.join(workspacePath, FIRMWARE_PATH), `${CONVEYOR_FIRMWARE}\n`, 'utf8');
	fs.writeFileSync(path.join(workspacePath, BOARD_PATH), CONVEYOR_BOARD, 'utf8');
	fs.writeFileSync(path.join(workspacePath, CRATE_PATH), CRATE_WORLD, 'utf8');
	const files = [CRATE_PATH, BOARD_PATH, FIRMWARE_PATH].map(file => ({ file, bytes: fs.readFileSync(path.join(workspacePath, file)) }));
	await quickOpen(page, CRATE_PATH);
	await assertCardDetail(page, CRATE_PATH);
	await waitForReading(() => readRun(page), read => read.state === 'built', 'the crate\'s world to be built', 120_000);
	if (await loosePlace(page)) {
		throw new Error('In Arrange no hand takes a body: the pointer over the crate is no hand');
	}
	await view(page).locator('[data-testid="world-state-run"]').click();
	await waitForReading(() => readRun(page), read => read.run === 'running' && /^[0-9.]+ /.test(read.time ?? '') && Number(read.time.split(' ')[0]) > 0.3, 'the crate\'s world to run', 30_000);
	const place = await loosePlace(page);
	if (!place) {
		throw new Error(`The crate shows a hand where the pointer is over it, while the world runs: ${JSON.stringify(await readRun(page))}`);
	}
	// A press and no move takes nothing.
	await page.mouse.move(place.x, place.y);
	await page.mouse.down();
	await page.waitForTimeout(100);
	const pressed = await readPull(page);
	if (pressed.pulled !== null || pressed.pulling || pressed.line !== null) {
		throw new Error(`A press without a move takes no body: ${JSON.stringify(pressed)}`);
	}
	// The pointer goes up by 90 pixels, as a hand moves: the crate comes after it.
	const lift = 90;
	for (let moved = 10; moved <= lift; moved += 10) {
		await page.mouse.move(place.x, place.y - moved);
		await page.waitForTimeout(30);
	}
	await waitForReading(() => readPull(page), read => read.pulled === 'crate' && read.pulling && read.line !== null, 'the hand to have the crate');
	await page.waitForTimeout(700);
	const held = await readPull(page);
	const apart = held.line ? Math.hypot(held.line.from.x - held.line.to.x, held.line.from.y - held.line.to.y) : Number.NaN;
	const off = held.line ? Math.hypot(held.line.to.x - place.x, held.line.to.y - (place.y - lift)) : Number.NaN;
	console.log(`[basehalf-smoke] the crate's point hangs ${apart.toFixed(1)} px from the pointer, 0.7 s after a pull of ${lift} px`);
	if (!(apart < 20) || !(off < 2)) {
		throw new Error(`The point of the crate that the hand took comes to the pointer and hangs there, and the line ends at the pointer: ${JSON.stringify({ held, place, apart, off })}`);
	}
	// Let go: the line goes, and the crate falls back to the floor, under where it hung.
	await page.mouse.up();
	await waitForReading(() => readPull(page), read => read.pulled === null && !read.pulling && read.line === null, 'the hand to let go');
	await page.waitForTimeout(1200);
	const fallen = await loosePlace(page);
	if (!fallen || !(fallen.y > place.y - lift / 2)) {
		throw new Error(`Let go, the crate falls back to the floor: ${JSON.stringify({ place, fallen })}`);
	}
	if (await readRun(page).then(read => read.selected) !== '') {
		throw new Error('A pull selects nothing');
	}
	// Arrange puts the crate back, and a second Escape closes Card Detail.
	await view(page).locator('.basehalf-world-view-stage').focus();
	await page.keyboard.press('Escape');
	await waitForReading(() => readRun(page), read => read.mode === 'arrange', 'Escape to go to Arrange');
	await page.keyboard.press('Escape');
	await page.locator('.basehalf-card-detail.visible').waitFor({ state: 'hidden', timeout: 10_000 });
	for (const { file, bytes } of files) {
		if (!fs.readFileSync(path.join(workspacePath, file)).equals(bytes)) {
			throw new Error(`A pull in the view writes no file: ${file} changed`);
		}
	}
}
