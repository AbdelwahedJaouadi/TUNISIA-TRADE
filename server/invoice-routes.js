import {Router} from "express";
import {Invoice} from "./commercial-models.js";
import {requireAuth,requireRole} from "./security.js";
const router=Router();
router.use(requireAuth,requireRole("admin"));
router.get("/invoices",async(q,s,n)=>{try{s.json(await Invoice.find({}).sort({issueDate:-1}).lean());}catch(e){n(e);}});
router.get("/invoices/:id",async(q,s,n)=>{try{const d=await Invoice.findById(q.params.id).lean();if(!d)return s.status(404).json({error:"Facture introuvable"});s.json(d);}catch(e){n(e);}});
export default router;
