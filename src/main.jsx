import React, {useEffect, useMemo, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {LayoutDashboard, Package, Truck, ShoppingCart, FileText, PackageCheck, ChartNoAxesCombined, Settings, Search, Plus, Download, ChevronRight, Menu, X, Building2, Tags, Receipt, Pencil, Trash2, Printer, CheckCircle2, Clock3, CircleDollarSign, Image as ImageIcon} from 'lucide-react';
import './style.css';

const seedProducts = [
 {id:'TT-00001',name:'Huile d’olive extra vierge',category:'Huiles et olives',brand:'À définir',unit:'Carton',pack:'12 × 1 L',barcode:'',active:true},
 {id:'TT-00002',name:'Harissa traditionnelle',category:'Conserves et sauces',brand:'À définir',unit:'Carton',pack:'12 × 380 g',barcode:'',active:true},
 {id:'TT-00003',name:'Dattes Deglet Nour',category:'Dattes et fruits secs',brand:'À définir',unit:'Carton',pack:'5 kg',barcode:'',active:true},
 {id:'TT-00004',name:'Couscous moyen',category:'Pâtes et céréales',brand:'À définir',unit:'Sac',pack:'1 kg',barcode:'',active:true},
 {id:'TT-00005',name:'Thon à l’huile',category:'Conserves et sauces',brand:'À définir',unit:'Carton',pack:'24 boîtes',barcode:'',active:true},
 {id:'TT-00006',name:'Épices Tabel',category:'Épices et condiments',brand:'À définir',unit:'Carton',pack:'20 × 100 g',barcode:'',active:true},
 {id:'TT-00007',name:'Savon à l’huile d’olive',category:'Cosmétiques et hygiène',brand:'À définir',unit:'Carton',pack:'24 pièces',barcode:'',active:true},
 {id:'TT-00008',name:'Fouta tunisienne',category:'Textile et habillement',brand:'À définir',unit:'Pièce',pack:'1 pièce',barcode:'',active:true}
];
const seedSuppliers = [{id:'FOU-001',name:'Fournisseur de démonstration',country:'Tunisie',city:'Tunis',email:'',phone:'',terms:'À définir'}];
const seedLinks = [
 {supplierId:'FOU-001',productId:'TT-00001',price:48,minQty:1},
 {supplierId:'FOU-001',productId:'TT-00002',price:18,minQty:1},
 {supplierId:'FOU-001',productId:'TT-00003',price:35,minQty:1},
 {supplierId:'FOU-001',productId:'TT-00004',price:12,minQty:1}
];
const nav = [
 ['Tableau de bord',LayoutDashboard],['Catalogue des produits',Package],['Fournisseurs',Truck],['Nouvelle commande',ShoppingCart],['Bons de commande',FileText],['Réceptions',PackageCheck],['Analyse des achats',ChartNoAxesCombined],['Paramètres',Settings]
];
const money = n => new Intl.NumberFormat('fr-CA',{style:'currency',currency:'CAD'}).format(Number(n||0));
const API_BASE=import.meta.env.VITE_API_URL||"https://tunisia-trade-api.onrender.com";
async function apiRequest(path,options={}){
 const token=sessionStorage.getItem("tt-session");
 const response=await fetch(API_BASE+"/api"+path,{...options,headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{}),...(options.headers||{})}});
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(data.error||"Erreur API ("+response.status+")");
 return data;
}
const productFromApi=p=>({...p,mongoId:p._id,id:p.reference,pack:p.packageContent||""});
const supplierFromApi=s=>({...s,mongoId:s._id,id:s.code,terms:s.paymentTerms||""});
const linkFromApi=l=>({mongoId:l._id,supplierMongoId:l.supplier?._id,productMongoId:l.product?._id,supplierId:l.supplier?.code||"",productId:l.product?.reference||"",price:l.unitPrice,minQty:l.minimumQuantity||1});
const productPayload=p=>({reference:String(p.id||"").trim(),name:String(p.name||"").trim(),category:String(p.category||"Autres").trim(),brand:p.brand||"",unit:p.unit||"Unité",packageContent:p.pack||"",barcode:p.barcode||"",active:p.active!==false});
const supplierPayload=s=>({code:String(s.id||"").trim(),name:String(s.name||"").trim(),country:s.country||"Tunisie",city:s.city||"",email:s.email||"",phone:s.phone||"",address:s.address||"",paymentTerms:s.terms||"",active:s.active!==false});
async function persistProduct(p){
 const payload=productPayload(p);
 const saved=p.mongoId?await apiRequest("/products/"+p.mongoId,{method:"PATCH",body:JSON.stringify(payload)}):await apiRequest("/products",{method:"POST",body:JSON.stringify(payload)});
 return productFromApi(saved);
}
async function persistSupplier(s){
 const payload=supplierPayload(s);
 const saved=s.mongoId?await apiRequest("/suppliers/"+s.mongoId,{method:"PATCH",body:JSON.stringify(payload)}):await apiRequest("/suppliers",{method:"POST",body:JSON.stringify(payload)});
 return supplierFromApi(saved);
}
async function ensureProductStored(p){return p.mongoId?p:await persistProduct(p);}
async function ensureSupplierStored(s){return s.mongoId?s:await persistSupplier(s);}
const load = (key, fallback) => {try {const v=localStorage.getItem('tt-'+key); return v?JSON.parse(v):fallback;}catch{return fallback;}};
const mergeRecords=(local,remote,key)=>{const records=new Map(local.map(x=>[key(x),x]));remote.forEach(x=>records.set(key(x),x));return [...records.values()];};
function DashboardApp({user,onLogout}){
 const [page,setPage]=useState('Tableau de bord'),[mobile,setMobile]=useState(false);
 const [products,setProducts]=useState(()=>load('products',seedProducts));
 const [suppliers,setSuppliers]=useState(()=>load('suppliers',seedSuppliers));
 const [links,setLinks]=useState(()=>load('links',seedLinks));
 const [orders,setOrders]=useState(()=>load('orders',[]));
 const [company,setCompany]=useState(()=>load('company',{name:'TUNISIA TRADE',address:'',city:'',postal:'',phone:'',email:'',website:'',gst:'',qst:'',logo:''}));
 const [tax,setTax]=useState(()=>load('tax',{gst:5,qst:9.975}));
 const [search,setSearch]=useState('');
 const [modal,setModal]=useState('');
 const [editing,setEditing]=useState(null);
 const [form,setForm]=useState({});
 const [selectedSupplier,setSelectedSupplier]=useState('');
 const [cart,setCart]=useState([]);
 const [notice,setNotice]=useState('');
 useEffect(()=>{localStorage.setItem('tt-products',JSON.stringify(products));},[products]);
 useEffect(()=>{localStorage.setItem('tt-suppliers',JSON.stringify(suppliers));},[suppliers]);
 useEffect(()=>{localStorage.setItem('tt-links',JSON.stringify(links));},[links]);
 useEffect(()=>{localStorage.setItem('tt-orders',JSON.stringify(orders));},[orders]);
 useEffect(()=>{localStorage.setItem('tt-company',JSON.stringify(company));},[company]);
 useEffect(()=>{localStorage.setItem('tt-tax',JSON.stringify(tax));},[tax]);
 useEffect(()=>{
  let active=true;
  (async()=>{
   try{
    const [remoteProducts,remoteSuppliers,remoteLinks]=await Promise.all([apiRequest("/products"),apiRequest("/suppliers"),apiRequest("/supplier-products")]);
    if(!active)return;
    if(!localStorage.getItem("tt-local-backup-before-mongodb")){
     localStorage.setItem("tt-local-backup-before-mongodb",JSON.stringify({products:load("products",seedProducts),suppliers:load("suppliers",seedSuppliers),links:load("links",seedLinks),savedAt:new Date().toISOString()}));
    }
    setProducts(mergeRecords(load("products",seedProducts),remoteProducts.map(productFromApi),x=>x.id));
    setSuppliers(mergeRecords(load("suppliers",seedSuppliers),remoteSuppliers.map(supplierFromApi),x=>x.id));
    setLinks(mergeRecords(load("links",seedLinks),remoteLinks.map(linkFromApi),x=>x.supplierId+"::"+x.productId));
   }catch(e){if(active)notify("Connexion aux données impossible : "+e.message);}
  })();
  return ()=>{active=false;};
 },[]);
 const notify = msg=>{setNotice(msg);setTimeout(()=>setNotice(''),3000)};
 const openForm=(kind,item=null)=>{setEditing(item);setForm(item?{...item}:{});setModal(kind);};
 const addToCart=(productId)=>{const link=links.find(x=>x.productId===productId&&x.supplierId===selectedSupplier); if(!link){notify('Aucun prix fournisseur défini pour ce produit.');return;} setCart(old=>{const found=old.find(x=>x.productId===productId);return found?old.map(x=>x.productId===productId?{...x,qty:x.qty+1}:x):[...old,{productId,qty:1,price:link.price}];});};
 const totals=useMemo(()=>{const subtotal=cart.reduce((s,x)=>s+x.qty*x.price,0);const gst=subtotal*Number(tax.gst||0)/100;const qst=subtotal*Number(tax.qst||0)/100;return {subtotal,gst,qst,total:subtotal+gst+qst};},[cart,tax]);
 const visibleProducts=products.filter(p=>(p.name+' '+p.id+' '+p.category+' '+p.brand).toLowerCase().includes(search.toLowerCase()));
 const saveProduct=async()=>{if(!form.name?.trim()){notify('Le nom du produit est obligatoire.');return;}const draft={...(editing||{}),...form,id:editing?.id||form.id||'TT-'+String(Date.now()).slice(-6),active:form.active!==false};try{const saved=await persistProduct(draft);setProducts(a=>editing?a.map(x=>x.id===editing.id?saved:x):[...a,saved]);setModal('');notify('Produit enregistré dans MongoDB.');}catch(e){notify('Échec de l’enregistrement : '+e.message);}};
 const saveSupplier=async()=>{if(!form.name?.trim()){notify('Le nom du fournisseur est obligatoire.');return;}const draft={...(editing||{}),...form,id:editing?.id||form.id||'FOU-'+String(Date.now()).slice(-6)};try{const saved=await persistSupplier(draft);setSuppliers(a=>editing?a.map(x=>x.id===editing.id?saved:x):[...a,saved]);setModal('');notify('Fournisseur enregistré dans MongoDB.');}catch(e){notify('Échec de l’enregistrement : '+e.message);}};
 const saveLink=async()=>{if(!form.productId||!form.supplierId){notify('Sélectionnez un produit et un fournisseur.');return;}const product=products.find(x=>x.id===form.productId),supplier=suppliers.find(x=>x.id===form.supplierId);if(!product||!supplier){notify('Produit ou fournisseur introuvable.');return;}try{const [storedProduct,storedSupplier]=await Promise.all([ensureProductStored(product),ensureSupplierStored(supplier)]);const saved=await apiRequest("/supplier-products",{method:"POST",body:JSON.stringify({product:storedProduct.mongoId,supplier:storedSupplier.mongoId,unitPrice:Number(form.price||0),minimumQuantity:Number(form.minQty||1)})});setProducts(a=>a.map(x=>x.id===product.id?storedProduct:x));setSuppliers(a=>a.map(x=>x.id===supplier.id?storedSupplier:x));setLinks(a=>[...a.filter(x=>!(x.productId===form.productId&&x.supplierId===form.supplierId)),linkFromApi({...saved,supplier:{_id:storedSupplier.mongoId,code:storedSupplier.id},product:{_id:storedProduct.mongoId,reference:storedProduct.id}})]);setModal('');notify('Prix fournisseur enregistré dans MongoDB.');}catch(e){notify('Échec de l’enregistrement : '+e.message);}};
 const placeOrder=()=>{if(!selectedSupplier||!cart.length){notify('Choisissez un fournisseur et au moins un produit.');return;}const s=suppliers.find(x=>x.id===selectedSupplier);const order={id:'BC-'+new Date().getFullYear()+'-'+String(orders.length+1).padStart(4,'0'),date:new Date().toISOString(),supplier:{...s},company:{...company},items:cart.map(x=>({...x,product:{...products.find(p=>p.id===x.productId)}})),tax:{...tax},totals:{...totals},status:'Brouillon'};setOrders(a=>[order,...a]);setCart([]);setPage('Bons de commande');notify('Bon de commande créé.');};
 const printOrder=o=>{const w=window.open('','_blank');if(!w){notify('Autorisez les fenêtres contextuelles pour imprimer le PDF.');return;}const rows=o.items.map(x=>`<tr><td>${x.product?.name||''}</td><td>${x.product?.unit||''}</td><td>${x.qty}</td><td>${money(x.price)}</td><td>${money(x.qty*x.price)}</td></tr>`).join('');w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${o.id}</title><style>body{font:14px Arial;margin:42px;color:#222}h1{color:#174b36}table{width:100%;border-collapse:collapse;margin-top:24px}th,td{padding:10px;border-bottom:1px solid #ddd;text-align:left}th{background:#eef3ef}.total{margin:28px 0 0 auto;width:280px}.total div{display:flex;justify-content:space-between;padding:6px}.grand{font-size:20px;font-weight:bold;border-top:2px solid #174b36}@media print{button{display:none}}</style></head><body><h1>${o.company?.name||'TUNISIA TRADE'}</h1><p>${o.company?.address||''} ${o.company?.city||''} ${o.company?.postal||''}<br>${o.company?.phone||''} · ${o.company?.email||''}</p><h2>BON DE COMMANDE</h2><p><b>N° :</b> ${o.id}<br><b>Date :</b> ${new Date(o.date).toLocaleDateString('fr-CA')}<br><b>Fournisseur :</b> ${o.supplier?.name||''}<br>${o.supplier?.address||''} ${o.supplier?.city||''}</p><table><thead><tr><th>Produit</th><th>Unité</th><th>Qté</th><th>Prix unitaire</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table><div class="total"><div><span>Sous-total</span><b>${money(o.totals.subtotal)}</b></div><div><span>TPS (${o.tax.gst}%)</span><b>${money(o.totals.gst)}</b></div><div><span>TVQ (${o.tax.qst}%)</span><b>${money(o.totals.qst)}</b></div><div class="grand"><span>Total CAD</span><b>${money(o.totals.total)}</b></div></div><p style="margin-top:55px">Signature : __________________________</p><script>window.onload=()=>window.print()</script></body></html>`);w.document.close();};
 const exportCSV=()=>{const csv=['Référence;Nom;Catégorie;Marque;Unité;Emballage;Code-barres',...products.map(p=>[p.id,p.name,p.category,p.brand,p.unit,p.pack,p.barcode].map(v=>String(v||'').replaceAll(';',',')).join(';'))].join('\\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\\ufeff'+csv],{type:'text/csv;charset=utf-8'}));a.download='tunisia-trade-produits.csv';a.click();URL.revokeObjectURL(a.href);};
 const title = nav.find(x=>x[0]===page);
 return <div className="app">
  <aside className={`sidebar ${mobile?'show':''}`}><div className="brand"><div className="brand-mark">TT</div><div><b>TUNISIA TRADE</b><small>ACHATS & FOURNISSEURS</small></div><button className="icon-btn close-nav" onClick={()=>setMobile(false)}><X size={18}/></button></div><div className="nav-label">MENU PRINCIPAL</div>{nav.map(([label,Icon])=><button key={label} className={`nav-item ${page===label?'active':''}`} onClick={()=>{setPage(label);setMobile(false);}}><Icon size={18}/><span>{label}</span><ChevronRight size={15} className="nav-chevron"/></button>)}<div className="sidebar-bottom"><span className="status-dot"/> Prototype local · CAD</div></aside>
  <main className="main"><header className="topbar"><button className="icon-btn mobile-menu" onClick={()=>setMobile(true)}><Menu/></button><div className="crumb">TUNISIA TRADE <ChevronRight size={14}/><b>{page}</b></div><div className="top-right"><span className="currency">CAD $</span><span className="auth-user">{user?.email||""}</span><button className="logout-btn" onClick={onLogout}>Déconnexion</button><div className="avatar">TT</div></div></header>
   <section className="content"><div className="page-head"><div><p className="eyebrow">GESTION COMMERCIALE</p><h1>{page}</h1><p className="subhead">{page==='Tableau de bord'?'Vue d’ensemble de votre activité d’achat.':page==='Paramètres'?'Identité de l’entreprise et règles fiscales.':'Gérez vos données et vos opérations commerciales.'}</p></div>{page==='Catalogue des produits'&&<button className="primary" onClick={()=>openForm('product')}><Plus size={17}/> Ajouter un produit</button>}{page==='Fournisseurs'&&<button className="primary" onClick={()=>openForm('supplier')}><Plus size={17}/> Ajouter un fournisseur</button>}</div>
   {page==='Tableau de bord'&&<><div className="stats"><Stat icon={<Package/>} label="Produits actifs" value={products.filter(x=>x.active).length}/><Stat icon={<Truck/>} label="Fournisseurs" value={suppliers.length}/><Stat icon={<FileText/>} label="Bons de commande" value={orders.length}/><Stat icon={<CircleDollarSign/>} label="Valeur des commandes" value={money(orders.reduce((s,o)=>s+o.totals.total,0))}/></div><div className="two-col"><div className="panel"><div className="panel-head"><h3>Commandes récentes</h3><button className="text-btn" onClick={()=>setPage('Bons de commande')}>Voir tout <ChevronRight size={15}/></button></div><OrderTable orders={orders.slice(0,5)} printOrder={printOrder}/>{!orders.length&&<Empty text="Aucune commande pour le moment."/>}</div><div className="panel"><div className="panel-head"><h3>Accès rapide</h3></div><Quick icon={<ShoppingCart/>} title="Créer une commande" desc="Sélectionner un fournisseur et ses produits" click={()=>setPage('Nouvelle commande')}/><Quick icon={<Package/>} title="Gérer le catalogue" desc="Ajouter ou modifier les références" click={()=>setPage('Catalogue des produits')}/><Quick icon={<Truck/>} title="Ajouter un fournisseur" desc="Enregistrer un nouveau partenaire" click={()=>openForm('supplier')}/></div></div><div className="notice-box"><b>À savoir</b><span>Les produits et fournisseurs affichés sont des exemples de démonstration. Remplacez-les par vos références et tarifs confirmés.</span></div></>}
   {page==='Catalogue des produits'&&<div className="panel"><div className="toolbar"><div className="search"><Search size={17}/><input placeholder="Rechercher un produit, une référence ou une catégorie..." value={search} onChange={e=>setSearch(e.target.value)}/></div><button className="secondary" onClick={exportCSV}><Download size={16}/> Exporter CSV</button></div><div className="table-wrap"><table><thead><tr><th>Référence</th><th>Produit</th><th>Catégorie</th><th>Marque</th><th>Unité</th><th>Emballage</th><th>Statut</th><th></th></tr></thead><tbody>{visibleProducts.map(p=><tr key={p.id}><td className="ref">{p.id}</td><td className="strong">{p.name}</td><td>{p.category}</td><td>{p.brand}</td><td>{p.unit}</td><td>{p.pack}</td><td><span className="pill green">{p.active?'Actif':'Inactif'}</span></td><td><button className="icon-btn" onClick={()=>openForm('product',p)}><Pencil size={15}/></button></td></tr>)}</tbody></table>{!visibleProducts.length&&<Empty text="Aucun produit trouvé."/ >}</div><p className="table-foot">{visibleProducts.length} produit(s) affiché(s) · Données de démonstration modifiables</p></div>}
   {page==='Fournisseurs'&&<><div className="panel"><div className="panel-head"><h3>Répertoire des fournisseurs</h3><button className="secondary" onClick={()=>openForm('link')}><Tags size={16}/> Associer un produit et un prix</button></div><div className="table-wrap"><table><thead><tr><th>Référence</th><th>Fournisseur</th><th>Pays</th><th>Ville</th><th>Téléphone</th><th>Email</th><th></th></tr></thead><tbody>{suppliers.map(s=><tr key={s.id}><td className="ref">{s.id}</td><td className="strong">{s.name}</td><td>{s.country}</td><td>{s.city}</td><td>{s.phone||'—'}</td><td>{s.email||'—'}</td><td><button className="icon-btn" onClick={()=>openForm('supplier',s)}><Pencil size={15}/></button></td></tr>)}</tbody></table></div></div><div className="panel"><div className="panel-head"><h3>Produits et prix par fournisseur</h3><button className="text-btn" onClick={()=>openForm('link')}><Plus size={15}/> Ajouter un prix</button></div><div className="table-wrap"><table><thead><tr><th>Fournisseur</th><th>Produit</th><th>Prix CAD</th><th>Minimum</th></tr></thead><tbody>{links.map((l,i)=><tr key={i}><td>{suppliers.find(s=>s.id===l.supplierId)?.name||l.supplierId}</td><td>{products.find(p=>p.id===l.productId)?.name||l.productId}</td><td className="strong">{money(l.price)}</td><td>{l.minQty}</td></tr>)}</tbody></table></div></div></>}
   {page==='Nouvelle commande'&&<div className="order-layout"><div className="panel"><h3>1. Fournisseur et articles</h3><label className="field-label">Fournisseur</label><select value={selectedSupplier} onChange={e=>{setSelectedSupplier(e.target.value);setCart([]);}}><option value="">Sélectionner un fournisseur</option>{suppliers.map(s=><option value={s.id} key={s.id}>{s.name}</option>)}</select><div className="panel-head space-top"><h3>Catalogue disponible</h3><span className="muted">{links.filter(l=>l.supplierId===selectedSupplier).length} référence(s)</span></div>{!selectedSupplier?<Empty text="Sélectionnez d’abord un fournisseur."/>:<div className="pick-list">{links.filter(l=>l.supplierId===selectedSupplier).map(l=>{const p=products.find(x=>x.id===l.productId);return p?<div className="pick-row" key={p.id}><div><b>{p.name}</b><small>{p.id} · {p.unit} · {p.pack}</small></div><strong>{money(l.price)}</strong><button className="add-btn" onClick={()=>addToCart(p.id)}><Plus size={16}/></button></div>:null;})}</div>}</div><div className="panel cart-panel"><h3>2. Récapitulatif</h3>{cart.length?cart.map(x=><div className="cart-row" key={x.productId}><div className="cart-name"><b>{products.find(p=>p.id===x.productId)?.name}</b><small>{money(x.price)} / unité de vente</small></div><input type="number" min="1" value={x.qty} onChange={e=>setCart(a=>a.map(z=>z.productId===x.productId?{...z,qty:Math.max(1,Number(e.target.value))}:z))}/><b>{money(x.qty*x.price)}</b><button className="icon-btn danger" onClick={()=>setCart(a=>a.filter(z=>z.productId!==x.productId))}><Trash2 size={15}/></button></div>):<Empty text="Aucun article ajouté."/>}<div className="totals"><div><span>Sous-total</span><b>{money(totals.subtotal)}</b></div><div><span>TPS ({tax.gst}%)</span><b>{money(totals.gst)}</b></div><div><span>TVQ ({tax.qst}%)</span><b>{money(totals.qst)}</b></div><div className="grand"><span>Total CAD</span><b>{money(totals.total)}</b></div></div><button className="primary full" disabled={!cart.length||!selectedSupplier} onClick={placeOrder}>Créer le bon de commande <ChevronRight size={17}/></button></div></div>}
   {page==='Bons de commande'&&<div className="panel"><div className="panel-head"><h3>Historique des commandes</h3><button className="primary" onClick={()=>setPage('Nouvelle commande')}><Plus size={16}/> Nouvelle commande</button></div><OrderTable orders={orders} printOrder={printOrder}/>{!orders.length&&<Empty text="Aucun bon de commande enregistré."/ >}</div>}
   {page==='Réceptions'&&<div className="panel"><div className="panel-head"><h3>Réceptions de marchandises</h3></div><Empty text="Le module de réception détaillée sera activé dans la prochaine étape. Les bons de commande sont déjà conservés dans l’archive."/></div>}
   {page==='Analyse des achats'&&<div className="stats"><Stat icon={<FileText/>} label="Commandes enregistrées" value={orders.length}/><Stat icon={<CircleDollarSign/>} label="Montant total CAD" value={money(orders.reduce((s,o)=>s+o.totals.total,0))}/><Stat icon={<Truck/>} label="Fournisseurs actifs" value={suppliers.length}/><Stat icon={<Package/>} label="Références catalogue" value={products.length}/></div>}
   {page==='Paramètres'&&<div className="settings-grid"><div className="panel"><div className="panel-head"><h3><Building2 size={18}/> Identité de l’entreprise</h3></div><div className="form-grid"><Field label="Nom de l’entreprise" value={company.name} change={v=>setCompany({...company,name:v})}/><Field label="Adresse" value={company.address} change={v=>setCompany({...company,address:v})}/><Field label="Ville" value={company.city} change={v=>setCompany({...company,city:v})}/><Field label="Code postal" value={company.postal} change={v=>setCompany({...company,postal:v})}/><Field label="Téléphone" value={company.phone} change={v=>setCompany({...company,phone:v})}/><Field label="Email" value={company.email} change={v=>setCompany({...company,email:v})}/><Field label="Site web" value={company.website} change={v=>setCompany({...company,website:v})}/><Field label="Numéro TPS / GST" value={company.gst} change={v=>setCompany({...company,gst:v})}/><Field label="Numéro TVQ / QST" value={company.qst} change={v=>setCompany({...company,qst:v})}/></div><div className="logo-upload"><ImageIcon size={20}/><div><b>Logo de l’entreprise</b><small>PNG, JPG ou SVG · aperçu dans les prochains documents</small></div><label className="secondary upload-btn">Choisir un fichier<input type="file" accept="image/*" onChange={e=>{const f=e.target.files?.[0];if(!f)return;const r=new FileReader();r.onload=()=>setCompany({...company,logo:r.result});r.readAsDataURL(f);}}/></label></div>{company.logo&&<img className="logo-preview" src={company.logo} alt="Logo entreprise"/>}<button className="primary" onClick={()=>notify('Identité enregistrée sur cet appareil.')}>Enregistrer l’identité</button></div><div className="panel"><div className="panel-head"><h3><Receipt size={18}/> Configuration des taxes</h3></div><p className="muted">Taux configurables, appliqués au sous-total des commandes dans ce prototype. Vérifiez l’admissibilité fiscale de chaque produit avant usage réel.</p><Field label="TPS / GST (%)" value={tax.gst} type="number" change={v=>setTax({...tax,gst:v})}/><Field label="TVQ / QST (%)" value={tax.qst} type="number" change={v=>setTax({...tax,qst:v})}/><div className="notice-box"><b>Devise de l’application</b><span>CAD – Dollar canadien. La devise n’est pas modifiable dans cette version.</span></div><button className="primary" onClick={()=>notify('Configuration fiscale enregistrée sur cet appareil.')}>Enregistrer les taxes</button></div></div>}
   </section>
  </main>
  {notice&&<div className="toast"><CheckCircle2 size={17}/>{notice}</div>}
  {modal&&<div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&setModal('')}><div className="modal"><div className="modal-head"><h2>{modal==='product'?'Produit':modal==='supplier'?'Fournisseur':'Associer un produit et un prix'}</h2><button className="icon-btn" onClick={()=>setModal('')}><X/></button></div>
   {modal==='product'&&<div className="form-grid"><Field label="Nom du produit *" value={form.name||''} change={v=>setForm({...form,name:v})}/><Field label="Référence" value={form.id||'Générée automatiquement'} disabled/><Field label="Catégorie" value={form.category||''} change={v=>setForm({...form,category:v})}/><Field label="Marque" value={form.brand||''} change={v=>setForm({...form,brand:v})}/><Field label="Unité de vente" value={form.unit||''} change={v=>setForm({...form,unit:v})}/><Field label="Emballage / contenu" value={form.pack||''} change={v=>setForm({...form,pack:v})}/><Field label="Code-barres" value={form.barcode||''} change={v=>setForm({...form,barcode:v})}/></div>}
   {modal==='supplier'&&<div className="form-grid"><Field label="Nom du fournisseur *" value={form.name||''} change={v=>setForm({...form,name:v})}/><Field label="Pays" value={form.country||'Tunisie'} change={v=>setForm({...form,country:v})}/><Field label="Ville" value={form.city||''} change={v=>setForm({...form,city:v})}/><Field label="Téléphone" value={form.phone||''} change={v=>setForm({...form,phone:v})}/><Field label="Email" value={form.email||''} change={v=>setForm({...form,email:v})}/><Field label="Conditions de paiement" value={form.terms||''} change={v=>setForm({...form,terms:v})}/></div>}
   {modal==='link'&&<div className="form-grid"><label className="field"><span>Fournisseur</span><select value={form.supplierId||''} onChange={e=>setForm({...form,supplierId:e.target.value})}><option value="">Choisir</option>{suppliers.map(s=><option value={s.id}>{s.name}</option>)}</select></label><label className="field"><span>Produit</span><select value={form.productId||''} onChange={e=>setForm({...form,productId:e.target.value})}><option value="">Choisir</option>{products.map(p=><option value={p.id}>{p.name}</option>)}</select></label><Field label="Prix d’achat (CAD)" type="number" value={form.price||''} change={v=>setForm({...form,price:v})}/><Field label="Quantité minimale" type="number" value={form.minQty||1} change={v=>setForm({...form,minQty:v})}/></div>}
   <div className="modal-actions"><button className="secondary" onClick={()=>setModal('')}>Annuler</button><button className="primary" onClick={modal==='product'?saveProduct:modal==='supplier'?saveSupplier:saveLink}>Enregistrer</button></div>
  </div></div>}
 </div>;
}
function Stat({icon,label,value}){return <div className="stat"><div className="stat-icon">{icon}</div><div><span>{label}</span><b>{value}</b></div></div>}
function Field({label,value,change,type='text',disabled=false}){return <label className="field"><span>{label}</span><input type={type} value={value??''} disabled={disabled} onChange={e=>change?.(e.target.value)}/></label>}
function Empty({text}){return <div className="empty"><Package size={25}/><span>{text}</span></div>}
function Quick({icon,title,desc,click}){return <button className="quick" onClick={click}><span className="quick-icon">{icon}</span><span><b>{title}</b><small>{desc}</small></span><ChevronRight size={16}/></button>}
function OrderTable({orders,printOrder}){return <div className="table-wrap"><table><thead><tr><th>N° commande</th><th>Date</th><th>Fournisseur</th><th>Montant CAD</th><th>Statut</th><th>Document</th></tr></thead><tbody>{orders.map(o=><tr key={o.id}><td className="ref">{o.id}</td><td>{new Date(o.date).toLocaleDateString('fr-CA')}</td><td className="strong">{o.supplier?.name}</td><td className="strong">{money(o.totals.total)}</td><td><span className="pill amber">{o.status}</span></td><td><button className="text-btn" onClick={()=>printOrder(o)}><Printer size={15}/> PDF / Imprimer</button></td></tr>)}</tbody></table></div>}

