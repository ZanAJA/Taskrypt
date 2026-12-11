"use client";

import { useId, useMemo, useState } from "react";
import { DatePicker, parseDate } from "@ark-ui/react/date-picker";
import type { DateValue } from "@ark-ui/react/date-picker";
import { Portal } from "@ark-ui/react/portal";
import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";
import { cn } from "@/lib/utils";

function pad(value: number) {
  return String(value).padStart(2, "0");
}

/** `YYYY-MM-DD` or `YYYY-MM-DDTHH:MM` / ISO → calendar date + optional time. */
function splitDateTime(value?: string) {
  if (!value?.trim()) return { date: undefined as DateValue | undefined, time: "23:59" };
  const trimmed = value.trim();
  const datePart = trimmed.includes("T") ? trimmed.slice(0, 10) : trimmed.slice(0, 10);
  let time = "23:59";
  if (trimmed.includes("T")) {
    const clock = trimmed.slice(11, 16);
    if (/^\d{2}:\d{2}$/.test(clock)) time = clock;
  } else {
    const asDate = new Date(trimmed);
    if (Number.isFinite(asDate.getTime())) {
      time = `${pad(asDate.getHours())}:${pad(asDate.getMinutes())}`;
    }
  }
  try {
    return { date: parseDate(datePart), time };
  } catch {
    return { date: undefined, time };
  }
}

function joinDateTime(date: DateValue | undefined, time: string, includeTime: boolean) {
  if (!date) return "";
  const day = `${date.year}-${pad(date.month)}-${pad(date.day)}`;
  if (!includeTime) return day;
  const clock = /^\d{2}:\d{2}$/.test(time) ? time : "23:59";
  return `${day}T${clock}`;
}

const controlClass =
  "flex w-full items-center gap-1 rounded-xl border border-[#78ffbe28] bg-[#050a08f0] px-2 py-1.5 text-sm text-[#f5f7f6] shadow-[inset_0_1px_0_#ffffff08] focus-within:border-[#68aa8b] focus-within:ring-2 focus-within:ring-[#42f5a733]";

const popupClass =
  "z-[80] mt-2 w-[min(100vw-2rem,20rem)] rounded-2xl border border-[#78ffbe28] bg-[#0a1210] p-3 text-[#f5f7f6] shadow-[0_18px_48px_#00000088]";

const cellClass =
  "flex h-9 w-9 items-center justify-center rounded-lg text-sm text-[#c5d4cc] hover:bg-[#42f5a722] hover:text-[#e8fff3] data-[selected]:bg-[#42f5a7] data-[selected]:text-[#062016] data-[disabled]:opacity-30 data-[outside-range]:text-[#6d7f76] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#42f5a7]";

const navBtnClass = "rounded-lg p-1 text-[#9aa9a3] hover:bg-[#ffffff0c] hover:text-[#e8fff3]";

const selectClass =
  "flex-1 rounded-md border border-[#78ffbe22] bg-[#07100d] px-2 py-1 text-sm text-[#e8fff3]";

type AppDatePickerProps = {
  id?: string;
  name?: string;
  label?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  required?: boolean;
  includeTime?: boolean;
  placeholder?: string;
  className?: string;
  error?: boolean;
  disabled?: boolean;
};

