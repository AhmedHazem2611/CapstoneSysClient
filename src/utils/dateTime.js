import { parseISO } from "date-fns"

const CAIRO_TIME_ZONE = "Africa/Cairo"

// Task DateTime values are stored by the API as Cairo wall-clock DateTimes.
// ASP.NET serializes those values without an offset, so interpret suffix-less
// values in Africa/Cairo. Values with an explicit offset remain true instants.
const cairoWallClockToDate = (value) => {
  const match = String(value).trim().match(
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,7}))?)?$/,
  )
  if (!match) return null

  const [, year, month, day, hour, minute, second = "00", fraction = ""] = match
  const millisecond = Number((fraction + "000").slice(0, 3))
  const naiveUtc = new Date(Date.UTC(
    Number(year), Number(month) - 1, Number(day),
    Number(hour), Number(minute), Number(second), millisecond,
  ))
  if (Number.isNaN(naiveUtc.getTime())) return null

  const getOffsetMs = (instant) => {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: CAIRO_TIME_ZONE,
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
    }).formatToParts(instant).reduce((result, part) => {
      if (part.type !== "literal") result[part.type] = part.value
      return result
    }, {})
    return Date.UTC(
      Number(parts.year), Number(parts.month) - 1, Number(parts.day),
      Number(parts.hour), Number(parts.minute), Number(parts.second),
    ) - instant.getTime()
  }

  let utcMillis = naiveUtc.getTime() - getOffsetMs(naiveUtc)
  utcMillis = naiveUtc.getTime() - getOffsetMs(new Date(utcMillis))
  return new Date(utcMillis)
}

export const parseApiDate = (value) => {
  if (!value) return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value

  const raw = String(value).trim()
  if (!raw) return null

  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw)
  const parsed = hasTimezone ? parseISO(raw) : cairoWallClockToDate(raw)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

export const formatCairoDateTime = (value, includeSeconds = false) => {
  const date = parseApiDate(value)
  if (!date) return "Invalid date"

  return new Intl.DateTimeFormat("en-US", {
    timeZone: CAIRO_TIME_ZONE,
    month: "short",
    day: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    ...(includeSeconds ? { second: "2-digit" } : {}),
    hour12: true,
  }).format(date)
}

export const formatCairoDateOnly = (value) => {
  const date = parseApiDate(value)
  if (!date) return "Invalid date"
  return new Intl.DateTimeFormat("en-US", {
    timeZone: CAIRO_TIME_ZONE,
    month: "short",
    day: "2-digit",
    year: "numeric",
  }).format(date)
}

export const toCairoDateTimeInput = (value) => {
  const date = parseApiDate(value)
  if (!date) return ""
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: CAIRO_TIME_ZONE,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(date).reduce((result, part) => {
    if (part.type !== "literal") result[part.type] = part.value
    return result
  }, {})
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
}

export const cairoInputToUtcIso = (value) => {
  const date = cairoWallClockToDate(`${value}:00`)
  return date ? date.toISOString() : ""
}

export const formatCairoDeadlinePayload = (value) => {
  if (!value) return ""
  const raw = String(value).trim()
  if (!raw) return ""
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(raw)) {
    return raw
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) {
    return `${raw}:00`
  }
  const cairoInput = toCairoDateTimeInput(raw)
  return cairoInput ? `${cairoInput}:00` : raw
}

