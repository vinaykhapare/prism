# PRISM — Pharma Redistribution, Inventory & Sustainability Management

**Theme:** `LSHCPS | Medicine Expiry & Safe Disposal`

PRISM is a frontend-only healthcare medicine lifecycle management web application built strictly with **HTML5, CSS3, and Vanilla JavaScript**, using browser storage (`localStorage`, `sessionStorage`, and `IndexedDB`) for persistence with zero backend servers or external databases.

> **Simulation Disclaimer:** PRISM is a demonstration application. All authentication, role checks, manufacturer/disposal workflows, regulatory notifications, and generated disposal certificates are **simulated locally in your browser**. They do not provide production security, real regulatory verification, live financial transactions, or legally valid disposal certificates, and `localStorage` must not be used for real confidential patient or pharmaceutical records.

---

## 1. Quick Start (VS Code Live Server)

1. Open the `PRISM/` folder in **Visual Studio Code**.
2. Install/enable the **Live Server** extension (`ritwickdey.LiveServer`).
3. Right-click `index.html` and choose **Open with Live Server** (or open `index.html` directly in a modern browser).
4. Click **Launch Demo Portal (Login)** or navigate to `login.html`.
5. Click any of the 9 pre-configured **Quick-Fill Demo Role Credentials** cards and sign in.

All changes persist across browser refreshes in `localStorage` (`prism_app_state_v1`), while your active login session lives in `sessionStorage` (`prism_session_v1`). Uploaded JPG/PNG/PDF evidence files are persisted in `IndexedDB` (`prism_files_db`).

---

## 2. Demo Login Credentials

Default password for all predefined demo accounts: **`Prism@123`**

| Stakeholder | Role | Email | Organization |
|---|---|---|---|
| Hospital | Inventory Manager | `inv.manager@citycare.demo` | CityCare General Hospital |
| Hospital | Pharmacist | `pharmacist@citycare.demo` | CityCare General Hospital |
| Hospital | Store Staff | `store.staff@citycare.demo` | CityCare General Hospital |
| Hospital | Compliance Officer | `compliance@citycare.demo` | CityCare General Hospital |
| Manufacturer | Return Manager | `returns@mednova.demo` | MedNova Pharmaceuticals |
| Manufacturer | Quality Inspector | `qa@mednova.demo` | MedNova Pharmaceuticals |
| Disposal Agency | Collection Operator | `collector@ecoshield.demo` | EcoShield BioDisposal |
| Disposal Agency | Disposal Facility Operator | `facility@ecoshield.demo` | EcoShield BioDisposal |
| Administrator | System Administrator | `admin@prism.demo` | PRISM Governance Authority |

---

## 3. Project Architecture

```text
PRISM/
├── index.html                 # Landing page & live workspace snapshot
├── login.html                 # Role-based demo login + quick-fill cards
├── register.html              # User registration with validation
├── register-org.html          # Organization onboarding
├── forgot-password.html       # Simulated password reset (code: 482910)
├── dashboard.html             # Dynamic role-specific dashboard
├── inventory.html             # Medicine inventory CRUD, sort, filter, consume, quarantine
├── expiry-monitoring.html     # 180/90/30-Day & Expired bands + queue routing
├── returns.html               # Hospital manufacturer return requests & doc upload
├── marketplace.html           # Non-returnable near-expiry discovery & transfer log
├── damage-management.html     # Damage reporting (IndexedDB evidence) & review
├── quarantine.html            # 48h compliance timer, 12h alerts & Demo Test Mode
├── disposal.html              # Disposal lifecycle tracking & printable demo certificates
├── compliance.html            # Append-only audit log viewer & JSON backup
├── analytics.html             # Non-double-counted financial risk & recovery charts
├── manufacturer.html          # Return Manager & Quality Inspector portal
├── disposal-agency.html       # Collection & Disposal Facility Operator portal
├── admin.html                 # Orgs, Users, Role Permissions & Master Data console
├── css/
│   ├── style.css
│   ├── dashboard.css
│   ├── forms.css
│   ├── tables.css
│   └── responsive.css
├── js/
│   ├── utils.js               # Escaping, SHA-256 demo hash, date helpers, modals/toasts
│   ├── fileStore.js           # IndexedDB storage for JPG/PNG/PDF evidence
│   ├── data.js                # Dynamic initial demo dataset & role permissions
│   ├── storage.js             # Centralized localStorage/sessionStorage + JSON import/export
│   ├── auth.js                # Simulated client-side auth & page/action guards
│   ├── notifications.js       # In-app notification center
│   ├── expiry.js              # Automated expiry band, queue & quarantine timer engine
│   ├── app.js                 # Shared sidebar/topbar shell & data governance modal
│   ├── dashboard.js
│   ├── inventory.js
│   ├── returns.js
│   ├── manufacturer.js
│   ├── marketplace.js
│   ├── damage.js
│   ├── quarantine.js
│   ├── disposal.js
│   ├── disposal-agency.js
│   ├── compliance.js
│   ├── analytics.js
│   └── admin.js
└── assets/images/prism-logo.svg
```

---

## 4. End-to-End Demonstration Flow

1. **Hospital Inventory & Expiry Bands:** Log in as **Inventory Manager** (`inv.manager@citycare.demo`), open `inventory.html`, register a batch expiring in 25 days (Return Eligibility = `Yes`), and inspect `expiry-monitoring.html` to verify it is classified in the **30-Day Band** and assigned to the **Returnable Queue**.
2. **Manufacturer Return & QA Inspection:** Log in as **Pharmacist** (`pharmacist@citycare.demo`), open `returns.html`, and submit a return request. Switch to **Return Manager** (`returns@mednova.demo`) in `manufacturer.html` to **Approve → Schedule Pickup → Mark In Transit → Confirm Receipt**. Switch to **Quality Inspector** (`qa@mednova.demo`) to **Perform QA Inspection (Pass)** and **Approve Redistribution** (or **Fail** to auto-generate a Disposal Request).
3. **Marketplace Redistribution (No Payments):** Log in as **Inventory Manager**, open `marketplace.html`, publish or select a non-returnable near-expiry batch, view partner contact details, and click **Record Transfer** to decrement stock and increase **Recovered Value Through Marketplace**.
4. **Damage Reporting & Compliance Approval:** Log in as **Store Staff** (`store.staff@citycare.demo`), open `damage-management.html`, submit a damage report with a JPG/PNG/PDF upload. Switch to **Compliance Officer** (`compliance@citycare.demo`), preview evidence, and approve to exclude stock from redistribution and generate a disposal ticket.
5. **48-Hour Quarantine Timer:** Open `quarantine.html`, toggle **Demo Test Mode (48s / 12s intervals)**, quarantine a batch, and watch the live countdown & 12-second alert checkpoints fire in the Notification Center.
6. **Waste Collection & Simulated Certificate:** Log in as **Collection Operator** (`collector@ecoshield.demo`) in `disposal-agency.html` to **Accept & Schedule → Collect Waste → Mark In Transit**. Switch to **Disposal Facility Operator** (`facility@ecoshield.demo`) to **Verify Receipt → Process Waste → Generate Certificate & Close**, then print the simulated certificate from `disposal.html`.
7. **Financial Analytics & Audit Trail:** Open `analytics.html` to inspect non-double-counted risk values, adjust projected expiry loss weights, and review Chart.js graphs. Open `compliance.html` to filter the append-only audit trail or export/import JSON backups.
# prism
