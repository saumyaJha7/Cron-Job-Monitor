# AWS deployment

This document records the intended AWS deployment direction and the
architecture options available for the Cron Job Monitor application.

## Selected direction

The current plan is to deploy the backend on AWS and use **Amazon ElastiCache
for Redis** for the notification queue.

The backend is a single Bun/Express process that also runs the monitoring
worker and the optional notification worker. The current in-memory monitor
lock is process-local, so the initial deployment should run one backend
instance.

The planned production topology is:

```text
Users / external cron jobs
          |
          v
    Application Load Balancer
          |
          v
    Backend on ECS Fargate
          |
          +--> MongoDB / MongoDB Atlas
          |
          +--> ElastiCache for Redis
          |
          +--> External SMTP provider

Frontend static files
          |
          v
    S3 + CloudFront
```

The frontend can be hosted separately as static files. The backend receives
browser API requests and external heartbeat POST requests.

## Why ElastiCache for Redis

The notification subsystem uses BullMQ, which requires a normal Redis TCP
connection and Redis features including Lua scripts, blocking connections,
sorted sets, and persistence.

ElastiCache is appropriate because it provides:

- A managed Redis service inside the AWS VPC
- TLS and authentication support
- Private endpoints
- Managed backups and maintenance
- Monitoring and capacity control
- A production-ready Redis connection for BullMQ

Redis should be private and reachable only from the backend security group.
It should not have a public endpoint.

## Recommended initial AWS setup

### Backend

Run the backend on **ECS Fargate** behind an Application Load Balancer.

This provides:

- Managed container runtime
- Health checks and automatic replacement
- Environment-variable and secret injection
- Private VPC networking
- A straightforward path to autoscaling later

The ECS task should contain one backend container and one backend process.
The backend image should be built from the repository's backend package.

### Redis

Use **ElastiCache for Redis** with:

- Transit encryption enabled
- Authentication enabled
- A private subnet placement
- A security group that allows port 6379 only from the backend security group
- `noeviction` as the eviction policy
- Persistence enabled where available

For an initial MVP, an ElastiCache Serverless cache is the simplest managed
option. A provisioned Redis cache is preferable when capacity, cost, or
runtime behavior needs more control.

The backend receives a Redis endpoint such as:

```env
REDIS_URL=rediss://default:<encoded-password>@<elasticache-endpoint>:6379
```

The exact URL format depends on the ElastiCache authentication configuration.
Use `rediss://` when TLS is enabled.

### Database

The application currently uses:

- A native MongoDB client for Better Auth
- A Mongoose connection for application models

MongoDB Atlas remains a suitable deployment option because the existing
configuration already uses MongoDB connection URLs and MongoDB-specific
features. The backend and database should use network controls appropriate
for the selected deployment.

### Frontend

Deploy the frontend static build to **S3 + CloudFront**.

Configure the frontend API origin to point to the backend's public HTTPS URL.
The backend's trusted-origin and CORS settings must include the CloudFront
domain or custom frontend domain.

### SMTP

Use **Gmail with a dedicated test account and App Password** for controlled
local development and verification.

For AWS production, use **Amazon SES** with a verified sender domain or email
address. SES is the preferred production provider because it is managed by
AWS, uses regional SMTP endpoints, and integrates with AWS secrets and
operational tooling.

The two environments should use separate credentials:

- Local testing: a dedicated Gmail account with 2-Step Verification and an
  App Password
- AWS production: Amazon SES SMTP credentials

Do not use a personal Gmail password or reuse production credentials for
local testing.

The backend must receive:

- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_SECURE`
- `SMTP_REQUIRE_TLS`
- `SMTP_USER`
- `SMTP_PASS`
- `SMTP_FROM`

The SMTP password and Redis authentication token should be stored in AWS
Secrets Manager or ECS task secrets, not committed to the repository.

### SMTP provider decision

The selected SMTP strategy is:

| Environment | Provider | Authentication |
|---|---|---|
| Local verification | Gmail | Dedicated test account with App Password |
| AWS production | Amazon SES | SES SMTP username and password |

For local testing, the expected Gmail settings are:

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_REQUIRE_TLS=true
SMTP_USER=<dedicated-test-account@gmail.com>
SMTP_PASS=<gmail-app-password>
SMTP_FROM=<dedicated-test-account@gmail.com>
```

The Gmail App Password is generated from the dedicated account's Google
Account security settings after enabling 2-Step Verification. It is not the
account's normal password.

For AWS production, the expected SES settings are:

