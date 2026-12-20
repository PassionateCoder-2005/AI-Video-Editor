import config from "../config/config.js";

const baseCookieOptions = {
  httpOnly: config.COOKIE_HTTP_ONLY,
  secure: config.COOKIE_SECURE,
  sameSite: config.COOKIE_SAME_SITE,
  path: "/",
};

export const setAuthCookie = (res, token) => {
  res.cookie(config.COOKIE_NAME, token, {
    ...baseCookieOptions,
    maxAge: config.COOKIE_MAX_AGE,
  });
};

export const clearAuthCookie = (res) => {
  res.clearCookie(config.COOKIE_NAME, baseCookieOptions);
};