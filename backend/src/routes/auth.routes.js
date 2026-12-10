import { Router } from "express";

export function createAuthRouter({ authController, authenticate, loginRateLimiter, registerRateLimiter }) {
  const router = Router();

  router.post("/register", registerRateLimiter, authController.register);
  router.post("/login", loginRateLimiter, authController.login);
  router.get("/me", authenticate, authController.me);
  router.post("/logout", authenticate, authController.logout);

  return router;
}

export default createAuthRouter;
