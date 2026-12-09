import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import {User} from "./models.js";
export const hashPassword=password=>bcrypt.hash(password,12);
export const verifyPassword=(password,hash)=>bcrypt.compare(password,hash);
export function createToken(user){if(!process.env.JWT_SECRET||process.env.JWT_SECRET.length<32)throw Error("JWT_SECRET must contain at least 32 characters");return jwt.sign({sub:user.id,role:user.role},process.env.JWT_SECRET,{expiresIn:"8h",issuer:"tunisia-trade-api",audience:"tunisia-trade"});}
export async function requireAuth(req,res,next){try{const h=req.headers.authorization||"",token=h.startsWith("Bearer ")?h.slice(7):"";if(!token)return res.status(401).json({error:"Authentication required"});const p=jwt.verify(token,process.env.JWT_SECRET,{issuer:"tunisia-trade-api",audience:"tunisia-trade"});const user=await User.findById(p.sub);if(!user||!user.active)return res.status(401).json({error:"Invalid session"});req.user=user;next();}catch{return res.status(401).json({error:"Invalid or expired session"});}}
export const requireRole=(...roles)=>(req,res,next)=>{if(!req.user||!roles.includes(req.user.role))return res.status(403).json({error:"Insufficient permissions"});next();};
