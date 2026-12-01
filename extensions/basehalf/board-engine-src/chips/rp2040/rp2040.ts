// Changed by BaseHalf (Pointa Labs), 2026-12-01, from rp2040js 1.4.3's src/rp2040.ts: the chip is assembled from its
// description (description.ts), where its memory map, its blocks at their addresses with their interrupts and DMA
// requests, the waits of its bus, and the number of its interrupts are data; it is the bus of its ARMv6-M core
// (IArmv6mBus), and its PPB is the core's; its flash is the memory of the flash on its QSPI pins, given to it, of that
// flash's size, read in place from its start again above its end, which its reset leaves as it is and which a store in
// place does not change; its ROM is read only; its QSPI pins have their bank of IO, and its regulator and chip reset a
// block (vreg.ts); its pads start at R's reset values (input enabled, 4 mA, a pull-down), where rp2040js's had their
// input off and 12 mA; its clocks start as at its reset, from the ring oscillator, with clk_peri stopped; its PIOs step
// with its system clock (stepPIO) in place of a timer of the host; and its log is kept, not printed.
// Also changed by BaseHalf: its imports, for its place in chips/.
import { CortexM0Core, IArmv6mBus } from '../armv6m/cortex-m0-core.js';
import { RPPPB } from '../armv6m/ppb.js';
import { RPADC } from '../blocks/adc.js';
import { RPBUSCTRL } from '../blocks/busctrl.js';
import { RPClocks } from '../blocks/clocks.js';
import { DREQChannel, RPDMA } from '../blocks/dma.js';
import { GPIOPin } from '../blocks/gpio-pin.js';
import { RPI2C } from '../blocks/i2c.js';
import { RPIO } from '../blocks/io.js';
import { RPPADS } from '../blocks/pads.js';
import { Peripheral, UnimplementedPeripheral } from '../blocks/peripheral.js';
import { RPPIO } from '../blocks/pio.js';
import { RPPLL } from '../blocks/pll.js';
import { RPPSM } from '../blocks/psm.js';
import { RPPWM } from '../blocks/pwm.js';
import { RPReset } from '../blocks/reset.js';
import { RP2040RTC } from '../blocks/rtc.js';
import { RPSIO } from '../blocks/sio.js';
import { RPSPI } from '../blocks/spi.js';
import { RPSSI } from '../blocks/ssi.js';
import { RP2040SysCfg } from '../blocks/syscfg.js';
import { RP2040SysInfo } from '../blocks/sysinfo.js';
import { RPTBMAN } from '../blocks/tbman.js';
import { RPTimer } from '../blocks/timer.js';
import { RPUART } from '../blocks/uart.js';
import { RPUSBController } from '../blocks/usb.js';
import { RPVREG } from '../blocks/vreg.js';
import { RPWatchdog } from '../blocks/watchdog.js';
import { RPXOSC } from '../blocks/xosc.js';
import { IClock } from '../clock/clock.js';
import { SimulationClock } from '../clock/simulation-clock.js';
import { KeptLogger, Logger } from '../utils/logging.js';
import {
  IRp2040Block,
  RP2040_BLOCKS,
  RP2040_CLOCKS,
  RP2040_GPIO_COUNT,
  RP2040_INTERRUPTS,
  RP2040_MEMORY,
  RP2040_PAD_RESET,
  RP2040_QSPI_PAD_RESET,
  RP2040_WAITS,
  RP2040_WAIT_ELSEWHERE,
  Rp2040BlockKind,
} from './description.js';
import { IRQ } from './irq.js';

export const FLASH_START_ADDRESS = RP2040_MEMORY.xip.at;
export const FLASH_END_ADDRESS = RP2040_MEMORY.xip.end;
export const RAM_START_ADDRESS = RP2040_MEMORY.sram.at;
export const APB_START_ADDRESS = RP2040_MEMORY.apb;
export const DPRAM_START_ADDRESS = RP2040_MEMORY.usbRam.at;
export const SIO_START_ADDRESS = RP2040_MEMORY.sio;

const LOG_NAME = 'RP2040';

/**
 * Notified after clk_sys changes. Listeners that cache a frequency derived from clk_sys
 * (PIO clock dividers, for instance) use this to re-derive it.
 */
export type ClockListener = (clkSys: number, oldClkSys: number) => void;

const MB = 1024 * 1024;

