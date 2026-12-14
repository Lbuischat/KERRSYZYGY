import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { ConfigService } from "@nestjs/config";
import { testMode } from "./core/test-environment";
import { allowedOrigins } from "./core/cors.config";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const isolated = testMode(app.get(ConfigService));
  app.enableCors({
    origin: isolated ? ["http://localhost:4200", "http://127.0.0.1:4200"] : allowedOrigins(process.env.CORS_ORIGINS),
    credentials: false,
    allowedHeaders: ["Content-Type", "Authorization"],
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  });

  if (isolated) await app.listen(3000, "127.0.0.1");
  else await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
