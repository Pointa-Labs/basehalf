/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Pointa Labs. All rights reserved.
 *  Licensed under the Apache License, Version 2.0. See LICENSE in the repository root.
 *--------------------------------------------------------------------------------------------*/

// The RP2040 described, as data (docs/specs/board-running.md, "The RP2040", D208): its memory map, the wait of each place
// of it, which block is at which address with its interrupt and its DMA requests, its pins and the function of each, its
// pads at reset, and its clocks at reset. R is Raspberry Pi Ltd's RP2040 Datasheet, release 13 (build 4c5ccacb2c2f).
// rp2040.ts assembles the chip from these; the blocks are code, in ../blocks/.

import type { IRQ } from './irq.js';

/** The places of its memory map (R section 2.2, Table 16). */
export const RP2040_MEMORY = {
  /** Its boot ROM, 16 KB. */
  rom: { at: 0x00000000, bytes: 16 * 1024 },
  /** Its flash read in place, from 0x10000000, in four windows of 16 MB: cached and allocating, not allocating, not cached, and neither. */
  xip: { at: 0x10000000, end: 0x14000000, window: 0x01000000 },
  /** Its SSI, through which the flash is read and written by commands. */
  ssi: 0x18000000,
  /** Its working memory, 264 KB in six banks, as one region. */
  sram: { at: 0x20000000, bytes: 264 * 1024 },
  /** The blocks of the APB, and those of the AHB-Lite. */
  apb: 0x40000000,
  ahb: 0x50000000,
  /** Its USB controller's memory, 4 KB. */
  usbRam: { at: 0x50100000, bytes: 4 * 1024 },
  /** The SIO of each core. */
  sio: 0xd0000000,
  /** The core's own private peripheral bus: its NVIC, SysTick, and system control block, at 0xE000E000. */
  ppb: 0xe000e000
} as const;

/**
 * The cycles a load or a store waits at each place beyond its instruction's own, as rp2040js 1.4.3 counts them: none at
 * the SIO, which is single cycle (R section 2.3.1), three to read and four to write a block of the APB, which a bridge reaches,
 * and one at every other place.
 */
export const RP2040_WAITS: readonly { readonly from: number; readonly to: number; readonly read: number; readonly write: number }[] = [
  { from: 0xd0000000, to: 0xe0000000, read: 0, write: 0 },
  { from: 0x40000000, to: 0x50000000, read: 3, write: 4 }
];
export const RP2040_WAIT_ELSEWHERE = 1;

/** The number of its interrupts, IRQ 0 to 25 (R section 2.3.2, Table 81): TIMER_IRQ_0 to RTC_IRQ. */
export const RP2040_INTERRUPTS = 26;

/** What a block is, by the code that runs it. */
export type Rp2040BlockKind = 'ssi' | 'sysinfo' | 'syscfg' | 'clocks' | 'resets' | 'psm' | 'io' | 'pads' | 'xosc' | 'pll' | 'busctrl'
  | 'uart' | 'spi' | 'i2c' | 'adc' | 'pwm' | 'timer' | 'watchdog' | 'rtc' | 'rosc' | 'vreg' | 'tbman' | 'dma' | 'usb' | 'pio';

/** The DMA requests of a block that has them, by their names in R Table 120. */
export interface IRp2040Requests {
  readonly rx: string;
  readonly tx: string;
}

export interface IRp2040Block {
  /** Its address, at the start of its 4 KB of registers and their three atomic aliases (R section 2.1.2). */
  readonly at: number;
  /** Its name in R's lists of registers, and in the chip's log. */
  readonly name: string;
  readonly is: Rp2040BlockKind;
  /** The one of two blocks of a kind, from 0. */
  readonly index?: number;
  /** Its interrupt, by its name in R Table 81. */
  readonly irq?: keyof typeof IRQ;
  readonly requests?: IRp2040Requests;
  /** For the two banks of IO and of pads: the user's 30 pins, or the 6 of the QSPI. */
  readonly bank?: 'bank0' | 'qspi';
}