/** BaseHalf: the blocks of a kind, in the order of their index, from the description. */
function blocksOf(kind: Rp2040BlockKind): IRp2040Block[] {
  return RP2040_BLOCKS.filter((block) => block.is === kind).sort(
    (a, b) => (a.index ?? 0) - (b.index ?? 0),
  );
}

/** BaseHalf: a block's DMA requests by their numbers. */
function requestsOf(block: IRp2040Block) {
  const { rx, tx } = block.requests!;
  return {
    rx: DREQChannel[rx as keyof typeof DREQChannel],
    tx: DREQChannel[tx as keyof typeof DREQChannel],
  };
}

export class RP2040 implements IArmv6mBus {
  readonly bootrom = new Uint32Array(RP2040_MEMORY.rom.bytes / 4);
  readonly sram = new Uint8Array(RP2040_MEMORY.sram.bytes);
  readonly sramView = new DataView(this.sram.buffer);
  readonly flashView: DataView;
  /** BaseHalf: where an address in the flash's window falls in the flash, which is read again from its start above its end. */
  private readonly flashMask: number;
  readonly usbDPRAM = new Uint8Array(RP2040_MEMORY.usbRam.bytes);
  readonly usbDPRAMView = new DataView(this.usbDPRAM.buffer);

  readonly interrupts = RP2040_INTERRUPTS;
  readonly core = new CortexM0Core(this);

  /* Clocks, as at reset: clk_sys from clk_ref from the ring oscillator, and clk_peri stopped. */
  clkSys: number = RP2040_CLOCKS.rosc;
  clkPeri = 0;

  /** Crystal oscillator frequency: the board's crystal's, which the chip's runner sets. */
  xoscFreq = 12_000_000;
  /** Ring oscillator frequency, its nominal figure. Varies with voltage/temperature on real silicon. */
  roscFreq: number = RP2040_CLOCKS.rosc;

  readonly pllSys: RPPLL;
  readonly pllUsb: RPPLL;
  readonly clocks: RPClocks;

  readonly ppb: RPPPB;
  readonly sio = new RPSIO(this);

  readonly uart = blocksOf('uart').map(
    (block) => new RPUART(this, block.name, IRQ[block.irq!], requestsOf(block)),
  );
  readonly i2c = blocksOf('i2c').map((block) => new RPI2C(this, block.name, IRQ[block.irq!]));
  readonly pwm = new RPPWM(this, 'PWM_BASE');
  readonly adc = new RPADC(this, 'ADC');

  readonly gpio = Array.from({ length: RP2040_GPIO_COUNT }, (_, index) => new GPIOPin(this, index));

  readonly qspi = [
    new GPIOPin(this, 0, 'SCLK'),
    new GPIOPin(this, 1, 'SS'),
    new GPIOPin(this, 2, 'SD0'),
    new GPIOPin(this, 3, 'SD1'),
    new GPIOPin(this, 4, 'SD2'),
    new GPIOPin(this, 5, 'SD3'),
  ];

  readonly dma = new RPDMA(this, 'DMA');
  readonly pio = blocksOf('pio').map(
    (block) => new RPPIO(this, block.name, IRQ[block.irq!], block.index ?? 0),
  );
  readonly usbCtrl = new RPUSBController(this, 'USB');
  readonly spi = blocksOf('spi').map(
    (block) => new RPSPI(this, block.name, IRQ[block.irq!], requestsOf(block)),
  );
  readonly ssi: RPSSI;
  readonly vreg: RPVREG;

  public logger: Logger = new KeptLogger();

  private readonly clockListeners = new Set<ClockListener>();

  readonly peripherals: { [index: number]: Peripheral } = {};

  // Debugging
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  public onBreak = (_code: number) => {
    // TODO: raise HardFault exception
    // console.error('Breakpoint!', code);
  };

