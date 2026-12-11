import {Router} from "express";
import {z} from "zod";
import {User,Product,Supplier,SupplierProduct,AuditLog} from "./models.js";
import {CompanySettings} from "./commercial-models.js";
import {createToken,hashPassword,verifyPassword,requireAuth,requireRole} from "./security.js";
const router=Router(),email=z.string().email().max(254),pass=z.string().min(12).max(128);
const product=z.object({salePrice:z.number().finite().min(0).optional(),reference:z.string().trim().min(1).max(60),name:z.string().trim().min(1).max(180),barcode:z.string().max(80).optional(),category:z.string().trim().min(1).max(100),brand:z.string().max(100).optional(),imageUrl:z.string().url().max(1000).or(z.literal("")).optional(),unit:z.string().trim().min(1).max(40),packageContent:z.string().max(100).optional(),originCountry:z.enum(["Tunisie","Maroc","Algérie","Autre"]).optional(),availability:z.enum(["Disponible","Épuisé","À vérifier"]).optional(),taxCategory:z.enum(["À configurer","Taxable","Détaxé (0%)","Exonéré"]).optional(),gstCategory:z.enum(["À configurer","Taxable","Détaxé (0%)","Exonéré"]).optional(),qstCategory:z.enum(["À configurer","Taxable","Détaxé (0%)","Exonéré","Détaxé temporaire (jusqu’au 14-02-2027)"]).optional(),sourceUrl:z.string().url().max(1000).or(z.literal("")).optional(),priceCheckedAt:z.string().datetime().optional(),active:z.boolean().optional()});
const supplier=z.object({code:z.string().trim().min(1).max(60),name:z.string().trim().min(1).max(180),contactName:z.string().max(120).optional(),email:z.string().email().max(254).or(z.literal("")).optional(),phone:z.string().max(50).optional(),address:z.string().max(250).optional(),city:z.string().max(100).optional(),country:z.string().max(100).optional(),paymentTerms:z.string().max(150).optional(),active:z.boolean().optional()});
const pricing=z.object({supplier:z.string().regex(/^[a-f\d]{24}$/i),product:z.string().regex(/^[a-f\d]{24}$/i),unitPrice:z.number().finite().min(0),minimumQuantity:z.number().finite().min(0).optional()});
const validate=schema=>(req,res,next)=>{const p=schema.safeParse(req.body);if(!p.success)return res.status(400).json({error:"Invalid input",details:p.error.flatten()});req.body=p.data;next();};
const audit=async(actor,action,entity,id,details={})=>AuditLog.create({actor:actor?._id||null,action,entity,entityId:String(id||""),details});
router.post("/auth/bootstrap",async(req,res,next)=>{try{const token=process.env.BOOTSTRAP_TOKEN;if(!token||req.get("x-bootstrap-token")!==token)return res.status(403).json({error:"Bootstrap is disabled or unauthorized"});if(await User.exists({}))return res.status(409).json({error:"Initial administrator already exists"});const p=z.object({email,password:pass}).safeParse(req.body);if(!p.success)return res.status(400).json({error:"Provide valid email and password (minimum 12 characters)"});const u=await User.create({email:p.data.email,passwordHash:await hashPassword(p.data.password),role:"admin"});await audit(u,"bootstrap","User",u._id,{email:u.email});res.status(201).json({token:createToken(u),user:{id:u.id,email:u.email,username:u.username,displayName:u.displayName,role:u.role}});}catch(e){next(e);}});
router.post("/auth/login",async(req,res,next)=>{try{const p=z.object({email:z.string().trim().min(3).max(254),password:z.string().min(1).max(128)}).safeParse(req.body);if(!p.success)return res.status(400).json({error:"Invalid email or password"});const identity=p.data.email.trim().toLowerCase();const u=await User.findOne({$or:[{email:identity},{username:identity}]}).select("+passwordHash");if(!u||!u.active||!(await verifyPassword(p.data.password,u.passwordHash)))return res.status(401).json({error:"Invalid email or password"});res.json({token:createToken(u),user:{id:u.id,email:u.email,username:u.username,displayName:u.displayName,role:u.role}});}catch(e){next(e);}});
router.get("/auth/me",requireAuth,(req,res)=>res.json({user:{id:req.user.id,email:req.user.email,username:req.user.username,displayName:req.user.displayName,role:req.user.role}}));
router.get("/representatives",requireAuth,requireRole("admin"),async(q,s,n)=>{try{s.json(await User.find({role:"representative"}).select("username displayName active createdAt").sort({displayName:1}).lean());}catch(e){n(e);}});
router.post("/representatives",requireAuth,requireRole("admin"),async(q,s,n)=>{try{const p=z.object({username:z.string().trim().min(3).max(40).regex(/^[a-zA-Z0-9._-]+$/),displayName:z.string().trim().min(2).max(120),password:pass}).safeParse(q.body);if(!p.success)return s.status(400).json({error:"Nom, identifiant (3 caractères minimum) et mot de passe (12 caractères minimum) requis"});const username=p.data.username.toLowerCase();const d=await User.create({username,displayName:p.data.displayName,email:username+"@representative.local",passwordHash:await hashPassword(p.data.password),role:"representative"});await audit(q.user,"create","Representative",d._id,{username,displayName:d.displayName});s.status(201).json({id:d.id,username:d.username,displayName:d.displayName,active:d.active});}catch(e){n(e);}});
router.patch("/representatives/:id",requireAuth,requireRole("admin"),async(q,s,n)=>{try{const p=z.object({displayName:z.string().trim().min(2).max(120).optional(),active:z.boolean().optional(),password:pass.optional()}).safeParse(q.body);if(!p.success)return s.status(400).json({error:"Données invalides"});const d=await User.findOne({_id:q.params.id,role:"representative"}).select("+passwordHash");if(!d)return s.status(404).json({error:"Representative not found"});if(p.data.displayName)d.displayName=p.data.displayName;if(p.data.active!==undefined)d.active=p.data.active;if(p.data.password)d.passwordHash=await hashPassword(p.data.password);await d.save();await audit(q.user,"update","Representative",d._id,{fields:Object.keys(p.data).filter(k=>k!=="password")});s.json({id:d.id,username:d.username,displayName:d.displayName,active:d.active});}catch(e){n(e);}});
router.use(requireAuth);
const companySettingsInput=z.object({companyName:z.string().max(180).optional(),legalName:z.string().max(180).optional(),address:z.string().max(250).optional(),city:z.string().max(100).optional(),province:z.string().max(100).optional(),postalCode:z.string().max(20).optional(),phone:z.string().max(50).optional(),email:z.string().max(254).optional(),website:z.string().max(200).optional(),gstNumber:z.string().max(50).optional(),qstNumber:z.string().max(50).optional(),gstRate:z.number().finite().min(0).max(100).optional(),qstRate:z.number().finite().min(0).max(100).optional()});
router.get("/company-settings",requireRole("admin"),async(q,s,n)=>{try{const d=await CompanySettings.findOne({key:"main"}).lean();s.json(d?{...d,companyName:d.companyName||d.name||"",gstNumber:d.gstNumber||d.tpsNumber||"",qstNumber:d.qstNumber||d.tvqNumber||""}:{key:"main",companyName:"",legalName:"",address:"",city:"",province:"Québec",postalCode:"",phone:"",email:"",website:"",gstNumber:"",qstNumber:"",gstRate:5,qstRate:9.975});}catch(e){n(e);}});
router.put("/company-settings",requireRole("admin"),async(q,s,n)=>{try{const p=companySettingsInput.safeParse(q.body);if(!p.success)return s.status(400).json({error:"Données de l’entreprise invalides",details:p.error.flatten()});const d=await CompanySettings.findOneAndUpdate({key:"main"},{$set:{...p.data,name:p.data.companyName||"",tpsNumber:p.data.gstNumber||"",tvqNumber:p.data.qstNumber||""}}, {new:true,upsert:true,runValidators:true,setDefaultsOnInsert:true});await AuditLog.create({actor:q.user._id,action:"update",entity:"CompanySettings",entityId:"main",details:{fields:Object.keys(p.data)}});s.json({...d.toObject(),companyName:d.companyName||d.name||"",gstNumber:d.gstNumber||d.tpsNumber||"",qstNumber:d.qstNumber||d.tvqNumber||""});}catch(e){n(e);}});

