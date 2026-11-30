FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /workspace

COPY pom.xml .
COPY src ./src
RUN mvn -B -DskipTests package

FROM eclipse-temurin:21-jre
WORKDIR /app
RUN mkdir -p /data/images && chown -R 10001:10001 /app /data
COPY --from=build --chown=10001:10001 /workspace/target/edison-backend-*.jar app.jar
USER 10001:10001
EXPOSE 10000
ENV IMAGES_DIR=/data/images
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
