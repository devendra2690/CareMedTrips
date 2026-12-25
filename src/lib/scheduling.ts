export interface AvailabilityRuleInput {
  hospitalId: string | null;
  dayOfWeek: number; // 0 = Sun .. 6 = Sat
  startTimeLocal: Date | string; // Prisma @db.Time (UTC time portion) or "HH:mm"
  endTimeLocal: Date | string;
  slotDurationMins: number;
  timezone: string;
  isActive?: boolean;
}

export interface BlockedRangeInput {
  startUtc: Date | string;
  endUtc: Date | string;
}

export interface ExistingAppointmentInput {
  scheduledStartUtc: Date | string;
  durationMinutes: number;
  status?: string;
}

export interface OpenSlot {
  startUtc: string;
  endUtc: string;
  localDate: string; // YYYY-MM-DD in targetTimezone
  localTimeLabel: string; // e.g. "9:30 AM" in targetTimezone
  hospitalId: string | null;
}

export interface GenerateOpenSlotsInput {
  availabilities: AvailabilityRuleInput[];
  blockedDates: BlockedRangeInput[];
  existingAppointments: ExistingAppointmentInput[];
  fromDateUtc: Date;
  daysAhead: number;
  targetTimezone: string;
  minLeadTimeHours?: number;
}

interface DateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getPartsFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatterCache.set(timeZone, formatter);
  }
  return formatter;
}

export function isValidTimeZone(timeZone: string): boolean {
  if (!timeZone || typeof timeZone !== "string") return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone });
    return true;
  } catch {
    return false;
  }
}

function getDatePartsInTimeZone(dateUtc: Date, timeZone: string): DateParts {
  const parts = getPartsFormatter(timeZone).formatToParts(dateUtc);
  const lookup: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      lookup[part.type] = Number(part.value);
    }
  }
  return {
    year: lookup.year ?? 1970,
    month: lookup.month ?? 1,
    day: lookup.day ?? 1,
    hour: lookup.hour === 24 ? 0 : (lookup.hour ?? 0),
    minute: lookup.minute ?? 0,
    second: lookup.second ?? 0,
  };
}

function getTimeZoneOffsetMs(dateUtc: Date, timeZone: string): number {
  const p = getDatePartsInTimeZone(dateUtc, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - dateUtc.getTime();
}

function localDateTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
): Date {
  const naiveUtcMs = Date.UTC(year, month - 1, day, hour, minute, 0);
  const offset1 = getTimeZoneOffsetMs(new Date(naiveUtcMs), timeZone);
  const candidateMs = naiveUtcMs - offset1;
  // Re-evaluate offset at candidate instant to handle DST transitions cleanly.
  const offset2 = getTimeZoneOffsetMs(new Date(candidateMs), timeZone);
  return new Date(naiveUtcMs - offset2);
}

function parseLocalMinutes(value: Date | string): number {
  if (value instanceof Date) {
    return value.getUTCHours() * 60 + value.getUTCMinutes();
  }
  const match = /^(\d{1,2}):(\d{2})/.exec(value.trim());
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
}

