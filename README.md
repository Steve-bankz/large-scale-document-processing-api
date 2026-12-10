# Large-Scale Document Processing API

A backend API for authenticated document uploads, project-based organization, file validation, and stream-based processing.

The project is designed around backend engineering concepts that become important when handling large files and concurrent uploads, including Node.js streams, backpressure, multipart form-data processing, asynchronous workflows, and file/database consistency.

## Features

- User registration and authentication with JWT
- Password hashing using bcrypt
- Project creation and ownership
- Project-based document uploads
- Multipart file handling with Busboy
- Stream-based file processing
- PDF validation
- Upload size limiting (10 MB)
- Backpressure-aware streaming
- Unique file naming using UUIDs
- Document ownership through `userId`
- Upload status tracking
- Protection against multiple files in a single upload request
- Client-disconnect and aborted-upload handling
- Cleanup of partially written files when uploads fail
- MongoDB persistence using Mongoose

## Tech Stack

- Node.js
- Express.js
- MongoDB
- Mongoose
- Busboy
- JavaScript
- JSON Web Tokens (JWT)
- bcrypt
- UUID

## Architecture

The API is organized into separate layers for routing, controllers, services, storage, streams, validation, middleware, and database models.

```text
src/
├── config/
├── controller/
├── middleware/
├── models/
├── routes/
├── services/
├── storage/
├── streams/
└── validators/
```

### Upload Lifecycle

The upload lifecycle begins with authentication and project ownership verification. A document record is then created in MongoDB with an initial `UPLOADING` status.

The file is subsequently received and processed through a stream pipeline before being finalized in local storage and MongoDB.

```text
Client
   |
   v
Express Route
   |
   v
Authentication
   |
   v
Upload Controller
   |
   v
Project Ownership Check
   |
   v
Create Document Record
   |
   v
Busboy
   |
   v
Readable File Stream
   |
   v
PDF Validator
   |
   v
Size Limiter
   |
   v
Upload Heartbeat
   |
   v
Temporary File Storage
   |
   v
Finalize File
   |
   v
Update MongoDB Document
   |
   v
UPLOADED
```

## Upload Processing

The upload system is designed to avoid loading entire files into memory.

Files are processed through Node.js streams and written incrementally to disk. This allows the API to handle large files while taking advantage of stream backpressure rather than buffering the complete file in memory.

The upload pipeline also handles failure scenarios such as:

- Invalid file types
- Files exceeding the configured size limit
- Multiple files in one request
- Client disconnection
- Stream failures
- Partially written files
- Database failures after successful file storage

Temporary file storage is used during uploads. Once validation and streaming complete successfully, the temporary file is renamed to its final location.

## Authentication and Authorization

Authentication is implemented using JWT.

- Users can register and log in.
- Passwords are hashed using bcrypt.
- Email addresses are normalized before registration and login.
- Successful login returns a JWT with a one-hour expiration.
- Protected routes require a valid Bearer token.
- Project and document access is restricted by ownership.

## API Endpoints

All endpoints are versioned under:

```text
/api/v1
```

| Method | Endpoint                                            | Description                    | Authentication |
| ------ | --------------------------------------------------- | ------------------------------ | -------------- |
| POST   | `/api/v1/auth/register`                             | Register a new user            | No             |
| POST   | `/api/v1/auth/login`                                | Authenticate a user            | No             |
| POST   | `/api/v1/projects`                                  | Create a project               | Yes            |
| GET    | `/api/v1/projects`                                  | Retrieve the user's projects   | Yes            |
| GET    | `/api/v1/projects/:projectId`                       | Retrieve the user's project    | Yes            |
| POST   | `/api/v1/projects/:projectId/documents`             | Upload a document to a project | Yes            |
| GET    | `/api/v1/projects/:projectId/documents`             | Create a project               | Yes            |
| GET    | `/api/v1/projects/:projectId/documents/:documentId` | Retrieve the user's projects   | Yes            |

### Authentication

Protected endpoints require the following header:

```http
Authorization: Bearer YOUR_JWT_TOKEN
```

### User Registration

```http
POST /api/v1/auth/register
Content-Type: application/json
```

Example request:

```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "your_password"
}
```

### User Login

```http
POST /api/v1/auth/login
Content-Type: application/json
```

Example request:

```json
{
  "email": "john@example.com",
  "password": "your_password"
}
```

A successful login returns a JWT token.

### Project Creation

```http
POST /api/v1/projects
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: application/json
```

Example request:

```json
{
  "name": "My Documents"
}
```

### Document Upload

```http
POST /api/v1/projects/:projectId/documents
Authorization: Bearer YOUR_JWT_TOKEN
Content-Type: multipart/form-data
```

The request accepts one PDF file and an optional document name field.

The project ID is validated, and the authenticated user must own the project before an upload can proceed.

## Current Storage

For the current development implementation, uploaded files are stored on the local filesystem.

Local filesystem storage is intentional at this stage so the upload lifecycle and stream-processing architecture can be developed and tested independently.

For a production deployment, persistent object storage will be introduced so uploaded documents are not dependent on the API server's local filesystem.

## Running Locally

### 1. Clone the repository

```bash
git clone https://github.com/Steve-bankz/large-scale-document-processing-api.git

cd large-scale-document-processing-api
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the project root.

Example:

```env
MONGO_URI=your_mongodb_connection_string
PORT=3000
JWT_SECRET=your_secret
```

Do not commit your `.env` file.

### 4. Start the server

```bash
node server.js
```

The API will run on the configured port.

## Engineering Focus

This project is being developed as a backend engineering portfolio project with particular attention to:

- Streaming architecture
- Backpressure
- Resource management
- Failure handling
- Race conditions
- File/database consistency
- Authentication and authorization
- Ownership boundaries
- Cleanup and recovery
- Scalable processing architecture

## Future Improvements

Planned improvements include:

- Persistent cloud object storage
- Background document processing
- Upload lifecycle reconciliation
- Orphan-file detection and cleanup
- Job queues and workers
- Document processing status management
- Zod integration for request validation
- Improved observability and logging
- Production deployment
- Automated testing
- Horizontal scaling considerations

## Project Status

**In active development.**

The current implementation focuses on building and validating the upload pipeline and its failure-handling behavior before introducing production infrastructure such as object storage, background workers, and deployment.
