import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { allowedOrigins } from "./core/cors.config";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.enableCors({
    origin: allowedOrigins(process.env.CORS_ORIGINS),
    credentials: false,
    allowedHeaders: ["Content-Type", "Authorization"],
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  });

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
