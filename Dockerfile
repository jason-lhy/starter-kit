# syntax=docker/dockerfile:1.7

FROM node:24-bookworm-slim AS web
WORKDIR /src
COPY app.config.json ./
COPY web/package.json web/package-lock.json web/
RUN npm --prefix web ci --ignore-scripts
COPY web/ web/
RUN npm --prefix web run build

FROM golang:1.26.12-bookworm AS server
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY cmd/ cmd/
COPY internal/ internal/
COPY web/embed.go web/
COPY --from=web /src/web/dist/ web/dist/
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/app ./cmd/app
RUN install -d -o 65532 -g 65532 /rootfs/data /rootfs/backups

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=server /out/app /usr/local/bin/app
COPY --from=server /rootfs /
ENV APP_ADDRESS=0.0.0.0:8080 APP_DATA_DIR=/data APP_BACKUP_DIR=/backups
VOLUME ["/data", "/backups"]
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD ["/usr/local/bin/app", "healthcheck"]
ENTRYPOINT ["/usr/local/bin/app"]
CMD ["serve"]
