# Personal To-Do App

A full-stack personal task management web application built for the **GetFly Technologies** internship assignment. Each user has a private, JWT-authenticated workspace to create, organize, filter, search, complete, reopen, and manage their own tasks and account profile.

---

## Key Features

- **User Authentication**: Registration, login, stateless client-side logout, `bcryptjs` password hashing, and JWT-based session persistence.
- **Strict User Privacy**: Every task and profile endpoint derives identity exclusively from the verified JWT (`req.user.id`) and enforces ownership in every database query.
- **Complete Task Management (CRUD)**: Create, view, edit, and delete tasks (with inline delete confirmation), plus one-click **Complete** and **Reopen** status transitions.
- **Interactive Dashboard**:
  - Live summary statistics: **Total Tasks**, **Pending Tasks**, **Completed Tasks**, **Overdue Tasks**, and **Upcoming Tasks**.
  - Filter tabs (`All Tasks`, `Pending`, `Completed`, `Overdue`, `Upcoming`) with live counts.
  - Dynamic search by task title and description.
  - Sorting by recently created, earliest due date, and priority (`High`, `Medium`, `Low`).
  - Dedicated **Upcoming Tasks** panel and clear **Overdue** visual indicators.
- **Profile & Password Management**: View account info (full name, email, creation date), edit name/email with uniqueness validation, and change password with current-password verification and password visibility toggles.

---

## Technology Stack

- **Frontend**: React.js 19, Vite 8, React Router v7, CSS3
- **Backend**: Node.js, Express.js
- **Database**: MongoDB with Mongoose
- **Authentication & Security**: JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, CORS, `dotenv`, HTTP security headers

---

## Project Folder Structure

```text
personal to-do app/
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example
│   ├── .gitignore
│   ├── package.json
│   ├── src/
│   │   ├── app.js
│   │   ├── server.js
│   │   ├── config/
│   │   │   ├── db.js
│   │   │   └── env.js
│   │   ├── controllers/
│   │   │   ├── authController.js
│   │   │   ├── healthController.js
│   │   │   ├── taskController.js
│   │   │   └── userController.js
│   │   ├── middleware/
│   │   │   ├── authMiddleware.js
│   │   │   └── errorMiddleware.js
│   │   ├── models/
│   │   │   ├── Task.js
│   │   │   └── User.js
│   │   ├── routes/
│   │   │   ├── authRoutes.js
│   │   │   ├── healthRoutes.js
│   │   │   ├── taskRoutes.js
│   │   │   └── userRoutes.js
│   │   └── utils/
│   │       ├── authHelpers.js
│   │       └── taskHelpers.js
│   └── tests/
│       ├── auth.test.js
│       ├── security.test.js
│       ├── tasks.test.js
│       └── user.test.js
└── frontend/
    ├── .env.example
    ├── .gitignore
    ├── .oxlintrc.json
    ├── index.html
    ├── package.json
    ├── vite.config.js
    ├── public/
    │   └── favicon.svg
    ├── src/
    │   ├── App.css
    │   ├── App.jsx
    │   ├── index.css
    │   ├── main.jsx
    │   ├── components/
    │   │   ├── AppHeader.jsx
    │   │   ├── ProtectedRoute.jsx
    │   │   ├── PublicOnlyRoute.jsx
    │   │   ├── TaskCard.jsx
    │   │   └── TaskForm.jsx
    │   ├── context/
    │   │   └── AuthContext.jsx
    │   ├── hooks/
    │   │   └── useAuth.js
    │   ├── pages/
    │   │   ├── DashboardPage.jsx
    │   │   ├── LoginPage.jsx
    │   │   ├── ProfilePage.jsx
    │   │   └── RegisterPage.jsx
    │   ├── services/
    │   │   └── api.js
    │   └── utils/
    │       ├── taskUtils.js
    │       └── validation.js
    └── tests/
        └── taskUtils.test.js
```

---

## Installation & Setup

### Prerequisites

- **Node.js** (v20+ recommended; tested on v24.21.0) and **npm**
- **MongoDB** (local MongoDB Community Server or a MongoDB Atlas cluster)

### 1. Backend Setup

```bash
cd backend
npm install
```