```env
SMTP_HOST=email-smtp.<aws-region>.amazonaws.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_REQUIRE_TLS=true
SMTP_USER=<ses-smtp-username>
SMTP_PASS=<ses-smtp-password>
SMTP_FROM=<verified-sender@your-domain.com>
```

The sender domain or sender email must be verified in the selected AWS region.
SES begins in sandbox mode, which permits sending only to verified recipient
addresses. Production access must be requested before general users can receive
notifications.

SES SMTP credentials are separate from AWS IAM access keys. Store the SES
SMTP username and password in AWS Secrets Manager and inject them into the ECS
task.

## Alternative AWS architectures

### EC2 with a systemd service

Run the Bun backend directly on an EC2 instance and manage it with systemd.
Use an Application Load Balancer if multiple backend instances or zero-downtime
replacement are needed.

Advantages:

- Simple to understand
- Full control over the operating system
- Lower abstraction than ECS

Trade-offs:

- Manual patching and instance maintenance
- More operational work for deployment and rollback
- The application still requires one backend process for the current lock

### Elastic Beanstalk

Deploy the backend as a Beanstalk application and place Redis in ElastiCache.

Advantages:

- Managed application deployment
- Built-in environment health and replacement
- Familiar deployment workflow

Trade-offs:

- Less control than ECS or EC2
- The application runtime and deployment packaging must match Beanstalk
- A platform-specific deployment setup is required

### ECS with multiple backend tasks

Multiple ECS tasks can be used for availability, but the current design cannot
use multiple backend instances safely for monitoring writes.

The monitor lock is an in-memory map inside one process. It does not coordinate
writers across different processes or containers. Running multiple backend
tasks could allow concurrent monitor transitions and inconsistent incident
state.

Before using multiple backend tasks, the lock must be moved to a shared
distributed coordination mechanism, or the monitoring worker must be isolated
to a single process.

### AWS Lambda

AWS Lambda is not a natural fit for the current backend architecture.

The backend relies on:

- A long-running Express server
- Recursive `setTimeout` monitoring scans
- A process-local lock
- Graceful process shutdown
- A persistent notification worker

Lambda would require a significant refactor, including a separate scheduled
monitoring entry point and a separate notification consumer. It is not the
recommended initial deployment option.

### Separate notification worker

The current notification producer and consumer run in the same backend
process. This is acceptable for the initial deployment, but it can later be
split into:

- A monitoring/backend service
- A separate notification worker service

The worker would still use the same Redis queue and SMTP provider. This
separation would allow independent scaling and isolates slow SMTP operations
from API traffic.

The current queue construction starts both producer and consumer roles
together, so splitting it requires a code change.

## Environment configuration

The backend should receive the following production settings through ECS task
configuration or AWS Secrets Manager:

```env
NOTIFICATIONS_ENABLED=true
REDIS_URL=rediss://default:<encoded-password>@<elasticache-endpoint>:6379

SMTP_HOST=<smtp-host>
SMTP_PORT=587
SMTP_SECURE=false
SMTP_REQUIRE_TLS=true
SMTP_USER=<smtp-user>
SMTP_PASS=<smtp-password>
SMTP_FROM=<authorized-sender>

FRONTEND_URL=https://<frontend-domain>
```

The existing MongoDB, Better Auth, OAuth, trusted-origin, and public backend
URL settings remain required.

The notification configuration is validated at startup. Invalid enabled
configuration logs a degraded notification state while the monitoring API
remains available.

## Deployment constraints

- Run one backend instance initially because the monitor lock is process-local.
- Keep Redis private and authenticated.
- Use TLS for production Redis connections.
- Use a dedicated test mailbox and disposable Redis data before production.
- Keep SMTP credentials and Redis passwords out of source control.
- Keep the frontend and backend domains in the trusted-origin configuration.
- Monitor Redis memory, disk, oldest waiting job age, failure count, and
  connection errors.
- Test shutdown behavior because the backend allows up to 25 seconds for
  notification draining and 40 seconds for the overall process deadline.

## Recommended first production deployment

For the current codebase, the most direct AWS deployment is:

1. Build and publish the backend container image to Amazon ECR.
2. Create an ECS Fargate service with one task and an Application Load Balancer.
3. Create an ElastiCache for Redis cache in the same VPC.
4. Allow Redis access only from the backend task security group.
5. Store Redis and SMTP secrets in AWS Secrets Manager.
6. Inject the environment variables into the ECS task.
7. Deploy the frontend to S3 + CloudFront.
8. Configure DNS and HTTPS certificates.
9. Verify the backend health endpoint, heartbeat ingestion, Redis queue
   connection, and controlled SMTP delivery.

This topology preserves the current one-process architecture while moving Redis
from the local Docker Compose setup to a managed AWS service.
