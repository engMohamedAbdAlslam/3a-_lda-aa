# 3alda2a Backend API — Project Overview

## 1. Project Introduction

3alda2a is a backend platform designed to support the management and booking of musical bands and entertainment services for social events and occasions.

The platform provides a centralized backend system through which users can explore available bands, review their performance offerings, customize event entertainment preferences, and manage booking and payment operations.

The backend is responsible for implementing the application's business logic, managing data persistence, enforcing authentication and authorization rules, exposing RESTful APIs, and providing the foundation for reliable communication with client applications.

The system is developed using NestJS and TypeScript, following a modular and layered architecture that promotes separation of concerns, maintainability, scalability, and testability.

## 2. Project Objectives

The main objectives of 3alda2a Backend API are:

- Provide structured APIs for browsing and managing entertainment bands.
- Support band details, performance types, songs, packages, add-ons, and media.
- Provide event customization catalogs, including event types, themes, styles, and performances.
- Support user registration, authentication, and secure access to protected resources.
- Implement booking workflows with business-rule validation and pricing calculations.
- Support payment operations, including deposit and full-payment scenarios.
- Enforce role-based and permission-based authorization for protected operations.
- Maintain relational data consistency through PostgreSQL and TypeORM.
- Improve application performance and operational visibility through caching infrastructure and monitoring.
- Maintain code quality through automated testing and continuous integration.

## 3. Technology Stack

The project uses the following technologies:

| Technology        | Purpose                                                                             |
| ----------------- | ----------------------------------------------------------------------------------- |
| Node.js 22        | JavaScript runtime environment                                                      |
| TypeScript        | Strongly typed application development                                              |
| NestJS            | Modular backend framework                                                           |
| PostgreSQL        | Relational database management system                                               |
| TypeORM           | Object-relational mapping and database migrations                                   |
| Redis             | Supporting infrastructure for caching-related and performance-oriented capabilities |
| Vitest            | Unit testing framework                                                              |
| Supertest         | HTTP testing for E2E scenarios                                                      |
| Swagger / OpenAPI | API documentation and contract description                                          |
| GitHub Actions    | Continuous Integration automation                                                   |
| Prometheus        | Application metrics collection                                                      |
| Grafana           | Metrics visualization and monitoring                                                |
| Docker            | Containerized development infrastructure                                            |

## 4. System Architecture

### 4.1 Architectural Approach

The application follows a modular, layered backend architecture using NestJS.

The architecture separates responsibilities into distinct components:

- **Controllers:** Handle incoming HTTP requests, route requests to the appropriate application services, and return responses.
- **Services:** Contain business logic, coordinate application operations, and interact with repositories or other services.
- **Entities:** Represent database structures and relationships through TypeORM.
- **DTOs (Data Transfer Objects):** Define and validate the structure of incoming and outgoing data.
- **Guards:** Enforce authentication and authorization rules before protected operations are executed.
- **Modules:** Organize related controllers, services, providers, and dependencies into independent functional areas.

This structure reduces coupling between application responsibilities and makes individual components easier to maintain, test, and extend.

### 4.2 Request Processing Flow

A typical API request follows this processing sequence:

1. A client sends an HTTP request to the API.
2. NestJS routes the request to the appropriate controller.
3. Authentication and authorization guards verify access when required.
4. DTO validation checks incoming request data.
5. The controller delegates the operation to the relevant service.
6. The service executes the business logic.
7. TypeORM interacts with PostgreSQL when persistent data is required.
8. The service returns the result to the controller.
9. The API sends the HTTP response to the client.

This separation keeps HTTP handling independent from business rules and database implementation details.

### 4.3 API Versioning

The API uses a global versioned prefix:

`/api/v1`

Versioning provides a structured API namespace and creates a foundation for future API evolution while maintaining compatibility with existing clients.

## 5. Main Application Modules

The backend is divided into functional modules, each responsible for a specific domain.

### 5.1 Authentication Module

Responsible for user authentication and identity verification.

Implemented capabilities include:

- User registration using phone number and password.
- User login.
- JWT-based authentication.
- Access-token validation through the JWT strategy.
- Refresh-token operations.
- Logout and refresh-token revocation.
- Retrieval of the authenticated user's profile.

The authentication design separates identity verification from authorization, allowing access policies to be enforced independently.

### 5.2 Users Module

Responsible for user-related operations and administrative user management.

The module supports administrative operations such as:

- Listing users.
- Filtering user records.
- Managing user status.
- Managing user roles.

### 5.3 Roles and Permissions Modules

These modules provide the authorization foundation of the application.

The system uses two application roles:

- `user`
- `admin`

Permissions provide more granular control over protected operations.

The authorization process integrates:

- Authenticated user identity.
- Assigned roles.
- Permission definitions.
- NestJS guards.
- Protected controller routes and permission metadata.

