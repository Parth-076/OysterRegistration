# Club Registration & Event Management System

A full-stack MERN application for college club event management, featuring a **Visual Dynamic Form Builder**, a shared **Dynamic Form Renderer**, **Cloudinary file uploads**, **JWT-protected admin operations**, and **event-wise student registration management** with CSV export.

---

## Tech Stack

**Frontend (Strict Monochrome Black & White UI)**
- React.js with Vite
- Tailwind CSS v4
- React Router DOM
- Axios
- Lucide React Icons

**Backend**
- Node.js & Express.js
- MongoDB Atlas & Mongoose
- JWT Authentication (`jsonwebtoken`) & `bcrypt`
- Multer (`memoryStorage`) + Cloudinary (`cloudinary`)
- `helmet`, `cors`, `express-rate-limit`, `slugify`

---

## Project Structure

```text
e:\Registration\
├── backend/
│   ├── config/          # MongoDB & Cloudinary configuration
│   ├── controllers/     # Auth, Event, Registration, Dashboard, Upload controllers
│   ├── middleware/      # JWT auth, Multer upload, centralized error handler
│   ├── models/          # Mongoose schemas (Admin, Event, Registration)
│   ├── routes/          # Express route definitions
│   ├── scripts/         # CLI seeders (seedAdmin.js, seedDemo.js)
│   ├── services/        # Cloudinary streaming & server-side dynamic form validator
│   ├── tests/           # Automated backend & validation test suite
│   ├── utils/           # AppError, unique slug generator, CSV export helper
│   ├── .env.example
│   ├── app.js
│   └── server.js
└── frontend/
    ├── src/
    │   ├── components/
    │   │   ├── admin/   # RegistrationDetailModal
    │   │   ├── common/  # Badge, Button, Modal, ConfirmDialog, Pagination, etc.
    │   │   ├── form/    # FormBuilder (3-panel), FormRenderer, fieldTypes
    │   │   └── public/  # EventCard
    │   ├── context/     # AuthContext
    │   ├── hooks/       # useDebounce
    │   ├── layouts/     # PublicLayout, AdminLayout
    │   ├── pages/
    │   │   ├── admin/   # Login, Dashboard, Events, EventEditor, EventManage, Registrations, Settings
    │   │   └── public/  # HomePage, EventDetailsPage, EventRegisterPage
    │   ├── services/    # Axios API client & domain service functions
    │   └── utils/       # Date formatting & client-side field validation
    ├── .env.example
    └── vite.config.js
```

---

## Setup & Installation

### 1. Backend Configuration

```bash
cd backend
npm install
```

Configure `backend/.env` (copy from `backend/.env.example`):

```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/club_registration?retryWrites=true&w=majority
JWT_SECRET=replace_with_a_long_random_secret_key
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173

CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

ADMIN_NAME=Club Administrator
ADMIN_EMAIL=admin@club.edu
ADMIN_PASSWORD=ChangeMe123!
```

### 2. Seed Initial Admin (and Optional Demo Events)

Public admin registration is disabled. Create the first administrator account via the CLI script:

```bash
cd backend
npm run seed:admin
```

Optionally seed sample events and registrations:

```bash
npm run seed:demo
```

### 3. Frontend Configuration

```bash
cd frontend
npm install
```

Configure `frontend/.env` (copy from `frontend/.env.example`):

```env
VITE_API_URL=http://localhost:5000/api
VITE_CLUB_NAME=APEX SOCIETY
VITE_CLUB_TAGLINE=Engineering, Design & Technical Innovation Club
```

### 4. Run Locally

Start the backend server (from `backend/`):
```bash
npm run dev
```

Start the frontend development server (from `frontend/`):
```bash
npm run dev
```

- Public Website: `http://localhost:5173`
- Admin Dashboard Login: `http://localhost:5173/admin/login`

---

## Testing & Verification

Run backend automated tests:
```bash
cd backend
npm test
```

Run frontend production build:
```bash
cd frontend
npm run build
```

---

## API Overview

| Endpoint | Access | Description |
| --- | --- | --- |
| `POST /api/auth/login` | Public | Authenticate admin and issue JWT |
| `GET /api/auth/me` | Admin | Get current authenticated admin |
| `PUT /api/auth/settings` | Admin | Update admin name or password |
| `GET /api/dashboard/stats` | Admin | Event & registration overview + charts |
| `GET /api/events` | Public / Admin | List published events (or all for admin) |
| `GET /api/events/:slug` | Public / Admin | Get event details & `formFields` by slug or ID |
| `POST /api/events` | Admin | Create event + custom `formFields` |
| `PUT /api/events/:id` | Admin | Update event details & `formFields` |
| `DELETE /api/events/:id` | Admin | Delete event and its registrations |
| `POST /api/events/:id/register` | Public | Validate & submit dynamic registration + files |
| `GET /api/events/:id/registrations` | Admin | Search, filter, sort, paginate event registrations |
| `GET /api/events/:id/registrations/export` | Admin | Download dynamic CSV export of event registrations |
| `GET /api/registrations` | Admin | List registrations across all events |
| `GET /api/registrations/:id` | Admin | Fetch single registration details |
| `PUT /api/registrations/:id` | Admin | Update registration status |
| `DELETE /api/registrations/:id` | Admin | Delete registration |
| `POST /api/upload/banner` | Admin | Upload event banner image to Cloudinary |
