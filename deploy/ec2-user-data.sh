#!/bin/bash
# EC2 user data for MAIDA backend (Ubuntu 24.04). Runs once at first boot.
set -euxo pipefail
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
apt-get update && apt-get install -y docker.io git
systemctl enable --now docker
mkdir -p /opt/maida && cd /opt/maida
git clone --branch aws-deploy --depth 1 https://github.com/bleng0/Interview-Assistant.git app
docker build -f app/backend/Dockerfile -t maida-backend app
# Container is started manually after the user writes /opt/maida/backend.env
