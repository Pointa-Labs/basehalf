/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

/**
 * The section of the agent skill about a world that runs
 * (docs/specs/world-running.md): joints, the actuators of a board, drives,
 * senses, controls, heat and trails, lights, heats, a run in the world view,
 * the command's `run`, and what its report says. It says what the specification
 * says, in the skill's words; a test holds the examples to the readers of
 * world files and board files.
 */

/** The parts of the example's board that the section shows: a bridge, the motor's connector, a start button, and an end switch. */
export const BASEHALF_AGENT_RUNNING_BOARD_PARTS = [
	'{ "name": "U2", "footprint": "pinrow6", "at": [14, 12], "value": "DRV8833 carrier",',
	'  "pins": { "IN1": 1, "IN2": 2, "OUT1": 3, "OUT2": 4, "VM": 5, "GND": 6 }, "model": "bridge" },',
	'{ "name": "J2", "footprint": "pinrow2", "at": [28, 12], "value": "belt motor", "model": { "is": "motor", "volts": 6, "rpm": 200 } },',
	'{ "name": "J3", "footprint": "pinrow2", "at": [14, -12], "value": "start button", "model": "button" },',
	'{ "name": "J4", "footprint": "pinrow2", "at": [28, -12], "value": "end switch", "model": "button" }'
].join('\n');

/** The world of the example, which the reader of world files reads without an error. */
export const BASEHALF_AGENT_RUNNING_WORLD_EXAMPLE = [
	'{',
	'  "world": 1,',
	'  "parameters": { "belt": 0, "travel": { "value": 0, "range": [0, 300] } },',
	'  "objects": [',
	'    { "name": "parcel", "at": ["travel", 0, 0], "steps": [{ "name": "body", "do": "box", "from": [0, -15, 0], "to": [30, 15, 30] }] },',
	'    { "name": "startButton", "at": [-30, 40, 0], "steps": [{ "name": "cap", "do": "cylinder", "from": [0, 0, 0], "to": [0, 0, 6], "radius": 6 }] },',
	'    { "name": "pcb", "board": "conveyor.board.json", "at": [-60, 60, 0] }',
	'  ],',
	'  "drives": [',
	'    { "part": "pcb.J2", "joint": "belt", "per": 40 },',
	'    { "part": "pcb.J2", "joint": "travel", "per": 40, "slips": true }',
	'  ],',
	'  "senses": [{ "part": "pcb.J4", "closed": "travel >= 290" }],',
	'  "controls": [{ "object": "startButton", "part": "pcb.J3" }]',
	'}'
].join('\n');

/** The bodies of a printer's board, the models of its heat, and a trail, as the section writes them; a test reads them with the readers. */
export const BASEHALF_AGENT_HEAT_BODIES = '"bodies": { "hotend": { "capacity": 13, "loss": 0.065, "most": 285 }, "bed": { "capacity": 350, "loss": 1, "most": 110, "start": 55 } }';
export const BASEHALF_AGENT_HEAT_HEATER = '{ "is": "heater", "watts": 40, "volts": 12, "body": "hotend" }';
export const BASEHALF_AGENT_HEAT_THERMISTOR = '{ "is": "thermistor", "ohms": 100000, "beta": 3950, "body": "hotend" }';
export const BASEHALF_AGENT_HEAT_FAN = '{ "is": "motor", "volts": 12, "rpm": 5000, "stall": 0.15, "noLoad": 0.08, "seconds": 0.5, "cools": "hotend", "loss": 0.05 }';
export const BASEHALF_AGENT_TRAIL = '"trails": [{ "object": "nozzle", "point": [0, 0, -30], "while": "e" }]';
/** An object that shows a body, and the colour of a trail, as the section writes them (D189); a test reads them with the reader of worlds. */
export const BASEHALF_AGENT_HEATS = '"heats": [{ "object": "hotend", "body": "pcb.hotend" }]';
export const BASEHALF_AGENT_TRAIL_COLOR = '"color": "#ff8c1a"';

