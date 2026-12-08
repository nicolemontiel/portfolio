# Exploratory testing charter (for Nicole to run: not yet executed)

**Charter:** explore booking and cancelling as a busy parent on a phone-sized screen, to discover problems with time display, double submissions and confusing messages.
**Time box:** 60 minutes. **Build:** seeded (`npm start`, then open http://localhost:3000).
**Tools:** browser DevTools (F12 → Network tab), a notepad, the Snipping Tool for screenshots.

## Ideas to try (heuristics)
- **Double click:** click "Book appointment" twice fast. Do you get two bookings?
- **Back button:** book, press Back, book again.
- **Time zones:** change Windows' time zone and reload. Do the times still make sense?
- **Long and odd text:** emoji, accented names (José, Nguyễn), apostrophes (O'Brien), 50-character names.
- **Empty states:** a date with no open times; a date in the past; a date a year away.
- **Messages:** is every error message clear to a non-technical patient? After you cancel, look at every message still on screen. Does each one still make sense?
- **Small screen:** DevTools device toolbar at 360px wide. Is anything cut off?

## Session notes (fill in while testing)
| Time | What I tried | What happened | Bug? (Y/N) | Screenshot |
|---|---|---|---|---|
| | | | | |

## Debrief (write after)
- Bugs found (add each to defect-reports.md using the same template):
- Questions for the product owner:
- What I'd test next:
- How much of the hour went to setup vs testing:
