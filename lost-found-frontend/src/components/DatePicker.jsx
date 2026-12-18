import { useState, useRef, useEffect } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react';

const MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
];

const DAYS_ID = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export function formatDisplayDate(val, showTime = false) {
  if (!val) return '';
  const d = new Date(val);
  if (isNaN(d.getTime())) return String(val);
  const day = d.getDate();
  const monthName = MONTHS_SHORT[d.getMonth()];
  const year = d.getFullYear();
  if (showTime) {
    const hours = String(d.getHours()).padStart(2, '0');
    const mins = String(d.getMinutes()).padStart(2, '0');
    return `${day} ${monthName} ${year}, ${hours}.${mins}`;
  }
  return `${day} ${monthName} ${year}`;
}

export function toIsoDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function toIsoDateTime(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day}T${hh}:${mm}`;
}

export default function DatePicker({
  value = '',
  onChange,
  mode = 'date', // 'date' | 'datetime'
  showTime = false,
  disableFuture = false,
  placeholder = 'Pilih tanggal...',
  required = false,
  disabled = false,
  className = '',
  title = '',
  id,
}) {
  const isDateTime = mode === 'datetime' || showTime;
  const [open, setOpen] = useState(false);

  // Selected date state
  const selectedDate = value ? new Date(value) : null;
  const isValidDate = selectedDate && !isNaN(selectedDate.getTime());

  // View month & year in popup
  const [viewDate, setViewDate] = useState(() => {
    if (isValidDate) return new Date(selectedDate);
    return new Date();
  });

  // Time state for datetime mode
  const [hours, setHours] = useState(() => (isValidDate ? selectedDate.getHours() : new Date().getHours()));
  const [minutes, setMinutes] = useState(() => (isValidDate ? selectedDate.getMinutes() : new Date().getMinutes()));

  const containerRef = useRef(null);

  useEffect(() => {
    if (isValidDate) {
      setViewDate(new Date(selectedDate));
      setHours(selectedDate.getHours());
      setMinutes(selectedDate.getMinutes());
    }
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  // Click outside to close
  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [open]);

  const now = new Date();
  const todayDateOnly = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  // Build calendar days
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  // Day of week of 1st day of month: 0=Sun, 1=Mon, ..., 6=Sat
  // We want Monday=0, ..., Sunday=6
  const firstDay = new Date(year, month, 1).getDay();
  const startOffset = (firstDay + 6) % 7; // Sen=0, Sel=1, ... Min=6

  const daysInCurrentMonth = new Date(year, month + 1, 0).getDate();
  const daysInPrevMonth = new Date(year, month, 0).getDate();

  const calendarDays = [];

  // Trailing days from previous month
  for (let i = startOffset - 1; i >= 0; i--) {
    const d = new Date(year, month - 1, daysInPrevMonth - i);
    calendarDays.push({ date: d, isCurrentMonth: false });
  }

  // Days of current month
  for (let i = 1; i <= daysInCurrentMonth; i++) {
    const d = new Date(year, month, i);
    calendarDays.push({ date: d, isCurrentMonth: true });
  }

  // Leading days of next month (fill up to 42 cells)
  const remaining = 42 - calendarDays.length;
  for (let i = 1; i <= remaining; i++) {
    const d = new Date(year, month + 1, i);
    calendarDays.push({ date: d, isCurrentMonth: false });
  }

  function handlePrevMonth(e) {
    e.stopPropagation();
    setViewDate(new Date(year, month - 1, 1));
  }

  function handleNextMonth(e) {
    e.stopPropagation();
    setViewDate(new Date(year, month + 1, 1));
  }

  function handleSelectDay(d) {
    if (disableFuture && d > todayDateOnly) return;

    if (isDateTime) {
      const fullDate = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hours, minutes);
      onChange?.(toIsoDateTime(fullDate));
    } else {
      onChange?.(toIsoDate(d));
      setOpen(false);
    }
  }

  function handleApplyTime() {
    if (!selectedDate && !value) {
      const base = new Date();
      base.setHours(hours, minutes, 0, 0);
      onChange?.(toIsoDateTime(base));
    } else {
      const base = isValidDate ? new Date(selectedDate) : new Date();
      base.setHours(hours, minutes, 0, 0);
      onChange?.(toIsoDateTime(base));
    }
    setOpen(false);
  }

  function handleClear(e) {
    e.stopPropagation();
    onChange?.('');
  }

  function handleSetToday(e) {
    e.stopPropagation();
    const today = new Date();
    if (isDateTime) {
      onChange?.(toIsoDateTime(today));
      setHours(today.getHours());
      setMinutes(today.getMinutes());
    } else {
      onChange?.(toIsoDate(today));
      setOpen(false);
    }
    setViewDate(today);
  }

  return (
    <div ref={containerRef} className={`relative inline-block w-full ${className}`}>
      {/* Input Trigger */}
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            setOpen((prev) => !prev);
          }
        }}
        id={id}
        title={title}
        className={`input flex items-center justify-between cursor-pointer select-none transition-colors ${
          open ? 'border-amber ring-1 ring-amber/30' : ''
        } ${disabled ? 'opacity-60 cursor-not-allowed bg-paper-dim' : ''}`}
      >
        <div className="flex items-center gap-2 overflow-hidden truncate">
          <Calendar size={15} className="shrink-0 text-ink-400" />
          <span className={`text-sm truncate ${isValidDate ? 'text-ink-900 font-medium' : 'text-ink-400'}`}>
            {isValidDate ? formatDisplayDate(value, isDateTime) : placeholder}
          </span>
        </div>

        <div className="flex items-center gap-1 ml-1.5 shrink-0">
          {value && !required && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              className="p-1 rounded-full text-ink-400 hover:text-ink-700 hover:bg-ink-100/60"
              title="Hapus"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Calendar Dropdown Modal / Popup */}
      {open && (
        <div
          className="absolute z-50 mt-1.5 w-72 sm:w-80 rounded-ticket border border-ink-100 bg-surface p-3.5 shadow-xl animate-rise text-ink-700"
          style={{ minWidth: '280px' }}
        >
          {/* Header Month / Year Navigation */}
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="inline-flex h-7 w-7 items-center justify-center rounded-ticket text-ink-600 hover:bg-paper-dim transition-colors"
              title="Bulan sebelumnya"
            >
              <ChevronLeft size={16} />
            </button>

            <div className="flex items-center gap-1 text-sm font-semibold text-ink-900">
              <span>{MONTHS_ID[month]}</span>
              <span>{year}</span>
            </div>

            <button
              type="button"
              onClick={handleNextMonth}
              className="inline-flex h-7 w-7 items-center justify-center rounded-ticket text-ink-600 hover:bg-paper-dim transition-colors"
              title="Bulan berikutnya"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {/* Days of week header (Sen - Min) */}
          <div className="grid grid-cols-7 gap-1 text-center mb-1">
            {DAYS_ID.map((dayName, idx) => (
              <span key={idx} className="text-[11px] font-semibold text-ink-400 py-1">
                {dayName}
              </span>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1 text-center text-sm">
            {calendarDays.map(({ date: dayObj, isCurrentMonth }, idx) => {
              const isSelected =
                isValidDate &&
                dayObj.getFullYear() === selectedDate.getFullYear() &&
                dayObj.getMonth() === selectedDate.getMonth() &&
                dayObj.getDate() === selectedDate.getDate();

              const isToday =
                dayObj.getFullYear() === now.getFullYear() &&
                dayObj.getMonth() === now.getMonth() &&
                dayObj.getDate() === now.getDate();

              const isFutureDisabled = disableFuture && dayObj > todayDateOnly;

              let btnClasses = 'h-8 w-8 mx-auto flex items-center justify-center rounded-ticket text-xs font-medium transition-all ';

              if (isSelected) {
                btnClasses += 'bg-amber text-onaccent font-bold shadow-sm ';
              } else if (isFutureDisabled) {
                btnClasses += 'opacity-30 cursor-not-allowed text-ink-400 ';
              } else if (!isCurrentMonth) {
                btnClasses += 'text-ink-400/50 hover:bg-paper-dim hover:text-ink-700 ';
              } else if (isToday) {
                btnClasses += 'border border-amber text-amber-700 font-semibold hover:bg-amber/10 ';
              } else {
                btnClasses += 'text-ink-700 hover:bg-paper-dim ';
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={isFutureDisabled}
                  onClick={() => handleSelectDay(dayObj)}
                  className={btnClasses}
                >
                  {dayObj.getDate()}
                </button>
              );
            })}
          </div>

          {/* Time Picker Controls if DateTime mode */}
          {isDateTime && (
            <div className="mt-3 pt-3 border-t border-ink-100/80 flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5 text-ink-600">
                <Clock size={14} className="text-amber-700" />
                <span className="font-medium">Jam:</span>
                <select
                  value={hours}
                  onChange={(e) => setHours(Number(e.target.value))}
                  className="rounded border border-ink-100 bg-surface px-1 py-0.5 text-xs text-ink-700 outline-none focus:border-amber"
                >
                  {Array.from({ length: 24 }).map((_, h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, '0')}
                    </option>
                  ))}
                </select>
                <span>:</span>
                <select
                  value={minutes}
                  onChange={(e) => setMinutes(Number(e.target.value))}
                  className="rounded border border-ink-100 bg-surface px-1 py-0.5 text-xs text-ink-700 outline-none focus:border-amber"
                >
                  {Array.from({ length: 60 }).map((_, m) => (
                    <option key={m} value={m}>
                      {String(m).padStart(2, '0')}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleApplyTime}
                className="rounded-ticket bg-amber px-2.5 py-1 text-xs font-medium text-onaccent hover:bg-amber-600 transition-colors shadow-sm"
              >
                Pilih
              </button>
            </div>
          )}

          {/* Quick Actions Footer */}
          <div className="mt-2.5 pt-2 border-t border-ink-100/60 flex items-center justify-between">
            <button
              type="button"
              onClick={handleSetToday}
              className="text-xs text-amber-700 hover:text-amber-600 font-medium hover:underline"
            >
              Hari ini
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-xs text-ink-400 hover:text-ink-700 font-medium"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
