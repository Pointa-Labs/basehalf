// Changed by BaseHalf (Pointa Labs), 2026-12-01, from rp2040js 1.4.3's src/clock/simulation-clock.ts: it says when its next
// alarm is (nextAlarmNanos), so that a core that waits is moved to that moment and no further.
// Also changed by BaseHalf: its imports, for its place in chips/; and (D212) it stops where its time stands still, more
// alarms at one moment than any chip takes, and says so (`stuck`), where it went on taking them for good.
import { AlarmCallback, IAlarm, IClock } from './clock.js';

type ClockEventCallback = () => void;

export class ClockAlarm implements IAlarm {
  next: ClockAlarm | null = null;
  nanos: number = 0;
  scheduled = false;

  constructor(
    private readonly clock: SimulationClock,
    readonly callback: AlarmCallback,
  ) {}

  schedule(deltaNanos: number): void {
    if (this.scheduled) {
      this.cancel();
    }
    this.clock.linkAlarm(deltaNanos, this);
  }

  cancel(): void {
    this.clock.unlinkAlarm(this);
    this.scheduled = false;
  }
}

/** BaseHalf: the most alarms one moment of the clock takes; more is a clock whose time stands still (D212). */
export const MOST_ALARMS_AT_ONCE = 100_000;

export class SimulationClock implements IClock {
  private nextAlarm: ClockAlarm | null = null;

  private nanosCounter = 0;

  /** BaseHalf: where its time stood still, the moment and the alarms it took there; a clock that stuck takes no more. */
  stuck: { readonly nanos: number; readonly alarms: number } | undefined;

  constructor(readonly frequency = 125e6) {}

  get nanos() {
    return this.nanosCounter;
  }

  get micros() {
    return this.nanos / 1000;
  }

  createAlarm(callback: ClockEventCallback) {
    return new ClockAlarm(this, callback);
  }

  linkAlarm(nanos: number, alarm: ClockAlarm) {
    alarm.nanos = this.nanos + nanos;
    let alarmListItem = this.nextAlarm;
    let lastItem = null;
    while (alarmListItem && alarmListItem.nanos < alarm.nanos) {
      lastItem = alarmListItem;
      alarmListItem = alarmListItem.next;
    }
    if (lastItem) {
      lastItem.next = alarm;
      alarm.next = alarmListItem;
    } else {
      this.nextAlarm = alarm;
      alarm.next = alarmListItem;
    }
    alarm.scheduled = true;
    return alarm;
  }

  unlinkAlarm(alarm: ClockAlarm) {
    let alarmListItem = this.nextAlarm;
    if (!alarmListItem) {
      return false;
    }
    let lastItem = null;
    while (alarmListItem) {
      if (alarmListItem === alarm) {
        if (lastItem) {
          lastItem.next = alarmListItem.next;
        } else {
          this.nextAlarm = alarmListItem.next;
        }
        return true;
      }
      lastItem = alarmListItem;
      alarmListItem = alarmListItem.next;
    }
    return false;
  }

  tick(deltaNanos: number) {
    if (this.stuck) {
      return;
    }
    const targetNanos = this.nanosCounter + deltaNanos;
    let alarm = this.nextAlarm;
    let at = NaN;
    let alarms = 0;
    while (alarm && alarm.nanos <= targetNanos) {
      // BaseHalf: an alarm that sets itself, or another, again for the same moment, for good, is time that stands still.
      if (alarm.nanos === at) {
        if (++alarms > MOST_ALARMS_AT_ONCE) {
          this.stuck = { nanos: at, alarms };
          return;
        }
      } else {
        at = alarm.nanos;
        alarms = 1;
      }
      this.nextAlarm = alarm.next;
      this.nanosCounter = alarm.nanos;
      alarm.callback();
      alarm = this.nextAlarm;
    }
    this.nanosCounter = targetNanos;
  }

  /** BaseHalf: the time of the next alarm, in nanoseconds of the clock, or none while no alarm is set. */
  get nextAlarmNanos(): number | undefined {
    return this.nextAlarm?.nanos;
  }

  get nanosToNextAlarm() {
    if (this.nextAlarm) {
      return this.nextAlarm.nanos - this.nanos;
    }
    return 0;
  }
}
