const $ = (id) => document.getElementById(id);
const expressionEl = $("expression");
const resultEl = $("result");
const messageEl = $("displayMessage");
let expression = "";
let lastResult = 0;
let mode = "basic";
let angleMode = "DEG";
let memoryValue = 0;
let memoryHasValue = false;
let answerValue = 0;
let toastTimer;
let installPrompt = null;

const DB_NAME = "own-calculator-db";
const STORE = "calculations";
function openDB() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) return reject(new Error("IndexedDB is unavailable"));
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
        store.createIndex("createdAt", "createdAt");
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function dbAction(type, value) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, type === "get" ? "readonly" : "readwrite");
    const store = tx.objectStore(STORE);
    let req;
    if (type === "add") req = store.add(value);
    else if (type === "get") req = store.getAll();
    else if (type === "delete") req = store.delete(value);
    else if (type === "clear") req = store.clear();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}

function tokenize(input) {
  const s = input.replace(/×/g, "*").replace(/÷/g, "/").replace(/[−–]/g, "-").replace(/π/g, "pi");
  const tokens = [];
  let i = 0;
  while (i < s.length) {
    const rest = s.slice(i);
    if (/^\s+/.test(rest)) { i += rest.match(/^\s+/)[0].length; continue; }
    const number = rest.match(/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i);
    if (number) { tokens.push({type:"number", value:Number(number[0])}); i += number[0].length; continue; }
    const identifier = rest.match(/^[a-zA-Z]+/);
    if (identifier) { tokens.push({type:"name", value:identifier[0].toLowerCase()}); i += identifier[0].length; continue; }
    if ("+-*/^()%!".includes(s[i])) { tokens.push({type:"op", value:s[i]}); i++; continue; }
    throw new Error("Invalid character");
  }
  // Insert implicit multiplication: 2pi, 2(3), (2)(3), 2sin(30)
  const out = [];
  for (let j=0;j<tokens.length;j++) {
    const a=tokens[j], b=tokens[j+1];
    out.push(a);
    const aEnds = a && (a.type==="number" || a.value===")" || a.value==="!" || (a.type==="name" && ["pi","e"].includes(a.value)));
    const bStarts = b && (b.type==="number" || b.value==="(" || b.type==="name");
    if (aEnds && bStarts) out.push({type:"op",value:"*"});
  }
  return out;
}

function evaluate(input) {
  const t = tokenize(input);
  let p = 0;
  const peek = () => t[p];
  const eat = (v) => { if (peek()?.value === v) { p++; return true; } return false; };
  const factorial = (n) => {
    if (!Number.isInteger(n) || n < 0 || n > 170) throw new Error("Factorial needs an integer from 0 to 170");
    let r=1; for(let k=2;k<=n;k++) r*=k; return r;
  };
  const angle = (x) => angleMode === "DEG" ? x*Math.PI/180 : x;
  function primary() {
    const token=peek();
    if (!token) throw new Error("Incomplete expression");
    if (eat("+")) return primary();
    if (eat("-")) return -primary();
    if (eat("(")) { const v=additive(); if(!eat(")")) throw new Error("Missing closing bracket"); return v; }
    if (token.type==="number") { p++; return token.value; }
    if (token.type==="name") {
      p++;
      if(token.value==="pi") return Math.PI;
      if(token.value==="e") return Math.E;
      if(!eat("(")) throw new Error("Use parentheses after "+token.value);
      const x=additive();
      if(!eat(")")) throw new Error("Missing closing bracket");
      switch(token.value) {
        case "sqrt": if(x<0) throw new Error("Square root of a negative number"); return Math.sqrt(x);
        case "sin": return Math.sin(angle(x));
        case "cos": return Math.cos(angle(x));
        case "tan": return Math.tan(angle(x));
        case "asin": return angleMode==="DEG" ? Math.asin(x)*180/Math.PI : Math.asin(x);
        case "acos": return angleMode==="DEG" ? Math.acos(x)*180/Math.PI : Math.acos(x);
        case "atan": return angleMode==="DEG" ? Math.atan(x)*180/Math.PI : Math.atan(x);
        case "log": if(x<=0) throw new Error("Log input must be positive"); return Math.log10(x);
        case "ln": if(x<=0) throw new Error("Ln input must be positive"); return Math.log(x);
        case "abs": return Math.abs(x);
        case "floor": return Math.floor(x);
        case "ceil": return Math.ceil(x);
        case "round": return Math.round(x);
        case "exp": return Math.exp(x);
        default: throw new Error("Unknown function: "+token.value);
      }
    }
    throw new Error("Unexpected input");
  }
  function postfix() {
    let v=primary();
    while(eat("!") || eat("%")) { const op=t[p-1].value; v=op==="!"?factorial(v):v/100; }
    return v;
  }
  function power() { let v=postfix(); if(eat("^")) v=Math.pow(v,unary()); return v; }
  function unary() { if(eat("+")) return unary(); if(eat("-")) return -unary(); return power(); }
  function multiplicative() { let v=unary(); while(peek() && ["*","/"].includes(peek().value)){const op=t[p++].value;const r=unary();if(op==="/"&&r===0)throw new Error("Cannot divide by zero");v=op==="*"?v*r:v/r;}return v; }
  function additive() { let v=multiplicative(); while(peek()&&["+","-"].includes(peek().value)){const op=t[p++].value;const r=multiplicative();const percent=t[p-1]?.value==="%";const adjusted=percent?v*r:r;v=op==="+"?v+adjusted:v-adjusted;}return v; }
  if(!t.length) return 0;
  const value=additive();
  if(p!==t.length) throw new Error("Check your expression");
  if(!Number.isFinite(value)) throw new Error("Result is out of range");
  return value;
}

