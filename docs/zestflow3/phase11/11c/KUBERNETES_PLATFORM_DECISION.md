# Kubernetes Platform Decision

- **Evaluated:** `k3d` (K3s in Docker) vs `kind` (Kubernetes in Docker).
- **Selected:** **`k3d v5.9.0`** (`k3s v1.35.5-k3s1`) single-node cluster (`--agents 0`) because it includes built-in Traefik Ingress, `local-path` StorageClass, and lower memory footprint (~500 MiB) suitable for the 2-vCPU / 7.8 GiB Codespace.
