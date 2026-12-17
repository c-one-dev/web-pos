"use client"
import { Filter, FilterType } from "@/types/shared.type"
import { useEffect, useState } from "react"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "../ui/input-group"
import { CalendarIcon, CheckIcon, EraserIcon } from "@phosphor-icons/react"
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover"
import { Button } from "../ui/button"
import { cn } from "@/lib/utils"
import { CaretDownIcon } from "@phosphor-icons/react/dist/ssr"
import { ButtonGroup } from "../ui/button-group"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandList,
  CommandItem,
} from "../ui/command"
import { labelFilter } from "@/lib/command-filter"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select"
import { Calendar } from "../ui/calendar"
import {
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  subDays,
} from "date-fns"

import { DateRange } from "react-day-picker"
import { formatDateRange } from "little-date"
import {
  businessToday,
  startOfBusinessDay,
  endOfBusinessDay,
} from "@/lib/business-day"

const DATE_RANGE_PRESETS: { label: string; getRange: () => DateRange }[] = [
  {
    label: "Today",
    getRange: () => ({ from: businessToday(), to: businessToday() }),
  },
  {
    // A single past day, which is what a cashier reconciling last night's
    // shift actually wants - "Last 7 Days" sweeps in today's takings too.
    label: "Yesterday",
    getRange: () => ({
      from: subDays(businessToday(), 1),
      to: subDays(businessToday(), 1),
    }),
  },
  {
    label: "This Week",
    getRange: () => ({
      from: startOfWeek(businessToday()),
      to: endOfWeek(businessToday()),
    }),
  },
  {
    label: "Last 7 Days",
    getRange: () => ({
      from: subDays(businessToday(), 6),
      to: businessToday(),
    }),
  },
  {
    label: "This Month",
    getRange: () => ({
      from: startOfMonth(businessToday()),
      to: endOfMonth(businessToday()),
    }),
  },
  {
    label: "Last 30 Days",
    getRange: () => ({
      from: subDays(businessToday(), 29),
      to: businessToday(),
    }),
  },
]

type Props = {
  label: string
  filterKey: string
  filterType: FilterType
  filter: Filter[]
  onFilterChange: (value: any) => void
  options?: { label: string; value: string }[] // For select filters
}

