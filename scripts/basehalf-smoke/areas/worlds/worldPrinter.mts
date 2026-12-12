/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// A printer that runs in the world view (docs/specs/world-running.md, "A run in the world view", D189): its firmware, which
// the Arduino command line built from the sketches of the tests of heat and of a trail, heats its hot end and its bed by a
// simple rule, whose temperatures rise in the numbers of the run with the flame of a heater that is on, the hot end's block
// drawn toward the colour of heat; then it prints a square of 20 mm in two layers, which is drawn as it grows and stays
// after Stop until Escape; and no file changes.

import fs from 'fs';
import path from 'path';
import { workspacePath } from '../../context.mts';
import { assertCardDetail } from '../../lib/cardDetail.mts';
import { quickOpen } from '../../lib/quickInput.mts';
import { waitForReading } from '../../lib/steps.mts';

const FOLDER = 'printing';
const WORLD_PATH = `${FOLDER}/printer.world.json`;
const BOARD_PATH = `${FOLDER}/printer.board.json`;
const FIRMWARE_PATH = `${FOLDER}/printer.hex`;

/** The sketch the firmware was built from, as it was built. */
export const PRINTER_SKETCH = `// A small printer: it heats its hot end to 120 degrees and its bed to 60, each
// by a simple rule, then prints a square of 20 mm at two heights, 0.2 mm
// apart, feeding filament while it draws, and holds the temperatures while it
// prints. X steps on D2 (its direction on D5), Y on D3 (D6), Z on D4 (D7), and
// the extruder on D12 (D13), each a sixteenth step: 80 steps are a millimetre
// of X and Y, 400 of Z, and 93 of filament. The hot end's heater MOSFET is on
// D8 and its thermistor's divider on A0, the bed's on D9 and A1 (100 kOhm NTCs
// of beta 3950 under 4.7 kOhm pull-ups). Every half second the serial port
// says both temperatures and whether each heater is on.
const int STEP[4] = {2, 3, 4, 12}, DIR[4] = {5, 6, 7, 13};
const int HOTEND = 8, BED = 9;
const float HOTEND_AT = 120.0, BED_AT = 60.0, BAND = 1.0;
bool hotendOn = false, bedOn = false;
unsigned long said = 0;

float celsius(int pin) {
	int reading = analogRead(pin);
	float ohms = 4700.0 * reading / (1024.0 - reading);
	return 1.0 / (log(ohms / 100000.0) / 3950.0 + 1.0 / 298.15) - 273.15;
}

void hold() {
	float hotend = celsius(A0), bed = celsius(A1);
	if (hotend < HOTEND_AT - BAND) {
		hotendOn = true;
	} else if (hotend > HOTEND_AT + BAND) {
		hotendOn = false;
	}
	if (bed < BED_AT - BAND) {
		bedOn = true;
	} else if (bed > BED_AT + BAND) {
		bedOn = false;
	}
	digitalWrite(HOTEND, hotendOn ? HIGH : LOW);
	digitalWrite(BED, bedOn ? HIGH : LOW);
	if (millis() - said >= 500) {
		said += 500;
		Serial.print("T:");
		Serial.print(hotend, 1);
		Serial.print(hotendOn ? " on" : " off");
		Serial.print(" B:");
		Serial.print(bed, 1);
		Serial.println(bedOn ? " on" : " off");
	}
}

void line(long dx, long dy, long dz, long de) {
	long d[4] = {dx, dy, dz, de};
	long most = 0;
	for (int i = 0; i < 4; i++) {
		digitalWrite(DIR[i], d[i] >= 0 ? HIGH : LOW);
		d[i] = d[i] < 0 ? -d[i] : d[i];
		if (d[i] > most) {
			most = d[i];
		}
	}
	long acc[4] = {0, 0, 0, 0};
	for (long n = 0; n < most; n++) {
		for (int i = 0; i < 4; i++) {
			acc[i] += d[i];
			if (acc[i] >= most) {
				acc[i] -= most;
				digitalWrite(STEP[i], HIGH);
			}
		}
		delayMicroseconds(20);
		for (int i = 0; i < 4; i++) {
			digitalWrite(STEP[i], LOW);
		}
		delayMicroseconds(60);
		if ((n & 255) == 255) {
			hold();
		}
	}
}

void square() {
	const long side = 20L * 80, feed = 20L * 93 / 30;
	line(0, 0, 0, 40);
	line(side, 0, 0, feed);
	line(0, side, 0, feed);
	line(-side, 0, 0, feed);
	line(0, -side, 0, feed);
	line(0, 0, 0, -40);
}

void setup() {
	Serial.begin(9600);
	for (int i = 0; i < 4; i++) {
		pinMode(STEP[i], OUTPUT);
		pinMode(DIR[i], OUTPUT);
	}
	pinMode(HOTEND, OUTPUT);
	pinMode(BED, OUTPUT);
	Serial.println("heating");
	while (celsius(A0) < HOTEND_AT - BAND || celsius(A1) < BED_AT - BAND) {
		hold();
	}
	Serial.println("layer 1");
	square();
	line(0, 0, 80, 0);
	Serial.println("layer 2");
	square();
	Serial.println("done");
}

void loop() {
	hold();
}
`;

/**
 * {@link PRINTER_SKETCH} built on 2026-11-30 by the Arduino command line 1.5.1, with its AVR core `arduino:avr` 1.8.8 and
 * that core's avr-gcc 7.3.0, for an ATmega328P at 16 MHz: `arduino-cli compile --fqbn arduino:avr:uno --output-dir build
 * printer`. It is `build/printer.ino.hex`, without the bootloader.
 * What the firmware holds of others, and their licenses, are in `src/vs/platform/basehalfBoards/test/testFirmwareNotices.txt`.
 */