function App(){
 const [token,setToken]=useState(()=>sessionStorage.getItem("tt-session")||"");
 const [user,setUser]=useState(null),[checking,setChecking]=useState(true);
 const [email,setEmail]=useState(""),[password,setPassword]=useState("");
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 useEffect(()=>{
  let active=true;
  if(!token){setChecking(false);setUser(null);return;}
  fetch(API_BASE+"/api/auth/me",{headers:{Authorization:"Bearer "+token}})
   .then(async r=>{const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Session invalide");return d;})
   .then(d=>{if(active){setUser(d.user);setChecking(false);}})
   .catch(()=>{if(active){sessionStorage.removeItem("tt-session");setToken("");setUser(null);setChecking(false);}});
  return ()=>{active=false;};
 },[token]);
 const login=async e=>{
  e.preventDefault();setError("");setBusy(true);
  try{
   const r=await fetch(API_BASE+"/api/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:email.trim(),password})});
   const d=await r.json().catch(()=>({}));
   if(!r.ok)throw new Error(d.error||"Échec de connexion");
   if(!d.token||!d.user)throw new Error("Réponse de connexion incomplète");
   sessionStorage.setItem("tt-session",d.token);setUser(d.user);setToken(d.token);setPassword("");
  }catch(err){setError(err.message||"Impossible de joindre le serveur.");}
  finally{setBusy(false);}
 };
 const logout=()=>{sessionStorage.removeItem("tt-session");setToken("");setUser(null);setPassword("");setEmail("");setError("");};
 if(checking)return <div className="auth-screen"><div className="auth-card"><div className="brand-mark auth-mark">TT</div><h1>Vérification de la session</h1><p>Connexion sécurisée à TUNISIA TRADE…</p></div></div>;
 if(!user)return <div className="auth-screen"><form className="auth-card" onSubmit={login}>
  <div className="brand-mark auth-mark">TT</div><p className="auth-eyebrow">GESTION DES ACHATS</p><h1>Bienvenue</h1><p className="auth-subtitle">Connectez-vous à votre espace TUNISIA TRADE.</p>
  <label className="auth-field"><span>Adresse email</span><input type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="nom@entreprise.com"/></label>
  <label className="auth-field"><span>Mot de passe</span><input type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Votre mot de passe"/></label>
  {error&&<div className="auth-error" role="alert">{error}</div>}
  <button className="auth-submit" type="submit" disabled={busy}>{busy?"Connexion…":"Se connecter"}</button>
  <small className="auth-foot">Accès réservé aux utilisateurs autorisés.</small>
 </form></div>;
 return <DashboardApp user={user} onLogout={logout}/>;
}

createRoot(document.getElementById('root')).render(<App/>);