FROM mcr.microsoft.com/devcontainers/python:1-3.12-bookworm

# Remove stale Yarn APT repo whose expired GPG key breaks devcontainer feature apt-get update
RUN rm -f /etc/apt/sources.list.d/yarn.list \
    && apt-get update \
    && apt-get install -y --no-install-recommends postgresql-client \
    && rm -rf /var/lib/apt/lists/*
