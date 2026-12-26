# Kubernetes Installation Guide

```bash
# Installed pinned/official tools in Codespace
k3d version      # v5.9.0 (k3s v1.35.5-k3s1)
kubectl version  # Client v1.38.0
helm version     # v3.22.2
trivy --version  # 0.77.0

# Create isolated cluster & deploy Helm chart
k3d cluster create zestflow3-dev -p "8080:80@loadbalancer" --agents 0 --wait
k3d image import zestflow3-backend:p11c zestflow3-frontend:p11c -c zestflow3-dev
helm install zestflow3 infrastructure/helm/zestflow3 \
  --namespace zestflow3 --create-namespace \
  -f infrastructure/helm/zestflow3/values-codespaces.yaml \
  --set secrets.postgresPassword=<pw> --set secrets.redisPassword=<pw> \
  --set secrets.jwtSecretKey=<32+chars> --set secrets.adminApiKey=<16+chars>
```