const PRINTER_FIRMWARE = [
	':100000000C948A000C94B2000C94B2000C94B200D0',
	':100010000C94B2000C94B2000C94B2000C94B20098',
	':100020000C94B2000C94B2000C94B2000C94B20088',
	':100030000C94B2000C94B2000C94B2000C94B20078',
	':100040000C94D1050C94B2000C9441060C941B0640',
	':100050000C94B2000C94B2000C94B2000C94B20058',
	':100060000C94B2000C94B20008000000BE92244927',
	':10007000123EABAAAA2ABECDCCCC4C3E00000080DA',
	':10008000BEABAAAAAA3E00000000BF000000803F4D',
	':100090000000000000084178D3BB4387D1133D190D',
	':1000A0000E3CC3BD4282AD2B3E68EC8276BED98F3A',
	':1000B000E1A93E4C80EFFFBE01C4FF7F3F0000007E',
	':1000C0000000000000080002010000030407000017',
	':1000D00000000000000000000000250028002B00A8',
	':1000E00000000000240027002A0004040404040483',
	':1000F00004040202020202020303030303030102D7',
	':1001000004081020408001020408102001020408A5',
	':100110001020550711241FBECFEFD8E0DEBFCDBFA2',
	':1001200011E0A0E0B1E0EAEDF4E102C005900D922B',
	':10013000AE35B107D9F722E0AEE5B1E001C01D92BE',
	':10014000AA30B207E1F710E0CAE8D0E004C0219776',
	':10015000FE010E94650AC938D107C9F70E947306DB',
	':100160000C946B0A0C94000090E0FC01E250FF4FED',
	':10017000249186519F4FFC018491882399F090E04F',
	':10018000880F991FFC01E052FF4FA591B491FC012B',
	':10019000EA52FF4F859194918FB7F894EC91E22B3E',
	':1001A000EC938FBF089590E0FC01EE53FF4F249134',
	':1001B000FC01E250FF4F3491FC01E651FF4FE49106',
	':1001C000EE23C9F0222339F0233001F1A8F42130C5',
	':1001D00019F1223029F1F0E0EE0FFF1FEA52FF4F34',
	':1001E000A591B4918FB7F894EC91611126C0309528',
	':1001F0003E233C938FBF08952730A9F02830C9F0E3',
	':10020000243049F7809180008F7D03C08091800069',
	':100210008F7780938000DFCF84B58F7784BDDBCF6D',
	':1002200084B58F7DFBCF8091B0008F778093B00035',
	':10023000D2CF8091B0008F7DF9CF3E2BDACFAF9235',
	':10024000BF92CF92DF92EF92FF920F931F93CF93C3',
	':10025000DF936C017B018B01040F151FEB015E0125',
	':10026000AE18BF08C017D10759F06991D601ED91BA',
	':10027000FC910190F081E02DC6010995892B79F759',
	':10028000C501DF91CF911F910F91FF90EF90DF900B',
	':10029000CF90BF90AF900895FC01538D448D252FD2',
	':1002A00030E0842F90E0821B930B541710F0CF9610',
	':1002B000089501970895FC01918D828D981761F042',
	':1002C000A28DAE0FBF2FB11D5D968C91928D9F5F59',
	':1002D0009F73928F90E008958FEF9FEF0895FC0138',
	':1002E000918D828D981731F0828DE80FF11D858DEB',
	':1002F00090E008958FEF9FEF0895FC01918D228D7E',
	':10030000892F90E0805C9F4F821B91098F73992702',
	':1003100008958DE691E00E947D0121E0892B09F48A',
	':1003200020E0822F089580E090E0892B29F00E9440',
	':10033000890181110C9400000895FC01A48DA80F7F',
	':10034000B92FB11DA35ABF4F2C91848D90E0019617',
	':100350008F739927848FA689B7892C93A089B18937',
	':100360008C91837080648C93938D848D981306C0D8',
	':100370000288F389E02D80818F7D80830895EF923C',
	':10038000FF920F931F93CF93DF93EC0181E0888F4F',
	':100390009B8D8C8D98131AC0E889F989808185FF1F',
	':1003A00015C09FB7F894EE89FF896083E889F989C1',
	':1003B00080818370806480839FBF81E090E0DF91C3',
	':1003C000CF911F910F91FF90EF900895F62E0B8D16',
	':1003D00010E00F5F1F4F0F731127E02E8C8D8E11D1',
	':1003E0000CC00FB607FCFACFE889F989808185FF38',
	':1003F000F5CFCE010E949D01F1CFEB8DEC0FFD2FCB',
	':10040000F11DE35AFF4FF0829FB7F8940B8FEA89F2',
	':10041000FB8980818062CFCFCF93DF93EC01888D01',
	':100420008823B9F0AA89BB89E889F9898C9185FD6F',
	':1004300003C0808186FD0DC00FB607FCF7CF8C91FD',
	':1004400085FFF2CF808185FFEDCFCE010E949D0117',
	':10045000E9CFDF91CF910895FC0101900020E9F7E9',
	':100460003197AF01481B590BBC018DE691E00C940C',
	':100470001F018F929F92AF92BF920F931F93CF93C2',
	':10048000DF93CDB7DEB7A1970FB6F894DEBF0FBEEE',
	':10049000CDBF19A2423008F44AE08E010F5D1F4F14',
	':1004A000842E912CB12CA12CA50194010E94430A09',
	':1004B000E62FB901CA01EA30F4F4E05DD801EE9309',
	':1004C0008D01232B242B252B79F790E080E01097CA',
	':1004D00019F0CD010E942C02A1960FB6F894DEBF50',
	':1004E0000FBECDBFDF91CF911F910F91BF90AF9005',
	':1004F0009F908F900895E95CE1CFCF93DF930E94A6',
	':100500002C02EC0182E291E00E942C028C0F9D1FD4',
	':10051000DF91CF9108954F925F926F927F928F9269',
	':100520009F92AF92BF92CF92DF92EF92FF920F9382',
	':100530001F93CF936B017C01742EAC019B010E9431',
	':10054000090A882399F085E291E0CF911F910F91DC',
	':10055000FF90EF90DF90CF90BF90AF909F908F90E3',
	':100560007F906F905F904F900C942C024601570142',
	':10057000E894B7F82FEF3FEF4FE75FE7C501B4010D',
	':100580000E94090A81110DC02FEF3FEF4FE75FE78F',
	':10059000C501B4010E94EF0718161CF489E291E02E',
	':1005A000D4CF2FEF3FEF4FE75FE4C701B6010E94C2',
	':1005B000470918161CF48DE291E0C7CF2FEF3FEFEB',
	':1005C0004FE75FECC701B6010E94EF0787FDF3CF4D',
	':1005D00020E030E0A901C701B6010E94EF0710E05A',
	':1005E00000E087FF0AC06DE28DE691E00E94BF0146',
	':1005F0008C01F7FAF094F7F8F094C0E060E070E056',
	':1006000080E09FE37C1641F020E030E040E251E4DE',
	':100610000E94F407CF5FF6CFA70196010E948307DF',
	':100620002B013C010E9466084B015C014AE00E94DC',
	':1006300039027C01E00EF11ECC23C1F1C501B401E9',
	':100640000E9495089B01AC01C301B2010E94820780',
	':100650004B015C016EE28DE691E00E94BF01E80E65',
	':10066000F91EC15018F120E030E040E251E4C5012C',
	':10067000B4010E949C092B013C010E9466084B01B9',
	':10068000B12CA12C4AE0C501B4010E943902E80E48',
	':10069000F91EC501B4010E9495089B01AC01C3017C',
	':1006A000B2010E9482074B015C01DBCFC701CF91F1',
	':1006B0001F910F91FF90EF90DF90CF90BF90AF9080',
	':1006C0009F908F907F906F905F904F9008958F9242',
	':1006D0009F92AF92BF92CF92DF92EF92FF928E5095',
	':1006E000806480937C0080917A00806480937A009B',
	':1006F00080917A0086FDFCCF60917800709179003E',
	':10070000072E000C880B990B0E9497086B017C0147',
	':1007100020E030EE42E955E40E949C094B015C0167',
	':10072000A701960160E070E080E894E40E948207EF',
	':100730009B01AC01C501B4010E94F40720E030E543',
	':1007400043EC57E40E94F4070E94540920E030EE85',
	':1007500046E755E40E94F4072FE03FEC4BE55BE3EE',
	':100760000E9483079B01AC0160E070E080E89FE39A',
	':100770000E94F40723E333E948E853E40E94820728',
	':10078000FF90EF90DF90CF90BF90AF909F908F90B1',
	':1007900008958F929F92AF92BF92CF92DF92EF9285',
	':1007A000FF928EE090E00E9467034B015C018FE0B6',
	':1007B00090E00E9467036B017C0120E030E04EEE88',
	':1007C00052E4C501B4010E94EF0787FF6DC081E0CC',
	':1007D0008093630120E030E04CE652E4C701B601AB',
	':1007E0000E94EF0787FF6EC081E0809362016091F5',
	':1007F000630188E00E94D3006091620189E00E9459',
	':10080000D3008FB7F8944091690150916A016091CB',
	':100810006B0170916C018FBF80915E0190915F01BF',
	':10082000A0916001B0916101481B590B6A0B7B0BD1',
	':10083000443F51406105710508F458C08C509E4FEB',
	':10084000AF4FBF4F80935E0190935F01A093600113',
	':10085000B09361018AE391E00E942C0241E0C5015E',
	':10086000B4010E948B028091630181113CC085E339',
	':1008700091E00E942C028DE391E00E942C0241E065',
	':10088000C701B6010E948B0280916201811128C0CC',
	':1008900085E391E0FF90EF90DF90CF90BF90AF9015',
	':1008A0009F908F900C947D0220E030E042EF52E464',
	':1008B000C501B4010E94470918160CF08BCF1092A5',
	':1008C000630188CF20E030E044E752E4C701B6017D',
	':1008D0000E94470918160CF08ACF1092620187CF48',
	':1008E00081E391E0D7CF81E391E0C3CFFF90EF9018',
	':1008F000DF90CF90BF90AF909F908F9008952F92F0',
	':100900003F924F925F926F927F928F929F92AF929F',
	':10091000BF92CF92DF92EF92FF920F931F93CF93EC',
	':10092000DF93CDB7DEB7A2970FB6F894DEBF0FBE48',
	':10093000CDBF69837A838B839C832D833E834F83D2',
	':100940005887E986FA860B871C87AD86BE86CF86D8',
	':10095000D88A42E1A42E41E0B42E4E0181E1880EF6',
	':10096000911C8E010F5F1F4FC12CD12C7601F80115',
	':1009700041905190619071908F01F5012081F2E0DA',
	':10098000AF0EB11CC301B201609570958095909532',
	':10099000662797FD6395772788279927822F0E94DE',
	':1009A000D30077FE08C07094609450944094411C2A',
	':1009B000511C611C711CF801349740825182628283',
	':1009C0007382C414D504E604F70414F473016201BD',
	':1009D0000815190561F680E1F40111928A95E9F78D',
	':1009E000412C512C3201CE0181969AA389A34C143B',
	':1009F0005D046E047F0409F463C084018AE1A82EBB',
	':100A000081E0B82EFE0131961F01F801419151910C',
	':100A1000619171918F01F10181919191A191B191B8',
	':100A20001F01840F951FA61FB71FF80134978C155F',
	':100A30009D05AE05BF05B4F580839183A283B38382',
	':100A4000F2E0AF0EB11C89A19AA108171907E9F6C7',
	':100A50008BE490E00197F1F760E082E00E94D30020',
	':100A600060E083E00E94D30060E084E00E94D30055',
	':100A700060E08CE00E94D3008BEE90E00197F1F7EC',
	':100A8000D301C2019927AA27BB278F3F9105A10552',
	':100A9000B10511F40E94C9039FEF491A590A690A66',
	':100AA000790AA5CF8C199D09AE09BF09808391836E',
	':100AB000A283B38361E0F50180810E94D300C0CF9F',
	':100AC000A2960FB6F894DEBF0FBECDBFDF91CF91D7',
	':100AD0001F910F91FF90EF90DF90CF90BF90AF905C',
	':100AE0009F908F907F906F905F904F903F902F904E',
	':100AF0000895AF92BF92CF92DF92EF92FF920F9341',
	':100B00001F9388E2A82EB12CC12CD12CE12CF12C02',
	':100B1000870120E030E0A90160E070E0CB010E9495',
	':100B20007F049EE3A92EB12CC12CD12C20E030E013',
	':100B3000A90160E476E080E090E00E947F0420E478',
	':100B400036E040E050E060E070E0CB010E947F04BE',
	':100B500020E030E0A90160EC79EF8FEF9FEF0E9479',
	':100B60007F0420EC39EF4FEF5FEF60E070E0CB01E6',
	':100B70000E947F0428EDA22EBB24BA94CB2CDB2C40',
	':100B800020E030E0A90160E070E0CB010E947F042A',
	':100B90001F910F91FF90EF90DF90CF90BF90AF909B',
	':100BA00008951F920F920FB60F9211242F933F9327',
	':100BB0008F939F93AF93BF938091690190916A0146',
	':100BC000A0916B01B0916C013091680123E0230F7B',
	':100BD0002D3758F50196A11DB11D20936801809312',
	':100BE000690190936A01A0936B01B0936C018091AD',
	':100BF000640190916501A0916601B0916701019631',
	':100C0000A11DB11D8093640190936501A0936601BD',
	':100C1000B0936701BF91AF919F918F913F912F91B9',
	':100C20000F900FBE0F901F90189526E8230F029685',
	':100C3000A11DB11DD2CF1F920F920FB60F9211249A',
	':100C40002F933F934F935F936F937F938F939F93D4',
	':100C5000AF93BF93EF93FF938DE691E00E949D01C8',
	':100C6000FF91EF91BF91AF919F918F917F916F9184',
	':100C70005F914F913F912F910F900FBE0F901F905A',
	':100C800018951F920F920FB60F9211242F938F93E6',
	':100C90009F93EF93FF93E0917D01F0917E0180811E',
	':100CA000E0918301F091840182FD1BC090818091CD',
	':100CB00086018F5F8F7320918701821741F0E09149',
	':100CC0008601F0E0E359FE4F958F80938601FF91F6',
	':100CD000EF919F918F912F910F900FBE0F901F90CA',
	':100CE00018958081F4CF789484B5826084BD84B5F2',
	':100CF000816084BD85B5826085BD85B5816085BD17',
	':100D000080916E00816080936E00109281008091CE',
	':100D10008100826080938100809181008160809356',
	':100D20008100809180008160809380008091B1007B',
	':100D300084608093B1008091B00081608093B000A6',
	':100D400080917A00846080937A0080917A0082603A',
	':100D500080937A0080917A00816080937A008091FC',
	':100D60007A00806880937A001092C100E0917D0142',
	':100D7000F0917E0182E08083E0917901F0917A0127',
	':100D80001082E0917B01F0917C018FEC80831092C6',
	':100D90008501E0918101F091820186E08083E091FC',
	':100DA0007F01F0918001808180618083E0917F01EB',
	':100DB000F0918001808188608083E0917F01F091D3',
	':100DC0008001808180688083E0917F01F0918001C3',
	':100DD00080818F7D808382E00E94B40085E00E9444',
	':100DE000B40083E00E94B40086E00E94B40084E076',
	':100DF0000E94B40087E00E94B4008CE00E94B4001E',
	':100E00008DE00E94B40088E00E94B40089E00E9456',
	':100E1000B40081E491E00E947D028EE090E00E94A7',
	':100E2000670320E030E04EEE52E40E94EF0787FFB8',
	':100E300003C00E94C903F1CF8FE090E00E946703D6',
	':100E400020E030E04CE652E40E94EF0787FDF1CF4E',
	':100E500089E491E00E947D020E947905A12CB12CC9',
	':100E6000650110E5E12EF12C00E010E020E030E01B',
	':100E7000A90160E070E0CB010E947F0481E591E070',
	':100E80000E947D020E94790589E591E00E947D0221',
	':100E9000C0E0D0E00E94C9032097E1F30E948901DD',
	':100EA0008823C1F30E940000F5CFEDE6F1E0138244',
	':100EB000128288EE93E0A0E0B0E084839583A6835D',
	':100EC000B78384E091E09183808385EC90E09587FF',
	':100ED000848784EC90E09787868780EC90E0918B04',
	':100EE000808B81EC90E0938B828B82EC90E0958BF1',
	':100EF000848B86EC90E0978B868B118E128E138EEE',
	':100F0000148E08955058BB27AA270E949A070C9464',
	':100F10000D090E94FF0838F00E94060920F039F4FC',
	':100F20009F3F19F426F40C94FC080EF4E095E7FBBF',
	':100F30000C94F608E92F0E941E0958F3BA176207AD',
	':100F400073078407950720F079F4A6F50C944009FF',
	':100F50000EF4E0950B2EBA2FA02D0B01B9019001D4',
	':100F60000C01CA01A0011124FF27591B99F0593F18',
	':100F700050F4503E68F11A16F040A22F232F342F60',
	':100F80004427585FF3CF469537952795A795F040AE',
	':100F90005395C9F77EF41F16BA0B620B730B840BC3',
	':100FA000BAF09150A1F0FF0FBB1F661F771F881F7B',
	':100FB000C2F70EC0BA0F621F731F841F48F48795D3',
	':100FC00077956795B795F7959E3F08F0B0CF9395C5',
	':100FD000880F08F09927EE0F9795879508950E943E',
	':100FE000D20808F481E008950E9408080C940D09C5',
	':100FF0000E94060958F00E94FF0840F029F45F3F64',
	':1010000029F00C94F60851110C9441090C94FC0839',
	':101010000E941E0968F39923B1F3552391F3951BA0',
	':10102000550BBB27AA2762177307840738F09F5F09',
	':101030005F4F220F331F441FAA1FA9F335D00E2E76',
	':101040003AF0E0E832D091505040E695001CCAF7E3',
	':101050002BD0FE2F29D0660F771F881FBB1F2617A6',
	':1010600037074807AB07B0E809F0BB0B802DBF017D',
	':10107000FF2793585F4F3AF09E3F510578F00C944C',
	':10108000F6080C9441095F3FE4F3983ED4F386954B',
	':1010900077956795B795F7959F5FC9F7880F911D6D',
	':1010A0009695879597F90895E1E0660F771F881F59',
	':1010B000BB1F621773078407BA0720F0621B730B0C',
	':1010C000840BBA0BEE1F88F7E09508950E9426095D',
	':1010D00088F09F5798F0B92F9927B751B0F0E1F0F9',
	':1010E000660F771F881F991F1AF0BA95C9F714C0A9',
	':1010F000B13091F00E944009B1E008950C9440098C',
	':10110000672F782F8827B85F39F0B93FCCF38695E1',
	':1011100077956795B395D9F73EF49095809570953E',
	':1011200061957F4F8F4F9F4F0895E89409C097FBBB',
	':101130003EF490958095709561957F4F8F4F9F4FAE',
	':101140009923A9F0F92F96E9BB279395F6958795F2',
	':1011500077956795B795F111F8CFFAF4BB0F11F4B5',
	':1011600060FF1BC06F5F7F4F8F4F9F4F16C088235C',
	':1011700011F096E911C0772321F09EE8872F762F92',
	':1011800005C0662371F096E8862F70E060E02AF0D3',
	':101190009A95660F771F881FDAF7880F96958795BF',
	':1011A00097F90895990F0008550FAA0BE0E8FEEF94',
	':1011B00016161706E807F907C0F012161306E4071B',
	':1011C000F50798F0621B730B840B950B39F40A2614',
	':1011D00061F0232B242B252B21F408950A2609F4F2',
	':1011E000A140A6958FEF811D811D089597F99F67F6',
	':1011F00080E870E060E008959FEF80EC089500249F',
	':101200000A941616170618060906089500240A946B',
	':1012100012161306140605060895092E0394000CF1',
	':1012200011F4882352F0BB0F40F4BF2B11F460FF80',
	':1012300004C06F5F7F4F8F4F9F4F089557FD9058A9',
	':10124000440F551F59F05F3F71F04795880F97FB8A',
	':10125000991F61F09F3F79F0879508951216130644',
	':101260001406551FF2CF4695F1DF08C01616170673',
	':101270001806991FF1CF86957105610508940895A8',
	':10128000E894BB2766277727CB0197F908950E943A',
	':10129000D20808F48FEF089516F00C940E0A0C94FF',
	':1012A000FC0868940C94F6080E942609A8F3992378',
	':1012B000C1F3AEF3DF93CF931F930F93FF92C92F28',
	':1012C000DD2788232AF02197660F771F881FDAF71A',
	':1012D00020E030E040E85FEB9FE3883920F0803E7B',
	':1012E00038F021968F770E948307E8E6F0E004C08B',
	':1012F0000E948307E5E9F0E00E941C0A8B01BE0111',
	':10130000EC01FB2E6F5771097595771F880B990BB0',
	':101310000E94970828E132E741E35FE30E94AF09AA',
	':10132000AF2D9801AE01FF900F911F91CF91DF91EA',
	':101330000E949A070C940D090E94AF090C940D09A4',
	':101340000E94FF0838F00E94060920F0952311F052',
	':101350000C94F6080C94FC0811240C9441090E948A',
	':101360001E0970F3959FC1F3950F50E0551F629FC2',
	':10137000F001729FBB27F00DB11D639FAA27F00DEE',
	':10138000B11DAA1F649F6627B00DA11D661F829F15',
	':101390002227B00DA11D621F739FB00DA11D621FFA',
	':1013A000839FA00D611D221F749F3327A00D611D17',
	':1013B000231F849F600D211D822F762F6A2F1124F9',
	':1013C0009F5750409AF0F1F088234AF0EE0FFF1F2C',
	':1013D000BB1F661F771F881F91505040A9F79E3F83',
	':1013E000510580F00C94F6080C9441095F3FE4F33A',
	':1013F000983ED4F3869577956795B795F795E795D9',
	':101400009F5FC1F7FE2B880F911D9695879597F9E1',
	':1014100008950E94D208880B990B08959F3F31F0E0',
	':10142000915020F4879577956795B795880F911D12',
	':101430009695879597F90895DF93CF931F930F9310',
	':10144000FF92EF92DF927B018C01689406C0DA2E46',
	':10145000EF010E94AF09FE01E894A5912591359115',
	':1014600045915591A6F3EF010E949A07FE0197015D',
	':10147000A801DA9469F7DF90EF90FF900F911F9128',
	':10148000CF91DF910895A1E21A2EAA1BBB1BFD018B',
	':101490000DC0AA1FBB1FEE1FFF1FA217B307E40753',
	':1014A000F50720F0A21BB30BE40BF50B661F771FAB',
	':1014B000881F991F1A9469F760957095809590958B',
	':1014C0009B01AC01BD01CF010895EE0FFF1F0590F8',
	':0A14D000F491E02D0994F894FFCF89',
	':1014DA0000000000BF011F014C010C027D015B01ED',
	':1014EA006F010500060007000D000200030004005A',
	':1014FA000C000D0A006E616E00696E66006F7666FA',
	':10150A0000206F6E00206F666600543A0020423A4F',
	':10151A000068656174696E67006C61796572203173',
	':0E152A00006C61796572203200646F6E65009E',
	':00000001FF'
].join('\n');