  /**
   * BaseHalf: the chip with the clock that counts its time and the memory of the flash on its QSPI pins, which outlives it:
   * a chip after a power-down finds the flash as the one before it left it. A chip without a flash is given none, which
   * reads all ones.
   */
  constructor(
    readonly clock: IClock = new SimulationClock(),
    readonly flash: Uint8Array = new Uint8Array(16 * MB).fill(0xff),
  ) {
    this.flashView = new DataView(this.flash.buffer, this.flash.byteOffset, this.flash.byteLength);
    this.flashMask = this.flash.length > 0 ? this.flash.length - 1 : 0;
    const [pllSys, pllUsb] = blocksOf('pll');
    this.pllSys = new RPPLL(this, pllSys.name);
    this.pllUsb = new RPPLL(this, pllUsb.name);
    this.clocks = new RPClocks(this, blocksOf('clocks')[0].name);
    this.ppb = new RPPPB(this.core, clock, this.clkSys);
    this.ssi = new RPSSI(this, blocksOf('ssi')[0].name);
    this.vreg = new RPVREG(this, blocksOf('vreg')[0].name);
    for (const pin of this.gpio) {
      pin.padValue = RP2040_PAD_RESET;
    }
    this.qspi.forEach((pin, index) => (pin.padValue = RP2040_QSPI_PAD_RESET[index]));
    for (const block of RP2040_BLOCKS) {
      this.peripherals[(block.at >>> 14) << 2] = this.blockOf(block);
    }
    this.reset();
  }

  /** BaseHalf: the block of the description, made or taken from the chip's fields. */
  private blockOf(block: IRp2040Block): Peripheral {
    const index = block.index ?? 0;
    switch (block.is) {
      case 'ssi':
        return this.ssi;
      case 'sysinfo':
        return new RP2040SysInfo(this, block.name);
      case 'syscfg':
        return new RP2040SysCfg(this, block.name);
      case 'clocks':
        return this.clocks;
      case 'resets':
        return new RPReset(this, block.name);
      case 'psm':
        return new RPPSM(this, block.name);
      case 'io':
        return new RPIO(this, block.name, block.bank ?? 'bank0');
      case 'pads':
        return new RPPADS(this, block.name, block.bank ?? 'bank0');
      case 'xosc':
        return new RPXOSC(this, block.name);
      case 'pll':
        return index === 0 ? this.pllSys : this.pllUsb;
      case 'busctrl':
        return new RPBUSCTRL(this, block.name);
      case 'uart':
        return this.uart[index];
      case 'spi':
        return this.spi[index];
      case 'i2c':
        return this.i2c[index];
      case 'adc':
        return this.adc;
      case 'pwm':
        return this.pwm;
      case 'timer':
        return new RPTimer(this, block.name);
      case 'watchdog':
        return new RPWatchdog(this, block.name);
      case 'rtc':
        return new RP2040RTC(this, block.name);
      case 'vreg':
        return this.vreg;
      case 'tbman':
        return new RPTBMAN(this, block.name);
      case 'dma':
        return this.dma;
      case 'usb':
        return this.usbCtrl;
      case 'pio':
        return this.pio[index];
      case 'rosc':
        return new UnimplementedPeripheral(this, block.name);
    }
  }

  loadBootrom(bootromData: Uint32Array) {
    this.bootrom.set(bootromData);
    this.reset();
  }

  /** BaseHalf: the flash is the flash's, and a reset of the chip leaves it as it is. */
  reset() {
    this.core.reset();
    this.pwm.reset();
  }

  /** BaseHalf: the cycles a load or a store waits beyond its instruction's own, by the description's waits. */
  cyclesIO(address: number, write: boolean) {
    for (const wait of RP2040_WAITS) {
      if (address >= wait.from && address < wait.to) {
        return write ? wait.write : wait.read;
      }
    }
    return RP2040_WAIT_ELSEWHERE;
  }

  readUint32(address: number) {
    address = address >>> 0; // round to 32-bits, unsigned
    if (address & 0x3) {
      this.logger.error(
        LOG_NAME,
        `read from address ${address.toString(16)}, which is not 32 bit aligned`,
      );
    }

    const { bootrom } = this;
    if (address < bootrom.length * 4) {
      return bootrom[address >>> 2];
    } else if (address >= FLASH_START_ADDRESS && address < FLASH_END_ADDRESS) {
      // Flash is mirrored four times:
      // - 0x10000000 XIP
      // - 0x11000000 XIP_NOALLOC
      // - 0x12000000 XIP_NOCACHE
      // - 0x13000000 XIP_NOCACHE_NOALLOC
      if (!this.flash.length) {
        return 0xffffffff;
      }
      return this.flashView.getUint32(address & this.flashMask & ~3, true);
    } else if (address >= RAM_START_ADDRESS && address + 3 < RAM_START_ADDRESS + this.sram.length) {
      return this.sramView.getUint32(address - RAM_START_ADDRESS, true);
    } else if (
      address >= DPRAM_START_ADDRESS &&
      address + 3 < DPRAM_START_ADDRESS + this.usbDPRAM.length
    ) {
      return this.usbDPRAMView.getUint32(address - DPRAM_START_ADDRESS, true);
    } else if (address >>> 12 === 0xe000e) {
      return this.ppb.readUint32(address & 0xfff);
    } else if (address >= SIO_START_ADDRESS && address < SIO_START_ADDRESS + 0x10000000) {
      return this.sio.readUint32(address - SIO_START_ADDRESS);
    }

    const peripheral = this.findPeripheral(address);
    if (peripheral) {
      return peripheral.readUint32(address & 0x3fff);
    }

    this.logger.warn(LOG_NAME, `Read from invalid memory address: ${address.toString(16)}`);
    return 0xffffffff;
  }

