import { Router } from "express";
import { AuthController } from "../controllers/auth.controller.js";
import { authenticate } from "../middlewares/auth.middleware.js";
import { schemas, validate } from "../middlewares/validate.middleware.js";

const router = Router();

router.post(
  "/register",
  validate(schemas.register, "body"),
  AuthController.register,
);
router.post("/login", validate(schemas.login, "body"), AuthController.login);
router.get("/me", authenticate, AuthController.me);

export default router;
