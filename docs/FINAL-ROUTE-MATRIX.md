# KshetraPal OS — Final Route Matrix

| Area           | Route                                                                                          | Auth / Role Scope                          | Sidebar Group         |
| :------------- | :--------------------------------------------------------------------------------------------- | :----------------------------------------- | :-------------------- |
| Public         | `/`, `/features`, `/solutions`, `/about`, `/contact`, `/privacy`, `/terms`                     | Public                                     | Public Header         |
| Auth           | `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, `/auth/confirm` | Public / Token                             | Auth Flow             |
| Account        | `/account`, `/create-community`, `/select-community`, `/pending-access`, `/no-access`          | Authenticated                              | Personal / Onboarding |
| Super Admin    | `/super-admin/dashboard`                                                                       | `super_admin`                              | `OVERVIEW`            |
| Super Admin    | `/super-admin/communities`, `/applications`, `/users`                                          | `super_admin`                              | `GOVERNANCE`          |
| Super Admin    | `/super-admin/modules`, `/settings`, `/audit-logs`, `/health`                                  | `super_admin`                              | `SYSTEM`              |
| Community Home | `/c/[slug]/dashboard`                                                                          | Admin / Committee                          | `HOME`                |
| Resident Home  | `/c/[slug]/resident`                                                                           | Resident / Tenant / Family                 | `HOME`                |
| People         | `/c/[slug]/directory`                                                                          | Admin / Resident                           | `PEOPLE`              |
| People         | `/c/[slug]/family`                                                                             | Resident / Tenant / Family                 | `PEOPLE`              |
| People         | `/c/[slug]/staff`                                                                              | Admin / Staff                              | `PEOPLE`              |
| Property       | `/c/[slug]/properties`                                                                         | Admin / Committee                          | `PROPERTY`            |
| Property       | `/c/[slug]/vehicles`                                                                           | Admin / Security / Resident                | `PROPERTY`            |
| Operations     | `/c/[slug]/finance`                                                                            | Admin / Treasurer / Resident               | `DAILY OPERATIONS`    |
| Operations     | `/c/[slug]/complaints`                                                                         | All authorized (except guard/unassigned)   | `DAILY OPERATIONS`    |
| Operations     | `/c/[slug]/security`                                                                           | Security / Admin / Resident (own visitors) | `DAILY OPERATIONS`    |
| Community      | `/c/[slug]/communication`                                                                      | All community members                      | `COMMUNITY`           |
| Community      | `/c/[slug]/amenities`                                                                          | Admin / Resident                           | `COMMUNITY`           |
| Community      | `/c/[slug]/marketplace`                                                                        | All except security guard                  | `COMMUNITY`           |
| Community      | `/c/[slug]/safety`                                                                             | All community members                      | `COMMUNITY`           |
| More           | `/c/[slug]/documents`                                                                          | Admin / Resident (role-filtered)           | `MORE`                |
| More           | `/c/[slug]/reports`                                                                            | Admin / Committee                          | `MORE`                |
| More           | `/c/[slug]/settings`                                                                           | All (branding/admin sections role-gated)   | `MORE`                |
| System Errors  | `not-found.tsx` (404), `error.tsx` (500), `global-error.tsx`                                   | Global                                     | Error Boundary        |