  /**
   * Recomputes `clkSys` and `clkPeri` from the PLL and CLOCKS registers and updates the
   * peripherals derived from them. Until firmware configures the clock tree, each keeps its default.
   */
  updateClocks() {
    this.updateClkSys();
    this.updateClkPeri();
  }

  private updateClkSys() {
    const clkSys = this.clocks.sysFreq;
    // 0 means clk_sys is fed from an unmodelled or unconfigured source: keep the last value
    if (!clkSys || clkSys === this.clkSys) {
      return;
    }
    const oldClkSys = this.clkSys;
    this.clkSys = clkSys;
    this.ppb.systickTimer.frequency = clkSys;
    for (const channel of this.pwm.channels) {
      channel.timer.frequency = this.pwm.clockFreq;
    }
    for (const listener of this.clockListeners) {
      listener(clkSys, oldClkSys);
    }
  }

  private updateClkPeri() {
    const clkPeri = this.clocks.periFreq;
    // 0 means the clock generator is stopped, or the source is one we do not model
    if (!clkPeri || clkPeri === this.clkPeri) {
      return;
    }
    this.clkPeri = clkPeri;
    for (const uart of this.uart) {
      uart.clkPeriChanged();
    }
  }

  /** Registers a listener to be notified whenever clk_sys changes. Returns an unsubscribe function. */
  addClockListener(listener: ClockListener) {
    this.clockListeners.add(listener);
    return () => this.clockListeners.delete(listener);
  }

  findPeripheral(address: number) {
    return this.peripherals[(address >>> 14) << 2];
  }

  /** We assume the address is 16-bit aligned */
  readUint16(address: number) {
    address = address >>> 0;
    if (address >= FLASH_START_ADDRESS && address < FLASH_END_ADDRESS && this.flash.length) {
      return this.flashView.getUint16(address & this.flashMask & ~1, true);
    } else if (address >= RAM_START_ADDRESS && address + 1 < RAM_START_ADDRESS + this.sram.length) {
      return this.sramView.getUint16(address - RAM_START_ADDRESS, true);
    }

    const value = this.readUint32(address & 0xfffffffc);
    return address & 0x2 ? (value & 0xffff0000) >>> 16 : value & 0xffff;
  }

  readUint8(address: number) {
    address = address >>> 0;
    if (address >= FLASH_START_ADDRESS && address < FLASH_END_ADDRESS && this.flash.length) {
      return this.flash[address & this.flashMask];
    } else if (address >= RAM_START_ADDRESS && address < RAM_START_ADDRESS + this.sram.length) {
      return this.sram[address - RAM_START_ADDRESS];
    }

    const value = this.readUint16(address & 0xfffffffe);
    return (address & 0x1 ? (value & 0xff00) >>> 8 : value & 0xff) >>> 0;
  }