/** Its blocks at their addresses (R section 2.2, Table 16). */
export const RP2040_BLOCKS: readonly IRp2040Block[] = [
  { at: 0x18000000, name: 'SSI', is: 'ssi' },
  { at: 0x40000000, name: 'SYSINFO_BASE', is: 'sysinfo' },
  { at: 0x40004000, name: 'SYSCFG', is: 'syscfg' },
  { at: 0x40008000, name: 'CLOCKS_BASE', is: 'clocks' },
  { at: 0x4000c000, name: 'RESETS_BASE', is: 'resets' },
  { at: 0x40010000, name: 'PSM_BASE', is: 'psm' },
  { at: 0x40014000, name: 'IO_BANK0_BASE', is: 'io', bank: 'bank0' },
  { at: 0x40018000, name: 'IO_QSPI_BASE', is: 'io', bank: 'qspi' },
  { at: 0x4001c000, name: 'PADS_BANK0_BASE', is: 'pads', bank: 'bank0' },
  { at: 0x40020000, name: 'PADS_QSPI_BASE', is: 'pads', bank: 'qspi' },
  { at: 0x40024000, name: 'XOSC_BASE', is: 'xosc' },
  { at: 0x40028000, name: 'PLL_SYS_BASE', is: 'pll', index: 0 },
  { at: 0x4002c000, name: 'PLL_USB_BASE', is: 'pll', index: 1 },
  { at: 0x40030000, name: 'BUSCTRL_BASE', is: 'busctrl' },
  { at: 0x40034000, name: 'UART0', is: 'uart', index: 0, irq: 'UART0', requests: { rx: 'DREQ_UART0_RX', tx: 'DREQ_UART0_TX' } },
  { at: 0x40038000, name: 'UART1', is: 'uart', index: 1, irq: 'UART1', requests: { rx: 'DREQ_UART1_RX', tx: 'DREQ_UART1_TX' } },
  { at: 0x4003c000, name: 'SPI0', is: 'spi', index: 0, irq: 'SPI0', requests: { rx: 'DREQ_SPI0_RX', tx: 'DREQ_SPI0_TX' } },
  { at: 0x40040000, name: 'SPI1', is: 'spi', index: 1, irq: 'SPI1', requests: { rx: 'DREQ_SPI1_RX', tx: 'DREQ_SPI1_TX' } },
  { at: 0x40044000, name: 'I2C0', is: 'i2c', index: 0, irq: 'I2C0' },
  { at: 0x40048000, name: 'I2C1', is: 'i2c', index: 1, irq: 'I2C1' },
  { at: 0x4004c000, name: 'ADC', is: 'adc' },
  { at: 0x40050000, name: 'PWM_BASE', is: 'pwm' },
  { at: 0x40054000, name: 'TIMER_BASE', is: 'timer' },
  { at: 0x40058000, name: 'WATCHDOG_BASE', is: 'watchdog' },
  { at: 0x4005c000, name: 'RTC_BASE', is: 'rtc' },
  { at: 0x40060000, name: 'ROSC_BASE', is: 'rosc' },
  { at: 0x40064000, name: 'VREG_AND_CHIP_RESET_BASE', is: 'vreg' },
  { at: 0x4006c000, name: 'TBMAN_BASE', is: 'tbman' },
  { at: 0x50000000, name: 'DMA', is: 'dma' },
  { at: 0x50110000, name: 'USB', is: 'usb' },
  { at: 0x50200000, name: 'PIO0', is: 'pio', index: 0, irq: 'PIO0_IRQ0' },
  { at: 0x50300000, name: 'PIO1', is: 'pio', index: 1, irq: 'PIO1_IRQ0' }
];

/** Its user's pins, GPIO0 to GPIO29 (R Table 636). */
export const RP2040_GPIO_COUNT = 30;

