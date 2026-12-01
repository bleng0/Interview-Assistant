param(
  [Parameter(Mandatory)] [string]$Bucket,
  [Parameter(Mandatory)] [string]$DistributionId
)
$ErrorActionPreference = "Stop"
Push-Location frontend
npm ci
npm run build
Pop-Location
aws s3 sync frontend/dist "s3://$Bucket" --delete --exclude index.html --cache-control "public,max-age=31536000,immutable"
aws s3 cp frontend/dist/index.html "s3://$Bucket/index.html" --cache-control "no-cache"
aws cloudfront create-invalidation --distribution-id $DistributionId --paths "/index.html"
