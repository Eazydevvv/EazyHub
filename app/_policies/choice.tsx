"use client";
import {useState} from "react";
export function Choice(){
 const [message,setMessage]=useState("");
 return <div><button type="button" onClick={()=>{
  try{
   localStorage.setItem("eh-visit-v1",JSON.stringify({until:Date.now()+30*86400000}));
   setMessage("Optional campaign tracking is off on this browser. We’ll remember this choice for 30 days.");
  }catch{setMessage("Could not save. Check browser storage settings or clear this site’s data.")}
 }}>Turn off campaign tracking</button><p role="status">{message}</p></div>
}