const baseUrlForZaytuna=handle=>"https://www.zaytunamart.ca/products/"+encodeURIComponent(String(handle||""));
const normalizeCatalogText=value=>String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const imageKey=value=>String(value||"").split("?")[0].replace("http:","https:");
const inferOrigin=product=>{
 const text=normalizeCatalogText([product.title,product.body_html,product.vendor,...(product.tags||[])].join(" "));
 if(/tunisia|tunisian|tunisie|tunisien/.test(text))return "Tunisie";
 if(/morocco|moroccan|maroc|marocaine|marocain/.test(text))return "Maroc";
 if(/algeria|algerian|algerie|algerien|algerienne/.test(text))return "Algérie";
 return "Autre";
};
const FOOD_EXCLUDE=/\b(perfume|parfum|eau de parfum|air freshener|soap|savon|shampoo|conditioner|cosmetic|make.?up|lip.?tint|face mask|skin care|beauty|cream.*face|detergent|dishwasher|cleaner|cleaning|fabric softener|clothing|apparel|jersey|t.?shirt|hat\b|cap\b|flag\b|scarf|bag\b|handbag|wallet|kitchen|cookware|utensil|plate\b|bowl\b|glass set|mug\b|incense|bakhoor|religious|prayer|craft|artisanat|decor|decoration|home accessory|tanjia of|clay tanjia|ceramic|pottery)\b/i;
async function fetchZaytunaProducts(){
 const base="https://www.zaytunamart.ca";
 const collections=[{handle:"tunisian-products",origin:"Tunisie"},{handle:"moroccan-products",origin:"Maroc"},{handle:"algerian-products",origin:"Algérie"}];
 const all=[];
 for(const collection of collections){
  let count=0;
  for(let page=1;page<=12;page++){
   const url=base+"/collections/"+collection.handle+"/products.json?limit=250&page="+page;
   const response=await fetch(url,{headers:{"Accept":"application/json","User-Agent":"Mozilla/5.0 TUNISIA-TRADE catalog sync"},signal:AbortSignal.timeout(20000)});
   if(!response.ok)throw new Error("Zaytuna "+collection.handle+" page "+page+" returned HTTP "+response.status);
   const data=await response.json();
   if(!Array.isArray(data?.products))throw new Error("Invalid Shopify JSON for "+collection.handle+" page "+page);
   if(!data.products.length)break;
   for(const product of data.products)all.push({...product,_origin:collection.origin});
   count+=data.products.length;
   if(data.products.length<250)break;
   if(page===12)throw new Error("Pagination safety limit reached for "+collection.handle);
  }
  if(!count)throw new Error("No products returned for "+collection.handle);
 }
 const unique=[...new Map(all.map(p=>[String(p.id),p])).values()];
 if(unique.length<600)throw new Error("Safety stop: only "+unique.length+" source products read from the three origin collections; expected at least 600. Nothing was written.");
 const food=unique.filter(p=>{
  const descriptor=[p.title,p.product_type,p.vendor,...(p.tags||[])].join(" ");
  return !FOOD_EXCLUDE.test(descriptor);
 });
 if(food.length<250)throw new Error("Safety stop: only "+food.length+" food candidates found after filtering. Nothing was written.");
 return food;
}

