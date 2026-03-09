# BiteSpeed Identity Reconciliation Service

A backend service that identifies and tracks customer identity across multiple purchases using email and phone number reconciliation.

## Hosted API

**Base URL:** `https://bitespeed-identity-reconciliation-r4id.onrender.com`

**Endpoint:** `POST /identify`

### Example Request

```json
{
  "email": "doc@hillvalley.edu",
  "phoneNumber": "123456"
}
```

### Example Response

```json
{
  "contact": {
    "primaryContactId": 1,
    "emails": ["doc@hillvalley.edu"],
    "phoneNumbers": ["123456"],
    "secondaryContactIds": []
  }
}
```

## Tech Stack

- **Runtime:** Node.js with TypeScript
- **Framework:** Express.js
- **Database:** PostgreSQL
- **ORM:** Prisma

## Getting Started

### Prerequisites

- Node.js >= 18
- PostgreSQL >= 14
- npm

### Installation

```bash
git clone https://github.com/<your-username>/bitespeed-identity.git
cd bitespeed-identity
npm install
```

### Configuration

Copy the example env file and update with your database credentials:

```bash
cp .env.example .env
```

### Database Setup

```bash
npx prisma migrate dev
```

### Running

**Development:**

```bash
npm run dev
```

**Production:**

```bash
npm run build
npm start
```

## API

### `POST /identify`

Identifies a customer by email and/or phone number, linking related contacts.

**Request Body:**

```json
{
  "email": "mcfly@hillvalley.edu",
  "phoneNumber": "123456"
}
```

At least one of `email` or `phoneNumber` must be provided.

**Response:**

```json
{
  "contact": {
    "primaryContatctId": 1,
    "emails": ["lorraine@hillvalley.edu", "mcfly@hillvalley.edu"],
    "phoneNumbers": ["123456"],
    "secondaryContactIds": [23]
  }
}
```

### `GET /health`

Returns `{ "status": "ok" }` for health checks.

## Project Structure

```
src/
├── config/
│   └── database.ts          # Prisma client instance
├── controllers/
│   └── contact.controller.ts # Request handling
├── routes/
│   └── contact.routes.ts     # Route definitions
├── services/
│   └── contact.service.ts    # Core business logic
├── app.ts                    # Express app setup
└── server.ts                 # Entry point
prisma/
└── schema.prisma             # Database schema
```
