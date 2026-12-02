# Performance Optimization Report
## Project:  3alda2a

## 1. Overview

This document describes the performance optimizations implemented in the
3alda2a backend API and the load testing performed to evaluate the
Bands endpoint under concurrent requests.

The optimization work focused on:

- Redis caching for frequently accessed event customization data.
- Reducing JavaScript processing complexity when grouping styles by theme.
- Optimizing TypeORM relation loading for the Bands endpoint.
- Measuring API response times and reliability using k6.

## 2. Redis Cache-Aside Strategy

### Implementation

Redis caching was implemented in the EventCustomizationService using
a Cache-Aside strategy.

The following data is cached:

| Data | Cache Key | TTL |
|---|---|---|
| Themes | event-customization:themes | 300 seconds |
| Performances by style | event-customization:style:{styleId}:performances | 300 seconds |
| All performances | event-customization:performances | 300 seconds |

### How it works

1. The service checks Redis for the requested data.
2. If the data exists, it is returned from the cache.
3. If the data is missing, the service retrieves it from PostgreSQL.
4. The retrieved result is stored in Redis with a 300-second TTL.
5. Subsequent requests can reuse the cached result.

### Benefits

- Reduces repeated database reads for frequently requested data.
- Reduces database workload.
- Improves response time for repeated requests.
- Uses TTL to limit how long cached data remains available.

The current implementation relies on TTL expiration rather than explicit
cache invalidation when database records change.

## 3. JavaScript Processing Optimization

### Problem

The original implementation grouped styles under their themes using
a nested filtering approach:

- Iterate over every theme.
- Filter the complete styles collection for each theme.

This results in O(T × S) time complexity, where T is the number of themes
and S is the number of styles.

### Optimization

The implementation was changed to use a JavaScript Map.

Styles are grouped by theme ID in one pass, then associated with their
corresponding themes.

### Complexity

| Implementation | Time Complexity |
|---|---|
| Repeated filtering | O(T × S) |
| Map-based grouping | O(T + S) |

### Benefits

- Avoids repeatedly scanning the styles collection.
- Improves scalability as the number of themes and styles increases.
- Preserves the expected response structure.

## 4. TypeORM Relation Loading Optimization

### Endpoint

GET /api/v1/bands

The endpoint returns bands together with their related data:

- Media
- Songs
- Packages
- Addons
- Contacts
- Performance types

### Implementation

The repository query uses:

relationLoadStrategy: 'query'

This instructs TypeORM to load relations using separate queries rather
than relying on one large joined query.

### Observed SQL behavior

During local SQL logging, the relation loading strategy produced:

- 1 authentication query.
- 1 base Bands query.
- 11 additional relation-loading and relation-mapping queries.

Total observed SELECT statements: 13.

The relation queries used batched loading for the returned bands rather
than issuing a separate query for every individual band.

### Benefits and trade-offs

- Avoids building one potentially large joined result across multiple
  one-to-many relations.
- Separates relation loading into more manageable queries.
- The observed single-request response time improved in the local
  measurements.

This strategy increases the number of SQL statements, so it should not
be considered universally faster. Its effectiveness depends on the
database, data volume, indexes, and relation structure.

## 5. Load Testing with k6

### Test environment

- Tool: k6 v2.3.0
- Target: GET /api/v1/bands
- Environment: Local development server
- Authentication: Admin JWT access token
- Test duration: 30 seconds per scenario
- Virtual users: 10, 25, 50, and 100
- Request interval: 1-second sleep after each request

### Acceptance thresholds

The following thresholds were configured:

| Metric | Threshold |
|---|---|
| HTTP request failure rate | Less than 1% |
| HTTP response duration P95 | Less than 1000 ms |

Every request was also checked for HTTP status 200.

### Results

| Metric | 10 VUs | 25 VUs | 50 VUs | 100 VUs |
|---|---:|---:|---:|---:|
| Total requests | 290 | 725 | 1450 | 2914 |
| Requests/sec | 9.58 | 23.88 | 47.46 | 93.99 |
| Average response | 41.58 ms | 43.65 ms | 48.24 ms | 43.88 ms |
| Median response | 41.07 ms | 35.37 ms | 35.80 ms | 22.12 ms |
| P90 | 61.53 ms | 88.83 ms | 83.61 ms | 58.59 ms |
| P95 | 65.26 ms | 98.90 ms | 101.52 ms | 87.14 ms |
| Maximum response | 115.89 ms | 162.29 ms | 428.06 ms | 817.41 ms |
| Failed requests | 0 | 0 | 0 | 0 |

### Results analysis

All four load test scenarios passed the configured thresholds.

Key observations:

- All requests returned HTTP 200.
- No failed HTTP requests were recorded.
- The API handled up to 100 configured virtual users during the
  30-second test.
- The highest observed throughput was approximately 93.99 requests
  per second.
- Average response time remained below 50 ms in all four scenarios.
- P95 remained below 102 ms in all four scenarios.
- The maximum response time increased to 817.41 ms in the 100-VU
  scenario, indicating that occasional slower responses can occur
  under higher load.

The results indicate stable behavior for this endpoint under the
tested local workload.

## 6. Additional Response-Time Observation

Before and after changing the Bands relation loading strategy,
individual local requests were measured.

| Measurement | Response Time |
|---|---:|
| Before relation loading change | 121.86 ms |
| After relation loading change | 47.67 ms |

Three subsequent requests after the change returned:

- 29.51 ms
- 17.20 ms
- 13.49 ms

These are individual local observations, not a controlled benchmark.
They should not be interpreted as a guaranteed percentage improvement
or as a direct comparison with the k6 load tests.

## 7. Limitations

The results must be interpreted within the scope of the test environment.

- Tests were executed against a local development server.
- The load tests covered the Bands GET endpoint only.
- Each scenario lasted 30 seconds.
- The tests used a fixed number of virtual users rather than a gradual
  ramp-up profile.
- The script includes a one-second sleep between iterations.
- CPU, memory, PostgreSQL resource usage, and Redis resource usage
  were not independently profiled during these tests.
- Results may differ in a production environment with different
  infrastructure, network latency, database size, and traffic patterns.

Therefore, these results do not establish production capacity or a
maximum supported number of real users.

## 8. Conclusion

The implemented optimizations address database access patterns,
repeated data retrieval, and application-level processing complexity.

The k6 tests demonstrated that the Bands endpoint successfully handled
the tested workloads of 10, 25, 50, and 100 virtual users, with no
failed requests and P95 response times below the configured 1000 ms
threshold.

The results provide a measurable baseline for future performance
monitoring and optimization of the 3alda2a backend.