router.post("/catalog/import-zaytuna",requireRole("admin"),async(q,s,n)=>{
 try{
  const sourceProducts=await fetchZaytunaProducts();
  const existing=await Product.find({}).select("reference name brand packageContent imageUrl sourceUrl originCountry").lean();
  const byReference=new Map(),bySource=new Map(),byImage=new Map(),byName=new Map();
  for(const item of existing){
   if(item.reference)byReference.set(item.reference,item);
   if(item.sourceUrl)bySource.set(item.sourceUrl,item);
   const ik=imageKey(item.imageUrl);if(ik&&!byImage.has(ik))byImage.set(ik,item);
   const nk=normalizeCatalogText(item.name);if(nk&&!byName.has(nk))byName.set(nk,[]);
   if(nk)byName.get(nk).push(item);
  }
  const usedExisting=new Set(),ops=[];
  let variants=0,withoutImage=0,soldOut=0;
  for(const p of sourceProducts){
   const vars=Array.isArray(p.variants)&&p.variants.length?p.variants:[{id:p.id,price:"0",available:false,title:"Default Title"}];
   const productUrl=baseUrlForZaytuna(p.handle);
   for(const v of vars){
    variants++;
    const variantTitle=String(v.title||"").trim();
    const hasVariant=vars.length>1&&variantTitle&&variantTitle!=="Default Title";
    const name=hasVariant?String(p.title||"Produit")+" — "+variantTitle:String(p.title||"Produit");
    const imageSource=String(v.featured_image?.src||p.images?.[0]?.src||"").replace("http:","https:");
    const image=imageKey(imageSource);
    if(!image)withoutImage++;
    const available=Boolean(v.available);if(!available)soldOut++;
    const price=Number(v.price);
    const ref="ZM-"+String(p.id)+"-"+String(v.id||p.id);
    let match=byReference.get(ref);
    if(!match)match=bySource.get(productUrl);
    if(match&&usedExisting.has(String(match._id)))match=null;
    if(!match&&image) {const candidate=byImage.get(image);if(candidate&&!usedExisting.has(String(candidate._id)))match=candidate;}
    if(!match){
     const candidates=byName.get(normalizeCatalogText(String(p.title||"")) )||[];
     match=candidates.find(x=>!usedExisting.has(String(x._id))&&(!x.brand||!p.vendor||normalizeCatalogText(x.brand)===normalizeCatalogText(p.vendor)))||null;
    }
    const reference=match?.reference||ref;
    if(match)usedExisting.add(String(match._id));
    const data={
     reference,name,barcode:String(v.barcode||"").slice(0,80),category:String(p.product_type||p.tags?.[0]||"Autres").slice(0,100)||"Autres",
     brand:String(p.vendor||"").slice(0,100),imageUrl:imageSource,unit:"Unité",
     packageContent:hasVariant?variantTitle:(variantTitle==="Default Title"?"":variantTitle).slice(0,100),
     salePrice:Number.isFinite(price)&&price>=0?price:0,
     originCountry:p._origin|| (match&&match.originCountry&&match.originCountry!=="Autre"?match.originCountry:inferOrigin(p)),
     availability:available?"Disponible":"Épuisé",sourceUrl:productUrl,priceCheckedAt:new Date(),active:true
    };
    ops.push({updateOne:{filter:{reference},update:{$set:data},upsert:true}});
   }
  }
  if(!ops.length)throw new Error("Aucun produit exploitable n’a été trouvé.");
  const result=await Product.bulkWrite(ops,{ordered:false});
  const total=await Product.countDocuments({});
  let auditWarning="";
  try{await audit(q.user,"import","Product","zaytuna-mart",{sourceProducts:sourceProducts.length,variants,inserted:result.upsertedCount,updated:result.modifiedCount});}catch(auditError){auditWarning="Import saved but audit entry failed: "+auditError.message;console.error("Zaytuna import audit failed:",auditError);}
  s.json({sourceProducts:sourceProducts.length,variants,inserted:result.upsertedCount,updated:result.modifiedCount,totalProducts:total,withoutImage,soldOut,matchedExisting:usedExisting.size,auditWarning});
 }catch(e){console.error("Zaytuna catalog import failed:",e);s.status(502).json({error:"Zaytuna import failed",details:String(e?.message||e)});}
});