  writeUint32(address: number, value: number) {
    address = address >>> 0;
    const { bootrom } = this;
    const peripheral = this.findPeripheral(address);
    if (peripheral) {
      const atomicType = (address & 0x3000) >> 12;
      const offset = address & 0xfff;
      peripheral.writeUint32Atomic(offset, value, atomicType);
    } else if (address < bootrom.length * 4) {
      this.logger.warn(LOG_NAME, `Write to the ROM at ${address.toString(16)}, which keeps what it holds`);
    } else if (address >= FLASH_START_ADDRESS && address < FLASH_END_ADDRESS) {
      this.logger.warn(LOG_NAME, `Write to the flash in place at ${address.toString(16)}, which keeps what it holds`);
    } else if (address >= RAM_START_ADDRESS && address + 3 < RAM_START_ADDRESS + this.sram.length) {
      this.sramView.setUint32(address - RAM_START_ADDRESS, value, true);
    } else if (
      address >= DPRAM_START_ADDRESS &&
      address + 3 < DPRAM_START_ADDRESS + this.usbDPRAM.length
    ) {
      const offset = address - DPRAM_START_ADDRESS;
      this.usbDPRAMView.setUint32(offset, value, true);
      this.usbCtrl.DPRAMUpdated(offset, value);
    } else if (address >= SIO_START_ADDRESS && address < SIO_START_ADDRESS + 0x10000000) {
      this.sio.writeUint32(address - SIO_START_ADDRESS, value);
    } else if (address >>> 12 === 0xe000e) {
      this.ppb.writeUint32(address & 0xfff, value);
    } else {
      this.logger.warn(LOG_NAME, `Write to undefined address: ${address.toString(16)}`);
    }
  }

  writeUint8(address: number, value: number) {
    address = address >>> 0;
    if (address >= RAM_START_ADDRESS && address < RAM_START_ADDRESS + this.sram.length) {
      this.sram[address - RAM_START_ADDRESS] = value;
      return;
    }

    const alignedAddress = (address & 0xfffffffc) >>> 0;
    const offset = address & 0x3;
    const peripheral = this.findPeripheral(address);
    if (peripheral) {
      const atomicType = (alignedAddress & 0x3000) >> 12;
      const offset = alignedAddress & 0xfff;
      peripheral.writeUint32Atomic(
        offset,
        (value & 0xff) | ((value & 0xff) << 8) | ((value & 0xff) << 16) | ((value & 0xff) << 24),
        atomicType,
      );
      return;
    }
    const originalValue = this.readUint32(alignedAddress);
    const newValue = new Uint32Array([originalValue]);
    new DataView(newValue.buffer).setUint8(offset, value);
    this.writeUint32(alignedAddress, newValue[0]);
  }

  writeUint16(address: number, value: number) {
    // we assume that addess is 16-bit aligned.
    // Ideally we should generate a fault if not!
    address = address >>> 0;

    if (address >= RAM_START_ADDRESS && address + 1 < RAM_START_ADDRESS + this.sram.length) {
      this.sramView.setUint16(address - RAM_START_ADDRESS, value, true);
      return;
    }

    const alignedAddress = (address & 0xfffffffc) >>> 0;
    const offset = address & 0x3;
    const peripheral = this.findPeripheral(address);
    if (peripheral) {
      const atomicType = (alignedAddress & 0x3000) >> 12;
      const offset = alignedAddress & 0xfff;
      peripheral.writeUint32Atomic(offset, (value & 0xffff) | ((value & 0xffff) << 16), atomicType);
      return;
    }
    if (offset === 3) {
      // The halfword spans two words
      this.writeUint8(address, value & 0xff);
      this.writeUint8(address + 1, (value >> 8) & 0xff);
      return;
    }
    const originalValue = this.readUint32(alignedAddress);
    const newValue = new Uint32Array([originalValue]);
    new DataView(newValue.buffer).setUint16(offset, value, true);
    this.writeUint32(alignedAddress, newValue[0]);
  }

  get gpioValues() {
    const { gpio } = this;
    let result = 0;
    for (let gpioIndex = 0; gpioIndex < gpio.length; gpioIndex++) {
      if (gpio[gpioIndex].inputValue) {
        result |= 1 << gpioIndex;
      }
    }
    return result;
  }

  setInterrupt(irq: number, value: boolean) {
    this.core.setInterrupt(irq, value);
  }

  updateIOInterrupt() {
    let interruptValue = false;
    for (const pin of this.gpio) {
      if (pin.irqValue) {
        interruptValue = true;
      }
    }
    this.setInterrupt(IRQ.IO_BANK0, interruptValue);
  }

  /** BaseHalf: whether a PIO's state machine runs, which the chip's runner steps with the system clock. */
  get pioRunning() {
    return !this.pio[0].stopped || !this.pio[1].stopped;
  }

  /** BaseHalf: steps the PIOs that run by cycles of the system clock, one step each, their dividers not followed. */
  stepPIO(cycles: number) {
    for (const pio of this.pio) {
      if (!pio.stopped) {
        for (let cycle = 0; cycle < cycles; cycle++) {
          pio.step();
        }
      }
    }
  }

  step() {
    this.core.executeInstruction();
  }
}