This approach follows the principle of least privilege: access should be granted according to the permissions required for an operation rather than assuming that every authenticated user has unrestricted access.

### 5.4 Bands Module

Responsible for the entertainment bands catalog.

The module manages:

- Band information and descriptions.
- Band types.
- Performance types.
- Songs.
- Packages.
- Add-ons.
- Band contact information.
- Band media.

It exposes API operations for retrieving and managing band records.

The module also provides media-upload functionality and stores uploaded band files in the application's local uploads directory in the current development environment.

### 5.5 Event Customization Module

Provides structured catalog data used by the event customization experience.

The implemented catalog includes:

- Event types.
- Themes.
- Styles.
- Event performances.

The module exposes endpoints that allow clients to retrieve available customization options and associated performance information.

This catalog-based design separates reusable reference data from the client-side event customization experience.

The current implementation provides lookup and catalog operations. It should not be interpreted as a fully implemented persistent event-draft or timeline-management workflow.

### 5.6 Bookings Module

Responsible for the booking business domain.

Its implemented responsibilities include:

- Booking validation.
- Band and event-type verification.
- Package and add-on validation.
- Song selection validation.
- Pricing calculations.
- Availability-related business rules.
- Booking retrieval and filtering.
- Cancellation and quotation operations.
- Administrative booking management.
- Booking status transitions.

The service layer coordinates the booking process and applies business rules before persistent changes are performed.

Database transactions are used in relevant booking operations to help maintain consistency when multiple related records must be changed together.

### 5.7 Booking Statuses Module

Provides structured booking-status information.

Separating booking statuses into their own domain module helps maintain consistent status definitions and supports the booking lifecycle.

### 5.8 Payments Module

Responsible for payment-related business operations.

Implemented scenarios include:

- Deposit payments.
- Full payments.
- Payment validation.
- Ownership and booking-related checks.
- Payment status validation.
- Transaction rollback scenarios.
- Concurrent payment-related scenarios.

The payment service applies business rules before changing payment records and uses transaction-oriented operations where consistency is required.

## 6. Database Design and Persistence

### 6.1 Database Technology

PostgreSQL is used as the primary relational database.

TypeORM provides the application's object-relational mapping layer and supports:

- Entity definitions.
- Relationships between domain objects.
- Database queries.
- Schema migrations.
- Data seeding.

### 6.2 Relational Data Modeling

The database is organized around the application's main business domains.

The model includes entities related to:

- Users.
- Roles and permissions.
- Bands and band media.
- Songs, packages, and add-ons.
- Event types, themes, styles, and performances.
- Bookings and booking statuses.
- Payments.

Relationships between entities represent the connections required by the business workflows.

The database ERD provides a visual representation of these relationships and the underlying data structure.

### 6.3 Database Migrations

Schema changes are managed through TypeORM migrations rather than relying on uncontrolled manual database modifications.

Migrations provide a versioned and repeatable approach to database schema evolution.

### 6.4 Database Seeders

Seeders initialize required reference and application data, including:

- Roles.
- Permissions.
- Administrator data.
- Event types.
- Booking statuses.
- Event customization catalog data.

Idempotent seeding behavior is tested to reduce the risk of duplicating initial data when seeders are executed more than once.

## 7. API Design and Documentation

The backend exposes RESTful HTTP APIs organized by functional domain.

The API design uses:

- Resource-oriented routes.
- HTTP methods that represent resource operations.
- Versioned API paths.
- DTO-based request validation.
- Structured service and controller responsibilities.
- Authentication and authorization for protected endpoints.

A global NestJS ValidationPipe is configured with:

- `whitelist: true`
- `forbidNonWhitelisted: true`
- `transform: true`

These settings help reject unexpected request properties, prevent unapproved fields from being passed through, and transform incoming values according to DTO definitions.

Swagger / OpenAPI is used to describe the available API operations and their contracts.

The generated API specifications are maintained in:

- `docs/openapi.yaml`
- `docs/openapi.json`

The interactive Swagger documentation is available at:

`/api/docs`

## 8. Security Architecture

Security is implemented across authentication, authorization, request validation, and configuration management.

### 8.1 Authentication

JWT-based authentication is used to identify authenticated users when accessing protected resources.

Refresh-token functionality supports session renewal, while logout and token-revocation operations provide mechanisms for ending authenticated sessions.

### 8.2 Authorization

Authorization is enforced through roles, permissions, and NestJS guards.

The system distinguishes between authenticated identity and access rights, allowing different operations to require different authorization levels.

### 8.3 Input Validation

DTO validation and the global ValidationPipe help ensure that incoming requests follow the expected data structure.

Rejecting non-whitelisted properties reduces the possibility of unintended fields being accepted by application endpoints.

### 8.4 Environment Configuration