function formatLocalDate(dateUtc: Date, timeZone: string): string {
  const p = getDatePartsInTimeZone(dateUtc, timeZone);
  return `${String(p.year).padStart(4, "0")}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

function formatLocalTimeLabel(dateUtc: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  }).format(dateUtc);
}

function toMs(value: Date | string): number {
  return value instanceof Date ? value.getTime() : new Date(value).getTime();
}

export function generateOpenSlots({
  availabilities,
  blockedDates,
  existingAppointments,
  fromDateUtc,
  daysAhead,
  targetTimezone,
  minLeadTimeHours = 24,
}: GenerateOpenSlotsInput): OpenSlot[] {
  const safeTargetTz = isValidTimeZone(targetTimezone) ? targetTimezone : "UTC";
  const clampedDays = Math.max(1, Math.min(daysAhead, 30));

  const windowStartMs = fromDateUtc.getTime();
  const minSlotStartMs = windowStartMs + minLeadTimeHours * 60 * 60 * 1000;
  const windowEndMs = windowStartMs + clampedDays * 24 * 60 * 60 * 1000;

  const blockedIntervals = blockedDates.map((b) => ({
    startMs: toMs(b.startUtc),
    endMs: toMs(b.endUtc),
  }));

  const appointmentIntervals = existingAppointments
    .filter((a) => a.status !== "CANCELLED")
    .map((a) => {
      const startMs = toMs(a.scheduledStartUtc);
      return {
        startMs,
        endMs: startMs + a.durationMinutes * 60 * 1000,
      };
    });

  const seenKeys = new Set<string>();
  const rawSlots: { startMs: number; endMs: number; hospitalId: string | null }[] = [];

  for (const rule of availabilities) {
    if (rule.isActive === false) continue;
    const ruleTz = isValidTimeZone(rule.timezone) ? rule.timezone : "Asia/Kolkata";
    const durationMins = rule.slotDurationMins > 0 ? rule.slotDurationMins : 30;
    const startMins = parseLocalMinutes(rule.startTimeLocal);
    const endMins = parseLocalMinutes(rule.endTimeLocal);
    if (endMins <= startMins) continue;

    // Anchor on rule timezone calendar dates spanning [minSlotStartMs - 1d, windowEndMs + 1d].
    const anchorParts = getDatePartsInTimeZone(
      new Date(minSlotStartMs - 24 * 60 * 60 * 1000),
      ruleTz,
    );
    const totalDaysToScan = clampedDays + 3;

    for (let offset = 0; offset < totalDaysToScan; offset++) {
      const calendarDate = new Date(
        Date.UTC(anchorParts.year, anchorParts.month - 1, anchorParts.day + offset),
      );
      if (calendarDate.getUTCDay() !== rule.dayOfWeek) continue;

      const year = calendarDate.getUTCFullYear();
      const month = calendarDate.getUTCMonth() + 1;
      const day = calendarDate.getUTCDate();

      for (
        let cursorMins = startMins;
        cursorMins + durationMins <= endMins;
        cursorMins += durationMins
      ) {
        const hour = Math.floor(cursorMins / 60);
        const minute = cursorMins % 60;
        const slotStart = localDateTimeToUtc(year, month, day, hour, minute, ruleTz);
        const slotStartMs = slotStart.getTime();
        const slotEndMs = slotStartMs + durationMins * 60 * 1000;

        if (slotStartMs < minSlotStartMs || slotStartMs >= windowEndMs) {
          continue;
        }

        const overlapsBlocked = blockedIntervals.some(
          (b) => b.startMs < slotEndMs && b.endMs > slotStartMs,
        );
        if (overlapsBlocked) continue;

        const overlapsAppt = appointmentIntervals.some(
          (a) => a.startMs < slotEndMs && a.endMs > slotStartMs,
        );
        if (overlapsAppt) continue;

        const dedupeKey = `${slotStartMs}:${rule.hospitalId ?? ""}`;
        if (seenKeys.has(dedupeKey)) continue;
        seenKeys.add(dedupeKey);

        rawSlots.push({
          startMs: slotStartMs,
          endMs: slotEndMs,
          hospitalId: rule.hospitalId,
        });
      }
    }
  }

  rawSlots.sort((a, b) => a.startMs - b.startMs);

  return rawSlots.map((slot) => {
    const startDate = new Date(slot.startMs);
    const endDate = new Date(slot.endMs);
    return {
      startUtc: startDate.toISOString(),
      endUtc: endDate.toISOString(),
      localDate: formatLocalDate(startDate, safeTargetTz),
      localTimeLabel: formatLocalTimeLabel(startDate, safeTargetTz),
      hospitalId: slot.hospitalId,
    };
  });
}