/** Its QSPI pins in the order of their bank's registers (R Table 327, IO_QSPI). */
export const RP2040_QSPI_PINS = ['QSPI_SCLK', 'QSPI_CSn', 'QSPI_SD0', 'QSPI_SD1', 'QSPI_SD2', 'QSPI_SD3'] as const;

/**
 * The function of each user's pin by its function select F1 to F9 (R Table 2, pp. 13-14), each as `BLOCK SIGNAL`; `NULL`,
 * 31, is none. F5 is the SIO, F6 and F7 the PIOs, for every pin.
 */
export const RP2040_GPIO_FUNCTIONS: readonly (readonly string[])[] = [
  ['SPI0 RX', 'UART0 TX', 'I2C0 SDA', 'PWM0 A', 'SIO', 'PIO0', 'PIO1', '', 'USB OVCUR_DET'],
  ['SPI0 CSn', 'UART0 RX', 'I2C0 SCL', 'PWM0 B', 'SIO', 'PIO0', 'PIO1', '', 'USB VBUS_DET'],
  ['SPI0 SCK', 'UART0 CTS', 'I2C1 SDA', 'PWM1 A', 'SIO', 'PIO0', 'PIO1', '', 'USB VBUS_EN'],
  ['SPI0 TX', 'UART0 RTS', 'I2C1 SCL', 'PWM1 B', 'SIO', 'PIO0', 'PIO1', '', 'USB OVCUR_DET'],
  ['SPI0 RX', 'UART1 TX', 'I2C0 SDA', 'PWM2 A', 'SIO', 'PIO0', 'PIO1', '', 'USB VBUS_DET'],
  ['SPI0 CSn', 'UART1 RX', 'I2C0 SCL', 'PWM2 B', 'SIO', 'PIO0', 'PIO1', '', 'USB VBUS_EN'],
  ['SPI0 SCK', 'UART1 CTS', 'I2C1 SDA', 'PWM3 A', 'SIO', 'PIO0', 'PIO1', '', 'USB OVCUR_DET'],
  ['SPI0 TX', 'UART1 RTS', 'I2C1 SCL', 'PWM3 B', 'SIO', 'PIO0', 'PIO1', '', 'USB VBUS_DET'],
  ['SPI1 RX', 'UART1 TX', 'I2C0 SDA', 'PWM4 A', 'SIO', 'PIO0', 'PIO1', '', 'USB VBUS_EN'],
  ['SPI1 CSn', 'UART1 RX', 'I2C0 SCL', 'PWM4 B', 'SIO', 'PIO0', 'PIO1', '', 'USB OVCUR_DET'],
  ['SPI1 SCK', 'UART1 CTS', 'I2C1 SDA', 'PWM5 A', 'SIO', 'PIO0', 'PIO1', '', 'USB VBUS_DET'],
  ['SPI1 TX', 'UART1 RTS', 'I2C1 SCL', 'PWM5 B', 'SIO', 'PIO0', 'PIO1', '', 'USB VBUS_EN'],
  ['SPI1 RX', 'UART0 TX', 'I2C0 SDA', 'PWM6 A', 'SIO', 'PIO0', 'PIO1', '', 'USB OVCUR_DET'],
  ['SPI1 CSn', 'UART0 RX', 'I2C0 SCL', 'PWM6 B', 'SIO', 'PIO0', 'PIO1', '', 'USB VBUS_DET'],
  ['SPI1 SCK', 'UART0 CTS', 'I2C1 SDA', 'PWM7 A', 'SIO', 'PIO0', 'PIO1', '', 'USB VBUS_EN'],
  ['SPI1 TX', 'UART0 RTS', 'I2C1 SCL', 'PWM7 B', 'SIO', 'PIO0', 'PIO1', '', 'USB OVCUR_DET'],
  ['SPI0 RX', 'UART0 TX', 'I2C0 SDA', 'PWM0 A', 'SIO', 'PIO0', 'PIO1', '', 'USB VBUS_DET'],
  ['SPI0 CSn', 'UART0 RX', 'I2C0 SCL', 'PWM0 B', 'SIO', 'PIO0', 'PIO1', '', 'USB VBUS_EN'],
  ['SPI0 SCK', 'UART0 CTS', 'I2C1 SDA', 'PWM1 A', 'SIO', 'PIO0', 'PIO1', '', 'USB OVCUR_DET'],
  ['SPI0 TX', 'UART0 RTS', 'I2C1 SCL', 'PWM1 B', 'SIO', 'PIO0', 'PIO1', '', 'USB VBUS_DET'],
  ['SPI0 RX', 'UART1 TX', 'I2C0 SDA', 'PWM2 A', 'SIO', 'PIO0', 'PIO1', 'CLOCK GPIN0', 'USB VBUS_EN'],
  ['SPI0 CSn', 'UART1 RX', 'I2C0 SCL', 'PWM2 B', 'SIO', 'PIO0', 'PIO1', 'CLOCK GPOUT0', 'USB OVCUR_DET'],
  ['SPI0 SCK', 'UART1 CTS', 'I2C1 SDA', 'PWM3 A', 'SIO', 'PIO0', 'PIO1', 'CLOCK GPIN1', 'USB VBUS_DET'],
  ['SPI0 TX', 'UART1 RTS', 'I2C1 SCL', 'PWM3 B', 'SIO', 'PIO0', 'PIO1', 'CLOCK GPOUT1', 'USB VBUS_EN'],
  ['SPI1 RX', 'UART1 TX', 'I2C0 SDA', 'PWM4 A', 'SIO', 'PIO0', 'PIO1', 'CLOCK GPOUT2', 'USB OVCUR_DET'],
  ['SPI1 CSn', 'UART1 RX', 'I2C0 SCL', 'PWM4 B', 'SIO', 'PIO0', 'PIO1', 'CLOCK GPOUT3', 'USB VBUS_DET'],
  ['SPI1 SCK', 'UART1 CTS', 'I2C1 SDA', 'PWM5 A', 'SIO', 'PIO0', 'PIO1', '', 'USB VBUS_EN'],
  ['SPI1 TX', 'UART1 RTS', 'I2C1 SCL', 'PWM5 B', 'SIO', 'PIO0', 'PIO1', '', 'USB OVCUR_DET'],
  ['SPI1 RX', 'UART0 TX', 'I2C0 SDA', 'PWM6 A', 'SIO', 'PIO0', 'PIO1', '', 'USB VBUS_DET'],
  ['SPI1 CSn', 'UART0 RX', 'I2C0 SCL', 'PWM6 B', 'SIO', 'PIO0', 'PIO1', '', 'USB VBUS_EN']
];

