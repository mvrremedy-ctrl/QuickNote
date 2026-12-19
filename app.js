(()=> {
"use strict";
const $ = id => document.getElementById(id);
const KEYS = { items:"quicknote_items", events:"quicknote_events", theme:"quicknote_theme" };
const read = (key, fallback) => {
  try { const value = JSON.parse(localStorage.getItem(key) || "null"); return value === null ? fallback : value; }
  catch { return fallback; }
};
const write = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { alert("QuickNote could not save your changes. Your device storage may be full."); return false; }
};
let notes = read(KEYS.items, []);
let events = read(KEYS.events, []);
if (!Array.isArray(notes)) notes = [];
if (!Array.isArray(events)) events = [];
const page = document.body.dataset.page;
const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const dateKey = date => date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0");
// Automatically remove calendar events after their scheduled day has passed.
const todayKey = dateKey(new Date());
const activeEvents = events.filter(item => !item || !/^\d{4}-\d{2}-\d{2}$/.test(item.date || "") || item.date >= todayKey);
if (activeEvents.length !== events.length) {
  events = activeEvents;
  write(KEYS.events, events);
}
const validId = value => typeof value === "string" || (typeof value === "number" && Number.isFinite(value));
function saveAll() {
  const itemsSaved = write(KEYS.items, notes);
  const eventsSaved = write(KEYS.events, events);
  return itemsSaved && eventsSaved;
}
function itemType(item) { return item.type === "script" ? "script" : "note"; }
function openReader(item) {
  const reader = $("reader");
  if (!reader) return;
  $("readerTitle").textContent = item.title || "Untitled";
  $("readerText").textContent = item.content || "";
  reader.hidden = false;
  reader.scrollIntoView({behavior:"smooth",block:"start"});
}
function renderItems(type) {
  const host = $("items");
  if (!host) return;
  const query = ($("search")?.value || "").toLowerCase().trim();
  const filtered = notes.filter(item => item && itemType(item) === type &&
    (!query || [item.title,item.content,item.category].join(" ").toLowerCase().includes(query)));
  host.innerHTML = filtered.length ? filtered.map(item =>
    '<article class="item"><div class="meta">'+esc(item.category || "General")+' · '+esc(item.date || "")+'</div>'+
    '<h3>'+esc(item.title || "Untitled")+'</h3><p>'+esc(item.content || "")+'</p>'+
    '<div class="item-actions"><button data-do="read" data-id="'+esc(item.id)+'">Read</button>'+
    '<button data-do="edit" data-id="'+esc(item.id)+'">Edit</button>'+
    '<button data-do="copy" data-id="'+esc(item.id)+'">Copy</button>'+
    '<button class="danger" data-do="delete" data-id="'+esc(item.id)+'">Delete</button></div></article>'
  ).join("") : '<div class="empty">No '+(type === "note" ? "notes" : "scripts")+' found. Create your first one.</div>';
  host.onclick = async event => {
    const button = event.target.closest("[data-do]");
    if (!button) return;
    const item = notes.find(entry => validId(entry.id) && String(entry.id) === button.dataset.id);
    if (!item) return;
    if (button.dataset.do === "read") openReader(item);
    if (button.dataset.do === "edit") {
      $("title").value = item.title || "";
      $("content").value = item.content || "";
      $("category").value = item.category || "General";
      $("editId").value = String(item.id);
      window.scrollTo({top:0,behavior:"smooth"});
    }
    if (button.dataset.do === "copy") {
      try {
        if (navigator.clipboard?.writeText) await navigator.clipboard.writeText((item.title || "")+"\n\n"+(item.content || ""));
        else throw new Error("Clipboard unavailable");
        alert("Copied to clipboard.");
      } catch { alert("Clipboard access is unavailable. Open QuickNote in your browser and try again."); }
    }
    if (button.dataset.do === "delete" && confirm("Delete this item?")) {
      notes = notes.filter(entry => entry !== item);
      if (!saveAll()) return;
      const readerTitle = $("readerTitle");
      if (readerTitle && readerTitle.textContent === item.title) $("reader").hidden = true;
      renderItems(type);
    }
  };
}
const themes = {
  purple:["#9560e8","#c6a5ff","#0d0a14"],
  blue:["#3988e8","#9bcaff","#08111d"],
  green:["#28a879","#8ce2c0","#081510"],
  rose:["#e05b91","#ffadd0","#180b13"]
};
function applyTheme() {
  const saved = read(KEYS.theme, null);
  if (saved?.colors && typeof saved.colors === "object") {
    for (const key of ["accent","light","bg"]) {
      if (/^#[0-9a-f]{6}$/i.test(saved.colors[key] || "")) document.documentElement.style.setProperty("--"+key,saved.colors[key]);
    }
  } else if (saved?.preset && themes[saved.preset]) {
    const [accent,light,bg] = themes[saved.preset];
    document.documentElement.style.setProperty("--accent",accent);
    document.documentElement.style.setProperty("--light",light);
    document.documentElement.style.setProperty("--bg",bg);
  }
}
applyTheme();

const form = $("saveItem");
if (form) form.addEventListener("submit", event => {
  event.preventDefault();
  const title = $("title").value.trim();
  const content = $("content").value.trim();
  const editId = $("editId").value;
  if (!title || !content) { alert("Please enter a title and content."); return; }
  if (editId) {
    const existing = notes.find(item => validId(item.id) && String(item.id) === editId);
    if (existing) Object.assign(existing,{title,content,category:$("category").value,date:new Date().toLocaleDateString()});
    else { alert("This saved item could not be found. Please save it again as a new item."); $("editId").value=""; return; }
  } else {
    notes.unshift({id:(crypto.randomUUID ? crypto.randomUUID() : String(Date.now())+"-"+Math.random().toString(36).slice(2)),type:page === "scripts" ? "script" : "note",title,content,category:$("category").value,date:new Date().toLocaleDateString()});
  }
  if (!write(KEYS.items,notes)) return;
  form.reset();
  $("editId").value = "";
  renderItems(page === "scripts" ? "script" : "note");
});
if (page === "notes" || page === "scripts") {
  const type = page === "scripts" ? "script" : "note";
  renderItems(type);
  $("search")?.addEventListener("input",() => renderItems(type));
  const requestedId = new URLSearchParams(location.search).get("open");
  if (requestedId) {
    const item = notes.find(entry => validId(entry.id) && String(entry.id) === requestedId && itemType(entry) === type);
    if (item) openReader(item);
  }
}
if (page === "home") {
  $("noteCount").textContent = notes.filter(item => item && itemType(item) === "note").length;
  $("scriptCount").textContent = notes.filter(item => item && itemType(item) === "script").length;
  $("eventCount").textContent = events.length;
  const recent = $("recent");
  const latest = notes.slice(0,4);
  recent.innerHTML = latest.length ? latest.map(item => {
    const target = itemType(item) === "script" ? "scripts.html" : "notes.html";
    return '<a class="event" style="display:block;color:inherit;text-decoration:none" href="./'+target+'?open='+encodeURIComponent(String(item.id))+'"><b>'+esc(item.title || "Untitled")+'</b><small>'+ (itemType(item) === "script" ? "Script" : "Note")+' · Open to read →</small></a>';
  }).join("") : "Your saved notes and scripts will appear here.";
}
if (page === "calendar") {
  let month = new Date(); month.setDate(1);
  function drawCalendar() {
    const year = month.getFullYear(), monthIndex = month.getMonth();
    const offset = (new Date(year,monthIndex,1).getDay()+6)%7;
    const total = Math.ceil((offset+new Date(year,monthIndex+1,0).getDate())/7)*7;
    $("monthLabel").textContent = month.toLocaleDateString(undefined,{month:"long",year:"numeric"});
    let html = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(day => '<div class="weekday">'+day+'</div>').join("");
    for (let index=0; index<total; index++) {
      const date = new Date(year,monthIndex,1-offset+index), key = dateKey(date);
      const dayEvents = events.filter(item => item && item.date === key);
      html += '<button type="button" class="day'+(date.getMonth()!==monthIndex?" dim":"")+(key===dateKey(new Date())?" today":"")+'" data-date="'+key+'">'+date.getDate()+
        dayEvents.slice(0,2).map(item => '<span class="dot">'+esc(item.title || "Event")+'</span>').join("")+
        (dayEvents.length>2?'<span class="dot">+'+(dayEvents.length-2)+' more</span>':"")+'</button>';
    }
    $("calendarGrid").innerHTML = html;
    const upcoming = events.filter(item => item && /^\d{4}-\d{2}-\d{2}$/.test(item.date || "") && item.date >= dateKey(new Date()))
      .sort((a,b) => (a.date+(a.time||"")).localeCompare(b.date+(b.time||"")));
    $("events").innerHTML = upcoming.length ? upcoming.map(item =>
      '<div class="event"><div><b>'+esc(item.title || "Untitled event")+'</b><small>'+esc(item.date)+' '+esc(item.time || "")+' '+esc(item.details || "")+'</small></div>'+
      '<button type="button" class="btn danger" data-remove="'+esc(item.id)+'">Delete</button></div>'
    ).join("") : '<div class="empty">No upcoming events saved yet.</div>';
  }
  $("prev").onclick = () => { month.setMonth(month.getMonth()-1); drawCalendar(); };
  $("next").onclick = () => { month.setMonth(month.getMonth()+1); drawCalendar(); };
  $("calendarGrid").onclick = event => {
    const button = event.target.closest("[data-date]");
    if (button) { $("eventDate").value = button.dataset.date; $("eventTitle").focus(); }
  };
  $("events").onclick = event => {
    const button = event.target.closest("[data-remove]");
    if (button && confirm("Delete this event?")) {
      events = events.filter(item => String(item.id) !== button.dataset.remove);
      if (saveAll()) drawCalendar();
    }
  };
  $("eventForm").onsubmit = event => {
    event.preventDefault();
    const title = $("eventTitle").value.trim(), date = $("eventDate").value;
    if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(date)) { alert("Enter a valid event title and date."); return; }
    events.push({id:(crypto.randomUUID ? crypto.randomUUID() : String(Date.now())+"-"+Math.random().toString(36).slice(2)),title,date,time:$("eventTime").value,details:$("eventDetails").value.trim()});
    if (!write(KEYS.events,events)) { events.pop(); return; }
    event.target.reset();
    drawCalendar();
  };
  drawCalendar();
}
if (page === "storage") {
  $("exportBtn").onclick = () => {
    const data = {format:"QuickNote backup",version:1,items:notes,events,exportedAt:new Date().toISOString()};
    const url = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = "quicknote-backup.json";
    document.body.appendChild(anchor); anchor.click(); anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url),1500);
  };
  $("importFile").onchange = async event => {
    const file = event.target.files?.[0]; if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data || data.format !== "QuickNote backup" || data.version !== 1 || !Array.isArray(data.items) || !Array.isArray(data.events)) throw new Error("Invalid backup");
      const safeItems = data.items.filter(item => item && validId(item.id) && typeof item.title === "string" && typeof item.content === "string")
        .map(item => ({id:item.id,type:item.type === "script" ? "script" : "note",title:item.title.slice(0,1000),content:item.content,category:typeof item.category === "string" ? item.category.slice(0,100) : "General",date:typeof item.date === "string" ? item.date : ""}));
      const safeEvents = data.events.filter(item => item && validId(item.id) && typeof item.title === "string" && /^\d{4}-\d{2}-\d{2}$/.test(item.date || ""))
        .map(item => ({id:item.id,title:item.title.slice(0,200),date:item.date,time:typeof item.time === "string" ? item.time : "",details:typeof item.details === "string" ? item.details : ""}));
      if (safeItems.length !== data.items.length || safeEvents.length !== data.events.length) {
        if (!confirm("Some entries in this backup are invalid and will be skipped. Restore the valid entries?")) return;
      } else if (!confirm("Restore this backup? It will replace the notes, scripts and calendar currently on this device.")) return;
      const oldItems = notes, oldEvents = events;
      notes = safeItems; events = safeEvents;
      if (!saveAll()) { notes = oldItems; events = oldEvents; return; }
      $("storageSummary").textContent = notes.length+" notes/scripts and "+events.length+" calendar events are currently stored on this device.";
      alert("Backup restored successfully.");
    } catch { alert("This file is not a valid QuickNote backup."); }
    event.target.value = "";
  };
  $("clearBtn").onclick = () => {
    if (!confirm("Delete ALL notes, scripts and calendar events from this device? This cannot be undone unless you exported a backup.")) return;
    const oldItems = notes, oldEvents = events;
    notes = []; events = [];
    if (!saveAll()) { notes = oldItems; events = oldEvents; return; }
    $("storageSummary").textContent = "0 notes/scripts and 0 calendar events are currently stored on this device.";
    alert("Local data cleared.");
  };
  $("storageSummary").textContent = notes.length+" notes/scripts and "+events.length+" calendar events are currently stored on this device.";
}
if (page === "settings") {
  const applyPreset = name => {
    const [accent,light,bg] = themes[name];
    if (!write(KEYS.theme,{preset:name,colors:{accent,light,bg}})) return;
    applyTheme(); $("accentPicker").value=accent; $("bgPicker").value=bg;
    $("themeStatus").textContent="Theme saved on this device.";
  };
  $("themeChoices").onclick = event => {
    const button = event.target.closest("[data-theme]");
    if (button && themes[button.dataset.theme]) applyPreset(button.dataset.theme);
  };
  const current = read(KEYS.theme,{});
  $("accentPicker").value = current.colors?.accent || themes[current.preset]?.[0] || themes.purple[0];
  $("bgPicker").value = current.colors?.bg || themes[current.preset]?.[2] || themes.purple[2];
  function saveCustomColor(key,value) {
    const saved = read(KEYS.theme,{});
    const colors = {...(saved.colors || {accent:themes.purple[0],light:themes.purple[1],bg:themes.purple[2]})};
    colors[key] = value;
    if (key === "accent") colors.light = value;
    if (!write(KEYS.theme,{preset:"custom",colors})) return;
    applyTheme();
    $("themeStatus").textContent="Custom colors saved on this device.";
  }
  $("accentPicker").oninput = () => saveCustomColor("accent",$("accentPicker").value);
  $("bgPicker").oninput = () => saveCustomColor("bg",$("bgPicker").value);
}
})();