export default function ColumnFilter({
  label,
  filterKey,
  filterType,
  filter,
  onFilterChange,
  options = [],
}: Props) {
  const [filterValue, setFilterValue] = useState(
    filter.find((f) => f.key === filterKey)?.value || ""
  )
  // Select filter
  const [openCommand, setOpenCommand] = useState<boolean>(false)
  // Date filter
  const [dateRange, setDateRange] = useState<DateRange | undefined>({
    from: undefined,
    to: undefined,
  })
  const [openDateRange, setOpenDateRange] = useState<boolean>(false)

  const applyDateRange = (range: DateRange) => {
    if (!range.from || !range.to) return
    setDateRange(range)
    // Bound the range here, in the user's timezone, rather than letting the
    // resolver re-floor it - a server running in UTC (Vercel) would
    // otherwise shift the window by the local UTC offset and return the
    // wrong day's rows.
    const dateRangeISO = `${startOfBusinessDay(range.from).toISOString()}_${endOfBusinessDay(range.to).toISOString()}`
    onFilterChange((prev: Filter[]) => [
      ...prev.filter((f: Filter) => f.key != filterKey),
      { key: filterKey, value: dateRangeISO, type: FilterType.DATE },
    ])
    setOpenDateRange(false)
  }

  const resetDateRange = () => {
    setDateRange({ from: undefined, to: undefined })
    onFilterChange((prev: Filter[]) =>
      prev.filter((f: Filter) => f.key != filterKey)
    )
    setOpenDateRange(false)
  }

  useEffect(() => {
    if (filterType === "DATE" && filter.find((f: any) => f.key === filterKey)) {
      const [from, to] = filter
        .find((f: any) => f.key === filterKey)!
        .value.split("_")
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDateRange({
        from: from ? new Date(from) : undefined,
        to: to ? new Date(to) : undefined,
      })
    }
  }, [filterType, filterValue, filterKey, filter])

  const clearFilter = () => {
    setFilterValue("")
    onFilterChange((prev: Filter[]) =>
      prev.filter((f: Filter) => f.key != filterKey)
    )
  }

  switch (filterType) {
    case FilterType.TEXT:
      return (
        <InputGroup>
          <InputGroupInput
            value={filterValue}
            onChange={(e) => setFilterValue(e.target.value)}
            placeholder={`Filter ${label}`}
            onKeyDown={(e) => {
              const trimmed = filterValue.trim()
              if (e.key === "Enter") {
                if (!trimmed) clearFilter()
                else
                  onFilterChange((prev: Filter[]) => [
                    ...prev.filter((f: Filter) => f.key != filterKey),
                    { key: filterKey, value: trimmed, type: FilterType.TEXT },
                  ])
              }
            }}
          />
          {filterValue && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton onClick={clearFilter}>
                <EraserIcon className="text-destructive" />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>
      )
    case FilterType.NUMBER:
      return (
        <InputGroup>
          <InputGroupInput
            value={filterValue}
            onChange={(e) => setFilterValue(e.target.value)}
            placeholder={`Filter ${label}`}
            type="number"
            onKeyDown={(e) => {
              const trimmed = filterValue.trim()
              if (e.key === "Enter") {
                if (!trimmed) clearFilter()
                else
                  onFilterChange((prev: Filter[]) => [
                    ...prev.filter((f: Filter) => f.key != filterKey),
                    { key: filterKey, value: trimmed, type: FilterType.NUMBER },
                  ])
              }
            }}
          />
          {filterValue && (
            <InputGroupAddon align="inline-end">
              <InputGroupButton onClick={clearFilter}>
                <EraserIcon className="text-destructive" />
              </InputGroupButton>
            </InputGroupAddon>
          )}
        </InputGroup>
      )
    case FilterType.SELECT:
      return (
        <Popover open={openCommand} onOpenChange={setOpenCommand}>
          <PopoverTrigger asChild>
            <ButtonGroup className="w-full">
              <Button
                variant="outline"
                role="combobox"
                aria-expanded={openCommand}
                className={cn(
                  filterValue && "rounded-tr-none rounded-br-none text-black",
                  "flex-1 justify-between bg-transparent text-muted-foreground capitalize hover:bg-transparent hover:text-muted-foreground"
                )}
              >
                {filter.some((f: any) => f.key === filterKey)
                  ? options?.find(
                      (o: { label: string; value: string }) =>
                        o.value === filterValue.toString()
                    )?.label
                  : `Filter ${label}`}
                <CaretDownIcon />
              </Button>
              {filterValue && (
                <Button
                  variant="outline"
                  onClick={clearFilter}
                  className="rounded-l-none"
                >
                  <EraserIcon className="text-destructive" />
                </Button>
              )}
            </ButtonGroup>
          </PopoverTrigger>
          <PopoverContent className="w-full p-0">
            <Command filter={labelFilter}>
              <CommandInput placeholder={`Filter ${label}`} />
              <CommandList>
                <CommandEmpty>No options found.</CommandEmpty>
                <CommandGroup>
                  {options?.map((o) => (
                    <CommandItem
                      key={o.value}
                      value={o.value}
                      keywords={[o.label]}
                      onSelect={(val) => {
                        if (val === filterValue) clearFilter()
                        else {
                          setFilterValue(val.trim())
                          onFilterChange((prev: Filter[]) => [
                            ...prev.filter((f: Filter) => f.key != filterKey),
                            {
                              key: filterKey,
                              value: val.trim(),
                              type: FilterType.SELECT,
                            },
                          ])
                        }
                        setOpenCommand(false)
                      }}
                    >
                      <span className="block">{o.label}</span>
                      {filterValue.toString() === o.value && (
                        <CheckIcon className="block" />
                      )}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      )
    case FilterType.BOOLEAN:
      return (
        <div className="flex">
          <Select
            value={filter.find((f: Filter) => f.key === filterKey)?.value || ""}
            onValueChange={(value) => {
              if (value)
                onFilterChange((prev: Filter[]) => [
                  ...prev.filter((f: Filter) => f.key != filterKey),
                  {
                    key: filterKey,
                    value,
                    type: FilterType.BOOLEAN,
                  },
                ])
              else clearFilter()
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder={`Filter ${label}`} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="true">Yes</SelectItem>
              <SelectItem value="false">No</SelectItem>
            </SelectContent>
          </Select>
          {filterValue && (
            <Button
              variant="outline"
              onClick={clearFilter}
              className="rounded-l-none border-l-0"
            >
              <EraserIcon className="text-destructive" />
            </Button>
          )}
        </div>
      )
    case FilterType.DATE:
      return (
        <Popover open={openDateRange} onOpenChange={setOpenDateRange}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              data-empty={!dateRange}
              className="w-full justify-start text-left font-normal data-[empty=true]:text-muted-foreground"
            >
              <CalendarIcon />
              {dateRange?.from && dateRange?.to ? (
                formatDateRange(dateRange.from, dateRange.to, {
                  includeTime: false,
                })
              ) : (
                <span>Pick a date</span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0 px-1 pt-4">
            <div className="flex">
              <div className="flex flex-col gap-1 border-r p-2 pr-3">
                {DATE_RANGE_PRESETS.map((preset) => (
                  <Button
                    key={preset.label}
                    variant="ghost"
                    size="sm"
                    className="justify-start font-normal"
                    onClick={() => applyDateRange(preset.getRange())}
                  >
                    {preset.label}
                  </Button>
                ))}
              </div>
              <div>
                <Calendar
                  mode="range"
                  defaultMonth={dateRange?.from}
                  selected={dateRange}
                  onSelect={setDateRange}
                  required
                  numberOfMonths={2}
                />
                <div className="flex justify-end px-4 pb-4">
                  <ButtonGroup className="space-x-2">
                    <Button variant="outline" onClick={resetDateRange}>
                      Reset
                    </Button>
                    <Button
                      onClick={() => dateRange && applyDateRange(dateRange)}
                    >
                      Apply
                    </Button>
                  </ButtonGroup>
                </div>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      )
    default:
      return <span>Test</span>
  }
}
