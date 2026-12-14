# Frontend gaps / missing endpoints

This redesign uses only real API data already exposed by `apps/api`. No mock data was added.

## Missing or incomplete endpoints

| Area | Gap | Frontend behavior |
|---|---|---|
| Travel photo uploads | No upload/storage endpoint or UI flow exists (`TODO` previously noted in Travel). | Travel page keeps existing data flows; no photo upload UI added. |
| Dashboard aggregate | No single `/dashboard` summary endpoint. | Dashboard composes existing module summary endpoints (`/wealth/summary`, `/wealth/snapshots`, `/habits`, `/habits/logs`, `/habits/summary`, `/goals/summary`, `/fitness/summary`, `/travel/summary`). |
| Net worth 12-month series | No dedicated "last 12 months" series endpoint; snapshots are used as-is. | Chart renders available real snapshots (latest 12 by date). If fewer than 2 snapshots exist, a clear empty state links to Wealth. |
| Habit "today" view | No dedicated "today's habits" endpoint. | UI derives today's completion from real habits + logs and performs optimistic toggle via existing `POST /api/v1/habits/logs`. |
| Life score | No server-side score endpoint. | Not displayed as a fake server metric; the dashboard focuses on real module metrics. |

## Not changed

- Backend API contracts were not modified.
- `apps/web/dist` was not edited.
