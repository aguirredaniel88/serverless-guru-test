# Library Loans API

**Serverless Framework v4 · AWS API Gateway (REST) · Lambda · DynamoDB**

A serverless REST API that manages book loans for a community library.\
Built with **AWS API Gateway (REST API)**, **AWS Lambda (Node.js 20)**,
and **DynamoDB (single-table design)**, fully deployed via **Serverless
Framework v4** with **CI/CD using GitHub Actions**.

------------------------------------------------------------------------

## Business Case

A community library needs a backend to manage book loans:

-   Members can borrow books
-   Librarians can track loans by member
-   Librarians can see which loans are overdue
-   Loans can be returned

------------------------------------------------------------------------

## Architecture Overview

    Client
      |
      v
    API Gateway (REST API)
      |
      v
    Lambda (Node.js 20, AWS SDK v3)
      |
      v
    DynamoDB (Single Table + GSIs)

### Key points

-   **Lambda proxy integration** is used
-   **No API Gateway → DynamoDB service proxy integration**
-   All DynamoDB access happens **inside Lambda functions** using AWS
    SDK v3
-   Infrastructure is fully defined via **Infrastructure as Code
    (Serverless Framework)**

------------------------------------------------------------------------

## DynamoDB Design (Single Table)

### Table

    
  library-loans-api-{stage}-table

### Primary Keys

  Key   Purpose
  ----- -------------------
  PK    Entity identifier
  SK    Entity metadata

### Item: Loan

    PK = BOOK#<bookId>
    SK = ACTIVE_LOAN

### Attributes

-   `loanId`
-   `memberId`
-   `bookId`
-   `loanedAt`
-   `dueAt`

------------------------------------------------------------------------

## Access Patterns (No Scans)

### GSI 1 --- Loans by Member

**Purpose:** List loans for a member (most recent first)

  Key      Value
  -------- ---------------------
  GSI1PK   `MEMBER#<memberId>`
  GSI1SK   `loanedAt`

### GSI 2 --- Loans by Due Date

**Purpose:** List loans due before or on a specific date (overdue)

  Key      Value
  -------- -------------------------
  GSI2PK   `DUE`
  GSI2SK   `<YYYY-MM-DD>#<loanId>`

This design enables efficient **range queries** (`<= beforeDate`) using
a single partition.

------------------------------------------------------------------------

## API Endpoints

### Create Loan

`POST /loans`

**Request**

``` json
{
  "memberId": "member-42",
  "bookId": "9780143127550",
  "dueAt": "2026-02-05"
}
```

**Response**

``` json
{
  "loanId": "a1b2c3d4",
  "memberId": "member-42",
  "bookId": "9780143127550",
  "status": "BORROWED",
  "loanedAt": "2026-01-22T14:12:03Z",
  "dueAt": "2026-02-05"
}
```

------------------------------------------------------------------------

### Get Loan by book ID

`GET /loans/books/{bookId}`

------------------------------------------------------------------------

### List Loans for Member

`GET /members/{memberId}/loans?limit=25`

------------------------------------------------------------------------

### List Overdue Loans

`GET /loans/overdue?before=YYYY-MM-DD`

------------------------------------------------------------------------

### Return Loan

`PATCH /loans/{loanId}/return`

------------------------------------------------------------------------

## Validation

-   **Request body validation** is enforced at API Gateway using request
    schemas
-   Invalid payloads are rejected **before Lambda execution**

------------------------------------------------------------------------

## CI/CD Pipeline

### Tooling

-   **GitHub Actions**
-   **Serverless Framework v4**

### Behavior

-   Push to `develop` → deploys `dev`
-   Push to `main` → deploys `prod`

### Required Secrets

-   `AWS_ACCESS_KEY_ID`
-   `AWS_SECRET_ACCESS_KEY`
-   `SERVERLESS_ACCESS_KEY`

------------------------------------------------------------------------

## Testing

### Unit Tests

-   Jest-based unit tests for handler validation logic

### Integration Tests

-   End-to-end tests using Jest against deployed `dev` API

------------------------------------------------------------------------

## Deployment

``` bash
npm install
npm test
serverless deploy --stage dev
```

------------------------------------------------------------------------
