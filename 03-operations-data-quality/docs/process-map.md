# Process map: appointment booking to outcome

Fictional clinic. Current state as described in the scenario; future state is the recommendation.

## Current state
```mermaid
flowchart LR
  A[Patient books] --> B{Channel}
  B -->|Phone / desk| C[Staff types booking in EHR<br/>free-text provider name]
  B -->|Online| D[Portal booking<br/>no text-consent question]
  C --> E{Text consent on file?}
  D --> E
  E -->|Yes, about 9 in 10 phone| F[One text, 24 h before]
  E -->|No, about 1 in 2 online| G[No reminder]
  F --> H{Visit day}
  G --> H
  H -->|Attends| I[Completed]
  H -->|Doesn't come| J[No-show: slot lost]
  H -->|Calls under 24 h| K[Late cancel: slot usually lost]
  I --> L[Status typed by staff<br/>sometimes not updated]
  J --> L
  K --> L
  L --> M[Two exports, different formats<br/>and time zones]
  M --> N[Each report filters its own way<br/>three different no-show rates]
```
Pain points: one late reminder; half of online bookings get none; released time can't be refilled; free-text data; no shared definition.

## Future state (recommended)
```mermaid
flowchart LR
  A[Patient books] --> B{Channel}
  B -->|Phone / desk| C[Provider and status picked<br/>from a list]
  B -->|Online| D[Portal asks for text consent]
  C --> E{Booked 15+ days ahead?}
  D --> E
  E -->|Yes| F[Text at 7 days and 48 h<br/>with confirm / cancel link]
  E -->|No| G[Text 24 h before]
  F --> H{Patient replies}
  H -->|Cancels| W[Time offered to waitlist]
  H -->|Confirms or no reply| V[Visit day]
  G --> V
  V --> R[End-of-day status reconciliation]
  R --> Q[Daily export in local time<br/>data-quality checks run first]
  Q --> K[One no-show rate, written definition]
```
What changes: consent captured online, earlier reminders for long-lead visits with a way to cancel, a waitlist, picklists, end-of-day reconciliation, one checked export, one definition.

## Text version (if Mermaid doesn't render)
| Step | Current | Future |
|---|---|---|
| Booking | Free-text provider; portal skips consent | Picklists; portal asks for consent |
| Reminder | One text at 24 h, consent permitting | 15+ days ahead: 7 days + 48 h with confirm/cancel; others: 24 h |
| Cancellation | Often too late to refill | Early cancellation goes to a waitlist |
| Outcome | Status sometimes not updated | Reconciled at end of day |
| Reporting | Each report filters raw export its own way | Checks run first; one definition |