/**
 * The board: a supply, the chip, four step drivers, and for the hot end and the bed each a heater on a MOSFET and a
 * thermistor under its pull-up. Its nets are as wide as their currents need with both heaters on (D191): 15.3 A of the
 * supply, 3.33 A of the hot end, and 9.93 A of the bed, whose MOSFETs of 0.0087 ohms in TO-220s turn 0.1 and 0.86 W
 * into heat.
 */
const PRINTER_BOARD = `{
	"board": 1,
	"outline": { "rect": [90, 64], "round": 2 },
	"bodies": {
		"hotend": { "capacity": 2, "loss": 0.065, "most": 285 },
		"bed": { "capacity": 350, "loss": 1, "most": 110, "start": 58 }
	},
	"parts": [
		{ "name": "J1", "footprint": "pinrow3", "at": [-40, 0], "rotate": 90, "height": 8, "value": "supply 12 V and 5 V", "pins": { "VM": 1, "VCC": 2, "GND": 3 }, "model": { "is": "supply", "volts": { "VM": 12, "VCC": 5, "GND": 0 } } },
		{ "name": "U1", "footprint": "dip28", "at": [-18, 0], "height": 4, "value": "ATmega328P",
			"pins": { "PD0": 2, "PD1": 3, "PD2": 4, "PD3": 5, "PD4": 6, "VCC": 7, "GND": 8, "PD5": 11, "PD6": 12, "PD7": 13, "PB0": 14, "PB1": 15, "PB4": 18, "PB5": 19, "PC0": 23, "PC1": 24 },
			"model": { "is": "atmega328p", "clock": 16000000, "firmware": "printer.hex" } },
		{ "name": "UX", "footprint": "pinrow4", "at": [8, 24], "height": 6, "value": "X step driver", "pins": { "STEP": 1, "DIR": 2, "VM": 3, "GND": 4 }, "model": { "is": "stepper", "microsteps": 16 } },
		{ "name": "UY", "footprint": "pinrow4", "at": [8, 14], "height": 6, "value": "Y step driver", "pins": { "STEP": 1, "DIR": 2, "VM": 3, "GND": 4 }, "model": { "is": "stepper", "microsteps": 16 } },
		{ "name": "UZ", "footprint": "pinrow4", "at": [8, 4], "height": 6, "value": "Z step driver", "pins": { "STEP": 1, "DIR": 2, "VM": 3, "GND": 4 }, "model": { "is": "stepper", "microsteps": 16 } },
		{ "name": "UE", "footprint": "pinrow4", "at": [8, -6], "height": 6, "value": "extruder step driver", "pins": { "STEP": 1, "DIR": 2, "VM": 3, "GND": 4 }, "model": { "is": "stepper", "microsteps": 16 } },
		{ "name": "Q1", "footprint": "to220", "at": [24, -16], "value": "hot end MOSFET", "pins": { "G": 1, "D": 2, "S": 3 }, "model": { "is": "mosfet", "ohms": 0.0087, "amps": 10 } },
		{ "name": "J5", "footprint": "pinrow2", "at": [34, -16], "height": 8, "value": "hot end heater 12 V 40 W", "model": { "is": "heater", "watts": 40, "volts": 12, "body": "hotend" } },
		{ "name": "R1", "footprint": "0603", "at": [24, -22], "value": "4.7k", "model": "resistor" },
		{ "name": "J6", "footprint": "pinrow2", "at": [34, -22], "height": 8, "value": "hot end thermistor 100k 3950", "model": { "is": "thermistor", "ohms": 100000, "beta": 3950, "body": "hotend" } },
		{ "name": "Q2", "footprint": "to220", "at": [24, 22], "value": "bed MOSFET", "pins": { "G": 1, "D": 2, "S": 3 }, "model": { "is": "mosfet", "ohms": 0.0087, "amps": 15 } },
		{ "name": "J9", "footprint": "pinrow2", "at": [34, 22], "height": 8, "value": "bed heater 12 V 120 W", "model": { "is": "heater", "watts": 120, "volts": 12, "body": "bed" } },
		{ "name": "R2", "footprint": "0603", "at": [24, 16], "value": "4.7k", "model": "resistor" },
		{ "name": "J10", "footprint": "pinrow2", "at": [34, 16], "height": 8, "value": "bed thermistor 100k 3950", "model": { "is": "thermistor", "ohms": 100000, "beta": 3950, "body": "bed" } },
		{ "name": "J8", "footprint": "pinrow2", "at": [-40, 18], "height": 8, "value": "serial", "pins": { "RX": 1, "TX": 2 } }
	],
	"nets": [
		{ "name": "VM", "pins": ["J1.VM", "UX.VM", "UY.VM", "UZ.VM", "UE.VM", "J5.1", "J9.1"], "width": 13 },
		{ "name": "5V", "pins": ["J1.VCC", "U1.VCC", "R1.1", "R2.1"] },
		{ "name": "GND", "pins": ["J1.GND", "U1.GND", "UX.GND", "UY.GND", "UZ.GND", "UE.GND", "Q1.S", "Q2.S", "J6.2", "J10.2"], "width": 13 },
		{ "name": "XSTEP", "pins": ["U1.PD2", "UX.STEP"] },
		{ "name": "XDIR", "pins": ["U1.PD5", "UX.DIR"] },
		{ "name": "YSTEP", "pins": ["U1.PD3", "UY.STEP"] },
		{ "name": "YDIR", "pins": ["U1.PD6", "UY.DIR"] },
		{ "name": "ZSTEP", "pins": ["U1.PD4", "UZ.STEP"] },
		{ "name": "ZDIR", "pins": ["U1.PD7", "UZ.DIR"] },
		{ "name": "ESTEP", "pins": ["U1.PB4", "UE.STEP"] },
		{ "name": "EDIR", "pins": ["U1.PB5", "UE.DIR"] },
		{ "name": "HOTEND_GATE", "pins": ["U1.PB0", "Q1.G"] },
		{ "name": "HOTEND_HEAT", "pins": ["Q1.D", "J5.2"], "width": 1.6 },
		{ "name": "HOTEND_TEMP", "pins": ["U1.PC0", "R1.2", "J6.1"] },
		{ "name": "BED_GATE", "pins": ["U1.PB1", "Q2.G"] },
		{ "name": "BED_HEAT", "pins": ["Q2.D", "J9.2"], "width": 7.2 },
		{ "name": "BED_TEMP", "pins": ["U1.PC1", "R2.2", "J10.1"] },
		{ "name": "RX", "pins": ["U1.PD0", "J8.RX"] },
		{ "name": "TX", "pins": ["U1.PD1", "J8.TX"] }
	]
}
`;

