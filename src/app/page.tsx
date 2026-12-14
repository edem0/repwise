"use client";

import { useEffect, useState } from "react";
import {
  Activity, Archive, Ban, ArrowDownLeft, Bell, CalendarDays, ChevronDown, ChevronRight,
  CircleHelp, Clock3, FileText, LayoutDashboard, Menu, Plus, Settings, Users, Bold, Italic, Underline,
  Wallet, X, Pencil, Power, Check, Palette, Search, Trash2, History, ArrowLeft, ChevronLeft, ChevronsLeft, ChevronsRight, RotateCcw, AlertTriangle,
} from "lucide-react";

type CashRegister = { id: string; name: string; color: string; active: boolean; invoicingRequired?: boolean };
type SessionType = { id: string; name: string; price: number; active: boolean };
type Guest = { id: string; name: string; phone: string; email: string; address: string; notes?: string; isActive?: boolean };
type Sale = { id:string; guestId:string; guestName:string; sessionName:string; price:number; registerId:string; registerName:string; registerColor:string; createdAt:string; dateKey:string; invoiced:boolean; invoicingRequired?:boolean; paymentMethod?:"cash"|"balance"|"mixed"; balanceAmount?:number; registerAmount?:number };
type DayRecord = { dateKey:string; openedAt:string; closedAt:string|null; opening:Record<string,number>; closing:Record<string,number>|null };
type MoneyMovement = { id:string; registerId:string; registerName:string; amount:number; note:string; createdAt:string; dateKey:string };
type CalendarAppointment = { id:string; guestId:string; guestName:string; dateKey:string; startTime:string; endTime:string; note:string };
const nav = [
  { label: "Áttekintés", icon: LayoutDashboard },
  { label: "Naptár", icon: CalendarDays },
  { label: "Napi bevételek", icon: Wallet, children: ["Forgalom", "Előzmények"] },
  { label: "Számlázás", icon: FileText },
  { label: "Pénzmozgás", icon: ArrowDownLeft },
  { label: "Riportok", icon: Activity, children: ["Pénzügyek", "Zárások"] },
  { label: "Vendégek", icon: Users },
  { label: "Beállítások", icon: Settings, children: ["Kasszák", "Bérletek", "Számlázási beállítások", "Műveletek"] },
];
const colors = [
  { value: "#8bcf65", label: "Zöld" },
  { value: "#62b6a2", label: "Türkiz" },
  { value: "#6d9ee8", label: "Kék" },
  { value: "#a58be0", label: "Lila" },
  { value: "#e5a15d", label: "Narancs" },
  { value: "#e47e91", label: "Rózsaszín" },
  { value: "#d3b84e", label: "Sárga" },
  { value: "#8d9aa2", label: "Szürke" },
];
const money = new Intl.NumberFormat("hu-HU", { style: "currency", currency: "HUF", maximumFractionDigits: 0 });
function sanitizeGuestNotes(value:string) { return value.replace(/<(script|style|iframe|object|svg)[^>]*>[\s\S]*?<\/\1>/gi,"").replace(/<(\/?)([a-z0-9]+)([^>]*)>/gi,(match,slash,tag,attrs)=>{ const name=String(tag).toLowerCase(); if(!["b","strong","i","em","u","p","div","br","ul","ol","li","span"].includes(name))return ""; if(slash)return "</"+name+">"; if(name==="span"){const color=String(attrs).match(/style\s*=\s*["'][^"']*color\s*:\s*(#[0-9a-f]{3,8}|rgba?\([0-9.,% ]+\)|[a-z]+)[^"']*["']/i);if(color)return '<span style="color:'+color[1]+'">';} return "<"+name+">"; }); }

function Pagination({total,page,setPage,size,setSize}:{total:number;page:number;setPage:(n:number)=>void;size:number;setSize:(n:number)=>void}) {
   const pages=Math.max(1,Math.ceil(total/size));
  const current=Math.min(page,pages);
  useEffect(()=>{if(page!==current)setPage(current);},[page,current,setPage]);
  if(total<=size)return null;
  return <div className="pagination-bar"><div className="pagination-controls"><button type="button" disabled={current===1} onClick={()=>setPage(1)} aria-label="Első oldal"><ChevronsLeft size={17}/></button><button type="button" disabled={current===1} onClick={()=>setPage(current-1)} aria-label="Előző oldal"><ChevronLeft size={17}/></button>{Array.from({length:pages},(_,i)=>i+1).filter(n=>n===1||n===pages||Math.abs(n-current)<=1).map((n,i,arr)=><span key={n} className="pagination-page-wrap">{i>0&&n-arr[i-1]>1&&<span className="pagination-ellipsis">…</span>}<button type="button" className={n===current?"is-current":""} onClick={()=>setPage(n)}>{n}</button></span>)}<button type="button" disabled={current===pages} onClick={()=>setPage(current+1)} aria-label="Következő oldal"><ChevronRight size={17}/></button><button type="button" disabled={current===pages} onClick={()=>setPage(pages)} aria-label="Utolsó oldal"><ChevronsRight size={17}/></button></div><span className="pagination-count">(Összesen: {total} db)</span><label className="pagination-size"><select value={size} onChange={e=>{setSize(Number(e.target.value));setPage(1);}}><option value={15}>15</option><option value={25}>25</option><option value={50}>50</option></select><span>/ oldal</span></label></div>;
}

export default function Home() {
  const [active, setActive] = useState("Áttekintés");
  const [expanded, setExpanded] = useState<string[]>([]);
  const [saleOpen, setSaleOpen] = useState(false);
  const [saleSuccess,setSaleSuccess]=useState(false);
  const [appointments,setAppointments]=useState<CalendarAppointment[]>([]);
  const [calendarMonth,setCalendarMonth]=useState(()=>{const d=new Date();return new Date(d.getFullYear(),d.getMonth(),1)});
  const [selectedCalendarDate,setSelectedCalendarDate]=useState(()=>new Date().toLocaleDateString("sv-SE"));
  const [appointmentOpen,setAppointmentOpen]=useState(false); const [editingAppointmentId,setEditingAppointmentId]=useState<string|null>(null);
  const [appointmentGuestId,setAppointmentGuestId]=useState(""); const [appointmentDate,setAppointmentDate]=useState(()=>new Date().toLocaleDateString("sv-SE"));
  const [appointmentStart,setAppointmentStart]=useState("09:00"); const [appointmentEnd,setAppointmentEnd]=useState("10:00"); const [appointmentNote,setAppointmentNote]=useState(""); const [appointmentError,setAppointmentError]=useState("");
  const [sales,setSales]=useState<Sale[]>([]);
  const [balanceEntries,setBalanceEntries]=useState<{id:string;guestId:string;amount:number;description:string;createdAt:string}[]>([]);
  const [balancePage,setBalancePage]=useState(false); const [balanceHistory,setBalanceHistory]=useState(false);
  const [salePaymentMethod,setSalePaymentMethod]=useState<"cash"|"balance"|"mixed">("cash");
  const [balancePartAmount,setBalancePartAmount]=useState("0");
  const [depositOpen,setDepositOpen]=useState(false); const [depositAmount,setDepositAmount]=useState(""); const [depositRegisterId,setDepositRegisterId]=useState(""); const [depositError,setDepositError]=useState("");
  const [editingSaleId,setEditingSaleId]=useState<string|null>(null);
  const [day,setDay]=useState<DayRecord|null>(null);
  const [dayHistory,setDayHistory]=useState<DayRecord[]>([]);
  const [selectedLogDate,setSelectedLogDate]=useState<string|null>(null);
  const [dayModal,setDayModal]=useState<"open"|"close"|null>(null);
  const [closedDayNotice,setClosedDayNotice]=useState(false);
  const [dayAmounts,setDayAmounts]=useState<Record<string,string>>({});
  const [saleGuestId,setSaleGuestId]=useState("");
  const [saleTypeId,setSaleTypeId]=useState("");
  const [saleRegisterId,setSaleRegisterId]=useState("");
  const [toast,setToast]=useState("");
  const [actionSuccess,setActionSuccess]=useState<{title:string;description:string;lock?:"open"|"close";reset?:boolean}|null>(null);
  const [actionSuccessClosing,setActionSuccessClosing]=useState(false);
  const [resetConfirmOpen,setResetConfirmOpen]=useState(false);
  const [saleError,setSaleError]=useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [registers, setRegisters] = useState<CashRegister[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState(colors[0].value);
  const [registerInvoicingRequired,setRegisterInvoicingRequired]=useState(true);
  const [error, setError] = useState("");
  const [sessionTypes, setSessionTypes] = useState<SessionType[]>([]);
  const [typeEditorOpen, setTypeEditorOpen] = useState(false);
  const [editingTypeId, setEditingTypeId] = useState<string | null>(null);
  const [typeName, setTypeName] = useState("");
  const [typePrice, setTypePrice] = useState("");
  const [typeError, setTypeError] = useState("");
  const [guests, setGuests] = useState<Guest[]>([]);
  const [guestSearch, setGuestSearch] = useState("");
  const [globalSearch,setGlobalSearch]=useState("");
  const [globalSearchOpen,setGlobalSearchOpen]=useState(false);
  const [guestListPage,setGuestListPage]=useState(1); const [pageSize,setPageSize]=useState(15);
  const [guestSalesPage,setGuestSalesPage]=useState(1);
  const [balanceLedgerPage,setBalanceLedgerPage]=useState(1);
  const [historySalesPage,setHistorySalesPage]=useState(1);
  const [historyMovementsPage,setHistoryMovementsPage]=useState(1);
  const [trafficSalesPage,setTrafficSalesPage]=useState(1);
  const [trafficMovementsPage,setTrafficMovementsPage]=useState(1);
  const [reportSalesPage,setReportSalesPage]=useState(1);
  const [logDaysPage,setLogDaysPage]=useState(1);

  const [guestEditorOpen, setGuestEditorOpen] = useState(false);
  const [editingGuestId, setEditingGuestId] = useState<string | null>(null);
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestAddress, setGuestAddress] = useState("");
  const [guestError, setGuestError] = useState("");
  const [selectedGuestId, setSelectedGuestId] = useState<string | null>(null);
  const [guestNotesDraft,setGuestNotesDraft]=useState("");
  const [movements,setMovements]=useState<MoneyMovement[]>([]);
  const [movementOpen,setMovementOpen]=useState(false);
  const [movementRegisterId,setMovementRegisterId]=useState("");
  const [movementAmount,setMovementAmount]=useState("");
  const [movementNote,setMovementNote]=useState("");
  const [movementDirection,setMovementDirection]=useState<"deposit"|"withdrawal">("deposit");
  const [movementError,setMovementError]=useState("");
  const [editingMovementId,setEditingMovementId]=useState<string|null>(null);
  const [trafficDate,setTrafficDate]=useState(new Date().toLocaleDateString("sv-SE"));
  const [reportStart,setReportStart]=useState(()=>{const d=new Date();return new Date(d.getFullYear(),d.getMonth(),1).toLocaleDateString("sv-SE");});
  const [reportEnd,setReportEnd]=useState(()=>new Date().toLocaleDateString("sv-SE"));
  const [invoiceRequired,setInvoiceRequired]=useState(true);
  const [confirmAction,setConfirmAction]=useState<{kind:"sale"|"movement"|"invoice"|"appointment";id:string}|null>(null);
  const [saleDayWarning,setSaleDayWarning]=useState(false);
  const [modalClosing,setModalClosing]=useState(false);
  const [budapestTime,setBudapestTime]=useState(()=>new Intl.DateTimeFormat("hu-HU",{timeZone:"Europe/Budapest",hour:"2-digit",minute:"2-digit",second:"2-digit"}).format(new Date()));

  const [cloudReady,setCloudReady]=useState(false);
  const [cloudStatus,setCloudStatus]=useState<"connecting"|"connected"|"offline"|"error">("connecting");

  useEffect(() => {
    if (!selectedGuestId) return;
    const editor=document.getElementById("guest-notes-editor");
    const guest=guests.find(item=>item.id===selectedGuestId);
    if(editor) editor.innerHTML=sanitizeGuestNotes(guest?.notes||"");
  }, [selectedGuestId, active]);

  useEffect(() => {
    let cancelled=false;
    const readLocal=()=>{
      const raw=(key:string)=>window.localStorage.getItem(key);
      const registers=raw("repwise-registers-v1"),types=raw("repwise-session-types-v1"),guests=raw("repwise-guests-v1"),sales=raw("repwise-sales-v1"),day=raw("repwise-day-v1"),history=raw("repwise-day-history-v1"),movements=raw("repwise-movements-v1"),appointments=raw("repwise-appointments-v1"),invoice=raw("repwise-invoice-required-v1");
      return {data:{registers:registers?JSON.parse(registers):[],sessionTypes:types?JSON.parse(types):[],guests:guests?JSON.parse(guests):[],sales:sales?JSON.parse(sales):[],day:day?JSON.parse(day):null,dayHistory:history?JSON.parse(history):[],movements:movements?JSON.parse(movements):[],appointments:appointments?JSON.parse(appointments):[],invoiceRequired:invoice===null?true:invoice==="true"},hasData:Boolean(registers||types||guests||sales||day||history||movements||appointments||invoice!==null)};
    };
    const applyData=(data:any)=>{
      setRegisters(Array.isArray(data.registers)?data.registers:[]);
      setSessionTypes(Array.isArray(data.sessionTypes)?data.sessionTypes:[]);
      setGuests(Array.isArray(data.guests)?data.guests:[]);
      setSales(Array.isArray(data.sales)?data.sales:[]);
      setDay(data.day||null);
      setDayHistory(Array.isArray(data.dayHistory)?data.dayHistory:[]);
      setMovements(Array.isArray(data.movements)?data.movements:[]);setAppointments(Array.isArray(data.appointments)?data.appointments:[]);
      setInvoiceRequired(typeof data.invoiceRequired==="boolean"?data.invoiceRequired:true);
    };
    (async()=>{
      const local=readLocal();
      try{
        const response=await fetch("/api/data",{cache:"no-store"});
        if(!response.ok)throw new Error("Cloud read failed");
        const result=await response.json();
        if(result.data){
          applyData(result.data);
        }else{
          // An empty cloud database is authoritative. Never restore stale browser data.
          applyData({registers:[],sessionTypes:[],guests:[],sales:[],day:null,dayHistory:[],movements:[],appointments:[],invoiceRequired:true});
        }
        if(!cancelled){setCloudReady(true);setCloudStatus("connected");}
      }catch{
        applyData(local.data);
        if(!cancelled){setCloudReady(false);setCloudStatus("offline");}
      }finally{if(!cancelled)setLoaded(true);}
    })();
    return()=>{cancelled=true;};
  }, []);

  useEffect(() => {
    if (loaded) window.localStorage.setItem("repwise-registers-v1", JSON.stringify(registers));
  }, [registers, loaded]);

  useEffect(() => {
    if (loaded) window.localStorage.setItem("repwise-session-types-v1", JSON.stringify(sessionTypes));
  }, [sessionTypes, loaded]);

  useEffect(() => {
    if (loaded) window.localStorage.setItem("repwise-guests-v1", JSON.stringify(guests));
  }, [guests, loaded]);

  useEffect(()=>{if(loaded)window.localStorage.setItem("repwise-sales-v1",JSON.stringify(sales));},[sales,loaded]);
  useEffect(()=>{if(!loaded)return;const derived=sales.flatMap(sale=>{if(sale.sessionName==="Egyenlegfeltöltés")return [{id:sale.id,guestId:sale.guestId,amount:sale.price,description:"Egyenlegfeltöltés",createdAt:sale.createdAt}];const amount=sale.balanceAmount??(sale.paymentMethod==="balance"?sale.price:0);return amount>0?[{id:sale.id+":balance",guestId:sale.guestId,amount:-amount,description:"Értékesítés egyenlegből: "+sale.sessionName,createdAt:sale.createdAt}]:[];});setBalanceEntries(derived);window.localStorage.setItem("repwise-balance-entries-v1",JSON.stringify(derived));},[sales,loaded]);
  useEffect(()=>{if(loaded){if(day)window.localStorage.setItem("repwise-day-v1",JSON.stringify(day));else window.localStorage.removeItem("repwise-day-v1");}},[day,loaded]);
  useEffect(()=>{if(loaded)window.localStorage.setItem("repwise-day-history-v1",JSON.stringify(dayHistory));},[dayHistory,loaded]);
  useEffect(()=>{if(loaded&&day?.closedAt)setDayHistory(xs=>xs.some(x=>x.dateKey===day.dateKey)?xs:[...xs,day]);},[loaded,day]);
  useEffect(()=>{if(!loaded)return;window.localStorage.setItem("repwise-movements-v1",JSON.stringify(movements));window.localStorage.setItem("repwise-appointments-v1",JSON.stringify(appointments));},[movements,appointments,loaded]);
  useEffect(()=>{
    if(!loaded)return;
    const snapshot={registers,sessionTypes,guests,sales,day,dayHistory,movements,appointments,invoiceRequired};
    window.localStorage.setItem("repwise-registers-v1",JSON.stringify(registers));
    window.localStorage.setItem("repwise-session-types-v1",JSON.stringify(sessionTypes));
    window.localStorage.setItem("repwise-guests-v1",JSON.stringify(guests));
    window.localStorage.setItem("repwise-sales-v1",JSON.stringify(sales));
    if(day)window.localStorage.setItem("repwise-day-v1",JSON.stringify(day));else window.localStorage.removeItem("repwise-day-v1");
    window.localStorage.setItem("repwise-day-history-v1",JSON.stringify(dayHistory));
    window.localStorage.setItem("repwise-movements-v1",JSON.stringify(movements));
    window.localStorage.setItem("repwise-invoice-required-v1",String(invoiceRequired));
    if(!cloudReady)return;
    const timer=window.setTimeout(async()=>{
      try{
        const response=await fetch("/api/data",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({data:snapshot})});
        if(!response.ok)throw new Error("Cloud save failed");
        setCloudStatus("connected");
      }catch{setCloudStatus("error");}
    },800);
    return()=>window.clearTimeout(timer);
  },[registers,sessionTypes,guests,sales,day,dayHistory,movements,appointments,invoiceRequired,loaded,cloudReady]);
  function closeModal(action:()=>void){setModalClosing(true);window.setTimeout(()=>{action();setModalClosing(false);},180);}
  function resetToday(){setSales(xs=>xs.filter(x=>x.dateKey!==todayKey));setMovements(xs=>xs.filter(x=>x.dateKey!==todayKey));setDayHistory(xs=>xs.filter(x=>x.dateKey!==todayKey));setDay(current=>current?.dateKey===todayKey?null:current);setDayAmounts({});setResetConfirmOpen(false);setToast("");setActionSuccess({title:"Napi nullázás kész",description:"A mai nap tranzakciói és pénzmozgásai törlődtek. A nap Zárva állapotba került.",reset:true});}
  useEffect(()=>{if(!toast)return;const timer=window.setTimeout(()=>setToast(""),4000);return()=>window.clearTimeout(timer);},[toast]);
  useEffect(()=>{if(!actionSuccess)return;setActionSuccessClosing(false);const fadeTimer=window.setTimeout(()=>setActionSuccessClosing(true),1900);const removeTimer=window.setTimeout(()=>setActionSuccess(null),2200);return()=>{window.clearTimeout(fadeTimer);window.clearTimeout(removeTimer);};},[actionSuccess]);
  useEffect(()=>{const update=()=>setBudapestTime(new Intl.DateTimeFormat("hu-HU",{timeZone:"Europe/Budapest",hour:"2-digit",minute:"2-digit",second:"2-digit"}).format(new Date()));update();const timer=window.setInterval(update,1000);return()=>window.clearInterval(timer);},[]);
  useEffect(()=>{const onKeyDown=(event:KeyboardEvent)=>{if(event.key!=="F2"||event.repeat)return;const target=event.target as HTMLElement|null;if(target?.closest("input,textarea,select,[contenteditable=true],[role=dialog]"))return;event.preventDefault();setEditingSaleId(null);setSaleGuestId("");setSaleTypeId("");setSaleRegisterId("");setSalePaymentMethod("cash");setSaleError("");setSaleOpen(true);};window.addEventListener("keydown",onKeyDown);return()=>window.removeEventListener("keydown",onKeyDown);},[]);
  const todayKey=new Date().toLocaleDateString("sv-SE");
  const activeGuests=guests.filter(g=>g.isActive!==false);
  const todaySales=sales.filter(x=>x.dateKey===todayKey);
  const nextAppointment=appointments.filter(x=>guests.some(g=>g.id===x.guestId&&g.isActive!==false)&&new Date(x.dateKey+"T"+x.startTime+":00")>=new Date()).sort((a,b)=>(a.dateKey+a.startTime).localeCompare(b.dateKey+b.startTime))[0]||null;
  const todayTurnover=todaySales.reduce((sum,x)=>sum+x.price,0);
  const overdueDay=Boolean(day&&!day.closedAt&&day.dateKey<todayKey);
  const invoiceDaySales=overdueDay?sales.filter(x=>x.dateKey===day!.dateKey):todaySales;
  const dayOperationDate=dayModal==="close"&&day?day.dateKey:todayKey;
  const operationSales=sales.filter(x=>x.dateKey===dayOperationDate);
  const operationMovements=movements.filter(x=>x.dateKey===dayOperationDate);
  const operationMovementNet=(id:string)=>operationMovements.filter(x=>x.registerId===id).reduce((a,x)=>a+x.amount,0);
  const cashSales=(items:Sale[])=>items.filter(x=>x.paymentMethod!=="balance");
  const registerSaleAmount=(items:Sale[],id:string)=>cashSales(items).filter(x=>x.registerId===id).reduce((a,x)=>a+(x.registerAmount??x.price),0);
  const salePaymentLabel=(x:Sale)=>x.paymentMethod==="balance"?"Egyenleg":x.paymentMethod==="mixed"?money.format(x.balanceAmount||0)+" egyenleg + "+money.format(x.registerAmount||0)+" "+x.registerName:x.registerName;
  const guestBalance=(id:string)=>balanceEntries.filter(x=>x.guestId===id).reduce((a,x)=>a+x.amount,0);
  const guestLedger=(id:string)=>balanceEntries.filter(x=>x.guestId===id).sort((a,b)=>a.createdAt.localeCompare(b.createdAt));
  const selectedSales=sales.filter(x=>x.dateKey===trafficDate).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  const selectedMovements=movements.filter(x=>x.dateKey===trafficDate).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  const trafficDay=dayHistory.find(x=>x.dateKey===trafficDate)||(day?.dateKey===trafficDate?day:null);
  const logDays=dayHistory.filter(item=>sales.some(x=>x.dateKey===item.dateKey&&x.price!==0)||movements.some(x=>x.dateKey===item.dateKey&&x.amount!==0)).sort((a,b)=>b.dateKey.localeCompare(a.dateKey));
  const selectedLogDay=selectedLogDate?logDays.find(x=>x.dateKey===selectedLogDate)||null:null;
  const logSales=selectedLogDate?sales.filter(x=>x.dateKey===selectedLogDate):[];
  const logMovements=selectedLogDate?movements.filter(x=>x.dateKey===selectedLogDate):[];
  const reportSales=sales.filter(x=>x.dateKey>=reportStart&&x.dateKey<=reportEnd).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  const reportMovements=movements.filter(x=>x.dateKey>=reportStart&&x.dateKey<=reportEnd).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  const reportTurnover=reportSales.reduce((sum,x)=>sum+x.price,0);
  const reportRegisterTotals=registers.map(r=>({ ...r, amount:reportSales.filter(x=>x.registerId===r.id&&x.paymentMethod!=="balance").reduce((sum,x)=>sum+(x.registerAmount??x.price),0) })).filter(r=>r.amount!==0||r.active);
  const receivables=guests.reduce((sum,g)=>sum+Math.max(0,-guestBalance(g.id)),0);
  const overpayments=guests.reduce((sum,g)=>sum+Math.max(0,guestBalance(g.id)),0);
  const reportDaily=(()=>{const values=new Map<string,number>();reportSales.forEach(x=>values.set(x.dateKey,(values.get(x.dateKey)||0)+x.price));const days:number[]=[];if(reportStart&&reportEnd&&reportStart<=reportEnd){const cursor=new Date(reportStart+"T12:00:00");const end=new Date(reportEnd+"T12:00:00");let guard=0;while(cursor<=end&&guard<370){const key=cursor.toLocaleDateString("sv-SE");days.push(values.get(key)||0);cursor.setDate(cursor.getDate()+1);guard++;}}return days;})();
  const globalSearchResults=globalSearch.trim().length<1?[]:(()=>{
    const q=globalSearch.trim().toLocaleLowerCase("hu");
    const items:{label:string;detail:string;target:string;guestId?:string}[]=[];
    const pages=[["Áttekintés","Vezérlőpult"],["Naptár","Áttekintés"],["Forgalom","Napi bevételek"],["Előzmények","Napi bevételek"],["Számlázás","Pénzügyek"],["Pénzmozgás","Pénzügyek"],["Pénzügyek","Riportok"],["Zárások","Riportok"],["Vendégek",""],["Kasszák","Beállítások"],["Bérletek","Beállítások"],["Számlázási beállítások","Beállítások"]];
    pages.forEach(([label,group])=>{if(label.toLocaleLowerCase("hu").includes(q))items.push({label,detail:group||"Oldal",target:label});});
    guests.forEach(g=>{if([g.name,g.phone,g.email].some(v=>v?.toLocaleLowerCase("hu").includes(q)))items.push({label:g.name,detail:"Vendég"+(g.phone?" · "+g.phone:""),target:"Vendégek",guestId:g.id});});
    sales.forEach(s=>{if([s.guestName,s.sessionName,s.registerName,s.dateKey].some(v=>v?.toLocaleLowerCase("hu").includes(q)))items.push({label:s.guestName+" · "+s.sessionName,detail:money.format(s.price)+" · "+s.dateKey,target:"Előzmények"});});
    movements.forEach(m=>{if([m.note,m.registerName,m.dateKey].some(v=>v?.toLocaleLowerCase("hu").includes(q)))items.push({label:m.note,detail:m.registerName+" · "+money.format(m.amount),target:"Pénzmozgás"});});
    registers.forEach(r=>{if(r.name.toLocaleLowerCase("hu").includes(q))items.push({label:r.name,detail:"Kassza",target:"Kasszák"});});
    sessionTypes.forEach(t=>{if(t.name.toLocaleLowerCase("hu").includes(q))items.push({label:t.name,detail:"Bérlet / alkalomtípus · "+money.format(t.price),target:"Bérletek"});});
    return items.slice(0,9);
  })();
  const openGlobalSearchResult=(item:{label:string;detail:string;target:string;guestId?:string})=>{
    if(item.guestId){setSelectedGuestId(item.guestId);setBalancePage(false);setBalanceHistory(false);}
    else if(item.target!=="Vendégek"){setSelectedGuestId(null);setGuestNotesDraft("");}
    setActive(item.target);setGlobalSearch("");setGlobalSearchOpen(false);setMobileNav(false);
    if(item.target==="Naptár")setExpanded(xs=>xs.includes("Áttekintés")?xs:[...xs,"Áttekintés"]);
     if(item.target==="Pénzügyek"||item.target==="Zárások")setExpanded(xs=>xs.includes("Riportok")?xs:[...xs,"Riportok"]);
    if(["Kasszák","Bérletek","Számlázási beállítások"].includes(item.target))setExpanded(xs=>xs.includes("Beállítások")?xs:[...xs,"Beállítások"]);
    if(item.target==="Forgalom"||item.target==="Előzmények")setExpanded(xs=>xs.includes("Napi bevételek")?xs:[...xs,"Napi bevételek"]);
  };
  const reportMax=Math.max(1,...reportDaily);
  const reportRegisterTotal=reportRegisterTotals.reduce((sum,r)=>sum+r.amount,0);
  const reportPie=reportRegisterTotals.filter(r=>r.amount>0).map(r=>({...r,share:r.amount/reportRegisterTotal}));
  const reportPieCircumference=2*Math.PI*58;

  const reportPoints=reportDaily.map((v,i)=>{const x=40+(reportDaily.length<=1?0:i*720/(reportDaily.length-1));const y=150-(v/reportMax)*120;return x+","+y;}).join(" ");

  const movementNet=(id:string)=>movements.filter(x=>x.registerId===id&&x.dateKey===todayKey).reduce((a,x)=>a+x.amount,0);
  const isDayOpen=Boolean(day&&day.dateKey===todayKey&&!day.closedAt);
  function openDayDialog(mode:"open"|"close"){
    if(mode==="open" && day?.dateKey===todayKey && day.closedAt){setClosedDayNotice(true);return;}
    if(mode==="open" && overdueDay){setToast("Az előző nap még nincs lezárva. Előbb azt kell lezárnod.");return;}
    const targetDate=mode==="close"&&day?day.dateKey:todayKey;
    const targetSales=sales.filter(x=>x.dateKey===targetDate);
    const targetMovements=movements.filter(x=>x.dateKey===targetDate);
    const values:Record<string,string>={};
    registers.filter(r=>r.active).forEach(r=>{const expected=((mode==="close"?day?.opening[r.id]:0)||0)+registerSaleAmount(targetSales,r.id)+targetMovements.filter(x=>x.registerId===r.id).reduce((a,x)=>a+x.amount,0);values[r.id]=mode==="close"?String(expected):"";});
    setDayAmounts(values);setDayModal(mode);
  }
  function saveDay(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault();const activeRegisters=registers.filter(r=>r.active);
    if(!activeRegisters.length){setToast("Előbb hozz létre legalább egy aktív kasszát.");closeModal(()=>setDayModal(null));return;}
    const targetDate=dayModal==="close"&&day?day.dateKey:todayKey;
    const targetSales=sales.filter(x=>x.dateKey===targetDate);
    const targetMovements=movements.filter(x=>x.dateKey===targetDate);
    const vals:Record<string,number>={};activeRegisters.forEach(r=>{const raw=dayAmounts[r.id]?.trim();const expected=((dayModal==="close"?day?.opening[r.id]:0)||0)+registerSaleAmount(targetSales,r.id)+targetMovements.filter(x=>x.registerId===r.id).reduce((a,x)=>a+x.amount,0);vals[r.id]=raw?Number(raw):(dayModal==="close"?expected:0);});
    if(dayModal==="open"){if(day?.dateKey===todayKey&&!day.closedAt){setToast("A mai nap már meg van nyitva. Újabb nyitás nem lehetséges.");closeModal(()=>setDayModal(null));return;}if(overdueDay){setToast("Az előző nap még nincs lezárva. Előbb azt kell lezárnod.");closeModal(()=>setDayModal(null));return;}setDay({dateKey:todayKey,openedAt:new Date().toISOString(),closedAt:null,opening:vals,closing:null});setActionSuccess({title:"A nap megnyitva!",description:"A kasszák nyitóösszegei sikeresen rögzültek.",lock:"open"});}
    else if(day&&!day.closedAt){
      if(invoiceRequired&&targetSales.some(x=>x.invoicingRequired!==false&&!x.invoiced)){setSaleError("A nap nem zárható le, mert számlázatlan értékesítés van!");setActive("Számlázás");closeModal(()=>setDayModal(null));return;}
      const mismatch=activeRegisters.some(r=>vals[r.id]!==((day.opening[r.id]||0)+registerSaleAmount(targetSales,r.id)+targetMovements.filter(x=>x.registerId===r.id).reduce((a,x)=>a+x.amount,0)));
      const closedRecord={...day,closedAt:new Date().toISOString(),closing:vals};setDay(closedRecord);setDayHistory(xs=>[...xs.filter(x=>x.dateKey!==closedRecord.dateKey),closedRecord]);setActionSuccess({title:"A nap lezárva!",description:mismatch?"A zárás eltéréssel mentve. A napi összesítő elérhető.":"A kasszák záróösszegei sikeresen rögzültek.",lock:"close"});
    }closeModal(()=>setDayModal(null));
  }
  function createSale(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault();
    const g=guests.find(x=>x.id===saleGuestId),t=sessionTypes.find(x=>x.id===saleTypeId),r=registers.find(x=>x.id===saleRegisterId);
    const enteredBalanceAmount=Number(balancePartAmount),balanceOnly=salePaymentMethod==="balance"&&!r,balanceAmount=balanceOnly?(t?.price||0):enteredBalanceAmount,registerAmount=(t?.price||0)-balanceAmount;
    if(!g||g.isActive===false||!t||!Number.isSafeInteger(enteredBalanceAmount)||enteredBalanceAmount<0||enteredBalanceAmount>t.price||registerAmount>0&&!r||(!editingSaleId&&!isDayOpen)){setSaleError("Válassz érvényes egyenlegösszeget és a fennmaradó részhez kasszát.");return;}
    const previous=editingSaleId?sales.find(x=>x.id===editingSaleId):undefined;
    const paymentMethod=balanceAmount===t.price?"balance":balanceAmount>0?"mixed":"cash";
    const sale:Sale={id:previous?.id||crypto.randomUUID(),guestId:g.id,guestName:g.name,sessionName:t.name,price:t.price,registerId:registerAmount>0?r!.id:"",registerName:registerAmount>0?r!.name:"Egyenleg",registerColor:registerAmount>0?r!.color:"#8d9aa2",createdAt:previous?.createdAt||new Date().toISOString(),dateKey:previous?.dateKey||todayKey,invoiced:previous?.invoiced||false,invoicingRequired:invoiceRequired&&paymentMethod!=="balance"&&(r?.invoicingRequired!==false),paymentMethod,balanceAmount,registerAmount};
    if(previous)setSales(xs=>xs.map(x=>x.id===previous.id?sale:x));else setSales(xs=>[sale,...xs]);
    setSaleSuccess(true);window.setTimeout(()=>{setSaleSuccess(false);setSaleOpen(false);setEditingSaleId(null);setSaleGuestId("");setSaleTypeId("");setSaleRegisterId("");setSalePaymentMethod("cash");setBalancePartAmount("0");setSaleError("");},1100);
  }
  function editSale(item:Sale){if(item.invoiced||(day?.dateKey===item.dateKey&&Boolean(day.closedAt))){setToast("A számlázott vagy lezárt tranzakció nem szerkeszthető.");return;}if(item.sessionName==="Egyenlegfeltöltés"){setToast("Az egyenlegfeltöltés módosítása jelenleg nem támogatott.");return;}setEditingSaleId(item.id);setSaleGuestId(item.guestId);setSaleTypeId(sessionTypes.find(t=>t.name===item.sessionName)?.id||"");setSaleRegisterId(item.registerId);const amount=item.balanceAmount??(item.paymentMethod==="balance"?item.price:0);setBalancePartAmount(String(amount));setSalePaymentMethod(amount===item.price?"balance":amount>0?"mixed":"cash");setSaleError("");setSaleOpen(true);}
  function deleteSale(item:Sale){if(item.invoiced||(day?.dateKey===item.dateKey&&Boolean(day.closedAt))){setToast("A számlázott vagy lezárt tranzakció nem törölhető.");return;}setConfirmAction({kind:"sale",id:item.id});}
  function markInvoiced(id:string){setSales(xs=>xs.map(x=>x.id===id?{...x,invoiced:true}:x));}
  function startMovement(item?:MoneyMovement){
    setEditingMovementId(item?.id||null);setMovementRegisterId(item?.registerId||registers.find(r=>r.active)?.id||"");setMovementAmount(item?String(Math.abs(item.amount)):"");setMovementNote(item?.note||"");setMovementDirection(item&&item.amount<0?"withdrawal":"deposit");setMovementError("");setMovementOpen(true);
  }
  function saveMovement(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault();const r=registers.find(x=>x.id===movementRegisterId&&x.active);const n=Number(movementAmount.trim());
    if(!isDayOpen){setMovementError("Pénzmozgás csak nyitott napon rögzíthető.");return;}
    if(!r){setMovementError("Válassz aktív kasszát.");return;}
    if(!/^\d+$/.test(movementAmount.trim())||!Number.isSafeInteger(n)||n<=0){setMovementError("Adj meg pozitív egész összeget.");return;}
    if(!movementNote.trim()){setMovementError("A megjegyzés kötelező.");return;}
    const now=new Date(),amount=movementDirection==="deposit"?n:-n;
    if(editingMovementId)setMovements(xs=>xs.map(x=>x.id===editingMovementId?{...x,registerId:r.id,registerName:r.name,amount,note:movementNote.trim()}:x));
    else setMovements(xs=>[{id:crypto.randomUUID(),registerId:r.id,registerName:r.name,amount,note:movementNote.trim(),createdAt:now.toISOString(),dateKey:todayKey},...xs]);
    closeModal(()=>setMovementOpen(false));setActionSuccess({title:editingMovementId?"Pénzmozgás módosítva!":"Pénzmozgás rögzítve!",description:"A kassza egyenlege frissült."});
  }
  function removeMovement(id:string){if(isDayOpen)setConfirmAction({kind:"movement",id});}
  function openDeposit(){const selected=guests.find(g=>g.id===selectedGuestId);if(!selected||selected.isActive===false)return;const balance=selectedGuestId?guestBalance(selectedGuestId):0;setDepositAmount(balance<0?String(Math.abs(balance)):"");setDepositRegisterId(registers.find(r=>r.active)?.id||"");setDepositError("");setDepositOpen(true);}
  function saveDeposit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();const g=guests.find(x=>x.id===selectedGuestId),r=registers.find(x=>x.id===depositRegisterId&&x.active),n=Number(depositAmount);if(!g||g.isActive===false||!isDayOpen||!r||!Number.isSafeInteger(n)||n<=0){setDepositError("Adj meg érvényes összeget, és válassz aktív kasszát nyitott napon.");return;}const now=new Date(),id=crypto.randomUUID();const sale:Sale={id,guestId:g.id,guestName:g.name,sessionName:"Egyenlegfeltöltés",price:n,registerId:r.id,registerName:r.name,registerColor:r.color,createdAt:now.toISOString(),dateKey:todayKey,invoiced:false,invoicingRequired:invoiceRequired&&r.invoicingRequired!==false,paymentMethod:"cash"};setSales(xs=>[sale,...xs]);closeModal(()=>setDepositOpen(false));setActionSuccess({title:"Befizetés rögzítve!",description:"A vendég egyenlege sikeresen feltöltve."});}
  function toggleGuestActive(guestId:string,active:boolean){setGuests(items=>items.map(item=>item.id===guestId?{...item,isActive:active}:item));if(!active){setDepositOpen(false);setActionSuccess({title:"Vendég inaktiválva",description:"Korábbi adatai és tranzakciói továbbra is megmaradnak."});}else setActionSuccess({title:"Vendég aktiválva!",description:"A vendég ismét aktív, újra rögzíthetők hozzá műveletek."});}
  async function saveGuestNotes(guestId:string) {
    const editor=document.getElementById("guest-notes-editor");
    const clean=sanitizeGuestNotes(editor ? editor.innerHTML : guestNotesDraft);
    const updatedGuests=guests.map(item=>item.id===guestId?{...item,notes:clean}:item);
    setGuestNotesDraft(clean);
    setGuests(updatedGuests);
    try {
      const snapshot={registers,sessionTypes,guests:updatedGuests,sales,day,dayHistory,movements,appointments,invoiceRequired};
      const response=await fetch("/api/data",{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({data:snapshot})});
      if(!response.ok) throw new Error("Cloud save failed");
      setCloudStatus("connected");
      setToast("A megjegyzések sikeresen elmentve.");
    } catch {
      setCloudStatus("error");
      setToast("A mentés nem sikerült a felhőbe. Ellenőrizd a kapcsolatot, majd próbáld újra.");
    }
  }
  function formatGuestNotes(command:"bold"|"italic"|"underline"|"foreColor",value?:string) { document.execCommand(command,false,value); }
  function openGuestCreate() {
    setEditingGuestId(null); setGuestName(""); setGuestPhone(""); setGuestEmail(""); setGuestAddress(""); setGuestError(""); setGuestEditorOpen(true);
  }
  function openGuestEdit(item: Guest) {
    setEditingGuestId(item.id); setGuestName(item.name); setGuestPhone(item.phone); setGuestEmail(item.email); setGuestAddress(item.address); setGuestError(""); setGuestEditorOpen(true);
  }
  function saveGuest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = guestName.trim();
    if (!clean) { setGuestError("A vendég neve kötelező."); return; }
    const data = { name: clean, phone: guestPhone.trim(), email: guestEmail.trim(), address: guestAddress.trim() };
    if (editingGuestId) { setGuests((items) => items.map((item) => item.id === editingGuestId ? { ...item, ...data } : item)); setAppointments((items) => items.map((item) => item.guestId === editingGuestId ? { ...item, guestName: clean } : item)); }
    else setGuests((items) => [...items, { id: crypto.randomUUID(), ...data }]);
    closeModal(()=>setGuestEditorOpen(false));
  }

  const calendarDateKey=(d:Date)=>d.toLocaleDateString("sv-SE");
  const calendarAppointments=appointments.filter(x=>x.dateKey===selectedCalendarDate).sort((a,b)=>a.startTime.localeCompare(b.startTime));
  function openAppointmentCreate(){setEditingAppointmentId(null);setAppointmentGuestId("");setAppointmentDate(selectedCalendarDate);setAppointmentStart("09:00");setAppointmentEnd("10:00");setAppointmentNote("");setAppointmentError("");setAppointmentOpen(true);}
  function openAppointmentEdit(x:CalendarAppointment){setEditingAppointmentId(x.id);setAppointmentGuestId(x.guestId);setAppointmentDate(x.dateKey);setAppointmentStart(x.startTime);setAppointmentEnd(x.endTime);setAppointmentNote(x.note);setAppointmentError("");setAppointmentOpen(true);}
  function saveAppointment(e:React.FormEvent<HTMLFormElement>){e.preventDefault();const g=guests.find(x=>x.id===appointmentGuestId);if(!g||g.isActive===false){setAppointmentError("Inaktív vendéghez nem rögzíthető új időpont.");return;}if(!appointmentDate||!appointmentStart||!appointmentEnd||appointmentEnd<=appointmentStart){setAppointmentError("A befejezés időpontjának későbbinek kell lennie a kezdésnél.");return;}const item:CalendarAppointment={id:editingAppointmentId||crypto.randomUUID(),guestId:g.id,guestName:g.name,dateKey:appointmentDate,startTime:appointmentStart,endTime:appointmentEnd,note:appointmentNote.trim()};setAppointments(xs=>editingAppointmentId?xs.map(x=>x.id===editingAppointmentId?item:x):[...xs,item]);setSelectedCalendarDate(appointmentDate);const d=new Date(appointmentDate+"T12:00:00");setCalendarMonth(new Date(d.getFullYear(),d.getMonth(),1));closeModal(()=>setAppointmentOpen(false));}
  function toggle(label: string) {
    setExpanded((current) => current.includes(label) ? current.filter((item) => item !== label) : [...current, label]);
  }
  function openCreate() {
    setEditingId(null); setName(""); setColor(colors[0].value); setRegisterInvoicingRequired(true); setError(""); setEditorOpen(true);
  }
  function openEdit(item: CashRegister) {
    setEditingId(item.id); setName(item.name); setColor(item.color); setRegisterInvoicingRequired(item.invoicingRequired!==false); setError(""); setEditorOpen(true);
  }
  function saveRegister(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = name.trim();
    if (!clean) { setError("Adj nevet a kasszának."); return; }
    if (registers.some((item) => item.name.toLocaleLowerCase("hu") === clean.toLocaleLowerCase("hu") && item.id !== editingId)) {
      setError("Már létezik ilyen nevű kassza."); return;
    }
    if (editingId) {
      setRegisters((items) => items.map((item) => item.id === editingId ? { ...item, name: clean, color } : item));
    } else {
      setRegisters((items) => [...items, { id: crypto.randomUUID(), name: clean, color, active: true, invoicingRequired:registerInvoicingRequired }]);
    }
    closeModal(()=>setEditorOpen(false));
  }
  function toggleRegister(id: string) {
    setRegisters((items) => items.map((item) => item.id === id ? { ...item, active: !item.active } : item));
  }
  function openTypeCreate() { setEditingTypeId(null); setTypeName(""); setTypePrice(""); setTypeError(""); setTypeEditorOpen(true); }
  function openTypeEdit(item: SessionType) { setEditingTypeId(item.id); setTypeName(item.name); setTypePrice(String(item.price)); setTypeError(""); setTypeEditorOpen(true); }
  function saveType(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = typeName.trim(); const parsed = Number(typePrice.trim());
    if (!clean) { setTypeError("Adj nevet az alkalomtípusnak."); return; }
    if (!/^\d+$/.test(typePrice.trim()) || !Number.isSafeInteger(parsed) || parsed < 0) { setTypeError("Az ár egész szám legyen, legalább 0 Ft."); return; }
    if (sessionTypes.some((item) => item.name.toLocaleLowerCase("hu") === clean.toLocaleLowerCase("hu") && item.id !== editingTypeId)) { setTypeError("Már létezik ilyen nevű alkalomtípus."); return; }
    if (editingTypeId) setSessionTypes((items) => items.map((item) => item.id === editingTypeId ? { ...item, name: clean, price: parsed } : item));
    else setSessionTypes((items) => [...items, { id: crypto.randomUUID(), name: clean, price: parsed, active: true }]);
    closeModal(()=>setTypeEditorOpen(false));
  }
  function toggleType(id: string) { setSessionTypes((items) => items.map((item) => item.id === id ? { ...item, active: !item.active } : item)); }

  return (
    <main className="app-shell">
      <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
        <div className="brand"><div className="brand-mark"><Activity size={23} strokeWidth={3} /></div><span>Repwise</span><button className="mobile-close icon-button" onClick={() => setMobileNav(false)} aria-label="Menü bezárása"><X size={19} /></button></div>
        <div className="workspace-label">MUNKATERÜLET</div>
        <nav className="nav-list">
          {nav.map((item) => {
            const Icon = item.icon; const isExpanded = expanded.includes(item.label); const hasChildren = Boolean(item.children);
            return <div key={item.label}>
              <button className={`nav-item ${active === item.label ? "nav-active" : ""}`} onClick={() => hasChildren ? (item.label==="Áttekintés"&&setActive("Áttekintés"),toggle(item.label),setMobileNav(false)) : (item.label==="Vendégek"&&(setSelectedGuestId(null),setGuestNotesDraft(""),setBalancePage(false),setBalanceHistory(false),setGuestSearch(""),setGuestListPage(1)),setActive(item.label), setMobileNav(false))}>
                <Icon size={18} strokeWidth={1.9} /><span>{item.label}</span>{hasChildren && <ChevronDown className={isExpanded ? "chevron-rotated" : ""} size={16} />}
              </button>
              {hasChildren && isExpanded && <div className="subnav">{item.children?.map((child) =>
                <button key={child} className={`subnav-item ${active === child ? "subnav-active" : ""}`} onClick={() => {if(active==="Vendégek"&&child!=="Vendégek"){setSelectedGuestId(null);setGuestNotesDraft("");}setActive(child); setMobileNav(false);}}>
                  <span className="subnav-dot" />{child==="Számlázási beállítások"?"Számlázás":child}
                </button>)}</div>}
            </div>;
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="profile-row"><div className="avatar">GÁ</div><div className="profile-copy"><strong>Gyuris Ádám</strong><span>Személyi edző</span></div><Power size={16}/></div>
        </div>
      </aside>
      {mobileNav && <button className="mobile-scrim" onClick={() => setMobileNav(false)} aria-label="Menü bezárása" />}
      <section className="main-area">
        <header className="topbar">
          <button className="mobile-menu icon-button" onClick={() => setMobileNav(true)} aria-label="Menü megnyitása"><Menu size={21} /></button>
          <div className="breadcrumb"><span>Repwise</span><ChevronRight size={15} /><strong>{active}</strong></div>
          <div className="global-search" onKeyDown={e=>{if(e.key==="Escape"){setGlobalSearchOpen(false);(e.currentTarget.querySelector("input") as HTMLInputElement|null)?.blur();}if(e.key==="Enter"&&globalSearchResults[0])openGlobalSearchResult(globalSearchResults[0]);}}>
            <Search size={18}/>
            <input aria-label="Globális keresés" placeholder="Keresés minden oldalon..." value={globalSearch} onFocus={()=>setGlobalSearchOpen(true)} onBlur={()=>setGlobalSearchOpen(false)} onChange={e=>{setGlobalSearch(e.target.value);setGlobalSearchOpen(true);}}/>
            {globalSearch&&<button type="button" className="global-search-clear" aria-label="Keresés törlése" onClick={()=>{setGlobalSearch("");setGlobalSearchOpen(true);}}><X size={15}/></button>}
            {globalSearchOpen&&globalSearch.trim()&&<div className="global-search-results">{globalSearchResults.length?globalSearchResults.map((item,i)=><button type="button" key={item.target+"-"+item.label+"-"+i} className="global-search-result" onMouseDown={e=>e.preventDefault()} onClick={()=>openGlobalSearchResult(item)}><span><strong>{item.label}</strong><small>{item.detail}</small></span><ChevronRight size={16}/></button>):<div className="global-search-empty">Nincs találat erre a keresésre.</div>}</div>}
          </div>
          <div className="top-actions"><button className="date-chip"><CalendarDays size={16} />2026. november 30.</button><button className="icon-button notification-button" aria-label="Értesítések"><Bell size={18} /><i /></button><button className="primary-button" onClick={() => {if(!isDayOpen){setSaleDayWarning(true);return;}setSaleError("");setSaleOpen(true);}}><Plus size={18} />Értékesítés</button></div>
        </header>

        {active === "Naptár" ? (<div className="page-content settings-page calendar-page"><div className="page-heading calendar-heading"><div><div className="eyebrow">IDŐPONTKEZELÉS</div><h1>Naptár</h1><p className="muted">Vendégek időpontjai, egyetlen áttekinthető naptárban.</p></div></div><div className="calendar-layout"><section className="calendar-month-card"><div className="calendar-month-toolbar"><div><h2>{calendarMonth.toLocaleDateString("hu-HU",{month:"long",year:"numeric"})}</h2><p className="muted">Válassz egy napot a napi időpontok megtekintéséhez.</p></div><div className="calendar-month-nav"><button type="button" onClick={()=>setCalendarMonth(new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()-1,1))} aria-label="Előző hónap"><ChevronLeft size={19}/></button><button type="button" onClick={()=>{const d=new Date();setCalendarMonth(new Date(d.getFullYear(),d.getMonth(),1));setSelectedCalendarDate(calendarDateKey(d));}}>Ma</button><button type="button" onClick={()=>setCalendarMonth(new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+1,1))} aria-label="Következő hónap"><ChevronRight size={19}/></button></div></div><div className="calendar-grid calendar-weekdays">{["H","K","Sze","Cs","P","Szo","V"].map((x,i)=><div key={i}>{x}</div>)}</div><div className="calendar-grid calendar-days">{Array.from({length:(new Date(calendarMonth.getFullYear(),calendarMonth.getMonth(),1).getDay()+6)%7},(_,i)=><div className="calendar-day-empty" key={"empty"+i}/>).concat(Array.from({length:new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+1,0).getDate()},(_,i)=>i+1).map(n=>{const d=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth(),n),key=calendarDateKey(d),count=appointments.filter(x=>x.dateKey===key).length;return <button type="button" key={key} className={`calendar-day ${selectedCalendarDate===key?"is-selected":""} ${key===todayKey?"is-today":""}`} onClick={()=>setSelectedCalendarDate(key)}><span>{n}</span>{count>0&&<i className="calendar-day-dots"><b/>{count>1&&<b/>}{count>2&&<b/>}</i>}</button>}))}</div><div className="calendar-legend"><span><i className="calendar-legend-dot"/>Időponttal rendelkező nap</span><span><i className="calendar-legend-today"/>Mai nap</span></div></section><section className="calendar-day-card"><div className="calendar-day-header"><div><span className="eyebrow">KIVÁLASZTOTT NAP</span><h2>{new Date(selectedCalendarDate+"T12:00:00").toLocaleDateString("hu-HU",{weekday:"long",year:"numeric",month:"long",day:"numeric"})}</h2><p className="muted">{calendarAppointments.length} időpont</p></div><button className="primary-button calendar-add-button" onClick={openAppointmentCreate}><Plus size={17}/>Időpont hozzáadása</button></div>{calendarAppointments.length?<div className="calendar-appointment-list">{calendarAppointments.map(x=><article className="calendar-appointment" key={x.id}><div className="calendar-appointment-time"><strong>{x.startTime}</strong><span>{x.endTime}</span></div><div className="calendar-appointment-info"><strong>{x.guestName}</strong>{x.note&&<p>{x.note}</p>}</div><div className="calendar-appointment-actions"><button type="button" className="calendar-edit-button" onClick={()=>openAppointmentEdit(x)} aria-label="Időpont szerkesztése"><Pencil size={16}/></button><button type="button" className="calendar-delete-button" onClick={()=>setConfirmAction({kind:"appointment",id:x.id})} aria-label="Időpont törlése"><Trash2 size={16}/></button></div></article>)}</div>:<div className="calendar-empty"><div><CalendarDays size={25}/></div><strong>Még nincs időpont erre a napra</strong><p>Adj hozzá egy vendéget és egy időintervallumot.</p><button type="button" className="calendar-empty-add" onClick={openAppointmentCreate}><Plus size={16}/>Első időpont hozzáadása</button></div>}</section></div></div>) : active === "Pénzügyek" ? (<div className="page-content settings-page report-page">
          <div className="page-heading"><div><div className="eyebrow">KIMUTATÁSOK</div><h1>Pénzügyi riport</h1><p className="muted">Forgalom, kasszánkénti bevételek és vendégegyenlegek egy helyen.</p></div></div>
          <div className="report-filter-card"><label className="traffic-date-label">Kezdő dátum<input type="date" className="text-field" value={reportStart} max={reportEnd} onChange={e=>setReportStart(e.target.value)}/></label><label className="traffic-date-label">Záró dátum<input type="date" className="text-field" value={reportEnd} min={reportStart} onChange={e=>setReportEnd(e.target.value)}/></label><div className="report-period-label"><CalendarDays size={17}/><span>{new Date(reportStart+"T12:00:00").toLocaleDateString("hu-HU")} – {new Date(reportEnd+"T12:00:00").toLocaleDateString("hu-HU")}</span></div></div>
          <div className="report-kpis">
            <article className="report-kpi report-kpi-primary"><span>Összforgalom</span><strong>{money.format(reportTurnover)}</strong><small>{reportSales.length} értékesítési tranzakció</small></article>
            <article className="report-kpi"><span>Kintlévőségek</span><strong className="negative-money">{money.format(receivables)}</strong><small>Negatív vendégegyenlegek összege · jelenlegi állapot</small></article>
            <article className="report-kpi"><span>Túlfizetések</span><strong className="positive-money">{money.format(overpayments)}</strong><small>Pozitív vendégegyenlegek összege · jelenlegi állapot</small></article>
          </div>
          <section className="report-section"><div className="section-heading"><div><h2>Kasszánkénti forgalom</h2><p className="muted">A kiválasztott időszakban ténylegesen kasszára könyvelt összegek.</p></div></div><div className="report-register-grid">{reportRegisterTotals.length?reportRegisterTotals.map(r=><article className="report-register-card" key={r.id}><span className="report-register-name"><i style={{background:r.color}}/>{r.name}</span><strong>{money.format(r.amount)}</strong></article>):<div className="empty-sales">Nincs kasszaforgalom ebben az időszakban.</div>}</div></section>
          <div className="report-visual-grid">
          <section className="report-section report-chart-section"><div className="section-heading"><div><h2>Napi forgalom</h2><p className="muted">Napi értékesítések összege, kasszától függetlenül.</p></div></div>{reportSales.length?<div className="report-chart-wrap"><div className="report-chart-y"><span>{money.format(reportMax)}</span><span>{money.format(reportMax/2)}</span><span>0 Ft</span></div><svg className="report-chart" viewBox="0 0 800 180" preserveAspectRatio="none" role="img" aria-label="Napi forgalom grafikon"><line x1="0" y1="30" x2="800" y2="30"/><line x1="0" y1="90" x2="800" y2="90"/><line x1="0" y1="150" x2="800" y2="150"/>{reportDaily.length>1&&<polyline points={reportDaily.map((v,i)=>(i*800/Math.max(1,reportDaily.length-1))+","+ (150-(v/reportMax)*120)).join(" ")} fill="none" stroke="#4598df" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>}{reportDaily.map((v,i)=>{const x=i*800/Math.max(1,reportDaily.length-1);const y=150-(v/reportMax)*120;return <circle key={i} cx={x} cy={y} r="3.5" fill="#4598df"/>;})}</svg><div className="report-chart-x"><span>{new Date(reportStart+"T12:00:00").toLocaleDateString("hu-HU",{month:"short",day:"numeric"})}</span><span>{new Date(reportEnd+"T12:00:00").toLocaleDateString("hu-HU",{month:"short",day:"numeric"})}</span></div></div>:<div className="empty-sales">A kiválasztott időszakban nincs megjeleníthető forgalom.</div>}</section>
          <section className="report-section report-pie-section"><div className="section-heading"><div><h2>Bevétel kasszánként</h2><p className="muted">A kasszák részesedése a forgalomból.</p></div></div>{reportPie.length?<><div className="report-pie-wrap"><svg className="report-pie" viewBox="0 0 160 160" role="img" aria-label="Bevétel kasszánkénti megoszlása">{reportPie.map((r,i)=>{const length=r.share*reportPieCircumference;const offset=reportPie.slice(0,i).reduce((sum,x)=>sum+x.share*reportPieCircumference,0);return <circle key={r.id} cx="80" cy="80" r="58" fill="none" stroke={r.color||"#4598df"} strokeWidth="22" strokeDasharray={length+" "+(reportPieCircumference-length)} strokeDashoffset={-offset} transform="rotate(-90 80 80)"/>;})}</svg><div className="report-pie-total"><strong>{money.format(reportRegisterTotal)}</strong><span>Összes bevétel</span></div></div><div className="report-pie-legend">{reportPie.map(r=><div className="report-pie-legend-row" key={r.id}><i style={{background:r.color||"#4598df"}}/><span>{r.name}</span><strong>{money.format(r.amount)}</strong><small>{Math.round(r.share*100)}%</small></div>)}</div></>:<div className="empty-sales">Nincs kasszára könyvelt bevétel ebben az időszakban.</div>}</section>
        </div>
          <section className="report-section"><div className="section-heading"><div><h2>Tranzakciók</h2><p className="muted">{reportSales.length} tétel · legújabb elöl</p></div><strong className="report-list-total">{money.format(reportTurnover)}</strong></div>{reportSales.length?<><div className="table-scroll"><table className="traffic-table history-table"><thead><tr><th>Dátum, idő</th><th>Vendég</th><th>Alkalomtípus és ára</th><th>Kassza / fizetés</th><th>Számlázva</th></tr></thead><tbody>{reportSales.slice((reportSalesPage-1)*pageSize,reportSalesPage*pageSize).map(x=><tr key={x.id}><td>{new Date(x.createdAt).toLocaleString("hu-HU",{year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"})}</td><td>{x.guestName}</td><td><strong>{x.sessionName}</strong><br/><span>{money.format(x.price)}</span></td><td><span className="traffic-register"><i style={{background:x.paymentMethod==="balance"?"#92999b":x.registerColor||"#8d9aa2"}}/>{salePaymentLabel(x)}</span></td><td>{x.invoicingRequired===false?"-":<span className={x.invoiced?"invoice-pill invoiced":"invoice-pill pending"}>{x.invoiced?"Igen":"Nem"}</span>}</td></tr>)}</tbody></table></div><Pagination total={reportSales.length} page={reportSalesPage} setPage={setReportSalesPage} size={pageSize} setSize={setPageSize}/></>:<div className="empty-sales"><div className="empty-sales-icon"><FileText size={20}/></div><span>A kiválasztott időszakban még nincs értékesítés.</span></div>}</section>
        </div>
        ) : active === "Számlázás" ? (<div className="page-content settings-page"><div className="page-heading"><div><div className="eyebrow">NAPI ADMINISZTRÁCIÓ</div><h1>Számlázás</h1><p className="muted">{overdueDay?"Az elmaradt nap számlázatlan értékesítései.":"A mai számlázatlan értékesítések."}</p></div></div>{invoiceDaySales.filter(x=>x.invoicingRequired!==false&&!x.invoiced).length?<div className="type-list">{invoiceDaySales.filter(x=>x.invoicingRequired!==false&&!x.invoiced).map(x=><article className="type-row" key={x.id}><div className="type-main"><strong>{x.guestName}</strong><span>{x.sessionName} · {new Date(x.createdAt).toLocaleTimeString("hu-HU",{hour:"2-digit",minute:"2-digit"})}</span></div><b className="type-price">{money.format(x.price)}</b><button className="primary-button" onClick={()=>setConfirmAction({kind:"invoice",id:x.id})}>Kiállítás</button></article>)}</div>:<div className="empty-sales"><div className="empty-sales-icon"><Check size={20}/></div><span>{overdueDay?"Az elmaradt napon nincs számlázatlan értékesítés.":"Ma nincs számlázatlan értékesítés."}</span></div>}</div>
        ) : active === "Forgalom" ? (<div className="page-content settings-page">
          <div className="page-heading"><div><div className="eyebrow">NAPI BEVÉTELEK</div><h1>Forgalom</h1><p className="muted">Részletes értékesítési napló és kasszánkénti összesítés.</p></div></div>
          <div className="traffic-toolbar"><label className="traffic-date-label">Vizsgált nap<input type="date" className="text-field" value={trafficDate} onChange={e=>setTrafficDate(e.target.value)}/></label><div className="traffic-total"><span>Értékesítések összesen</span><strong>{money.format(cashSales(selectedSales).reduce((a,x)=>a+(x.registerAmount??x.price),0))}</strong></div></div>
          <section className="traffic-summary"><div className="section-heading"><div><h2>Kasszánkénti összesítő</h2><p className="muted">Nyitó, értékesítés, befizetés, kivét és záróösszeg.</p></div></div>
            <div className="table-scroll"><table className="traffic-table"><thead><tr><th>Kassza</th><th>Nyitó</th><th>Értékesítés</th><th>Befizetés</th><th>Kivét</th><th>Elméleti záró</th><th>Tényleges záró</th></tr></thead><tbody>{registers.filter(r=>r.active||selectedSales.some(x=>x.registerId===r.id)||selectedMovements.some(x=>x.registerId===r.id)).map(r=>{const opening=trafficDay?.opening[r.id]||0;const rs=registerSaleAmount(selectedSales,r.id);const ms=selectedMovements.filter(x=>x.registerId===r.id);const plus=ms.filter(x=>x.amount>0).reduce((a,x)=>a+x.amount,0);const minus=ms.filter(x=>x.amount<0).reduce((a,x)=>a+Math.abs(x.amount),0);const closing=trafficDay?.closedAt?trafficDay.closing?.[r.id]:undefined;return <tr key={r.id}><td><span className="traffic-register"><i style={{background:r.color}}/>{r.name}{!r.active&&<small>Inaktív</small>}</span></td><td>{money.format(opening)}</td><td>{money.format(rs)}</td><td className="positive-money">{money.format(plus)}</td><td className="negative-money">{money.format(minus)}</td><td><strong>{money.format(opening+rs+plus-minus)}</strong></td><td>{closing===undefined?"—":money.format(closing)}</td></tr>})}</tbody></table></div>
          </section>
          <section className="traffic-summary"><div className="section-heading"><div><h2>Értékesítések</h2><p className="muted">{selectedSales.length} tranzakció · legújabb elöl</p></div></div>
          {selectedSales.length?(<><div className="table-scroll"><table className="traffic-table"><thead><tr><th>Időpont</th><th>Vendég</th><th>Alkalomtípus</th><th>Kassza</th><th>Összeg</th><th>Számlázás</th></tr></thead><tbody>{selectedSales.slice((historySalesPage-1)*pageSize,historySalesPage*pageSize).map(x=><tr key={x.id}><td>{new Date(x.createdAt).toLocaleTimeString("hu-HU",{hour:"2-digit",minute:"2-digit"})}</td><td><strong>{x.guestName}</strong></td><td>{x.sessionName}</td><td><span className="traffic-register"><i style={{background:x.paymentMethod==="balance"?"#92999b":x.registerColor||"#8d9aa2"}}/>{salePaymentLabel(x)}</span></td><td><strong>{money.format(x.price)}</strong></td><td>{x.invoicingRequired===false?"-":<span className={x.invoiced?"invoice-pill invoiced":"invoice-pill pending"}>{x.invoiced?"Számlázva":"Számlázatlan"}</span>}</td></tr>)}</tbody></table></div><Pagination total={selectedSales.length} page={trafficSalesPage} setPage={setTrafficSalesPage} size={pageSize} setSize={setPageSize}/></>):<div className="empty-sales"><div className="empty-sales-icon"><FileText size={20}/></div><span>A kiválasztott napon nem történt értékesítés.</span></div>}</section>
        </div>
        ) : active === "Pénzmozgás" ? (<div className="page-content settings-page movement-page">
          <div className="page-heading"><div><div className="eyebrow">KASSZAMŰVELETEK</div><h1>Pénzmozgás</h1><p className="muted">Befizetések és kasszából történő kivétek.</p></div><button className="primary-button" onClick={()=>startMovement()} disabled={!isDayOpen}><Plus size={18}/>Új pénzmozgás</button></div>
          <div className="traffic-toolbar"><label className="traffic-date-label">Vizsgált nap<input type="date" className="text-field" value={trafficDate} onChange={e=>setTrafficDate(e.target.value)}/></label><div className="traffic-total"><span>Napi nettó pénzmozgás</span><strong>{money.format(selectedMovements.reduce((a,x)=>a+x.amount,0))}</strong></div></div>
          {!isDayOpen&&trafficDate===todayKey&&<div className="register-info"><div className="register-info-icon"><Clock3 size={19}/></div><p>Új pénzmozgás csak nyitott napon rögzíthető.</p></div>}
          {selectedMovements.length?<div className="movement-table-card"><div className="movement-table-heading"><div><h2>Rögzített pénzmozgások</h2><p className="muted">{selectedMovements.length} tétel · időrendi sorrendben</p></div><strong>{money.format(selectedMovements.reduce((a,x)=>a+x.amount,0))}</strong></div><div className="table-scroll"><table className="traffic-table movement-table"><thead><tr><th>Időpont</th><th>Kassza</th><th>Típus</th><th>Megjegyzés</th><th>Összeg</th><th>Művelet</th></tr></thead><tbody>{selectedMovements.slice((historyMovementsPage-1)*pageSize,historyMovementsPage*pageSize).map(x=><tr key={x.id}><td>{new Date(x.createdAt).toLocaleTimeString("hu-HU",{hour:"2-digit",minute:"2-digit"})}</td><td><span className="traffic-register"><i style={{background:registers.find(r=>r.id===x.registerId)?.color||"#8d9aa2"}}/>{x.registerName}</span></td><td><span className={x.amount>0?"movement-type-in":"movement-type-out"}>{x.amount>0?"Befizetés":"Kivét"}</span></td><td>{x.note}</td><td className={x.amount>0?"positive-money":"negative-money"}>{money.format(x.amount)}</td><td>{isDayOpen&&trafficDate===todayKey?<div className="history-actions"><button type="button" className="history-edit" onClick={()=>startMovement(x)} title="Szerkesztés" aria-label="Pénzmozgás szerkesztése"><Pencil size={17}/></button><button type="button" className="history-delete" onClick={()=>removeMovement(x.id)} title="Törlés" aria-label="Pénzmozgás törlése"><Trash2 size={17}/></button></div>:"Csak olvasható"}</td></tr>)}</tbody></table></div></div>:<div className="empty-sales movement-empty"><div className="empty-sales-icon"><ArrowDownLeft size={20}/></div><strong>Nincs rögzített pénzmozgás</strong><span>A kiválasztott napon még nem történt befizetés vagy kivét.</span></div>}
        </div>
        ) : active === "Előzmények" ? (<div className="page-content settings-page"><div className="page-heading"><div><div className="eyebrow">TRANZAKCIÓK</div><h1>Előzmények</h1><p className="muted">Az értékesítések időrendi listája.</p></div></div><div className="traffic-toolbar"><label className="traffic-date-label">Dátum szűrése<input type="date" className="text-field" value={trafficDate} onChange={e=>setTrafficDate(e.target.value)}/></label><div className="traffic-total"><span>Tranzakciók ezen a napon</span><strong>{selectedSales.length} db</strong></div></div>{selectedSales.length?<><div className="table-scroll"><table className="traffic-table history-table"><thead><tr><th>Dátum, idő</th><th>Vendég</th><th>Alkalomtípus és ára</th><th>Kassza</th><th>Számlázva</th><th>Műveletek</th></tr></thead><tbody>{selectedSales.map(x=><tr key={x.id}><td>{new Date(x.createdAt).toLocaleString("hu-HU",{year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"})}</td><td>{x.guestName}</td><td><strong>{x.sessionName}</strong><br/><span>{money.format(x.price)}</span></td><td><span className="traffic-register"><i style={{background:x.registerColor}}/>{salePaymentLabel(x)}</span></td><td>{x.invoicingRequired===false?"-":<span className={x.invoiced?"invoice-pill invoiced":"invoice-pill pending"}>{x.invoiced?"Igen":"Nem"}</span>}</td><td>{dayHistory.some(d=>d.dateKey===trafficDate&&d.closedAt)||day?.dateKey===trafficDate&&Boolean(day.closedAt)?"Lezárt nap":<div className="history-actions"><button type="button" className="history-edit" onClick={()=>editSale(x)} title="Szerkesztés" aria-label="Tranzakció szerkesztése"><Pencil size={17}/></button><button type="button" className="history-delete" onClick={()=>deleteSale(x)} title="Törlés" aria-label="Tranzakció törlése"><Trash2 size={17}/></button></div>}</td></tr>)}</tbody></table></div><Pagination total={selectedSales.length} page={historySalesPage} setPage={setHistorySalesPage} size={pageSize} setSize={setPageSize}/></>:<div className="empty-sales"><div className="empty-sales-icon"><FileText size={20}/></div><span>Ezen a napon még nincs értékesítés.</span></div>}<section className="traffic-summary history-movement-section"><div className="section-heading"><div><h2>Pénzmozgások</h2><p className="muted">{selectedMovements.length} pénzmozgás ezen a napon</p></div></div>{selectedMovements.length?<><div className="table-scroll"><table className="traffic-table history-table"><thead><tr><th>Dátum, idő</th><th>Kassza</th><th>Típus</th><th>Megjegyzés</th><th>Összeg</th></tr></thead><tbody>{selectedMovements.map(x=><tr key={x.id}><td>{new Date(x.createdAt).toLocaleString("hu-HU",{year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"})}</td><td><span className="traffic-register"><i style={{background:registers.find(r=>r.id===x.registerId)?.color||"#8d9aa2"}}/>{x.registerName}</span></td><td><span className={x.amount>0?"movement-type-in":"movement-type-out"}>{x.amount>0?"Befizetés":"Kivét"}</span></td><td>{x.note}</td><td className={x.amount>0?"positive-money":"negative-money"}>{money.format(x.amount)}</td></tr>)}</tbody></table></div><Pagination total={selectedMovements.length} page={historyMovementsPage} setPage={setHistoryMovementsPage} size={pageSize} setSize={setPageSize}/></>:<div className="empty-sales"><span>Ezen a napon nem történt külön pénzmozgás.</span></div>}</section></div>
        ) : active === "Zárások" ? (<div className="page-content settings-page logs-page">
          <div className="page-heading"><div><div className="eyebrow">ARCHÍVUM</div><h1>Zárások</h1><p className="muted">Minden lezárt nap összefoglalója és részletes forgalma.</p></div></div>
          {logDays.length?<div className="log-layout">
            <div className="log-day-list">{logDays.slice((logDaysPage-1)*pageSize,logDaysPage*pageSize).map(item=><button type="button" key={item.dateKey} className={selectedLogDate===item.dateKey?"log-day-card selected":"log-day-card"} onClick={()=>setSelectedLogDate(item.dateKey)}><span><strong>{new Date(item.dateKey+"T12:00:00").toLocaleDateString("hu-HU",{year:"numeric",month:"long",day:"numeric"})}</strong><small>Nyitás {new Date(item.openedAt).toLocaleTimeString("hu-HU",{hour:"2-digit",minute:"2-digit"})} · Zárás {item.closedAt?new Date(item.closedAt).toLocaleTimeString("hu-HU",{hour:"2-digit",minute:"2-digit"}):"—"}</small></span><b>{money.format(sales.filter(x=>x.dateKey===item.dateKey).reduce((a,x)=>a+x.price,0))}</b><ChevronRight size={18}/></button>)}<Pagination total={logDays.length} page={logDaysPage} setPage={setLogDaysPage} size={pageSize} setSize={setPageSize}/></div>
            {selectedLogDay&&<section className="log-detail">
              <div className="section-heading"><div><h2>{new Date(selectedLogDay.dateKey+"T12:00:00").toLocaleDateString("hu-HU",{year:"numeric",month:"long",day:"numeric"})}</h2><p className="muted">Lezárt nap · csak olvasható</p></div></div>
              <div className="log-stats">
                <article className="log-stat"><span>Összes forgalom</span><strong>{money.format(logSales.reduce((a,x)=>a+x.price,0))}</strong></article>
                <article className="log-stat"><span>Felhasznált alkalmak</span><strong>{logSales.length} db</strong></article>
                <article className="log-stat"><span>Nyitás időpontja</span><strong>{new Date(selectedLogDay.openedAt).toLocaleTimeString("hu-HU",{hour:"2-digit",minute:"2-digit"})}</strong></article>
                <article className="log-stat"><span>Zárás időpontja</span><strong>{selectedLogDay.closedAt?new Date(selectedLogDay.closedAt).toLocaleTimeString("hu-HU",{hour:"2-digit",minute:"2-digit"}):"—"}</strong></article>
              </div>
              <div className="section-heading log-table-heading"><div><h2>Kasszánkénti forgalom</h2><p className="muted">Nyitó, értékesítés, befizetés, kivét és záróösszeg.</p></div></div>
              <div className="table-scroll"><table className="traffic-table"><thead><tr><th>Kassza</th><th>Nyitó</th><th>Értékesítés</th><th>Befizetés</th><th>Kivét</th><th>Elméleti záró</th><th>Tényleges záró</th></tr></thead><tbody>{registers.map(r=>{const opening=selectedLogDay.opening[r.id]||0;const rs=logSales.filter(x=>x.registerId===r.id).reduce((a,x)=>a+x.price,0);const ms=logMovements.filter(x=>x.registerId===r.id);const plus=ms.filter(x=>x.amount>0).reduce((a,x)=>a+x.amount,0);const minus=ms.filter(x=>x.amount<0).reduce((a,x)=>a+Math.abs(x.amount),0);const closing=selectedLogDay.closing?.[r.id];return <tr key={r.id}><td><span className="traffic-register"><i style={{background:r.color}}/>{r.name}</span></td><td>{money.format(opening)}</td><td>{money.format(rs)}</td><td className="positive-money">{money.format(plus)}</td><td className="negative-money">{money.format(minus)}</td><td><strong>{money.format(opening+rs+plus-minus)}</strong></td><td>{closing===undefined?"—":money.format(closing)}</td></tr>})}</tbody></table></div>
            </section>}
          </div>:<div className="empty-sales"><div className="empty-sales-icon"><Activity size={20}/></div><span>Még nincs lezárt nap.</span></div>}
        </div>
        ) : active === "Vendégek" ? (
          <div className="page-content settings-page">
            {selectedGuestId && guests.some((g) => g.id === selectedGuestId) ? (() => {
              const guest = guests.find((g) => g.id === selectedGuestId)!;
              const guestSales = sales.filter((sale) => sale.guestId === guest.id).sort((a,b) => new Date(b.createdAt).getTime()-new Date(a.createdAt).getTime());
              const guestSessionSales = guestSales.filter((sale) => sale.sessionName !== "Egyenlegfeltöltés");
              const guestTotal = guestSales.reduce((sum,sale)=>sum+(sale.sessionName==="Egyenlegfeltöltés"?sale.price:sale.paymentMethod==="balance"?0:(sale.registerAmount??sale.price)),0); const balance=guestBalance(guest.id); const ledger=guestLedger(guest.id); let runningBalance=0; let resetIndex=-1; ledger.forEach((entry,index)=>{runningBalance+=entry.amount;if(runningBalance===0)resetIndex=index;}); const currentLedger=balance===0?[]:ledger.slice(resetIndex+1);
              return <>
                {!balancePage&&<div className="page-heading"><div><div className="eyebrow">VENDÉG ADATLAP</div><h1>{guest.name}</h1><p className="muted">Vendégadatok és korábbi tranzakciók.</p></div><div className="guest-heading-actions"><button className="secondary-button" onClick={() => {setSelectedGuestId(null);setGuestNotesDraft("");}}>Vissza a vendégekhez</button>{guest.isActive===false?<button type="button" className="guest-activate-button" onClick={()=>toggleGuestActive(guest.id,true)}><Power size={17}/>Aktiválás</button>:<><button type="button" className="guest-deposit-button" onClick={openDeposit} disabled={!isDayOpen}><Wallet size={17}/>Befizetés</button><button type="button" className="guest-deactivate-button" onClick={()=>toggleGuestActive(guest.id,false)}><Ban size={17}/>Inaktiválás</button><button className="primary-button" onClick={() => openGuestEdit(guest)}><Pencil size={16}/>Szerkesztés</button></>}</div></div>}
                {!balancePage&&<div className="guest-overview-row"><section className="guest-profile-card"><div className="guest-avatar">{guest.name.slice(0,1).toLocaleUpperCase("hu")}</div><div className="guest-details"><div><span>Telefonszám</span><strong>{guest.phone || "Nincs megadva"}</strong></div><div><span>E-mail cím</span><strong>{guest.email || "Nincs megadva"}</strong></div><div><span>Lakcím</span><strong>{guest.address || "Nincs megadva"}</strong></div></div></section><button type="button" className={balance<0?"guest-balance-tile is-negative":balance>0?"guest-balance-tile is-positive":"guest-balance-tile is-zero"} onClick={()=>{setBalanceHistory(false);setBalancePage(true);}}><span>Aktuális egyenleg</span><strong>{money.format(balance)}</strong><small>Részletek <ChevronRight size={14}/></small></button></div>}
                {!balancePage&&<section className="guest-notes-card" style={{marginTop:20,padding:22,background:"#fff",border:"1px solid #e8ece8",borderRadius:16}}>
                  <div style={{marginBottom:12}}><h2 style={{fontSize:18,margin:0}}>Megjegyzések</h2><p className="muted" style={{margin:"6px 0 0"}}>Személyes edzői jegyzetek és fontos tudnivalók.</p></div>
                  <div className="guest-notes-toolbar" role="toolbar" aria-label="Szövegformázás">
                    <button type="button" title="Félkövér" aria-label="Félkövér" onMouseDown={e=>e.preventDefault()} onClick={()=>formatGuestNotes("bold")}><Bold size={17}/></button>
                    <button type="button" title="Dőlt" aria-label="Dőlt" onMouseDown={e=>e.preventDefault()} onClick={()=>formatGuestNotes("italic")}><Italic size={17}/></button>
                    <button type="button" title="Aláhúzott" aria-label="Aláhúzott" onMouseDown={e=>e.preventDefault()} onClick={()=>formatGuestNotes("underline")}><Underline size={17}/></button>
                    <span className="guest-notes-color-label">Szövegszín</span>
                    {["#26352b","#c44747","#2873b9","#39834a","#9a6ac4","#d18a28"].map(color=><button key={color} type="button" className="guest-notes-color" style={{"--note-color":color} as React.CSSProperties} title={"Szövegszín: "+color} aria-label={"Szövegszín: "+color} onMouseDown={e=>e.preventDefault()} onClick={()=>formatGuestNotes("foreColor",color)}><span/></button>)}
                  </div>
                  <div id="guest-notes-editor" className="guest-notes-editor" contentEditable suppressContentEditableWarning role="textbox" aria-label="Megjegyzések szerkesztése" aria-multiline="true" data-placeholder="Ide írhatod a vendéggel kapcsolatos fontos megjegyzéseket..." onInput={e=>setGuestNotesDraft(e.currentTarget.innerHTML)}/>
                  <div style={{display:"flex",justifyContent:"flex-end",marginTop:12}}><button type="button" className="primary-button" onClick={()=>saveGuestNotes(guest.id)}>Mentés</button></div>
                </section>}
                {balancePage&&<section className="balance-detail-page"><div className="balance-detail-heading"><button className="secondary-button" onClick={()=>setBalancePage(false)}><ArrowLeft size={16}/> Vissza</button><div><h2>Aktuális egyenleg</h2><strong className={balance<0?"negative-money":balance>0?"positive-money":"is-zero"}>{money.format(balance)}</strong></div><button type="button" className="secondary-button balance-history-button" onClick={()=>setBalanceHistory(true)}><History size={16}/> Egyenlegváltozások</button></div>{balanceHistory?([...ledger].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice((balanceLedgerPage-1)*pageSize,balanceLedgerPage*pageSize).map(x=><article className="balance-entry-row" key={x.id}><div className="balance-entry-copy"><strong>{x.description}</strong><span>{new Date(x.createdAt).toLocaleString("hu-HU")}</span></div><b className={x.amount<0?"negative-money":"positive-money"}>{x.amount>0?"+":""}{money.format(x.amount)}</b></article>)):(currentLedger.length?currentLedger.slice((balanceLedgerPage-1)*pageSize,balanceLedgerPage*pageSize).map(x=><article className="balance-entry-row" key={x.id}><div className="balance-entry-copy"><strong>{x.description}</strong><span>{new Date(x.createdAt).toLocaleString("hu-HU")}</span></div><b className={x.amount<0?"negative-money":"positive-money"}>{x.amount>0?"+":""}{money.format(x.amount)}</b></article>):<div className="empty-sales"><span>Az aktuális egyenleghez még nincs megjeleníthető tétel.</span></div>)}{(balanceHistory?ledger.length:currentLedger.length)>0&&<Pagination total={balanceHistory?ledger.length:currentLedger.length} page={balanceLedgerPage} setPage={setBalanceLedgerPage} size={pageSize} setSize={setPageSize}/>}</section>}
                {!balancePage&&<div className="section-heading guest-history-heading"><div><h2>Tranzakciós előzmények</h2><p className="muted">A vendég korábbi értékesítései, időrendben.</p></div></div>}
                {!balancePage&& (guestSales.length ? <><div className="guest-history-summary"><div><span>Összes alkalom</span><strong>{guestSessionSales.length}</strong></div><div><span>Összes értékesítés</span><strong>{money.format(guestTotal)}</strong></div></div><div className="table-scroll guest-history-table-wrap"><table className="traffic-table"><thead><tr><th>Dátum</th><th>Alkalom</th><th>Kassza</th><th>Összeg</th><th>Számlázás</th></tr></thead><tbody>{guestSales.slice((guestSalesPage-1)*pageSize,guestSalesPage*pageSize).map((sale)=><tr key={sale.id}><td>{new Date(sale.createdAt).toLocaleString("hu-HU",{year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"})}</td><td>{sale.sessionName}</td><td><span className="traffic-register"><i style={{background:sale.registerColor||"#8d9aa2"}}/>{salePaymentLabel(sale)}</span></td><td className="positive-money">{money.format(sale.price)}</td><td>{sale.invoicingRequired===false?"-":<span className={sale.invoiced?"invoice-pill invoiced":"invoice-pill pending"}>{sale.invoiced?"Számlázva":"Számlázatlan"}</span>}</td></tr>)}</tbody></table></div><Pagination total={guestSales.length} page={guestSalesPage} setPage={setGuestSalesPage} size={pageSize} setSize={setPageSize}/></> : <div className="empty-sales guest-history-empty"><div className="empty-sales-icon"><FileText size={20}/></div><span>Ehhez a vendéghez még nem tartozik értékesítés.</span></div>)}
                {!balancePage&&<footer className="page-footer"><span>Repwise <span className="footer-separator">·</span> Személyes forgalomkezelő</span><span>Egyszerűen. Átláthatóan.</span></footer>}
              </>;
            })() : <>
              <div className="page-heading"><div><div className="eyebrow">MUNKATERÜLET</div><h1>Vendégek</h1><p className="muted">A vendégeid adatainak áttekintése és kezelése.</p></div><button className="primary-button" onClick={openGuestCreate}><Plus size={18}/>Új vendég</button></div>
              <div className="guest-toolbar"><div className="guest-search"><Search size={18}/><input aria-label="Keresés név alapján" placeholder="Keresés név alapján..." value={guestSearch} onChange={(e) => setGuestSearch(e.target.value)}/></div><span className="guest-count">{guests.length} vendég</span></div>
              {guests.filter((g) => g.name.toLocaleLowerCase("hu").includes(guestSearch.trim().toLocaleLowerCase("hu"))).length ? (<><div className="guest-grid">{guests.filter((g) => g.name.toLocaleLowerCase("hu").includes(guestSearch.trim().toLocaleLowerCase("hu"))).sort((a,b)=>Number(a.isActive===false)-Number(b.isActive===false)||a.name.localeCompare(b.name,"hu")).slice((guestListPage-1)*pageSize,guestListPage*pageSize).map((guest) => <button className={`guest-card ${guest.isActive===false?"guest-card-inactive":""}`} key={guest.id} onClick={() => {setGuestNotesDraft(guest.notes||"");setSelectedGuestId(guest.id);}}><span className="guest-avatar">{guest.name.slice(0,1).toLocaleUpperCase("hu")}</span><span className="guest-card-copy"><strong>{guest.name}</strong><small>{guest.isActive===false?"Inaktív vendég":guest.phone || "Nincs telefonszám megadva"}</small></span><ChevronRight size={18}/></button>)}</div><Pagination total={guests.filter((g) => g.name.toLocaleLowerCase("hu").includes(guestSearch.trim().toLocaleLowerCase("hu"))).length} page={guestListPage} setPage={setGuestListPage} size={pageSize} setSize={setPageSize}/></>) : <div className="guest-empty"><div className="register-empty-icon"><Users size={24}/></div><strong>{guestSearch ? "Nincs ilyen nevű vendég" : "Még nincsenek vendégeid"}</strong><p>{guestSearch ? "Próbálj másik keresőkifejezést." : "Hozd létre az első vendégedet az Új vendég gombbal."}</p>{!guestSearch && <button className="secondary-button" onClick={openGuestCreate}><Plus size={15}/>Első vendég létrehozása</button>}</div>}
              <footer className="page-footer"><span>Repwise <span className="footer-separator">·</span> Személyes forgalomkezelő</span><span>Egyszerűen. Átláthatóan.</span></footer>
            </>}
          </div>
        ) : active === "Bérletek" ? (
          <div className="page-content settings-page">
            <div className="page-heading"><div><div className="eyebrow">BEÁLLÍTÁSOK</div><h1>Bérletek</h1><p className="muted">Itt kezelheted az értékesítésnél választható alkalomtípusokat és áraikat.</p></div><button className="primary-button" onClick={openTypeCreate}><Plus size={18} />Új bérlet</button></div>
            <div className="register-info"><div className="register-info-icon"><FileText size={19} /></div><p>A bérletek itt az alkalomtípusokat jelentik. Minden értékesítésnél egy alkalomtípus választható. A módosított ár az új értékesítésekre érvényes.</p></div>
            <section className="register-section">
              <div className="register-section-title"><div><h2>Aktív alkalomtípusok</h2><p className="muted">Ezek választhatók az új értékesítéseknél.</p></div><span className="count-pill">{sessionTypes.filter((t) => t.active).length} db</span></div>
              {sessionTypes.some((t) => t.active) ? <div className="type-list">{sessionTypes.filter((t) => t.active).map((item) => <article className="type-row" key={item.id}><div className="type-main"><strong>{item.name}</strong><span>Aktív alkalomtípus</span></div><b className="type-price">{money.format(item.price)}</b><button className="icon-action edit-action" onClick={() => openTypeEdit(item)} aria-label={item.name+" szerkesztése"} title="Szerkesztés"><Pencil size={16}/></button><button className="icon-action deactivate-action" onClick={() => toggleType(item.id)} aria-label={item.name+" inaktiválása"} title="Inaktiválás"><Ban size={17}/></button></article>)}</div> : <div className="register-empty"><div className="register-empty-icon"><FileText size={23} /></div><strong>Még nincs aktív alkalomtípus</strong><p>Hozd létre az elsőt az „Új bérlet” gombbal.</p><button className="secondary-button" onClick={openTypeCreate}><Plus size={15} />Első alkalomtípus létrehozása</button></div>}
            </section>
            <details className="register-section inactive-section inactive-collapsible">
              <summary className="register-section-title"><h2>Inaktív bérletek</h2><span className="count-pill">{sessionTypes.filter((t) => !t.active).length} db</span></summary>
              {sessionTypes.some((t) => !t.active) ? <div className="type-list">{sessionTypes.filter((t) => !t.active).map((item) => <article className="type-row inactive-type" key={item.id}><div className="type-main"><strong>{item.name}</strong><span>Inaktív alkalomtípus</span></div><b className="type-price">{money.format(item.price)}</b><button className="icon-action edit-action" onClick={() => openTypeEdit(item)} aria-label={item.name+" szerkesztése"} title="Szerkesztés"><Pencil size={16}/></button><button className="icon-action restore-action" onClick={() => toggleType(item.id)} aria-label={item.name+" újraaktiválása"} title="Újraaktiválás"><Power size={16}/></button></article>)}</div> : <div className="inactive-empty">Nincsenek inaktív bérletek.</div>}
            </details>
            <footer className="page-footer"><span>Repwise <span className="footer-separator">·</span> Személyes forgalomkezelő</span><span>Egyszerűen. Átláthatóan.</span></footer>
          </div>
         ) : active === "Számlázási beállítások" ? (<div className="page-content settings-page"><div className="page-heading"><div><div className="eyebrow">BEÁLLÍTÁSOK</div><h1>Számlázás</h1><p className="muted">Állítsd be, hogy minden értékesített alkalomhoz kötelező legyen-e számla.</p></div></div><section className="invoice-setting-card"><div className="invoice-setting-copy"><div className="invoice-setting-icon"><FileText size={21}/></div><div><h2>Minden alkalom kötelezően számlázandó</h2><p className="muted">{invoiceRequired?"Bekapcsolva: a számlázatlan alkalmak megjelennek a Számlázás menüben, és a nap lezárásához rendezni kell őket.":"Kikapcsolva: az új értékesítések nem kerülnek a Számlázás menübe, és számla nélkül is lezárható a nap."}</p></div></div><button type="button" role="switch" aria-checked={invoiceRequired} className={invoiceRequired?"setting-switch is-on":"setting-switch"} onClick={()=>setInvoiceRequired(v=>!v)}><span/></button></section><div className="register-info"><div className="register-info-icon"><CircleHelp size={19}/></div><p>A beállítás az új értékesítésekre érvényes. A korábban rögzített alkalmak megőrzik az akkori számlázási szabályt.</p></div></div> ) : active === "Műveletek" ? (
          <div className="page-content settings-page">
            <div className="page-heading"><div><div className="eyebrow">BEÁLLÍTÁSOK</div><h1>Műveletek</h1><p className="muted">Karbantartási és tesztelési műveletek a napi működéshez.</p></div></div>
            <section className="operations-card">
              <div className="operations-card-copy">
                <div className="operations-card-icon"><RotateCcw size={21}/></div>
                <div><h2>Napi nullázás</h2><p className="muted">Törli az összes tranzakciót, és visszaállítja a mai napot "Zárva" állapotba.</p></div>
              </div>
              <button type="button" className="operations-reset-button" onClick={()=>setResetConfirmOpen(true)}><RotateCcw size={17}/>Indítás</button>
            </section>
          </div>
) : active === "Kasszák" ? (
          <div className="page-content settings-page">
            <div className="page-heading"><div><div className="eyebrow">BEÁLLÍTÁSOK</div><h1>Kasszák</h1><p className="muted">Kezeld a kasszáidat és azok megjelenését.</p></div><button className="primary-button" onClick={openCreate}><Plus size={18} />Új kassza</button></div>
            <div className="register-info"><div className="register-info-icon"><Palette size={19} /></div><p>Minden kasszához saját színt választhatsz. Az inaktivált kasszák a korábbi adatokban továbbra is láthatók maradnak.</p></div>
            <section className="register-section">
              <div className="register-section-title"><div><h2>Aktív kasszák</h2><p className="muted">Ezek jelennek meg az új értékesítéseknél és pénzmozgásoknál.</p></div><span className="count-pill">{registers.filter((r) => r.active).length} db</span></div>
              {registers.some((r) => r.active) ? <div className="register-grid">{registers.filter((r) => r.active).map((item) =>
                <article className="register-card" key={item.id}>
                  <div className="register-card-top"><div className="register-card-name"><span className="register-color" style={{ background: item.color }} /><h3>{item.name}</h3></div><span className="register-status active-status">Aktív</span></div>
                  <div className="register-card-actions"><button className="icon-action edit-action" onClick={() => openEdit(item)} title="Szerkesztés" aria-label={item.name+" szerkesztése"}><Pencil size={16}/></button><button className="icon-action deactivate-action" onClick={() => toggleRegister(item.id)} title="Kassza inaktiválása" aria-label={item.name+" inaktiválása"}><Ban size={17}/></button></div>
                </article>)}</div> : <div className="register-empty"><div className="register-empty-icon"><Wallet size={23} /></div><strong>Még nincs aktív kasszád</strong><p>Hozd létre az első kasszádat az „Új kassza” gombbal.</p><button className="secondary-button" onClick={openCreate}><Plus size={15} />Első kassza létrehozása</button></div>}
            </section>
            <details className="register-section inactive-section inactive-collapsible">
              <summary className="register-section-title"><h2>Inaktív kasszák</h2><span className="count-pill">{registers.filter((r) => !r.active).length} db</span></summary>
              {registers.some((r) => !r.active) ? <div className="register-grid">{registers.filter((r) => !r.active).map((item) =>
                <article className="register-card inactive-card" key={item.id}>
                  <div className="register-card-top"><div className="register-card-name"><span className="register-color" style={{ background: item.color }} /><h3>{item.name}</h3></div><span className="register-status inactive-status">Inaktív</span></div>
                  <div className="register-card-actions"><button className="icon-action edit-action" onClick={() => openEdit(item)} title="Szerkesztés" aria-label={item.name+" szerkesztése"}><Pencil size={16}/></button><button className="icon-action restore-action" onClick={() => toggleRegister(item.id)} title="Kassza újraaktiválása" aria-label={item.name+" újraaktiválása"}><Power size={16}/></button></div>
                </article>)}</div> : <div className="inactive-empty">Nincsenek inaktív kasszák.</div>}
            </details>
            <footer className="page-footer"><span>Repwise <span className="footer-separator">·</span> Személyes forgalomkezelő</span><span>Egyszerűen. Átláthatóan.</span></footer>
          </div>
        ) : active === "Áttekintés" ? (
          <div className="page-content dashboard-page">
            <div className="dashboard-welcome"><div><div className="eyebrow">SZEMÉLYES VEZÉRLŐPULT</div><h1>Szia, Ádám! 👋</h1><p className="muted">Itt van minden fontos információ a mai napodhoz.</p></div><div className="dashboard-live"><span className="clock-dot"/><span>{budapestTime}</span></div></div>
            <div className="dashboard-status-row">
              <button className={`dashboard-day-card ${overdueDay?"is-overdue":isDayOpen?"is-open":"is-closed"}`} onClick={() => openDayDialog(isDayOpen||overdueDay?"close":"open")}><span className="dashboard-day-icon"><Clock3 size={22}/></span><span className="dashboard-day-copy"><small>NAPI ÁLLAPOT</small><strong>{overdueDay?"Elmaradt zárás":isDayOpen?"Nyitva":"Zárva"}</strong><em>{overdueDay?"Elmaradt nap lezárása":isDayOpen?"Nap lezárása":"Nap megnyitása"}</em></span><ChevronRight size={19}/></button>
              <div className="dashboard-date-card"><span className="dashboard-card-icon"><CalendarDays size={21}/></span><div><small>MAI DÁTUM</small><strong>{new Date().toLocaleDateString("hu-HU",{year:"numeric",month:"long",day:"numeric",weekday:"long"})}</strong><span>Legyen eredményes napod!</span></div></div>
            </div>
            <div className="dashboard-feature-grid">
              <button type="button" className="dashboard-next-card" onClick={()=>{setActive("Naptár");setSelectedCalendarDate(nextAppointment?.dateKey||todayKey);setCalendarMonth(new Date((nextAppointment?.dateKey||todayKey)+"T12:00:00"));}}>
                <div className="dashboard-feature-top"><span className="dashboard-feature-icon"><CalendarDays size={21}/></span><span className="dashboard-feature-label">KÖVETKEZŐ EDZÉS</span><span className="dashboard-feature-arrow"><ChevronRight size={17}/></span></div>
                {nextAppointment?<><strong className="dashboard-next-name">{nextAppointment.guestName}</strong><div className="dashboard-next-time"><Clock3 size={16}/><span>{new Date(nextAppointment.dateKey+"T12:00:00").toLocaleDateString("hu-HU",{month:"long",day:"numeric",weekday:"long"})} · {nextAppointment.startTime}</span></div><span className="dashboard-next-hint">Részletek megtekintése a naptárban</span></>:<><strong className="dashboard-next-name">Még nincs következő edzés</strong><span className="dashboard-next-hint">Rögzíts egy új időpontot a naptárban.</span></>}
              </button>
              <div className="dashboard-summary-card"><div className="dashboard-feature-top"><span className="dashboard-feature-icon"><Wallet size={21}/></span><span className="dashboard-feature-label">MAI FORGALOM</span></div><strong className="dashboard-summary-value">{money.format(todayTurnover)}</strong><span className="dashboard-summary-note">{todaySales.length} rögzített értékesítés ma</span><button type="button" onClick={()=>setActive("Forgalom")}>Forgalom megtekintése <ChevronRight size={15}/></button></div>
              <div className="dashboard-summary-card"><div className="dashboard-feature-top"><span className="dashboard-feature-icon"><Users size={21}/></span><span className="dashboard-feature-label">AKTÍV VENDÉGEK</span></div><strong className="dashboard-summary-value">{activeGuests.length}</strong><span className="dashboard-summary-note">Aktív vendég a nyilvántartásban</span><button type="button" onClick={()=>setActive("Vendégek")}>Vendégek megtekintése <ChevronRight size={15}/></button></div>
            </div>
            <div className="dashboard-traffic-row">
              <section className="dashboard-section dashboard-register-section"><div className="dashboard-section-heading"><div><span className="eyebrow">NAPI ÖSSZESÍTŐ</span><h2>Kasszák mai forgalma</h2></div><span className="dashboard-section-date">MA</span></div>
                {registers.filter(r=>r.active).length?<div className="dashboard-register-grid">{registers.filter(r=>r.active).map(r=><div className="dashboard-register" key={r.id}><span className="register-color" style={{background:r.color}}/><strong>{r.name}</strong><b>{money.format(registerSaleAmount(todaySales,r.id))}</b></div>)}</div>:<div className="empty-registers"><div className="empty-icon"><Wallet size={22}/></div><div><strong>Még nincsenek kasszák</strong><p>A kezdéshez hozz létre egy kasszát a Beállításokban.</p></div><button className="secondary-button" onClick={()=>{setActive("Kasszák");setExpanded(["Beállítások"]);}}>Kasszák beállítása <ChevronRight size={15}/></button></div>}
              </section>
              <section className="dashboard-section dashboard-recent-section"><div className="dashboard-section-heading"><div><span className="eyebrow">TRANZAKCIÓK</span><h2>Utolsó 3 tranzakció</h2></div><button type="button" className="dashboard-text-link" onClick={()=>setActive("Előzmények")}>Összes megtekintése <ChevronRight size={15}/></button></div>
                {todaySales.length?<div className="dashboard-recent-list">{[...todaySales].sort((a,b)=>new Date(b.createdAt).getTime()-new Date(a.createdAt).getTime()).slice(0,3).map(x=><article className="dashboard-recent-item" key={x.id}><span className="dashboard-recent-avatar">{x.guestName.slice(0,1).toLocaleUpperCase("hu")}</span><div><strong>{x.guestName}</strong><small>{x.sessionName} · {new Date(x.createdAt).toLocaleTimeString("hu-HU",{hour:"2-digit",minute:"2-digit"})}</small></div><b>{money.format(x.price)}</b></article>)}</div>:<div className="dashboard-empty-recent">Ma még nem történt tranzakció.</div>}
              </section>
            </div>
            <footer className="page-footer"><span>Repwise <span className="footer-separator">·</span> Személyes forgalomkezelő</span><span>Egyszerűen. Átláthatóan.</span></footer>
          </div>
        ) : (
          <div className="page-content">
            <div className="page-heading"><div><div className="eyebrow">ÜDVÖZLÜNK A REPWISE-BAN</div><h1>{active}</h1><p className="muted">Lássuk, hogyan alakul a mai napod.</p></div><div className="live-clock"><span className="clock-dot" /><Clock3 size={19} /><span>{budapestTime}</span></div></div>
            <div className="status-strip"><button className={`status-card ${overdueDay?"status-overdue":isDayOpen?"status-open":"status-closed"}`} onClick={() => openDayDialog(isDayOpen||overdueDay?"close":"open")}><div className="status-symbol"><Clock3 size={21} /></div><div className="status-copy"><span>NAPI ÁLLAPOT</span><strong>{overdueDay?"Elmaradt zárás":isDayOpen?"Nyitva":"Zárva"}</strong></div><span className="status-action">{overdueDay?"Elmaradt nap lezárása":isDayOpen?"Nap lezárása":"Nap megnyitása"} <ChevronRight size={15} /></span></button><div className="date-note"><span className="date-note-label">MAI DÁTUM</span><strong>2026. november 30., hétfő</strong><span>A napod még csak most kezdődik.</span></div></div>
            <div className="section-heading"><div><h2>Mai értékesítések</h2><p className="muted">Kasszánkénti napi forgalom</p></div><span className="section-tag">MAI NAP</span></div>
            {registers.filter((r) => r.active).length ? <div className="dashboard-register-grid">{registers.filter((r) => r.active).map((r) => <div className="dashboard-register" key={r.id}><span className="register-color" style={{ background: r.color }} /><strong>{r.name}</strong><b>{money.format(registerSaleAmount(todaySales,r.id))}</b></div>)}</div> : <div className="empty-registers"><div className="empty-icon"><Wallet size={22} /></div><div><strong>Még nincsenek kasszák</strong><p>A kezdéshez hozz létre egy kasszát a Beállításokban.</p></div><button className="secondary-button" onClick={() => { setActive("Kasszák"); setExpanded(["Beállítások"]); }}>Kasszák beállítása <ChevronRight size={15} /></button></div>}
            <div className="section-heading recent-heading"><div><h2>Legutóbbi értékesítések</h2><p className="muted">A mai nap utolsó 3 tranzakciója</p></div></div>{todaySales.length?<div className="type-list">{todaySales.slice(0,3).map(x=><article className="type-row" key={x.id}><div className="type-main"><strong>{x.guestName}</strong><span>{x.sessionName} · {new Date(x.createdAt).toLocaleTimeString("hu-HU",{hour:"2-digit",minute:"2-digit"})}</span></div><b className="type-price">{money.format(x.price)}</b></article>)}</div>:<div className="empty-sales"><div className="empty-sales-icon"><FileText size={20}/></div><span>Ma még nem történt értékesítés.</span></div>}
            <footer className="page-footer"><span>Repwise <span className="footer-separator">·</span> Személyes forgalomkezelő</span><span>Egyszerűen. Átláthatóan.</span></footer>
          </div>
        )}
      </section>

      {guestEditorOpen && <div className={`modal-backdrop ${modalClosing?"modal-exit":""}`} onMouseDown={(event) => { if (event.target === event.currentTarget) closeModal(()=>setGuestEditorOpen(false)); }}>
        <form className="sale-modal register-modal" onSubmit={saveGuest} role="dialog" aria-modal="true" aria-labelledby="guest-modal-title">
          <div className="modal-head"><div><span className="eyebrow">VENDÉG ADATAI</span><h2 id="guest-modal-title">{editingGuestId ? "Vendég szerkesztése" : "Új vendég"}</h2></div><button type="button" className="icon-button" onClick={() => closeModal(()=>setGuestEditorOpen(false))} aria-label="Bezárás"><X size={20}/></button></div>
          <label className="field-label" htmlFor="guest-name">Név *</label><input id="guest-name" className="text-field" autoFocus maxLength={100} placeholder="Vendég teljes neve" value={guestName} onChange={(e) => {setGuestName(e.target.value);setGuestError("");}}/>
          <label className="field-label" htmlFor="guest-phone">Telefonszám</label><input id="guest-phone" className="text-field" placeholder="+36 ..." value={guestPhone} onChange={(e) => setGuestPhone(e.target.value)}/>
          <label className="field-label" htmlFor="guest-email">E-mail cím</label><input id="guest-email" type="email" className="text-field" placeholder="nev@email.hu" value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)}/>
          <label className="field-label" htmlFor="guest-address">Lakcím</label><textarea id="guest-address" className="text-field guest-address-field" rows={2} placeholder="Lakcím (szabad szöveges)" value={guestAddress} onChange={(e) => setGuestAddress(e.target.value)}/>
          {guestError && <p className="field-error">{guestError}</p>}
          <div className="modal-actions"><button type="button" className="cancel-button" onClick={() => closeModal(()=>setGuestEditorOpen(false))}>Mégsem</button><button type="submit" className="primary-button"><Check size={16}/>{editingGuestId ? "Módosítások mentése" : "Vendég létrehozása"}</button></div>
        </form>
      </div>}

      {typeEditorOpen && <div className={`modal-backdrop ${modalClosing?"modal-exit":""}`} onMouseDown={(event) => { if (event.target === event.currentTarget) closeModal(()=>setTypeEditorOpen(false)); }}>
        <form className="sale-modal register-modal" onSubmit={saveType} role="dialog" aria-modal="true" aria-labelledby="type-modal-title">
          <div className="modal-head"><div><span className="eyebrow">ALKALOMTÍPUS BEÁLLÍTÁSA</span><h2 id="type-modal-title">{editingTypeId ? "Alkalomtípus szerkesztése" : "Új bérlet"}</h2></div><button type="button" className="icon-button" onClick={() => closeModal(()=>setTypeEditorOpen(false))} aria-label="Bezárás"><X size={20} /></button></div>
          <label className="field-label" htmlFor="type-name">Alkalomtípus neve</label><input id="type-name" className="text-field" autoFocus maxLength={40} placeholder="Pl. Normál, Páros, Kedvezményes" value={typeName} onChange={(e) => { setTypeName(e.target.value); setTypeError(""); }} />
          <label className="field-label" htmlFor="type-price">Ár (Ft)</label><input id="type-price" className="text-field" inputMode="numeric" placeholder="Pl. 4000" value={typePrice} onChange={(e) => { setTypePrice(e.target.value); setTypeError(""); }} />
          {typeError && <p className="field-error">{typeError}</p>}
          <div className="modal-actions"><button type="button" className="cancel-button" onClick={() => closeModal(()=>setTypeEditorOpen(false))}>Mégsem</button><button type="submit" className="primary-button"><Check size={16} />{editingTypeId ? "Módosítások mentése" : "Alkalomtípus létrehozása"}</button></div>
        </form>
      </div>}

      {editorOpen && <div className={`modal-backdrop ${modalClosing?"modal-exit":""}`} onMouseDown={(event) => { if (event.target === event.currentTarget) closeModal(()=>setEditorOpen(false)); }}>
        <form className="sale-modal register-modal" onSubmit={saveRegister} role="dialog" aria-modal="true" aria-labelledby="register-modal-title">
          <div className="modal-head"><div><span className="eyebrow">KASSZA BEÁLLÍTÁSA</span><h2 id="register-modal-title">{editingId ? "Kassza szerkesztése" : "Új kassza"}</h2></div><button type="button" className="icon-button" onClick={() => closeModal(()=>setEditorOpen(false))} aria-label="Bezárás"><X size={20} /></button></div>
          <label className="field-label" htmlFor="register-name">Kassza neve</label><input id="register-name" className="text-field" autoFocus maxLength={40} placeholder="Pl. Készpénz, Bankkártya" value={name} onChange={(e) => { setName(e.target.value); setError(""); }} />
          {!editingId&&<label className="register-invoice-check"><input type="checkbox" checked={registerInvoicingRequired} onChange={e=>setRegisterInvoicingRequired(e.target.checked)}/><span><strong>Számlázandó</strong><small>Az ezen a kasszán rögzített eladások számlázást igényelnek.</small></span></label>}<div className="field-label color-label">Kassza színe</div><div className="color-options">{colors.map((c) => <button type="button" key={c.value} className={`color-option ${color === c.value ? "color-selected" : ""}`} style={{ "--swatch": c.value } as React.CSSProperties} onClick={() => setColor(c.value)} aria-label={c.label} title={c.label}><span /></button>)}</div>
          {error && <p className="field-error">{error}</p>}
          <div className="modal-actions"><button type="button" className="cancel-button" onClick={() => closeModal(()=>setEditorOpen(false))}>Mégsem</button><button type="submit" className="primary-button"><Check size={16} />{editingId ? "Módosítások mentése" : "Kassza létrehozása"}</button></div>
        </form>
      </div>}

      {appointmentOpen&&<div className={`modal-backdrop ${modalClosing?"modal-exit":""}`} onMouseDown={e=>{if(e.target===e.currentTarget)closeModal(()=>setAppointmentOpen(false));}}><form className="sale-modal register-modal appointment-modal" onSubmit={saveAppointment} role="dialog" aria-modal="true" aria-labelledby="appointment-title"><div className="modal-head"><div><span className="eyebrow">NAPTÁR</span><h2 id="appointment-title">{editingAppointmentId?"Időpont szerkesztése":"Új időpont"}</h2></div><button type="button" className="icon-button" onClick={()=>closeModal(()=>setAppointmentOpen(false))} aria-label="Bezárás"><X size={20}/></button></div><label className="field-label" htmlFor="appointment-guest">Vendég</label><select id="appointment-guest" className="text-field" value={appointmentGuestId} onChange={e=>setAppointmentGuestId(e.target.value)}><option value="">Válassz vendéget...</option>{guests.filter(g=>g.isActive!==false).map(g=><option key={g.id} value={g.id}>{g.name}{g.phone?" · "+g.phone:""}</option>)}</select><label className="field-label" htmlFor="appointment-date">Dátum</label><input id="appointment-date" type="date" className="text-field" value={appointmentDate} onChange={e=>setAppointmentDate(e.target.value)}/><div className="appointment-time-grid"><div><label className="field-label" htmlFor="appointment-start">Kezdés</label><input id="appointment-start" type="time" className="text-field" value={appointmentStart} onChange={e=>setAppointmentStart(e.target.value)}/></div><div><label className="field-label" htmlFor="appointment-end">Befejezés</label><input id="appointment-end" type="time" className="text-field" value={appointmentEnd} onChange={e=>setAppointmentEnd(e.target.value)}/></div></div><label className="field-label" htmlFor="appointment-note">Megjegyzés (nem kötelező)</label><input id="appointment-note" className="text-field" maxLength={160} placeholder="Pl. első alkalom, kontroll..." value={appointmentNote} onChange={e=>setAppointmentNote(e.target.value)}/>{appointmentError&&<p className="field-error">{appointmentError}</p>}<div className="modal-actions"><button type="button" className="cancel-button" onClick={()=>closeModal(()=>setAppointmentOpen(false))}>Mégsem</button><button type="submit" className="primary-button"><Check size={16}/>{editingAppointmentId?"Módosítások mentése":"Időpont mentése"}</button></div></form></div>}
      {saleOpen&&<div className={`modal-backdrop ${modalClosing?"modal-exit":""}`} onMouseDown={e=>{if(e.target===e.currentTarget)closeModal(()=>setSaleOpen(false));}}><form className="sale-modal register-modal" onSubmit={createSale} role="dialog" aria-modal="true" aria-labelledby="sale-title"><div className="modal-head"><div><span className="eyebrow">ÚJ TRANZAKCIÓ</span><h2 id="sale-title">{editingSaleId?"Tranzakció szerkesztése":"Értékesítés"}</h2></div><button type="button" className="icon-button" onClick={()=>{closeModal(()=>setSaleOpen(false));setEditingSaleId(null);setSaleGuestId("");setSaleTypeId("");setSaleRegisterId("");setSalePaymentMethod("cash");setBalancePartAmount("0");setSaleError("");}} aria-label="Bezárás"><X size={20}/></button></div>{saleSuccess?<div className="sale-success-state" role="status" aria-live="polite"><div className="sale-success-mark"><svg viewBox="0 0 52 52" aria-hidden="true"><circle className="sale-success-circle" cx="26" cy="26" r="23"/><path className="sale-success-check" d="M15 27l7 7 15-16"/></svg></div><h3>{editingSaleId?"Módosítás sikeresen mentve":"Sikeres rögzítés!"}</h3><p>{editingSaleId?"A tranzakció adatai frissültek.":"A fizetés rögzítése megtörtént."}</p></div>:<>{!isDayOpen&&!editingSaleId?<div className="register-info"><div className="register-info-icon"><Clock3 size={19}/></div><p>Értékesítéshez először nyisd meg a napot a főoldali napi állapot kártyán.</p></div>:<><label className="field-label" htmlFor="sale-g">Vendég</label><select id="sale-g" className="text-field" value={saleGuestId} onChange={e=>{setSaleGuestId(e.target.value);const price=sessionTypes.find(t=>t.id===saleTypeId)?.price||0;const available=Math.min(Math.max(guestBalance(e.target.value),0),price);setBalancePartAmount(String(available));setSaleRegisterId("");setSalePaymentMethod(available>0?"balance":"cash");}}><option value="">Válassz vendéget...</option>{guests.filter(g=>g.isActive!==false).map(g=><option key={g.id} value={g.id}>{g.name}{g.phone?" · "+g.phone:""}</option>)}</select><label className="field-label" htmlFor="sale-t">Alkalomtípus</label><select id="sale-t" className="text-field" value={saleTypeId} onChange={e=>{setSaleTypeId(e.target.value);const price=sessionTypes.find(t=>t.id===e.target.value)?.price||0;const available=Math.min(Math.max(guestBalance(saleGuestId),0),price);setBalancePartAmount(String(available));setSaleRegisterId("");setSalePaymentMethod(available>0?"balance":"cash");}}><option value="">Válassz alkalomtípust...</option>{sessionTypes.filter(t=>t.active).map(t=><option key={t.id} value={t.id}>{t.name} · {money.format(t.price)}</option>)}</select><div className="field-label">Fizetés módja</div><div className="sale-register-options">{registers.filter(r=>r.active).map(r=><button type="button" key={r.id} className={saleRegisterId===r.id&&Number(balancePartAmount)<(sessionTypes.find(t=>t.id===saleTypeId)?.price||0)?"sale-register-option selected":"sale-register-option"} onClick={()=>{setSaleRegisterId(r.id);setSalePaymentMethod(Number(balancePartAmount)>0?"mixed":"cash");}}><span className="register-color" style={{background:r.color}}/>{r.name}</button>)}<button type="button" className={(salePaymentMethod==="balance"||salePaymentMethod==="mixed")?"sale-register-option selected balance-register-option":"sale-register-option balance-register-option"} onClick={()=>{const price=sessionTypes.find(t=>t.id===saleTypeId)?.price||0;const selected=salePaymentMethod==="balance"||salePaymentMethod==="mixed";if(selected){setBalancePartAmount("0");setSalePaymentMethod("cash");setSaleRegisterId("");}else{const available=Math.min(Math.max(guestBalance(saleGuestId),0),price);const amount=available>0?available:price;setBalancePartAmount(String(amount));setSalePaymentMethod(amount>=price&&price>0?"balance":"mixed");setSaleRegisterId("");}}}><span className="register-color" style={{background:"#92999b"}}/>Egyenleg</button></div>{(salePaymentMethod==="balance"||salePaymentMethod==="mixed")&&<><div className="balance-available"><span>Vendég jelenlegi egyenlege</span><strong>{money.format(guestBalance(saleGuestId))}</strong></div><label className="field-label" htmlFor="balance-part-amount">Egyenlegből felhasznált összeg (Ft)</label><input id="balance-part-amount" className="text-field" inputMode="numeric" min="0" max={sessionTypes.find(t=>t.id===saleTypeId)?.price||0} value={balancePartAmount} onChange={e=>{setBalancePartAmount(e.target.value);setSalePaymentMethod(Number(e.target.value)>0?(Number(e.target.value)>=(sessionTypes.find(t=>t.id===saleTypeId)?.price||0)?"balance":"mixed"):"cash");}}/></>}<div className="sale-total"><span>Fizetendő összeg</span><strong>{money.format(salePaymentMethod==="balance"?0:Math.max(0,(sessionTypes.find(t=>t.id===saleTypeId)?.price||0)-Number(balancePartAmount||0)))}</strong></div></>}{saleError&&<p className="field-error">{saleError}</p>}<div className="modal-actions"><button type="button" className="cancel-button" onClick={()=>{closeModal(()=>setSaleOpen(false));setEditingSaleId(null);}}>Mégsem</button><button type="submit" className="primary-button" disabled={(!isDayOpen&&!editingSaleId)||!saleGuestId||!saleTypeId||(salePaymentMethod!=="balance"&&Number(balancePartAmount)<(sessionTypes.find(t=>t.id===saleTypeId)?.price||0)&&!saleRegisterId)}>{editingSaleId?"Módosítások mentése":"Fizetés rögzítése"}</button></div></>}</form></div>}
      {depositOpen&&<div className="modal-backdrop"><form className="sale-modal register-modal movement-modal" onSubmit={saveDeposit}><h2>Befizetés rögzítése</h2><label className="field-label" htmlFor="deposit-amount">Összeg (Ft)</label><input id="deposit-amount" className="text-field" inputMode="numeric" value={depositAmount} onChange={e=>setDepositAmount(e.target.value)} placeholder="Pl. 3700"/><div className="field-label">Melyik kasszába érkezik?</div><div className="sale-register-options movement-register-options">{registers.filter(r=>r.active).map(r=><button type="button" key={r.id} className={depositRegisterId===r.id?"sale-register-option selected":"sale-register-option"} style={{"--register-color":r.color} as React.CSSProperties} onClick={()=>setDepositRegisterId(r.id)}><span className="register-color" style={{background:r.color}}/>{r.name}{depositRegisterId===r.id&&<Check size={16}/>}</button>)}</div>{depositError&&<p className="field-error">{depositError}</p>}<div className="modal-actions"><button type="button" className="cancel-button" onClick={()=>setDepositOpen(false)}>Mégsem</button><button className="primary-button">Befizetés</button></div></form></div>}
      {closedDayNotice&&<div className={`modal-backdrop ${modalClosing?"modal-exit":""}`} onMouseDown={e=>{if(e.target===e.currentTarget)closeModal(()=>setClosedDayNotice(false));}}><div className="sale-modal closed-day-modal" role="alertdialog" aria-modal="true" aria-labelledby="closed-day-title"><div className="closed-day-icon"><X size={25}/></div><div className="closed-day-copy"><h2 id="closed-day-title">A mai nap már le van zárva</h2><p>A lezárt napot nem lehet újra megnyitni. A napi adatok továbbra is elérhetők a Zárások menüpontban.</p></div><div className="modal-actions"><button type="button" className="primary-button" onClick={()=>closeModal(()=>setClosedDayNotice(false))}>Rendben</button></div></div></div>}
      {resetConfirmOpen&&<div className={`modal-backdrop confirm-backdrop ${modalClosing?"modal-exit":""}`} onMouseDown={e=>{if(e.target===e.currentTarget)closeModal(()=>setResetConfirmOpen(false));}}><div className="sale-modal confirm-modal reset-confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="reset-confirm-title" aria-describedby="reset-confirm-description"><div className="confirm-icon reset-warning-icon"><AlertTriangle size={25}/></div><div><h2 id="reset-confirm-title">Biztosan elindítod a napi nullázást?</h2><p id="reset-confirm-description">A mai nap összes tranzakciója és pénzmozgása törlődik, a mai nap zárása pedig kikerül a Riportok közül. A nap Zárva állapotba kerül, és újra megnyitható. <strong>Ez a folyamat nem visszafordítható.</strong></p></div><div className="modal-actions"><button type="button" className="cancel-button" onClick={()=>closeModal(()=>setResetConfirmOpen(false))}>Mégsem</button><button type="button" className="confirm-delete-button" onClick={resetToday}>Indítás</button></div></div></div>}
      {dayModal&&<div className={`modal-backdrop ${modalClosing?"modal-exit":""}`} onMouseDown={e=>{if(e.target===e.currentTarget)closeModal(()=>setDayModal(null));}}><form className="sale-modal register-modal" onSubmit={saveDay} role="dialog" aria-modal="true" aria-labelledby="day-title"><div className="modal-head"><div><span className="eyebrow">NAPI MŰVELET</span><h2 id="day-title">{dayModal==="open"?"Napi nyitás":overdueDay?"Elmaradt nap lezárása":"Napi zárás"}</h2></div><button type="button" className="icon-button" onClick={()=>closeModal(()=>setDayModal(null))} aria-label="Bezárás"><X size={20}/></button></div><p className="muted">{dayModal==="open"?"Add meg a kasszák nyitóösszegét. Üres mező = 0 Ft.":`Add meg a(z) ${new Date((day?.dateKey||todayKey)+"T12:00:00").toLocaleDateString("hu-HU")} záróösszegeit. Üres mező = elméleti összeg.`}</p>{registers.filter(r=>r.active).map(r=><div className="day-amount-row" key={r.id}><label htmlFor={"day-"+r.id}><span className="register-color" style={{background:r.color}}/>{r.name}</label><input id={"day-"+r.id} className="text-field" inputMode="numeric" placeholder={dayModal==="open"?"0 Ft":money.format(((dayModal==="close"?day?.opening[r.id]:0)||0)+registerSaleAmount(operationSales,r.id)+operationMovementNet(r.id))} value={dayAmounts[r.id]??""} onChange={e=>setDayAmounts(a=>({...a,[r.id]:e.target.value}))}/></div>)}<div className="modal-actions"><button type="button" className="cancel-button" onClick={()=>closeModal(()=>setDayModal(null))}>Mégsem</button><button type="submit" className="primary-button">{dayModal==="open"?"Nap megnyitása":"Nap lezárása"}</button></div></form></div>}
      {movementOpen&&<div className={`modal-backdrop ${modalClosing?"modal-exit":""}`} onMouseDown={e=>{if(e.target===e.currentTarget)closeModal(()=>setMovementOpen(false));}}><form className="sale-modal register-modal movement-modal" onSubmit={saveMovement} role="dialog" aria-modal="true" aria-labelledby="movement-title"><div className="modal-head"><div><span className="eyebrow">KASSZAMŰVELET</span><h2 id="movement-title">{editingMovementId?"Pénzmozgás szerkesztése":"Új pénzmozgás"}</h2></div><button type="button" className="icon-button" onClick={()=>closeModal(()=>setMovementOpen(false))} aria-label="Bezárás"><X size={20}/></button></div><div className="field-label">Melyik kasszát érinti?</div><div className="sale-register-options movement-register-options">{registers.filter(r=>r.active).map(r=><button type="button" key={r.id} className={movementRegisterId===r.id?"sale-register-option selected":"sale-register-option"} style={{"--register-color":r.color} as React.CSSProperties} onClick={()=>setMovementRegisterId(r.id)}><span className="register-color" style={{background:r.color}}/>{r.name}{movementRegisterId===r.id&&<Check size={16}/>}</button>)}</div><label className="field-label">Mozgás típusa</label><div className="movement-direction"><button type="button" className={movementDirection==="deposit"?"direction-choice selected":"direction-choice"} onClick={()=>setMovementDirection("deposit")}>Befizetés</button><button type="button" className={movementDirection==="withdrawal"?"direction-choice selected":"direction-choice"} onClick={()=>setMovementDirection("withdrawal")}>Kivét</button></div><label className="field-label" htmlFor="movement-amount">Összeg (Ft)</label><input id="movement-amount" className="text-field" inputMode="numeric" value={movementAmount} onChange={e=>setMovementAmount(e.target.value)} placeholder="Pl. 10000"/><label className="field-label" htmlFor="movement-note">Megjegyzés</label><input id="movement-note" className="text-field" maxLength={140} value={movementNote} onChange={e=>setMovementNote(e.target.value)} placeholder="A pénzmozgás oka"/>{movementError&&<p className="field-error">{movementError}</p>}<div className="modal-actions"><button type="button" className="cancel-button" onClick={()=>closeModal(()=>setMovementOpen(false))}>Mégsem</button><button type="submit" className="primary-button">Mentés</button></div></form></div>}{saleDayWarning&&<div className={`modal-backdrop confirm-backdrop ${modalClosing?"modal-exit":""}`} onMouseDown={e=>{if(e.target===e.currentTarget)closeModal(()=>setSaleDayWarning(false));}}><div className="sale-modal confirm-modal warning-modal" role="alertdialog" aria-modal="true" aria-labelledby="sale-day-warning-title"><div className="confirm-icon warning-icon"><Clock3 size={22}/></div><div><h2 id="sale-day-warning-title">A nap nincs megnyitva</h2><p>Értékesítés rögzítéséhez először nyisd meg a napot a főoldalon.</p></div><div className="modal-actions"><button type="button" className="primary-button" onClick={()=>closeModal(()=>setSaleDayWarning(false))}>Rendben</button></div></div></div>}{confirmAction&&<div className={`modal-backdrop confirm-backdrop ${modalClosing?"modal-exit":""}`} onMouseDown={e=>{if(e.target===e.currentTarget)closeModal(()=>setConfirmAction(null));}}><div className="sale-modal confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-description"><div className="confirm-icon">{confirmAction.kind==="invoice"?<Check size={22}/>:<Trash2 size={22}/>}</div><div><h2 id="confirm-title">{confirmAction.kind==="invoice"?"Számla kiállítva?":confirmAction.kind==="appointment"?"Időpont törlése?":"Biztosan törlöd?"}</h2><p id="confirm-description">{confirmAction.kind==="invoice"?"Megerősíted, hogy a számlát kiállítottad? A tranzakció számlázottként lesz megjelölve.":confirmAction.kind==="sale"?"A tranzakció véglegesen törlődik.":confirmAction.kind==="appointment"?"A kiválasztott időpont véglegesen törlődik.":"A pénzmozgás véglegesen törlődik."} {confirmAction.kind!=="invoice"?"Ezt a műveletet nem lehet visszavonni.":""}</p></div><div className="modal-actions"><button type="button" className="cancel-button" onClick={()=>closeModal(()=>setConfirmAction(null))}>Mégsem</button><button type="button" className="confirm-delete-button" onClick={()=>{if(confirmAction.kind==="sale"){setSales(xs=>xs.filter(x=>x.id!==confirmAction.id));setActionSuccess({title:"Tranzakció törölve",description:"A vendég egyenlege automatikusan frissült."});}else if(confirmAction.kind==="movement"){setMovements(xs=>xs.filter(x=>x.id!==confirmAction.id));setActionSuccess({title:"Pénzmozgás törölve",description:"A kassza egyenlege frissült."});}else if(confirmAction.kind==="appointment"){setAppointments(xs=>xs.filter(x=>x.id!==confirmAction.id));setToast("Időpont törölve.");}else{markInvoiced(confirmAction.id);setToast("Tranzakció számlázottnak jelölve.");}closeModal(()=>setConfirmAction(null));}}>{confirmAction.kind==="invoice"?"Igen, kiállítottam":"Törlés"}</button></div></div></div>}
{actionSuccess&&<div className={`action-success-backdrop ${actionSuccessClosing?"is-exiting":""}`} role="status" aria-live="polite"><div className="action-success-card"><div className={actionSuccess.reset?"action-success-trash":actionSuccess.lock?"action-success-lock "+actionSuccess.lock:"action-success-mark"}>{actionSuccess.reset?<Trash2 size={76} strokeWidth={1.7}/>:actionSuccess.lock?<svg viewBox="0 0 80 80" aria-hidden="true"><defs><linearGradient id="lockMetal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#a8df78"/><stop offset="1" stopColor="#4c9639"/></linearGradient><radialGradient id="lockGlow"><stop offset="0" stopColor="#8bcf65" stopOpacity=".34"/><stop offset="1" stopColor="#8bcf65" stopOpacity="0"/></radialGradient></defs><circle className="lock-aura" cx="40" cy="39" r="37" fill="url(#lockGlow)"/><circle className="lock-ripple" cx="40" cy="39" r="31"/><path className="lock-shackle" d="M27 37V25a13 13 0 0 1 26 0v12"/><rect className="lock-body" x="17" y="34" width="46" height="36" rx="9" fill="url(#lockMetal)"/><circle className="lock-keyhole" cx="40" cy="49" r="4"/><path className="lock-keyhole-stem" d="M40 52v7"/></svg>:<svg viewBox="0 0 52 52" aria-hidden="true"><circle className="sale-success-circle" cx="26" cy="26" r="23"/><path className="sale-success-check" d="M15 27l7 7 15-16"/></svg>}</div><h3>{actionSuccess.title}</h3><p>{actionSuccess.description}</p></div></div>}{toast&&<div className="repwise-toast" role="status">{toast}<button onClick={()=>setToast("")} aria-label="Bezárás"><X size={15}/></button></div>}
    </main>
  );
}
