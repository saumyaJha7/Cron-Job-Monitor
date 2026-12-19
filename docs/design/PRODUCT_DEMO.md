# Interactive heartbeat demo

ProductDemo owns a local step number. It imports the shared status indicator and button, with no query hooks, token, storage or API access. The surrounding application can still check the Better Auth session to choose account links. The demo controls have no network behavior.

| Action | Displayed result |
| --- | --- |
| Initial view or reset | The simulated backup sends five-minute receipts through 09:25. |
| Simulate missed heartbeat | A cross replaces the 09:30 pulse. The monitor goes down at 09:31:08 after a minute of grace and a sample detection delay. |
| Send heartbeat | The 09:35 signal restores health and resolves 3m 52s of detected downtime. |
| Run demo again | The example returns to its initial frame. |

The illustration uses six SVG slots and text times. A caption describes the sequence, a status region announces the event and native buttons support keyboard activation. The controls advance simulated time explicitly. A timer would make users wait or imply that the real API streams updates. The separate hero illustration uses one brief movement that stops automatically. The fixed example cannot predict actual detection delay.

Authenticated history instead positions marks by actual receipt timestamp, with the first and last times as the scale. Coincident signals can overlap. Every receipt remains in the accessible list. The graphic is omitted when there is no time span. Empty space between marks does not establish a failure, and the latest 50 events cannot establish an uptime percentage.
