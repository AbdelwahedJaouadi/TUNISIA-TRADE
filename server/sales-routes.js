import {Router} from "express";
import {z} from "zod";
import {Store,Product,SalesOrder,AuditLog} from "./models.js";
import {CompanySettings,Invoice,InvoiceSequence} from "./commercial-models.js";
import {requireAuth,requireRole} from "./security.js";
const router=Router();
const id=z.string().regex(/^[a-f\d]{24}$/i);
const storeInput=z.object({code:z.string().trim().min(1).max(40),name:z.string().trim().min(2).max(160),contactName:z.string().max(120).optional(),phone:z.string().max(50).optional(),email:z.string().email().or(z.literal("")).optional(),address:z.string().max(250).optional(),city:z.string().max(100).optional(),notes:z.string().max(1000).optional(),active:z.boolean().optional()});
const orderInput=z.object({store:id,notes:z.string().max(2000).optional(),lines:z.array(z.object({product:id,quantity:z.number().finite().positive()})).min(1).max(100)});
const audit=async(actor,action,entity,entityId,details={})=>AuditLog.create({actor:actor._id,action,entity,entityId:String(entityId),details});
const buildLines=async(lines)=>{const ids=[...new Set(lines.map(x=>x.product))];const products=await Product.find({_id:{$in:ids},active:true}).lean();const map=new Map(products.map(p=>[String(p._id),p]));const result=[];for(const line of lines){const p=map.get(line.product);if(!p)throw Object.assign(new Error("Produit introuvable ou inactif"),{status:400});const price=Number(p.salePrice||0);if(price<=0)throw Object.assign(new Error("Prix de vente non configuré pour "+p.name),{status:409});result.push({product:p._id,referenceSnapshot:p.reference,nameSnapshot:p.name,unitSnapshot:p.unit,quantity:line.quantity,unitPriceSnapshot:price,lineTotal:Math.round(line.quantity*price*100)/100});}return result;};
router.use(requireAuth);
router.get("/stores",async(q,s,n)=>{try{s.json(await Store.find({active:true}).sort({name:1}).lean());}catch(e){n(e);}});
router.post("/stores",requireRole("admin"),async(q,s,n)=>{try{const p=storeInput.safeParse(q.body);if(!p.success)return s.status(400).json({error:"Données du magasin invalides"});const d=await Store.create(p.data);await audit(q.user,"create","Store",d._id,{code:d.code,name:d.name});s.status(201).json(d);}catch(e){n(e);}});
router.patch("/stores/:id",requireRole("admin"),async(q,s,n)=>{try{const p=storeInput.partial().safeParse(q.body);if(!p.success)return s.status(400).json({error:"Données du magasin invalides"});const d=await Store.findByIdAndUpdate(q.params.id,p.data,{new:true,runValidators:true});if(!d)return s.status(404).json({error:"Magasin introuvable"});await audit(q.user,"update","Store",d._id,{fields:Object.keys(p.data)});s.json(d);}catch(e){n(e);}});
router.get("/sales-orders",async(q,s,n)=>{try{const filter={deletedAt:null};if(q.user.role==="representative")filter.createdBy=q.user._id;const docs=await SalesOrder.find(filter).sort({createdAt:-1}).populate("store","code name city").populate("createdBy","displayName username email").lean();s.json(docs);}catch(e){n(e);}});
router.get("/sales-orders/:id",async(q,s,n)=>{try{const filter={_id:q.params.id,deletedAt:null};if(q.user.role==="representative")filter.createdBy=q.user._id;const d=await SalesOrder.findOne(filter).populate("store","code name city address phone").populate("createdBy","displayName username email").lean();if(!d)return s.status(404).json({error:"Commande introuvable"});s.json(d);}catch(e){n(e);}});
router.post("/sales-orders",requireRole("admin","representative"),async(q,s,n)=>{try{const p=orderInput.safeParse(q.body);if(!p.success)return s.status(400).json({error:"Commande invalide",details:p.error.flatten()});const store=await Store.findOne({_id:p.data.store,active:true});if(!store)return s.status(400).json({error:"Magasin introuvable ou inactif"});const lines=await buildLines(p.data.lines);const subtotal=Math.round(lines.reduce((sum,x)=>sum+x.lineTotal,0)*100)/100;const stamp=new Date().toISOString().replace(/[-:.TZ]/g,"").slice(0,14);const number="CMD-"+stamp+"-"+Math.random().toString(36).slice(2,5).toUpperCase();const doc=await SalesOrder.create({number,store:store._id,status:"Envoyée",currency:"CAD",lines,subtotal,notes:p.data.notes||"",createdBy:q.user._id});await audit(q.user,"create","SalesOrder",doc._id,{number,store:store.name,subtotal});s.status(201).json(doc);}catch(e){n(e);}});
router.patch("/sales-orders/:id",requireRole("admin","representative"),async(q,s,n)=>{try{const p=orderInput.safeParse(q.body);if(!p.success)return s.status(400).json({error:"Commande invalide"});const filter={_id:q.params.id,deletedAt:null,status:"Envoyée"};if(q.user.role==="representative")filter.createdBy=q.user._id;const doc=await SalesOrder.findOne(filter);if(!doc)return s.status(409).json({error:"Modification impossible : commande non autorisée ou préparation déjà commencée"});const store=await Store.findOne({_id:p.data.store,active:true});if(!store)return s.status(400).json({error:"Magasin introuvable ou inactif"});const before={store:doc.store,lines:doc.lines,notes:doc.notes,subtotal:doc.subtotal};const lines=await buildLines(p.data.lines);doc.store=store._id;doc.lines=lines;doc.notes=p.data.notes||"";doc.subtotal=Math.round(lines.reduce((sum,x)=>sum+x.lineTotal,0)*100)/100;await doc.save();await audit(q.user,"update","SalesOrder",doc._id,{before,after:{store:doc.store,lines:doc.lines,notes:doc.notes,subtotal:doc.subtotal}});s.json(doc);}catch(e){n(e);}});
router.delete("/sales-orders/:id",requireRole("admin","representative"),async(q,s,n)=>{try{const filter={_id:q.params.id,deletedAt:null,status:"Envoyée"};if(q.user.role==="representative")filter.createdBy=q.user._id;const doc=await SalesOrder.findOneAndUpdate(filter,{$set:{deletedAt:new Date(),deletedBy:q.user._id,status:"Annulée"}},{new:true});if(!doc)return s.status(409).json({error:"Suppression impossible : commande non autorisée ou préparation déjà commencée"});await audit(q.user,"soft_delete","SalesOrder",doc._id,{number:doc.number,store:doc.store});s.json({success:true,id:doc.id});}catch(e){n(e);}});
router.patch("/sales-orders/:id/preparation",requireRole("admin"),async(q,s,n)=>{try{
 const p=z.object({lines:z.array(z.object({product:id,quantityPrepared:z.number().finite().min(0)})).min(1).max(100)}).safeParse(q.body);
 if(!p.success)return s.status(400).json({error:"Quantités préparées invalides"});
 const doc=await SalesOrder.findOne({_id:q.params.id,deletedAt:null,status:"En préparation"});
 if(!doc)return s.status(409).json({error:"La commande doit être en préparation pour enregistrer les quantités."});
 if(p.data.lines.length!==doc.lines.length)return s.status(400).json({error:"Toutes les lignes de la commande doivent être renseignées."});
 const submitted=new Map(p.data.lines.map(x=>[x.product,x.quantityPrepared]));
 for(const line of doc.lines){
  const key=String(line.product);
  if(!submitted.has(key))return s.status(400).json({error:"Une ligne de commande est manquante."});
  const qty=submitted.get(key);
  if(qty>line.quantity)return s.status(400).json({error:"La quantité préparée dépasse la quantité commandée pour "+line.nameSnapshot+"."});
  line.quantityPrepared=qty;
 }
 await doc.save();await audit(q.user,"preparation_quantities","SalesOrder",doc._id,{lines:doc.lines.map(l=>({product:l.product,quantityOrdered:l.quantity,quantityPrepared:l.quantityPrepared}))});
 s.json(doc);
}catch(e){n(e);}});
router.post("/sales-orders/:id/status",requireRole("admin"),async(q,s,n)=>{try{
 const next=q.body?.status,allowed={Envoyée:["En préparation","Annulée"],"En préparation":["Prête"],"Prête":["Livrée"]};
 const doc=await SalesOrder.findOne({_id:q.params.id,deletedAt:null});
 if(!doc)return s.status(404).json({error:"Commande introuvable"});
 if(!(allowed[doc.status]||[]).includes(next))return s.status(409).json({error:"Transition de statut non autorisée",current:doc.status,requested:next});
 if(next==="En préparation"){for(const line of doc.lines){if(line.quantityPrepared===null||line.quantityPrepared===undefined)line.quantityPrepared=line.quantity;}await doc.save();}
 let invoice=null;
 if(next==="Prête"){
  if(!doc.lines.length)return s.status(409).json({error:"La commande ne contient aucune ligne."});
  for(const line of doc.lines){if(line.quantityPrepared===null||line.quantityPrepared===undefined)line.quantityPrepared=line.quantity;}
  if(doc.lines.some(l=>Number(l.quantityPrepared)<0||Number(l.quantityPrepared)>Number(l.quantity)))return s.status(409).json({error:"Une quantité préparée ne peut pas être négative ni dépasser la quantité commandée."});
  const prepared=doc.lines.filter(l=>Number(l.quantityPrepared)>0);
  if(!prepared.length)return s.status(409).json({error:"Impossible d’émettre une facture sans quantité préparée."});
  invoice=await Invoice.findOne({salesOrder:doc._id});
  if(!invoice){
   const company=await CompanySettings.findOne({key:"main"}).lean();
   if(!company||!(company.companyName||company.name||company.legalName)||!company.address||!company.city||!company.province||!company.postalCode||(!company.gstNumber&&!company.tpsNumber)||(!company.qstNumber&&!company.tvqNumber))
    return s.status(409).json({error:"Complétez les coordonnées légales et les numéros TPS/TVQ dans Paramètres > Entreprise et fiscalité avant d’émettre une facture."});
   const products=await Product.find({_id:{$in:prepared.map(l=>l.product)}}).select("_id taxCategory gstCategory qstCategory").lean();
   const taxMap=new Map(products.map(p=>[String(p._id),{gst:p.gstCategory&&p.gstCategory!=="À configurer"?p.gstCategory:p.taxCategory,qst:p.qstCategory&&p.qstCategory!=="À configurer"?p.qstCategory:p.taxCategory}]));
   const validGst=["Taxable","Détaxé (0%)","Exonéré"],validQst=[...validGst,"Détaxé temporaire (jusqu’au 14-02-2027)"];
   const unclassified=prepared.filter(l=>!validGst.includes(taxMap.get(String(l.product))?.gst)||!validQst.includes(taxMap.get(String(l.product))?.qst));
   if(unclassified.length)return s.status(409).json({error:"Classification TPS ou TVQ manquante pour : "+unclassified.map(l=>l.nameSnapshot).join(", ")+". Ouvrez Classification fiscale et vérifiez les deux taxes."});
   const lines=prepared.map(l=>({product:l.product,referenceSnapshot:l.referenceSnapshot,nameSnapshot:l.nameSnapshot,unitSnapshot:l.unitSnapshot,quantityOrdered:l.quantity,quantityPrepared:l.quantityPrepared,unitPriceSnapshot:l.unitPriceSnapshot,taxCategory:taxMap.get(String(l.product)).gst,gstCategory:taxMap.get(String(l.product)).gst,qstCategory:taxMap.get(String(l.product)).qst,lineSubtotal:Math.round(Number(l.quantityPrepared)*Number(l.unitPriceSnapshot)*100)/100}));
   const subtotal=Math.round(lines.reduce((a,l)=>a+l.lineSubtotal,0)*100)/100;
   const issueDate=new Date();
   const temporaryQstExpired=issueDate>=new Date("2027-02-15T00:00:00-05:00");
   const gstBase=Math.round(lines.filter(l=>l.gstCategory==="Taxable").reduce((a,l)=>a+l.lineSubtotal,0)*100)/100;
   const qstBase=Math.round(lines.filter(l=>l.qstCategory==="Taxable"||(l.qstCategory==="Détaxé temporaire (jusqu’au 14-02-2027)"&&temporaryQstExpired)).reduce((a,l)=>a+l.lineSubtotal,0)*100)/100;
   const gstRate=Number(company.gstRate??5),qstRate=Number(company.qstRate??9.975);
   const gstTotal=Math.round(gstBase*gstRate)/100,qstTotal=Math.round(qstBase*qstRate)/100;
   const year=new Date().getFullYear(),seq=await InvoiceSequence.findOneAndUpdate({year},{$inc:{value:1}},{new:true,upsert:true,setDefaultsOnInsert:true});
   const invoiceNumber="FAC-"+year+"-"+String(seq.value).padStart(6,"0");
   const store=await Store.findById(doc.store).lean();
   try{invoice=await Invoice.create({invoiceNumber,salesOrder:doc._id,issueDate,status:"Émise",currency:"CAD",storeSnapshot:{code:store?.code||"",name:store?.name||"",contactName:store?.contactName||"",address:store?.address||"",city:store?.city||"",phone:store?.phone||"",email:store?.email||""},companySnapshot:{companyName:company.companyName||company.name||"",legalName:company.legalName||"",logoUrl:company.logoUrl||"",address:company.address,city:company.city,province:company.province,postalCode:company.postalCode,phone:company.phone||"",email:company.email||"",website:company.website||"",gstNumber:company.gstNumber||company.tpsNumber||"",qstNumber:company.qstNumber||company.tvqNumber||""},orderNumberSnapshot:doc.number,notesSnapshot:doc.notes||"",lines,subtotal,gstRate,qstRate,gstTotal,qstTotal,taxTotal:Math.round((gstTotal+qstTotal)*100)/100,total:Math.round((subtotal+gstTotal+qstTotal)*100)/100,createdBy:q.user._id});}
   catch(err){if(err?.code!==11000)throw err;invoice=await Invoice.findOne({salesOrder:doc._id});if(!invoice)throw err;}
  }
 }
 const before=doc.status;doc.status=next;await doc.save();await audit(q.user,"status_change","SalesOrder",doc._id,{before,after:next,invoiceNumber:invoice?.invoiceNumber||null});
 s.json({order:doc,invoice});
}catch(e){n(e);}});
router.get("/stores/:id/sales-orders",async(q,s,n)=>{try{const filter={store:q.params.id,deletedAt:null};if(q.user.role==="representative")filter.createdBy=q.user._id;const docs=await SalesOrder.find(filter).sort({createdAt:-1}).populate("createdBy","displayName username").lean();s.json(docs);}catch(e){n(e);}});
export default router;