Environment-specific values, including database credentials and authentication secrets, are supplied through environment configuration.

Sensitive configuration must not be committed to source control.

## 9. Performance and Observability

The application includes infrastructure and implementation choices intended to support performance and operational visibility.

### 9.1 Redis

Redis is included in the application infrastructure as a supporting in-memory data service.

Its role in the deployed application should be described according to the actual integrations enabled in the codebase; the presence of Redis infrastructure alone does not establish that every API operation is cached.

### 9.2 Database Efficiency

The use of relational modeling, controlled service operations, and transactions supports predictable data access and consistency.

Further query optimization and load testing remain separate activities that require measurement and evidence.

### 9.3 Monitoring

The project includes a Prometheus metrics endpoint:

`/api/v1/metrics`

Prometheus is used to collect application metrics, while Grafana provides dashboards for visualizing monitoring information.

This infrastructure provides a foundation for observing application behavior and identifying operational issues.

## 10. File Upload and Media Handling

The Bands module supports media uploads through a dedicated API endpoint.

In the current development setup, uploaded files are stored locally under:

`uploads/bands`

The API returns media URLs that can be used by clients to reference uploaded files.

For production deployment, a persistent storage solution must be configured to ensure uploaded media remains available across application restarts and deployments.

## 11. Testing Strategy and Quality Assurance

Vitest is used for unit testing, while Supertest supports HTTP-level E2E testing.

The implemented test suite covers important application areas, including:

- Authentication.
- Booking business logic.
- Payments.
- Roles and permissions.
- Users.
- Event types.
- Booking statuses.
- Database seeders.
- Application controller behavior.

### Latest Recorded Test Results

As of December 2, 2026:

| Metric                 | Result |
| ---------------------- | -----: |
| Unit test files passed |     19 |
| Unit tests passed      |    232 |
| Unit tests failed      |      0 |
| Statement coverage     | 90.51% |
| Branch coverage        | 81.17% |
| Function coverage      | 85.81% |
| Line coverage          | 91.50% |
| E2E test files passed  |      1 |
| E2E tests passed       |      1 |

The current E2E test verifies application initialization and the root endpoint response.

Coverage percentages are from the unit-test coverage report and do not represent E2E coverage or guarantee that every application path has been tested.

Detailed testing information is available in:

`docs/testing/README.md`

## 12. Continuous Integration and Deployment

### 12.1 Continuous Integration

GitHub Actions is used to automate the CI workflow.

The workflow is defined in:

`.github/workflows/ci.yml`

It is triggered by:

- Push events targeting `develop`.
- Pull requests targeting `develop`.

The current pipeline performs:

1. Repository checkout.
2. Node.js 22 setup.
3. Dependency installation using `npm ci`.
4. Lint execution.
5. Application build.
6. Unit test execution.

This automation helps detect code-quality, compilation, and unit-test issues before changes are integrated into the target branch.

### 12.2 Continuous Deployment

Automated production deployment has not yet been configured.

The production hosting platform and deployment environment remain subject to the team's infrastructure decision.

The deployment strategy is documented separately in:

`docs/CI-CD.md`

## 13. Development and Maintainability Practices

The project follows engineering practices intended to make the codebase easier to maintain and extend:

- Modular organization by business domain.
- Separation of controllers, services, entities, and DTOs.
- Dependency injection through NestJS.
- Centralized request validation.
- Explicit database migrations.
- Reusable seeders.
- Role and permission-based access control.
- Automated unit and E2E testing.
- API contract documentation through OpenAPI.
- CI automation through GitHub Actions.
- Metrics collection and monitoring infrastructure.

These practices help reduce coupling, improve testability, and provide a structured foundation for future development.

## 14. Current Implementation Scope and Future Improvements

The current implementation provides the core backend capabilities required for band discovery, event customization catalogs, booking operations, payment workflows, authentication, and authorization.

The following areas remain candidates for future implementation or enhancement:

- Production hosting and automated CD deployment.
- Persistent production media storage.
- Expanded E2E coverage across the main API modules.
- Load and stress testing under realistic traffic.
- Further database query profiling and optimization.
- Background job and queue processing if required by future workflows.
- Extended production monitoring and alerting.
- Persistent event customization drafts and timeline workflows if required by the product.

These items are distinguished from the features already implemented to provide an accurate view of the project's current engineering state.

## 15. Conclusion

3alda2a Backend API is built around a modular NestJS architecture with PostgreSQL persistence, TypeORM-based database management, JWT authentication, role and permission-based authorization, RESTful API design, and automated testing.

The project also incorporates engineering infrastructure such as Redis, Prometheus, Grafana, Docker, and GitHub Actions to support development, observability, and continuous integration.

The architecture is organized to separate business domains and technical responsibilities, providing a maintainable foundation for future enhancements and production deployment.
