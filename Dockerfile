# ==========================================
# Author:         Quach Dac Duc Manh
# Email:          quachdacducmanhk16@siu.edu.vn
# Phone:          +84 396 677 325
# -----------------------------------
# Created:        2026-12-25
# LastEditTime:   2026-12-25
# Version:        1.0
# Status:         New
# ==========================================

FROM node:22-alpine AS deps
WORKDIR /app
RUN npm install -g pnpm@10.34.7

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

FROM node:22-alpine AS build
WORKDIR /app
RUN npm install -g pnpm@10.34.7

ARG VITE_API_ENDPOINT=https://admin.newskyvista.vn
ARG VITE_SITE_URL=https://admin.newskyvista.vn
ARG VITE_IMAGE_ENDPOINT=https://admin.newskyvista.vn
ARG VITE_ONESIGNAL_APP_ID=

ENV VITE_API_ENDPOINT=${VITE_API_ENDPOINT} \
    VITE_SITE_URL=${VITE_SITE_URL} \
    VITE_IMAGE_ENDPOINT=${VITE_IMAGE_ENDPOINT} \
    VITE_ONESIGNAL_APP_ID=${VITE_ONESIGNAL_APP_ID}

COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm run build

FROM nginx:stable-alpine AS runtime
ENV TZ=Asia/Ho_Chi_Minh

COPY cicd/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -qO- http://127.0.0.1/healthz >/dev/null || exit 1

CMD ["nginx", "-g", "daemon off;"]
