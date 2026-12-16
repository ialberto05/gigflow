# 0015: Steady paycheck budget and CSV import

- **Status:** Accepted
- **Date:** 2026-12-15

## Context

The roadmap called for an irregular-income budget ("pay yourself a salary") and platform CSV presets. Gig income swings week to week, so a budget based on the average leaves a worker short in about half of all weeks.

## Decision: steady paycheck

- **Spendable per week** = profit after expenses − (gross × year-to-date tax reserve rate). Taxes are set aside before anything is called spendable.
- **Window:** the 12 complete weeks before the current one. Weeks with no work count as zero, because time off is real for a budget. At least 4 weeks are needed; with fewer the card asks for more history.
- **Suggested paycheck** = the **25th percentile** of spendable weeks (linear interpolation, like Excel's `PERCENTILE.INC`), rounded down to $5.
  - The roadmap said "rolling median". A median paycheck fails half the time, while the lower quartile is covered in about three weeks out of four. Nothing is lost by this choice: the median is still visible as the "typical week" average.
- **Buffer** = the deepest dip of a running balance that receives each week's spendable amount and pays the paycheck. That's the cash to keep aside so the paycheck never stops, computed from the user's own history rather than a rule of thumb.

## Decision: CSV import

- **Format:** GigFlow's own export format, so data round-trips through a spreadsheet. Platform-specific presets were dropped: DoorDash, Uber and the others don't publish stable export formats, and a preset built on guessed columns would silently import wrong numbers.
- **Tolerant parsing:** accepts a byte-order mark, any header case, amounts such as `$1,062.40`, and blank lines. It undoes the export's formula guard (`'=…` → `=…`).
- **All-or-nothing:** every row is validated and each problem is reported with its spreadsheet line number. If anything is wrong, nothing is saved. Valid files are inserted in one database transaction, in batches of 500.
- **Limits:** at most 5,000 rows and a 2 MB request, 10 imports per minute per IP, and rows are always owned by the signed-in user.

## Trade-offs

- **No duplicate detection:** importing the same file twice creates duplicates. Records have no natural key (two identical shifts on one day are possible), so de-duplication would need a review screen. It's deferred, and the import note tells users to import a file once.
- **Percentile on 12 points is coarse.** That's acceptable for a budgeting hint; the card explains what the number means instead of presenting it as a forecast.
