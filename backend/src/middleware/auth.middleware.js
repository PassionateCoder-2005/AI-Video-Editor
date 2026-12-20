import jwt from "jsonwebtoken";
import config from "../config/config.js";
import tokenModel from "../models/token.models.js";
export const authMiddleware = async(req, res, next) => {
    const token=req.cookies[config.COOKIE_NAME];
    if(!token){
        console.log("No token found in cookies");
        return res.status(401).json({message:"Unauthorized"});
    }
    const isBlacklisted=await tokenModel.findOne({token});
    if(isBlacklisted){
        console.log("Token is blacklisted");
        return res.status(401).json({message:"Unauthorized"});
    }
    const decoded=jwt.verify(token,config.JWT_SECRET);
    if(!decoded){
        return res.status(401).json({message:"Unauthorized"});
    }
    req.user=decoded;
    next();
}