/** The function select that is none, at reset (R Table 286, GPIO0_CTRL, FUNCSEL 0x1f). */
export const RP2040_FUNCTION_NULL = 31;

/**
 * The pads at reset (R Tables 346 and those of PADS_QSPI): a user's pin with its input enabled, a drive of 4 mA, its
 * pull-down, and its Schmitt trigger, 0x56; the QSPI's clock the same; its chip select with a pull-up in place of the
 * pull-down, 0x5a; and its four data lines without a pull, 0x52.
 */
export const RP2040_PAD_RESET = 0x56;
export const RP2040_QSPI_PAD_RESET: readonly number[] = [0x56, 0x5a, 0x52, 0x52, 0x52, 0x52];

/**
 * Its clocks at reset: the ring oscillator, "a nominal 6.5 MHz ... guaranteed to be in the range 1.8 MHz to 12 MHz" (R
 * section 2.17, p. 216), which clk_ref and clk_sys run from until the firmware moves them; clk_peri stopped; and the crystal's
 * range, 1 to 15 MHz (R section 2.15.2.2), whose frequency is the board's.
 */
export const RP2040_CLOCKS = {
  rosc: 6.5e6,
  xosc: { least: 1e6, most: 15e6 }
} as const;

/** The CPUID of core 0 in its SIO, the core that runs (R section 2.3.1). */
export const RP2040_CORE = 0;
