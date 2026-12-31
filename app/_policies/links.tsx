export function PolicyLinks({signup=false}:{signup?:boolean}){
 return <div style={{fontSize:"14px",lineHeight:1.7,marginBlock:"10px",overflowWrap:"anywhere",gridColumn:"1 / -1"}}>
 {signup?"By creating an account, you agree to the ":"Review our "}
 <a style={{textDecoration:"underline"}} href="/terms" target="_blank" rel="noopener noreferrer">Terms of Service</a>{signup?". See our ":", "}
 <a style={{textDecoration:"underline"}} href="/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a> and{" "}
 <a style={{textDecoration:"underline"}} href="/terms/refunds" target="_blank" rel="noopener noreferrer">Refund Policy</a>.
 </div>;
}