/** The printer: a nozzle on x, y, and z over a heated bed, the block of its hot end, and its board. */
const PRINTER_WORLD = `{
	// A small printer: a nozzle on x, y, and z over a heated bed, its hot end's block above it, the board that runs it, and
	// the trail its nozzle leaves while the extruder feeds, in the colour of its filament.
	"world": 1,
	"parameters": {
		"x": { "value": 10, "range": [0, 50] },
		"y": { "value": 10, "range": [0, 50] },
		"z": { "value": 0.2, "range": [0, 30] },
		"e": 0
	},
	"objects": [
		{ "name": "bed", "color": "#2b2f36", "steps": [{ "name": "plate", "do": "box", "from": [-10, -10, -4], "to": [60, 60, 0] }] },
		{ "name": "nozzle", "color": "#c8a050", "at": ["x", "y", "z"], "steps": [{ "name": "tip", "do": "cone", "from": [0, 0, 0], "to": [0, 0, 5], "radius": [0.2, 2.5] }] },
		{ "name": "hotend", "color": "#c0c4c8", "at": ["x", "y", "z"], "steps": [{ "name": "block", "do": "box", "from": [-6, -6, 5], "to": [6, 6, 15] }] },
		{ "name": "carriage", "color": "#3a3f47", "at": ["x", "y", "z"], "steps": [{ "name": "plate", "do": "box", "from": [-12, -10, 15], "to": [12, 10, 20] }] },
		{ "name": "pcb", "board": "printer.board.json", "at": [120, 0, 0] }
	],
	"drives": [
		{ "part": "pcb.UX", "joint": "x", "per": 40 },
		{ "part": "pcb.UY", "joint": "y", "per": 40 },
		{ "part": "pcb.UZ", "joint": "z", "per": 8 },
		{ "part": "pcb.UE", "joint": "e", "per": "3200 / 93" }
	],
	"trails": [{ "object": "nozzle", "while": "e", "color": "#ff8c1a" }],
	"heats": [{ "object": "hotend", "body": "pcb.hotend" }, { "object": "bed", "body": "pcb.bed" }]
}
`;

