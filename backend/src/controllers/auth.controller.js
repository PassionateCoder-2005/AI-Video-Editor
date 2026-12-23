import userModel from "../models/user.models.js";
import { generateToken } from "../utils/tokenGenrate.js";
import { setAuthCookie , clearAuthCookie} from "../utils/cookieSetRemove.js";
import tokenModel from "../models/token.models.js";
import config from "../config/config.js";

export const registerUser = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;

    const existingUser = await userModel.findOne({ email });
    if (existingUser) {
      const err = new Error("User already exists");
      err.statusCode = 409;
      return next(err);
    }

    const newUser = await userModel.create({ name, email, password });
    const token = await generateToken(newUser);
    setAuthCookie(res, token);

    res.status(201).json({
      success: true,
      message: "User registered successfully",
      data: {
        user: {
          id: newUser._id,
          name: newUser.name,
          email: newUser.email,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await userModel.findOne({ email }).select("+password");
    const isMatch = user && (await user.comparePassword(password));

    if (!isMatch) {
      const err = new Error("Invalid credentials");
      err.statusCode = 401;
      return next(err);
    }

    const token = await generateToken(user);
    setAuthCookie(res, token);

    res.status(200).json({
      success: true,
      message: "User logged in successfully",
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const logoutUser = async (req, res) => {
  const token = req.cookies[config.COOKIE_NAME];
  if (!token) {
    const err = new Error("No token found");
    err.statusCode = 400;
    return res.status(err.statusCode).json({ success: false, message: err.message });
  }
  const user = req.user;
  if (!user) {
    const err = new Error("User not found");
    err.statusCode = 404;
    return res.status(err.statusCode).json({ success: false, message: err.message });
  }
    await tokenModel.create({ token, userId: user.id });

  clearAuthCookie(res);
  
  res.status(200).json({ success: true, message: "User logged out successfully" });
};

export const getCurrentUser = async (req, res) => {
  const user = req.user;
  if(!user) {
    const err = new Error("User not found");
    err.statusCode = 404;
    return res.status(err.statusCode).json({ success: false, message: err.message });
  }
  res.status(200).json({
    success: true,
    data: {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    },
  });
};