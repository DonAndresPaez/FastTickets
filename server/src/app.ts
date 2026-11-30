import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import { env } from "./config/env";
import { healthRouter } from "./routes/health.routes";
import { authRouter } from "./routes/auth.routes";
import { raceRouter } from "./routes/races.routes";
import { cartRouter } from "./routes/cart.routes";
import { checkoutRouter } from "./routes/checkout.routes";
import { ordersRouter } from "./routes/orders.routes";
import { favoritesRouter } from "./routes/favorites.routes";
import { adminRouter } from "./routes/admin.routes";

export function createApp(): express.Express {
  const app = express();

  app.use(cors({ origin: env.clientOrigin }));
  app.use(express.json());
  app.use(cookieParser()); // fills req.cookies, needed by requireAuth

  // add each subsystem's routes here, e.g. app.use("/api/auth", authRouter);
  app.use("/api/health", healthRouter);
  app.use("/api/auth", authRouter);
  app.use("/api/races", raceRouter);
  app.use("/api/cart", cartRouter);
  app.use("/api/checkout", checkoutRouter);
  app.use("/api/orders", ordersRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api/favorites", favoritesRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  // log the real error but don't send the details to the client
  const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    console.error("[server] Unhandled error:", err);
    res.status(500).json({ error: "Internal server error" });
  };
  app.use(errorHandler);

  return app;
}
