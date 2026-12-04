# SafetyDocs Platform 🛡️
### Safety Compliance, Touch E-Signatures & Document Management System

A multi-division web application built for field safety operations, technician sign-offs on mobile/tablets/desktops, document storage by job number, and safety auditing.

---

## 🚀 Quick Start Guide

### 1. Start the Application
To run both the backend server and frontend client together with a single command:

```powershell
cd c:\Users\asarg\Downloads\safetydocs

# Runs both server (port 5000) and client (port 5173) concurrently:
npm.cmd run dev
```

Or run them individually in separate terminals:

```powershell
# Backend Server (Port 5000)
npm.cmd --prefix server start

# Frontend Client (Port 5173)
npm.cmd --prefix client run dev
```

Then open your browser to **`http://localhost:5173`**.

---

## 🔑 Login Credentials

The application includes two pre-configured accounts (with 1-click quick login buttons on the sign-in screen):

| Role | Email | Password | Scope & Permissions |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin@safetydocs.com` | `admin123` | Full access: manage divisions, assign technicians to divisions, build custom forms, create jobs/folders, inspect all audits |
| **Field Technician** | `tech@safetydocs.com` | `tech123` | Division-scoped access: fill out checklists, sign with touch/stylus/mouse, view job PDFs & Word docs |

---

## 🗄️ Database Setup (`sargbizs_safetydocs` on `66.23.203.210`)

The application is configured to connect to MySQL database `sargbizs_safetydocs` with user `sargbizs_asargeant99`.

### 1. Grant Access in MySQL / cPanel
Run this query in phpMyAdmin or the MySQL console on `66.23.203.210`:

```sql
-- Allow connection from the server itself
GRANT ALL PRIVILEGES ON `sargbizs_safetydocs`.* TO 'sargbizs_asargeant99'@'localhost';

-- Allow connection from external / development machines
GRANT ALL PRIVILEGES ON `sargbizs_safetydocs`.* TO 'sargbizs_asargeant99'@'%';

FLUSH PRIVILEGES;
```

### 2. Configure Credentials in `server/.env`
Edit `c:\Users\asarg\Downloads\safetydocs\server\.env`:
```env
DB_HOST=66.23.203.210
DB_PORT=3306
DB_USER=sargbizs_asargeant99
DB_PASSWORD=your_mysql_password_here
DB_NAME=sargbizs_safetydocs
```

### 3. Initialize Live Schema
Run the migration script to create all tables and initial seed data:
```powershell
node server/src/scripts/initDb.js
```

*(Note: The server includes a built-in resilient data layer, allowing you to test every feature immediately even before connecting to the remote database).*

---

## ✨ Features Implemented

1. **Role-Based Login & Division Assignment**:
   - Admins can create divisions (e.g. Electrical, HVAC, Civil, General Safety) and assign technicians to one or more divisions using an intuitive toggle matrix.
   - Technicians only see safety documents assigned to their active divisions.
2. **Touch/Stylus Digital Signature**:
   - HTML5 Canvas signature pad with smoothing, clear, and undo functionality.
   - Responsive on iPhone, iPad, Galaxy Tab, Surface, and desktop mice.
   - Embeds signer name, IP address, and timestamp into an official **stamped PDF record**.
3. **PDF & Microsoft Word Document Viewer**:
   - Upload `.pdf`, `.docx`, and `.doc` files per job and folder.
   - In-browser previewer: renders PDFs directly and renders Word (`.docx`) files using native in-browser conversion without requiring Microsoft Office.
4. **Folder Creation & Selection**:
   - Multi-tier folder hierarchy per job (e.g., *Safety Permits*, *Site Audits*, *Signed JHA Forms*, *Specs & Manuals*).
   - Filter documents by folder or view all job files.
5. **Safety Audits by Job Number**:
   - Audits indexed by Job Number (`#JOB-XXXX`).
   - Compliance checklists, scoring percentage, inspector notes, and auditor signature sign-off.
6. **Custom Form Builder**:
   - Admin tool to construct custom forms with checkboxes, text inputs, textareas, selects, and radio buttons.
7. **Signed Documents History by Date**:
   - Chronological archive filterable by date range, job number, technician, and division.
   - 1-click preview and download of stamped PDFs.
# safeworkforms
