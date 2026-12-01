# MAIDA AWS Deployment Guide

Minimal, cost-capped AWS deployment for **MAIDA (AI Interview Assistant)** on `bleng0/Interview-Assistant` (branch `aws-deploy`).

## Architecture

```text
Browser ──HTTPS──► CloudFront (*.cloudfront.net)
                    ├─ default (*) → Private S3 bucket (OAC + SPA rewrite)
                    └─ /api/*      → EC2 t3.small (ap-southeast-2, Elastic IP) :8000
                                       └─► Supabase (Auth/DB/Storage) + Gemini 2.5 Flash
```

- **Region:** `ap-southeast-2` (Sydney). Note: `ap-south-1` is blocked by the AWS Free Plan project's Service Control Policy (`p-2nwcmmpg`), so `ap-southeast-2` is used.
- **Actual deployed stack:**
  - Frontend: React 18 + Vite + TypeScript; browser-side video analysis (`face-api.js`, never uploaded) and Web Speech API live transcript.
  - Backend: FastAPI + Uvicorn (1 worker) with Faster-Whisper (`base`, `int8` CPU), `sentence-transformers` (`all-MiniLM-L6-v2`), LanguageTool (`default-jre-headless`), `librosa`, and Gemini 2.5 Flash.
  - Database / Auth / Storage: Supabase (unchanged).

## Credit Budget & Guardrails

- **Credits:** US\$119.98 remaining (expires Apr 27, 2027).
- **Budget:** `maida-demo` (\$10/month, `IncludeCredit: false`) with email alerts at **\$3 actual**, **\$5 actual**, and **100% (\$10) forecasted**.
- **Tagging:** Every resource tagged `project=maida`.
- **Forbidden without explicit approval:** instances larger than `t3.small`, GPUs, ALB/NLB, NAT Gateway, RDS/Aurora, Bedrock, Marketplace AMIs, extra Elastic IPs.

## Local Docker Build & Test (\$0)

```powershell
# Run backend unit tests
Push-Location backend
..\venv312\Scripts\pytest.exe app/tests -q
Pop-Location

# Build & test container locally
docker build -f backend/Dockerfile -t maida-backend .
docker run --rm -p 8000:8000 --env-file backend/.env maida-backend
curl.exe -s http://localhost:8000/api/v1/health
```

## EC2 Backend (Phase 2)

- Launch 1× `t3.small` (Ubuntu 24.04, 20 GB `gp3`, `CpuCredits=standard`, IMDSv2 `HttpTokens=required`, `deploy/ec2-user-data.sh`, IAM role for SSM + CloudWatch, SG port `8000` restricted to CloudFront managed prefix list).
- Allocate & associate 1× Elastic IP.
- Create EventBridge Scheduler `maida-nightly-stop` (23:30 IST daily).
- Connect via `aws ssm start-session --target <IID> --region ap-southeast-2`, write `/opt/maida/backend.env` (`chmod 600`), and start the container:
  ```bash
  sudo docker run -d --name maida --restart unless-stopped \
    --env-file /opt/maida/backend.env -p 8000:8000 \
    --log-driver awslogs --log-opt awslogs-region=ap-southeast-2 \
    --log-opt awslogs-group=/maida/backend --log-opt awslogs-create-group=true \
    maida-backend
  ```

## Frontend Deploy (Phase 3)

```powershell
.\deploy\deploy-frontend.ps1 -Bucket <bucket-name> -DistributionId <dist-id>
```

## Between Demos (Stop / Start)

```powershell
aws ec2 stop-instances --region ap-southeast-2 --instance-ids <IID>
aws ec2 start-instances --region ap-southeast-2 --instance-ids <IID>
```

## Teardown (After Evaluation)

1. Disable and delete CloudFront distribution, function (`maida-spa-rewrite`), and OAC.
2. Empty and delete S3 bucket (`aws s3 rb s3://<bucket> --force`).
3. Terminate EC2 instance, **release the Elastic IP**, and verify no leftover EBS volumes.
4. Delete EventBridge schedule + role, security group, EC2 instance profile + role, CloudWatch log group + alarms, SNS topic, and budget.

## Spend Log

| Phase | Notes | Estimated Spend |
|---|---|---|
| Phase 0 | Account setup, CLI login, `maida-demo` budget | \$0.00 |
| Phase 1 | Local Dockerisation & tests on `aws-deploy` | \$0.00 |
