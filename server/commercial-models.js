import mongoose from "mongoose";
const {Schema,model}=mongoose;
const companySchema=new Schema({key:{type:String,unique:true,default:"main"},name:{type:String,default:""},companyName:{type:String,default:""},legalName:{type:String,default:""},logoUrl:{type:String,default:""},address:{type:String,default:""},city:{type:String,default:""},province:{type:String,default:"Québec"},postalCode:{type:String,default:""},phone:{type:String,default:""},email:{type:String,default:""},website:{type:String,default:""},tpsNumber:{type:String,default:""},tvqNumber:{type:String,default:""},gstNumber:{type:String,default:""},qstNumber:{type:String,default:""},gstRate:{type:Number,default:5,min:0,max:100},qstRate:{type:Number,default:9.975,min:0,max:100},currency:{type:String,enum:["CAD"],default:"CAD"}},{timestamps:true,strict:"throw"});
const taxSchema=new Schema({code:{type:String,required:true,unique:true,uppercase:true,trim:true},label:{type:String,required:true,trim:true},rate:{type:Number,required:true,min:0,max:100},active:{type:Boolean,default:true},notes:{type:String,default:""}},{timestamps:true,strict:"throw"});
export const CompanySettings=model("CompanySettings",companySchema);
export const TaxRule=model("TaxRule",taxSchema);

const invoiceLineSchema=new Schema({
 product:{type:Schema.Types.ObjectId,ref:"Product",default:null},referenceSnapshot:{type:String,default:""},
 nameSnapshot:{type:String,required:true},unitSnapshot:{type:String,default:""},quantityOrdered:{type:Number,required:true,min:0},
 quantityPrepared:{type:Number,required:true,min:0},unitPriceSnapshot:{type:Number,required:true,min:0},
 taxCategory:{type:String,enum:["Taxable","Détaxé (0%)","Exonéré"],required:false},gstCategory:{type:String,enum:["Taxable","Détaxé (0%)","Exonéré"],required:true},qstCategory:{type:String,enum:["Taxable","Détaxé (0%)","Exonéré","Détaxé temporaire (jusqu’au 14-02-2027)"],required:true},lineSubtotal:{type:Number,required:true,min:0}
});
const invoiceSchema=new Schema({
 invoiceNumber:{type:String,required:true,unique:true},salesOrder:{type:Schema.Types.ObjectId,ref:"SalesOrder",required:true,unique:true},
 issueDate:{type:Date,default:Date.now},status:{type:String,enum:["Émise","Annulée"],default:"Émise"},
 currency:{type:String,enum:["CAD"],default:"CAD"},storeSnapshot:{type:Schema.Types.Mixed,required:true},companySnapshot:{type:Schema.Types.Mixed,required:true},
 lines:{type:[invoiceLineSchema],required:true},subtotal:{type:Number,required:true,min:0},gstRate:{type:Number,required:true,min:0},
 qstRate:{type:Number,required:true,min:0},gstTotal:{type:Number,required:true,min:0},qstTotal:{type:Number,required:true,min:0},
 taxTotal:{type:Number,required:true,min:0},total:{type:Number,required:true,min:0},createdBy:{type:Schema.Types.ObjectId,ref:"User",required:true}
},{timestamps:true,strict:"throw"});
const invoiceSequenceSchema=new Schema({year:{type:Number,required:true,unique:true},value:{type:Number,default:0,min:0}},{timestamps:true,strict:"throw"});
export const Invoice=model("Invoice",invoiceSchema);
export const InvoiceSequence=model("InvoiceSequence",invoiceSequenceSchema);
