import jwt from 'jsonwebtoken';
import config from '../config/config.js';
import tokenModel from '../models/token.models.js';
export const generateToken = async(user) => {
    const payload = {
        id: user.id,
        email: user.email,
        role: user.role,
    };
    const token = jwt.sign(payload, config.JWT_SECRET, {
        expiresIn: config.JWT_EXPIRES_IN,
    });
    return token;
};
