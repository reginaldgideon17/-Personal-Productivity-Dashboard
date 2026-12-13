import { Router } from "express";
import { login } from "../controllers/auth.controller.js";
import { forgotPassword, resetPassword } from "../controllers/passwordReset.controller.js";
import { resendSignupCode, startSignup, verifySignup } from "../controllers/signup.controller.js";

const router = Router()

// Sign-up now needs an email code. The old /register route is gone on purpose,
// otherwise anyone could skip the email check by calling it directly.
router.post('/signup/start', startSignup)
router.post('/signup/resend', resendSignupCode)
router.post('/signup/verify', verifySignup)
router.post('/login',login)
router.post('/forgot-password', forgotPassword)
router.post('/reset-password', resetPassword)
export default router