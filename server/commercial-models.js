import mongoose from "mongoose";
const {Schema,model}=mongoose;
const companySchema=new Schema({key:{type:String,unique:true,default:"main"},name:{type:String,default:""},logoUrl:{type:String,default:""},address:{type:String,default:""},phone:{type:String,default:""},email:{type:String,default:""},website:{type:String,default:""},tpsNumber:{type:String,default:""},tvqNumber:{type:String,default:""},currency:{type:String,enum:["CAD"],default:"CAD"}},{timestamps:true,strict:"throw"});
const taxSchema=new Schema({code:{type:String,required:true,unique:true,uppercase:true,trim:true},label:{type:String,required:true,trim:true},rate:{type:Number,required:true,min:0,max:100},active:{type:Boolean,default:true},notes:{type:String,default:""}},{timestamps:true,strict:"throw"});
export const CompanySettings=model("CompanySettings",companySchema);
export const TaxRule=model("TaxRule",taxSchema);
