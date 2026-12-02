# Stage 1: Build shared-auth-lib and catalog-service
FROM eclipse-temurin:17-jdk AS builder
WORKDIR /workspace

# 1. Build và xuất bản shared-auth-lib vào local Maven bên trong container
COPY shared-auth-lib/ shared-auth-lib/
WORKDIR /workspace/shared-auth-lib
RUN --mount=type=cache,target=/root/.gradle \
    chmod +x gradlew && ./gradlew publishToMavenLocal --no-daemon

# 2. Build catalog-service
WORKDIR /workspace
COPY catalog-service/gradle/ catalog-service/gradle/
COPY catalog-service/gradlew catalog-service/build.gradle catalog-service/settings.gradle catalog-service/
WORKDIR /workspace/catalog-service
RUN chmod +x gradlew

COPY catalog-service/src/ src/
RUN --mount=type=cache,target=/root/.gradle \
    ./gradlew bootJar -x test --no-daemon && \
    JAR_FILE=$(find build/libs -maxdepth 1 -name "*.jar" ! -name "*-plain.jar" | head -n 1) && \
    test -n "$JAR_FILE" && cp "$JAR_FILE" /workspace/app.jar

# Stage 2: Minimal Runtime
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app

# Tạo non-root user cho mục đích bảo mật
RUN addgroup -S spring && adduser -S spring -G spring

# Copy duy nhất file bootJar thực thi
COPY --from=builder --chown=spring:spring /workspace/app.jar /app/app.jar
USER spring:spring

EXPOSE 8081
HEALTHCHECK --interval=15s --timeout=5s --start-period=45s --retries=5 \
  CMD wget -qO- http://127.0.0.1:8081/actuator/health >/dev/null 2>&1 || exit 1
ENTRYPOINT ["java", "-XX:+UseContainerSupport", "-XX:MaxRAMPercentage=75.0", "-Djava.security.egd=file:/dev/urandom", "-jar", "/app/app.jar"]