/** Form-ready date (and optional time) picker used across Taskrypt. */
export function AppDatePicker({
  id,
  name,
  label,
  value,
  defaultValue,
  onValueChange,
  required = false,
  includeTime = true,
  placeholder = "Pick a date",
  className,
  error,
  disabled,
}: AppDatePickerProps) {
  const reactId = useId();
  const fieldId = id ?? `date-${reactId}`;
  const controlled = value !== undefined;
  const [draft, setDraft] = useState(() => splitDateTime(defaultValue));
  const current = controlled ? splitDateTime(value) : draft;
  const selected = current.date ? [current.date] : [];
  const time = current.time;

  const serialized = useMemo(
    () => joinDateTime(current.date, time, includeTime),
    [current.date, time, includeTime],
  );

  function commit(nextDate: DateValue | undefined, nextTime: string) {
    if (!controlled) setDraft({ date: nextDate, time: nextTime });
    onValueChange?.(joinDateTime(nextDate, nextTime, includeTime));
  }

  return (
    <div className={cn("w-full", className)}>
      <DatePicker.Root
        selectionMode="single"
        closeOnSelect
        disabled={disabled}
        value={selected}
        onValueChange={(details) => {
          commit(details.value[0], time);
        }}
      >
        {label ? (
          <DatePicker.Label className="mb-2 block text-sm font-medium text-[#9aa9a3]">
            {label}
          </DatePicker.Label>
        ) : null}

        <DatePicker.Control
          className={cn(controlClass, error && "border-magenta/70 ring-1 ring-magenta/40")}
        >
          <DatePicker.Input
            id={fieldId}
            className="min-w-0 flex-1 bg-transparent px-1 py-1.5 font-mono text-sm text-[#f5f7f6] outline-none placeholder:text-[#6d7f76]"
            placeholder={placeholder}
          />
          {includeTime ? (
            <input
              type="time"
              aria-label="Time"
              className="w-[7.25rem] rounded-lg border border-transparent bg-transparent px-1 py-1 font-mono text-sm text-[#c5d4cc] outline-none hover:border-[#78ffbe22] focus:border-[#68aa8b]"
              value={time}
              disabled={disabled}
              onChange={(event) => {
                commit(current.date, event.target.value || "23:59");
              }}
            />
          ) : null}
          <DatePicker.Trigger className={navBtnClass} aria-label="Open calendar">
            <Calendar size={18} />
          </DatePicker.Trigger>
          <DatePicker.ClearTrigger className={cn(navBtnClass, "text-[#ff8ccf] hover:bg-[#ff8ccf18]")}>
            <X size={16} />
          </DatePicker.ClearTrigger>
        </DatePicker.Control>

        {name ? <input type="hidden" name={name} value={serialized} required={required} /> : null}

        <Portal>
          <DatePicker.Positioner>
            <DatePicker.Content className={popupClass}>
              <div className="mb-3 flex gap-2">
                <DatePicker.YearSelect className={selectClass} />
                <DatePicker.MonthSelect className={selectClass} />
              </div>

              <DatePicker.View view="day">
                <DatePicker.Context>
                  {(datePicker) => (
                    <>
                      <DatePicker.ViewControl className="mb-2 flex items-center justify-between text-sm font-medium text-[#9aa9a3]">
                        <DatePicker.PrevTrigger className={navBtnClass}>
                          <ChevronLeft size={18} />
                        </DatePicker.PrevTrigger>
                        <DatePicker.ViewTrigger className="cursor-pointer rounded-md px-2 py-1 hover:bg-[#ffffff0c]">
                          <DatePicker.RangeText />
                        </DatePicker.ViewTrigger>
                        <DatePicker.NextTrigger className={navBtnClass}>
                          <ChevronRight size={18} />
                        </DatePicker.NextTrigger>
                      </DatePicker.ViewControl>

                      <DatePicker.Table className="w-full text-center text-sm">
                        <DatePicker.TableHead>
                          <DatePicker.TableRow>
                            {datePicker.weekDays.map((weekDay, index) => (
                              <DatePicker.TableHeader
                                key={index}
                                className="py-1 text-[#6d7f76]"
                              >
                                {weekDay.short}
                              </DatePicker.TableHeader>
                            ))}
                          </DatePicker.TableRow>
                        </DatePicker.TableHead>
                        <DatePicker.TableBody>
                          {datePicker.weeks.map((week, weekIndex) => (
                            <DatePicker.TableRow key={weekIndex}>
                              {week.map((day, dayIndex) => (
                                <DatePicker.TableCell key={dayIndex} value={day}>
                                  <DatePicker.TableCellTrigger className={cellClass}>
                                    {day.day}
                                  </DatePicker.TableCellTrigger>
                                </DatePicker.TableCell>
                              ))}
                            </DatePicker.TableRow>
                          ))}
                        </DatePicker.TableBody>
                      </DatePicker.Table>
                    </>
                  )}
                </DatePicker.Context>
              </DatePicker.View>

              <DatePicker.View view="month">
                <DatePicker.Context>
                  {(datePicker) => (
                    <>
                      <DatePicker.ViewControl className="mb-2 flex items-center justify-between">
                        <DatePicker.PrevTrigger className={navBtnClass}>
                          <ChevronLeft size={18} />
                        </DatePicker.PrevTrigger>
                        <DatePicker.ViewTrigger className="cursor-pointer rounded-md px-2 py-1 hover:bg-[#ffffff0c]">
                          <DatePicker.RangeText />
                        </DatePicker.ViewTrigger>
                        <DatePicker.NextTrigger className={navBtnClass}>
                          <ChevronRight size={18} />
                        </DatePicker.NextTrigger>
                      </DatePicker.ViewControl>
                      <DatePicker.Table className="w-full text-sm">
                        <DatePicker.TableBody>
                          {datePicker.getMonthsGrid({ columns: 4, format: "short" }).map((months, row) => (
                            <DatePicker.TableRow key={row}>
                              {months.map((month, col) => (
                                <DatePicker.TableCell key={col} value={month.value}>
                                  <DatePicker.TableCellTrigger className="rounded-lg px-2 py-1 hover:bg-[#42f5a722]">
                                    {month.label}
                                  </DatePicker.TableCellTrigger>
                                </DatePicker.TableCell>
                              ))}
                            </DatePicker.TableRow>
                          ))}
                        </DatePicker.TableBody>
                      </DatePicker.Table>
                    </>
                  )}
                </DatePicker.Context>
              </DatePicker.View>

              <DatePicker.View view="year">
                <DatePicker.Context>
                  {(datePicker) => (
                    <>
                      <DatePicker.ViewControl className="mb-2 flex items-center justify-between">
                        <DatePicker.PrevTrigger className={navBtnClass}>
                          <ChevronLeft size={18} />
                        </DatePicker.PrevTrigger>
                        <DatePicker.ViewTrigger className="cursor-pointer rounded-md px-2 py-1 hover:bg-[#ffffff0c]">
                          <DatePicker.RangeText />
                        </DatePicker.ViewTrigger>
                        <DatePicker.NextTrigger className={navBtnClass}>
                          <ChevronRight size={18} />
                        </DatePicker.NextTrigger>
                      </DatePicker.ViewControl>
                      <DatePicker.Table className="w-full text-sm">
                        <DatePicker.TableBody>
                          {datePicker.getYearsGrid({ columns: 4 }).map((years, row) => (
                            <DatePicker.TableRow key={row}>
                              {years.map((year, col) => (
                                <DatePicker.TableCell key={col} value={year.value}>
                                  <DatePicker.TableCellTrigger className="rounded-lg px-2 py-1 hover:bg-[#42f5a722]">
                                    {year.label}
                                  </DatePicker.TableCellTrigger>
                                </DatePicker.TableCell>
                              ))}
                            </DatePicker.TableRow>
                          ))}
                        </DatePicker.TableBody>
                      </DatePicker.Table>
                    </>
                  )}
                </DatePicker.Context>
              </DatePicker.View>
            </DatePicker.Content>
          </DatePicker.Positioner>
        </Portal>
      </DatePicker.Root>
    </div>
  );
}

/** Standalone demo / reference composition from the design kit. */
export function Basic() {
  return (
    <div className="mx-auto w-full max-w-md p-4">
      <AppDatePicker label="Select Date" includeTime={false} placeholder="Pick a date" />
    </div>
  );
}

export default AppDatePicker;
