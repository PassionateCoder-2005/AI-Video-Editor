import {Router} from "express";
import { registerUser, loginUser, logoutUser,getCurrentUser } from "../controllers/auth.controller.js";
import { loginValidationRules, registerValidationRules} from "../validators/auth.validator.js";
import { authMiddleware } from "../middleware/auth.middleware.js";

const authRouter = Router();

authRouter.post("/register",registerValidationRules, registerUser);
authRouter.post("/login",loginValidationRules, loginUser);
authRouter.post("/logout",authMiddleware, logoutUser);
authRouter.get("/me",authMiddleware, getCurrentUser);
export default authRouter;