const view = page => page.locator('.basehalf-card-detail-surface.active .basehalf-world-view');
const readPrinter = page => view(page).evaluate(element => {
	const row = of => element.querySelector(`.basehalf-world-view-run-row[data-of="celsius ${of}"]`);
	return {
		state: element.getAttribute('data-world-state'),
		run: element.getAttribute('data-world-run'),
		time: element.getAttribute('data-world-run-time'),
		hotend: Number.parseFloat(row('pcb.hotend')?.querySelector('.basehalf-world-view-run-value')?.textContent ?? 'NaN'),
		hotendOn: !!row('pcb.hotend')?.querySelector('.basehalf-world-view-run-heater.on'),
		bed: Number.parseFloat(row('pcb.bed')?.querySelector('.basehalf-world-view-run-value')?.textContent ?? 'NaN'),
		heats: element.getAttribute('data-world-heats'),
		trails: element.getAttribute('data-world-trails'),
		preview: element.getAttribute('data-world-preview'),
		serial: [...element.querySelectorAll('.basehalf-world-view-serial-text')].map(text => text.textContent).join(''),
		strip: [...element.querySelectorAll('.basehalf-world-view-problem')].map(line => line.textContent)
	};
});
/** How far the block of the hot end is drawn toward the colour of heat. */
const hotShare = read => Number(/(?:^| )hotend:([0-9.]+)/.exec(read.heats ?? '')?.[1] ?? NaN);