function format(value) {
  if (!Number.isFinite(value)) return "Error";
  const rounded = Number.parseFloat(value.toPrecision(12));
  return Object.is(rounded,-0) ? "0" : rounded.toLocaleString("en-US",{maximumFractionDigits:10,useGrouping:true});
}
function refresh() {
  const angleButton = $("angleBtn");
  if (angleButton) angleButton.textContent = angleMode;
  expressionEl.textContent = expression || "0";
  if (!expression) { resultEl.textContent="0"; messageEl.textContent=""; return; }
  try { resultEl.textContent = format(evaluate(expression)); messageEl.textContent=""; }
  catch(err) { resultEl.textContent="…"; messageEl.textContent = err.message; }
}
function currentValue() {
  if (!expression.trim()) return answerValue;
  return evaluate(expression);
}
function memoryAction(action) {
  try {
    if (action === "memory-clear") {
      memoryValue = 0; memoryHasValue = false; showToast("Memory cleared");
    } else if (action === "memory-recall") {
      if (!memoryHasValue) { showToast("Memory is empty"); return; }
      insert(String(memoryValue));
    } else if (action === "memory-add" || action === "memory-subtract") {
      const value = currentValue();
      memoryValue += action === "memory-add" ? value : -value;
      memoryHasValue = true;
      showToast(action === "memory-add" ? "Added to memory" : "Subtracted from memory");
    } else if (action === "answer") {
      insert(String(answerValue));
    }
  } catch (err) { showToast(err.message); }
}
function insert(value) {
  if (expression==="0" && /^[0-9.]$/.test(value)) expression="";
  expression += value;
  refresh();
}
function clear() { expression=""; refresh(); }
function removeLast() { expression=expression.slice(0,-1); refresh(); }
function toggleSign() {
  if(!expression) { expression="-"; }
  else if(expression.startsWith("-(") && expression.endsWith(")")) expression=expression.slice(2,-1);
  else expression="-("+expression+")";
  refresh();
}
function showToast(text) {
  const el=$("toast"); el.textContent=text; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove("show"),1900);
}
async function saveCalculation(expr, value) {
  try { await dbAction("add",{expression:expr,result:value,createdAt:Date.now()}); }
  catch(err) { console.error(err); showToast("Could not save history on this device"); }
}
async function calculate() {
  if(!expression.trim()) return;
  try {
    const expr=expression, value=evaluate(expr);
    lastResult=value;
    answerValue=value;
    await saveCalculation(expr, value);
    expression=String(Number.parseFloat(value.toPrecision(12)));
    refresh();
    showToast("Answer saved to history");
  } catch(err) { messageEl.textContent=err.message; showToast(err.message); }
}
async function renderHistory() {
  const list=$("historyList");
  try {
    const items=(await dbAction("get")).sort((a,b)=>b.createdAt-a.createdAt);
    const query=($("historySearch")?.value||"").trim().toLowerCase();
    const favorites=new Set(JSON.parse(localStorage.getItem("own-calculator-favorites")||"[]").map(String));
    const filtered=items.filter(item=>String(item.expression).toLowerCase().includes(query)||String(item.result).includes(query));
    $("historyCount").textContent=filtered.length+" / "+items.length+" calculations";
    if(!filtered.length){list.innerHTML='<div class="empty-history">No matching calculations.</div>';return;}
    list.replaceChildren();
    for(const item of filtered) {
      const card=document.createElement("article"); card.className="history-item";
      const exp=document.createElement("div"); exp.className="history-expression"; exp.textContent=item.expression;
      const res=document.createElement("div"); res.className="history-result";
      const value=document.createElement("span"); value.textContent=format(item.result);
      const actions=document.createElement("div"); actions.className="history-actions";
      const use=document.createElement("button"); use.textContent="Use"; use.addEventListener("click",()=>{expression=item.expression;refresh();closeHistory();});
      const fav=document.createElement("button"); fav.textContent=favorites.has(String(item.id))?"★":"☆"; fav.setAttribute("aria-label","Toggle favorite");
      fav.addEventListener("click",()=>{if(favorites.has(String(item.id)))favorites.delete(String(item.id));else favorites.add(String(item.id));localStorage.setItem("own-calculator-favorites",JSON.stringify([...favorites]));renderHistory();});
      const del=document.createElement("button"); del.textContent="Delete"; del.addEventListener("click",async()=>{await dbAction("delete",item.id);renderHistory();});
      actions.append(use,fav,del); res.append(value,actions);
      const meta=document.createElement("div"); meta.className="history-meta"; meta.textContent=new Date(item.createdAt).toLocaleString();
      card.append(exp,res,meta); list.append(card);
    }
  } catch(err) { list.innerHTML='<div class="empty-history">History storage is unavailable in this browser.</div>'; }
}
function openHistory(){ $("drawerBackdrop").hidden=false; $("historyDrawer").classList.add("open"); $("historyDrawer").setAttribute("aria-hidden","false"); renderHistory(); }
function closeHistory(){ $("historyDrawer").classList.remove("open"); $("historyDrawer").setAttribute("aria-hidden","true"); $("drawerBackdrop").hidden=true; }
function setTheme(theme) {
  document.documentElement.dataset.theme=theme;
  localStorage.setItem("own-calculator-theme",theme);
  $("themeBtn").textContent=theme==="dark"?"☼":"☾";
  document.querySelector('meta[name="theme-color"]').content=theme==="dark"?"#101522":"#f1f4fa";
}
function setMode(next) {
  mode=next; $("scientificKeys").hidden=next!=="scientific";
  document.querySelectorAll(".mode-btn").forEach(btn=>{const active=btn.dataset.mode===next;btn.classList.toggle("active",active);btn.setAttribute("aria-pressed",String(active));});
}
document.querySelectorAll("[data-insert]").forEach(btn=>btn.addEventListener("click",()=>insert(btn.dataset.insert)));
document.querySelectorAll("[data-action]").forEach(btn=>btn.addEventListener("click",()=>{
  const action=btn.dataset.action;
  if(action.startsWith("memory-") || action==="answer"){memoryAction(action);return;}
  switch(action){case"clear":clear();break;case"delete":removeLast();break;case"sign":toggleSign();break;case"equals":calculate();break;}
}));
$("angleBtn").addEventListener("click",()=>{angleMode=angleMode==="DEG"?"RAD":"DEG";refresh();showToast("Angle mode: "+angleMode);});
document.querySelectorAll(".mode-btn").forEach(btn=>btn.addEventListener("click",()=>setMode(btn.dataset.mode)));
$("themeBtn").addEventListener("click",()=>setTheme(document.documentElement.dataset.theme==="dark"?"light":"dark"));
$("historyBtn").addEventListener("click",openHistory);
$("closeHistory").addEventListener("click",closeHistory);
$("drawerBackdrop").addEventListener("click",closeHistory);
$("clearHistory").addEventListener("click",async()=>{if(confirm("Delete all saved calculations?")){await dbAction("clear");renderHistory();showToast("History cleared");}});
$("historySearch").addEventListener("input",renderHistory);
$("exportHistory").addEventListener("click",async()=>{
  try{
    const items=(await dbAction("get")).sort((a,b)=>a.createdAt-b.createdAt);
    const blob=new Blob([JSON.stringify(items,null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob),link=document.createElement("a");
    link.href=url;link.download="own-calculator-history.json";link.click();URL.revokeObjectURL(url);
    showToast("History exported");
  }catch(err){showToast("Could not export history");}
});
$("copyBtn").addEventListener("click",async()=>{try{const value=expression?format(evaluate(expression)):"0";await navigator.clipboard.writeText(value);showToast("Result copied");}catch{showToast("Clipboard access is not available");}});
document.addEventListener("keydown",e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(/^[0-9.]$/.test(e.key))insert(e.key);
  else if(["+","-","*","/","(",")","%","^"].includes(e.key))insert(({ "*":"×","/":"÷","-":"−"}[e.key]||e.key));
  else if(e.key==="Enter"||e.key==="="){e.preventDefault();calculate();}
  else if(e.key==="Backspace"){e.preventDefault();removeLast();}
  else if(e.key==="Escape")clear();
});
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e;$("installBtn").hidden=false;});
$("installBtn").addEventListener("click",async()=>{if(!installPrompt)return;installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$("installBtn").hidden=true;});
window.addEventListener("appinstalled",()=>showToast("Own Calculator installed"));
setTheme(localStorage.getItem("own-calculator-theme")==="light"?"light":"dark");
refresh();
if("serviceWorker" in navigator && location.protocol!=="file:") window.addEventListener("load",()=>navigator.serviceWorker.register("./service-worker.js").catch(err=>console.warn("Service worker registration failed",err)));
