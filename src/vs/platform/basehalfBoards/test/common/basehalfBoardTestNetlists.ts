/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * The netlists the tests of logic run (docs/specs/board-running.md, "Logic
 * of one's own"): each as Yosys 0.70 wrote it on 2026-11-29 with
 * `read_verilog <name>.v; synth -flatten -top <name>; write_json <name>.json`,
 * with the space between its marks taken out, and before each the
 * description it was written from.
 */

/**
 * ```verilog
 * // A counter of four bits: reset with the clock, counts while it is enabled, and says when it is full.
 * module counter(input wire clk, input wire rst, input wire en, output reg [3:0] count, output wire full);
 *     always @(posedge clk) begin
 *         if (rst) count <= 4'd0;
 *         else if (en) count <= count + 4'd1;
 *     end
 *     assign full = (count == 4'd15);
 * endmodule
 * ```
 */
export const COUNTER_NETLIST = '{"creator":"Yosys 0.70","modules":{"counter":{"attributes":{"top":"00000000000000000000000000000001","src":"counter.v:2.1-8.10"},"ports":{"clk":{"direction":"input","bits":[2]},"rst":{"direction":"input","bits":[3]},"en":{"direction":"input","bits":[4]},"count":{"direction":"output","bits":[5,6,7,8]},"full":{"direction":"output","bits":[9]}},"cells":{"$abc$182$blif$182$0":{"hide_name":1,"type":"$_NOT_","parameters":{},"attributes":{},"port_directions":{"A":"input","Y":"output"},"connections":{"A":[5],"Y":[10]}},"$abc$182$blif$182$1":{"hide_name":1,"type":"$_AND_","parameters":{},"attributes":{},"port_directions":{"A":"input","B":"input","Y":"output"},"connections":{"A":[6],"B":[5],"Y":[11]}},"$abc$182$blif$182$2":{"hide_name":1,"type":"$_AND_","parameters":{},"attributes":{},"port_directions":{"A":"input","B":"input","Y":"output"},"connections":{"A":[7],"B":[11],"Y":[12]}},"$abc$182$blif$182$3":{"hide_name":1,"type":"$_AND_","parameters":{},"attributes":{},"port_directions":{"A":"input","B":"input","Y":"output"},"connections":{"A":[8],"B":[12],"Y":[9]}},"$abc$182$blif$182$4":{"hide_name":1,"type":"$_XOR_","parameters":{},"attributes":{},"port_directions":{"A":"input","B":"input","Y":"output"},"connections":{"A":[8],"B":[12],"Y":[13]}},"$abc$182$blif$182$5":{"hide_name":1,"type":"$_XOR_","parameters":{},"attributes":{},"port_directions":{"A":"input","B":"input","Y":"output"},"connections":{"A":[7],"B":[11],"Y":[14]}},"$abc$182$blif$182$6":{"hide_name":1,"type":"$_XOR_","parameters":{},"attributes":{},"port_directions":{"A":"input","B":"input","Y":"output"},"connections":{"A":[6],"B":[5],"Y":[15]}},"$auto$ff.cc:337:slice$104":{"hide_name":1,"type":"$_SDFFE_PP0P_","parameters":{},"attributes":{"src":"counter.v:3.2-6.5"},"port_directions":{"C":"input","D":"input","E":"input","Q":"output","R":"input"},"connections":{"C":[2],"D":[10],"E":[4],"Q":[5],"R":[3]}},"$auto$ff.cc:337:slice$105":{"hide_name":1,"type":"$_SDFFE_PP0P_","parameters":{},"attributes":{"src":"counter.v:3.2-6.5"},"port_directions":{"C":"input","D":"input","E":"input","Q":"output","R":"input"},"connections":{"C":[2],"D":[15],"E":[4],"Q":[6],"R":[3]}},"$auto$ff.cc:337:slice$106":{"hide_name":1,"type":"$_SDFFE_PP0P_","parameters":{},"attributes":{"src":"counter.v:3.2-6.5"},"port_directions":{"C":"input","D":"input","E":"input","Q":"output","R":"input"},"connections":{"C":[2],"D":[14],"E":[4],"Q":[7],"R":[3]}},"$auto$ff.cc:337:slice$107":{"hide_name":1,"type":"$_SDFFE_PP0P_","parameters":{},"attributes":{"src":"counter.v:3.2-6.5"},"port_directions":{"C":"input","D":"input","E":"input","Q":"output","R":"input"},"connections":{"C":[2],"D":[13],"E":[4],"Q":[8],"R":[3]}}},"netnames":{"$abc$182$new_n11":{"hide_name":1,"bits":[11],"attributes":{}},"$abc$182$new_n12":{"hide_name":1,"bits":[12],"attributes":{}},"$auto$alumacc.cc:578:replace_alu$12.P":{"hide_name":1,"bits":[10,6,7,8],"attributes":{"force_downto":"00000000000000000000000000000001","src":"counter.v:5.25-5.37|/share/techmap.v:287.21-287.22"}},"$auto$alumacc.cc:578:replace_alu$12.Y":{"hide_name":1,"bits":[10,15,14,13],"attributes":{"force_downto":"00000000000000000000000000000001","src":"counter.v:5.25-5.37|/share/techmap.v:270.26-270.27"}},"clk":{"hide_name":0,"bits":[2],"attributes":{"src":"counter.v:2.27-2.30"}},"count":{"hide_name":0,"bits":[5,6,7,8],"attributes":{"src":"counter.v:2.80-2.85"}},"en":{"hide_name":0,"bits":[4],"attributes":{"src":"counter.v:2.59-2.61"}},"full":{"hide_name":0,"bits":[9],"attributes":{"src":"counter.v:2.99-2.103"}},"rst":{"hide_name":0,"bits":[3],"attributes":{"src":"counter.v:2.43-2.46"}}}}}}';

/**
 * ```verilog
 * // Two registers in a chain: the first halves the clock, the second is clocked by the first, and both are reset at any time.
 * module divider(input wire clk, input wire rst_n, output reg half, output reg quarter);
 *     always @(posedge clk or negedge rst_n) begin
 *         if (!rst_n) half <= 1'b0;
 *         else half <= ~half;
 *     end
 *     always @(negedge half or negedge rst_n) begin
 *         if (!rst_n) quarter <= 1'b0;
 *         else quarter <= ~quarter;
 *     end
 * endmodule
 * ```
 */
export const DIVIDER_NETLIST = '{"creator":"Yosys 0.70","modules":{"divider":{"attributes":{"top":"00000000000000000000000000000001","src":"divider.v:2.1-11.10"},"ports":{"clk":{"direction":"input","bits":[2]},"rst_n":{"direction":"input","bits":[3]},"half":{"direction":"output","bits":[4]},"quarter":{"direction":"output","bits":[5]}},"cells":{"$abc$92$blif$92$0":{"hide_name":1,"type":"$_NOT_","parameters":{},"attributes":{},"port_directions":{"A":"input","Y":"output"},"connections":{"A":[4],"Y":[6]}},"$abc$93$blif$93$0":{"hide_name":1,"type":"$_NOT_","parameters":{},"attributes":{},"port_directions":{"A":"input","Y":"output"},"connections":{"A":[5],"Y":[7]}},"$auto$ff.cc:337:slice$90":{"hide_name":1,"type":"$_DFF_NN0_","parameters":{},"attributes":{"src":"divider.v:7.2-10.5"},"port_directions":{"C":"input","D":"input","Q":"output","R":"input"},"connections":{"C":[4],"D":[7],"Q":[5],"R":[3]}},"$auto$ff.cc:337:slice$91":{"hide_name":1,"type":"$_DFF_PN0_","parameters":{},"attributes":{"src":"divider.v:3.2-6.5"},"port_directions":{"C":"input","D":"input","Q":"output","R":"input"},"connections":{"C":[2],"D":[6],"Q":[4],"R":[3]}}},"netnames":{"$0\\\\half[0:0]":{"hide_name":1,"bits":[6],"attributes":{"src":"divider.v:3.2-6.5"}},"$0\\\\quarter[0:0]":{"hide_name":1,"bits":[7],"attributes":{"src":"divider.v:7.2-10.5"}},"clk":{"hide_name":0,"bits":[2],"attributes":{"src":"divider.v:2.27-2.30"}},"half":{"hide_name":0,"bits":[4],"attributes":{"src":"divider.v:2.61-2.65"}},"quarter":{"hide_name":0,"bits":[5],"attributes":{"src":"divider.v:2.78-2.85"}},"rst_n":{"hide_name":0,"bits":[3],"attributes":{"src":"divider.v:2.43-2.48"}}}}}}';

/**
 * ```verilog
 * // A shift register of eight bits without a reset: it takes `mosi` at each rising `sck` while `cs_n` is low,
 * // and shows what it holds on `q` when `cs_n` rises. `any` is high when a bit of `q` is.
 * module shifter(input wire sck, input wire mosi, input wire cs_n, output reg [7:0] q, output wire any);
 *     reg [7:0] shift;
 *     always @(posedge sck) begin
 *         if (!cs_n) shift <= {shift[6:0], mosi};
 *     end
 *     always @(posedge cs_n) begin
 *         q <= shift;
 *     end
 *     assign any = |q;
 * endmodule
 * ```
 */
export const SHIFTER_NETLIST = '{"creator":"Yosys 0.70","modules":{"shifter":{"attributes":{"top":"00000000000000000000000000000001","src":"shifter.v:3.1-12.10"},"ports":{"sck":{"direction":"input","bits":[2]},"mosi":{"direction":"input","bits":[3]},"cs_n":{"direction":"input","bits":[4]},"q":{"direction":"output","bits":[5,6,7,8,9,10,11,12]},"any":{"direction":"output","bits":[13]}},"cells":{"$abc$108$blif$108$0":{"hide_name":1,"type":"$_NOR_","parameters":{},"attributes":{},"port_directions":{"A":"input","B":"input","Y":"output"},"connections":{"A":[7],"B":[8],"Y":[14]}},"$abc$108$blif$108$1":{"hide_name":1,"type":"$_NOR_","parameters":{},"attributes":{},"port_directions":{"A":"input","B":"input","Y":"output"},"connections":{"A":[9],"B":[10],"Y":[15]}},"$abc$108$blif$108$2":{"hide_name":1,"type":"$_AND_","parameters":{},"attributes":{},"port_directions":{"A":"input","B":"input","Y":"output"},"connections":{"A":[14],"B":[15],"Y":[16]}},"$abc$108$blif$108$3":{"hide_name":1,"type":"$_NOR_","parameters":{},"attributes":{},"port_directions":{"A":"input","B":"input","Y":"output"},"connections":{"A":[11],"B":[12],"Y":[17]}},"$abc$108$blif$108$4":{"hide_name":1,"type":"$_NOR_","parameters":{},"attributes":{},"port_directions":{"A":"input","B":"input","Y":"output"},"connections":{"A":[5],"B":[6],"Y":[18]}},"$abc$108$blif$108$5":{"hide_name":1,"type":"$_AND_","parameters":{},"attributes":{},"port_directions":{"A":"input","B":"input","Y":"output"},"connections":{"A":[17],"B":[18],"Y":[19]}},"$abc$108$blif$108$6":{"hide_name":1,"type":"$_NAND_","parameters":{},"attributes":{},"port_directions":{"A":"input","B":"input","Y":"output"},"connections":{"A":[16],"B":[19],"Y":[13]}},"$auto$ff.cc:337:slice$100":{"hide_name":1,"type":"$_DFF_P_","parameters":{},"attributes":{"src":"shifter.v:8.2-10.5"},"port_directions":{"C":"input","D":"input","Q":"output"},"connections":{"C":[4],"D":[20],"Q":[6]}},"$auto$ff.cc:337:slice$101":{"hide_name":1,"type":"$_DFF_P_","parameters":{},"attributes":{"src":"shifter.v:8.2-10.5"},"port_directions":{"C":"input","D":"input","Q":"output"},"connections":{"C":[4],"D":[21],"Q":[7]}},"$auto$ff.cc:337:slice$102":{"hide_name":1,"type":"$_DFF_P_","parameters":{},"attributes":{"src":"shifter.v:8.2-10.5"},"port_directions":{"C":"input","D":"input","Q":"output"},"connections":{"C":[4],"D":[22],"Q":[8]}},"$auto$ff.cc:337:slice$103":{"hide_name":1,"type":"$_DFF_P_","parameters":{},"attributes":{"src":"shifter.v:8.2-10.5"},"port_directions":{"C":"input","D":"input","Q":"output"},"connections":{"C":[4],"D":[23],"Q":[9]}},"$auto$ff.cc:337:slice$104":{"hide_name":1,"type":"$_DFF_P_","parameters":{},"attributes":{"src":"shifter.v:8.2-10.5"},"port_directions":{"C":"input","D":"input","Q":"output"},"connections":{"C":[4],"D":[24],"Q":[10]}},"$auto$ff.cc:337:slice$105":{"hide_name":1,"type":"$_DFF_P_","parameters":{},"attributes":{"src":"shifter.v:8.2-10.5"},"port_directions":{"C":"input","D":"input","Q":"output"},"connections":{"C":[4],"D":[25],"Q":[11]}},"$auto$ff.cc:337:slice$106":{"hide_name":1,"type":"$_DFF_P_","parameters":{},"attributes":{"src":"shifter.v:8.2-10.5"},"port_directions":{"C":"input","D":"input","Q":"output"},"connections":{"C":[4],"D":[26],"Q":[12]}},"$auto$ff.cc:337:slice$81":{"hide_name":1,"type":"$_DFFE_PN_","parameters":{},"attributes":{"src":"shifter.v:5.2-7.5"},"port_directions":{"C":"input","D":"input","E":"input","Q":"output"},"connections":{"C":[2],"D":[3],"E":[4],"Q":[27]}},"$auto$ff.cc:337:slice$82":{"hide_name":1,"type":"$_DFFE_PN_","parameters":{},"attributes":{"src":"shifter.v:5.2-7.5"},"port_directions":{"C":"input","D":"input","E":"input","Q":"output"},"connections":{"C":[2],"D":[27],"E":[4],"Q":[20]}},"$auto$ff.cc:337:slice$83":{"hide_name":1,"type":"$_DFFE_PN_","parameters":{},"attributes":{"src":"shifter.v:5.2-7.5"},"port_directions":{"C":"input","D":"input","E":"input","Q":"output"},"connections":{"C":[2],"D":[20],"E":[4],"Q":[21]}},"$auto$ff.cc:337:slice$84":{"hide_name":1,"type":"$_DFFE_PN_","parameters":{},"attributes":{"src":"shifter.v:5.2-7.5"},"port_directions":{"C":"input","D":"input","E":"input","Q":"output"},"connections":{"C":[2],"D":[21],"E":[4],"Q":[22]}},"$auto$ff.cc:337:slice$85":{"hide_name":1,"type":"$_DFFE_PN_","parameters":{},"attributes":{"src":"shifter.v:5.2-7.5"},"port_directions":{"C":"input","D":"input","E":"input","Q":"output"},"connections":{"C":[2],"D":[22],"E":[4],"Q":[23]}},"$auto$ff.cc:337:slice$86":{"hide_name":1,"type":"$_DFFE_PN_","parameters":{},"attributes":{"src":"shifter.v:5.2-7.5"},"port_directions":{"C":"input","D":"input","E":"input","Q":"output"},"connections":{"C":[2],"D":[23],"E":[4],"Q":[24]}},"$auto$ff.cc:337:slice$87":{"hide_name":1,"type":"$_DFFE_PN_","parameters":{},"attributes":{"src":"shifter.v:5.2-7.5"},"port_directions":{"C":"input","D":"input","E":"input","Q":"output"},"connections":{"C":[2],"D":[24],"E":[4],"Q":[25]}},"$auto$ff.cc:337:slice$88":{"hide_name":1,"type":"$_DFFE_PN_","parameters":{},"attributes":{"src":"shifter.v:5.2-7.5"},"port_directions":{"C":"input","D":"input","E":"input","Q":"output"},"connections":{"C":[2],"D":[25],"E":[4],"Q":[26]}},"$auto$ff.cc:337:slice$99":{"hide_name":1,"type":"$_DFF_P_","parameters":{},"attributes":{"src":"shifter.v:8.2-10.5"},"port_directions":{"C":"input","D":"input","Q":"output"},"connections":{"C":[4],"D":[27],"Q":[5]}}},"netnames":{"$abc$108$new_n10":{"hide_name":1,"bits":[14],"attributes":{}},"$abc$108$new_n11":{"hide_name":1,"bits":[15],"attributes":{}},"$abc$108$new_n12":{"hide_name":1,"bits":[16],"attributes":{}},"$abc$108$new_n13":{"hide_name":1,"bits":[17],"attributes":{}},"$abc$108$new_n14":{"hide_name":1,"bits":[18],"attributes":{}},"$abc$108$new_n15":{"hide_name":1,"bits":[19],"attributes":{}},"any":{"hide_name":0,"bits":[13],"attributes":{"src":"shifter.v:3.98-3.101"}},"cs_n":{"hide_name":0,"bits":[4],"attributes":{"src":"shifter.v:3.60-3.64"}},"mosi":{"hide_name":0,"bits":[3],"attributes":{"src":"shifter.v:3.43-3.47"}},"q":{"hide_name":0,"bits":[5,6,7,8,9,10,11,12],"attributes":{"src":"shifter.v:3.83-3.84"}},"sck":{"hide_name":0,"bits":[2],"attributes":{"src":"shifter.v:3.27-3.30"}},"shift":{"hide_name":0,"bits":[27,20,21,22,23,24,25,26],"attributes":{"src":"shifter.v:4.12-4.17"}}}}}}';

/**
 * ```verilog
 * // A register that begins at 1 by what the description says, and toggles.
 * module started(input wire clk, output reg out);
 *     initial out = 1'b1;
 *     always @(posedge clk) out <= ~out;
 * endmodule
 * ```
 */
export const STARTED_NETLIST = '{"creator":"Yosys 0.70","modules":{"started":{"attributes":{"top":"00000000000000000000000000000001","src":"started.v:2.1-5.10"},"ports":{"clk":{"direction":"input","bits":[2]},"out":{"direction":"output","bits":[3]}},"cells":{"$abc$78$blif$78$0":{"hide_name":1,"type":"$_NOT_","parameters":{},"attributes":{},"port_directions":{"A":"input","Y":"output"},"connections":{"A":[3],"Y":[4]}},"$auto$ff.cc:337:slice$77":{"hide_name":1,"type":"$_DFF_P_","parameters":{},"attributes":{"src":"started.v:4.2-4.36"},"port_directions":{"C":"input","D":"input","Q":"output"},"connections":{"C":[2],"D":[4],"Q":[3]}}},"netnames":{"$0\\\\out[0:0]":{"hide_name":1,"bits":[4],"attributes":{"src":"started.v:4.2-4.36"}},"clk":{"hide_name":0,"bits":[2],"attributes":{"src":"started.v:2.27-2.30"}},"out":{"hide_name":0,"bits":[3],"attributes":{"init":"1","src":"started.v:2.43-2.46"}}}}}}';

/**
 * ```verilog
 * // A latch: `q` follows `d` while `en` is high, and is not said otherwise.
 * module latch(input wire en, input wire d, output reg q);
 *     always @(*) begin
 *         if (en) q = d;
 *     end
 * endmodule
 * ```
 */
export const LATCH_NETLIST = '{"creator":"Yosys 0.70","modules":{"latch":{"attributes":{"top":"00000000000000000000000000000001","src":"latch.v:2.1-6.10"},"ports":{"en":{"direction":"input","bits":[2]},"d":{"direction":"input","bits":[3]},"q":{"direction":"output","bits":[4]}},"cells":{"$auto$ff.cc:337:slice$87":{"hide_name":1,"type":"$_DLATCH_P_","parameters":{},"attributes":{"src":"latch.v:3.2-5.5"},"port_directions":{"D":"input","E":"input","Q":"output"},"connections":{"D":[3],"E":[2],"Q":[4]}}},"netnames":{"d":{"hide_name":0,"bits":[3],"attributes":{"src":"latch.v:2.40-2.41"}},"en":{"hide_name":0,"bits":[2],"attributes":{"src":"latch.v:2.25-2.27"}},"q":{"hide_name":0,"bits":[4],"attributes":{"src":"latch.v:2.54-2.55"}}}}}}';

/** A clock of 1 kHz, a counter of four bits that a button resets, and a light on its highest bit and on `full`. No microcontroller. */
export const COUNTER_BOARD = `{
	"board": 1,
	"outline": { "rect": [40, 24] },
	"parts": [
		{ "name": "J1", "footprint": "pinrow2", "at": [-16, 0], "rotate": 90, "pins": { "V": 1, "G": 2 }, "model": { "is": "supply", "volts": { "V": 3.3, "G": 0 } } },
		{ "name": "X1", "footprint": "sot23", "at": [-8, 6], "pins": { "VCC": 1, "OUT": 2, "GND": 3 }, "model": { "is": "clock", "hertz": 1000 } },
		{ "name": "U1", "footprint": "soic14", "at": [2, 0], "value": "counter",
			"pins": { "clk": 1, "rst": 2, "en": 3, "GND": 7, "count_3": 8, "full": 9, "VCC": 14 },
			"model": { "is": "logic", "netlist": "counter.json" } },
		{ "name": "R1", "footprint": "0603", "at": [-8, -6], "model": "resistor" },
		{ "name": "SW1", "footprint": "pinrow2", "at": [-8, -10], "model": "button" },
		{ "name": "R2", "footprint": "0603", "at": [12, 6], "model": "resistor" },
		{ "name": "D1", "footprint": "0603", "at": [16, 6], "pins": { "A": 1, "K": 2 }, "model": "led" },
		{ "name": "R3", "footprint": "0603", "at": [12, -6], "model": "resistor" },
		{ "name": "D2", "footprint": "0603", "at": [16, -6], "pins": { "A": 1, "K": 2 }, "model": "led" }
	],
	"nets": [
		{ "name": "3V3", "pins": ["J1.V", "X1.VCC", "U1.VCC", "U1.en", "SW1.1"] },
		{ "name": "GND", "pins": ["J1.G", "X1.GND", "U1.GND", "R1.2", "D1.K", "D2.K"] },
		{ "name": "CLK", "pins": ["X1.OUT", "U1.clk"] },
		{ "name": "RST", "pins": ["U1.rst", "SW1.2", "R1.1"] },
		{ "name": "HIGH_BIT", "pins": ["U1.count_3", "R2.1"] },
		{ "name": "D1_A", "pins": ["R2.2", "D1.A"] },
		{ "name": "FULL", "pins": ["U1.full", "R3.1"] },
		{ "name": "D2_A", "pins": ["R3.2", "D2.A"] }
	]
}`;

/**
 * An ATtiny85 whose 500 Hz output clocks two registers in a chain, which a
 * button resets. The second register's output goes back to the pin the
 * firmware reads, and the firmware mirrors it, inverted, to a light.
 */
export const BOTH_BOARD = `{
	"board": 1,
	"outline": { "rect": [44, 26] },
	"parts": [
		{ "name": "J1", "footprint": "pinrow2", "at": [-18, 0], "rotate": 90, "pins": { "V": 1, "G": 2 }, "model": { "is": "supply", "volts": { "V": 3.3, "G": 0 } } },
		{ "name": "U2", "footprint": "dip8", "at": [-6, 0], "value": "ATtiny85",
			"pins": { "PB5": 1, "PB3": 2, "PB4": 3, "GND": 4, "PB0": 5, "PB1": 6, "PB2": 7, "VCC": 8 },
			"model": { "is": "attiny85", "clock": 8000000, "firmware": "tiny.hex" } },
		{ "name": "U3", "footprint": "soic8", "at": [8, 0], "value": "divider",
			"pins": { "clk": 1, "rst_n": 2, "half": 3, "GND": 4, "quarter": 5, "VCC": 8 },
			"model": { "is": "logic", "netlist": "divider.json" } },
		{ "name": "R1", "footprint": "0603", "at": [8, 8], "model": "resistor" },
		{ "name": "SW1", "footprint": "pinrow2", "at": [14, 8], "model": "button" },
		{ "name": "R2", "footprint": "0603", "at": [16, -4], "model": "resistor" },
		{ "name": "D2", "footprint": "0603", "at": [19, -4], "pins": { "A": 1, "K": 2 }, "model": "led" },
		{ "name": "TP1", "footprint": "pinrow2", "at": [16, -9] }
	],
	"nets": [
		{ "name": "3V3", "pins": ["J1.V", "U2.VCC", "U3.VCC", "R1.1"] },
		{ "name": "GND", "pins": ["J1.G", "U2.GND", "U3.GND", "SW1.2", "D2.K"] },
		{ "name": "WAVE", "pins": ["U2.PB0", "U3.clk"] },
		{ "name": "RESET_N", "pins": ["U3.rst_n", "R1.2", "SW1.1"] },
		{ "name": "HALF", "pins": ["U3.half", "TP1.1"] },
		{ "name": "QUARTER", "pins": ["U3.quarter", "U2.PB3"] },
		{ "name": "MIRROR", "pins": ["U2.PB1", "R2.1"] },
		{ "name": "D2_A", "pins": ["R2.2", "D2.A"] }
	]
}`;