/**
 * Criterion 26 of running a world: a printer whose firmware the Arduino command line built heats its hot end, whose
 * temperature rises in the panel and whose block is drawn toward the colour of heat, and then prints a square of 20 mm in
 * two layers, which is drawn as it grows and stays after Stop; Arrange takes it away; every file keeps its bytes.
 */
export async function assertWorldPrinterHeatsAndItsTrailGrows(page) {
	fs.mkdirSync(path.join(workspacePath, FOLDER), { recursive: true });
	fs.writeFileSync(path.join(workspacePath, FIRMWARE_PATH), `${PRINTER_FIRMWARE}\n`, 'utf8');
	fs.writeFileSync(path.join(workspacePath, BOARD_PATH), PRINTER_BOARD, 'utf8');
	fs.writeFileSync(path.join(workspacePath, WORLD_PATH), PRINTER_WORLD, 'utf8');
	const files = [WORLD_PATH, BOARD_PATH, FIRMWARE_PATH].map(file => ({ file, bytes: fs.readFileSync(path.join(workspacePath, file)) }));
	await quickOpen(page, WORLD_PATH);
	await assertCardDetail(page, WORLD_PATH);
	await waitForReading(() => readPrinter(page), read => read.state === 'built', 'the printer to be built', 120_000);
	await view(page).locator('[data-testid="world-state-run"]').click();
	// The hot end heats from the air with its heater on, each tenth told as it comes, and its block is drawn toward the colour of heat.
	const first = await waitForReading(() => readPrinter(page), read => read.run === 'running' && read.hotend >= 30 && read.hotendOn, 'the hot end to heat with its heater on', 30_000);
	const warm = await waitForReading(() => readPrinter(page), read => read.hotend >= 80, 'the hot end to pass 80 degrees', 30_000);
	if (!(warm.hotend > first.hotend) || !(hotShare(warm) > hotShare(first)) || !(hotShare(warm) > 0.2) || !(warm.bed >= 58)) {
		throw new Error(`The hot end's temperature rises in the panel, and its block is drawn further toward the colour of heat: ${JSON.stringify({ first, warm })}`);
	}
	console.log(`[basehalf-smoke] the hot end stood at ${warm.hotend} degrees at ${warm.time}, its block ${hotShare(warm)} of the way to the colour of heat`);
	// At its temperature the firmware prints the square at two heights: the trail grows to its two layers of five points each, a
	// point more where a layer begins as its rotors ring, its box the square's within 0.03 mm: a rotor passes a stop by the steps'
	// speed over e times its frequency on its coils' spring, 0.0284 mm at these 125 mm/s and 40 mm a turn (D193, D238).
	const squareDrawn = (trails: string | null) => {
		const [name, points, polylines, least, most] = (trails ?? '').split(' ');
		const near = (corner: string | undefined, expected: readonly number[]) => (corner ?? '').split(',').map(Number).every((value, axis) => Math.abs(value - expected[axis]) <= 0.03);
		return name === 'nozzle' && Number(polylines) === 2 && Number(points) >= 10 && Number(points) <= 12 && near(least, [10, 10, 0.2]) && near(most, [30, 30, 0.4]);
	};
	const printed = await waitForReading(() => readPrinter(page), read => read.serial.includes('done') && squareDrawn(read.trails), 'the square of two layers to be printed and drawn', 30_000);
	if (!printed.serial.includes('layer 1') || !printed.serial.includes('layer 2') || printed.strip.length > 0) {
		throw new Error(`The firmware prints both layers once the hot end is hot, and nothing is found: ${JSON.stringify(printed)}`);
	}
	// Stop: the trail stays with the world where the run left it, and the block is drawn in its own colour again.
	await view(page).locator('[data-testid="world-run"]').click();
	const stopped = await waitForReading(() => readPrinter(page), read => read.run === 'off', 'Stop to end the run');
	if (stopped.trails !== printed.trails || stopped.heats !== null) {
		throw new Error(`Stop leaves the trail and draws the block in its own colour: ${JSON.stringify(stopped)}`);
	}
	// Arrange puts the world back as it was, its joints and its trail; Escape then closes Card Detail.
	await view(page).locator('[data-testid="world-state-arrange"]').click();
	await waitForReading(() => readPrinter(page), read => read.trails === null && read.preview === null, 'Arrange to take the trail away with the joints');
	await page.keyboard.press('Escape');
	await page.locator('.basehalf-card-detail.visible').waitFor({ state: 'hidden', timeout: 10_000 });
	for (const { file, bytes } of files) {
		if (!fs.readFileSync(path.join(workspacePath, file)).equals(bytes)) {
			throw new Error(`A run in the view writes no file: ${file} changed`);
		}
	}
}