const taxValue=z.enum(["Taxable","Détaxé (0%)","Exonéré"]),qstTaxValue=z.enum(["Taxable","Détaxé (0%)","Exonéré","Détaxé temporaire (jusqu’au 14-02-2027)"]);
router.patch("/products/tax-classification/batch",requireRole("admin"),async(q,s,n)=>{try{
 const p=z.object({items:z.array(z.object({id:z.string().regex(/^[a-f\\d]{24}$/i),gstCategory:taxValue,qstCategory:qstTaxValue})).min(1).max(500)}).safeParse(q.body);
 if(!p.success)return s.status(400).json({error:"Sélection ou classifications invalides."});
 const ids=p.data.items.map(x=>x.id);if(new Set(ids).size!==ids.length)return s.status(400).json({error:"Un produit est sélectionné plusieurs fois."});
 const existing=await Product.find({_id:{$in:ids}}).select("_id").lean();if(existing.length!==ids.length)return s.status(404).json({error:"Au moins un produit sélectionné n’existe plus. Rechargez la liste."});
 const ops=p.data.items.map(x=>({updateOne:{filter:{_id:x.id},update:{$set:{gstCategory:x.gstCategory,qstCategory:x.qstCategory,taxCategory:x.gstCategory}}}}));
 const result=await Product.bulkWrite(ops,{ordered:true});
 await AuditLog.create({actor:q.user._id,action:"bulk_tax_classification",entity:"Product",entityId:"batch",details:{count:ids.length,items:p.data.items}});
 s.json({updated:result.modifiedCount+result.matchedCount-result.modifiedCount,count:ids.length});
}catch(e){n(e);}});
router.get("/products",async(q,s,n)=>{try{s.json(await Product.find().sort({name:1}).lean());}catch(e){n(e);}});
router.post("/products",requireRole("admin","buyer"),validate(product),async(q,s,n)=>{try{const d=await Product.create(q.body);await audit(q.user,"create","Product",d._id,{reference:d.reference});s.status(201).json(d);}catch(e){n(e);}});
router.patch("/products/:id",requireRole("admin","buyer"),validate(product.partial()),async(q,s,n)=>{try{const d=await Product.findByIdAndUpdate(q.params.id,q.body,{new:true,runValidators:true});if(!d)return s.status(404).json({error:"Product not found"});await audit(q.user,"update","Product",d._id,{fields:Object.keys(q.body)});s.json(d);}catch(e){n(e);}});
router.get("/suppliers",async(q,s,n)=>{try{s.json(await Supplier.find().sort({name:1}).lean());}catch(e){n(e);}});
router.post("/suppliers",requireRole("admin","buyer"),validate(supplier),async(q,s,n)=>{try{const d=await Supplier.create(q.body);await audit(q.user,"create","Supplier",d._id,{code:d.code});s.status(201).json(d);}catch(e){n(e);}});
router.patch("/suppliers/:id",requireRole("admin","buyer"),validate(supplier.partial()),async(q,s,n)=>{try{const d=await Supplier.findByIdAndUpdate(q.params.id,q.body,{new:true,runValidators:true});if(!d)return s.status(404).json({error:"Supplier not found"});await audit(q.user,"update","Supplier",d._id,{fields:Object.keys(q.body)});s.json(d);}catch(e){n(e);}});
router.get("/supplier-products",async(q,s,n)=>{try{s.json(await SupplierProduct.find().populate("supplier","code name").populate("product","reference name unit").lean());}catch(e){n(e);}});
router.post("/supplier-products",requireRole("admin","buyer"),validate(pricing),async(q,s,n)=>{try{const [a,b]=await Promise.all([Supplier.exists({_id:q.body.supplier}),Product.exists({_id:q.body.product})]);if(!a||!b)return s.status(400).json({error:"Supplier or product does not exist"});const d=await SupplierProduct.findOneAndUpdate({supplier:q.body.supplier,product:q.body.product},{...q.body,updatedPriceAt:new Date(),active:true},{upsert:true,new:true,runValidators:true,setDefaultsOnInsert:true});await audit(q.user,"upsert","SupplierProduct",d._id,{supplier:d.supplier,product:d.product,unitPrice:d.unitPrice});s.status(201).json(d);}catch(e){n(e);}});
router.get("/audit",requireRole("admin"),async(q,s,n)=>{try{const limit=Math.min(Math.max(Number(q.query.limit)||100,1),500);s.json(await AuditLog.find().sort({createdAt:-1}).limit(limit).populate("actor","email").lean());}catch(e){n(e);}});
export default router;