Create a `backend/.env` file (see [Environment Variable Configuration](#environment-variable-configuration)):

```bash
cp .env.example .env
```

### 2. Frontend Setup

```bash
cd frontend
npm install
```

Optionally create `frontend/.env` from `frontend/.env.example` if your backend runs on a non-default URL:

```bash
cp .env.example .env
```

---

## Environment Variable Configuration

### `backend/.env`

| Variable | Description | Example / Placeholder |
| --- | --- | --- |
| `PORT` | Port for the Express server | `5000` |
| `MONGODB_URI` | MongoDB connection string | `mongodb+srv://<username>:<password>@<cluster-url>/personal_todo_app?retryWrites=true&w=majority` |
| `JWT_SECRET` | Secret key used to sign/verify JWTs | `your_jwt_secret_here` |
| `CLIENT_URL` | Allowed CORS origin for the frontend | `http://localhost:5173` |

> **Security Note**: Never commit `.env` files or real credentials. Both root `.gitignore` and `backend/.gitignore` exclude `.env` files while tracking `.env.example`.

### `frontend/.env` (optional)

| Variable | Description | Default |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Base URL for backend API requests | `http://localhost:5000/api` |

---

## Running Locally

Start the backend server (from `backend/`):

```bash
npm run dev
```

Start the frontend development server (from `frontend/` in a second terminal):

```bash
npm run dev
```

- Frontend URL: `http://localhost:5173`
- Backend API URL: `http://localhost:5000`
- Health Check: `GET http://localhost:5000/api/health`

---

## API Endpoint Documentation

### Health

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Returns server status, database connection state, and timestamp |

### Authentication (`/api/auth`)

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register a new user (`name`, `email`, `password`) and return JWT |
| `POST` | `/api/auth/login` | Public | Authenticate user (`email`, `password`) and return JWT |
| `POST` | `/api/auth/logout` | Public | Confirms client-side session termination (JWT is stateless) |
| `GET` | `/api/auth/me` | Protected | Return currently authenticated user profile from JWT |

### Tasks (`/api/tasks`)

All `/api/tasks` endpoints require `Authorization: Bearer <token>`.

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/tasks` | Protected | Create a new task (`title`, `description`, `priority`, `dueDate`) |
| `GET` | `/api/tasks` | Protected | Fetch all tasks owned by the logged-in user |
| `GET` | `/api/tasks/stats` | Protected | Fetch user-specific task counts (`total`, `pending`, `completed`, `overdue`, `upcoming`) |
| `GET` | `/api/tasks/:id` | Protected | Fetch a single task owned by the logged-in user |
| `PUT` | `/api/tasks/:id` | Protected | Update a task owned by the logged-in user |
| `DELETE` | `/api/tasks/:id` | Protected | Delete a task owned by the logged-in user |
| `PATCH` | `/api/tasks/:id/complete` | Protected | Mark an owned task as `Completed` |
| `PATCH` | `/api/tasks/:id/reopen` | Protected | Reopen an owned task back to `Pending` |

### User Profile (`/api/users`)

All `/api/users` endpoints require `Authorization: Bearer <token>`.

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/users/profile` | Protected | Get the logged-in user's profile (`id`, `name`, `email`, `createdAt`) |
| `PUT` | `/api/users/profile` | Protected | Update the logged-in user's `name` and/or `email` |
| `PATCH` | `/api/users/change-password` | Protected | Verify `currentPassword`, hash and save `newPassword` |

---

## Authentication & JWT Flow

1. On registration (`POST /api/auth/register`) or login (`POST /api/auth/login`), passwords are never stored or returned in plain text—`User` hashes passwords with `bcryptjs` (`genSalt(10)`) via a Mongoose pre-save hook, and selects `password: false` by default.
2. On success, the backend signs a JWT containing `{ userId }` using `process.env.JWT_SECRET` (7-day expiration).
3. The frontend stores the token in `localStorage`, sends `Authorization: Bearer <token>` on protected requests, and verifies existing sessions via `GET /api/auth/me` on startup.
4. `authMiddleware.js` (`protect`) verifies the JWT signature and expiration, resolves the user in the database, and attaches `req.user` (`{ id, name, email, createdAt }`) to the request.
5. Logout (`POST /api/auth/logout`) clears the token and user state on the client; server-side token blacklisting is not implemented since JWTs are stateless.

---

## How User-Specific Task Privacy Is Enforced

- **No Client-Supplied Ownership**: `POST /api/tasks` ignores any `user` or `userId` sent in the request body and always sets `user: req.user.id` from the verified JWT.
- **Query-Level Isolation**: Every `GET`, `PUT`, `DELETE`, `PATCH /complete`, `PATCH /reopen`, and `/stats` operation filters by `{ _id: id, user: req.user.id }` or `{ user: req.user.id }` directly in the database query.
- **Non-Disclosure**: Attempting to read, modify, complete, reopen, or delete another user's task returns `404 Task not found.` rather than exposing task details or existence.

---

## Testing Instructions

### Backend Tests

```bash
cd backend
npm test
```

Runs `node --test` across `tests/auth.test.js`, `tests/tasks.test.js`, `tests/user.test.js`, and `tests/security.test.js`. *(Note: API integration suites use in-memory `UserModel`/`TaskModel` stores when running standalone tests without a live MongoDB instance.)*

### Frontend Tests, Lint & Production Build

```bash
cd frontend
npm test        # Unit tests for dashboard stats, filters, search, and sorting
npm run lint    # Oxlint static checks
npm run build   # Vite production bundle into frontend/dist/
```

---

## Application Screenshots

> Screenshots are placeholders until captured from a running local instance with MongoDB connected.

- **Login Page (`/login`)**: `[Screenshot Placeholder: Login Page]`
- **Registration Page (`/register`)**: `[Screenshot Placeholder: Registration Page]`
- **Task Dashboard (`/dashboard`)**: `[Screenshot Placeholder: Dashboard with Stats, Filters, Search, Upcoming Panel & Task Cards]`
- **Profile & Change Password (`/profile`)**: `[Screenshot Placeholder: Profile Management & Password Update]`
