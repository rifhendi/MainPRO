# MaintAI - AI-Powered Preventive Maintenance Management System

MaintAI is an enterprise-grade, modern, and scalable industrial maintenance management platform (CMMS) designed for factories and manufacturing companies. It leverages generative AI (Google Gemini) and relational databases (PostgreSQL) to automate, schedule, track, and analyze preventive maintenance tasks.

---

## 🚀 Features & Key Modules

### 📊 1. Enterprise Dashboard (ECharts & Live Analytics)
*   **Dynamic KPIs**: Track PM completed count, schedules, waiting approval queue, overdue tasks, and real-time asset health rate.
*   **Interactive Analytics**: Clean monthly scheduled vs. completed distributions and category mapping powered by Apache ECharts.
*   **AI Insight Engine**: Gemini analyzes factory metrics automatically to yield operational intelligence directives.

### ⚙️ 2. Asset Management & Fuzzy Excel Importer
*   **Asset Catalog**: Multi-attribute asset profiles with automatic QR Code generation for physical scanning.
*   **Excel Smart-Importer**: Drag-and-drop Excel files containing arbitrary header names. The system uses a fuzzy matching algorithm to identify and preview columns (e.g., matching "Equipment", "Machine Name" to the "Name" schema field), validates formatting errors on-the-fly, and supports tabbed sheet selection.

### 📅 3. Preventive Maintenance Scheduler
*   **Auto PM Order Generation**: Run schedules daily, weekly, monthly, quarterly, or yearly. A background cron generator evaluates next due dates and auto-creates PM orders with appropriate checklist templates.
*   **Reviewer & Approval Workflows**: Multiple PM states: `Scheduled`, `In Progress`, `Pending Approval` (technician submits checklist & remarks), and `Approved` / `Rejected` / `Revision Required` (supervisor reviews with remarks).

### 📝 4. Dynamic Checklists & Photo Uploads
*   **Category-based Checklists**: Customize inspections for specific asset types (e.g. Printer, HVAC, Ethernet Switch).
*   **Technician Mobile-Friendly Panel**: Interactive checkboxes, inline technician notes, and actual **Before/After** image attachments handled via server disk storage uploads.
*   **AI Summaries**: Technicians can click "Summarize" inside a PM card to let Gemini synthesize checklist status and remarks into detailed root cause assessments and long-term prevention suggestions.

### 💬 5. AI Chat Assistant (Direct Database RAG)
*   **Floating AI Chat Widget**: Supports multi-turn conversation.
*   **RAG Connection**: When asking questions like *"Show me overdue printer checks"*, the assistant queries the PostgreSQL database in real-time, extracts records, passes them as contextual prompts to Gemini, and streams the answer alongside an expandible "AI Thought Process" container.

### 🛡️ 6. Role-Based Access Control (RBAC) & Audit Logs
*   **5 Access Tiers**: `Super Admin`, `Admin`, `Supervisor`, `Technician`, and `Viewer`.
*   **ISO-Compliant Security Logs**: Every security-sensitive data modification (creates, edits, reviews, logins) is recorded with timestamp, IP address, user email, and target details in the immutable `AuditLog` table.

---

## 🛠 Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React, TypeScript, Tailwind CSS v4, Vite, TanStack Query, React Router, ECharts |
| **Backend** | Node.js, Express, Prisma ORM, PostgreSQL (also works with SQLite), Socket.io, Multer |
| **AI API** | Google Gemini 2.5 Flash API (Direct Connection Adapter) |
| **DevOps** | Docker, Multi-Stage Dockerfile, Docker Compose, Nginx |

---

## 📂 Project Structure

```
├── docker-compose.yml             # Orchestrates Database, API, and Web client
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma          # Relational Database Schema
│   │   └── seed.ts                # Seeder initializing demo dataset
│   ├── src/
│   │   ├── index.ts               # Express Entrypoint & Sockets
│   │   ├── middleware/auth.ts     # JWT validation and RBAC
│   │   ├── routes/                # API Endpoints
│   │   └── utils/
│   │       ├── ai.ts              # Gemini API Connector
│   │       └── logger.ts          # Audit logging helper
└── frontend/
    ├── nginx.conf                 # SPA routing configuration for production
    └── src/
        ├── hooks/useAuth.tsx      # Auth State Context & Token syncs
        ├── components/            # Sidebar, Navbar, Floating chatbot
        └── pages/                 # Dashboards, PM routes, Asset lists, settings
```

---

## 🏃 Running Locally

### Prerequisites
*   Node.js (v18+)
*   PostgreSQL Database (or Docker)

### 1. Database Setup
Configure your database credentials in `backend/.env`:
```env
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/maintai?schema=public"
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
```

Push schemas and seed demo datasets:
```bash
cd backend
npx prisma db push
npx prisma db seed
```

### 2. Run Services

*   **Start Backend API** (Runs on Port 5000):
    ```bash
    cd backend
    npm run dev
    # (Use npm.cmd run dev on Windows PowerShell if execution policies block npm)
    ```
*   **Start Frontend Web** (Runs on Port 5173):
    ```bash
    cd frontend
    npm run dev
    ```

---

## 🐳 Docker Deployment (Production)

Deploy the entire stack with a single command:
```bash
docker compose up --build -d
```
Sync database inside the running container:
```bash
docker exec -it maintai-backend npx prisma db push
docker exec -it maintai-backend npx prisma db seed
```
Access the application at **http://localhost**!

---

## 🔑 Demo Access Accounts

| Email | Password | Role |
| :--- | :--- | :--- |
| `admin@maint.ai` | `password123` | **Admin** |
| `supervisor@maint.ai` | `password123` | **Supervisor** |
| `technician@maint.ai` | `password123` | **Technician** |
| `viewer@maint.ai` | `password123` | **Viewer** |
