const $ = (id) => document.getElementById(id);
let language = localStorage.getItem("own-calculator-language") === "bn" ? "bn" : "en";
let activeTool = null;

const tools = [
  {id:"bmi",icon:"◉",title:["BMI Calculator","BMI ক্যালকুলেটর"],desc:["Check your body mass index","উচ্চতা ও ওজন দিয়ে BMI"],fields:[
    {id:"weight",label:["Weight (kg)","ওজন (কেজি)"],type:"number",min:"1",step:"0.1",placeholder:"e.g. 60"},
    {id:"height",label:["Height (cm)","উচ্চতা (সেমি)"],type:"number",min:"1",step:"0.1",placeholder:"e.g. 165"}
  ],calc:v=>{const w=positive(v.weight),h=positive(v.height)/100,bmi=w/(h*h);const cat=bmi<18.5?["Underweight","ওজন কম"]:bmi<25?["Normal range","স্বাভাবিক"]:bmi<30?["Overweight","অতিরিক্ত ওজন"]:["Obesity range","স্থূলতার সীমা"];return [bmi.toFixed(1),cat[language==="bn"?1:0]];}},
  {id:"age",icon:"◷",title:["Age Calculator","বয়স ক্যালকুলেটর"],desc:["Calculate your exact age","জন্মতারিখ থেকে সঠিক বয়স"],fields:[
    {id:"birth",label:["Date of birth","জন্মতারিখ"],type:"date"}
  ],calc:v=>{const b=new Date(v.birth+"T00:00:00"),now=new Date();if(!v.birth||Number.isNaN(b.getTime())||b>now)throw Error(language==="bn"?"সঠিক জন্মতারিখ দিন":"Enter a valid date of birth");let y=now.getFullYear()-b.getFullYear(),m=now.getMonth()-b.getMonth(),d=now.getDate()-b.getDate();if(d<0){m--;d+=new Date(now.getFullYear(),now.getMonth(),0).getDate();}if(m<0){y--;m+=12;}return [language==="bn"?y+" বছর "+m+" মাস "+d+" দিন":y+" years, "+m+" months, "+d+" days",language==="bn"?"আপনার বর্তমান বয়স":"Your current age"];}},
  {id:"emi",icon:"৳",title:["EMI Calculator","EMI ক্যালকুলেটর"],desc:["Estimate monthly loan payments","ঋণের মাসিক কিস্তি হিসাব"],fields:[
    {id:"principal",label:["Loan amount (৳)","ঋণের পরিমাণ (৳)"],type:"number",min:"1",step:"any",placeholder:"500000"},
    {id:"rate",label:["Annual interest rate (%)","বার্ষিক সুদের হার (%)"],type:"number",min:"0",step:"0.01",placeholder:"10"},
    {id:"months",label:["Duration (months)","মেয়াদ (মাস)"],type:"number",min:"1",step:"1",placeholder:"60"}
  ],calc:v=>{const p=positive(v.principal),r=nonnegative(v.rate)/1200,n=Math.floor(positive(v.months));if(!Number.isFinite(n)||n<1)throw Error("Invalid duration");const emi=r===0?p/n:p*r*Math.pow(1+r,n)/(Math.pow(1+r,n)-1);const total=emi*n;return ["৳ "+money(emi), (language==="bn"?"মোট পরিশোধ: ":"Total payment: ")+"৳ "+money(total)];}},
  {id:"discount",icon:"％",title:["Discount Calculator","ডিসকাউন্ট ক্যালকুলেটর"],desc:["Find sale price and savings","ছাড়ের পর মূল্য ও সাশ্রয়"],fields:[
    {id:"price",label:["Original price (৳)","মূল মূল্য (৳)"],type:"number",min:"0",step:"any",placeholder:"2000"},
    {id:"discount",label:["Discount (%)","ছাড় (%)"],type:"number",min:"0",max:"100",step:"0.01",placeholder:"15"}
  ],calc:v=>{const p=nonnegative(v.price),d=nonnegative(v.discount);if(d>100)throw Error("Discount cannot exceed 100%");const save=p*d/100;return ["৳ "+money(p-save),(language==="bn"?"সাশ্রয়: ":"You save: ")+"৳ "+money(save)];}},
  {id:"profit",icon:"↗",title:["Profit & Loss","লাভ-ক্ষতি"],desc:["Calculate profit, loss and rate","লাভ, ক্ষতি ও শতকরা হার"],fields:[
    {id:"cost",label:["Cost price (৳)","ক্রয়মূল্য (৳)"],type:"number",min:"0",step:"any",placeholder:"800"},
    {id:"selling",label:["Selling price (৳)","বিক্রয়মূল্য (৳)"],type:"number",min:"0",step:"any",placeholder:"1000"}
  ],calc:v=>{const c=positive(v.cost),s=nonnegative(v.selling),diff=s-c,pct=diff/c*100;return [ (diff>=0?(language==="bn"?"লাভ: ":"Profit: "):(language==="bn"?"ক্ষতি: ":"Loss: "))+"৳ "+money(Math.abs(diff)),Math.abs(pct).toFixed(2)+"% "+(language==="bn"?"ক্রয়মূল্যের তুলনায়":"of cost price")];}},
  {id:"vat",icon:"▤",title:["VAT Calculator","ভ্যাট ক্যালকুলেটর"],desc:["Add or remove VAT from a price","মূল্যের সঙ্গে ভ্যাট যোগ বা বাদ"],fields:[
    {id:"price",label:["Price before VAT (৳)","ভ্যাট ছাড়া মূল্য (৳)"],type:"number",min:"0",step:"any",placeholder:"1000"},
    {id:"vat",label:["VAT rate (%)","ভ্যাটের হার (%)"],type:"number",min:"0",step:"0.01",placeholder:"15"}
  ],calc:v=>{const p=nonnegative(v.price),r=nonnegative(v.vat),tax=p*r/100;return ["৳ "+money(p+tax),(language==="bn"?"ভ্যাটের পরিমাণ: ":"VAT amount: ")+"৳ "+money(tax)];}},
  {id:"length",icon:"⇄",title:["Length Converter","দৈর্ঘ্য রূপান্তর"],desc:["Convert common length units","দৈর্ঘ্যের একক পরিবর্তন"],fields:[
    {id:"value",label:["Value","পরিমাণ"],type:"number",step:"any",placeholder:"1"},
    {id:"from",label:["From","যে একক থেকে"],type:"select",options:[["m","Meter (m)"],["km","Kilometer (km)"],["cm","Centimeter (cm)"],["mm","Millimeter (mm)"],["ft","Foot (ft)"],["in","Inch (in)"]]},
    {id:"to",label:["To","যে এককে"],type:"select",options:[["m","Meter (m)"],["km","Kilometer (km)"],["cm","Centimeter (cm)"],["mm","Millimeter (mm)"],["ft","Foot (ft)"],["in","Inch (in)"]]}
  ],calc:v=>{const f={m:1,km:1000,cm:.01,mm:.001,ft:.3048,in:.0254};const out=Number(v.value)*f[v.from]/f[v.to];return [money(out)+" "+v.to.toUpperCase(),money(Number(v.value))+" "+v.from.toUpperCase()+" = "+money(out)+" "+v.to.toUpperCase()];}},
  {id:"date",icon:"▦",title:["Date Difference","তারিখের ব্যবধান"],desc:["Count days between two dates","দুই তারিখের মধ্যবর্তী দিন"],fields:[
    {id:"start",label:["Start date","শুরুর তারিখ"],type:"date"},
    {id:"end",label:["End date","শেষ তারিখ"],type:"date"}
  ],calc:v=>{const a=new Date(v.start+"T00:00:00"),b=new Date(v.end+"T00:00:00");if(!v.start||!v.end||Number.isNaN(a.getTime())||Number.isNaN(b.getTime()))throw Error(language==="bn"?"দুটি তারিখই নির্বাচন করুন":"Select both dates");const days=Math.round(Math.abs(b-a)/86400000);return [language==="bn"?days+" দিন":days+" days",language==="bn"?"দুই তারিখের ব্যবধান":"Difference between the selected dates"];}}
  ,{id:"temperature",icon:"℃",title:["Temperature Converter","তাপমাত্রা রূপান্তর"],desc:["Convert Celsius, Fahrenheit and Kelvin","সেলসিয়াস, ফারেনহাইট ও কেলভিন"],fields:[
    {id:"value",label:["Temperature","তাপমাত্রা"],type:"number",step:"any",placeholder:"25"},
    {id:"from",label:["From","যে একক থেকে"],type:"select",options:[["c","Celsius (°C)"],["f","Fahrenheit (°F)"],["k","Kelvin (K)"]]},
    {id:"to",label:["To","যে এককে"],type:"select",options:[["c","Celsius (°C)"],["f","Fahrenheit (°F)"],["k","Kelvin (K)"]]}
  ],calc:v=>{const n=Number(v.value);if(!Number.isFinite(n))throw Error("Enter a valid temperature");const c=v.from==="c"?n:v.from==="f"?(n-32)*5/9:n-273.15;if(c< -273.15)throw Error("Temperature cannot be below absolute zero");const out=v.to==="c"?c:v.to==="f"?c*9/5+32:c+273.15;return [money(out)+(v.to==="k"?" K":" °"+v.to.toUpperCase()),"Converted temperature"];}},
  {id:"weight",icon:"⚖",title:["Weight Converter","ওজন রূপান্তর"],desc:["Convert kg, gram, pound and ounce","কেজি, গ্রাম, পাউন্ড ও আউন্স"],fields:[
    {id:"value",label:["Value","পরিমাণ"],type:"number",step:"any",placeholder:"1"},
    {id:"from",label:["From","যে একক থেকে"],type:"select",options:[["kg","Kilogram (kg)"],["g","Gram (g)"],["mg","Milligram (mg)"],["lb","Pound (lb)"],["oz","Ounce (oz)"]]},
    {id:"to",label:["To","যে এককে"],type:"select",options:[["kg","Kilogram (kg)"],["g","Gram (g)"],["mg","Milligram (mg)"],["lb","Pound (lb)"],["oz","Ounce (oz)"]]}
  ],calc:v=>{const f={kg:1,g:.001,mg:.000001,lb:.45359237,oz:.028349523125};const out=Number(v.value)*f[v.from]/f[v.to];if(!Number.isFinite(out))throw Error("Enter a valid value");return [money(out)+" "+v.to,"Converted weight"];}},
  {id:"area",icon:"▱",title:["Area Converter","ক্ষেত্রফল রূপান্তর"],desc:["Convert m², km², hectare and ft²","বর্গমিটার, একর, হেক্টর ও বর্গফুট"],fields:[
    {id:"value",label:["Value","পরিমাণ"],type:"number",step:"any",placeholder:"100"},
    {id:"from",label:["From","যে একক থেকে"],type:"select",options:[["m2","Square metre (m²)"],["km2","Square kilometre (km²)"],["ha","Hectare (ha)"],["acre","Acre"],["ft2","Square foot (ft²)"]]},
    {id:"to",label:["To","যে এককে"],type:"select",options:[["m2","Square metre (m²)"],["km2","Square kilometre (km²)"],["ha","Hectare (ha)"],["acre","Acre"],["ft2","Square foot (ft²)"]]}
  ],calc:v=>{const f={m2:1,km2:1e6,ha:1e4,acre:4046.8564224,ft2:.09290304};const out=Number(v.value)*f[v.from]/f[v.to];if(!Number.isFinite(out))throw Error("Enter a valid value");return [money(out)+" "+v.to,"Converted area"];}},
  {id:"volume",icon:"◒",title:["Volume Converter","আয়তন রূপান্তর"],desc:["Convert litre, millilitre and gallon","লিটার, মিলিলিটার ও গ্যালন"],fields:[
    {id:"value",label:["Value","পরিমাণ"],type:"number",step:"any",placeholder:"1"},
    {id:"from",label:["From","যে একক থেকে"],type:"select",options:[["l","Litre (L)"],["ml","Millilitre (mL)"],["m3","Cubic metre (m³)"],["gal","US gallon (gal)"]]},
    {id:"to",label:["To","যে এককে"],type:"select",options:[["l","Litre (L)"],["ml","Millilitre (mL)"],["m3","Cubic metre (m³)"],["gal","US gallon (gal)"]]}
  ],calc:v=>{const f={l:1,ml:.001,m3:1000,gal:3.785411784};const out=Number(v.value)*f[v.from]/f[v.to];if(!Number.isFinite(out))throw Error("Enter a valid value");return [money(out)+" "+v.to,"Converted volume"];}},
  {id:"programmer",icon:"01",title:["Programmer Calculator","প্রোগ্রামার ক্যালকুলেটর"],desc:["Convert integer values between bases","বাইনারি, অক্টাল, দশমিক ও হেক্স"],fields:[
    {id:"value",label:["Integer value","পূর্ণসংখ্যা"],type:"text",placeholder:"e.g. 255"},
    {id:"base",label:["Input base","ইনপুট সংখ্যা পদ্ধতি"],type:"select",options:[["10","Decimal"],["2","Binary"],["8","Octal"],["16","Hexadecimal"]]}
  ],calc:v=>{const base=Number(v.base),n=parseInt(v.value,base);if(!v.value.trim()||!Number.isSafeInteger(n)||n<0||n.toString(base)!==v.value.trim().toLowerCase().replace(/^0+(?=.)/,""))throw Error("Enter a valid non-negative integer for the selected base");return ["DEC "+n.toString(10).toUpperCase(),"BIN "+n.toString(2)+"  |  OCT "+n.toString(8)+"  |  HEX "+n.toString(16).toUpperCase()];}},
  {id:"tip",icon:"÷",title:["Tip & Split Bill","টিপ ও বিল ভাগ"],desc:["Calculate tip and per-person share","টিপসহ বিল ভাগ করে হিসাব"],fields:[
    {id:"bill",label:["Bill amount (৳)","বিলের পরিমাণ (৳)"],type:"number",min:"0",step:"any",placeholder:"1500"},
    {id:"tip",label:["Tip (%)","টিপ (%)"],type:"number",min:"0",step:"0.1",placeholder:"10"},
    {id:"people",label:["Number of people","মানুষের সংখ্যা"],type:"number",min:"1",step:"1",placeholder:"3"}
  ],calc:v=>{const bill=nonnegative(v.bill),tip=nonnegative(v.tip),people=Math.floor(positive(v.people));const gratuity=bill*tip/100,total=bill+gratuity;return ["৳ "+money(total/people)+" / "+(language==="bn"?"জন":"person"),(language==="bn"?"টিপ: ":"Tip: ")+"৳ "+money(gratuity)+" · "+(language==="bn"?"মোট বিল: ":"Total: ")+"৳ "+money(total)];}}

];

