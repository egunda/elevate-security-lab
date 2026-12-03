# Multi-stage build for Legacy Java Ledger Engine
FROM maven:3.9.6-eclipse-temurin-17 AS builder
WORKDIR /build

COPY pom.xml .
# Cache dependencies
RUN mvn dependency:go-offline -B || true

COPY src ./src
RUN mvn clean package -DskipTests -B

# Runtime Image
FROM eclipse-temurin:17-jre-jammy
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*

COPY --from=builder /build/target/legacy-ledger-engine-1.8.0-RELEASE.jar app.jar

EXPOSE 8080

CMD ["java", "-jar", "app.jar"]