export const BASEHALF_AGENT_RUNNING_WORLD_SECTION: readonly string[] = [
	'## Running a world: a machine that works',
	'',
	'A world that holds boards runs. Every board runs its firmware, as `run` of a board does; a motor, a stepper, or a servo on a board moves a joint of the world; the world\'s parts follow the joint through their `at` and `turn`; and where the joints come, they close switches and turn knobs of the boards, which the firmware reads. What the machine does is what its firmware does: BaseHalf adds no behaviour of a product. Build a machine from these parts and run it from the command, as you run a test, after every change of its firmware, its boards, or its world.',
	'',
	'The parts of a board that moves a belt, as a small example: a bridge, the connector of the belt\'s motor, a start button, and the switch at the belt\'s end. Its nets join the chip\'s `PD5` and `PD6` to `U2.IN1` and `U2.IN2`, `U2.OUT1` and `U2.OUT2` to `J2.1` and `J2.2`, the supply\'s 6 V to `U2.VM`, the chip\'s `PD2` to `J3.1`, and its `PD3` to `J4.1`, the other pins of the button and the switch to the ground; the firmware turns on the pull-ups of `PD2` and `PD3`, drives the bridge when `PD2` reads low, and stops it when `PD3` does.',
	'',
	'```json',
	BASEHALF_AGENT_RUNNING_BOARD_PARTS,
	'```',
	'',
	'And the world it moves, `conveyor.world.json`:',
	'',
	'```json',
	BASEHALF_AGENT_RUNNING_WORLD_EXAMPLE,
	'```',
	'',
	'- **Joints.** A parameter with a `range` is a joint: the travel between its mechanical ends, `"x": { "value": 120, "range": [0, 220] }`, where the run starts it. A parameter without a range that a drive moves has no ends, as a roller, a fan, a wheel, or fed filament: its value grows as far as it goes, 720 for two turns of a roller in degrees. Parts follow joints through `at` (what slides) and `turn` (what swings or turns), and a parameter worked out from a joint, `"carriage": "x + 12"`, follows it.',
	'- **A part off the board is its connector.** A motor on the frame, a switch at the end of an axis, a servo, or a knob\'s potentiometer is written as the connector its wires plug into, with the model of what is at the other end: `J2` above is the motor\'s connector of two pins. A stepper\'s model is on its driver, the part with `STEP` and `DIR`, and the connector of its coils has no model. A switch is a `button`; one of three pins (common, closed at rest, open at rest) names the two it is wired by with `between`.',
	'',
	'The models of what moves and what is sensed, with what they are unless you give their own figures from the part\'s datasheet (none of these was read from one but the drivers\': give yours):',
	'',
	'| `is` | Pins it needs | Fields, and what they are unless given |',
	'| --- | --- | --- |',
	'| `motor` | pads 1 and 2 | `volts` 6, its rated voltage; `rpm` 200, its speed there with nothing on its shaft; `stall` 1 and `noLoad` 0.1, its currents in amperes there with its shaft held and turning free; `seconds` 0.05, its time constant; `henries`, its winding\'s inductance, its ohms times 0.0005 (3 mH for these) |',
	'| `bridge` | `IN1`, `IN2`, `OUT1`, `OUT2`, `VM`, `GND`, and `EN` if you name it | `ohms` 0.18, of each switch; `amps` 1.5, the most of an output; `inputVolts` 11.8, the most of `VM` (these three the DRV8833\'s, from its datasheet) |',
	'| `stepper` | `STEP`, `DIR`, `VM`, `GND`, and `EN`, `MS1`, `MS2`, `MS3` if you name them | `steps` 200, full steps a turn; `microsteps`, by the `MS` pins where you give none; `amps` 0.5, what the driver and motor draw from `VM` while enabled; `inputVolts` 35, the most of `VM` (the A4988\'s) |',
	'| `servo` | `SIG`, `VCC`, `GND` | `pulse` [544, 2400], the microseconds at the two ends of its travel; `angle` 180, its travel; `speed` 0.1, its seconds for 60 degrees; `amps` 0.25, while it moves |',
	'| `mosfet` | `G`, `D`, `S` | `volts` 2.5, the gate over the source from which it conducts; `ohms` 0.05 then; `amps` 3, its most |',
	'| `potentiometer` | pads 1, 2 (the wiper), and 3 | `ohms`, or its `value` read as a resistor\'s (`"10k"`); `wiper` 0.5, where it stands while no sense moves it |',
	'| `encoder` | `A`, `B`, `C` | none: two contacts, `A` to `C` and `B` to `C` |',
	'',
	'- A `motor` turns forward while its pin 1 is above its pin 2, at the speed the voltage across it gives: on its rated `volts` it comes to `rpm` and carries `noLoad`, held it draws `stall`, and it gains about two thirds of the way to its speed in `seconds`. Its winding and its turning are in the currents of its board, so the board needs a `supply`, and every resistor its ohms; where the currents are not worked out, a motor stands still and its report says why. A motor that coasts slows by its friction; one whose two pins are held to one level brakes. Its winding\'s current cannot step: in each state of the board it goes toward what the state gives it by the time constant of its winding over the resistance of its way, 0.47 ms through a bridge for these figures, and the motor turns by that current. So a pulse of a wave much faster than that brings a part of the current at rest, and on a wave a motor carries and turns by the wave\'s mean, as a real one does: the most current of the parts on its way, and its supply\'s, mean what they say.',
	'- A `bridge` works as the DRV8833 does: `IN1` low and `IN2` low coast, `IN1` high turns forward (`OUT1` high, `OUT2` low), `IN2` high turns back, both high brake. With `EN` named, it does nothing while `EN` is low. A wave on one input sets the speed, and the run follows each of its edges; on a wave that coasts between its pulses the motor turns by the current its pulses bring, some 166 of its 200 rpm on 80% at 976 Hz. An output above `amps` is `over rating`: a stalled motor draws most. A `VM` above `inputVolts` is `over rating` too: give a driver for 12 V its own, as a DRV8871 is `"inputVolts": 50`, from the absolute maximum ratings of its datasheet. A bridge whose `VM` has no power drives nothing, which is `no power` at its `VM` the first time its inputs tell it to drive.',
	'- A `stepper` moves one microstep at each rising edge of `STEP` while its driver is enabled (`EN` low, as on the common carriers, or not named) and its `VM` has power: forward while `DIR` is high. Its microsteps are `microsteps` where you give them, and otherwise the levels of `MS1`, `MS2`, `MS3` by the A4988\'s table (all low a full step, high-low-low a half, low-high-low a quarter, high-high-low an eighth, all high a sixteenth); give `microsteps` for a driver of another table. Steps of tens of kHz run; each is followed at the moment the chip makes it.',
	'- A `servo` goes to the angle its pulse asks, in proportion between the two widths of `pulse`, at its `speed`, starting from the middle of its travel; a pulse from a firmware\'s servo library for 90 degrees is 1472 microseconds. Its joint stands at the value the file gives it while the servo is at the middle. When you make the pulses with a timer yourself, set the timer\'s mode before its compare value: in a PWM mode the chip holds a compare value back until its timer comes round, so one written before the mode changes may never apply.',
	'- A `mosfet` switches a load to the ground, a motor, a fan, a heater: it conducts while its gate is at its `volts` or more over its source; a gate below that leaves it off, with a `note` beside it in `currents`.',
	'- **Drives.** `{ "part": "pcb.J2", "joint": "belt", "per": 40 }` moves the joint by `per` of its unit for each turn of the actuator forward: a belt by its pulley\'s teeth times their pitch (20 x 2 = 40 mm), a lead screw by its lead (8 mm), an arm on a servo\'s horn by 360 degrees. `per` may be an expression of the parameters, and negative to turn the joint the other way. One actuator may drive several joints, as a roller and the parcel it carries; a joint is driven by one drive.',
	'- **At a joint\'s end** the actuator stops with it, as a screw stops when its carriage meets the frame: a DC motor stalls and draws its stall current, a stepper loses the steps beyond the end, and a servo strains. These are the findings `stalled` and `lost steps` of the world, which say the joint, the end, the time, and a motor\'s current there: a stepper that lost steps no longer stands where its firmware counts it. A drive with `"slips": true` slips at the ends instead, as a belt under a parcel that has met its end plate: the parcel stays, the motor runs on, and nothing is found; the joint\'s entry of `ends` there has `slipped`, `from` and `to` when the drive ran on and `by` how far. Stop a motor before an end with a switch the firmware reads, and home a stepper to a switch, not to the frame.',
	'- **Senses.** `{ "part": "pcb.J4", "closed": "travel >= 290" }` closes a `button` while the condition holds: two expressions with `<`, `<=`, `>`, or `>=` between them, or three, as `"10 <= x <= 12"`; a switch closed at rest that opens at the end is `"x > 0.5"`. `"wiper": "knob / 270"` puts a `potentiometer`\'s wiper from 0 at pad 1 to 1 at pad 3, which a pin of the chip on the wiper measures. `"cycles": "wheel / 360 * 20"` turns an `encoder`: in each cycle `A` closes, then `B`, then `A` opens, then `B`, so `A` leads `B` going forward. A sense is worked out again whenever a joint it names moves: at the very step of a stepper, and within a millisecond for a motor or a servo. A part is sensed once. Bodies that touch are not a sense yet: give the condition of the joints at which they touch.',
	'- **Controls.** `{ "object": "startButton", "part": "pcb.J3" }` makes an object of the world a button a person presses in the world view, which holds the board\'s `button` down while it is held. The command presses it by the object or by the part.',
	'- **A control that latches**, `{ "object": "keySwitch", "part": "pcb.J8", "latch": true }`, is a key or a toggle: it starts off, a press turns it on and it stays, the next press turns it off, and letting go does nothing, in the view and in the command, where `presses` says `held` for each press of it. A key that powers the whole machine is a latching control on its board\'s key (running a board, above): a `button` in the supply\'s line, or a regulator\'s enable on a contact that is `"normally": "closed"`. The board runs from the start without power, and its chip starts from its reset when the key turns it on, as on the desk; turned off, the chip stops, and what it drove falls to what the circuit holds, so a bridge whose inputs have resistors to the ground coasts its motor.',
	'- **Lights.** `"lights": [{ "object": "runLamp", "part": "pcb.D3" }]` makes an object of the world a lamp of a board\'s `led`, drawn lit in its own colour while the run lights the light: a lamp on a panel is a light of the board wired through a connector, as a motor is. An object may be a control and a light both, a button that lights up.',
	`- **Heats.** \`${BASEHALF_AGENT_HEATS}\` makes an object of the world show how hot a body of a board is: while the world runs in its view, the object is drawn from its own colour toward an orange red as the body heats, all of it at the body's \`most\`, which the body needs for it.`,
	'- **In the view.** A person runs the world in its view with Run and watches it move in real time, from where its joints stand: they press each control with the pointer on its body, see a board\'s lights lit on their parts (give a light a `height`, or it has no body to light), turn a joint that no drive moves by its slider, and send a line to any serial port of a board\'s chip in the field under its text, as G-code to a printer. They read each body\'s temperature at the top of the panel, with a flame while a heater of it is on, and see each trail drawn as it grows, a thread 0.4 mm wide, which stays after Stop until Escape.',
	'- A board with actuators also runs alone with `basehalf --board` and `run`: its actuators are free, and its report has `actuators`.',
	`- **Heat.** A board file may have bodies that its heaters heat, its thermistors read, and its fans cool: \`${BASEHALF_AGENT_HEAT_BODIES}\`. \`capacity\` is joules a kelvin (grams times 0.9 for aluminium, 0.38 for brass), \`loss\` the watts a kelvin it gives the air (the power that holds it at a temperature, over that temperature less the air's), \`most\` the degrees above which a part of it fails, and \`start\` where it starts, the air's (\`ambient\`) unless given: start a bed warm rather than wait minutes for it. None has a figure of its own; the figures here were worked out from the masses of a hot end's aluminium block and of a bed, so give yours. A body follows T\u221e + (T0 \u2212 T\u221e) e^(\u2212t \u00d7 loss / capacity), T\u221e = air + power / loss: this hot end on 38.9 W reaches 200 \u00b0C in 69 s and holds it on 11.4 W.`,
	`- \`${BASEHALF_AGENT_HEAT_HEATER}\` (pads 1 and 2) is a cartridge of 12 V and 40 W, 3.6 ohms, or give its \`ohms\`; a bed of 12 V and 120 W is \`"watts": 120, "volts": 12\`. Its power is the circuit's in each state, so a \`mosfet\` from a pin, or a wave on its gate, heats it by the time it conducts: give the MOSFET its own \`amps\`, as a cartridge draws 3.3 A. Above its rating, as on 24 V, it is \`over rating\`. \`${BASEHALF_AGENT_HEAT_THERMISTOR}\` (pads 1 and 2), or the maker's \`"table": [[25, 100000], [100, 6975], [200, 745]]\` of degrees and ohms, from a pin the chip measures to the ground under 4.7 k\u03a9 to 5 V, reads 978 of 1024 at 25 \u00b0C, 611 at 100 \u00b0C, and 140 at 200 \u00b0C: the firmware works the temperature out with the same beta. Without \`body\` it reads the air, as one that came off its body. A fan is a \`motor\` that \`cools\` a body, adding its \`loss\` at its \`rpm\` in proportion to its speed: \`${BASEHALF_AGENT_HEAT_FAN}\`.`,
	'- The board\'s report has `heat`: each body\'s `start`, `end`, `least`, `most` with when (`at`), and `samples` every `every`; each heater\'s share of the time it was `on` and its `joules`. A body above its `most` is `too hot`. Holding a temperature, and finding that a thermistor does not follow its heater (thermal runaway), is your firmware\'s: the run finds only the body above its `most`.',
	`- **Trails.** \`${BASEHALF_AGENT_TRAIL}\` records where a point of an object goes, in the object's own coordinates, while the joint \`e\` moves forward (the filament fed); \`"while": "pen <= 0"\` makes it while a condition holds (a pen down). \`${BASEHALF_AGENT_TRAIL_COLOR}\` is the colour the view draws it in, the filament's or the ink's; without it, its object's. A pause of 10 ms or a move back (a retraction) ends a stretch, and the steps of a stepper are smoothed out to 0.05 mm. The report's \`trails\` has each one's \`length\`, \`box\`, \`layers\` by height (\`z\`, \`length\`, \`box\`), and \`path\`: its polylines, 1,000 points at most, drawn to \`within\` mm of the way.`,
	'',
	'`basehalf --world \'{"run": "conveyor.world.json", "for": 5, "press": [{ "part": "startButton", "at": 0.5, "for": 0.1 }]}\'` runs the world for `for` seconds of its own time (1 unless given, 600 at most) with every board it holds, each with the firmware its board file names, and prints the report. `press` presses a control or a button (`pcb.J3`) at a time for a time; `"serial": [{ "board": "pcb", "at": 0.2, "text": "go\\n" }]` sends text to a board; `"set": { "x": 100 }` starts a joint elsewhere or gives a parameter another number; `"every": 0.05` takes the samples of the joints and of the bodies that far apart (0.1 s unless given, further apart for a run of more than 20 s); `"firmware": { "pcb": "build/probe.hex" }` runs a board of the world with another firmware than its file names, by its object, from the folder the command runs in, so a variant of a machine needs no copy of its board file; `"ambient"` is the air around every board. It builds no solid: check that the parts keep clear of each other with `check` and `vary`.',
	'',
	'- `joints` in the report has each joint that a drive moves or a sense reads: `start`, `end`, `least`, `most`, `travel` (how far it went, forth and back); `moves`, each stretch it moved one way, with when it began and ended (`from`, `to`) and its values then (`start`, `end`), a stretch ending when it turns back or stands still for 10 ms; `ends`, each time it came to an end of its range, and when it `left` it; and `samples`, its value at 0 and every `every` seconds after (`every` is given at the top). Values are to a millionth of their unit, times to a millionth of a second.',
	'- `senses` has each sense by its part: a switch\'s `closed` spans and how many `times` it closed; a wiper\'s `start`, `end`, `least`, `most`; an encoder\'s `cycles` at the `end` and its contacts\' `edges`. `presses` says whether each press changed a level of its board.',
	'- `boards` has each board\'s run report, as `run` of a board gives it, by the name of its object, with `actuators`: a motor\'s `turns` (forward less back), its `rpm` at the end and its `most`, the spans it was `turning`, and its `stalls`; a stepper\'s `microsteps`, its `steps` forward and back, `turns`, its `fastest` rate, the edges it `ignored` (disabled or without power), and the steps it `lost`; a servo\'s `angle`, its `pulses` and last `width`, and its `stalls`; and each one\'s `steady`, the last stretch of 0.1 s or more in which it moved at one speed, within 1%: `from` and `to`, its `rpm` (`degrees` a second for a servo), `amps`, its mean current then, and `supplies`, the mean current of each supply of its board then, which is the current with the belt at full speed. Each board\'s `currents` hold the motors, drivers, and switches to their ratings, as for any part.',
	'- `findings` has the world\'s own, `stalled` and `lost steps`; a board\'s own are in its report, and a step, a pulse, or a bridge\'s inputs that come to a part without power are `no power` there. The command exits with 0 only when neither the world nor a board found anything. The time is the chips\' own, so the same files and request give the same report.',
	'- Not modelled: the mass, the force, and the friction of what moves (a motor is unloaded until a joint\'s end), the heat of motors and drivers, heat between two bodies (a body has one temperature, which its thermistors read at once, and loses its heat to the air alone), what a trail lays (its width and its solid), a stepper\'s torque (it follows every step, however fast), and wires between two boards, which meet only through the world: what one board moves reaches a board after it in the world\'s objects at that moment, and one before it at the end of the millisecond.'
];