function positive(value){const n=Number(value);if(!Number.isFinite(n)||n<=0)throw Error(language==="bn"?"শূন্যের চেয়ে বড় সংখ্যা দিন":"Enter a number greater than zero");return n;}
function nonnegative(value){const n=Number(value);if(!Number.isFinite(n)||n<0)throw Error(language==="bn"?"শূন্য বা ধনাত্মক সংখ্যা দিন":"Enter a non-negative number");return n;}
function money(value){return Number(value).toLocaleString(language==="bn"?"bn-BD":"en-US",{maximumFractionDigits:2});}
function renderGrid(){
  const grid=$("toolGrid");grid.replaceChildren();
  tools.forEach(tool=>{const button=document.createElement("button");button.type="button";button.className="tool-card";button.dataset.tool=tool.id;
    const icon=document.createElement("span");icon.className="tool-icon";icon.textContent=tool.icon;
    const title=document.createElement("strong");title.textContent=tool.title[language==="bn"?1:0];
    const desc=document.createElement("small");desc.textContent=tool.desc[language==="bn"?1:0];
    button.append(icon,title,desc);button.addEventListener("click",()=>openTool(tool.id));grid.append(button);
  });
  $("suiteTitle").innerHTML=language==="bn"?"সব ক্যালকুলেটর <span>All Calculators</span>":"All Calculators <span>সব ক্যালকুলেটর</span>";
  $("suiteIntro").textContent=language==="bn"?"দৈনন্দিন প্রয়োজনীয় হিসাব—একটি ব্যক্তিগত অ্যাপেই।":"Useful everyday tools, in one private workspace.";
  $("suiteCount").textContent=String(tools.length).padStart(2,"0")+" TOOLS";
}
function translateShell(){
  const bn=language==="bn";document.documentElement.lang=bn?"bn":"en";
  $("langBtn").textContent=bn?"English":"বাংলা";
  document.querySelector('.brand small').textContent=bn?"আপনার হিসাব, আপনার ডিভাইসে":"Your numbers. Your device.";
  document.querySelector('[data-mode="basic"]').textContent=bn?"সাধারণ":"Basic";
  document.querySelector('[data-mode="scientific"]').textContent=bn?"বৈজ্ঞানিক":"Scientific";
  document.querySelector(".offline-status").lastChild.textContent=bn?" অফলাইনে ব্যবহারযোগ্য":" Offline ready";
  document.querySelector(".result-label").textContent=bn?"ফলাফল":"RESULT";
  $("copyBtn").textContent=bn?"ফলাফল কপি":"Copy result";
  $(".keyboard-hint").textContent=bn?"টিপস: কিবোর্ড দিয়েও হিসাব করতে পারবেন।":"Tip: You can also type using your keyboard.";
  document.querySelector(".app-footer span:last-child").textContent=bn?"হিসাব এই ডিভাইসেই থাকে":"Calculations stay on this device";
  document.querySelector(".drawer-header .eyebrow").textContent=bn?"আপনার হিসাবের জায়গা":"YOUR WORKSPACE";
  document.querySelector(".drawer-header h2").textContent=bn?"হিসাবের ইতিহাস":"History";
  $("clearHistory").textContent=bn?"সব মুছুন":"Clear all";
  document.querySelector(".privacy-note").textContent=bn?"হিসাব এই ডিভাইসে সংরক্ষিত থাকে। অ্যাপ বা ব্রাউজারের ডেটা মুছলে ইতিহাস হারাতে পারে।":"Stored locally on this device. Clearing browser/app data may remove this history.";
  renderGrid();
}
function openTool(id){
  activeTool=tools.find(t=>t.id===id);if(!activeTool)return;
  $("toolModalTitle").textContent=activeTool.title[language==="bn"?1:0];
  $("toolModalEyebrow").textContent=language==="bn"?"দ্রুত হিসাব":"QUICK TOOL";
  const form=$("toolForm");form.replaceChildren();
  activeTool.fields.forEach(field=>{
    const wrap=document.createElement("div");wrap.className="tool-field";
    const label=document.createElement("label");label.htmlFor="field-"+field.id;label.textContent=field.label[language==="bn"?1:0];
    let input;
    if(field.type==="select"){input=document.createElement("select");field.options.forEach(([value,text])=>{const opt=document.createElement("option");opt.value=value;opt.textContent=text;input.append(opt);});}
    else {input=document.createElement("input");input.type=field.type; if(field.min!==undefined)input.min=field.min;if(field.max!==undefined)input.max=field.max;if(field.step)input.step=field.step;if(field.placeholder)input.placeholder=field.placeholder;}
    input.id="field-"+field.id;input.name=field.id;if(field.type!=="select")input.required=true;
    wrap.append(label,input);form.append(wrap);
  });
  const submit=document.createElement("button");submit.type="submit";submit.className="tool-submit";submit.textContent=language==="bn"?"হিসাব করুন":"Calculate";form.append(submit);
  $("toolResult").querySelector("span").textContent=language==="bn"?"ফলাফল":"RESULT";
  $("toolResult").querySelector("strong").textContent=language==="bn"?"মান লিখে হিসাব করুন":"Enter values to calculate";
  $("toolResult").querySelector("small")?.remove();
  $("toolBackdrop").hidden=false;$("toolModal").hidden=false;
  form.querySelector("input,select")?.focus();
}
function closeTool(){$("toolBackdrop").hidden=true;$("toolModal").hidden=true;activeTool=null;}
$("toolForm").addEventListener("submit",event=>{
  event.preventDefault();if(!activeTool)return;
  try{
    const values=Object.fromEntries(new FormData(event.currentTarget).entries());
    const [main,detail]=activeTool.calc(values);
    $("toolResult").querySelector("strong").textContent=main;
    let small=$("toolResult").querySelector("small");if(!small){small=document.createElement("small");$("toolResult").append(small);}small.textContent=detail||"";
  }catch(error){$("toolResult").querySelector("strong").textContent=error.message;}
});
$("langBtn").addEventListener("click",()=>{language=language==="en"?"bn":"en";localStorage.setItem("own-calculator-language",language);translateShell();if(activeTool)openTool(activeTool.id);});
$("closeTool").addEventListener("click",closeTool);$("toolBackdrop").addEventListener("click",closeTool);
document.addEventListener("keydown",event=>{if(event.key==="Escape"&&!$("toolModal").hidden)closeTool();});
translateShell();
