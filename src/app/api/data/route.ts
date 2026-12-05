import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

function getSupabase(){
  const url=process.env.SUPABASE_URL;
  const key=process.env.SUPABASE_SECRET_KEY;
  if(!url||!key)throw new Error("Supabase server configuration is missing");
  return createClient(url,key,{auth:{autoRefreshToken:false,persistSession:false}});
}

export async function GET(){
  try{
    const supabase=getSupabase();
    const {data,error}=await supabase.from("repwise_data").select("data,updated_at").eq("id","primary").maybeSingle();
    if(error)throw error;
    return NextResponse.json({data:data?.data??null,updatedAt:data?.updated_at??null},{headers:{"Cache-Control":"no-store"}});
  }catch(error){
    console.error("Repwise cloud read error:",error);
    return NextResponse.json({error:"A felhős adatok most nem érhetők el."},{status:503,headers:{"Cache-Control":"no-store"}});
  }
}

export async function PUT(request:NextRequest){
  try{
    const body=await request.json();
    if(!body||typeof body.data!=="object"||body.data===null||Array.isArray(body.data)){
      return NextResponse.json({error:"Érvénytelen adatcsomag."},{status:400});
    }
    const supabase=getSupabase();
    const {error}=await supabase.from("repwise_data").upsert({id:"primary",data:body.data,updated_at:new Date().toISOString()},{onConflict:"id"});
    if(error)throw error;
    return NextResponse.json({success:true},{headers:{"Cache-Control":"no-store"}});
  }catch(error){
    console.error("Repwise cloud write error:",error);
    return NextResponse.json({error:"A felhős mentés nem sikerült."},{status:503,headers:{"Cache-Control":"no-store"}});
  }
}
