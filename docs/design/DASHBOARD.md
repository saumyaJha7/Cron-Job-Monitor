# Monitoring workspace

## Overview

A compact top bar keeps Monitors active and puts sign-out in the account menu. A sidebar would consume width for one main destination. The wordmark opens the public page. Details include a back link at every width. The dashboard derives four counts from the existing response, highlights nonzero down counts and retains the server order. Refresh and Create Monitor sit beside the page title where space allows.

The list response contains no event series. Omitting row timelines avoids a separate history request for each job. Tables align status, intervals, grace and recent receipt times for comparison. Below 1024px cards trade row density for readable labels and actions. The two layouts share status, timing utilities and the actions menu. Long names can wrap. Exact dates accompany relative times through the time element and accessible text.

An empty workspace explains the first URL. Loading skeletons reserve space. Error states provide a retry. Successful creation opens the detail page with the integration panel after the initially empty histories. Edit requires a meaningful change. Delete names the target and explains loss of both histories. The application attempts cleanup independently as described in [ADR-007](../decisions/ADR-007-deletion.md).

## Monitor details

Name and current health lead. A compact definition list shows interval, grace, latest signal and the last status change from the authenticated detail response. The footer shows creation time. The last update is labeled separately because configuration edits can change it.

The URL and both command examples mask the token by default. A shared reveal control and visible warning reduce accidental screen disclosure. Copy supplies the complete value even while masked. This is a presentation safeguard only. A signed-in owner still receives the secret and must protect the clipboard. Switching monitors resets reveal state. Command choice stays local so no secret goes into the route.

Receipts precede incidents on phones. Larger screens show both together. Each history can scroll independently and receives keyboard focus. This keeps 50 receipts from burying a current incident. The cost is nested scrolling. Incidents retain local dates, duration and textual state. Red identifies ongoing incidents. Resolved entries use a quieter neutral dot. Receipt ticks use proportional time positions with exact timestamps available in the list. Coincident marks can overlap. No gaps are classified as outages.

Manual refresh runs three independent queries. It also marks the exact list key stale without an immediate fourth request. The dashboard refetches on return. This avoids storing the detail response, including its secret URL, in list data. A prior cached value can appear briefly during revalidation. [Automatic refresh](../features/automatic-ui-refresh.md) keeps content mounted during polling. The compact local time tracks the primary query. Only a manual click spins the button. An edit starts from a snapshot so new responses cannot reset the draft. Each authenticated user gets an isolated cache and deletion removes the monitor prefix.
