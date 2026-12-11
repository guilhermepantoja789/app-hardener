FROM golang:1.24-alpine AS builder

WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -o /servidor ./cmd/servidor

FROM alpine:3.21

WORKDIR /app
RUN apk add --no-cache ca-certificates
COPY --from=builder /servidor /app/servidor

ENV PORTA=8080
ENV CAMINHO_BANCO=/data/app_hardener.db
ENV ORIGEM_CORS=http://localhost:3000

EXPOSE 8080
CMD ["/app/servidor"]
